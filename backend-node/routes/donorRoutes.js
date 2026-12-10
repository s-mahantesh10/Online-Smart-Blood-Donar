const express = require('express');
const donorController = require('../controllers/donorController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('DONOR'));

router.get('/me', donorController.getMyProfile);
router.put('/me', donorController.upsertProfile);
router.patch('/me/availability', donorController.updateAvailability);
router.get('/notifications', donorController.getMyNotifications);
router.post('/notifications/:notificationId/respond', donorController.respondToNotification);
router.get('/donations', donorController.getMyDonations);

module.exports = router;
