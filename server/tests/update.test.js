import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import session from 'express-session';
import { updateRoutes } from '../src/routes/update.js';

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(session({ secret: 'test-secret', resave: false, saveUninitialized: false }));
  app.use((req, res, next) => {
    req.session.authenticated = true;
    next();
  });
  app.use('/api/update', updateRoutes);
  return app;
}

describe('update routes', () => {
  let app;
  beforeAll(() => { app = createApp(); });

  describe('POST /api/update', () => {
    it('should accept force param and return ok', async () => {
      const res = await request(app)
        .post('/api/update')
        .send({ force: true });
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });

    it('should return 409 when update is already running', async () => {
      const [res1, res2] = await Promise.all([
        request(app).post('/api/update').send({ force: true }),
        request(app).post('/api/update').send({ force: true }),
      ]);
      const conflict = [res1, res2].find(r => r.status === 409);
      expect(conflict).toBeDefined();
      expect(conflict.body.ok).toBe(false);
    });
  });

  describe('GET /api/update/status', () => {
    it('should return update status', async () => {
      const res = await request(app).get('/api/update/status');
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(res.body).toHaveProperty('running');
    });
  });
});
