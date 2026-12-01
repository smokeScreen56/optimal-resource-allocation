import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import studentRoutes from './routes/studentRoutes.js';
import professorRoutes from './routes/professorRoutes.js';
import preferenceRoutes from './routes/preferenceRoutes.js';
import algorithmRoutes from './routes/algorithmRoutes.js';
import allocationRoutes from './routes/allocationRoutes.js';
import seedRoutes from './routes/seedRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    const dbState = mongoose.connection.readyState;
    const dbStatus = dbState === 1 ? 'connected' : dbState === 2 ? 'connecting' : 'disconnected';
    res.json({
      success: true,
      status: 'ok',
      database: dbStatus,
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/students', studentRoutes);
  app.use('/api/professors', professorRoutes);
  app.use('/api/preferences', preferenceRoutes);
  app.use('/api/algorithms', algorithmRoutes);
  app.use('/api', allocationRoutes);
  app.use('/api/seed', seedRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
