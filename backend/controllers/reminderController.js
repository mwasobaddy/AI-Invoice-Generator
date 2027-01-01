const nodemailer = require('nodemailer');
const Invoice = require('../models/Invoice');
const User = require('../models/User');
const { PLANS } = require('../middlewares/planLimits');
const { buildShareUrl, escapeHtml, formatMoney, formatDate } = require('./invoiceController');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REMINDER_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000; // at most one automated reminder every 3 days
const MAX_REMINDERS_PER_RUN = 50;

const getTransporter = () => {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM } = process.env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !EMAIL_FROM) return null;
    const port = Number(SMTP_PORT);
    return nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: port === 465,
        requireTLS: port !== 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
};

const getFromHeader = () => {
    const { EMAIL_FROM, EMAIL_FROM_NAME } = process.env;
    return EMAIL_FROM_NAME ? `"${EMAIL_FROM_NAME}" <${EMAIL_FROM}>` : EMAIL_FROM;
};

const getOwnerPlan = (user) => {
    const plan = user && user.plan;
    return PLANS[plan] ? plan : 'free';
};

// Send a branded payment reminder containing the invoice's public share link.
const sendReminderEmail = async (invoice, owner) => {
    const transporter = getTransporter();
    if (!transporter) {
        throw new Error('SMTP not configured');
    }

    const plan = getOwnerPlan(owner);
    const showBranding = PLANS[plan].showBranding;
    const recipient = String(invoice.billingTo?.email || '').trim().toLowerCase();
    const clientName = invoice.billingTo?.clientName || 'Valued Client';
    const businessName = owner?.businessName || owner?.name || 'Your provider';
    const shareUrl = buildShareUrl(String(invoice._id));
    const dueDate = formatDate(invoice.dueDate);
    const daysOverdue = Math.max(0, Math.floor((Date.now() - new Date(invoice.dueDate).getTime()) / 86400000));
    const overdueLine = daysOverdue > 0
        ? `It was due on ${dueDate} and is now ${daysOverdue} day${daysOverdue === 1 ? '' : 's'} overdue.`
        : `It is due on ${dueDate}.`;

    const brandingFooter = showBranding
        ? '<p style="margin-top:28px;color:#94a3b8;font-size:12px;">Created with AI Invoice App</p>'
        : '';

    const html = `
        <div style="font-family:Arial,sans-serif;color:#1e3a8a;max-width:560px;margin:0 auto;">
            <h2 style="margin-bottom:8px;">Payment reminder</h2>
            <p>Hello ${escapeHtml(clientName)},</p>
            <p>This is a friendly reminder from <strong>${escapeHtml(businessName)}</strong> about invoice
                <strong>#${escapeHtml(invoice.invoiceNumber)}</strong> for <strong>$${formatMoney(invoice.total)}</strong>.
                ${escapeHtml(overdueLine)}</p>
            <p style="margin:22px 0;">
                <a href="${escapeHtml(shareUrl)}" style="display:inline-block;background:#FF9324;color:#0f172a;font-weight:bold;padding:12px 20px;border-radius:8px;text-decoration:none;">
                    View Invoice
                </a>
            </p>
            <p style="font-size:13px;color:#64748b;">Or copy this link: ${escapeHtml(shareUrl)}</p>
            <p>If you have already paid, please disregard this message. Thank you!</p>
            ${brandingFooter}
        </div>`;

    const text = `Hello ${clientName},\n\n`
        + `This is a friendly reminder from ${businessName} about invoice #${invoice.invoiceNumber} for $${formatMoney(invoice.total)}. `
        + `${overdueLine}\n\nView Invoice: ${shareUrl}\n\n`
        + `If you have already paid, please disregard this message. Thank you!`
        + (showBranding ? '\n\nCreated with AI Invoice App' : '');

    await transporter.sendMail({
        from: getFromHeader(),
        to: recipient,
        subject: `Payment reminder: Invoice ${invoice.invoiceNumber} from ${businessName}`,
        text,
        html,
    });
};

// @desc    Send a payment reminder for one owned invoice immediately
// @route   POST /api/invoices/:id/remind
// @access  Private
exports.sendReminderNow = async (req, res) => {
    try {
        const { id } = req.params;
        const invoice = await Invoice.findById(id).populate('user', 'name email businessName plan');
        if (!invoice) {
            return res.status(404).json({ message: 'Invoice not found' });
        }
        if (!invoice.user || invoice.user._id.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to remind this invoice' });
        }
        if (invoice.status === 'paid') {
            return res.status(400).json({ message: 'This invoice is already paid.' });
        }
        const recipient = String(invoice.billingTo?.email || '').trim().toLowerCase();
        if (!EMAIL_PATTERN.test(recipient)) {
            return res.status(400).json({ message: 'Add a valid client email on the invoice first.' });
        }
        if (!getTransporter()) {
            return res.status(503).json({ message: 'Email delivery is not configured.' });
        }

        await sendReminderEmail(invoice, invoice.user);
        const now = new Date();
        await Invoice.findByIdAndUpdate(invoice._id, {
            $set: { lastReminderSentAt: now },
            $inc: { reminderCount: 1 },
        });

        return res.json({
            message: `Payment reminder sent to ${recipient}`,
            showBranding: PLANS[getOwnerPlan(invoice.user)].showBranding,
            lastReminderSentAt: now.toISOString(),
        });
    } catch (error) {
        console.error('Send reminder now error:', error);
        return res.status(500).json({ message: 'Failed to send payment reminder' });
    }
};

// @desc    Daily cron: email overdue unpaid invoices for paid plans (Pro / Business)
// @access  Cron (bearer CRON_SECRET when configured)
exports.processOverdueReminders = async () => {
    if (!getTransporter()) {
        return { sent: 0, skipped: 'SMTP not configured' };
    }

    const now = new Date();
    const cutoff = new Date(now.getTime() - REMINDER_COOLDOWN_MS);
    const paidUsers = await User.find({ plan: { $in: ['pro', 'business'] } })
        .select('_id')
        .lean();
    if (paidUsers.length === 0) return { sent: 0 };

    const candidates = await Invoice.find({
        user: { $in: paidUsers.map((u) => u._id) },
        status: 'unpaid',
        dueDate: { $lt: now },
        'billingTo.email': { $exists: true, $ne: '' },
        $or: [{ lastReminderSentAt: null }, { lastReminderSentAt: { $lt: cutoff } }],
    })
        .limit(MAX_REMINDERS_PER_RUN)
        .populate('user', 'name email businessName plan');

    let sent = 0;
    let failed = 0;
    for (const invoice of candidates) {
        if (!invoice.user || !EMAIL_PATTERN.test(String(invoice.billingTo?.email || '').trim().toLowerCase())) {
            continue;
        }
        try {
            await sendReminderEmail(invoice, invoice.user);
            await Invoice.findByIdAndUpdate(invoice._id, {
                $set: { lastReminderSentAt: new Date() },
                $inc: { reminderCount: 1 },
            });
            sent += 1;
        } catch (error) {
            failed += 1;
            console.error(`Automated reminder failed for invoice ${invoice._id}:`, error.message);
        }
    }
    return { sent, failed, scanned: candidates.length };
};
