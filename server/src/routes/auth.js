const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/auth');
const validate = require('../middleware/validate');
const authMiddleware = require('../middleware/auth');
const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  profileSchema,
  changePasswordSchema,
  deleteAccountSchema,
} = require('../validators/authValidator');

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Please try again later.' },
});
const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many sign-up attempts. Please try again later.' },
});
const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many password reset attempts. Please try again later.' },
});

// POST /api/auth/register
router.post('/register', registrationLimiter, validate(registerSchema), authController.register);

// POST /api/auth/login
router.post('/login', loginLimiter, validate(loginSchema), authController.login);

// POST /api/auth/forgot-password
router.post(
  '/forgot-password',
  passwordResetLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword
);

// POST /api/auth/reset-password
router.post(
  '/reset-password',
  passwordResetLimiter,
  validate(resetPasswordSchema),
  authController.resetPassword
);

// GET /api/auth/me  — protected
router.get('/me', authMiddleware, authController.getMe);

// PATCH /api/auth/profile — protected
router.patch(
  '/profile',
  authMiddleware,
  validate(profileSchema),
  authController.updateProfile
);

// POST /api/auth/change-password — protected
router.post(
  '/change-password',
  authMiddleware,
  validate(changePasswordSchema),
  authController.changePassword
);

// DELETE /api/auth/account — protected
router.delete(
  '/account',
  authMiddleware,
  validate(deleteAccountSchema),
  authController.deleteAccount
);

module.exports = router;
