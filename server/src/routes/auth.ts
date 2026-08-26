import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../index.js';
import { generateToken, authenticate } from '../middleware/auth.js';
import { validate, registerValidation, loginValidation } from '../middleware/validate.js';
import { asyncHandler, ok, fail } from '../config/response.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();

// POST /api/auth/register
router.post(
  '/register',
  validate(registerValidation),
  asyncHandler(async (req, res) => {
    const { name, email, phone, password, role, village, district, state, fpoName, businessName } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json(fail('Email already registered', 'EMAIL_TAKEN'));
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        passwordHash,
        role,
        status: 'ACTIVE',
      },
    });

    if (role === 'FARMER') {
      const code = `FRM-${Date.now().toString(36).toUpperCase()}`;
      await prisma.farmerProfile.create({
        data: { userId: user.id, code, village: village || '', district: district || '', state: state || '' },
      });
      await prisma.farm.create({
        data: { farmerId: (await prisma.farmerProfile.findUnique({ where: { userId: user.id } }))!.id, location: village || '' },
      });
    } else if (role === 'FPO') {
      const code = `FPO-${Date.now().toString(36).toUpperCase()}`;
      await prisma.fpo.create({
        data: { userId: user.id, name: fpoName || name, code, location: state || '' },
      });
    } else if (role === 'BUYER') {
      await prisma.buyerProfile.create({
        data: { userId: user.id, businessName: businessName || name },
      });
    }

    const token = generateToken({ id: user.id, email: user.email, role: user.role });

    res.status(201).json(ok({ user: safeUser(user), token }, 'Registration successful'));
  })
);

// POST /api/auth/login
router.post(
  '/login',
  validate(loginValidation),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true, phone: true, role: true, status: true, passwordHash: true },
    });

    if (!user) {
      return res.status(401).json(fail('Invalid email or password', 'INVALID_CREDENTIALS'));
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json(fail('Invalid email or password', 'INVALID_CREDENTIALS'));
    }

    if (user.status !== 'ACTIVE') {
      return res.status(403).json(fail('Account is not active', 'ACCOUNT_INACTIVE'));
    }

    const token = generateToken({ id: user.id, email: user.email, role: user.role });

    res.json(ok({ user: safeUser(user), token }, 'Login successful'));
  })
);

// GET /api/auth/me
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true, name: true, email: true, phone: true, role: true, status: true,
        createdAt: true,
        farmerProfile: true,
        fpo: true,
        buyerProfile: true,
      },
    });
    if (!user) return res.status(404).json(fail('User not found', 'NOT_FOUND'));
    res.json(ok(safeUser(user)));
  })
);

// PUT /api/auth/profile
router.put(
  '/profile',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { name, phone } = req.body;
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: { name, phone },
      select: { id: true, name: true, email: true, phone: true, role: true, status: true },
    });
    res.json(ok(user, 'Profile updated'));
  })
);

// PUT /api/auth/password
router.put(
  '/password',
  authenticate,
  asyncHandler(async (req: AuthRequest, res) => {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, passwordHash: true },
    });
    if (!user) return res.status(404).json(fail('User not found', 'NOT_FOUND'));
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) return res.status(400).json(fail('Current password is incorrect', 'INVALID_PASSWORD'));
    if (newPassword.length < 8) return res.status(400).json(fail('Password must be at least 8 characters', 'WEAK_PASSWORD'));
    const hash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: hash } });
    res.json(ok(null, 'Password changed successfully'));
  })
);

function safeUser(user: any) {
  const { passwordHash, ...safe } = user;
  return safe;
}

export default router;
