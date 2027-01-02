require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const crypto = require('crypto');
const connectDB = require('./config/db');
const { processOverdueReminders } = require('./controllers/reminderController');
const { processRecurringInvoices } = require('./controllers/recurringController');

const authRoutes = require('./routes/authRoutes');
const invoiceRoutes = require('./routes/invoiceRoutes');
const aiRoutes = require('./routes/aiRoutes');
const billingRoutes = require('./routes/billingRoutes');
const clientRoutes = require('./routes/clientRoutes');
const recurringRoutes = require('./routes/recurringRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

// middlewares to handle cors
app.use(
    cors({
        origin: [
            'http://localhost:5173',
            'http://localhost:3000',
            'https://ai-invoice-generator-ddxr.vercel.app',
            'https://*.vercel.app',
            'https://ai-invoice-generator-backend.vercel.app',
            process.env.CLIENT_URL // Add dynamic CLIENT_URL from env
        ].filter(Boolean), // Filter out falsy values
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
        credentials: true,
        preflightContinue: false,
        optionsSuccessStatus: 200
    })
);

// Stripe webhook needs the untouched raw body for signature verification, so mount
// express.raw() on this path before the /api connectDB middleware and express.json().
app.use('/api/billing/webhook', express.raw({ type: 'application/json' }));

// Connect to database before handling API requests (keep / as a DB-independent health check)
app.use('/api', async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (error) {
        console.error('Database connection failed:', error);
        res.status(500).json({ message: 'Database connection failed' });
    }
});

// middleware to parse json
app.use(express.json());

// Routes here
app.use('/api/auth', authRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/recurring', recurringRoutes);
app.use('/api/admin', adminRoutes);

// Daily cron (Vercel Hobby allows 1 cron/day): pings Atlas to prevent free-tier
// auto-pause AND processes automated overdue reminders for Pro/Business accounts.
app.get('/api/keepalive', async (req, res) => {
    // Vercel Cron automatically sends Authorization: Bearer <CRON_SECRET> when set.
    if (process.env.CRON_SECRET) {
        const auth = req.headers.authorization || '';
        const provided = auth.startsWith('Bearer ') ? auth.slice(7) : '';
        const a = Buffer.from(provided);
        const b = Buffer.from(process.env.CRON_SECRET);
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
            return res.status(401).json({ ok: false, message: 'Unauthorized' });
        }
    }

    try {
        await mongoose.connection.db.admin().ping();
        let reminders = { sent: 0 };
        let recurring = { created: 0 };
        try {
            reminders = await processOverdueReminders();
        } catch (error) {
            // Never fail the keepalive because of a reminder error.
            console.error('Overdue reminder processing failed:', error.message);
        }
        try {
            recurring = await processRecurringInvoices();
        } catch (error) {
            console.error('Recurring invoice processing failed:', error.message);
        }
        res.json({ ok: true, timestamp: new Date().toISOString(), reminders, recurring });
    } catch (error) {
        console.error('Keepalive ping failed:', error.message);
        res.status(500).json({ ok: false, error: error.message });
    }
});

// Health check endpoint
app.get('/', (req, res) => {
    res.json({ message: 'AI Invoice Generator API is running!' });
});

// Export for serverless deployment
module.exports = app;

// Start server if run directly (for local development)
if (require.main === module) {
    const PORT = process.env.PORT || 8000;
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}