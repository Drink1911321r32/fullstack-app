const express = require('express');
const router = express.Router();
const unitController = require('../../controllers/unitController');
const { verifyToken, isAdmin } = require('../../middleware/authMiddleware');

// Public routes (ทุกคนเข้าถึงได้)
router.get('/', unitController.getAllUnits);
router.get('/by-category', unitController.getUnitsByCategory);
router.get('/:id', unitController.getUnitById);

// Admin only routes
router.post('/', verifyToken, isAdmin, unitController.createUnit);
router.put('/:id', verifyToken, isAdmin, unitController.updateUnit);
router.delete('/:id', verifyToken, isAdmin, unitController.deleteUnit);

module.exports = router;
