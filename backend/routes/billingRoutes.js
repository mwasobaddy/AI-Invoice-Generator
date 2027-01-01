const express = require('express');
const {
    getBillingInfo,
    createCheckoutSession,
    createPortalSession,
    webhook,
} = require('../controllers/billingController.js');
const { protect } = require('../middlewares/authMiddleware.js');

const router = express.Router();

router.get('/me', protect, getBillingInfo);
router.post('/checkout', protect, createCheckoutSession);
router.post('/portal', protect, createPortalSession);
router.post('/webhook', webhook);

module.exports = router;
