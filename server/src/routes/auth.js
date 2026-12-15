import { Router } from 'express';
import { config } from '../config.js';

export const authRoutes = Router();

authRoutes.post('/login', (req, res) => {
  const { password } = req.body;
  if (!password) {
    return res.status(422).json({ ok: false, error: '请输入密码' });
  }
  const validPassword = process.env.ADMIN_PASSWORD || config.adminPassword;
  if (password !== validPassword) {
    return res.status(401).json({ ok: false, error: '密码错误' });
  }
  req.session.authenticated = true;
  res.json({ ok: true });
});

authRoutes.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

authRoutes.get('/session', (req, res) => {
  res.json({ authenticated: !!req.session?.authenticated });
});
