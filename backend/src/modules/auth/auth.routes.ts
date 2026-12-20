import { Router } from 'express';
import { requireAuth, AuthLocals } from '../../middleware/requireAuth.js';
import { postgresRateLimit } from '../../middleware/postgresRateLimit.js';
import { asyncHandler } from '../../shared/asyncHandler.js';
import { AuthService } from './auth.service.js';
import {
  emailRequestSchema,
  emailVerificationSchema,
  loginSchema,
  logoutSchema,
  passwordResetFormSchema,
  refreshSchema,
  registerSchema,
} from './auth.schema.js';

const router = Router();
const credentialLimiter = postgresRateLimit({
  bucket: 'auth-credentials',
  windowMs: 15 * 60 * 1000,
  limit: 12,
  message: 'Too many sign-in attempts. Wait a few minutes and try again.',
});
const emailRequestLimiter = postgresRateLimit({
  bucket: 'auth-email-request',
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: 'Too many email requests. Wait a few minutes and try again.',
});
const emailTokenLimiter = postgresRateLimit({
  bucket: 'auth-email-token',
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Too many confirmation attempts. Wait a few minutes and try again.',
});

function tokenFromQuery(value: unknown): string | null {
  return typeof value === 'string' && value.length >= 32 && value.length <= 200 ? value : null;
}

function tokenFormPage(title: string, description: string, token: string, action: string, passwordFields = false): string {
  const fields = passwordFields
    ? '<label>New password <input type="password" name="password" minlength="10" maxlength="128" autocomplete="new-password" required></label><br><label>Confirm password <input type="password" name="confirmPassword" minlength="10" maxlength="128" autocomplete="new-password" required></label><br>'
    : '';
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><h1>${title}</h1><p>${description}</p><form method="post" action="${action}"><input type="hidden" name="token" value="${token}">${fields}<button type="submit">${passwordFields ? 'Set new password' : 'Confirm email'}</button></form></html>`;
}

function tokenResultPage(title: string, description: string): string {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><h1>${title}</h1><p>${description}</p></html>`;
}

function sendTokenPage(res: import('express').Response, html: string) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.type('html').send(html);
}

router.post('/register', credentialLimiter, asyncHandler(async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Invalid account details.' });
  const session = await AuthService.register(parsed.data);
  res.status(201).json(session);
}));

router.post('/login', credentialLimiter, asyncHandler(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Enter your email and password.' });
  res.json(await AuthService.signIn(parsed.data));
}));

router.post('/email-verification/resend', emailRequestLimiter, asyncHandler(async (req, res) => {
  const parsed = emailRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email address.' });
  await AuthService.requestEmailVerification(parsed.data.email);
  res.json({ message: 'If this account needs confirmation, a new email has been sent.' });
}));

router.get('/email-verification', (req, res) => {
  const token = tokenFromQuery(req.query.token);
  if (!token) return sendTokenPage(res, tokenResultPage('Confirmation link unavailable', 'Request a new confirmation email from NumCrunch.'));
  return sendTokenPage(
    res,
    tokenFormPage('Confirm your email', 'Press the button to confirm your NumCrunch email address.', token, '/api/v1/auth/email-verification/confirm'),
  );
});

router.post('/email-verification/confirm', emailTokenLimiter, asyncHandler(async (req, res) => {
  const parsed = emailVerificationSchema.safeParse(req.body);
  if (!parsed.success) return sendTokenPage(res, tokenResultPage('Confirmation link unavailable', 'Request a new confirmation email from NumCrunch.'));
  await AuthService.confirmEmail(parsed.data.token);
  return sendTokenPage(res, tokenResultPage('Email confirmed', 'Your NumCrunch email is confirmed. You can now return to the app and sign in.'));
}));

router.post('/password-reset/request', emailRequestLimiter, asyncHandler(async (req, res) => {
  const parsed = emailRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email address.' });
  await AuthService.requestPasswordReset(parsed.data.email);
  res.json({ message: 'If an account exists for that email, a password reset link has been sent.' });
}));

router.get('/password-reset', (req, res) => {
  const token = tokenFromQuery(req.query.token);
  if (!token) return sendTokenPage(res, tokenResultPage('Reset link unavailable', 'Request a new password reset email from NumCrunch.'));
  return sendTokenPage(
    res,
    tokenFormPage('Reset your password', 'Choose a new password with at least 10 characters.', token, '/api/v1/auth/password-reset/complete', true),
  );
});

router.post('/password-reset/complete', emailTokenLimiter, asyncHandler(async (req, res) => {
  const parsed = passwordResetFormSchema.safeParse(req.body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Enter matching passwords with at least 10 characters.';
    return sendTokenPage(res, tokenResultPage('Password was not changed', message));
  }
  await AuthService.resetPassword(parsed.data.token, parsed.data.password);
  return sendTokenPage(res, tokenResultPage('Password updated', 'Your password has been changed and other sessions have been signed out. Return to NumCrunch to sign in.'));
}));

router.post('/refresh', asyncHandler(async (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'A valid refresh token is required.' });
  res.json(await AuthService.refresh(parsed.data.refreshToken));
}));

router.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  const parsed = logoutSchema.safeParse(req.body);
  if (parsed.success) await AuthService.signOut(parsed.data.refreshToken);
  res.status(204).end();
}));

router.get('/me', requireAuth, asyncHandler(async (_req, res) => {
  const { userId } = (res.locals as AuthLocals).auth!;
  res.json({ user: await AuthService.getUser(userId) });
}));

export default router;
