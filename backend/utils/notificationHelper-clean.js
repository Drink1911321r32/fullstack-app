const { createNotification, sendNotificationToUser } = require('../controllers/notificationController');
const { formatOverdueTime } = require('./index');
const { formatOverdueTime } = require('./index');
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
      }, true);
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
    console.error('Error notifying new borrow request:', error);
  }
};
const notifyBorrowApproved = async (borrowingData) => {
  try {
    const { pool } = require('../config/db');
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
      return;
    }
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
    console.error('Error notifying borrow approved:', error);
  }
};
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
    console.error('Error notifying borrow rejected:', error);
  }
};
const notifyReturnDueSoon = async (borrowingData) => {
  try {
    const { pool } = require('../config/db');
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
    let messageText;
    if (borrowingData.reminder_unit === 'hour') {
      const hours = Math.floor(borrowingData.hours_remaining);
      const minutes = borrowingData.minutes_remaining % 60;
      messageText = `${borrowingData.equipment_name} ครบกำหนดคืนในอีก ${hours} ชั่วโมง ${minutes} นาที`;
    } else {
      const days = borrowingData.days_remaining;
      messageText = `${borrowingData.equipment_name} ครบกำหนดคืนในอีก ${days} วัน`;
    }
    const result = await createNotification(borrowingData.user_id, {
      type: 'reminder',
      title: 'ใกล้ครบกำหนดคืน',
      message: messageText,
      priority: 'medium',
      reference_id: borrowingData.transaction_id,
      reference_type: 'borrowing'
    });
    if (result.success) {
      sendNotificationToUser(borrowingData.user_id, {
        notification_id: result.notification_id,
        type: 'reminder',
        title: 'ใกล้ครบกำหนดคืน',
        message: messageText,
        priority: 'medium',
        is_read: false,
        created_at: new Date()
      });
    }
  } catch (error) {
    console.error('Error notifying return due soon:', error);
  }
};
const notifyOverdue = async (borrowingData) => {
  try {
    const { pool } = require('../config/db');
    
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
    const [members] = await pool.query(`
      SELECT email, first_name, last_name 
      FROM members 
      WHERE member_id = ?
    `, [borrowingData.user_id]);
    const member = members[0];
    if (!member) {
      console.error(`Member not found: ${borrowingData.user_id}`);
      return;
    }

    // Format overdue time with minute precision
    const overdueTimeFormatted = formatOverdueTime(borrowingData.hours_overdue);

    const result = await createNotification(borrowingData.user_id, {
      type: 'overdue',
      title: 'เกินกำหนดคืน',
      message: `${borrowingData.equipment_name} เกินกำหนดคืน ${overdueTimeFormatted}`,
      priority: 'urgent',
      reference_id: borrowingData.transaction_id,
      reference_type: 'borrowing'
    });
    if (result.success) {
      sendNotificationToUser(borrowingData.user_id, {
        notification_id: result.notification_id,
        type: 'overdue',
        title: 'เกินกำหนดคืน',
        message: `${borrowingData.equipment_name} เกินกำหนดคืน ${overdueTimeFormatted}`,
        priority: 'urgent',
        is_read: false,
        created_at: new Date()
      });
    }
  } catch (error) {
    console.error('Error notifying overdue:', error);
  }
};
const notifyEquipmentReturned = async (returnData) => {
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
      console.error('Error notifying equipment returned:', error);
    }
  });
};
const notifyCreditChange = async (userId, creditData) => {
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
      console.error('Error notifying credit change:', error);
    }
  });
};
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
      }, true);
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
    console.error('Error notifying new disbursement request:', error);
  }
};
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
    console.error('Error notifying disbursement approved:', error);
  }
};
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
    console.error('Error notifying disbursement rejected:', error);
  }
};
module.exports = {
  notifyNewBorrowRequest,
  notifyBorrowApproved,
  notifyBorrowRejected,
  notifyReturnDueSoon,
  notifyOverdue,
  notifyEquipmentReturned,
  notifyCreditChange,
  notifyNewDisbursementRequest,
  notifyDisbursementApproved,
  notifyDisbursementRejected
};
