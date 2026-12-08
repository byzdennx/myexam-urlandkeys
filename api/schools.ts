import {
  ReadOnlyDeploymentError,
  readSchoolsAsync,
  validateSchoolEntry,
  writeSchoolsAsync,
} from '../lib/directory.js';
import { parseJsonBody, type VercelRequest, type VercelResponse } from './_types.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'GET') {
    const schools = await readSchoolsAsync();
    res.status(200).json(schools);
    return;
  }

  if (req.method === 'POST') {
    const body = parseJsonBody(req.body);
    const validation = validateSchoolEntry(body);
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
      res.status(500).json({ error: 'Gagal menyimpan sekolah baru.' });
    }
    return;
  }

  res.status(405).json({ error: 'Metode tidak diizinkan.' });
}
