const fs = require('fs').promises;
const path = require('path');
const { pool } = require('../config/db');
const logger = require('./logger');

/**
 * ตรวจสอบรูปภาพที่หายไปและอัพเดท database
 */
async function checkMissingImages() {
  try {
    logger.info('🔍 เริ่มตรวจสอบรูปภาพที่หายไป...');
    
    // ดึงข้อมูลอุปกรณ์ทั้งหมดที่มี image_path
    const [equipment] = await pool.query(
      'SELECT equipment_id, equipment_name, image_path FROM equipment WHERE image_path IS NOT NULL'
    );

    let missingCount = 0;
    let fixedCount = 0;
    const missingImages = [];

    for (const item of equipment) {
      if (!item.image_path) continue;
      
      // แปลง path เป็น absolute path
      const imagePath = path.join(__dirname, '..', item.image_path);
      
      try {
        await fs.access(imagePath);
        // ไฟล์มีอยู่
      } catch (error) {
        // ไฟล์ไม่มี
        missingCount++;
        missingImages.push({
          equipment_id: item.equipment_id,
          equipment_name: item.equipment_name,
          image_path: item.image_path
        });

        logger.warn(`❌ ไม่พบไฟล์รูปภาพ: ${item.image_path} สำหรับอุปกรณ์ ${item.equipment_name}`);
        
        // อัพเดท database ให้ image_path เป็น null
        await pool.query(
          'UPDATE equipment SET image_path = NULL WHERE equipment_id = ?',
          [item.equipment_id]
        );
        fixedCount++;
      }
    }

    logger.info(`✅ ตรวจสอบเสร็จสิ้น: พบรูปภาพหายไป ${missingCount} รายการ, แก้ไขแล้ว ${fixedCount} รายการ`);
    
    return {
      total: equipment.length,
      missing: missingCount,
      fixed: fixedCount,
      missingImages
    };
  } catch (error) {
    logger.logError('เกิดข้อผิดพลาดในการตรวจสอบรูปภาพ', error);
    throw error;
  }
}

/**
 * ดึงรายการรูปภาพที่มีปัญหา
 */
async function getMissingImagesList() {
  try {
    const [equipment] = await pool.query(
      'SELECT equipment_id, equipment_name, image_path FROM equipment WHERE image_path IS NOT NULL'
    );

    const missingImages = [];

    for (const item of equipment) {
      if (!item.image_path) continue;
      
      const imagePath = path.join(__dirname, '..', item.image_path);
      
      try {
        await fs.access(imagePath);
      } catch (error) {
        missingImages.push({
          equipment_id: item.equipment_id,
          equipment_name: item.equipment_name,
          image_path: item.image_path
        });
      }
    }

    return missingImages;
  } catch (error) {
    logger.logError('เกิดข้อผิดพลาดในการดึงรายการรูปภาพที่หายไป', error);
    throw error;
  }
}

module.exports = {
  checkMissingImages,
  getMissingImagesList
};
