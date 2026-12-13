import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuth, AuthLocals } from '../../middleware/requireAuth.js';
import { asyncHandler } from '../../shared/asyncHandler.js';
import { AuthService } from './auth.service.js';
import { loginSchema, logoutSchema, refreshSchema, registerSchema } from './auth.schema.js';

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Wait a few minutes and try again.' },
});

router.post('/register', loginLimiter, asyncHandler(async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Invalid account details.' });
  const session = await AuthService.register(parsed.data);
  res.status(201).json(session);
}));

router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Enter your email and password.' });
  res.json(await AuthService.signIn(parsed.data));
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
