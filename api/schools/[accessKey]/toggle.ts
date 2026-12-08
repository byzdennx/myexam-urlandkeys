import {
  ReadOnlyDeploymentError,
  normalizeAccessKey,
  readSchoolsAsync,
  writeSchoolsAsync,
} from '../../../lib/directory.js';
import type { VercelRequest, VercelResponse } from '../../_types.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'PATCH') {
    res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan PATCH.' });
    return;
  }

  const rawParam = req.query?.accessKey;
  const targetKey = normalizeAccessKey(Array.isArray(rawParam) ? rawParam[0] : rawParam);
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

  const nextSchools = [...schools];
  nextSchools[index] = {
    ...nextSchools[index],
    active: !nextSchools[index].active,
  };

  try {
    await writeSchoolsAsync(nextSchools);
    res.status(200).json(nextSchools[index]);
  } catch (err) {
    if (err instanceof ReadOnlyDeploymentError) {
      res.status(403).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Gagal mengubah status sekolah.' });
  }
}
