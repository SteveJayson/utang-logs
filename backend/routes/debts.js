const express = require('express');
const router = express.Router();
const debtController = require('../controllers/debtController');
const { protect } = require('../middleware/auth');

// All debt routes require a logged-in user
router.use(protect);

// ============================================
// SPECIFIC ROUTES FIRST (must come before '/:id')
// ============================================
router.post('/restore/:historyId', debtController.restoreDebt);
router.get('/history/:borrowerId?', debtController.getDeleteHistory);
router.get('/borrower/:borrowerId', debtController.getDebtsByBorrower);

// ============================================
// GENERIC ROUTES AFTER
// ============================================
router.post('/', debtController.createDebt);
router.get('/:id', debtController.getDebtById);
router.put('/:id', debtController.editDebt);
router.put('/:id/status', debtController.updateDebtStatus);
router.delete('/:id', debtController.deleteDebt);

module.exports = router;
