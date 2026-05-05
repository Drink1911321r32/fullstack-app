const { createNotification, sendNotificationToUser } = require('../controllers/notificationController');
const { formatOverdueTime } = require('./index');

/**
 * สร้างการแจ้งเตือนเมื่อมีคำขอยืมใหม่ (Admin)
 */
const notifyNewBorrowRequest = async (borrowingData) => {
  try {
    const { pool } = require('../config/db');
    const [admins] = await pool.query(
      "SELECT admin_id as user_id FROM admins WHERE status = 'active'"
    );

    for (const admin of admins) {
      const result = await createNotification(admin.user_id, {
        type: 'borrow_request',
        title: 'คำขอยืมใหม่',
        message: `${borrowingData.user_name} ขอยืม ${borrowingData.equipment_name}`,
        priority: 'high',
        reference_id: borrowingData.transaction_id,
        reference_type: 'borrowing'
      }, true); // isAdmin = true
      
      if (result.success) {
        sendNotificationToUser(admin.user_id, {
          notification_id: result.notification_id,
          type: 'borrow_request',
          title: 'คำขอยืมใหม่',
          message: `${borrowingData.user_name} ขอยืม ${borrowingData.equipment_name}`,
          priority: 'high',
          is_read: false,
          created_at: new Date()
        });
      }
    }
  } catch (error) {
    console.error('❌ Error notifying new borrow request:', error);
  }
};

/**
 * สร้างการแจ้งเตือนเมื่อคำขอยืมได้รับการอนุมัติ (User)
 */
const notifyBorrowApproved = async (borrowingData) => {
  try {
    const { pool } = require('../config/db');
    
    // ตรวจสอบว่ามีการแจ้งเตือนสำหรับ transaction นี้แล้วหรือไม่ (ใน 5 นาทีที่ผ่านมา)
    const [existingNotifications] = await pool.query(`
      SELECT notification_id 
      FROM notifications 
      WHERE member_id = ? 
        AND reference_id = ? 
        AND type = 'approval'
        AND reference_type = 'borrowing'
        AND created_at >= DATE_SUB(NOW(), INTERVAL 5 MINUTE)
    `, [borrowingData.user_id, borrowingData.transaction_id]);

    if (existingNotifications.length > 0) {
      // console.log('⚠️ Duplicate borrow approved notification detected, skipping:', borrowingData.transaction_id);
      return;
    }
    
    // สร้าง message พร้อมวันเวลาที่ user เลือก
    const scheduleInfo = borrowingData.scheduled_date && borrowingData.scheduled_time 
      ? `\nกำหนดมารับ: ${borrowingData.scheduled_date} เวลา ${borrowingData.scheduled_time} น.`
      : '';
    
    const result = await createNotification(borrowingData.user_id, {
      type: 'approval',
      title: 'อนุมัติคำขอยืม',
      message: `คำขอยืม ${borrowingData.equipment_name} ได้รับการอนุมัติแล้ว${scheduleInfo}`,
      priority: 'high',
      reference_id: borrowingData.transaction_id,
      reference_type: 'borrowing'
    });
    
    if (result.success) {
      sendNotificationToUser(borrowingData.user_id, {
        notification_id: result.notification_id,
        type: 'approval',
        title: 'อนุมัติคำขอยืม',
        message: `คำขอยืม ${borrowingData.equipment_name} ได้รับการอนุมัติแล้ว${scheduleInfo}`,
        priority: 'high',
        is_read: false,
        created_at: new Date()
      });
    }
  } catch (error) {
    console.error('❌ Error notifying borrow approved:', error);
  }
};

/**
 * สร้างการแจ้งเตือนเมื่อคำขอยืมถูกปฏิเสธ (User)
 */
const notifyBorrowRejected = async (borrowingData) => {
  try {
    const result = await createNotification(borrowingData.user_id, {
      type: 'rejection',
      title: 'ปฏิเสธคำขอยืม',
      message: `คำขอยืม ${borrowingData.equipment_name} ถูกปฏิเสธ${borrowingData.reason ? ': ' + borrowingData.reason : ''}`,
      priority: 'medium',
      reference_id: borrowingData.transaction_id,
      reference_type: 'borrowing'
    });
    
    if (result.success) {
      sendNotificationToUser(borrowingData.user_id, {
        notification_id: result.notification_id,
        type: 'rejection',
        title: 'ปฏิเสธคำขอยืม',
        message: `คำขอยืม ${borrowingData.equipment_name} ถูกปฏิเสธ${borrowingData.reason ? ': ' + borrowingData.reason : ''}`,
        priority: 'medium',
        is_read: false,
        created_at: new Date()
      });
    }
  } catch (error) {
    console.error('❌ Error notifying borrow rejected:', error);
  }
};

/**
 * สร้างการแจ้งเตือนเมื่อใกล้ครบกำหนดคืน (User)
 * แจ้งเตือนทั้งในระบบและส่งอีเมล
 * รองรับการแจ้งเตือนแบบชั่วโมง (1 ชม.) หรือวัน (1-3 วัน)
 */
const notifyReturnDueSoon = async (borrowingData) => {
  try {
    const { pool } = require('../config/db');
    const { sendReturnReminderEmail } = require('./emailService');
    
    const [existingNotifications] = await pool.query(`
      SELECT notification_id 
      FROM notifications 
      WHERE member_id = ? 
        AND reference_id = ? 
        AND type = 'reminder'
        AND reference_type = 'borrowing'
        AND DATE(created_at) = CURDATE()
    `, [borrowingData.user_id, borrowingData.transaction_id]);

    if (existingNotifications.length > 0) {
      return;
    }

    // สร้างข้อความตามหน่วยเวลา
    let messageText;
    let timeRemainingText;
    
    if (borrowingData.reminder_unit === 'hour') {
      // แจ้งเตือนแบบชั่วโมง: แสดงชั่วโมงและนาที
      const hours = Math.floor(borrowingData.hours_remaining);
      const minutes = borrowingData.minutes_remaining % 60;
      messageText = `${borrowingData.equipment_name} ครบกำหนดคืนในอีก ${hours} ชั่วโมง ${minutes} นาที`;
      timeRemainingText = `${hours} ชั่วโมง ${minutes} นาที`;
    } else {
      // แจ้งเตือนแบบวัน: แสดงวัน
      const days = borrowingData.days_remaining;
      messageText = `${borrowingData.equipment_name} ครบกำหนดคืนในอีก ${days} วัน`;
      timeRemainingText = `${days} วัน`;
    }

    // สร้างการแจ้งเตือนในระบบ
    const result = await createNotification(borrowingData.user_id, {
      type: 'reminder',
      title: 'ใกล้ครบกำหนดคืน',
      message: messageText,
      priority: 'medium',
      reference_id: borrowingData.transaction_id,
      reference_type: 'borrowing'
    });
    
    if (result.success) {
      // ส่ง WebSocket notification
      sendNotificationToUser(borrowingData.user_id, {
        notification_id: result.notification_id,
        type: 'reminder',
        title: 'ใกล้ครบกำหนดคืน',
        message: messageText,
        priority: 'medium',
        is_read: false,
        created_at: new Date()
      });

      // ส่งอีเมล (ไม่รอผลลัพธ์)
      sendReturnReminderEmail(borrowingData.user_email || '', {
        userName: borrowingData.user_name || 'ผู้ใช้',
        equipmentName: borrowingData.equipment_name,
        timeRemaining: timeRemainingText,
        reminderUnit: borrowingData.reminder_unit || 'day',
        daysRemaining: borrowingData.days_remaining,
        hoursRemaining: borrowingData.hours_remaining,
        minutesRemaining: borrowingData.minutes_remaining,
        returnDate: borrowingData.expected_return_date,
        transactionId: borrowingData.transaction_id
      }).catch(err => console.error('❌ Email sending error:', err));
    }
  } catch (error) {
    console.error('❌ Error notifying return due soon:', error);
  }
};

/**
 * แจ้งเตือนเฉพาะอีเมลเมื่อใกล้ครบกำหนดมาก (ไม่สร้าง notification ในระบบ)
 * ใช้สำหรับการแจ้งเตือนเพิ่มเติม:
 * - ถ้า setting เป็นวัน: แจ้งเตือนเมื่อเหลือ 1 ชั่วโมง
 * - ถ้า setting เป็นชั่วโมง: แจ้งเตือนเมื่อเหลือ 15 นาที
 */
const notifyReturnDueSoonEmailOnly = async (borrowingData) => {
  try {
    const { pool } = require('../config/db');
    const { sendFinalReminderEmail } = require('./emailService');
    
    // ตรวจสอบว่าเคยส่งอีเมลพิเศษนี้ไปแล้วหรือไม่ (ใน 30 นาทีที่ผ่านมา)
    // ใช้ตาราง notifications แต่จะไม่แสดงใน UI (จะทำเป็น hidden flag)
    const reminderType = borrowingData.reminder_type; // 'final_hour' or 'final_15min'
    const [existingEmailLog] = await pool.query(`
      SELECT notification_id 
      FROM notifications 
      WHERE member_id = ? 
        AND reference_id = ? 
        AND type = 'reminder'
        AND reference_type = 'borrowing'
        AND message LIKE ?
        AND created_at >= DATE_SUB(NOW(), INTERVAL 30 MINUTE)
    `, [
      borrowingData.user_id, 
      borrowingData.transaction_id, 
      `%${reminderType}%`
    ]);

    if (existingEmailLog.length > 0) {
      return; // ส่งไปแล้ว ไม่ส่งซ้ำ
    }

    // Log การส่งอีเมล (เก็บไว้ในระบบแต่ไม่แสดง)
    await pool.query(`
      INSERT INTO notifications 
      (member_id, type, title, message, priority, reference_id, reference_type, is_read, created_at)
      VALUES (?, 'reminder', ?, ?, 'high', ?, 'borrowing', 1, NOW())
    `, [
      borrowingData.user_id,
      'แจ้งเตือนพิเศษ: ใกล้ครบกำหนดมาก',
      `[${reminderType}] แจ้งเตือนอีเมลพิเศษสำหรับ ${borrowingData.equipment_name}`,
      borrowingData.transaction_id
    ]);

    // ส่งอีเมล
    const hours = Math.floor(borrowingData.hours_remaining || 0);
    const minutes = (borrowingData.minutes_remaining || 0) % 60;
    
    sendFinalReminderEmail(borrowingData.user_email || '', {
      userName: borrowingData.user_name || 'ผู้ใช้',
      equipmentName: borrowingData.equipment_name,
      hoursRemaining: hours,
      minutesRemaining: minutes,
      reminderType: reminderType,
      returnDate: borrowingData.expected_return_date,
      transactionId: borrowingData.transaction_id
    }).catch(err => console.error('❌ Final email reminder error:', err));

  } catch (error) {
    console.error('❌ Error sending email-only reminder:', error);
  }
};

/**
 * สร้างการแจ้งเตือนเมื่อเกินกำหนดคืน (User)
 * แจ้งเตือนทั้งในระบบและส่งอีเมล
 */
const notifyOverdue = async (borrowingData) => {
  try {
    const { pool } = require('../config/db');
    const { sendOverdueEmail } = require('./emailService');
    
    const [existingNotifications] = await pool.query(`
      SELECT notification_id 
      FROM notifications 
      WHERE member_id = ? 
        AND reference_id = ? 
        AND type = 'overdue'
        AND DATE(created_at) = CURDATE()
    `, [borrowingData.user_id, borrowingData.transaction_id]);

    if (existingNotifications.length > 0) {
      return;
    }

    // ดึงข้อมูลสมาชิก (อีเมล + ชื่อ)
    const [members] = await pool.query(`
      SELECT email, first_name, last_name 
      FROM members 
      WHERE member_id = ?
    `, [borrowingData.user_id]);

    const member = members[0];
    if (!member) {
      console.error(`❌ Member not found: ${borrowingData.user_id}`);
      return;
    }

    // Format overdue time with minute precision
    const overdueTimeFormatted = formatOverdueTime(borrowingData.hours_overdue);

    // สร้างการแจ้งเตือนในระบบ
    const result = await createNotification(borrowingData.user_id, {
      type: 'overdue',
      title: 'เกินกำหนดคืน',
      message: `${borrowingData.equipment_name} เกินกำหนดคืน ${overdueTimeFormatted}`,
      priority: 'urgent',
      reference_id: borrowingData.transaction_id,
      reference_type: 'borrowing'
    });
    
    if (result.success) {
      // ส่ง WebSocket notification
      sendNotificationToUser(borrowingData.user_id, {
        notification_id: result.notification_id,
        type: 'overdue',
        title: 'เกินกำหนดคืน',
        message: `${borrowingData.equipment_name} เกินกำหนดคืน ${overdueTimeFormatted}`,
        priority: 'urgent',
        is_read: false,
        created_at: new Date()
      });

      // ส่งอีเมล (ไม่รอผลลัพธ์)
      sendOverdueEmail(member.email, {
        userName: `${member.first_name} ${member.last_name}`,
        equipmentName: borrowingData.equipment_name,
        hoursOverdue: borrowingData.hours_overdue,
        daysOverdue: borrowingData.days_overdue,
        overdueTimeFormatted: overdueTimeFormatted,
        returnDate: borrowingData.expected_return_date,
        transactionId: borrowingData.transaction_id
      }).catch(err => console.error('❌ Email sending error:', err));
    }
  } catch (error) {
    console.error('❌ Error notifying overdue:', error);
  }
};

/**
 * สร้างการแจ้งเตือนเมื่อมีการคืนอุปกรณ์ (User)
 * ทำงานแบบ non-blocking
 */
const notifyEquipmentReturned = async (returnData) => {
  // ทำงานแบบ async โดยไม่รอผลลัพธ์
  setImmediate(async () => {
    try {
      const result = await createNotification(returnData.user_id, {
        type: 'return',
        title: 'บันทึกการคืนสำเร็จ',
        message: `คืน ${returnData.equipment_name} สำเร็จ ${returnData.credit_message || ''}`,
        priority: 'medium',
        reference_id: returnData.transaction_id,
        reference_type: 'return'
      });
      
      if (result.success) {
        sendNotificationToUser(returnData.user_id, {
          notification_id: result.notification_id,
          type: 'return',
          title: 'บันทึกการคืนสำเร็จ',
          message: `คืน ${returnData.equipment_name} สำเร็จ ${returnData.credit_message || ''}`,
          priority: 'medium',
          is_read: false,
          created_at: new Date()
        });
      }
    } catch (error) {
      console.error('❌ Error notifying equipment returned:', error);
    }
  });
};

/**
 * สร้างการแจ้งเตือนเมื่อเครดิตเปลี่ยนแปลง (User)
 * ทำงานแบบ non-blocking
 */
const notifyCreditChange = async (userId, creditData) => {
  // ทำงานแบบ async โดยไม่รอผลลัพธ์
  setImmediate(async () => {
    try {
      const { amount, description, balance_after } = creditData;
      const isPositive = amount > 0;
      const amountText = isPositive ? `+${amount}` : amount;
      
      const result = await createNotification(userId, {
        type: 'credit',
        title: isPositive ? 'ได้รับเครดิต' : 'หักเครดิต',
        message: `${description} ${amountText} เครดิต (คงเหลือ ${balance_after} เครดิต)`,
        priority: 'medium',
        reference_type: 'credit'
      });
      
      if (result.success) {
        sendNotificationToUser(userId, {
          notification_id: result.notification_id,
          type: 'credit',
          title: isPositive ? 'ได้รับเครดิต' : 'หักเครดิต',
          message: `${description} ${amountText} เครดิต (คงเหลือ ${balance_after} เครดิต)`,
          priority: 'medium',
          is_read: false,
          created_at: new Date()
        });
      }
    } catch (error) {
      console.error('❌ Error notifying credit change:', error);
    }
  });
};

/**
 * สร้างการแจ้งเตือนให้ Admin เมื่อมีการปรับเครดิตผู้ใช้
 * ทำงานแบบ non-blocking
 */
const notifyCreditAdjustmentToAdmins = async (userId, creditData, adminId) => {
  // ทำงานแบบ async โดยไม่รอผลลัพธ์
  setImmediate(async () => {
    try {
      const { pool } = require('../config/db');
      
      // ดึงข้อมูลผู้ใช้
      const [users] = await pool.query(
        'SELECT first_name, last_name FROM members WHERE member_id = ?',
        [userId]
      );
      
      if (users.length === 0) return;
      
      const userName = `${users[0].first_name} ${users[0].last_name}`;
      const { amount, balance_after } = creditData;
      const isPositive = amount > 0;
      const amountText = isPositive ? `+${amount}` : amount;
      
      // แจ้งเตือน Admin ทุกคนยกเว้นคนที่ทำการปรับเครดิต
      const [admins] = await pool.query(
        "SELECT admin_id as user_id FROM admins WHERE status = 'active' AND admin_id != ?",
        [adminId]
      );

      for (const admin of admins) {
        const result = await createNotification(admin.user_id, {
          type: 'credit',
          title: 'มีการปรับเครดิตผู้ใช้',
          message: `${userName} ${isPositive ? 'ได้รับเครดิต' : 'ถูกหักเครดิต'} ${amountText} เครดิต (คงเหลือ ${balance_after} เครดิต)`,
          priority: 'low',
          reference_type: 'credit',
          reference_id: userId
        }, true); // isAdmin = true
        
        if (result.success) {
          sendNotificationToUser(admin.user_id, {
            notification_id: result.notification_id,
            type: 'credit',
            title: 'มีการปรับเครดิตผู้ใช้',
            message: `${userName} ${isPositive ? 'ได้รับเครดิต' : 'ถูกหักเครดิต'} ${amountText} เครดิต (คงเหลือ ${balance_after} เครดิต)`,
            priority: 'low',
            is_read: false,
            created_at: new Date()
          });
        }
      }
    } catch (error) {
      console.error('❌ Error notifying admins about credit adjustment:', error);
    }
  });
};

/**
 * สร้างการแจ้งเตือนคำขอเบิกใหม่ (Admin)
 */
const notifyNewDisbursementRequest = async (disbursementData) => {
  try {
    const { pool } = require('../config/db');
    const [admins] = await pool.query(
      "SELECT admin_id as user_id FROM admins WHERE status = 'active'"
    );

    for (const admin of admins) {
      const result = await createNotification(admin.user_id, {
        type: 'disbursement_request',
        title: 'คำขอเบิกอุปกรณ์ใหม่',
        message: `${disbursementData.user_name} ขอเบิก ${disbursementData.equipment_name} จำนวน ${disbursementData.quantity} ชิ้น`,
        priority: 'high',
        reference_id: disbursementData.transaction_id,
        reference_type: 'disbursement'
      }, true); // isAdmin = true
      
      if (result.success) {
        sendNotificationToUser(admin.user_id, {
          notification_id: result.notification_id,
          type: 'disbursement_request',
          title: 'คำขอเบิกอุปกรณ์ใหม่',
          message: `${disbursementData.user_name} ขอเบิก ${disbursementData.equipment_name} จำนวน ${disbursementData.quantity} ชิ้น`,
          priority: 'high',
          is_read: false,
          created_at: new Date()
        });
      }
    }
  } catch (error) {
    console.error('❌ Error notifying new disbursement request:', error);
  }
};

/**
 * สร้างการแจ้งเตือนเมื่ออนุมัติการเบิก (User)
 */
const notifyDisbursementApproved = async (disbursementData) => {
  try {
    const result = await createNotification(disbursementData.user_id, {
      type: 'approval',
      title: 'อนุมัติการเบิกอุปกรณ์',
      message: `คำขอเบิก ${disbursementData.equipment_name} จำนวน ${disbursementData.quantity} ชิ้น ได้รับการอนุมัติแล้ว`,
      priority: 'high',
      reference_id: disbursementData.transaction_id,
      reference_type: 'disbursement'
    });
    
    if (result.success) {
      sendNotificationToUser(disbursementData.user_id, {
        notification_id: result.notification_id,
        type: 'approval',
        title: 'อนุมัติการเบิกอุปกรณ์',
        message: `คำขอเบิก ${disbursementData.equipment_name} จำนวน ${disbursementData.quantity} ชิ้น ได้รับการอนุมัติแล้ว`,
        priority: 'high',
        is_read: false,
        created_at: new Date()
      });
    }
  } catch (error) {
    console.error('❌ Error notifying disbursement approved:', error);
  }
};

/**
 * สร้างการแจ้งเตือนเมื่อปฏิเสธการเบิก (User)
 */
const notifyDisbursementRejected = async (disbursementData) => {
  try {
    const result = await createNotification(disbursementData.user_id, {
      type: 'rejection',
      title: 'ปฏิเสธการเบิกอุปกรณ์',
      message: `คำขอเบิก ${disbursementData.equipment_name} ถูกปฏิเสธ${disbursementData.reason ? ': ' + disbursementData.reason : ''}`,
      priority: 'medium',
      reference_id: disbursementData.transaction_id,
      reference_type: 'disbursement'
    });
    
    if (result.success) {
      sendNotificationToUser(disbursementData.user_id, {
        notification_id: result.notification_id,
        type: 'rejection',
        title: 'ปฏิเสธการเบิกอุปกรณ์',
        message: `คำขอเบิก ${disbursementData.equipment_name} ถูกปฏิเสธ${disbursementData.reason ? ': ' + disbursementData.reason : ''}`,
        priority: 'medium',
        is_read: false,
        created_at: new Date()
      });
    }
  } catch (error) {
    console.error('❌ Error notifying disbursement rejected:', error);
  }
};

module.exports = {
  notifyNewBorrowRequest,
  notifyBorrowApproved,
  notifyBorrowRejected,
  notifyReturnDueSoon,
  notifyReturnDueSoonEmailOnly,
  notifyOverdue,
  notifyEquipmentReturned,
  notifyCreditChange,
  notifyCreditAdjustmentToAdmins,
  notifyNewDisbursementRequest,
  notifyDisbursementApproved,
  notifyDisbursementRejected
};
