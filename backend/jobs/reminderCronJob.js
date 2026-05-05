const cron = require('node-cron');
const { pool } = require('../config/db');
const { notifyReturnDueSoon, notifyReturnDueSoonEmailOnly, notifyOverdue } = require('../utils/notificationHelper');

let reminderCronJob = null;

/**
 * Cron Job สำหรับตรวจสอบและแจ้งเตือนการยืมที่ใกล้ครบกำหนดและเกินกำหนด
 * รันอัตโนมัติทุก 15 นาที
 */
const startReminderCronJob = () => {
  // รันทุก 15 นาที (*/15 * * * *)
  const cronSchedule = '*/15 * * * *'; // ทุก 15 นาที
  
  reminderCronJob = cron.schedule(cronSchedule, async () => {
    const startTime = Date.now();
    try {
      const [dueSoonCount, overdueCount] = await Promise.all([
        checkDueSoonBorrowings().catch(err => {
          console.error('[Reminder Cron] Error checking due soon:', err.message);
          return 0;
        }),
        checkOverdueBorrowings().catch(err => {
          console.error('[Reminder Cron] Error checking overdue:', err.message);
          return 0;
        })
      ]);
      const duration = Date.now() - startTime;
      if (dueSoonCount > 0 || overdueCount > 0) {
        // console.log(`[Reminder Cron] Completed in ${duration}ms. Due soon: ${dueSoonCount}, Overdue: ${overdueCount}`);
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`[Reminder Cron] Unexpected error after ${duration}ms:`, error.message);
    }
  }, {
    scheduled: true,
    timezone: 'Asia/Bangkok',
    runOnInit: false,
    name: 'BorrowingReminder'
  });
};

const stopReminderCronJob = () => {
  if (reminderCronJob) {
    reminderCronJob.stop();
    reminderCronJob.destroy();
    reminderCronJob = null;
    // console.log('[Cron] Reminder Cron Job stopped');
  }
};

/**
 * ตรวจสอบรายการยืมที่ใกล้ครบกำหนด
 * รองรับการตั้งค่าแจ้งเตือนแบบชั่วโมง (1 ชม.) หรือวัน (1-3 วัน)
 * และแจ้งเตือนอีเมลเพิ่มเติมเมื่อใกล้ครบกำหนดมาก:
 * - ถ้า setting เป็นวัน: แจ้งเตือนอีกครั้งเมื่อเหลือ 1 ชั่วโมง
 * - ถ้า setting เป็นชั่วโมง: แจ้งเตือนอีกครั้งเมื่อเหลือ 15 นาที
 */
const checkDueSoonBorrowings = async () => {
  const connection = await pool.getConnection();
  try {
    // ดึงการตั้งค่าการแจ้งเตือน
    const { getSystemSetting } = require('../utils');
    const reminderUnit = await getSystemSetting('reminder_unit', 'day'); // 'hour' or 'day'
    const reminderThreshold = parseInt(await getSystemSetting('reminder_threshold_hours', '72')); // เป็นชั่วโมง
    
    // กำหนด interval สำหรับ query ตามค่าที่ตั้งไว้
    let minHours, maxHours;
    if (reminderUnit === 'hour') {
      // ถ้าเป็นชั่วโมง: แจ้งเตือนล่วงหน้าตามที่ตั้งค่าไว้ (เช่น 1 ชม.)
      // ใช้ช่วง ±30 นาทีเพื่อไม่พลาดการแจ้งเตือน
      minHours = Math.max(0.5, reminderThreshold - 0.5);
      maxHours = reminderThreshold + 0.5;
    } else {
      // ถ้าเป็นวัน: แจ้งเตือนล่วงหน้าตามที่ตั้งค่าไว้ (เช่น 24, 48, 72 ชม.)
      // ใช้ช่วง ±12 ชม. เพื่อไม่พลาดการแจ้งเตือน
      minHours = Math.max(12, reminderThreshold - 12);
      maxHours = reminderThreshold + 12;
    }
    
    // Query 1: ดึงรายการสำหรับการแจ้งเตือนตาม setting ปกติ
    const [borrowings] = await Promise.race([
      connection.query(`
        SELECT 
          bt.transaction_id,
          bt.member_id as user_id,
          bt.expected_return_date,
          bt.equipment_id,
          e.equipment_name,
          m.first_name,
          m.last_name,
          m.email,
          TIMESTAMPDIFF(MINUTE, NOW(), bt.expected_return_date) as minutes_remaining,
          TIMESTAMPDIFF(HOUR, NOW(), bt.expected_return_date) as hours_remaining,
          CEIL(TIMESTAMPDIFF(HOUR, NOW(), bt.expected_return_date) / 24) as days_remaining
        FROM borrowing_transactions bt
        JOIN equipments e ON bt.equipment_id = e.equipment_id
        JOIN members m ON bt.member_id = m.member_id
        WHERE bt.status IN ('Approved', 'Borrowed')
          AND bt.is_returned = FALSE
          AND (bt.quantity_borrowed - COALESCE(bt.total_returned, 0)) > 0
          AND TIMESTAMPDIFF(HOUR, NOW(), bt.expected_return_date) BETWEEN ? AND ?
        LIMIT 100
      `, [minHours, maxHours]),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Query timeout')), 10000)
      )
    ]);

    // Query 2: ดึงรายการเพิ่มเติมสำหรับการแจ้งเตือนอีเมลพิเศษ
    let extraEmailBorrowings = [];
    
    if (reminderUnit === 'day') {
      // ถ้า setting เป็นวัน: หารายการที่เหลือ 0.5-1.5 ชม. (1 ชม. ± 30 นาที)
      const [extra] = await Promise.race([
        connection.query(`
          SELECT 
            bt.transaction_id,
            bt.member_id as user_id,
            bt.expected_return_date,
            bt.equipment_id,
            e.equipment_name,
            m.first_name,
            m.last_name,
            m.email,
            TIMESTAMPDIFF(MINUTE, NOW(), bt.expected_return_date) as minutes_remaining,
            TIMESTAMPDIFF(HOUR, NOW(), bt.expected_return_date) as hours_remaining,
            CEIL(TIMESTAMPDIFF(HOUR, NOW(), bt.expected_return_date) / 24) as days_remaining,
            'final_hour' as extra_reminder_type
          FROM borrowing_transactions bt
          JOIN equipments e ON bt.equipment_id = e.equipment_id
          JOIN members m ON bt.member_id = m.member_id
          WHERE bt.status IN ('Approved', 'Borrowed')
            AND bt.is_returned = FALSE
            AND (bt.quantity_borrowed - COALESCE(bt.total_returned, 0)) > 0
            AND TIMESTAMPDIFF(MINUTE, NOW(), bt.expected_return_date) BETWEEN 30 AND 90
          LIMIT 100
        `),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Query timeout')), 10000)
        )
      ]);
      extraEmailBorrowings = extra || [];
    } else if (reminderUnit === 'hour') {
      // ถ้า setting เป็นชั่วโมง: หารายการที่เหลือ 10-20 นาที (15 นาที ± 5 นาที)
      const [extra] = await Promise.race([
        connection.query(`
          SELECT 
            bt.transaction_id,
            bt.member_id as user_id,
            bt.expected_return_date,
            bt.equipment_id,
            e.equipment_name,
            m.first_name,
            m.last_name,
            m.email,
            TIMESTAMPDIFF(MINUTE, NOW(), bt.expected_return_date) as minutes_remaining,
            TIMESTAMPDIFF(HOUR, NOW(), bt.expected_return_date) as hours_remaining,
            CEIL(TIMESTAMPDIFF(HOUR, NOW(), bt.expected_return_date) / 24) as days_remaining,
            'final_15min' as extra_reminder_type
          FROM borrowing_transactions bt
          JOIN equipments e ON bt.equipment_id = e.equipment_id
          JOIN members m ON bt.member_id = m.member_id
          WHERE bt.status IN ('Approved', 'Borrowed')
            AND bt.is_returned = FALSE
            AND (bt.quantity_borrowed - COALESCE(bt.total_returned, 0)) > 0
            AND TIMESTAMPDIFF(MINUTE, NOW(), bt.expected_return_date) BETWEEN 10 AND 20
          LIMIT 100
        `),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Query timeout')), 10000)
        )
      ]);
      extraEmailBorrowings = extra || [];
    }

    // แจ้งเตือนแบบ async ไม่ต้องรอให้เสร็จ
    // 1. แจ้งเตือนตาม setting ปกติ (ทั้งในระบบและอีเมล)
    if (borrowings && borrowings.length > 0) {
      borrowings.slice(0, 20).forEach(borrowing => {
        const hours = borrowing.hours_remaining;
        const minutes = borrowing.minutes_remaining % 60;
        const days = borrowing.days_remaining;
        
        notifyReturnDueSoon({
          user_id: borrowing.user_id,
          equipment_name: borrowing.equipment_name,
          days_remaining: days,
          hours_remaining: hours,
          minutes_remaining: minutes,
          transaction_id: borrowing.transaction_id,
          reminder_unit: reminderUnit,
          user_email: borrowing.email,
          user_name: `${borrowing.first_name} ${borrowing.last_name}`,
          expected_return_date: borrowing.expected_return_date
        }).catch(err => 
          console.error('[Reminder Cron] Notification error:', err.message)
        );
      });
    }

    // 2. แจ้งเตือนอีเมลพิเศษเพิ่มเติม (เฉพาะอีเมล ไม่สร้าง notification ในระบบ)
    if (extraEmailBorrowings && extraEmailBorrowings.length > 0) {
      extraEmailBorrowings.slice(0, 20).forEach(borrowing => {
        const hours = borrowing.hours_remaining;
        const minutes = borrowing.minutes_remaining % 60;
        
        notifyReturnDueSoonEmailOnly({
          user_id: borrowing.user_id,
          equipment_name: borrowing.equipment_name,
          hours_remaining: hours,
          minutes_remaining: minutes,
          transaction_id: borrowing.transaction_id,
          reminder_type: borrowing.extra_reminder_type,
          user_email: borrowing.email,
          user_name: `${borrowing.first_name} ${borrowing.last_name}`,
          expected_return_date: borrowing.expected_return_date
        }).catch(err => 
          console.error('[Reminder Cron] Extra email notification error:', err.message)
        );
      });
    }

    return (borrowings?.length || 0) + (extraEmailBorrowings?.length || 0);
  } catch (error) {
    console.error('[Reminder Cron] checkDueSoonBorrowings error:', error.message);
    return 0;
  } finally {
    connection.release();
  }
};

/**
 * ตรวจสอบรายการยืมที่เกินกำหนด
 */
const checkOverdueBorrowings = async () => {
  const connection = await pool.getConnection();
  try {
    const [borrowings] = await Promise.race([
      connection.query(`
        SELECT 
          bt.transaction_id,
          bt.member_id as user_id,
          bt.expected_return_date,
          bt.equipment_id,
          e.equipment_name,
          m.first_name,
          m.last_name,
          TIMESTAMPDIFF(HOUR, bt.expected_return_date, NOW()) as hours_overdue,
          CEIL(TIMESTAMPDIFF(HOUR, bt.expected_return_date, NOW()) / 24) as days_overdue
        FROM borrowing_transactions bt
        JOIN equipments e ON bt.equipment_id = e.equipment_id
        JOIN members m ON bt.member_id = m.member_id
        WHERE bt.status IN ('Approved', 'Borrowed')
          AND bt.is_returned = FALSE
          AND (bt.quantity_borrowed - COALESCE(bt.total_returned, 0)) > 0
          AND bt.expected_return_date < NOW()
        LIMIT 100
      `),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Query timeout')), 10000)
      )
    ]);

    // แจ้งเตือนแบบ async ไม่ต้องรอให้เสร็จ
    if (borrowings && borrowings.length > 0) {
      borrowings.slice(0, 20).forEach(borrowing => {
        notifyOverdue({
          user_id: borrowing.user_id,
          equipment_name: borrowing.equipment_name,
          hours_overdue: borrowing.hours_overdue,
          days_overdue: borrowing.days_overdue,
          transaction_id: borrowing.transaction_id
        }).catch(err => 
          console.error('[Reminder Cron] Notification error:', err.message)
        );
      });
    }

    return borrowings?.length || 0;
  } catch (error) {
    console.error('[Reminder Cron] checkOverdueBorrowings error:', error.message);
    return 0;
  } finally {
    connection.release();
  }
};

module.exports = {
  startReminderCronJob,
  stopReminderCronJob
};
