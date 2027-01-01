const mongoose = require('mongoose');

const templateItemSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    taxPercent: { type: Number, default: 0, min: 0, max: 100 },
}, { _id: false });

const partySchema = new mongoose.Schema({
    businessName: { type: String, default: '' },
    clientName: { type: String, default: '' },
    address: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
}, { _id: false });

const recurringSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', default: null },
    frequency: { type: String, enum: ['weekly', 'monthly', 'quarterly'], required: true },
    nextRunAt: { type: Date, required: true },
    lastRunAt: { type: Date, default: null },
    active: { type: Boolean, default: true },
    autoEmail: { type: Boolean, default: true },
    createdCount: { type: Number, default: 0 },
    billingFrom: { type: partySchema, default: () => ({}) },
    billingTo: { type: partySchema, required: true },
    items: { type: [templateItemSchema], required: true },
    notes: { type: String, default: '' },
    paymentTerms: { type: String, default: 'Net 15' },
}, { timestamps: true });

recurringSchema.index({ user: 1, active: 1, nextRunAt: 1 });

module.exports = mongoose.model('RecurringInvoice', recurringSchema);
