import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  createInboxEntry,
  createSchoolId,
  queryViews,
  readInbox,
  readSchools,
  resolveProjectRoot,
  validateInboxRequest,
  validateSchoolEntry,
  writeInbox,
  writeSchools,
  type SchoolEntry,
} from './lib/directory.js';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = resolveProjectRoot();

function pickParam(queryVal: unknown, bodyVal: unknown): unknown {
  const first = Array.isArray(queryVal) ? queryVal[0] : queryVal;
  if (typeof first === 'string' && first.trim().length > 0) {
    return first;
  }
  return bodyVal;
}

function pickFirstNonEmpty(...candidates: unknown[]): unknown {
  for (const val of candidates) {
    const item = Array.isArray(val) ? val[0] : val;
    if (typeof item === 'string' && item.trim().length > 0) {
      return item;
    }
  }
  return '';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));

  // Railway zero-downtime healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'myexam-urlandkey' });
  });

  // Public Android MyExam Student endpoint (school name & server URL directory)
  app.options('/api/views', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
  });

  app.get('/api/views', (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');

    const queryFilter = pickFirstNonEmpty(
      req.query.q,
      req.query.search,
      req.query.nama_sekolah,
      req.query.keys
    );
    const result = queryViews(queryFilter);
    res.status(result.status).json(result.body);
  });

  // Public inbound school setup request endpoint
  app.options('/api/req', (_req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.status(204).end();
  });

  app.post('/api/req', (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const validation = validateInboxRequest({
      nama_sekolah: pickParam(req.query.nama_sekolah, body.nama_sekolah ?? body.school_name),
      url_server: pickParam(req.query.url_server, body.url_server ?? body.url),
      telepon_support: pickFirstNonEmpty(
        req.query.telepon_support,
        req.query.no_telp,
        req.query.telepon,
        req.query.support_phone,
        body.telepon_support,
        body.no_telp,
        body.telepon,
        body.support_phone
      ),
    });

    if (!validation.valid || !validation.normalized) {
      res.status(400).json({ error: validation.error ?? 'Parameter permintaan tidak valid.' });
      return;
    }

    const created = createInboxEntry(validation.normalized);
    res.status(201).json({
      message: 'Permintaan berhasil masuk ke inbox.',
      data: created,
    });
  });

  // Inbox endpoints for retrieving requests and adding directly to schools
  app.get('/api/inbox', (_req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.json(readInbox());
  });

  app.post('/api/inbox/:id/approve', (req, res) => {
    const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const inbox = readInbox();
    const index = inbox.findIndex((item) => item.id === targetId);
    if (index === -1) {
      res.status(404).json({ error: 'Permintaan di inbox tidak ditemukan.' });
      return;
    }

    const item = inbox[index];
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;

    const validation = validateSchoolEntry({
      school_name:
        typeof body.nama_sekolah === 'string' && body.nama_sekolah.trim()
          ? body.nama_sekolah
          : typeof body.school_name === 'string' && body.school_name.trim()
            ? body.school_name
            : item.nama_sekolah,
      url:
        typeof body.url_server === 'string' && body.url_server.trim()
          ? body.url_server
          : typeof body.url === 'string' && body.url.trim()
            ? body.url
            : item.url_server,
      support_phone:
        typeof body.telepon_support === 'string' && body.telepon_support.trim()
          ? body.telepon_support
          : typeof body.support_phone === 'string' && body.support_phone.trim()
            ? body.support_phone
            : item.telepon_support,
      active: body.active !== false,
    });

    if (!validation.valid || !validation.normalized) {
      res.status(400).json({ error: validation.error ?? 'Data sekolah tidak valid.' });
      return;
    }

    const schools = readSchools();
    const duplicate = schools.some(
      (s) => s.url.toLowerCase() === validation.normalized!.url.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({
        error: `URL server ${validation.normalized.url} sudah terdaftar di direktori sekolah.`,
      });
      return;
    }

    const createdSchool: SchoolEntry = {
      id: createSchoolId(),
      school_name: validation.normalized.school_name,
      url: validation.normalized.url,
      support_phone: validation.normalized.support_phone,
      active: validation.normalized.active,
    };

    writeSchools([...schools, createdSchool]);

    const updatedInboxItem = {
      ...item,
      nama_sekolah: createdSchool.school_name,
      url_server: createdSchool.url,
      telepon_support: createdSchool.support_phone,
      status: 'added' as const,
    };
    const nextInbox = [...inbox];
    nextInbox[index] = updatedInboxItem;
    writeInbox(nextInbox);

    res.status(201).json({
      school: createdSchool,
      inboxItem: updatedInboxItem,
    });
  });

  app.delete('/api/inbox/:id', (req, res) => {
    const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const inbox = readInbox();
    const filtered = inbox.filter((item) => item.id !== targetId);
    if (filtered.length === inbox.length) {
      res.status(404).json({ error: 'Permintaan di inbox tidak ditemukan.' });
      return;
    }
    writeInbox(filtered);
    res.json({ deleted: targetId });
  });

  // Directory management routes for the console UI
  app.get('/api/schools', (_req, res) => {
    res.json(readSchools());
  });

  app.post('/api/schools', (req, res) => {
    const validation = validateSchoolEntry(req.body ?? {});
    if (!validation.valid || !validation.normalized) {
      res.status(400).json({ error: validation.error ?? 'Data sekolah tidak valid.' });
      return;
    }

    const schools = readSchools();
    const exists = schools.some(
      (item) => item.url.toLowerCase() === validation.normalized!.url.toLowerCase()
    );
    if (exists) {
      res.status(409).json({
        error: `URL server ${validation.normalized.url} sudah terdaftar.`,
      });
      return;
    }

    const created: SchoolEntry = {
      id: createSchoolId(),
      school_name: validation.normalized.school_name,
      url: validation.normalized.url,
      support_phone: validation.normalized.support_phone,
      active: validation.normalized.active,
    };

    writeSchools([...schools, created]);
    res.status(201).json(created);
  });

  app.put('/api/schools/:id', (req, res) => {
    const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!targetId) {
      res.status(400).json({ error: 'ID sekolah target tidak valid.' });
      return;
    }

    const schools = readSchools();
    const index = schools.findIndex((item) => item.id === targetId);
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
      (item, idx) =>
        idx !== index && item.url.toLowerCase() === validation.normalized!.url.toLowerCase()
    );
    if (duplicateIndex !== -1) {
      res.status(409).json({
        error: `URL server ${validation.normalized.url} sudah digunakan oleh sekolah lain.`,
      });
      return;
    }

    const updated: SchoolEntry = {
      id: targetId,
      school_name: validation.normalized.school_name,
      url: validation.normalized.url,
      support_phone: validation.normalized.support_phone,
      active: validation.normalized.active,
    };

    const nextSchools = [...schools];
    nextSchools[index] = updated;
    writeSchools(nextSchools);
    res.json(updated);
  });

  app.patch('/api/schools/:id/toggle', (req, res) => {
    const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const schools = readSchools();
    const index = schools.findIndex((item) => item.id === targetId);
    if (index === -1) {
      res.status(404).json({ error: 'Sekolah tidak ditemukan.' });
      return;
    }

    const nextSchools = [...schools];
    nextSchools[index] = {
      ...nextSchools[index],
      active: !nextSchools[index].active,
    };
    writeSchools(nextSchools);
    res.json(nextSchools[index]);
  });

  app.delete('/api/schools/:id', (req, res) => {
    const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const schools = readSchools();
    const filtered = schools.filter((item) => item.id !== targetId);
    if (filtered.length === schools.length) {
      res.status(404).json({ error: 'Sekolah tidak ditemukan.' });
      return;
    }

    writeSchools(filtered);
    res.json({ deleted: targetId });
  });

  app.get('/api/export-files', (_req, res) => {
    const safeRead = (relativePath: string): string => {
      const resolved = path.resolve(ROOT_DIR, relativePath);
      if (!resolved.startsWith(ROOT_DIR + path.sep) || !fs.existsSync(resolved)) {
        return '';
      }
      return fs.readFileSync(resolved, 'utf8');
    };

    res.json({
      schoolsJson: JSON.stringify(readSchools(), null, 2) + '\n',
      inboxJson: JSON.stringify(readInbox(), null, 2) + '\n',
      railwayJson: safeRead('railway.json'),
      serverTs: safeRead('server.ts'),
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
    console.log(`myexam-urlandkey Railway backend listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
