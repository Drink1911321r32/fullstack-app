const { pool } = require('../config/db');

/**
 * สคริปต์สำหรับ initialize reminder settings ในฐานข้อมูล
 * จะตรวจสอบและเพิ่ม settings ถ้ายังไม่มี
 */
const initializeReminderSettings = async () => {
  const connection = await pool.getConnection();
  try {
    // ตรวจสอบว่ามี reminder_unit อยู่แล้วหรือไม่
    const [reminderUnitExists] = await connection.query(
      'SELECT COUNT(*) as count FROM system_settings WHERE setting_key = ?',
      ['reminder_unit']
    );

    if (reminderUnitExists[0].count === 0) {
      await connection.query(
        `INSERT INTO system_settings (setting_key, setting_value, setting_type, description)
         VALUES (?, ?, ?, ?)`,
        [
          'reminder_unit',
          'day',
          'text',
          'หน่วยการแจ้งเตือน: hour หรือ day'
        ]
      );
      console.log('✅ Added reminder_unit setting');
    }

    // ตรวจสอบว่ามี reminder_threshold_hours อยู่แล้วหรือไม่
    const [reminderThresholdExists] = await connection.query(
      'SELECT COUNT(*) as count FROM system_settings WHERE setting_key = ?',
      ['reminder_threshold_hours']
    );

    if (reminderThresholdExists[0].count === 0) {
      await connection.query(
        `INSERT INTO system_settings (setting_key, setting_value, setting_type, description)
         VALUES (?, ?, ?, ?)`,
        [
          'reminder_threshold_hours',
          '72',
          'number',
          'จำนวนชั่วโมงล่วงหน้าสำหรับการแจ้งเตือน (1-3 วัน = 72 ชม. หรือ 1 ชม. สำหรับแจ้งเตือนรายชั่วโมง)'
        ]
      );
      console.log('✅ Added reminder_threshold_hours setting');
    }

    return true;
  } catch (error) {
    console.error('❌ Error initializing reminder settings:', error.message);
    return false;
  } finally {
    connection.release();
  }
};

// ถ้ารันไฟล์นี้โดยตรง
if (require.main === module) {
  initializeReminderSettings()
    .then(() => process.exit(0))
    .catch(err => {
      console.error('Fatal error:', err);
      process.exit(1);
    });
}

module.exports = { initializeReminderSettings };
