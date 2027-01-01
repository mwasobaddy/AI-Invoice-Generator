const Stripe = require('stripe');
const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const Invoice = require('../models/Invoice');
const { PLANS, getUsage } = require('../middlewares/planLimits');

const PAID_PLANS = ['pro', 'business'];
const PRICE_ENV_BY_PLAN = {
    pro: 'STRIPE_PRO_PRICE_ID',
    business: 'STRIPE_BUSINESS_PRICE_ID',
};

const getClientUrl = () => (process.env.CLIENT_URL || 'https://ai-invoice-generator-ddxr.vercel.app').replace(/\/+$/, '');

const getStripe = () => {
    if (!process.env.STRIPE_SECRET_KEY) return null;
    return new Stripe(process.env.STRIPE_SECRET_KEY);
};

const isBillingConfigured = () =>
    Boolean(
        process.env.STRIPE_SECRET_KEY &&
        process.env.STRIPE_PRO_PRICE_ID &&
        process.env.STRIPE_BUSINESS_PRICE_ID
    );

const getPricePlanMap = () => ({
    [process.env.STRIPE_PRO_PRICE_ID]: 'pro',
    [process.env.STRIPE_BUSINESS_PRICE_ID]: 'business',
});

const getPriceId = (price) => {
    if (!price) return '';
    if (typeof price === 'string') return price;
    return String(price.id || '');
};

const resolvePlan = (obj, currentPlan) => {
    if (PAID_PLANS.includes(obj?.metadata?.plan)) {
        return obj.metadata.plan;
    }

    const priceMap = getPricePlanMap();
    const items = obj?.items?.data || obj?.line_items?.data || [];
    for (const item of items) {
        const mapped = priceMap[getPriceId(item?.price)];
        if (mapped) return mapped;
    }

    // Fall back to a price stored directly on the object or the user's existing paid plan.
    const direct = priceMap[getPriceId(obj?.price)];
    if (direct) return direct;
    return PAID_PLANS.includes(currentPlan) ? currentPlan : 'free';
};

const getId = (value) => {
    if (!value) return '';
    return typeof value === 'string' ? value : String(value.id || '');
};

// Resolve the user from explicit metadata / client reference first, then customer ID, then email.
const resolveUser = async (obj) => {
    const userId = obj?.metadata?.userId || obj?.client_reference_id;
    if (userId && mongoose.Types.ObjectId.isValid(String(userId))) {
        const user = await User.findById(userId);
        if (user) return user;
    }

    const customerId = getId(obj?.customer);
    if (customerId) {
        const user = await User.findOne({ stripeCustomerId: customerId });
        if (user) return user;
    }

    const email = obj?.customer_email || obj?.metadata?.email;
    if (typeof email === 'string' && email.includes('@')) {
        const user = await User.findOne({ email: email.trim().toLowerCase() });
        if (user) return user;
    }

    return null;
};

// @desc    Get current user's plan, usage and billing status
// @route   GET /api/billing/me
// @access  Private
exports.getBillingInfo = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('plan usage subscriptionStatus stripeCustomerId');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const plan = PLANS[user.plan] ? user.plan : 'free';
        return res.json({
            plan,
            usage: getUsage(user),
            limits: PLANS[plan],
            subscriptionStatus: user.subscriptionStatus || null,
        });
    } catch (error) {
        console.error('Get billing info error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Start a Stripe Checkout subscription session
// @route   POST /api/billing/checkout
// @access  Private
exports.createCheckoutSession = async (req, res) => {
    try {
        if (!isBillingConfigured()) {
            return res.status(503).json({ message: 'Billing is not configured yet.' });
        }

        const { plan } = req.body || {};
        if (!PAID_PLANS.includes(plan)) {
            return res.status(400).json({ message: 'Choose either the pro or business plan.' });
        }

        const priceId = process.env[PRICE_ENV_BY_PLAN[plan]];
        const stripe = getStripe();
        const session = await stripe.checkout.sessions.create({
            mode: 'subscription',
            line_items: [{ price: priceId, quantity: 1 }],
            client_reference_id: req.user._id.toString(),
            customer_email: req.user.email,
            metadata: { userId: req.user._id.toString(), plan },
            subscription_data: { metadata: { userId: req.user._id.toString(), plan } },
            success_url: `${getClientUrl()}/billing?checkout=success`,
            cancel_url: `${getClientUrl()}/billing?checkout=cancelled`,
        });

        return res.json({ url: session.url });
    } catch (error) {
        console.error('Create checkout session error:', error);
        return res.status(500).json({ message: 'Failed to start checkout' });
    }
};

// @desc    Start a Stripe Billing Portal session
// @route   POST /api/billing/portal
// @access  Private
exports.createPortalSession = async (req, res) => {
    try {
        if (!process.env.STRIPE_SECRET_KEY) {
            return res.status(503).json({ message: 'Billing is not configured yet.' });
        }

        const user = await User.findById(req.user.id).select('stripeCustomerId');
        if (!user || !user.stripeCustomerId) {
            return res.status(400).json({ message: 'No billing account found yet. Subscribe to a plan first.' });
        }

        const stripe = getStripe();
        const session = await stripe.billingPortal.sessions.create({
            customer: user.stripeCustomerId,
            return_url: `${getClientUrl()}/billing`,
        });

        return res.json({ url: session.url });
    } catch (error) {
        console.error('Create billing portal session error:', error);
        return res.status(500).json({ message: 'Failed to open billing portal' });
    }
};

// Best-effort receipt email to client + paid notification to invoice owner.
const sendPaymentReceipt = async (invoice, session) => {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM, EMAIL_FROM_NAME } = process.env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !EMAIL_FROM) return;
    const port = Number(SMTP_PORT);
    const transporter = nodemailer.createTransport({
        host: SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    const from = EMAIL_FROM_NAME ? `"${EMAIL_FROM_NAME}" <${EMAIL_FROM}>` : EMAIL_FROM;
    const amount = `$${Number(invoice.total || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const clientEmail = String(invoice.billingTo?.email || session.customer_details?.email || '').trim().toLowerCase();
    const owner = await User.findById(invoice.user).select('email');
    const paidText = `Payment received for Invoice #${invoice.invoiceNumber} (${amount}). Thank you!`;
    const tasks = [];
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) {
        tasks.push(transporter.sendMail({
            from, to: clientEmail, subject: `Payment receipt: Invoice ${invoice.invoiceNumber}`, text: paidText,
        }));
    }
    if (owner?.email && owner.email !== clientEmail) {
        tasks.push(transporter.sendMail({
            from, to: owner.email, subject: `Invoice ${invoice.invoiceNumber} was paid`,
            text: `Good news — Invoice #${invoice.invoiceNumber} for ${amount} was paid by ${invoice.billingTo?.clientName || 'your client'}.`,
        }));
    }
    await Promise.allSettled(tasks);
};

// @desc    Handle Stripe webhook events (raw body required for signature verification)
// @route   POST /api/billing/webhook
// @access  Public
exports.webhook = async (req, res) => {
    if (!process.env.STRIPE_WEBHOOK_SECRET) {
        return res.status(503).json({ message: 'Billing webhook is not configured.' });
    }

    const signature = req.headers['stripe-signature'];
    let event;
    try {
        const stripe = getStripe();
        event = stripe.webhooks.constructEvent(
            req.body,
            signature,
            process.env.STRIPE_WEBHOOK_SECRET
        );
    } catch (error) {
        console.error('Stripe webhook signature verification failed:', error.message);
        return res.status(400).json({ message: 'Invalid webhook signature' });
    }

    try {
        const obj = event.data && event.data.object ? event.data.object : null;
        const stripeCustomerId = getId(obj?.customer);
        const status = obj?.status;

        // Payment-mode Checkout sessions are invoice payments, not subscriptions.
        if (event.type === 'checkout.session.completed' && obj?.mode === 'payment' && obj?.metadata?.invoiceId) {
            const invoice = await Invoice.findById(obj.metadata.invoiceId);
            if (invoice && invoice.status !== 'paid') {
                await Invoice.findByIdAndUpdate(invoice._id, {
                    $set: { status: 'paid', paidAt: new Date(), stripeCheckoutSessionId: obj.id },
                });
                try {
                    await sendPaymentReceipt(invoice, obj);
                } catch (mailErr) {
                    console.error('Payment receipt email failed:', mailErr.message);
                }
            }
            return res.json({ received: true });
        }

        if (obj) {
            const user = await resolveUser(obj);
            if (user) {
                const update = {};
                if (stripeCustomerId) {
                    update.stripeCustomerId = stripeCustomerId;
                }

                switch (event.type) {
                    case 'checkout.session.completed': {
                        update.subscriptionStatus = 'active';
                        update.plan = resolvePlan(obj, user.plan);
                        break;
                    }
                    case 'customer.subscription.created':
                    case 'customer.subscription.updated': {
                        if (status) {
                            update.subscriptionStatus = status;
                        }
                        if (status === 'active' || status === 'trialing') {
                            update.plan = resolvePlan(obj, user.plan);
                        } else if (['canceled', 'incomplete_expired', 'unpaid'].includes(status)) {
                            update.plan = 'free';
                        }
                        break;
                    }
                    case 'customer.subscription.deleted': {
                        update.subscriptionStatus = 'canceled';
                        update.plan = 'free';
                        break;
                    }
                    default:
                        break;
                }

                if (Object.keys(update).length > 0) {
                    await User.findByIdAndUpdate(user._id, { $set: update });
                }
            } else {
                console.warn(`Stripe webhook ${event.type}: no matching user found`);
            }
        }

        return res.json({ received: true });
    } catch (error) {
        console.error('Stripe webhook processing error:', error);
        return res.status(500).json({ message: 'Webhook processing failed' });
    }
};
