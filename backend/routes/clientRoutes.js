const express = require('express');
const {
    getClients,
    createClient,
    updateClient,
    deleteClient,
    getClientInvoices,
} = require('../controllers/clientController');
const { protect } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(protect);
router.route('/').get(getClients).post(createClient);
router.get('/:id/invoices', getClientInvoices);
router.route('/:id').put(updateClient).delete(deleteClient);

module.exports = router;
