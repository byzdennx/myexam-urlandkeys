import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  ReadOnlyDeploymentError,
  normalizeAccessKey,
  queryViewsAsync,
  readSchoolsAsync,
  validateSchoolEntry,
  writeSchoolsAsync,
} from './lib/directory.js';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // Public Android MyExam Student endpoint
  app.options('/api/views', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
  });

  app.get('/api/views', async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');

    const result = await queryViewsAsync(req.query.keys);
    res.status(result.status).json(result.body);
  });

  // Directory management routes for the console UI
  app.get('/api/schools', async (_req, res) => {
    const schools = await readSchoolsAsync();
    res.json(schools);
  });

  app.post('/api/schools', async (req, res) => {
    const validation = validateSchoolEntry(req.body ?? {});
    if (!validation.valid || !validation.normalized) {
      res.status(400).json({ error: validation.error ?? 'Data sekolah tidak valid.' });
      return;
    }

    const schools = await readSchoolsAsync();
    const exists = schools.some((item) => item.access_key === validation.normalized!.access_key);
    if (exists) {
      res.status(409).json({
        error: `Kode akses ${validation.normalized.access_key} sudah terdaftar.`,
      });
      return;
    }

    try {
      await writeSchoolsAsync([...schools, validation.normalized]);
      res.status(201).json(validation.normalized);
    } catch (err) {
      if (err instanceof ReadOnlyDeploymentError) {
        res.status(403).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Gagal menyimpan data sekolah.' });
    }
  });

  app.put('/api/schools/:accessKey', async (req, res) => {
    const targetKey = normalizeAccessKey(req.params.accessKey);
    if (!targetKey) {
      res.status(400).json({ error: 'Kode akses target tidak valid.' });
      return;
    }

    const schools = await readSchoolsAsync();
    const index = schools.findIndex((item) => item.access_key === targetKey);
    if (index === -1) {
      res.status(404).json({ error: 'Sekolah tidak ditemukan.' });
      return;
    }

    const validation = validateSchoolEntry(req.body ?? {});
    if (!validation.valid || !validation.normalized) {
      res.status(400).json({ error: validation.error ?? 'Data sekolah tidak valid.' });
      return;
    }

    const duplicateIndex = schools.findIndex(
      (item, idx) => idx !== index && item.access_key === validation.normalized!.access_key
    );
    if (duplicateIndex !== -1) {
      res.status(409).json({
        error: `Kode akses ${validation.normalized.access_key} sudah digunakan oleh sekolah lain.`,
      });
      return;
    }

    const nextSchools = [...schools];
    nextSchools[index] = validation.normalized;
    try {
      await writeSchoolsAsync(nextSchools);
      res.json(validation.normalized);
    } catch (err) {
      if (err instanceof ReadOnlyDeploymentError) {
        res.status(403).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Gagal memperbarui data sekolah.' });
    }
  });

  app.patch('/api/schools/:accessKey/toggle', async (req, res) => {
    const targetKey = normalizeAccessKey(req.params.accessKey);
    const schools = await readSchoolsAsync();
    const index = schools.findIndex((item) => item.access_key === targetKey);
    if (index === -1) {
      res.status(404).json({ error: 'Sekolah tidak ditemukan.' });
      return;
    }

    const nextSchools = [...schools];
    nextSchools[index] = {
      ...nextSchools[index],
      active: !nextSchools[index].active,
    };

    try {
      await writeSchoolsAsync(nextSchools);
      res.json(nextSchools[index]);
    } catch (err) {
      if (err instanceof ReadOnlyDeploymentError) {
        res.status(403).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Gagal mengubah status sekolah.' });
    }
  });

  app.delete('/api/schools/:accessKey', async (req, res) => {
    const targetKey = normalizeAccessKey(req.params.accessKey);
    const schools = await readSchoolsAsync();
    const filtered = schools.filter((item) => item.access_key !== targetKey);
    if (filtered.length === schools.length) {
      res.status(404).json({ error: 'Sekolah tidak ditemukan.' });
      return;
    }

    try {
      await writeSchoolsAsync(filtered);
      res.json({ deleted: targetKey });
    } catch (err) {
      if (err instanceof ReadOnlyDeploymentError) {
        res.status(403).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Gagal menghapus entri sekolah.' });
    }
  });

  app.get('/api/export-files', async (_req, res) => {
    const safeRead = (relativePath: string): string => {
      const resolved = path.resolve(ROOT_DIR, relativePath);
      if (!resolved.startsWith(ROOT_DIR + path.sep) || !fs.existsSync(resolved)) {
        return '';
      }
      return fs.readFileSync(resolved, 'utf8');
    };

    const schools = await readSchoolsAsync();
    res.json({
      schoolsJson: JSON.stringify(schools, null, 2) + '\n',
      apiViewsTs: safeRead('api/views.ts'),
      vercelJson: safeRead('vercel.json'),
      directoryLibTs: safeRead('lib/directory.ts'),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`myexam-urlandkey server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
