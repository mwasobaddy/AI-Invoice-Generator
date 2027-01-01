const User = require('../models/User');

// null means unlimited for that feature.
const PLANS = {
    free: { invoices: 5, aiCalls: 3, recurringSchedules: 1, showBranding: true },
    pro: { invoices: null, aiCalls: 100, recurringSchedules: 5, showBranding: false },
    business: { invoices: null, aiCalls: null, recurringSchedules: null, showBranding: false },
};

const getCurrentMonth = () => new Date().toISOString().slice(0, 7); // UTC YYYY-MM

const normalizePlan = (plan) => (Object.prototype.hasOwnProperty.call(PLANS, plan) ? plan : 'free');

// Return usage for the current UTC month, resetting counters when the month changed.
// Pure with respect to the DB: callers persisting usage should use consumeUsage.
const getUsage = (user) => {
    const month = getCurrentMonth();
    const usage = user && user.usage && typeof user.usage === 'object' ? user.usage : {};

    if (usage.month !== month) {
        return { month, invoices: 0, aiCalls: 0 };
    }

    return {
        month,
        invoices: Number(usage.invoices) || 0,
        aiCalls: Number(usage.aiCalls) || 0,
    };
};

// Atomically roll the usage document into the current UTC month when needed.
const resetUsageForNewMonth = async (userId, month) => {
    await User.updateOne(
        { _id: userId, 'usage.month': { $ne: month } },
        {
            $set: {
                'usage.month': month,
                'usage.invoices': 0,
                'usage.aiCalls': 0,
            },
        }
    );
};

// Atomically consume one unit of `field` ('invoices' | 'aiCalls') for the current UTC month.
// Returns the normalized updated usage, or null when the plan limit is reached.
const consumeUsage = async (userId, field) => {
    if (field !== 'invoices' && field !== 'aiCalls') {
        throw new Error(`Unknown usage field: ${field}`);
    }

    const month = getCurrentMonth();
    const user = await User.findById(userId).select('plan usage').lean();
    const plan = normalizePlan(user && user.plan);
    const limit = PLANS[plan][field];

    // If a new month has started, reset both counters before incrementing.
    await resetUsageForNewMonth(userId, month);

    const filter = { _id: userId, 'usage.month': month };
    if (limit != null) {
        filter[`usage.${field}`] = { $lt: limit };
    }

    const updated = await User.findOneAndUpdate(
        filter,
        { $inc: { [`usage.${field}`]: 1 } },
        { new: true, select: 'plan usage' }
    );

    return updated ? getUsage(updated) : null;
};

// Check whether a user may perform `feature` without consuming anything.
const checkPlanLimit = (user, feature) => {
    const plan = normalizePlan(user && user.plan);
    const limits = PLANS[plan];
    const limit = Object.prototype.hasOwnProperty.call(limits, feature) ? limits[feature] : null;
    const usage = getUsage(user);
    const used = Number(usage[feature]) || 0;

    return {
        allowed: limit == null || used < limit,
        limit,
        used,
        plan,
    };
};

module.exports = {
    PLANS,
    getCurrentMonth,
    getUsage,
    consumeUsage,
    checkPlanLimit,
};
