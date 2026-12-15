import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';
import * as courseService from '../services/course.js';

const zipUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024 * 1024 },
});

export const courseRoutes = Router();

courseRoutes.use(requireAuth);

courseRoutes.get('/', (req, res) => {
  const courses = courseService.listCourses();
  res.json({ ok: true, data: courses });
});

courseRoutes.get('/:name', (req, res) => {
  const course = courseService.getCourse(req.params.name);
  if (!course) return res.status(404).json({ ok: false, error: '课程不存在' });
  res.json({ ok: true, data: course });
});

courseRoutes.post('/', zipUpload.single('zipfile'), (req, res) => {
  // 手动校验文件类型，避免 multer fileFilter 的错误处理复杂性
  if (req.file && !req.file.originalname.toLowerCase().endsWith('.zip')) {
    return res.status(422).json({ ok: false, error: '仅支持 ZIP 格式' });
  }

  const { name, title, code, category, comment } = req.body;
  const grade = req.body.grade !== undefined ? parseInt(req.body.grade) : undefined;
  const result = courseService.createCourse({
    name, title, code, category, grade, comment,
    zipBuffer: req.file?.buffer,
  });
  if (result.error) {
    return res.status(result.status).json({ ok: false, error: result.error });
  }
  res.status(result.status).json({
    ok: true,
    ...(result.rank ? { rank: result.rank } : {}),
    ...(result.extracted !== undefined ? { extracted: result.extracted, warnings: result.warnings || [] } : {}),
    ...(result.zipError ? { zipError: result.zipError } : {}),
  });
});

courseRoutes.put('/:name', (req, res) => {
  const { title, code, category } = req.body;
  const grade = req.body.grade !== undefined ? parseInt(req.body.grade) : undefined;
  const result = courseService.updateCourse(req.params.name, { title, code, category, grade });
  if (result.error) {
    return res.status(result.status).json({ ok: false, error: result.error });
  }
  res.json({ ok: true, ...(result.rank ? { rank: result.rank } : {}) });
});

courseRoutes.delete('/:name', (req, res) => {
  const result = courseService.deleteCourse(req.params.name);
  if (result.error) {
    return res.status(result.status).json({ ok: false, error: result.error });
  }
  res.json({ ok: true });
});

courseRoutes.get('/:name/readme', (req, res) => {
  const course = courseService.getCourse(req.params.name);
  if (!course) return res.status(404).json({ ok: false, error: '课程不存在' });
  res.json({ ok: true, data: { content: course.readmeContent } });
});

courseRoutes.put('/:name/readme', (req, res) => {
  const result = courseService.updateCourseComment(req.params.name, req.body.content || '');
  if (result.error) {
    return res.status(result.status).json({ ok: false, error: result.error });
  }
  res.json({ ok: true });
});

// multer 错误处理
courseRoutes.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ ok: false, error: '文件大小超过 500MB 限制' });
  }
  next(err);
});
