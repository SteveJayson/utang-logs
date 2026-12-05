const Borrower = require('../models/Borrower');
const Debt = require('../models/Debt');
const Payment = require('../models/Payment');

// Create a new borrower
exports.createBorrower = async (req, res) => {
    try {
        const { name, contactInfo } = req.body;

        // Duplicate check is per-user, so two users can have a "John Doe"
        const existingBorrower = await Borrower.findOne({
            name: name.trim(),
            userId: req.user._id
        });
        if (existingBorrower) {
            return res.status(400).json({ message: 'Borrower already exists' });
        }

        const borrower = new Borrower({
            name,
            contactInfo,
            userId: req.user._id
        });
        await borrower.save();

        res.status(201).json({
            success: true,
            data: borrower
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

// Get all borrowers
exports.getAllBorrowers = async (req, res) => {
    try {
        const borrowers = await Borrower.find({ userId: req.user._id })
            .sort({ createdAt: -1 });

        const borrowerSummaries = await Promise.all(borrowers.map(async (borrower) => {
            const debts = await Debt.find({
                borrowerId: borrower._id,
                userId: req.user._id
            });
            const totalBorrowed = debts.reduce((sum, debt) => sum + debt.amount, 0);

            const payments = await Payment.find({
                debtId: { $in: debts.map(d => d._id) },
                userId: req.user._id
            });
            const totalPaid = payments.reduce((sum, payment) => sum + payment.amountPaid, 0);

            const activeDebts = debts.filter(d => d.status !== 'Paid');
            const totalRemaining = activeDebts.reduce((sum, debt) => {
                const paid = payments
                    .filter(p => p.debtId.toString() === debt._id.toString())
                    .reduce((s, p) => s + p.amountPaid, 0);
                return sum + (debt.amount - paid);
            }, 0);

            return {
                ...borrower.toJSON(),
                totalBorrowed,
                totalPaid,
                totalRemaining,
                debtCount: debts.length,
                activeDebtCount: activeDebts.length
            };
        }));

        res.json({
            success: true,
            data: borrowerSummaries
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

// Get a single borrower with their debts
exports.getBorrowerById = async (req, res) => {
    try {
        const { id } = req.params;

        // Scoped by userId — returns null if borrower belongs to someone else
        const borrower = await Borrower.findOne({
            _id: id,
            userId: req.user._id
        });
        if (!borrower) {
            return res.status(404).json({
                success: false,
                message: 'Borrower not found'
            });
        }

        const debts = await Debt.find({
            borrowerId: id,
            userId: req.user._id
        })
            .populate('payments')
            .sort({ dateBorrowed: -1 });

        const payments = await Payment.find({
            debtId: { $in: debts.map(d => d._id) },
            userId: req.user._id
        });

        const totalBorrowed = debts.reduce((sum, debt) => sum + debt.amount, 0);
        const totalPaid = payments.reduce((sum, payment) => sum + payment.amountPaid, 0);
        const remainingBalance = totalBorrowed - totalPaid;

        res.json({
            success: true,
            data: {
                borrower,
                debts,
                summary: {
                    totalBorrowed,
                    totalPaid,
                    remainingBalance,
                    debtCount: debts.length,
                    activeDebtCount: debts.filter(d => d.status !== 'Paid').length
                }
            }
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

// Delete a borrower
exports.deleteBorrower = async (req, res) => {
    try {
        const { id } = req.params;

        // Only the owner can delete
        const borrower = await Borrower.findOne({
            _id: id,
            userId: req.user._id
        });
        if (!borrower) {
            return res.status(404).json({
                success: false,
                message: 'Borrower not found'
            });
        }

        const debts = await Debt.find({
            borrowerId: id,
            userId: req.user._id
        });
        const debtIds = debts.map(d => d._id);

        await Payment.deleteMany({
            debtId: { $in: debtIds },
            userId: req.user._id
        });
        await Debt.deleteMany({
            borrowerId: id,
            userId: req.user._id
        });
        await borrower.deleteOne();

        res.json({
            success: true,
            message: 'Borrower and all associated data deleted'
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};
