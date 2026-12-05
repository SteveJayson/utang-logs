const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');

// All payment routes require a logged-in user
router.use(protect);

router.post('/', paymentController.createPayment);
router.get('/debt/:debtId', paymentController.getPaymentsByDebt);

module.exports = router;
