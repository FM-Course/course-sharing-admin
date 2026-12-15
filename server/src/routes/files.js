import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';
import * as fileService from '../services/file.js';
import { prepackageAfterFileChange } from '../services/prepackage.js';
import { config } from '../config.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.uploadMaxSize }
});

export const fileRoutes = Router();

fileRoutes.use(requireAuth);

fileRoutes.get('/:name/files', (req, res) => {
  const result = fileService.listFiles(req.params.name, req.query.path || '');
  if (result.error) return res.status(result.status).json({ ok: false, error: result.error });
  res.json({ ok: true, data: result.data });
});

fileRoutes.post('/:name/files/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(422).json({ ok: false, error: '请选择文件' });
  const result = fileService.uploadFile(req.params.name, req.query.path || '', req.file);
  if (result.error) return res.status(result.status).json({ ok: false, error: result.error });
  prepackageAfterFileChange(req.params.name, req.query.path || '');
  res.status(result.status).json({ ok: true });
});

fileRoutes.post('/:name/files/mkdir', (req, res) => {
  const { path: dirPath } = req.body;
  if (!dirPath) return res.status(422).json({ ok: false, error: '请提供目录名' });
  const result = fileService.mkdir(req.params.name, dirPath);
  if (result.error) return res.status(result.status).json({ ok: false, error: result.error });
  prepackageAfterFileChange(req.params.name, dirPath);
  res.status(result.status).json({ ok: true });
});

fileRoutes.put('/:name/files/rename', (req, res) => {
  const { oldPath, newPath } = req.body;
  if (!oldPath || !newPath) return res.status(422).json({ ok: false, error: '请提供新旧路径' });
  const result = fileService.renameItem(req.params.name, oldPath, newPath);
  if (result.error) return res.status(result.status).json({ ok: false, error: result.error });
  prepackageAfterFileChange(req.params.name, '');
  res.json({ ok: true });
});

fileRoutes.delete('/:name/files', (req, res) => {
  const result = fileService.deleteItem(req.params.name, req.query.path || '');
  if (result.error) return res.status(result.status).json({ ok: false, error: result.error });
  prepackageAfterFileChange(req.params.name, req.query.path || '');
  res.json({ ok: true });
});

fileRoutes.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ ok: false, error: '文件大小超过上传限制' });
  }
  next(err);
});
