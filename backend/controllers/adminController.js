const mongoose = require('mongoose');
const User = require('../models/User');
const Invoice = require('../models/Invoice');
const RecurringInvoice = require('../models/RecurringInvoice');
const AdminAuditLog = require('../models/AdminAuditLog');
const { PLANS, getUsage } = require('../middlewares/planLimits');

const VALID_PLANS = Object.keys(PLANS);

const logAction = async (admin, target, action, before, after) => {
    try {
        await AdminAuditLog.create({
            adminId: admin._id,
            adminEmail: admin.email,
            targetUserId: target._id,
            targetEmail: target.email,
            action,
            before,
            after,
        });
    } catch (error) {
        console.error('Admin audit log failed:', error.message);
    }
};

// @desc    High-level account and usage overview
// @route   GET /api/admin/overview
// @access  Admin
exports.getOverview = async (req, res) => {
    try {
        const [totalUsers, byPlan, invoicesAgg, activeRecurring, recentLogs] = await Promise.all([
            User.countDocuments(),
            User.aggregate([{ $group: { _id: '$plan', count: { $sum: 1 } } }]),
            Invoice.aggregate([{ $group: { _id: null, count: { $sum: 1 }, totalBilled: { $sum: '$total' }, paid: { $sum: { $cond: [{ $eq: ['$status', 'paid'] }, 1, 0] } } } }]),
            RecurringInvoice.countDocuments({ active: true }),
            AdminAuditLog.find().sort({ createdAt: -1 }).limit(10),
        ]);

        const planBreakdown = Object.fromEntries(VALID_PLANS.map((p) => [p, 0]));
        byPlan.forEach((row) => { planBreakdown[row._id || 'free'] = row.count; });

        return res.json({
            totalUsers,
            planBreakdown,
            limits: PLANS,
            invoices: invoicesAgg[0] || { count: 0, totalBilled: 0, paid: 0 },
            activeRecurring,
            recentActivity: recentLogs,
        });
    } catch (error) {
        console.error('Admin overview error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Find users by email (for plan overrides)
// @route   GET /api/admin/users?q=email
// @access  Admin
exports.findUsers = async (req, res) => {
    try {
        const q = String(req.query.q || '').trim().toLowerCase();
        const filter = q ? { email: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } } : {};
        const users = await User.find(filter)
            .select('name email plan subscriptionStatus usage createdAt')
            .sort({ createdAt: -1 })
            .limit(25);
        return res.json(users.map((u) => ({
            _id: u._id,
            name: u.name,
            email: u.email,
            plan: PLANS[u.plan] ? u.plan : 'free',
            subscriptionStatus: u.subscriptionStatus || null,
            usage: getUsage(u),
            createdAt: u.createdAt,
        })));
    } catch (error) {
        console.error('Admin find users error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Override a user's plan (e.g. temporarily grant Pro for testing)
// @route   POST /api/admin/users/:id/plan
// @access  Admin
exports.setUserPlan = async (req, res) => {
    try {
        const { id } = req.params;
        const { plan, subscriptionStatus } = req.body || {};
        if (!VALID_PLANS.includes(plan)) {
            return res.status(400).json({ message: `Plan must be one of: ${VALID_PLANS.join(', ')}` });
        }
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(404).json({ message: 'User not found' });
        }
        const user = await User.findById(id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const before = { plan: user.plan || 'free', subscriptionStatus: user.subscriptionStatus || null };
        user.plan = plan;
        user.subscriptionStatus = plan === 'free'
            ? null
            : (subscriptionStatus || 'active');
        await user.save({ validateBeforeSave: false });

        const after = { plan: user.plan, subscriptionStatus: user.subscriptionStatus };
        await logAction(req.user, user, 'set-plan', before, after);
        return res.json({ _id: user._id, email: user.email, ...after, usage: getUsage(user) });
    } catch (error) {
        console.error('Admin set plan error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Reset a user's monthly usage counters
// @route   POST /api/admin/users/:id/reset-usage
// @access  Admin
exports.resetUserUsage = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(404).json({ message: 'User not found' });
        const user = await User.findById(id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const before = getUsage(user);
        await User.findByIdAndUpdate(user._id, {
            $set: { 'usage.month': '', 'usage.invoices': 0, 'usage.aiCalls': 0 },
        });
        const after = { month: before.month, invoices: 0, aiCalls: 0 };
        await logAction(req.user, user, 'reset-usage', before, after);
        return res.json({ _id: user._id, email: user.email, usage: after });
    } catch (error) {
        console.error('Admin reset usage error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Recent admin actions
// @route   GET /api/admin/audit
// @access  Admin
exports.getAuditLog = async (req, res) => {
    try {
        const logs = await AdminAuditLog.find().sort({ createdAt: -1 }).limit(50);
        return res.json(logs);
    } catch (error) {
        console.error('Admin audit error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};
