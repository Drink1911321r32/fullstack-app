const cron = require('node-cron');
const { pool } = require('../config/db');

let penaltyRefundCronJob = null;

// ===================================================
// Credit Recovery Cron Job
// คืนเครดิตทีละน้อย: 5 เครดิต/7 วัน จนถึง 100
// ใช้สำหรับผู้ที่เครดิตติดลบหรือต่ำกว่า 100
// ทำงานทุกวันเวลา 01:00 น.
// ===================================================

const startPenaltyRefundCron = () => {
  // รันทุกวันเวลา 01:00 น.
  const cronSchedule = '0 1 * * *';
  
  penaltyRefundCronJob = cron.schedule(cronSchedule, async () => {
    const startTime = Date.now();
    try {
      // console.log('[Penalty Refund Cron] Starting refund processing...');
      const result = await processPenaltyRefunds();
      const duration = Date.now() - startTime;
      // console.log(`[Penalty Refund Cron] Completed in ${duration}ms. Processed: ${result.processed}, Completed: ${result.completed}`);
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`[Penalty Refund Cron] Error after ${duration}ms:`, error.message);
    }
  }, {
    scheduled: true,
    timezone: 'Asia/Bangkok',
    runOnInit: false,
    name: 'PenaltyRefund'
  });
};

const stopPenaltyRefundCron = () => {
  if (penaltyRefundCronJob) {
    penaltyRefundCronJob.stop();
    penaltyRefundCronJob.destroy();
    penaltyRefundCronJob = null;
  }
};

async function processPenaltyRefunds() {
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();
    
    // ดึง penalty_refund_schedule ที่ next_refund_date <= วันนี้ และยังไม่เสร็จ
    const [schedulesToProcess] = await connection.query(`
      SELECT 
        prs.schedule_id,
        prs.transaction_id,
        prs.member_id,
        prs.total_penalty,
        prs.refunded_amount,
        prs.next_refund_date,
        prs.is_completed,
        m.credit,
        m.first_name,
        m.last_name
      FROM penalty_refund_schedule prs
      LEFT JOIN members m ON prs.member_id = m.member_id
      WHERE prs.is_completed = FALSE
        AND prs.next_refund_date IS NOT NULL
        AND prs.next_refund_date <= CURDATE()
        AND m.status = 'active'
      ORDER BY prs.next_refund_date ASC
      LIMIT 100
    `);
    
    if (!schedulesToProcess || schedulesToProcess.length === 0) {
      await connection.commit();
      return { processed: 0, completed: 0 };
    }
    
    let processedCount = 0;
    let completedCount = 0;
    
    // Process in chunks to avoid blocking
    const CHUNK_SIZE = 10;
    for (let i = 0; i < schedulesToProcess.length; i += CHUNK_SIZE) {
      const chunk = schedulesToProcess.slice(i, i + CHUNK_SIZE);
      
      await Promise.all(chunk.map(async (schedule) => {
        try {
          const {
            schedule_id,
            transaction_id,
            member_id,
            total_penalty,
            refunded_amount,
            credit
          } = schedule;
          
          // คำนวณเครดิตที่จะคืน: 5 เครดิตต่อการ refund
          const refundAmount = 5;
          const newRefundedAmount = (refunded_amount || 0) + refundAmount;
          
          // คำนวณเครดิตใหม่ของผู้ใช้
          const newCredit = credit + refundAmount;
          
          // ตรวจสอบว่าการ refund เสร็จแล้วหรือไม่ (ได้เครดิตครบ 100)
          const isCompleted = newCredit >= 100;
          
          // Batch operations
          const operations = [];
          
          // บันทึก credit transaction สำหรับ refund
          operations.push(connection.query(
            `INSERT INTO credit_transactions 
            (member_id, amount, transaction_type, reference_type, reference_id, description, balance_after, created_at) 
            VALUES (?, ?, 'refund', 'borrowing', ?, ?, ?, NOW())`,
            [
              member_id,
              refundAmount,
              transaction_id,
              `คืนเครดิตจากค่าปรับ (รอบที่ ${Math.ceil(newRefundedAmount / 5)}) - 5 เครดิต`,
              newCredit
            ]
          ));
          
          // อัพเดท credit ของ member
          operations.push(connection.query(
            'UPDATE members SET credit = ? WHERE member_id = ?',
            [newCredit, member_id]
          ));
          
          // อัพเดท penalty_refund_schedule
          if (isCompleted) {
            // ปิด schedule เพราะเครดิตครบ 100 แล้ว
            operations.push(connection.query(
              `UPDATE penalty_refund_schedule 
               SET is_completed = TRUE, 
                   refunded_amount = ?,
                   last_refund_date = CURDATE(),
                   updated_at = NOW()
               WHERE schedule_id = ?`,
              [newRefundedAmount, schedule_id]
            ));
            completedCount++;
          } else {
            // ยังไม่เสร็จ ตั้ง next_refund_date ให้ 7 วันข้างหน้า
            operations.push(connection.query(
              `UPDATE penalty_refund_schedule 
               SET refunded_amount = ?,
                   next_refund_date = DATE_ADD(CURDATE(), INTERVAL 7 DAY),
                   last_refund_date = CURDATE(),
                   updated_at = NOW()
               WHERE schedule_id = ?`,
              [newRefundedAmount, schedule_id]
            ));
          }
          
          await Promise.all(operations);
          processedCount++;
        } catch (error) {
          console.error(`[Penalty Refund Cron] Error processing schedule ${schedule.schedule_id}:`, error.message);
        }
      }));
      
      // Yield to event loop
      await new Promise(resolve => setImmediate(resolve));
    }
    
    await connection.commit();
    return { processed: processedCount, completed: completedCount };
  } catch (error) {
    await connection.rollback();
    console.error('❌ [Penalty Refund Cron] เกิดข้อผิดพลาด:', error);
    throw error;
  } finally {
    connection.release();
  }
}

// กำหนดตารางเวลา: ทุกวันเวลา 01:00 น.
module.exports = {
  startPenaltyRefundCron,
  stopPenaltyRefundCron,
  processPenaltyRefunds
};
