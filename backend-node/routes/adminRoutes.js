const express = require('express');
const adminController = require('../controllers/adminController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('ADMIN'));

router.get('/stats', adminController.getStats);
router.get('/users', adminController.listUsers);
router.get('/donors', adminController.listDonors);
router.patch('/donors/:donorId/verify', adminController.verifyDonor);
router.get('/donations', adminController.listDonations);

module.exports = router;
