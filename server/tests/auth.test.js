import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import session from 'express-session';
import fs from 'fs';
import path from 'path';
import { authRoutes } from '../src/routes/auth.js';

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(session({ secret: 'test-secret', resave: false, saveUninitialized: false }));
  app.use('/api/auth', authRoutes);
  return app;
}

describe('auth routes', () => {
  let app;
  beforeAll(() => { app = createApp(); });

  describe('POST /api/auth/login', () => {
    it('should login with correct password', async () => {
      process.env.ADMIN_PASSWORD = 'testpass';
      const res = await request(app)
        .post('/api/auth/login')
        .send({ password: 'testpass' });
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });

    it('should reject wrong password', async () => {
      process.env.ADMIN_PASSWORD = 'testpass';
      const res = await request(app)
        .post('/api/auth/login')
        .send({ password: 'wrong' });
      expect(res.status).toBe(401);
      expect(res.body.ok).toBe(false);
    });

    it('should reject empty password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({});
      expect(res.status).toBe(422);
    });
  });

  describe('GET /api/auth/session', () => {
    it('should return authenticated false when not logged in', async () => {
      const res = await request(app).get('/api/auth/session');
      expect(res.body.authenticated).toBe(false);
    });

    it('should return authenticated true after login', async () => {
      process.env.ADMIN_PASSWORD = 'testpass';
      const agent = request.agent(app);
      await agent.post('/api/auth/login').send({ password: 'testpass' });
      const res = await agent.get('/api/auth/session');
      expect(res.body.authenticated).toBe(true);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should clear session', async () => {
      process.env.ADMIN_PASSWORD = 'testpass';
      const agent = request.agent(app);
      await agent.post('/api/auth/login').send({ password: 'testpass' });
      await agent.post('/api/auth/logout');
      const res = await agent.get('/api/auth/session');
      expect(res.body.authenticated).toBe(false);
    });
  });
});
