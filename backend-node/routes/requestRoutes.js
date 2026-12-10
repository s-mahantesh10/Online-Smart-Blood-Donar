const express = require('express');
const requestController = require('../controllers/requestController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.post('/', authorizeRoles('PATIENT', 'HOSPITAL', 'ADMIN'), requestController.createBloodRequest);
router.get('/', authorizeRoles('PATIENT', 'HOSPITAL', 'ADMIN'), requestController.getRequests);
router.get('/:id', authorizeRoles('PATIENT', 'HOSPITAL', 'ADMIN'), requestController.getRequestById);
router.get('/:id/matches', authorizeRoles('PATIENT', 'HOSPITAL', 'ADMIN'), requestController.getRequestMatches);
router.get('/:id/tracking', authorizeRoles('PATIENT', 'HOSPITAL', 'ADMIN'), requestController.getRequestTracking);
router.post('/:id/escalate', authorizeRoles('PATIENT', 'HOSPITAL', 'ADMIN'), requestController.escalateRequestNow);
router.post('/:id/notify', authorizeRoles('PATIENT', 'HOSPITAL', 'ADMIN'), requestController.notifyMatchedDonors);
router.put('/:id', authorizeRoles('PATIENT', 'HOSPITAL', 'ADMIN'), requestController.updateRequest);
router.patch('/:id/status', authorizeRoles('PATIENT', 'HOSPITAL', 'ADMIN'), requestController.updateRequestStatus);
router.post('/route', requestController.computeRoute);

module.exports = router;
