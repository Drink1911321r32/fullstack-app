const Unit = require('../models/Unit');
const { pool } = require('../config/db');

// ดึงหน่วยนับทั้งหมด
exports.getAllUnits = async (req, res) => {
  try {
    const { active_only } = req.query;
    
    let query = 'SELECT * FROM units';
    const params = [];
    
    if (active_only === 'true') {
      query += ' WHERE is_active = ?';
      params.push(true);
    }
    
    query += ' ORDER BY display_order ASC, unit_name ASC';
    
    const [units] = await pool.query(query, params);
    
    return res.status(200).json({
      success: true,
      data: units
    });
  } catch (error) {
    console.error('Error fetching units:', error);
    return res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงข้อมูลหน่วยนับ',
      error: error.message
    });
  }
};

// ดึงหน่วยนับตาม ID
exports.getUnitById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const [units] = await pool.query(
      'SELECT * FROM units WHERE unit_id = ?',
      [id]
    );
    
    if (units.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'ไม่พบหน่วยนับที่ระบุ'
      });
    }
    
    return res.status(200).json({
      success: true,
      data: units[0]
    });
  } catch (error) {
    console.error('Error fetching unit:', error);
    return res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงข้อมูลหน่วยนับ',
      error: error.message
    });
  }
};

// สร้างหน่วยนับใหม่
exports.createUnit = async (req, res) => {
  try {
    const { unit_name, unit_name_en, description, category, display_order } = req.body;
    
    // Validation
    if (!unit_name || !unit_name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'กรุณาระบุชื่อหน่วยนับ'
      });
    }
    
    // ตรวจสอบว่าเป็นภาษาไทยเท่านั้น ห้ามมีตัวเลขและอักขระพิเศษ
    if (!/^[ก-๙\s]+$/.test(unit_name.trim())) {
      return res.status(400).json({
        success: false,
        message: 'ชื่อหน่วยนับต้องเป็นภาษาไทยเท่านั้น ห้ามมีตัวเลขและอักขระพิเศษ'
      });
    }
    
    // ตรวจสอบว่ามีหน่วยนับนี้อยู่แล้วหรือไม่
    const [existing] = await pool.query(
      'SELECT * FROM units WHERE unit_name = ?',
      [unit_name.trim()]
    );
    
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'มีหน่วยนับนี้อยู่ในระบบแล้ว'
      });
    }
    
    const query = `
      INSERT INTO units (
        unit_name,
        unit_name_en,
        description,
        category,
        display_order
      ) VALUES (?, ?, ?, ?, ?)
    `;
    
    const [result] = await pool.query(query, [
      unit_name.trim(),
      unit_name_en || null,
      description || null,
      category || 'general',
      display_order || 0
    ]);
    
    return res.status(201).json({
      success: true,
      message: 'เพิ่มหน่วยนับสำเร็จ',
      data: {
        unit_id: result.insertId,
        unit_name: unit_name.trim()
      }
    });
  } catch (error) {
    console.error('Error creating unit:', error);
    return res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการเพิ่มหน่วยนับ',
      error: error.message
    });
  }
};

// อัพเดทหน่วยนับ
exports.updateUnit = async (req, res) => {
  try {
    const { id } = req.params;
    const { unit_name, unit_name_en, description, category, is_active, display_order } = req.body;
    
    // ตรวจสอบว่ามีหน่วยนับนี้หรือไม่
    const [existing] = await pool.query(
      'SELECT * FROM units WHERE unit_id = ?',
      [id]
    );
    
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'ไม่พบหน่วยนับที่ระบุ'
      });
    }
    
    // ตรวจสอบว่าชื่อหน่วยนับซ้ำหรือไม่ (ยกเว้นตัวเอง)
    if (unit_name) {
      // ตรวจสอบว่าเป็นภาษาไทยเท่านั้น ห้ามมีตัวเลขและอักขระพิเศษ
      if (!/^[ก-๙\s]+$/.test(unit_name.trim())) {
        return res.status(400).json({
          success: false,
          message: 'ชื่อหน่วยนับต้องเป็นภาษาไทยเท่านั้น ห้ามมีตัวเลขและอักขระพิเศษ'
        });
      }
      
      const [duplicate] = await pool.query(
        'SELECT * FROM units WHERE unit_name = ? AND unit_id != ?',
        [unit_name.trim(), id]
      );
      
      if (duplicate.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'มีหน่วยนับชื่อนี้อยู่แล้ว'
        });
      }
    }
    
    const query = `
      UPDATE units SET
        unit_name = ?,
        unit_name_en = ?,
        description = ?,
        category = ?,
        is_active = ?,
        display_order = ?
      WHERE unit_id = ?
    `;
    
    await pool.query(query, [
      unit_name?.trim() || existing[0].unit_name,
      unit_name_en !== undefined ? unit_name_en : existing[0].unit_name_en,
      description !== undefined ? description : existing[0].description,
      category || existing[0].category,
      is_active !== undefined ? is_active : existing[0].is_active,
      display_order !== undefined ? display_order : existing[0].display_order,
      id
    ]);
    
    return res.status(200).json({
      success: true,
      message: 'อัพเดทหน่วยนับสำเร็จ'
    });
  } catch (error) {
    console.error('Error updating unit:', error);
    return res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการอัพเดทหน่วยนับ',
      error: error.message
    });
  }
};

// ลบหน่วยนับ
exports.deleteUnit = async (req, res) => {
  try {
    const { id } = req.params;
    
    // ตรวจสอบว่ามีการใช้งานหน่วยนับนี้หรือไม่
    const [equipmentUsing] = await pool.query(
      'SELECT COUNT(*) as count FROM equipments WHERE unit = (SELECT unit_name FROM units WHERE unit_id = ?)',
      [id]
    );
    
    if (equipmentUsing[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: `ไม่สามารถลบได้ มีอุปกรณ์ ${equipmentUsing[0].count} รายการที่ใช้หน่วยนับนี้`
      });
    }
    
    const [result] = await pool.query(
      'DELETE FROM units WHERE unit_id = ?',
      [id]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'ไม่พบหน่วยนับที่ระบุ'
      });
    }
    
    return res.status(200).json({
      success: true,
      message: 'ลบหน่วยนับสำเร็จ'
    });
  } catch (error) {
    console.error('Error deleting unit:', error);
    return res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการลบหน่วยนับ',
      error: error.message
    });
  }
};

// ดึงหน่วยนับตามหมวดหมู่
exports.getUnitsByCategory = async (req, res) => {
  try {
    const [categories] = await pool.query(`
      SELECT 
        category,
        COUNT(*) as count
      FROM units
      WHERE is_active = true
      GROUP BY category
      ORDER BY category
    `);
    
    const unitsByCategory = {};
    
    for (const cat of categories) {
      const [units] = await pool.query(
        'SELECT * FROM units WHERE category = ? AND is_active = true ORDER BY display_order, unit_name',
        [cat.category]
      );
      unitsByCategory[cat.category] = units;
    }
    
    return res.status(200).json({
      success: true,
      data: unitsByCategory
    });
  } catch (error) {
    console.error('Error fetching units by category:', error);
    return res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาดในการดึงข้อมูลหน่วยนับตามหมวดหมู่',
      error: error.message
    });
  }
};
