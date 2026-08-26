import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import authRoutes from './routes/auth.js';
import farmerRoutes from './routes/farmer.js';
import marketplaceRoutes from './routes/marketplace.js';
import orderRoutes from './routes/orders.js';
import paymentRoutes from './routes/payments.js';
import produceRoutes from './routes/produce.js';
import aiRoutes from './routes/ai.js';
import notificationRoutes from './routes/notifications.js';
import schemeRoutes from './routes/schemes.js';
import traceabilityRoutes from './routes/traceability.js';
import adminRoutes from './routes/admin.js';
import buyerRoutes from './routes/buyer.js';
import fpoRoutes from './routes/fpo.js';
import mandiRoutes from './routes/mandi.js';
import qualityRoutes from './routes/quality.js';
import blockchainRoutes from './routes/blockchain.js';
import cropsRoutes from './routes/crops.js';
import { errorHandler } from './middleware/errorHandler.js';

dotenv.config();

export const prisma = new PrismaClient();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'KisanNexus API running', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/farmer', farmerRoutes);
app.use('/api/marketplace', marketplaceRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/produce', produceRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/schemes', schemeRoutes);
app.use('/api/traceability', traceabilityRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/buyer', buyerRoutes);
app.use('/api/fpo', fpoRoutes);
app.use('/api/mandi', mandiRoutes);
app.use('/api/quality', qualityRoutes);
app.use('/api/blockchain', blockchainRoutes);
app.use('/api/crops', cropsRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found', errorCode: 'NOT_FOUND' });
});

// Error handler
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`🚀 KisanNexus API server running on http://localhost:${PORT}`);
  console.log(`📦 Prisma connected to PostgreSQL`);
});

export default app;
