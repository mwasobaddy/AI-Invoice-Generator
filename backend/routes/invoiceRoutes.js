const express = require('express');
const {
    createInvoice,
    getInvoices,
    getInvoiceById,
    updateInvoice,
    deleteInvoice,
    checkInvoiceNumberExists,
    getSharedInvoice,
    getShareLink,
    emailInvoice,
    createPaymentSession,
    recordSharedView,
} = require('../controllers/invoiceController.js');
const { protect } = require('../middlewares/authMiddleware.js');
const { sendReminderNow } = require('../controllers/reminderController.js');

const router = express.Router();

// Check if invoice number exists for the authenticated user (for form validation)
router.get('/exists/:invoiceNumber', protect, checkInvoiceNumberExists);

// Public share link and owner-only share-link generator (must precede /:id)
router.get('/share/:id/:token', getSharedInvoice);
router.post('/share/:id/:token/pay', createPaymentSession);
router.post('/share/:id/:token/view', recordSharedView);
router.get('/share-link/:id', protect, getShareLink);

router.route('/').post(protect, createInvoice).get(protect, getInvoices);

router.post('/:id/email', protect, emailInvoice);
router.post('/:id/remind', protect, sendReminderNow);

router
    .route('/:id')
    .get(protect, getInvoiceById)
    .put(protect, updateInvoice)
    .delete(protect, deleteInvoice);

module.exports = router;