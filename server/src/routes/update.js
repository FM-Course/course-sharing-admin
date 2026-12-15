import { Router } from 'express';
import { runUpdate, getUpdateStatus, hasAnyChanges } from '../services/update.js';

export const updateRoutes = Router();

updateRoutes.use((req, res, next) => {
  if (!req.session?.authenticated) {
    return res.status(401).json({ ok: false, error: '未登录' });
  }
  next();
});

updateRoutes.post('/', async (req, res) => {
  try {
    const { force } = req.body;
    const result = await runUpdate({ force });
    if (result.running) {
      return res.status(409).json({ ok: false, error: '更新正在进行中' });
    }
    if (result.error) {
      return res.status(500).json({ ok: false, error: result.error, step: result.step });
    }
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

updateRoutes.get('/status', (req, res) => {
  res.json({ ok: true, ...getUpdateStatus() });
});

updateRoutes.get('/check', (req, res) => {
  res.json({ ok: true, changed: hasAnyChanges() });
});
