import express from 'express';
import session from 'express-session';
import ConnectSqlite3 from 'connect-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from './config.js';
import { errorHandler } from './middleware/error.js';
import { authRoutes } from './routes/auth.js';
import { courseRoutes } from './routes/courses.js';
import { fileRoutes } from './routes/files.js';
import { updateRoutes } from './routes/update.js';
import { pageRoutes } from './routes/pages.js';
import { statsRoutes } from './routes/stats.js';
import { historyRoutes } from './routes/history.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SQLiteStore = ConnectSqlite3(session);

const app = express();

app.use(express.json());
app.use(session({
  store: new SQLiteStore({ db: 'sessions.db', dir: path.join(__dirname, '..') }),
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 },
}));

app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/courses', fileRoutes);
app.use('/api/update', updateRoutes);
app.use('/api/pages', pageRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/history', historyRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`Admin server running at http://localhost:${config.port}`);
});

export default app;
