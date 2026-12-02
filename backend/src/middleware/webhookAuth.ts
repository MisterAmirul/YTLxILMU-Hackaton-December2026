import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';

export function requireWebhookKey(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!env.hisWebhookApiKey) {
    if (env.nodeEnv === 'development') {
      next();
      return;
    }
    res.status(500).json({ error: 'HIS webhook API key not configured' });
    return;
  }

  const providedKey = req.headers['x-api-key'];
  if (!providedKey || providedKey !== env.hisWebhookApiKey) {
    res.status(401).json({ error: 'Unauthorized: invalid x-api-key' });
    return;
  }

  next();
}
