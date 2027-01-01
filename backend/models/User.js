// model 
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
    },
    password: {
        type: String,
        required: true,
        minlength: 12,
        select: false, // do not return password field by default
    },
    resetPasswordTokenHash: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    passwordChangedAt: { type: Date, default: null },
    dashboardInsight: {
        insights: { type: mongoose.Schema.Types.Mixed, default: null },
        signature: { type: String, default: null },
        generatedAt: { type: Date, default: null },
    },
    logo: { type: String, default: null }, // base64 data URL for Pro/Business users
    googleId: { type: String, sparse: true, unique: true },
    authProviders: {
        type: [String],
        default: [],
        enum: ['password', 'google']
    },
    plan: {
        type: String,
        enum: ['free', 'pro', 'business'],
        default: 'free',
    },
    subscriptionStatus: {
        type: String,
        default: null,
    },
    stripeCustomerId: {
        type: String,
        default: null,
    },
    usage: {
        month: { type: String, default: '' },
        invoices: { type: Number, default: 0 },
        aiCalls: { type: Number, default: 0 },
    },
    businessName: {
        type: String,
    },
    businessAddress: {
        type: String,
        default: '',
    },
    address: {
        type: String,
        default: '',
    },
    phone: {
        type: String,
        default: '',
    },
}, { timestamps: true });

// password hashing middleware
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        return next();
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// method to compare password
userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);