import { Request, Response, NextFunction } from 'express';
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { env } from '../config/env';

export interface AuthenticatedRequest extends Request {
  user?: {
    sub: string;
    email?: string;
    username?: string;
  };
}

const verifier =
  env.cognitoUserPoolId && env.cognitoClientId
    ? CognitoJwtVerifier.create({
        userPoolId: env.cognitoUserPoolId,
        tokenUse: 'id',
        clientId: env.cognitoClientId,
      })
    : null;

export async function requireCognitoAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!verifier) {
    // Allow local dev without Cognito configured only when explicitly not set
    if (env.nodeEnv === 'development') {
      next();
      return;
    }
    res.status(500).json({ error: 'Cognito verifier not configured' });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }

  const token = authHeader.slice(7);

  try {
    const payload = await verifier.verify(token);
    req.user = {
      sub: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      username:
        typeof payload['cognito:username'] === 'string'
          ? payload['cognito:username']
          : undefined,
    };
    next();
  } catch (err) {
    console.error('Cognito JWT verification failed:', err);
    res.status(401).json({ error: 'Unauthorized: invalid or expired token' });
  }
}
