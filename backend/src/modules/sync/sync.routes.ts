import { Router } from 'express';
import { AuthLocals, requireAuth } from '../../middleware/requireAuth.js';
import { asyncHandler } from '../../shared/asyncHandler.js';
import { pushSchema, pullQuerySchema } from './sync.schema.js';
import { SyncService } from './sync.service.js';

const router = Router();
router.use(requireAuth);

router.post('/push', asyncHandler(async (req, res) => {
  const parsed = pushSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Invalid change batch.' });
  const { userId } = (res.locals as AuthLocals).auth!;
  res.json(await SyncService.push(userId, parsed.data.changes));
}));

router.get('/pull', asyncHandler(async (req, res) => {
  const parsed = pullQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid sync cursor or batch size.' });
  const { userId } = (res.locals as AuthLocals).auth!;
  res.json(await SyncService.pull(userId, parsed.data.cursor, parsed.data.limit));
}));

export default router;
