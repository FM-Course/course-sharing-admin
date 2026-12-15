import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import * as pageService from '../services/page.js';

export const pageRoutes = Router();

pageRoutes.use(requireAuth);

pageRoutes.get('/', (req, res) => {
  const pages = pageService.listPages();
  res.json({ ok: true, data: pages });
});

pageRoutes.get('/:name', (req, res) => {
  const page = pageService.getPage(req.params.name);
  if (!page) return res.status(404).json({ ok: false, error: '页面不存在' });
  res.json({ ok: true, data: page });
});

pageRoutes.put('/:name', (req, res) => {
  const result = pageService.updatePage(req.params.name, req.body.content || '');
  if (result.error) {
    return res.status(result.status).json({ ok: false, error: result.error });
  }
  res.json({ ok: true });
});
