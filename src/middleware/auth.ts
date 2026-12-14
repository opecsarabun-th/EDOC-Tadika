import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { type SafeUser, type UserRole, sanitizeUser, upsertGoogleUser } from '../db/repository.ts';

declare global {
  var _etadikaSessionSecret: string | undefined;
}

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  if (!global._etadikaSessionSecret) {
    global._etadikaSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return global._etadikaSessionSecret;
}

interface SessionPayload {
  userId: number;
  role: UserRole;
  exp: number;
}

export function createSessionToken(user: SafeUser): string {
  const payload: SessionPayload = {
    userId: user.id,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `etd1.${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token.startsWith('etd1.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthRequest extends Request {
  currentUser?: SafeUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
  }

  const token = authHeader.slice('Bearer '.length).trim();

  // 1. Check local signed session token
  if (token.startsWith('etd1.')) {
    const session = verifySessionToken(token);
    if (!session) {
      return res.status(401).json({ error: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่' });
    }
    try {
      const [row] = await db
        .select()
        .from(users)
        .where(eq(users.id, session.userId));
      if (!row) {
        return res.status(401).json({ error: 'ไม่พบบัญชีผู้ใช้งาน' });
      }
      if (!row.isActive) {
        return res.status(403).json({ error: 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งานชั่วคราว' });
      }
      req.currentUser = sanitizeUser(row);
      return next();
    } catch (error) {
      console.error('Auth user lookup error:', error);
      return res.status(500).json({ error: 'ไม่สามารถตรวจสอบสิทธิ์ผู้ใช้งานได้' });
    }
  }

  // 2. Verify Firebase ID Token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const user = await upsertGoogleUser({
      uid: decoded.uid,
      email: decoded.email || `${decoded.uid}@google.local`,
      fullName: decoded.name || decoded.email?.split('@')[0] || 'ผู้ใช้งาน Google',
    });
    if (!user.isActive) {
      return res.status(403).json({ error: 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งานชั่วคราว' });
    }
    req.currentUser = user;
    return next();
  } catch (error) {
    console.error('Firebase token verification error:', error);
    return res.status(401).json({ error: 'โทเค็นยืนยันตัวตนไม่ถูกต้องหรือหมดอายุ' });
  }
};

export function requireRoles(...allowed: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
    }
    if (!allowed.includes(req.currentUser.role)) {
      return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ดำเนินการในส่วนนี้' });
    }
    next();
  };
}
