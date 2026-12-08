import fs from 'node:fs';
import path from 'node:path';
import { readSchoolsAsync, resolveProjectRoot } from '../lib/directory.js';
import type { VercelRequest, VercelResponse } from './_types.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan GET.' });
    return;
  }

  const root = resolveProjectRoot();
  const safeRead = (relativePath: string): string => {
    const resolved = path.resolve(root, relativePath);
    if (!resolved.startsWith(root + path.sep) || !fs.existsSync(resolved)) {
      return '';
    }
    return fs.readFileSync(resolved, 'utf8');
  };

  const schools = await readSchoolsAsync();
  const schoolsJson = JSON.stringify(schools, null, 2) + '\n';

  res.status(200).json({
    schoolsJson,
    apiViewsTs: safeRead('api/views.ts'),
    vercelJson: safeRead('vercel.json'),
    directoryLibTs: safeRead('lib/directory.ts'),
  });
}
