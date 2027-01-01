const mongoose = require('mongoose');
const RecurringInvoice = require('../models/RecurringInvoice');
const Invoice = require('../models/Invoice');
const User = require('../models/User');
const { PLANS } = require('../middlewares/planLimits');
const { sendInvoiceEmail } = require('./invoiceController');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BATCH_PER_RUN = 50;

const addInterval = (date, frequency) => {
    const next = new Date(date.getTime());
    if (frequency === 'weekly') next.setUTCDate(next.getUTCDate() + 7);
    else if (frequency === 'quarterly') next.setUTCMonth(next.getUTCMonth() + 3);
    else next.setUTCMonth(next.getUTCMonth() + 1);
    return next;
};

const computeTotals = (items) => {
    let subTotal = 0;
    let taxTotal = 0;
    const normalizedItems = items.map((item) => {
        const quantity = Number(item.quantity) || 1;
        const unitPrice = Number(item.unitPrice) || 0;
        const taxPercent = Number(item.taxPercent) || 0;
        const itemSub = quantity * unitPrice;
        const itemTax = (itemSub * taxPercent) / 100;
        subTotal += itemSub;
        taxTotal += itemTax;
        return { name: String(item.name).trim(), quantity, unitPrice, taxPercent, total: itemSub + itemTax };
    });
    return { normalizedItems, subTotal, taxTotal, total: subTotal + taxTotal };
};

const daysFromTerms = (terms) => {
    const match = String(terms || '').match(/Net\s+(\d+)/i);
    return match ? Math.max(1, Number(match[1])) : 15;
};

const makeUniqueInvoiceNumber = async (userId) => {
    for (let i = 0; i < 6; i += 1) {
        const num = `INV-R${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
        if (!(await Invoice.exists({ user: userId, invoiceNumber: num }))) return num;
    }
    return `INV-R${Date.now()}`;
};

const validateInput = (body, requireClientName = true) => {
    if (!['weekly', 'monthly', 'quarterly'].includes(body.frequency)) {
        return 'Choose weekly, monthly, or quarterly frequency';
    }
    if (requireClientName && !String(body.billingTo?.clientName || '').trim()) {
        return 'Client name is required';
    }
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.some((i) => !String(i.name || '').trim())) {
        return 'Add at least one valid line item';
    }
    return null;
};

// @desc    List the user's recurring invoice schedules
// @route   GET /api/recurring
// @access  Private
exports.getRecurring = async (req, res) => {
    try {
        const schedules = await RecurringInvoice.find({ user: req.user._id })
            .populate('clientId', 'name email')
            .sort({ active: -1, nextRunAt: 1 });
        res.json(schedules);
    } catch (error) {
        console.error('Get recurring error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Create a recurring invoice schedule
// @route   POST /api/recurring
// @access  Private
exports.createRecurring = async (req, res) => {
    try {
        const validationError = validateInput(req.body);
        if (validationError) return res.status(400).json({ message: validationError });

        const plan = PLANS[req.user.plan] ? req.user.plan : 'free';
        const maxSchedules = PLANS[plan].recurringSchedules;
        if (maxSchedules != null) {
            const activeCount = await RecurringInvoice.countDocuments({ user: req.user._id, active: true });
            if (activeCount >= maxSchedules) {
                return res.status(402).json({
                    message: `${plan === 'free' ? 'Free' : 'Pro'} plan allows ${maxSchedules} active recurring schedule${maxSchedules === 1 ? '' : 's'}. Upgrade for more.`,
                    code: 'PLAN_LIMIT_RECURRING',
                });
            }
        }

        const owner = await User.findById(req.user._id).select('name businessName businessAddress phone email');
        const billingFrom = {
            businessName: String(req.body.billingFrom?.businessName || owner?.businessName || owner?.name || 'My Business').trim(),
            address: String(req.body.billingFrom?.address || owner?.businessAddress || 'Business address not set').trim(),
            email: String(req.body.billingFrom?.email || owner?.email || '').trim(),
            phone: String(req.body.billingFrom?.phone || owner?.phone || '').trim(),
        };
        const billingTo = {
            clientName: String(req.body.billingTo.clientName).trim(),
            email: String(req.body.billingTo.email || '').trim().toLowerCase(),
            address: String(req.body.billingTo.address || '').trim(),
            phone: String(req.body.billingTo.phone || '').trim(),
        };
        if (billingTo.email && !EMAIL_PATTERN.test(billingTo.email)) {
            return res.status(400).json({ message: 'Please enter a valid client email' });
        }

        const startDate = req.body.startDate ? new Date(req.body.startDate) : new Date();
        if (Number.isNaN(startDate.getTime())) return res.status(400).json({ message: 'Invalid start date' });

        const schedule = await RecurringInvoice.create({
            user: req.user._id,
            clientId: req.body.clientId || null,
            frequency: req.body.frequency,
            nextRunAt: startDate,
            active: req.body.active !== false,
            autoEmail: req.body.autoEmail !== false,
            billingFrom,
            billingTo,
            items: req.body.items.map((i) => ({
                name: String(i.name).trim(),
                quantity: Number(i.quantity) || 1,
                unitPrice: Number(i.unitPrice) || 0,
                taxPercent: Number(i.taxPercent) || 0,
            })),
            notes: String(req.body.notes || '').trim(),
            paymentTerms: String(req.body.paymentTerms || 'Net 15').trim(),
        });

        res.status(201).json(schedule);
    } catch (error) {
        if (error.name === 'ValidationError') return res.status(400).json({ message: error.message });
        console.error('Create recurring error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Update or pause/resume a recurring schedule
// @route   PUT /api/recurring/:id
// @access  Private
exports.updateRecurring = async (req, res) => {
    try {
        const schedule = await RecurringInvoice.findById(req.params.id);
        if (!schedule) return res.status(404).json({ message: 'Schedule not found' });
        if (schedule.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to update this schedule' });
        }

        const merged = { ...schedule.toObject(), ...req.body };
        const validationError = validateInput(merged, false);
        if (validationError) return res.status(400).json({ message: validationError });

        ['active', 'autoEmail', 'frequency', 'notes', 'paymentTerms'].forEach((field) => {
            if (req.body[field] !== undefined) schedule[field] = req.body[field];
        });
        if (req.body.nextRunAt !== undefined) {
            const next = new Date(req.body.nextRunAt);
            if (Number.isNaN(next.getTime())) return res.status(400).json({ message: 'Invalid next run date' });
            schedule.nextRunAt = next;
        }
        if (req.body.billingTo) {
            const to = req.body.billingTo;
            const email = String(to.email || '').trim().toLowerCase();
            if (email && !EMAIL_PATTERN.test(email)) return res.status(400).json({ message: 'Please enter a valid client email' });
            schedule.billingTo = {
                clientName: String(to.clientName || schedule.billingTo.clientName || '').trim(),
                email,
                address: String(to.address || '').trim(),
                phone: String(to.phone || '').trim(),
            };
        }
        if (Array.isArray(req.body.items) && req.body.items.length) {
            schedule.items = req.body.items.map((i) => ({
                name: String(i.name).trim(),
                quantity: Number(i.quantity) || 1,
                unitPrice: Number(i.unitPrice) || 0,
                taxPercent: Number(i.taxPercent) || 0,
            }));
        }
        await schedule.save();
        res.json(schedule);
    } catch (error) {
        console.error('Update recurring error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Delete a recurring schedule
// @route   DELETE /api/recurring/:id
// @access  Private
exports.deleteRecurring = async (req, res) => {
    try {
        const schedule = await RecurringInvoice.findById(req.params.id);
        if (!schedule) return res.status(404).json({ message: 'Schedule not found' });
        if (schedule.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to delete this schedule' });
        }
        await schedule.deleteOne();
        res.json({ message: 'Schedule deleted' });
    } catch (error) {
        console.error('Delete recurring error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Daily cron: generate and email due recurring invoices
// @access  Cron (called from /api/keepalive)
exports.processRecurringInvoices = async () => {
    const now = new Date();
    const due = await RecurringInvoice.find({ active: true, nextRunAt: { $lte: now } })
        .limit(MAX_BATCH_PER_RUN)
        .populate('user', 'name email plan businessName businessAddress address phone');
    if (due.length === 0) return { created: 0, emailed: 0, failed: 0, scanned: 0 };

    let created = 0;
    let emailed = 0;
    let failed = 0;

    for (const schedule of due) {
        if (!schedule.user) continue;
        try {
            const { normalizedItems, subTotal, taxTotal, total } = computeTotals(schedule.items);
            const invoiceDate = new Date(schedule.nextRunAt || now);
            const dueDate = new Date(invoiceDate.getTime() + daysFromTerms(schedule.paymentTerms) * 86400000);
            const owner = schedule.user;
            const billingFrom = {
                businessName: String(schedule.billingFrom?.businessName || owner.businessName || owner.name || 'My Business').trim(),
                address: String(schedule.billingFrom?.address || owner.businessAddress || owner.address || 'Business address not set').trim(),
                email: String(schedule.billingFrom?.email || owner.email || '').trim(),
                phone: String(schedule.billingFrom?.phone || owner.phone || '').trim(),
            };
            const invoice = await Invoice.create({
                user: owner._id,
                invoiceNumber: await makeUniqueInvoiceNumber(owner._id),
                invoiceDate,
                dueDate,
                billingFrom,
                billingTo: schedule.billingTo,
                items: normalizedItems,
                notes: schedule.notes,
                paymentTerms: schedule.paymentTerms,
                status: 'unpaid',
                subTotal,
                taxTotal,
                total,
            });
            created += 1;

            const recipient = String(schedule.billingTo?.email || '').trim().toLowerCase();
            if (schedule.autoEmail && EMAIL_PATTERN.test(recipient)) {
                try {
                    await sendInvoiceEmail(invoice, recipient);
                    emailed += 1;
                } catch (mailErr) {
                    console.error(`Recurring invoice email failed for ${invoice._id}:`, mailErr.message);
                }
            }

            // Advance to the next occurrence strictly in the future to avoid catch-up storms.
            let nextRun = addInterval(invoiceDate, schedule.frequency);
            let guard = 0;
            while (nextRun <= now && guard < 100) {
                nextRun = addInterval(nextRun, schedule.frequency);
                guard += 1;
            }
            await RecurringInvoice.findByIdAndUpdate(schedule._id, {
                $set: { lastRunAt: now, nextRunAt: nextRun },
                $inc: { createdCount: 1 },
            });
        } catch (error) {
            failed += 1;
            console.error(`Recurring generation failed for schedule ${schedule._id}:`, error.message);
        }
    }
    return { created, emailed, failed, scanned: due.length };
};
