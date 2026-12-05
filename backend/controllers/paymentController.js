const Payment = require('../models/Payment');
const Debt = require('../models/Debt');

// Record a payment
exports.createPayment = async (req, res) => {
    try {
        const { debtId, amountPaid, datePaid, notes } = req.body;

        // Debt must belong to the logged-in user
        const debt = await Debt.findOne({
            _id: debtId,
            userId: req.user._id
        });
        if (!debt) {
            return res.status(404).json({
                success: false,
                message: 'Debt not found'
            });
        }

        // Check if payment exceeds remaining balance
        // (only count payments that belong to this user)
        const existingPayments = await Payment.find({
            debtId,
            userId: req.user._id
        });
        const totalPaid = existingPayments.reduce((sum, p) => sum + p.amountPaid, 0);
        const remaining = debt.amount - totalPaid;

        if (amountPaid > remaining) {
            return res.status(400).json({
                success: false,
                message: `Payment exceeds remaining balance of ₱${remaining.toFixed(2)}`
            });
        }

        const payment = new Payment({
            debtId,
            amountPaid,
            datePaid: datePaid || Date.now(),
            notes,
            userId: req.user._id
        });

        await payment.save();

        // Update debt status automatically
        await debt.updateStatus();

        // Get updated debt to return new status
        const updatedDebt = await Debt.findOne({
            _id: debtId,
            userId: req.user._id
        });

        res.status(201).json({
            success: true,
            data: payment,
            debtStatus: updatedDebt.status,
            message: `Payment recorded! Status: ${updatedDebt.status}`
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

// Get all payments for a debt
exports.getPaymentsByDebt = async (req, res) => {
    try {
        const { debtId } = req.params;

        const payments = await Payment.find({
            debtId,
            userId: req.user._id
        }).sort({ datePaid: -1 });

        res.json({
            success: true,
            data: payments
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};
