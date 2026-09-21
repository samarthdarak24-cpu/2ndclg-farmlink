import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';

// Extend Express Request to include user
declare global {
  namespace Express {
    interface Request {
      userId?: string;
      userRole?: string;
      user?: {
        id: string;
        name: string;
        email: string;
        role: string;
      };
    }
  }
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace('Bearer ', '') || req.cookies?.token;
  
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  // In production, verify JWT. For now, token = userId
  const user = await prisma.user.findUnique({ where: { id: token } });
  if (!user) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  req.userId = user.id;
  req.userRole = user.role;
  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
  next();
}

// Optional auth - doesn't fail if no token, but attaches user if present
export async function optionalAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (token) {
    const user = await prisma.user.findUnique({ where: { id: token } });
    if (user) {
      req.userId = user.id;
      req.userRole = user.role;
      req.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      };
    }
  }
  next();
}

// Alias for backwards compatibility
export { authMiddleware as authenticate };

// Convenience type for handlers that read `req.userId` / `req.userRole`
// (declared globally on Express.Request above).
export type AuthRequest = Request;
