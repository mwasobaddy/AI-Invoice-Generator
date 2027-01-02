const express = require('express');
const {
    getOverview,
    findUsers,
    setUserPlan,
    resetUserUsage,
    getAuditLog,
} = require('../controllers/adminController');
const { protect } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/adminMiddleware');

const router = express.Router();

router.use(protect, requireAdmin);
router.get('/overview', getOverview);
router.get('/audit', getAuditLog);
router.get('/users', findUsers);
router.post('/users/:id/plan', setUserPlan);
router.post('/users/:id/reset-usage', resetUserUsage);

module.exports = router;
