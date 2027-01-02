const crypto = require('crypto');
const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const Stripe = require('stripe');
const Invoice = require('../models/Invoice');
const User = require('../models/User');
const Client = require('../models/Client');
const { PLANS, consumeUsage, checkPlanLimit, getUsage } = require('../middlewares/planLimits');

// Stateless, revocable share tokens signed with the server secret (no schema change).
// Rotating JWT_SECRET / SHARE_TOKEN_SECRET invalidates all previously issued links.
const getShareSecret = () => process.env.SHARE_TOKEN_SECRET || process.env.JWT_SECRET;

const generateShareToken = (invoiceId) => {
    const secret = getShareSecret();
    if (!secret) {
        throw new Error('Share link signing secret is not configured');
    }
    return crypto
        .createHmac('sha256', secret)
        .update(String(invoiceId).toLowerCase())
        .digest('hex')
        .slice(0, 32);
};

const verifyShareToken = (invoiceId, token) => {
    if (!getShareSecret() || typeof token !== 'string' || !/^[a-f0-9]{32}$/i.test(token)) {
        return false;
    }
    const expected = generateShareToken(invoiceId);
    const provided = Buffer.from(token.toLowerCase(), 'utf8');
    const computed = Buffer.from(expected, 'utf8');
    return provided.length === computed.length && crypto.timingSafeEqual(provided, computed);
};

const buildShareUrl = (invoiceId) => {
    const clientUrl = (process.env.CLIENT_URL || 'https://ai-invoice-generator-ddxr.vercel.app').replace(/\/+$/, '');
    return `${clientUrl}/share/${invoiceId}/${generateShareToken(invoiceId)}`;
};

const escapeHtml = (value) => String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatMoney = (value) => Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

const formatDate = (value) => {
    const date = value ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) return '';
    return date.toISOString().slice(0, 10);
};

// @desc    Check if invoice number exists for the authenticated user
// @route   GET /api/invoices/exists/:invoiceNumber
// @access  Private
exports.checkInvoiceNumberExists = async (req, res) => {
    try {
        const { invoiceNumber } = req.params;
        const exists = await Invoice.exists({ invoiceNumber, user: req.user._id });
        res.json({ exists: !!exists });
    } catch (err) {
        console.error('Check invoice exists error:', err);
        res.status(500).json({ error: 'Server error' });
    }
};

// @desc    Create new invoice
// @route   POST /api/invoices
// @access  Private
exports.createInvoice = async (req, res) => {
    try {
        console.log('Creating invoice - User:', req.user);
        console.log('Request body:', JSON.stringify(req.body, null, 2));

        // Ensure authenticated user exists (use consistent ID format)
        if (!req.user || !req.user._id) {
            console.log('Auth check failed:', { user: req.user });
            return res.status(401).json({ message: 'Not authorized' });
        }

        const user = req.user;
        const {
            invoiceNumber,
            invoiceDate,
            dueDate,
            billingFrom: billingFromBody,
            billingTo: billingToBody,
            billFrom,
            billTo,
            items = [],
            notes = '',
            paymentTerms = '',
            status = 'unpaid',
            subTotal: subTotalBody,
            taxTotal: taxTotalBody,
            total: totalBody,
        } = req.body;

        // Validate required fields
        if (!invoiceNumber || !invoiceDate || !dueDate) {
            return res.status(400).json({ 
                message: 'Missing required fields', 
                missing: {
                    invoiceNumber: !invoiceNumber,
                    invoiceDate: !invoiceDate,
                    dueDate: !dueDate
                }
            });
        }

        // Normalize billingFrom/billingTo shape (support both old and new frontend payloads)
        const billingFrom = billingFromBody ?? {
            businessName: billFrom?.businessName || '',
            address: billFrom?.address || '',
            email: billFrom?.email || '',
            phone: billFrom?.phone || ''
        };

        const billingTo = billingToBody ?? {
            clientName: billTo?.clientName || '',
            address: billTo?.clientAddress || billTo?.address || '',
            email: billTo?.clientEmail || billTo?.email || '',
            phone: billTo?.clientPhone || billTo?.phone || ''
        };

        console.log('Normalized billing info:', { billingFrom, billingTo });

        // Validate billing info - only check for required fields
        if (!billingFrom.businessName || !billingFrom.email || !billingFrom.address) {
            return res.status(400).json({ 
                message: 'Missing required billing from information',
                missing: {
                    businessName: !billingFrom.businessName,
                    email: !billingFrom.email,
                    address: !billingFrom.address
                }
            });
        }

        if (!billingTo.clientName) {
            return res.status(400).json({ 
                message: 'Missing required billing to information',
                missing: {
                    clientName: !billingTo.clientName
                }
            });
        }

        // Normalize items and compute totals
        let computedSubTotal = 0;
        let computedTaxTotal = 0;

        const normalizedItems = (items || []).map((item, index) => {
            console.log(`Processing item ${index}:`, item);
            
            const quantity = Number(item.quantity) || 0;
            const unitPrice = item.unitPrice != null ? Number(item.unitPrice) : Number(item.price) || 0;
            const taxPercent = item.taxPercent != null ? Number(item.taxPercent) : Number(item.tax) || 0;

            if (!item.name) {
                throw new Error(`Item ${index + 1} is missing a name`);
            }

            const itemSubtotal = quantity * unitPrice;
            const itemTax = (itemSubtotal * taxPercent) / 100;
            const itemTotal = item.total != null ? Number(item.total) : itemSubtotal + itemTax;

            computedSubTotal += itemSubtotal;
            computedTaxTotal += itemTax;

            return {
                name: item.name,
                quantity,
                unitPrice,
                taxPercent,
                total: itemTotal,
            };
        });

        console.log('Normalized items:', normalizedItems);

        const subTotal = subTotalBody != null ? Number(subTotalBody) : computedSubTotal;
        const taxTotal = taxTotalBody != null ? Number(taxTotalBody) : computedTaxTotal;
        const total = totalBody != null ? Number(totalBody) : subTotal + taxTotal;

        console.log('Calculated totals:', { subTotal, taxTotal, total });

        const invoiceData = {
            user: user._id,
            invoiceNumber,
            invoiceDate: new Date(invoiceDate),
            dueDate: new Date(dueDate),
            billingFrom,
            billingTo,
            items: normalizedItems,
            notes,
            paymentTerms,
            status,
            subTotal,
            taxTotal,
            total,
            businessLogo: user.logo || null,
        };

        console.log('Final invoice data:', JSON.stringify(invoiceData, null, 2));

        // Enforce the monthly invoice allowance for the current plan before persisting.
        const consumedInvoiceUsage = await consumeUsage(user._id, 'invoices');
        if (!consumedInvoiceUsage) {
            const { plan } = checkPlanLimit(user, 'invoices');
            return res.status(402).json({
                message: 'Free plan limit reached: 5 invoices/month. Upgrade to Pro for unlimited invoices.',
                code: 'PLAN_LIMIT_INVOICES',
                plan: plan === 'free' ? 'free' : plan,
                usage: getUsage(user),
            });
        }

        const newInvoice = new Invoice(invoiceData);
        const savedInvoice = await newInvoice.save();

        // Automatically add the client to the user's directory when an email is present.
        const clientEmail = String(billingTo.email || '').trim().toLowerCase();
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail) && billingTo.clientName) {
            try {
                await Client.updateOne(
                    { user: user._id, email: clientEmail },
                    {
                        $setOnInsert: {
                            user: user._id,
                            name: billingTo.clientName.trim(),
                            email: clientEmail,
                            address: billingTo.address || '',
                            phone: billingTo.phone || '',
                        },
                    },
                    { upsert: true }
                );
            } catch (clientErr) {
                // Never fail invoice creation because of client-directory sync.
                console.error('Client auto-save failed:', clientErr.message);
            }
        }

        console.log('Invoice saved successfully:', savedInvoice._id);
        res.status(201).json(savedInvoice);
    } catch (error) {
        console.error('Error creating invoice:', error);
        console.error('Error stack:', error.stack);
        console.error('Request body:', JSON.stringify(req.body, null, 2));

        // Handle validation errors
        if (error.name === 'ValidationError') {
            const errors = Object.values(error.errors).map((err) => err.message);
            return res.status(400).json({ 
                message: 'Validation error', 
                errors,
                details: error.errors
            });
        }

        // Handle duplicate key error (compound user + invoiceNumber index)
        if (error.code === 11000) {
            return res.status(400).json({
                message: 'Invoice number already exists for this user'
            });
        }

        // Handle custom validation errors
        if (error.message && error.message.includes('missing')) {
            return res.status(400).json({
                message: error.message,
                requestBody: req.body
            });
        }

        // Generic server error
        res.status(500).json({
            message: 'Server error while creating invoice',
            error: error.message,
            // Only include stack trace in development
            ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
        });
    }
};

// @desc    Get all invoices for a user
// @route   GET /api/invoices
// @access  Private
exports.getInvoices = async (req, res) => {
    try {
        // Use consistent ID format
        const invoices = await Invoice.find({ user: req.user._id }).populate('user', 'name email plan');
        res.json(invoices.map((invoice) => {
            const obj = invoice.toObject();
            const plan = obj.user && PLANS[obj.user.plan] ? obj.user.plan : 'free';
            return { ...obj, showBranding: PLANS[plan].showBranding };
        }));
    } catch (error) {
        console.error('Get invoices error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get invoice by ID
// @route   GET /api/invoices/:id
// @access  Private
exports.getInvoiceById = async (req, res) => {
    try {
        const invoice = await Invoice.findById(req.params.id).populate('user', 'name email plan');
        if (!invoice) {
            return res.status(404).json({ message: 'Invoice not found' });
        }

        // Check if the invoice belongs to the authenticated user (use consistent ID format)
        if (invoice.user._id.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to access this invoice' });
        }
        const obj = invoice.toObject();
        const plan = obj.user && PLANS[obj.user.plan] ? obj.user.plan : 'free';
        res.json({ ...obj, showBranding: PLANS[plan].showBranding });
    } catch (error) {
        console.error('Get invoice by ID error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Update invoice
// @route   PUT /api/invoices/:id
// @access  Private
exports.updateInvoice = async (req, res) => {
    try {
        console.log('Updating invoice:', req.params.id);
        console.log('Update data:', JSON.stringify(req.body, null, 2));

        const {
            invoiceNumber,
            invoiceDate,
            dueDate,
            billingFrom,
            billingTo,
            items,
            notes,
            paymentTerms,
            status, 
        } = req.body;

        // Find the invoice first to check ownership
        const existingInvoice = await Invoice.findById(req.params.id);
        if (!existingInvoice) {
            return res.status(404).json({ message: 'Invoice not found' });
        }

        // Check ownership
        if (existingInvoice.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to update this invoice' });
        }

        // Recalculate totals only when items are supplied; preserve existing line items
        // and totals for partial updates (e.g. status-only updates)
        let subTotal = existingInvoice.subTotal;
        let taxTotal = existingInvoice.taxTotal;
        let total = existingInvoice.total;
        let normalizedItems = existingInvoice.items;

        if (Array.isArray(items) && items.length > 0) {
            subTotal = 0;
            taxTotal = 0;
            normalizedItems = items.map(item => {
                const quantity = Number(item.quantity) || 0;
                const unitPrice = item.unitPrice != null ? Number(item.unitPrice) : Number(item.price) || 0;
                const taxPercent = item.taxPercent != null ? Number(item.taxPercent) : Number(item.tax) || 0;

                const itemSubtotal = quantity * unitPrice;
                const itemTax = (itemSubtotal * taxPercent) / 100;
                const itemTotal = itemSubtotal + itemTax;

                subTotal += itemSubtotal;
                taxTotal += itemTax;

                return {
                    name: item.name,
                    quantity,
                    unitPrice,
                    taxPercent,
                    total: itemTotal
                };
            });
            total = subTotal + taxTotal;
        }

        const updateData = {
            invoiceNumber: invoiceNumber || existingInvoice.invoiceNumber,
            invoiceDate: invoiceDate ? new Date(invoiceDate) : existingInvoice.invoiceDate,
            dueDate: dueDate ? new Date(dueDate) : existingInvoice.dueDate,
            billingFrom: billingFrom || existingInvoice.billingFrom,
            billingTo: billingTo || existingInvoice.billingTo,
            items: normalizedItems,
            notes: notes !== undefined ? notes : existingInvoice.notes,
            paymentTerms: paymentTerms || existingInvoice.paymentTerms,
            status: status || existingInvoice.status,
            subTotal,
            taxTotal,
            total,
        };

        console.log('Final update data:', JSON.stringify(updateData, null, 2));

        const updatedInvoice = await Invoice.findByIdAndUpdate(
            req.params.id,
            updateData,
            { new: true, runValidators: true }
        );

        // Notify the owner when an invoice is manually marked paid (Stripe payments
        // already notify via webhook), once per invoice.
        if (status === 'paid' && existingInvoice.status !== 'paid' && !existingInvoice.paidNotifiedAt) {
            await Invoice.findByIdAndUpdate(updatedInvoice._id, { $set: { paidAt: updatedInvoice.paidAt || new Date(), paidNotifiedAt: new Date() } });
            try {
                await exports.sendOwnerNotification(
                    updatedInvoice.user,
                    `Invoice ${updatedInvoice.invoiceNumber} was marked paid`,
                    `Invoice #${updatedInvoice.invoiceNumber} for ${updatedInvoice.billingTo?.clientName || 'your client'} ($${formatMoney(updatedInvoice.total)}) was marked as paid.`
                );
            } catch (mailErr) {
                console.error('Owner paid notification failed:', mailErr.message);
            }
        }

        console.log('Invoice updated successfully');
        res.json(updatedInvoice);
    } catch (error) {
        console.error('Update invoice error:', error);
        console.error('Error stack:', error.stack);
        
        if (error.name === 'ValidationError') {
            const errors = Object.values(error.errors).map((err) => err.message);
            return res.status(400).json({ 
                message: 'Validation error', 
                errors,
                details: error.errors
            });
        }

        if (error.code === 11000) {
            return res.status(400).json({
                message: 'Invoice number already exists for this user'
            });
        }

        res.status(500).json({ 
            message: 'Server error while updating invoice',
            error: error.message
        });
    }
};

// @desc    Delete invoice
// @route   DELETE /api/invoices/:id
// @access  Private
exports.deleteInvoice = async (req, res) => {
    try {
        const invoice = await Invoice.findById(req.params.id);
        
        if (!invoice) {
            return res.status(404).json({ message: 'Invoice not found' });
        }

        // Check ownership
        if (invoice.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to delete this invoice' });
        }

        await Invoice.findByIdAndDelete(req.params.id);
        res.json({ message: 'Invoice deleted successfully' });
    } catch (error) {
        console.error('Delete invoice error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get a shared invoice via signed public link (no login required)
// @route   GET /api/invoices/share/:id/:token
// @access  Public
exports.getSharedInvoice = async (req, res) => {
    try {
        const { id, token } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id) || !verifyShareToken(id, token)) {
            return res.status(403).json({ message: 'Invalid or expired share link' });
        }

        const invoice = await Invoice.findById(id)
            .populate('user', 'name email businessName businessAddress address phone plan');

        if (!invoice) {
            return res.status(404).json({ message: 'Invoice not found' });
        }

        const owner = invoice.user && typeof invoice.user === 'object' ? invoice.user : null;
        const showBranding = PLANS[owner?.plan]?.showBranding ?? true;

        // Only expose fields required to display the invoice to the client.
        return res.json({
            _id: invoice._id,
            invoiceNumber: invoice.invoiceNumber,
            invoiceDate: invoice.invoiceDate,
            dueDate: invoice.dueDate,
            billingFrom: invoice.billingFrom,
            billingTo: invoice.billingTo,
            items: invoice.items,
            notes: invoice.notes,
            paymentTerms: invoice.paymentTerms,
            status: invoice.status,
            subTotal: invoice.subTotal,
            taxTotal: invoice.taxTotal,
            total: invoice.total,
            paidAt: invoice.paidAt || null,
            businessLogo: invoice.businessLogo || null,
            paymentEnabled: Boolean(process.env.STRIPE_SECRET_KEY),
            createdAt: invoice.createdAt,
            showBranding,
            user: owner ? {
                name: owner.name,
                email: owner.email,
                businessName: owner.businessName,
                businessAddress: owner.businessAddress,
                address: owner.address,
                phone: owner.phone,
            } : undefined,
        });
    } catch (error) {
        console.error('Get shared invoice error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get the signed public share link for an owned invoice
// @route   GET /api/invoices/share-link/:id
// @access  Private
exports.getShareLink = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(404).json({ message: 'Invoice not found' });
        }

        const invoice = await Invoice.findById(id);
        if (!invoice) {
            return res.status(404).json({ message: 'Invoice not found' });
        }

        if (invoice.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to share this invoice' });
        }

        if (!getShareSecret()) {
            return res.status(503).json({ message: 'Share links are not configured' });
        }

        return res.json({ url: buildShareUrl(invoice._id.toString()) });
    } catch (error) {
        console.error('Get share link error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// Shared helper: email an invoice with its public share link (used by manual and recurring flows).
exports.sendInvoiceEmail = async (invoice, recipient, personalMessage = '') => {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM, EMAIL_FROM_NAME } = process.env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !EMAIL_FROM || !getShareSecret()) {
        throw Object.assign(new Error('Email delivery is not configured'), { status: 503 });
    }

    const shareUrl = buildShareUrl(invoice._id.toString());
    const businessName = invoice.billingFrom?.businessName || 'Your business';
    const invoiceNumber = invoice.invoiceNumber || 'N/A';
    const total = `$${formatMoney(invoice.total)}`;
    const dueDate = formatDate(invoice.dueDate) || 'N/A';
    const message = typeof personalMessage === 'string' ? personalMessage.trim().slice(0, 5000) : '';

    const text = [
        `Hello ${invoice.billingTo?.clientName || 'there'},`,
        '',
        message,
        message ? '' : null,
        `Invoice ${invoiceNumber} from ${businessName} is ready.`,
        `Total due: ${total}`,
        `Due date: ${dueDate}`,
        '',
        `View or download your invoice here: ${shareUrl}`,
        '',
        `Thank you,`,
        businessName,
    ].filter((line) => line !== null).join('\n');

    const html = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px;">
            <p>Hello ${escapeHtml(invoice.billingTo?.clientName || 'there')},</p>
            ${message ? `<p style="white-space: pre-wrap;">${escapeHtml(message)}</p>` : ''}
            <p>Invoice <strong>${escapeHtml(invoiceNumber)}</strong> from <strong>${escapeHtml(businessName)}</strong> is ready.</p>
            <p><strong>Total due:</strong> ${escapeHtml(total)}<br />
            <strong>Due date:</strong> ${escapeHtml(dueDate)}</p>
            <p><a href="${escapeHtml(shareUrl)}" style="display: inline-block; padding: 10px 18px; background: #1e3a8a; color: #ffffff; text-decoration: none; border-radius: 8px;">View Invoice</a></p>
            <p style="font-size: 12px; color: #6b7280;">Or copy this link: <a href="${escapeHtml(shareUrl)}">${escapeHtml(shareUrl)}</a></p>
            <p>Thank you,<br />${escapeHtml(businessName)}</p>
        </div>`;

    const port = Number(SMTP_PORT);
    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: port === 465,
        requireTLS: port !== 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    await transporter.sendMail({
        from: EMAIL_FROM_NAME ? `"${EMAIL_FROM_NAME}" <${EMAIL_FROM}>` : EMAIL_FROM,
        to: recipient,
        subject: `Invoice ${invoiceNumber} from ${businessName}`,
        text,
        html,
    });

    const owner = await User.findById(invoice.user).select('plan');
    return PLANS[owner?.plan]?.showBranding ?? true;
};

// Best-effort notification email to the invoice owner (viewed / paid events).
exports.sendOwnerNotification = async (userId, subject, text) => {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM, EMAIL_FROM_NAME } = process.env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !EMAIL_FROM) return false;
    const owner = await User.findById(userId).select('email');
    if (!owner?.email) return false;
    const port = Number(SMTP_PORT);
    const transporter = nodemailer.createTransport({
        host: SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    await transporter.sendMail({
        from: EMAIL_FROM_NAME ? `"${EMAIL_FROM_NAME}" <${EMAIL_FROM}>` : EMAIL_FROM,
        to: owner.email,
        subject,
        text,
    });
    return true;
};

// @desc    Record a client viewing a shared invoice and email the owner (24h cooldown)
// @route   POST /api/invoices/share/:id/:token/view
// @access  Public (verified by signed share token)
exports.recordSharedView = async (req, res) => {
    try {
        const { id, token } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id) || !verifyShareToken(id, token)) {
            return res.status(403).json({ message: 'Invalid or expired share link' });
        }
        const invoice = await Invoice.findById(id);
        if (!invoice) return res.status(404).json({ message: 'Invoice not found' });

        const now = new Date();
        const shouldNotify = !invoice.lastViewedAt || (now.getTime() - new Date(invoice.lastViewedAt).getTime() > 24 * 60 * 60 * 1000);
        const nextCount = (Number(invoice.viewCount) || 0) + 1;

        await Invoice.findByIdAndUpdate(invoice._id, {
            $set: { lastViewedAt: now },
            $inc: { viewCount: 1 },
        });

        if (shouldNotify) {
            try {
                await exports.sendOwnerNotification(
                    invoice.user,
                    `Invoice ${invoice.invoiceNumber} was viewed`,
                    `${invoice.billingTo?.clientName || 'A client'} opened invoice #${invoice.invoiceNumber} ($${formatMoney(invoice.total)}) via the shared link.\n\nView invoice: ${buildShareUrl(invoice._id.toString())}\n\nNote: you receive at most one view email per invoice every 24 hours.`
                );
            } catch (mailErr) {
                console.error('Owner view notification failed:', mailErr.message);
            }
        }
        return res.json({ ok: true, viewCount: nextCount });
    } catch (error) {
        console.error('Record shared view error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Email an invoice with its public share link to the client
// @route   POST /api/invoices/:id/email
// @access  Private
exports.emailInvoice = async (req, res) => {
    const { to, message } = req.body || {};

    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(404).json({ message: 'Invoice not found' });
        }

        const invoice = await Invoice.findById(id);
        if (!invoice) {
            return res.status(404).json({ message: 'Invoice not found' });
        }

        if (invoice.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to email this invoice' });
        }

        const recipient = (typeof to === 'string' && to.trim())
            ? to.trim()
            : String(invoice.billingTo?.email || '').trim();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
            return res.status(400).json({ message: 'Add a valid client email on the invoice first.' });
        }

        let showBranding;
        try {
            showBranding = await exports.sendInvoiceEmail(invoice, recipient, message);
        } catch (emailError) {
            console.error('Failed to send invoice email:', emailError.message);
            return res.status(emailError.status || 500).json({ message: emailError.status === 503 ? emailError.message : 'Failed to send invoice email' });
        }

        return res.json({ message: `Invoice sent to ${recipient}`, showBranding });
    } catch (error) {
        console.error('Email invoice error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Create a Stripe Checkout session so a client can pay a shared invoice
// @route   POST /api/invoices/share/:id/:token/pay
// @access  Public (verified by signed share token)
exports.createPaymentSession = async (req, res) => {
    try {
        const { id, token } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id) || !verifyShareToken(id, token)) {
            return res.status(403).json({ message: 'Invalid or expired share link' });
        }
        if (!process.env.STRIPE_SECRET_KEY) {
            return res.status(503).json({ message: 'Online payments are not configured yet.' });
        }

        const invoice = await Invoice.findById(id);
        if (!invoice) return res.status(404).json({ message: 'Invoice not found' });
        if (invoice.status === 'paid') {
            return res.status(400).json({ message: 'This invoice is already paid.' });
        }
        const amountCents = Math.round((Number(invoice.total) || 0) * 100);
        if (amountCents < 50) {
            return res.status(400).json({ message: 'Invoice amount is too small for online payment.' });
        }

        const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
        const clientUrl = (process.env.CLIENT_URL || 'https://ai-invoice-generator-ddxr.vercel.app').replace(/\/+$/, '');
        const returnUrl = `${clientUrl}/share/${id}/${token}`;
        const customerEmail = String(invoice.billingTo?.email || '').trim().toLowerCase();
        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) ? customerEmail : undefined;

        const session = await stripe.checkout.sessions.create({
            mode: 'payment',
            line_items: [{
                price_data: {
                    currency: 'usd',
                    product_data: { name: `Invoice #${invoice.invoiceNumber}` },
                    unit_amount: amountCents,
                },
                quantity: 1,
            }],
            client_reference_id: invoice._id.toString(),
            metadata: {
                invoiceId: invoice._id.toString(),
                userId: invoice.user.toString(),
                invoiceNumber: invoice.invoiceNumber,
            },
            ...(validEmail ? { customer_email: validEmail } : {}),
            success_url: `${returnUrl}?paid=1`,
            cancel_url: returnUrl,
        });

        await Invoice.findByIdAndUpdate(invoice._id, { $set: { stripeCheckoutSessionId: session.id } });
        return res.json({ url: session.url });
    } catch (error) {
        console.error('Create payment session error:', error);
        return res.status(500).json({ message: 'Failed to start online payment' });
    }
};

// Shared helpers used by reminder automation
exports.buildShareUrl = buildShareUrl;
exports.escapeHtml = escapeHtml;
exports.formatMoney = formatMoney;
exports.formatDate = formatDate;