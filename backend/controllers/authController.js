const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { getUsage, PLANS } = require('../middlewares/planLimits');

// Helper: generate JWT
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// Simple in-memory rate limit: max 3 forgot-password requests per hour per email.
// Caveat: this Map lives in a single process; on serverless (e.g. Vercel) each
// instance has its own memory, so the limit is best-effort and not globally shared.
const forgotPasswordRequests = new Map();
const FORGOT_PASSWORD_MAX_REQUESTS = 3;
const FORGOT_PASSWORD_WINDOW_MS = 60 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 20 * 60 * 1000;

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
exports.registerUser = async (req, res) => {
    const { name, email, password } = req.body;

    try {
        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Please provide name, email and password' });
        }

        // Check if user exists
        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({ message: 'User already exists' });
        }
        
        // Create user
        const user = await User.create({ name, email, password, authProviders: ['password'] });

        if (user) {
            res.status(201).json({
                _id: user._id,
                name: user.name,
                email: user.email,
                plan: user.plan || 'free',
                usage: getUsage(user),
                token: generateToken(user._id)
            });
        } else {
            res.status(400).json({ message: 'Invalid user data' });
        }
    } catch (error) {
        if (error.name === 'ValidationError') {
            const errors = Object.values(error.errors).map((err) => err.message);
            return res.status(400).json({ message: 'Validation error', errors });
        }
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.loginUser = async (req, res) => {
    const { email, password } = req.body;

    try {
        if (!email || !password) {
            return res.status(400).json({ message: 'Please provide email and password' });
        }

        const user = await User.findOne({ email }).select('+password');
        if (user && (await user.matchPassword(password))) {
            res.json({
                _id: user._id,
                name: user.name,
                email: user.email,
                businessName: user.businessName || '',
                businessAddress: user.businessAddress || '',
                address: user.address || '',
                phone: user.phone || '',
                logo: user.logo || null,
                plan: user.plan || 'free',
                usage: getUsage(user),
                token: generateToken(user._id)
            });
        } else {
            res.status(401).json({ message: 'Invalid email or password' });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        res.json({
            id: user._id,
            name: user.name,
            email: user.email,
            businessName: user.businessName || '',
            businessAddress: user.businessAddress || '',
            address: user.address || '',
            phone: user.phone || '',
            logo: user.logo || null,
            plan: user.plan || 'free',
            usage: getUsage(user)
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Update user profile
// @route   PUT /api/auth/me
// @access  Private
exports.updateUserProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);

        if (user) {
            user.name = req.body.name || user.name;
            user.email = req.body.email || user.email;
            user.businessName = req.body.businessName || user.businessName;
            user.businessAddress = req.body.businessAddress || user.businessAddress;
            user.address = req.body.address || user.address;
            user.phone = req.body.phone || user.phone;
            
            if (req.body.password) {
                user.password = req.body.password;
                user.passwordChangedAt = new Date();
            }

            const updatedUser = await user.save();
            res.json({
                id: updatedUser._id,
                name: updatedUser.name,
                email: updatedUser.email,
                businessName: updatedUser.businessName || '',
                businessAddress: updatedUser.businessAddress || '',
                address: updatedUser.address || '',
                phone: updatedUser.phone || '',
                logo: updatedUser.logo || null,
                plan: updatedUser.plan || 'free',
                usage: getUsage(updatedUser),
                token: generateToken(updatedUser._id)
            });
        } else {
            res.status(404).json({ message: 'User not found' });
        }
    } catch (error) {
        if (error.name === 'ValidationError') {
            const errors = Object.values(error.errors).map((err) => err.message);
            return res.status(400).json({ message: 'Validation error', errors });
        }
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Request a password reset link
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res) => {
    const genericMessage = "If an account exists for that email, we've sent a password reset link.";
    const { email } = req.body;

    try {
        if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            return res.status(200).json({ message: genericMessage });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const now = Date.now();
        const recentAttempts = (forgotPasswordRequests.get(normalizedEmail) || [])
            .filter((timestamp) => now - timestamp < FORGOT_PASSWORD_WINDOW_MS);

        if (recentAttempts.length >= FORGOT_PASSWORD_MAX_REQUESTS) {
            return res.status(200).json({ message: genericMessage });
        }
        recentAttempts.push(now);
        forgotPasswordRequests.set(normalizedEmail, recentAttempts);

        // Google-only users already have an account here and can set a password via reset.
        const user = await User.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(200).json({ message: genericMessage });
        }

        const rawToken = crypto.randomBytes(32).toString('hex');
        user.resetPasswordTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        user.resetPasswordExpires = new Date(now + RESET_TOKEN_TTL_MS);
        await user.save({ validateBeforeSave: false });

        const resetUrl = `${process.env.CLIENT_URL || 'https://ai-invoice-generator-ddxr.vercel.app'}/auth/reset-password#token=${rawToken}`;
        const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM, EMAIL_FROM_NAME } = process.env;

        if (SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS && EMAIL_FROM) {
            try {
                const port = Number(SMTP_PORT);
                const transporter = nodemailer.createTransport({
                    host: SMTP_HOST,
                    port,
                    secure: port === 465,
                    requireTLS: port !== 465,
                    auth: {
                        user: SMTP_USER,
                        pass: SMTP_PASS
                    }
                });

                await transporter.sendMail({
                    from: EMAIL_FROM_NAME ? `"${EMAIL_FROM_NAME}" <${EMAIL_FROM}>` : EMAIL_FROM,
                    to: user.email,
                    subject: 'Reset your password',
                    text: `You requested a password reset. Open this link within 20 minutes to set a new password:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
                    html: `<p>You requested a password reset. Open this link within 20 minutes to set a new password:</p><p><a href="${resetUrl}">Reset your password</a></p><p>If you did not request this, you can ignore this email.</p>`
                });
            } catch (emailError) {
                console.error('Failed to send password reset email:', emailError);
            }
        } else {
            // Dev fallback: no SMTP configured, log the reset link instead of failing
            console.log('SMTP not configured; password reset URL:', resetUrl);
        }

        return res.status(200).json({ message: genericMessage });
    } catch (error) {
        console.error(error);
        return res.status(200).json({ message: genericMessage });
    }
};

// @desc    Reset password using a valid reset token
// @route   POST /api/auth/reset-password
// @access  Public
exports.resetPassword = async (req, res) => {
    const { token, password } = req.body;

    try {
        if (!token || !password || password.length < 12) {
            return res.status(400).json({ message: 'Invalid or expired reset link. Please request a new one.' });
        }

        const hash = crypto.createHash('sha256').update(token).digest('hex');
        const user = await User.findOne({
            resetPasswordTokenHash: hash,
            resetPasswordExpires: { $gt: new Date() }
        }).select('+password +resetPasswordTokenHash +resetPasswordExpires');

        if (!user) {
            return res.status(400).json({ message: 'Invalid or expired reset link. Please request a new one.' });
        }

        user.password = password;
        user.resetPasswordTokenHash = undefined;
        user.resetPasswordExpires = undefined;
        user.passwordChangedAt = new Date();
        // A Google-created user who sets a password now has both providers linked.
        if (!Array.isArray(user.authProviders)) {
            user.authProviders = [];
        }
        if (!user.authProviders.includes('password')) {
            user.authProviders.push('password');
        }
        await user.save(); // bcrypt pre-save hook hashes the new password

        return res.status(200).json({ message: 'Password has been reset. You can now sign in.' });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Sign in or register with a verified Google ID token
// @route   POST /api/auth/google
// @access  Public
exports.googleLogin = async (req, res) => {
    const { credential } = req.body;

    if (!process.env.GOOGLE_CLIENT_ID) {
        return res.status(503).json({ message: 'Google sign-in is not configured' });
    }

    try {
        const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
        const ticket = await client.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID
        });
        const payload = ticket.getPayload();

        if (!payload || !payload.sub || !payload.email_verified || !payload.email) {
            return res.status(401).json({ message: 'Invalid Google credential' });
        }

        const { sub: googleId, email } = payload;
        let user = await User.findOne({ googleId });

        if (!user) {
            // Link to an existing password account with the same email, or create a new one.
            user = await User.findOne({ email });

            if (user) {
                if (user.googleId && user.googleId !== googleId) {
                    return res.status(403).json({ message: 'A different Google account is already linked to this email' });
                }

                user.googleId = googleId;
                if (!Array.isArray(user.authProviders)) {
                    user.authProviders = [];
                }
                if (!user.authProviders.includes('google')) {
                    user.authProviders.push('google');
                }
                // Skip validation so legacy short/random password hashes are not rejected.
                await user.save({ validateBeforeSave: false });
            } else {
                // Random unguessable password (64 hex chars) so password login is impossible until a reset
                user = await User.create({
                    name: payload.name || email.split('@')[0],
                    email,
                    googleId,
                    authProviders: ['google'],
                    password: crypto.randomBytes(32).toString('hex')
                });
            }
        }

        res.json({
            _id: user._id,
            name: user.name,
            email: user.email,
            businessName: user.businessName || '',
            businessAddress: user.businessAddress || '',
            address: user.address || '',
            phone: user.phone || '',
            logo: user.logo || null,
            plan: user.plan || 'free',
            usage: getUsage(user),
            token: generateToken(user._id)
        });
    } catch (error) {
        console.error(error);
        res.status(401).json({ message: 'Invalid Google credential' });
    }
};

const MAX_LOGO_BYTES = 1024 * 1024; // 1 MB
const DATA_URL_PATTERN = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/;

const hasValidImageSignature = (buf, mime) => {
    if (mime === 'png') return buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    if (mime === 'jpeg' || mime === 'jpg') return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    if (mime === 'webp') return buf.length >= 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP';
    return false;
};

// @desc    Upload a custom business logo (Pro / Business)
// @route   POST /api/auth/logo
// @access  Private
exports.uploadLogo = async (req, res) => {
    try {
        const plan = PLANS[req.user.plan] ? req.user.plan : 'free';
        if (PLANS[plan].showBranding) {
            return res.status(402).json({
                message: 'Custom logos are available on Pro and Business plans.',
                code: 'PLAN_LIMIT_LOGO',
            });
        }

        const match = String(req.body?.dataUrl || '').match(DATA_URL_PATTERN);
        if (!match) {
            return res.status(400).json({ message: 'Upload a PNG, JPEG, or WebP image.' });
        }
        const buffer = Buffer.from(match[2], 'base64');
        if (buffer.length === 0 || buffer.length > MAX_LOGO_BYTES) {
            return res.status(400).json({ message: 'Logo must be under 1 MB.' });
        }
        const mime = match[1];
        if (!hasValidImageSignature(buffer, mime)) {
            return res.status(400).json({ message: 'The file does not appear to be a valid image.' });
        }

        const dataUrl = `data:image/${mime};base64,${match[2]}`;
        await User.findByIdAndUpdate(req.user.id, { $set: { logo: dataUrl } });
        return res.json({ logo: dataUrl, message: 'Logo updated' });
    } catch (error) {
        console.error('Upload logo error:', error);
        return res.status(500).json({ message: 'Failed to upload logo' });
    }
};

// @desc    Remove custom business logo
// @route   DELETE /api/auth/logo
// @access  Private
exports.deleteLogo = async (req, res) => {
    try {
        await User.findByIdAndUpdate(req.user.id, { $set: { logo: null } });
        return res.json({ logo: null, message: 'Logo removed' });
    } catch (error) {
        console.error('Delete logo error:', error);
        return res.status(500).json({ message: 'Failed to remove logo' });
    }
};