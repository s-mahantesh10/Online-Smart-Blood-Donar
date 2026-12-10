const express = require('express');
const hospitalController = require('../controllers/hospitalController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', hospitalController.listHospitals);
router.get('/road-network', hospitalController.getRoadNetwork);
router.post('/', authenticateToken, authorizeRoles('ADMIN'), hospitalController.createHospital);
router.get('/donations', authenticateToken, authorizeRoles('HOSPITAL', 'ADMIN'), hospitalController.listHospitalDonations);
router.patch('/donations/:donationId/verify', authenticateToken, authorizeRoles('HOSPITAL', 'ADMIN'), hospitalController.verifyAndUpdateDonation);

module.exports = router;
