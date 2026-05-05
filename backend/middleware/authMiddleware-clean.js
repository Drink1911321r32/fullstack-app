const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { Admin, Member } = require('../models');
const { formatErrorResponse } = require('../utils');
const { HTTP_STATUS } = require('../constants');
exports.protect = async (req, res, next) => {
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      let user;
      const isAdmin = decoded.user_type === 'admin' || decoded.role === 'admin' || decoded.admin_id;
      if (isAdmin) {
        const adminId = decoded.admin_id || decoded.id;
        user = await Admin.findByPk(adminId, {
          attributes: { exclude: ['password'] }
        }); 
        if (!user) {
          return res.status(HTTP_STATUS.UNAUTHORIZED).json(
            formatErrorResponse('ไม่พบผู้ดูแลระบบ', HTTP_STATUS.UNAUTHORIZED)
          );
        }
        req.user = user.get({ plain: true });
        req.user.user_type = 'admin';
        req.user.admin_id = user.admin_id;
        req.user.user_id = user.admin_id;
        req.userRole = 'admin';
      } else {
        const memberId = decoded.member_id || decoded.id;
        user = await Member.findByPk(memberId, {
          attributes: { exclude: ['password'] }
        });
        if (!user) {
          return res.status(HTTP_STATUS.UNAUTHORIZED).json(
            formatErrorResponse('ไม่พบสมาชิก', HTTP_STATUS.UNAUTHORIZED)
          );
        }
        if (user.deleted_at || user.is_active === 0) {
          return res.status(HTTP_STATUS.UNAUTHORIZED).json(
            formatErrorResponse('บัญชีถูกปิดการใช้งาน กรุณาติดต่อผู้ดูแลระบบ', HTTP_STATUS.UNAUTHORIZED)
          );
        }
        req.user = user.get({ plain: true });
        req.user.user_type = 'member';
        req.user.user_id = user.member_id;
        req.userRole = user.member_type === 'student' ? 'user' : user.member_type;
      }
      req.userEmail = user.email;
      next();
    } catch (error) {
      console.error('Auth middleware error:', error);
      return res.status(HTTP_STATUS.UNAUTHORIZED).json(
        formatErrorResponse('Token ไม่ถูกต้องหรือหมดอายุ', HTTP_STATUS.UNAUTHORIZED)
      );
    }
  } else {
    return res.status(HTTP_STATUS.UNAUTHORIZED).json(
      formatErrorResponse('ไม่ได้รับอนุญาต ไม่พบ token', HTTP_STATUS.UNAUTHORIZED)
    );
  }
};
exports.admin = (req, res, next) => {
  if (req.user && (req.user.role === 'admin' || req.userRole === 'admin')) {
    next();
  } else {
    res.status(HTTP_STATUS.FORBIDDEN).json(
      formatErrorResponse('ไม่มีสิทธิ์เข้าถึง เฉพาะผู้ดูแลระบบเท่านั้น', HTTP_STATUS.FORBIDDEN)
    );
  }
};
exports.verifyToken = exports.protect;
exports.isAdmin = exports.admin;
exports.authenticate = exports.protect;
