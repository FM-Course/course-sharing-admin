import { Router } from 'express';
import { getDailyStats } from '../services/stats.js';

export const statsRoutes = Router();

statsRoutes.use((req, res, next) => {
  if (!req.session?.authenticated) {
    return res.status(401).json({ ok: false, error: '未登录' });
  }
  next();
});

statsRoutes.get('/daily', (req, res) => {
  const days = parseInt(req.query.days) || 30;
  res.json({ ok: true, data: getDailyStats(days) });
});
