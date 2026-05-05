require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { pool, sequelize } = require('./config/db');

// Import middleware
const { errorHandler, notFound } = require('./middleware/errorMiddleware');
const { apiLimiter } = require('./middleware/rateLimitMiddleware');
const { sanitizeInput } = require('./middleware/validationMiddleware');
const logger = require('./utils/logger');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust proxy - สำคัญสำหรับ rate limiting และการดึง real IP
// ตั้งค่าให้รู้จัก proxy headers จาก Nginx/Cloudflare
// ใช้ 1 = trust first proxy (Nginx) แทน true เพื่อความปลอดภัย
app.set('trust proxy', 1);

// CORS
const allowedOrigins = [
  'https://cbbmis.com',
  'https://www.cbbmis.com',
  'http://localhost:5173',
  'http://localhost:5174', 
  'http://localhost:3000',
  'https://borrowing-system-credit-disburse.vercel.app',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // อนุญาตให้ no origin (mobile apps, postman, etc.)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1 || allowedOrigins.some(allowed => origin.endsWith('.vercel.app'))) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  exposedHeaders: ['Content-Disposition']
}));

// Body parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Sanitize input (ป้องกัน XSS)
app.use(sanitizeInput);

// Static files - เพิ่ม CORS headers สำหรับรูปภาพ
app.use('/uploads', (req, res, next) => {
  // CORS headers
  res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.header('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  res.header('Access-Control-Allow-Credentials', 'true');
  
  // Resource policy
  res.header('Cross-Origin-Resource-Policy', 'cross-origin');
  res.header('Cross-Origin-Embedder-Policy', 'unsafe-none');
  
  // Cache control
  res.header('Cache-Control', 'public, max-age=31536000');
  
  // Handle OPTIONS
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  
  next();
}, express.static(path.join(__dirname, 'uploads'), {
  setHeaders: (res, filepath) => {
    // ตั้งค่า Content-Type ที่ถูกต้องตามนามสกุลไฟล์
    if (filepath.endsWith('.jpg') || filepath.endsWith('.jpeg')) {
      res.set('Content-Type', 'image/jpeg');
    } else if (filepath.endsWith('.png')) {
      res.set('Content-Type', 'image/png');
    } else if (filepath.endsWith('.webp')) {
      res.set('Content-Type', 'image/webp');
    } else if (filepath.endsWith('.gif')) {
      res.set('Content-Type', 'image/gif');
    }
  }
}));

// Rate limiting สำหรับ API ทั้งหมด
app.use('/api/', apiLimiter);

// API root endpoints - ต้องอยู่ก่อน routes อื่นๆ
app.get('/api', (req, res) => {
  res.json({ 
    success: true,
    message: 'CBBMIS API Server is running',
    version: '1.0.0',
    endpoints: {
      users: '/api/users',
      equipment: '/api/equipment',
      admin: '/api/admin',
      auth: '/api/auth'
    }
  });
});

app.get('/api/', (req, res) => {
  res.json({ 
    success: true,
    message: 'CBBMIS API Server is running',
    version: '1.0.0',
    endpoints: {
      users: '/api/users',
      equipment: '/api/equipment',
      admin: '/api/admin',
      auth: '/api/auth'
    }
  });
});

// Health check endpoint - ตรวจสอบ database connection
app.get('/api/health', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();
    
    res.json({
      success: true,
      message: 'Server and Database connected',
      status: 'online',
      database: 'connected',
      timestamp: new Date()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Database connection failed',
      status: 'online',
      database: 'disconnected',
      error: error.message,
      timestamp: new Date()
    });
  }
});

async function testDatabaseConnection() {
  try {
    const connection = await pool.getConnection();
    logger.info('✅ เชื่อมต่อฐานข้อมูล MySQL สำเร็จ');
    connection.release();
    return true;
  } catch (error) {
    logger.logError('ไม่สามารถเชื่อมต่อฐานข้อมูล MySQL', error);
    return false;
  }
}

testDatabaseConnection();

async function initializeDatabase() {
  try {
    // ไม่ทดสอบ sequelize ถ้าไม่ได้ใช้
    // await sequelize.authenticate();
    logger.info('✅ เริ่มต้นฐานข้อมูลสำเร็จ');
    
    // Initialize reminder settings
    try {
      const { initializeReminderSettings } = require('./scripts/initializeReminderSettings');
      await initializeReminderSettings();
    } catch (error) {
      console.error('Warning: Could not initialize reminder settings:', error.message);
    }
    
    // เริ่มต้น Cron Jobs
    const { initializeCronJobs } = require('./jobs');
    initializeCronJobs();
  } catch (error) {
    logger.logError('ไม่สามารถเริ่มต้นฐานข้อมูล', error);
  }
}

initializeDatabase();

app.use('/api/users', require('./services/routes/userRoutes'));
app.use('/api/equipment', require('./services/routes/equipmentRoutes'));
app.use('/api/equipmentTypes', require('./services/routes/equipmentTypesRoutes'));
app.use('/api/equipment-items', require('./services/routes/equipmentItemRoutes'));
app.use('/api/units', require('./services/routes/unitRoutes'));
app.use('/api/admin', require('./services/routes/adminRoutes'));
app.use('/api/disbursements', require('./services/routes/disbursementRoutes'));
app.use('/api/borrowing', require('./services/routes/borrowingRoutes'));
app.use('/api/returns', require('./services/routes/returnRoutes'));
app.use('/api/notifications', require('./services/routes/notificationRoutes'));
app.use('/api/credit', require('./services/routes/creditRoutes'));
app.use('/api/cron', require('./services/routes/cronRoutes'));
app.use('/api', require('./services/routes/facultyMajorRoutes'));
app.use('/api/auth', require('./services/routes/authRoutes'));

app.get('/', (req, res) => {
  res.json({ message: 'API is running' });
});

// Debug route สำหรับทดสอบรูปภาพ (ลบออกเมื่อ deploy production)
if (process.env.NODE_ENV !== 'production') {
  app.use('/api/test-images', require('./routes/test-images'));
}

app.get('/api/debug/tables', async (req, res) => {
  try {
    const [tables] = await pool.query('SHOW TABLES');
    res.json(tables);
  } catch (error) {
    logger.logError('Error showing tables', error);
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการดึงข้อมูลตาราง', error: error.message });
  }
});

// 404 Handler (ต้องอยู่หลัง routes ทั้งหมด)
app.use(notFound);

// Error Handler (ต้องอยู่ท้ายสุด)
app.use(errorHandler);

// Report metrics to PM2 Plus - ตรวจสอบ database status ทุก 10 วินาที
if (process.send) {
  // ส่ง custom metrics ไปยัง PM2 Plus
  setInterval(async () => {
    try {
      const connection = await pool.getConnection();
      await connection.ping();
      connection.release();
      
      // ส่งข้อมูลไปยัง PM2 Plus Dashboard
      process.send({
        type: 'process:msg',
        data: {
          database: '✅ Connected',
          status: 'Online',
          timestamp: new Date().toISOString()
        }
      });
      
      // Log แบบสั้น
      console.log('💚 Database: Connected | Status: Online');
    } catch (error) {
      process.send({
        type: 'process:msg',
        data: {
          database: '❌ Disconnected',
          status: 'Error',
          error: error.message,
          timestamp: new Date().toISOString()
        }
      });
      
      // Log error
      console.error('❌ Database: Disconnected |', error.message);
    }
  }, 10000); // ตรวจสอบทุก 10 วินาที เพื่อลด load
}

app.listen(PORT, () => {
  logger.info(`🚀 Server running on port ${PORT}`);
  logger.info(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`📊 PM2 Monitoring: https://app.pm2.io`);
});

module.exports = app;
