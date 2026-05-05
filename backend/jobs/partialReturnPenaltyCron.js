const cron = require('node-cron');
const { pool } = require('../config/db');
const { notifyCreditChange } = require('../utils/notificationHelper');
const { getPenaltyCreditPerDay, getPenaltyCreditPerHour, calculatePenalty, calculatePenaltyWithType, getPenaltyType } = require('../utils');

let partialReturnCronJob = null;

/**
 * Cron Job สำหรับหักเครดิตอัตโนมัติสำหรับการคืนไม่ครบ
 * รันทุกวันเวลา 00:30 น.
 * 
 * กฎการหักเครดิต:
 * - หัก 5 เครดิต/วัน/ชิ้นที่ขาด
 * - ทำงานต่อเนื่องจนกว่าจะคืนครบ
 * - เมื่อคืนครบ ผู้ใช้จะได้รับคืนเครดิตในอัตรา 5 เครดิต/7 วัน
 */
const startPartialReturnPenaltyCron = () => {
  // รันทุกวันเวลา 00:30 น.
  const cronSchedule = '30 0 * * *';
  
  partialReturnCronJob = cron.schedule(cronSchedule, async () => {
    const startTime = Date.now();
    try {
      // console.log('[Penalty Cron] Starting penalty processing...');
      const result = await processPartialReturnPenalties();
      const duration = Date.now() - startTime;
      // console.log(`[Penalty Cron] Completed in ${duration}ms. Processed: ${result.penaltyCount}, Deducted: ${result.totalDeducted}`);
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`[Penalty Cron] Error after ${duration}ms:`, error.message);
    }
  }, {
    scheduled: true,
    timezone: 'Asia/Bangkok',
    runOnInit: false,
    name: 'PartialReturnPenalty'
  });
};

const stopPartialReturnPenaltyCron = () => {
  if (partialReturnCronJob) {
    partialReturnCronJob.stop();
    partialReturnCronJob.destroy();
    partialReturnCronJob = null;
  }
};

/**
 * ประมวลผลการหักเครดิตสำหรับรายการที่คืนไม่ครบ
 */
const processPartialReturnPenalties = async () => {
  const connection = await pool.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split('T')[0];
    
    // หารายการที่ยังคืนไม่ครบและเกินกำหนดคืน
    const [partialReturns] = await connection.query(`
      SELECT 
        bt.transaction_id,
        bt.member_id,
        bt.equipment_id,
        bt.quantity_borrowed,
        bt.total_returned,
        bt.expected_return_date,
        bt.penalty_type,
        bt.penalty_value,
        e.equipment_name,
        e.credit as equipment_credit,
        m.credit as user_credit,
        m.first_name,
        m.last_name,
        (bt.quantity_borrowed - COALESCE(bt.total_returned, 0)) as missing_quantity,
        TIMESTAMPDIFF(HOUR, bt.expected_return_date, NOW()) as hours_overdue,
        CEIL(TIMESTAMPDIFF(HOUR, bt.expected_return_date, NOW()) / 24) as days_overdue
      FROM borrowing_transactions bt
      JOIN equipments e ON bt.equipment_id = e.equipment_id
      JOIN members m ON bt.member_id = m.member_id
      WHERE bt.status IN ('Approved', 'Borrowed')
        AND bt.is_returned = FALSE
        AND (bt.quantity_borrowed - COALESCE(bt.total_returned, 0)) > 0
        AND bt.expected_return_date < NOW()
    `);
    
    let penaltyCount = 0;
    let totalDeducted = 0;
    
    // ดึง penalty rate และประเภท 1 ครั้งเพื่อลด query
    const hourlyPenalty = await getPenaltyCreditPerHour();
    const penaltyType = await getPenaltyType();
    
    // console.log(`[Penalty Cron] Using penalty type: ${penaltyType}, rate: ${hourlyPenalty}`);
    
    // Process in chunks to avoid blocking event loop
    const CHUNK_SIZE = 10;
    for (let i = 0; i < partialReturns.length; i += CHUNK_SIZE) {
      const chunk = partialReturns.slice(i, i + CHUNK_SIZE);
      
      // Process chunk concurrently but with limited parallelism
      await Promise.all(chunk.map(async (record) => {
        try {
          const missingQty = record.missing_quantity;
          const hoursOverdue = record.hours_overdue;
          
          // ใช้ penalty snapshot จากตอนยืม (จาก borrowing_transactions)
          const recordPenaltyType = record.penalty_type || 'hour';
          const recordPenaltyValue = record.penalty_value || hourlyPenalty;
          
          // คำนวณค่าปรับตามประเภทและค่าที่บันทึกไว้ตอนยืม
          const penaltyPerItem = calculatePenaltyWithType(hoursOverdue, recordPenaltyType, recordPenaltyValue);
          const penaltyAmount = penaltyPerItem * missingQty;
          
          const penaltyUnit = recordPenaltyType === 'day' 
            ? `${Math.ceil(hoursOverdue / 24)} วัน` 
            : `${hoursOverdue} ชั่วโมง`;
          
          // ตรวจสอบว่าวันนี้หักไปแล้วหรือยัง
          const [existingPenalty] = await connection.query(
            `SELECT penalty_id FROM partial_return_penalties 
             WHERE borrowing_id = ? AND penalty_date = ?`,
            [record.transaction_id, todayStr]
          );
          
          if (existingPenalty.length > 0) {
            return;
          }
          
          // หักเครดิตและดึงค่าใหม่ใน 1 query
          const [updateResult] = await connection.query(
            'UPDATE members SET credit = credit - ? WHERE member_id = ?',
            [penaltyAmount, record.member_id]
          );
          
          const [userAfter] = await connection.query(
            'SELECT credit FROM members WHERE member_id = ?',
            [record.member_id]
          );
          
          const newBalance = userAfter[0].credit;
          
          // บันทึกค่าปรับสะสม (หากจำเป็น - แต่ระบบใหม่ไม่จำเป็นต้องใช้)
          // const newAccumulated = (record.accumulated_penalty || 0) + penaltyAmount;
          
          await Promise.all([
            // บันทึกในตาราง partial_return_penalties
            connection.query(
              `INSERT INTO partial_return_penalties 
              (borrowing_id, member_id, penalty_date, missing_quantity, daily_penalty, credit_deducted, balance_after, notes)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                record.transaction_id,
                record.member_id,
                todayStr,
                missingQty,
                recordPenaltyValue,
                penaltyAmount,
                newBalance,
                `หักอัตโนมัติ: คืน${record.equipment_name}ไม่ครบ ${missingQty} ชิ้น (เกินกำหนด ${penaltyUnit}) - หัก ${penaltyAmount} เครดิต (${recordPenaltyValue}/${recordPenaltyType === 'day' ? 'วัน' : 'ชม.'}/${missingQty}ชิ้น)`
              ]
            ),
            // อัปเดทวันที่หักค่าปรับล่าสุด (ไม่อัปเดท accumulated_penalty เพราะไม่มี column นี้แล้ว)
            connection.query(
              `UPDATE borrowing_transactions 
               SET last_penalty_date = ?
               WHERE transaction_id = ?`,
              [todayStr, record.transaction_id]
            ),
            // บันทึกประวัติเครดิต
            connection.query(
              `INSERT INTO credit_transactions 
              (member_id, amount, transaction_type, reference_type, reference_id, description, balance_after, created_at)
              VALUES (?, ?, 'penalty', 'borrowing', ?, ?, ?, NOW())`,
              [
                record.member_id,
                -penaltyAmount,
                record.transaction_id,
                `ค่าปรับคืนไม่ครบ: ${record.equipment_name} (${missingQty} ชิ้น × ${penaltyUnit} × ${recordPenaltyValue} เครดิต/${recordPenaltyType === 'day' ? 'วัน' : 'ชม.'})`,
                newBalance
              ]
            )
          ]);
          
          // แจ้งเตือนผู้ใช้แบบไม่รอ (non-blocking)
          notifyCreditChange(record.member_id, {
            amount: -penaltyAmount,
            description: `หักค่าปรับคืน${record.equipment_name}ไม่ครบ ${missingQty} ชิ้น (${penaltyAmount} เครดิต)`,
            balance_after: newBalance
          }).catch(err => console.error('[Penalty Cron] Notification error:', err.message));
          
          penaltyCount++;
          totalDeducted += penaltyAmount;
        } catch (error) {
          console.error(`[Penalty Cron] Error processing record ${record.transaction_id}:`, error.message);
        }
      }));
      
      // Yield to event loop between chunks
      await new Promise(resolve => setImmediate(resolve));
    }
    
    await connection.commit();
    
    return {
      penaltyCount,
      totalDeducted,
      processedDate: todayStr
    };
    
  } catch (error) {
    await connection.rollback();
    console.error('❌ Error processing penalties:', error);
    throw error;
  } finally {
    connection.release();
  }
};

/**
 * รัน manual สำหรับ testing
 */
const runManualPenaltyCheck = async () => {
  try {
    const result = await processPartialReturnPenalties();
    return result;
  } catch (error) {
    console.error('❌ เกิดข้อผิดพลาด:', error);
    throw error;
  }
};

module.exports = {
  startPartialReturnPenaltyCron,
  stopPartialReturnPenaltyCron,
  processPartialReturnPenalties
};
