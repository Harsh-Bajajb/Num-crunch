import type { RequestHandler } from 'express';
import { ApiError } from '../shared/errors.js';
import { isSessionActive, verifyAccessToken } from '../modules/auth/auth.service.js';

export interface AuthLocals {
  auth?: { userId: string; sessionId: string };
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    const header = req.header('authorization');
    if (!header?.startsWith('Bearer ')) throw new ApiError(401, 'Sign in to continue.', 'AUTH_REQUIRED');
    const claims = verifyAccessToken(header.slice(7));
    if (!(await isSessionActive(claims.userId, claims.sessionId))) {
      throw new ApiError(401, 'This session has ended. Sign in again.', 'SESSION_REVOKED');
    }
    (res.locals as AuthLocals).auth = claims;
    next();
  } catch (error) {
    next(error);
  }
};
