const express = require('express');
const workloadController = require('../controllers/workloadController');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

// Add workload – only medical staff (and admin)
router.post('/', authorizeRole('medis', 'admin'), workloadController.addWorkload);
router.get('/team', workloadController.getTeamACWRSummary);
router.get('/team/:teamId', workloadController.getTeamACWRSummary);

// Delete a workload record or all records for an athlete – only medical staff (and admin)
router.delete('/:id', authorizeRole('medis', 'admin'), workloadController.deleteWorkload);
// Mark workload as completed for an athlete – medical staff, coach (pelatih), and admin
router.patch('/:id/complete', authorizeRole('medis', 'pelatih', 'coach', 'admin'), workloadController.completeWorkload);

module.exports = router;
