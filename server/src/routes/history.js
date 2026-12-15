import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listChanges } from '../services/history.js';

export const historyRoutes = Router();

historyRoutes.use(requireAuth);

historyRoutes.get('/', (req, res) => {
  const { course, action, limit, offset } = req.query;
  const data = listChanges({ course, action, limit, offset });
  res.json({ ok: true, data });
});
