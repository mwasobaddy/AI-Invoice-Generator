const Client = require('../models/Client');
const Invoice = require('../models/Invoice');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const matchesInvoice = (invoice, client) => {
    const clientEmail = String(client.email || '').trim().toLowerCase();
    const clientName = String(client.name || '').trim().toLowerCase();
    const invoiceEmail = String(invoice.billingTo?.email || '').trim().toLowerCase();
    const invoiceName = String(invoice.billingTo?.clientName || '').trim().toLowerCase();
    if (clientEmail && invoiceEmail) return invoiceEmail === clientEmail;
    return Boolean(clientName && invoiceName && invoiceName === clientName);
};

const withStats = (client, invoices) => {
    const own = invoices.filter((inv) => matchesInvoice(inv, client));
    const totalBilled = own.reduce((sum, inv) => sum + (Number(inv.total) || 0), 0);
    const totalOutstanding = own
        .filter((inv) => inv.status !== 'paid')
        .reduce((sum, inv) => sum + (Number(inv.total) || 0), 0);
    return {
        ...client.toObject(),
        invoiceCount: own.length,
        unpaidCount: own.filter((inv) => inv.status !== 'paid').length,
        totalBilled,
        totalOutstanding,
    };
};

// @desc    List saved clients with invoicing stats
// @route   GET /api/clients
// @access  Private
exports.getClients = async (req, res) => {
    try {
        const [clients, invoices] = await Promise.all([
            Client.find({ user: req.user._id }).sort({ name: 1, createdAt: -1 }),
            Invoice.find({ user: req.user._id }).select('billingTo total status').lean(),
        ]);
        res.json(clients.map((client) => withStats(client, invoices)));
    } catch (error) {
        console.error('Get clients error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Create (or upsert by email) a saved client
// @route   POST /api/clients
// @access  Private
exports.createClient = async (req, res) => {
    try {
        const name = String(req.body.name || '').trim();
        const email = String(req.body.email || '').trim().toLowerCase();
        if (!name) {
            return res.status(400).json({ message: 'Client name is required' });
        }
        if (email && !EMAIL_PATTERN.test(email)) {
            return res.status(400).json({ message: 'Please enter a valid client email' });
        }

        const payload = {
            name,
            email,
            address: String(req.body.address || '').trim(),
            phone: String(req.body.phone || '').trim(),
            notes: String(req.body.notes || '').trim(),
        };

        let client;
        if (email) {
            client = await Client.findOneAndUpdate(
                { user: req.user._id, email },
                { $set: payload },
                { new: true, upsert: true, runValidators: true }
            );
        } else {
            client = await Client.create({ ...payload, user: req.user._id });
        }
        res.status(201).json(client);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ message: 'This client already exists' });
        }
        if (error.name === 'ValidationError') {
            return res.status(400).json({ message: error.message });
        }
        console.error('Create client error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Update a saved client
// @route   PUT /api/clients/:id
// @access  Private
exports.updateClient = async (req, res) => {
    try {
        const client = await Client.findById(req.params.id);
        if (!client) return res.status(404).json({ message: 'Client not found' });
        if (client.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to update this client' });
        }

        const name = req.body.name !== undefined ? String(req.body.name).trim() : client.name;
        const email = req.body.email !== undefined ? String(req.body.email).trim().toLowerCase() : client.email;
        if (!name) return res.status(400).json({ message: 'Client name is required' });
        if (email && !EMAIL_PATTERN.test(email)) {
            return res.status(400).json({ message: 'Please enter a valid client email' });
        }

        client.name = name;
        client.email = email;
        if (req.body.address !== undefined) client.address = String(req.body.address).trim();
        if (req.body.phone !== undefined) client.phone = String(req.body.phone).trim();
        if (req.body.notes !== undefined) client.notes = String(req.body.notes).trim();
        await client.save();
        res.json(client);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ message: 'Another client already uses this email' });
        }
        console.error('Update client error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Delete a saved client (does not alter existing invoices)
// @route   DELETE /api/clients/:id
// @access  Private
exports.deleteClient = async (req, res) => {
    try {
        const client = await Client.findById(req.params.id);
        if (!client) return res.status(404).json({ message: 'Client not found' });
        if (client.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to delete this client' });
        }
        await client.deleteOne();
        res.json({ message: 'Client deleted' });
    } catch (error) {
        console.error('Delete client error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Invoices for one saved client
// @route   GET /api/clients/:id/invoices
// @access  Private
exports.getClientInvoices = async (req, res) => {
    try {
        const client = await Client.findById(req.params.id);
        if (!client) return res.status(404).json({ message: 'Client not found' });
        if (client.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to view this client' });
        }

        const invoices = await Invoice.find({ user: req.user._id })
            .select('invoiceNumber invoiceDate dueDate total status billingTo')
            .sort({ createdAt: -1 })
            .lean();
        const own = invoices.filter((inv) => matchesInvoice(inv, client));
        res.json({
            client,
            invoices: own,
            stats: withStats(client, invoices),
        });
    } catch (error) {
        console.error('Get client invoices error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};
