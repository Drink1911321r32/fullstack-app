const { pool } = require('../config/db');
const { notifyCreditChange, notifyCreditAdjustmentToAdmins } = require('../utils/notificationHelper');

/**
 * ดึงประวัติเครดิตของผู้ใช้
 */
const getUserCreditHistory = async (req, res) => {
  try {
    const userId = req.user.member_id;
    const { limit = 50, offset = 0 } = req.query;

    const [transactions] = await pool.query(
      `SELECT 
        ct.*,
        m.first_name,
        m.last_name,
        a.first_name as creator_first_name,
        a.last_name as creator_last_name
      FROM credit_transactions ct
      LEFT JOIN members m ON ct.member_id = m.member_id
      LEFT JOIN admins a ON ct.created_by_admin = a.admin_id
      WHERE ct.member_id = ?
      ORDER BY ct.created_at DESC
      LIMIT ? OFFSET ?`,
      [userId, parseInt(limit), parseInt(offset)]
    );

    // ดึงเครดิตปัจจุบัน
    const [user] = await pool.query(
      'SELECT credit FROM members WHERE member_id = ?',
      [userId]
    );

    res.json({
      success: true,
      data: {
        currentCredit: user[0]?.credit || 0,
        transactions
      }
    });
  } catch (error) {
    console.error('Error fetching credit history:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงประวัติเครดิต',
      error: error.message
    });
  }
};

/**
 * ดึงประวัติเครดิตของผู้ใช้ทั้งหมด (Admin)
 */
const getAllCreditHistory = async (req, res) => {
  try {
    const { userId, limit = 100, offset = 0 } = req.query;

    let query = `
      SELECT 
        ct.*,
        m.first_name,
        m.last_name,
        m.email,
        m.profile_image,
        a.first_name as creator_first_name,
        a.last_name as creator_last_name
      FROM credit_transactions ct
      LEFT JOIN members m ON ct.member_id = m.member_id
      LEFT JOIN admins a ON ct.created_by_admin = a.admin_id
    `;

    const params = [];
    
    if (userId) {
      query += ' WHERE ct.member_id = ?';
      params.push(userId);
    }

    query += ' ORDER BY ct.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const [transactions] = await pool.query(query, params);

    res.json({
      success: true,
      data: transactions
    });
  } catch (error) {
    console.error('Error fetching all credit history:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงประวัติเครดิต',
      error: error.message
    });
  }
};

/**
 * เพิ่ม/ลดเครดิตผู้ใช้ด้วยตนเอง (Admin)
 */
const adjustUserCredit = async (req, res) => {
  const connection = await pool.getConnection();
  
  try {
    const { userId, amount, description } = req.body;
    const adminId = req.user.admin_id;

    if (!userId || !amount || amount === 0) {
      return res.status(400).json({
        success: false,
        message: 'กรุณาระบุผู้ใช้และจำนวนเครดิตที่ต้องการปรับ'
      });
    }

    await connection.beginTransaction();

    // ดึงข้อมูลผู้ใช้
    // 🔒 Lock user row to prevent concurrent credit adjustments
    const [user] = await connection.query(
      'SELECT credit, first_name, last_name FROM members WHERE member_id = ? FOR UPDATE',
      [userId]
    );

    if (user.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'ไม่พบผู้ใช้นี้'
      });
    }

    // คำนวณเครดิตใหม่ (อนุญาตให้ติดลบได้)
    const newCredit = user[0].credit + parseInt(amount);

    // อัปเดทเครดิต
    await connection.query(
      'UPDATE members SET credit = ?, updated_at = NOW() WHERE member_id = ?',
      [newCredit, userId]
    );

    // บันทึกประวัติ
    await connection.query(
      `INSERT INTO credit_transactions 
      (member_id, amount, transaction_type, reference_type, reference_id, description, balance_after, created_by_admin, created_at) 
      VALUES (?, ?, 'adjustment', 'manual', NULL, ?, ?, ?, NOW())`,
      [
        userId,
        parseInt(amount),
        description || `ปรับเครดิตโดย Admin`,
        newCredit,
        adminId
      ]
    );

    await connection.commit();

    // สร้างการแจ้งเตือนให้ผู้ใช้ (non-blocking)
    notifyCreditChange(userId, {
      amount: parseInt(amount),
      description: description || `ปรับเครดิตโดย Admin`,
      balance_after: newCredit
    });

    // สร้างการแจ้งเตือนให้ Admin คนอื่นๆ (non-blocking)
    notifyCreditAdjustmentToAdmins(userId, {
      amount: parseInt(amount),
      balance_after: newCredit
    }, adminId);

    res.json({
      success: true,
      message: `ปรับเครดิตสำเร็จ ${amount > 0 ? '+' : ''}${amount} คะแนน`,
      data: {
        previousCredit: user[0].credit,
        newCredit,
        amount: parseInt(amount)
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error adjusting credit:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการปรับเครดิต',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

/**
 * ประมวลผล penalty refund มาตรา 5 เครดิต/สัปดาห์
 */
const processRefunds = async (req, res) => {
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
      return res.json({
        success: true,
        data: {
          processed: 0,
          completed: 0,
          message: 'ไม่มีการ refund ที่ครบกำหนด'
        }
      });
    }
    
    let processedCount = 0;
    let completedCount = 0;
    const results = [];
    
    for (const schedule of schedulesToProcess) {
      try {
        const {
          schedule_id,
          transaction_id,
          member_id,
          total_penalty,
          refunded_amount,
          credit,
          first_name,
          last_name
        } = schedule;
        
        // คำนวณเครดิตที่จะคืน: 5 เครดิตต่อการ refund
        const refundAmount = 5;
        const newRefundedAmount = (refunded_amount || 0) + refundAmount;
        
        // คำนวณเครดิตใหม่ของผู้ใช้
        const newCredit = credit + refundAmount;
        
        // ตรวจสอบว่าการ refund เสร็จแล้วหรือไม่ (ได้เครดิตครบ 100)
        const isCompleted = newCredit >= 100;
        
        // บันทึก credit transaction สำหรับ refund
        await connection.query(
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
        );
        
        // อัพเดท credit ของ member
        await connection.query(
          'UPDATE members SET credit = ? WHERE member_id = ?',
          [newCredit, member_id]
        );
        
        // อัพเดท penalty_refund_schedule
        if (isCompleted) {
          // ปิด schedule เพราะเครดิตครบ 100 แล้ว
          await connection.query(
            `UPDATE penalty_refund_schedule 
             SET is_completed = TRUE, 
                 refunded_amount = ?,
                 last_refund_date = CURDATE(),
                 updated_at = NOW()
             WHERE schedule_id = ?`,
            [newRefundedAmount, schedule_id]
          );
          completedCount++;
        } else {
          // ยังไม่เสร็จ ตั้ง next_refund_date ให้ 7 วันข้างหน้า
          await connection.query(
            `UPDATE penalty_refund_schedule 
             SET refunded_amount = ?,
                 next_refund_date = DATE_ADD(CURDATE(), INTERVAL 7 DAY),
                 last_refund_date = CURDATE(),
                 updated_at = NOW()
             WHERE schedule_id = ?`,
            [newRefundedAmount, schedule_id]
          );
        }
        
        processedCount++;
        results.push({
          memberId: member_id,
          memberName: `${first_name} ${last_name}`,
          refundAmount: refundAmount,
          newCredit: newCredit,
          isCompleted: isCompleted
        });
      } catch (error) {
        console.error(`Error processing schedule ${schedule.schedule_id}:`, error.message);
      }
    }
    
    await connection.commit();
    
    res.json({
      success: true,
      data: {
        processed: processedCount,
        completed: completedCount,
        results: results,
        message: `ประมวลผล ${processedCount} รายการ, เสร็จสมบูรณ์ ${completedCount} รายการ`
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error in processRefunds:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการคืนเครดิต',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

module.exports = {
  getUserCreditHistory,
  getAllCreditHistory,
  adjustUserCredit,
  processRefunds
};
