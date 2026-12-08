import {
  ReadOnlyDeploymentError,
  normalizeAccessKey,
  readSchoolsAsync,
  validateSchoolEntry,
  writeSchoolsAsync,
} from '../../lib/directory.js';
import { parseJsonBody, type VercelRequest, type VercelResponse } from '../_types.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  const rawParam = req.query?.accessKey;
  const targetKey = normalizeAccessKey(Array.isArray(rawParam) ? rawParam[0] : rawParam);
  if (!targetKey) {
    res.status(400).json({ error: 'Kode akses target tidak valid.' });
    return;
  }

  const schools = await readSchoolsAsync();

  if (req.method === 'PUT') {
    const index = schools.findIndex((item) => item.access_key === targetKey);
    if (index === -1) {
      res.status(404).json({ error: 'Sekolah tidak ditemukan.' });
      return;
    }

    const body = parseJsonBody(req.body);
    const validation = validateSchoolEntry(body);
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
      res.status(200).json(validation.normalized);
    } catch (err) {
      if (err instanceof ReadOnlyDeploymentError) {
        res.status(403).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Gagal memperbarui data sekolah.' });
    }
    return;
  }

  if (req.method === 'DELETE') {
    const filtered = schools.filter((item) => item.access_key !== targetKey);
    if (filtered.length === schools.length) {
      res.status(404).json({ error: 'Sekolah tidak ditemukan.' });
      return;
    }

    try {
      await writeSchoolsAsync(filtered);
      res.status(200).json({ deleted: targetKey });
    } catch (err) {
      if (err instanceof ReadOnlyDeploymentError) {
        res.status(403).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Gagal menghapus entri sekolah.' });
    }
    return;
  }

  res.status(405).json({ error: 'Metode tidak diizinkan.' });
}
