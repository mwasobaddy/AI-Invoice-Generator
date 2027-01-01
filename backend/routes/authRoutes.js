const express = require('express');
const {
    registerUser,
    loginUser,
    getMe,
    updateUserProfile,
    forgotPassword,
    resetPassword,
    googleLogin,
    uploadLogo,
    deleteLogo
} = require('../controllers/authController.js');
const { protect } = require('../middlewares/authMiddleware.js');

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/google', googleLogin);
router.get('/me', protect, getMe);
router.put('/me', protect, updateUserProfile);
router.post('/logo', protect, uploadLogo);
router.delete('/logo', protect, deleteLogo);

module.exports = router;