const mongoose = require('mongoose');

const clientSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    name: {
        type: String,
        required: true,
        trim: true,
    },
    email: {
        type: String,
        default: '',
        lowercase: true,
        trim: true,
    },
    address: {
        type: String,
        default: '',
    },
    phone: {
        type: String,
        default: '',
    },
    notes: {
        type: String,
        default: '',
    },
}, { timestamps: true });

// One entry per email per user; clients without an email are allowed.
clientSchema.index({ user: 1, email: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Client', clientSchema);
