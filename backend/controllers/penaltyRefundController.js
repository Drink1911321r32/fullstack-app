const { pool } = require('../config/db');
const { processPenaltyRefunds } = require('../jobs/penaltyRefundCron');

/**
 * Admin endpoint เพื่อรัน penalty refund ด้วยตนเอง
 */
const manualProcessPenaltyRefund = async (req, res) => {
  try {
    console.log('[Manual Refund] Admin ID:', req.user.admin_id);
    
    // เรียกใช้ฟังก์ชัน refund
    const result = await processPenaltyRefunds();
    
    res.json({
      success: true,
      message: 'การ refund เครดิตสำเร็จแล้ว',
      data: {
        processed: result.processed,
        completed: result.completed
      }
    });
  } catch (error) {
    console.error('[Manual Refund] Error:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการประมวลผล refund',
      error: error.message
    });
  }
};

/**
 * ดึงข้อมูลสถานะ penalty refund schedule
 */
const getPenaltyRefundStatus = async (req, res) => {
  try {
    const [schedules] = await pool.query(`
      SELECT 
        prs.schedule_id,
        prs.transaction_id,
        prs.member_id,
        prs.total_penalty,
        prs.refunded_amount,
        prs.next_refund_date,
        prs.is_completed,
        prs.last_refund_date,
        m.first_name,
        m.last_name,
        m.email,
        m.credit
      FROM penalty_refund_schedule prs
      LEFT JOIN members m ON prs.member_id = m.member_id
      ORDER BY 
        CASE WHEN prs.is_completed = 0 THEN 0 ELSE 1 END,
        prs.next_refund_date ASC
      LIMIT 100
    `);

    res.json({
      success: true,
      data: schedules
    });
  } catch (error) {
    console.error('[Get Refund Status] Error:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงข้อมูล',
      error: error.message
    });
  }
};

module.exports = {
  manualProcessPenaltyRefund,
  getPenaltyRefundStatus
};
