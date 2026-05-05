const { pool } = require('../config/db');

/**
 * ดึงการแจ้งเตือนของผู้ใช้
 */
const getUserNotifications = async (req, res) => {
  try {
    const userId = req.user.member_id || req.user.admin_id;
    const userType = req.user.user_type; // 'admin' or 'member'
    const { type, is_read, limit = 50 } = req.query;
    
    // console.log('[Notifications] Fetching for userId:', userId, 'user_type:', userType);

    let query = `
      SELECT 
        notification_id,
        member_id,
        admin_id,
        type,
        title,
        message,
        is_read,
        priority,
        reference_type,
        reference_id,
        created_at,
        read_at
      FROM notifications
      WHERE 
    `;

    const params = [];

    // แยก query ตาม user type - ต้องมี AND admin_id IS NULL/member_id IS NULL เพื่อป้องกัน notification ที่มีทั้งสองค่า
    if (userType === 'admin') {
      query += `admin_id = ? AND member_id IS NULL`;
      params.push(userId);
    } else {
      query += `member_id = ? AND admin_id IS NULL`;
      params.push(userId);
    }

    if (type && type !== 'all') {
      query += ` AND type = ?`;
      params.push(type);
    }

    if (is_read !== undefined && is_read !== 'all') {
      query += ` AND is_read = ?`;
      params.push(is_read === 'true' || is_read === '1');
    }

    query += ` ORDER BY created_at DESC LIMIT ?`;
    params.push(parseInt(limit));

    const [notifications] = await pool.query(query, params);

    // นับจำนวนการแจ้งเตือนที่ยังไม่อ่าน (แยกตาม user type)
    let unreadQuery = 'SELECT COUNT(*) as count FROM notifications WHERE ';
    let unreadParams = [];
    
    if (userType === 'admin') {
      unreadQuery += 'admin_id = ? AND member_id IS NULL AND is_read = FALSE';
      unreadParams.push(userId);
    } else {
      unreadQuery += 'member_id = ? AND admin_id IS NULL AND is_read = FALSE';
      unreadParams.push(userId);
    }
    
    const [unreadCount] = await pool.query(unreadQuery, unreadParams);

    res.status(200).json({
      success: true,
      data: {
        notifications,
        unread_count: unreadCount[0].count
      },
      message: 'ดึงการแจ้งเตือนสำเร็จ'
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงการแจ้งเตือน',
      error: error.message
    });
  }
};

/**
 * ทำเครื่องหมายว่าอ่านแล้ว
 */
const markAsRead = async (req, res) => {
  try {
    const userId = req.user.member_id || req.user.admin_id;
    const userType = req.user.user_type;
    const { notification_id } = req.params;

    let query, params;
    
    // แยกตาม user type - admin ทำได้เฉพาะของ admin, member ทำได้เฉพาะของ member
    if (userType === 'admin') {
      query = 'UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE notification_id = ? AND admin_id = ? AND member_id IS NULL';
      params = [notification_id, userId];
    } else {
      query = 'UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE notification_id = ? AND member_id = ? AND admin_id IS NULL';
      params = [notification_id, userId];
    }

    const [result] = await pool.query(query, params);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'ไม่พบการแจ้งเตือน'
      });
    }

    res.status(200).json({
      success: true,
      message: 'ทำเครื่องหมายว่าอ่านแล้ว'
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาด',
      error: error.message
    });
  }
};

/**
 * ทำเครื่องหมายทั้งหมดว่าอ่านแล้ว
 */
const markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.member_id || req.user.admin_id;
    const userType = req.user.user_type;

    let query, params;
    
    // แยกตาม user type - admin ทำได้เฉพาะของ admin, member ทำได้เฉพาะของ member
    if (userType === 'admin') {
      query = 'UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE admin_id = ? AND member_id IS NULL AND is_read = FALSE';
      params = [userId];
    } else {
      query = 'UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE member_id = ? AND admin_id IS NULL AND is_read = FALSE';
      params = [userId];
    }

    await pool.query(query, params);

    res.status(200).json({
      success: true,
      message: 'ทำเครื่องหมายทั้งหมดว่าอ่านแล้ว'
    });
  } catch (error) {
    console.error('Error marking all as read:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาด',
      error: error.message
    });
  }
};

/**
 * ลบการแจ้งเตือน
 */
const deleteNotification = async (req, res) => {
  try {
    const userId = req.user.member_id || req.user.admin_id;
    const userType = req.user.user_type;
    const { notification_id } = req.params;

    // ตรวจสอบว่าการแจ้งเตือนมีอยู่จริงหรือไม่
    const [checkNotification] = await pool.query(
      'SELECT notification_id, admin_id, member_id FROM notifications WHERE notification_id = ?',
      [notification_id]
    );

    if (checkNotification.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'ไม่พบการแจ้งเตือนที่ต้องการลบ'
      });
    }

    const notification = checkNotification[0];
    
    // Log เพื่อ debug
    console.log(`[Delete Notification] ID: ${notification_id}, User: ${userId} (${userType}), Notification owner - member_id: ${notification.member_id}, admin_id: ${notification.admin_id}`);

    let query, params;
    
    // แยกตาม user type - admin ลบได้เฉพาะของ admin, member ลบได้เฉพาะของ member
    if (userType === 'admin') {
      // ตรวจสอบว่า notification นี้เป็นของ admin คนนี้จริงหรือไม่ (member_id ต้องเป็น NULL)
      if (notification.admin_id !== userId || notification.member_id !== null) {
        console.log(`[Delete Notification] Permission denied - Admin ${userId} trying to delete admin_id ${notification.admin_id}, member_id ${notification.member_id}'s notification`);
        return res.status(403).json({
          success: false,
          message: 'คุณไม่มีสิทธิ์ลบการแจ้งเตือนนี้'
        });
      }
      query = 'DELETE FROM notifications WHERE notification_id = ? AND admin_id = ? AND member_id IS NULL';
      params = [notification_id, userId];
    } else {
      // ตรวจสอบว่า notification นี้เป็นของ member คนนี้จริงหรือไม่ (admin_id ต้องเป็น NULL)
      if (notification.member_id !== userId || notification.admin_id !== null) {
        console.log(`[Delete Notification] Permission denied - Member ${userId} trying to delete member_id ${notification.member_id}, admin_id ${notification.admin_id}'s notification`);
        return res.status(403).json({
          success: false,
          message: 'คุณไม่มีสิทธิ์ลบการแจ้งเตือนนี้'
        });
      }
      query = 'DELETE FROM notifications WHERE notification_id = ? AND member_id = ? AND admin_id IS NULL';
      params = [notification_id, userId];
    }

    const [result] = await pool.query(query, params);

    if (result.affectedRows === 0) {
      return res.status(403).json({
        success: false,
        message: 'คุณไม่มีสิทธิ์ลบการแจ้งเตือนนี้'
      });
    }

    console.log(`[Delete Notification] Successfully deleted notification ${notification_id}`);

    res.status(200).json({
      success: true,
      message: 'ลบการแจ้งเตือนสำเร็จ'
    });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาด',
      error: error.message
    });
  }
};

/**
 * สร้างการแจ้งเตือน (สำหรับระบบภายใน)
 */
const createNotification = async (userId, data, isAdmin = false) => {
  try {
    const { type, title, message, priority = 'medium', reference_id = null, reference_type = null } = data;

    // ตรวจสอบและแปลงค่า undefined/null ให้เป็นค่า default
    const safeTitle = (title && title !== 'undefined' && title !== 'null' && String(title).trim()) 
      ? String(title).trim() 
      : 'การแจ้งเตือน';
    
    const safeMessage = (message && message !== 'undefined' && message !== 'null' && String(message).trim()) 
      ? String(message).trim() 
      : 'มีการแจ้งเตือนใหม่';

    // แยกว่าจะใส่ใน member_id หรือ admin_id
    const memberId = isAdmin ? null : userId;
    const adminId = isAdmin ? userId : null;

    const [result] = await pool.query(
      `INSERT INTO notifications (member_id, admin_id, type, title, message, priority, reference_id, reference_type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [memberId, adminId, type, safeTitle, safeMessage, priority, reference_id, reference_type]
    );

    return {
      success: true,
      notification_id: result.insertId
    };
  } catch (error) {
    console.error('Error creating notification:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

/**
 * Validation function เพื่อตรวจสอบว่า user มีสิทธิ์เข้าถึง notification นี้หรือไม่
 */
const canAccessNotification = (notification, userId, userType) => {
  if (userType === 'admin') {
    // Admin สามารถเข้าถึง notification ของ admin เท่านั้น (member_id = NULL)
    return notification.admin_id === userId && notification.member_id === null;
  } else {
    // Member สามารถเข้าถึง notification ของ member เท่านั้น (admin_id = NULL)
    return notification.member_id === userId && notification.admin_id === null;
  }
};

/**
 * ดึงการแจ้งเตือนทั้งหมด (Admin)
 */
const getAllNotifications = async (req, res) => {
  try {
    const userId = req.user.member_id || req.user.admin_id;
    const userType = req.user.user_type; // 'admin' หรือ 'member'
    const { type, is_read, limit = 100, user_id } = req.query;

    // console.log('[Admin Notifications] Fetching for userId:', userId, 'userType:', userType);

    let query = `
      SELECT 
        n.notification_id,
        COALESCE(n.member_id, n.admin_id) as user_id,
        n.member_id,
        n.admin_id,
        n.type,
        n.title,
        n.message,
        n.is_read,
        n.priority,
        n.reference_id,
        n.reference_type,
        n.created_at,
        n.read_at,
        COALESCE(m.first_name, a.first_name) as first_name,
        COALESCE(m.last_name, a.last_name) as last_name,
        COALESCE(m.email, a.email) as email
      FROM notifications n
      LEFT JOIN members m ON n.member_id = m.member_id
      LEFT JOIN admins a ON n.admin_id = a.admin_id
      WHERE 1=1
    `;

    const params = [];

    // Admin เห็นเฉพาะของ admin, Member เห็นเฉพาะของ member
    if (userType === 'admin') {
      query += ` AND n.admin_id = ? AND n.member_id IS NULL`;
      params.push(userId);
    } else {
      query += ` AND n.member_id = ? AND n.admin_id IS NULL`;
      params.push(userId);
    }

    if (user_id) {
      query += ` AND COALESCE(n.member_id, n.admin_id) = ?`;
      params.push(user_id);
    }

    if (type && type !== 'all') {
      query += ` AND n.type = ?`;
      params.push(type);
    }

    if (is_read !== undefined && is_read !== 'all') {
      query += ` AND n.is_read = ?`;
      params.push(is_read === 'true' || is_read === '1');
    }

    query += ` ORDER BY n.created_at DESC LIMIT ?`;
    params.push(parseInt(limit));

    const [notifications] = await pool.query(query, params);

    // นับจำนวนทั้งหมดและยังไม่อ่าน
    let statsQuery = `
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN is_read = FALSE THEN 1 ELSE 0 END) as unread
      FROM notifications
      WHERE 1=1
    `;
    const statsParams = [];

    if (userType === 'admin') {
      statsQuery += ` AND admin_id = ? AND member_id IS NULL`;
      statsParams.push(userId);
    } else {
      statsQuery += ` AND member_id = ? AND admin_id IS NULL`;
      statsParams.push(userId);
    }

    const [stats] = await pool.query(statsQuery, statsParams);

    // console.log('[Admin Notifications] Found', notifications.length, 'notifications');

    res.status(200).json({
      success: true,
      data: {
        notifications,
        stats: stats[0]
      },
      message: 'ดึงการแจ้งเตือนสำเร็จ'
    });
  } catch (error) {
    console.error('Error fetching all notifications:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงการแจ้งเตือน',
      error: error.message
    });
  }
};

// SSE clients tracking
const sseClients = new Map();

/**
 * Stream notifications แบบ real-time ด้วย SSE
 */
const streamNotifications = (req, res) => {
  const userId = req.user.member_id || req.user.admin_id;
  const userType = req.user.user_type; // 'admin' หรือ 'member'

  // console.log(`[SSE] User ${userId} (${userType}) connecting...`);

  // ปิด request timeout สำหรับ SSE (เพื่อให้ connection ไม่ถูกตัด)
  req.setTimeout(0);
  res.setTimeout(0);

  // ตั้งค่า SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  // เก็บ client connection พร้อม user metadata
  if (!sseClients.has(userId)) {
    sseClients.set(userId, []);
  }
  
  // เก็บทั้ง response และ userType เพื่อ security check
  const clientInfo = { 
    res, 
    userId, 
    userType,
    connectedAt: new Date() 
  };
  sseClients.get(userId).push(clientInfo);

  // ส่งข้อมูลเริ่มต้น
  res.write(`data: ${JSON.stringify({ 
    type: 'connected', 
    message: 'SSE connected',
    userId: userId,
    userType: userType 
  })}\n\n`);

  // ฟังก์ชัน cleanup
  const cleanup = () => {
    clearInterval(heartbeat);
    const clients = sseClients.get(userId);
    if (clients) {
      const index = clients.findIndex(client => client.res === res);
      if (index !== -1) {
        clients.splice(index, 1);
        // console.log(`[SSE] User ${userId} disconnected`);
      }
      if (clients.length === 0) {
        sseClients.delete(userId);
      }
    }
  };

  // ส่ง heartbeat ทุก 30 วินาที
  const heartbeat = setInterval(() => {
    try {
      // ตรวจสอบว่า response ยัง writable อยู่หรือไม่
      if (res.writable && !res.writableEnded) {
        res.write(`: heartbeat\n\n`);
      } else {
        clearInterval(heartbeat);
        cleanup();
      }
    } catch (error) {
      // ถ้า write ไม่สำเร็จ แสดงว่า connection ถูกปิดแล้ว
      clearInterval(heartbeat);
      cleanup();
    }
  }, 30000);

  // Cleanup เมื่อ client ตัดการเชื่อมต่อ
  req.on('close', () => {
    cleanup();
  });
  
  // Cleanup เมื่อเกิด error (ซ่อน error log เพราะเป็น expected behavior เมื่อ client disconnect)
  req.on('error', () => {
    cleanup();
  });
  
  res.on('error', () => {
    cleanup();
  });
};

/**
 * ส่ง notification แบบ real-time ไปยัง user (ปรับปรุง security)
 */
const sendNotificationToUser = (userId, notification) => {
  const clients = sseClients.get(userId);
  
  if (!clients || clients.length === 0) {
    // console.log(`[SSE] No clients connected for user ${userId}`);
    return;
  }

  // console.log(`[SSE] Sending notification to user ${userId}:`, {
  //   type: notification.type,
  //   notification_id: notification.notification_id
  // });

  const data = JSON.stringify({ type: 'notification', data: notification });
  
  // Filter out dead connections และเก็บเฉพาะที่ส่งสำเร็จ
  const activeClients = [];
  
  clients.forEach(clientInfo => {
    try {
      // Security check: ตรวจสอบว่า notification นี้เป็นของ user นี้จริง
      if (clientInfo.userId !== userId) {
        console.error(`[SSE Security] Attempted to send notification to wrong user! Expected: ${clientInfo.userId}, Got: ${userId}`);
        return;
      }

      // ตรวจสอบว่า response ยัง writable อยู่หรือไม่
      if (clientInfo.res.writable && !clientInfo.res.writableEnded) {
        clientInfo.res.write(`data: ${data}\n\n`);
        activeClients.push(clientInfo);
      }
    } catch (error) {
      // Silently ignore errors from dead connections
    }
  });
  
  // อัพเดต clients list ให้มีแต่ active connections
  if (activeClients.length !== clients.length) {
    if (activeClients.length === 0) {
      sseClients.delete(userId);
    } else {
      sseClients.set(userId, activeClients);
    }
  }
};

/**
 * ลบการแจ้งเตือนทั้งหมดของ Admin
 */
const deleteAllNotifications = async (req, res) => {
  try {
    const userId = req.user.member_id || req.user.admin_id;
    const userType = req.user.user_type;

    let query, params;
    
    // แยกตาม user type - admin ลบได้เฉพาะของ admin, member ลบได้เฉพาะของ member
    if (userType === 'admin') {
      query = 'DELETE FROM notifications WHERE admin_id = ? AND member_id IS NULL';
      params = [userId];
    } else {
      query = 'DELETE FROM notifications WHERE member_id = ? AND admin_id IS NULL';
      params = [userId];
    }

    const [result] = await pool.query(query, params);

    console.log(`[Delete All Notifications] User ${userId} (${userType}) deleted ${result.affectedRows} notifications`);

    res.status(200).json({
      success: true,
      message: `ลบการแจ้งเตือนสำเร็จ ${result.affectedRows} รายการ`,
      deletedCount: result.affectedRows
    });
  } catch (error) {
    console.error('Error deleting all notifications:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาด',
      error: error.message
    });
  }
};

module.exports = {
  getUserNotifications,
  getAllNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllNotifications,
  createNotification,
  streamNotifications,
  sendNotificationToUser,
  getUnreadNotifications,
  canAccessNotification
};

// เพิ่ม getUnreadNotifications method
async function getUnreadNotifications(req, res) {
  try {
    const userId = req.user.member_id || req.user.admin_id;
    const userType = req.user.user_type;
    
    let query = `
      SELECT 
        notification_id,
        member_id,
        admin_id,
        type as notification_type,
        title,
        message,
        reference_id as related_id,
        is_read,
        created_at
      FROM notifications
      WHERE 
    `;

    let params = [];
    
    // แยก query ตาม user type
    if (userType === 'admin') {
      query += `admin_id = ? AND member_id IS NULL AND is_read = FALSE`;
      params.push(userId);
    } else {
      query += `member_id = ? AND admin_id IS NULL AND is_read = FALSE`;
      params.push(userId);
    }
    
    query += ` ORDER BY created_at DESC`;
    
    const [notifications] = await pool.query(query, params);

    res.json({
      success: true,
      data: notifications,
      count: notifications.length,
      message: 'ดึงข้อมูลการแจ้งเตือนที่ยังไม่ได้อ่านสำเร็จ'
    });
  } catch (error) {
    console.error('Error in getUnreadNotifications:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงข้อมูลการแจ้งเตือน',
      error: error.message
    });
  }
}
