import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface SchoolEntry {
  access_key: string;
  url: string;
  school_name: string;
  active: boolean;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  normalized?: SchoolEntry;
}

export interface ViewsQueryResult {
  status: number;
  body: SchoolEntry[] | { error: string };
}

export class ReadOnlyDeploymentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReadOnlyDeploymentError';
  }
}

const DEFAULT_SCHOOLS: SchoolEntry[] = [
  {
    access_key: 'MYX-8K4P2M9Q',
    url: 'https://exam.sman1nusantara.sch.id',
    school_name: 'SMA Negeri 1 Nusantara',
    active: true,
  },
  {
    access_key: 'MYX-9B2C7D4E',
    url: 'https://ujian.smkn2merdeka.sch.id',
    school_name: 'SMK Negeri 2 Merdeka',
    active: true,
  },
  {
    access_key: 'MYX-4F7A1C8R',
    url: 'https://cbt.man2cempaka.sch.id',
    school_name: 'MAN 2 Cempaka Putih',
    active: true,
  },
  {
    access_key: 'MYX-6T3W9L5P',
    url: 'https://asesmen.smpn5harapan.sch.id',
    school_name: 'SMP Negeri 5 Harapan Bangsa',
    active: false,
  },
];

const KV_STORAGE_KEY = 'myexam:schools';

function getKvConfig(): { url: string; token: string } | null {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const token = (
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    ''
  ).trim();

  if (!url || !token) {
    return null;
  }
  return { url, token };
}

export function resolveProjectRoot(): string {
  const cwdData = path.resolve(process.cwd(), 'data', 'schools.json');
  if (fs.existsSync(cwdData)) {
    return process.cwd();
  }

  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const upOne = path.resolve(moduleDir, '..');
  if (fs.existsSync(path.resolve(upOne, 'data', 'schools.json'))) {
    return upOne;
  }

  const upTwo = path.resolve(moduleDir, '..', '..');
  if (fs.existsSync(path.resolve(upTwo, 'data', 'schools.json'))) {
    return upTwo;
  }

  return process.cwd();
}

function getDataPaths(): { dataDir: string; dataFile: string } {
  const root = resolveProjectRoot();
  const dataDir = path.resolve(root, 'data');
  const dataFile = path.resolve(dataDir, 'schools.json');

  if (!dataFile.startsWith(dataDir + path.sep)) {
    throw new Error('Invalid data file path configuration');
  }
  return { dataDir, dataFile };
}

export function normalizeAccessKey(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  return raw.trim().toUpperCase();
}

export function isValidHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateSchoolEntry(input: Partial<SchoolEntry>): ValidationResult {
  const access_key = normalizeAccessKey(input.access_key);
  const school_name = typeof input.school_name === 'string' ? input.school_name.trim() : '';
  const rawUrl = typeof input.url === 'string' ? input.url.trim() : '';
  const active = input.active !== false;

  if (!access_key || !/^[A-Z0-9_-]{3,40}$/.test(access_key)) {
    return {
      valid: false,
      error: 'Kode akses harus 3–40 karakter (huruf kapital, angka, tanda hubung, atau garis bawah).',
    };
  }

  if (!school_name || school_name.length < 2 || school_name.length > 120) {
    return {
      valid: false,
      error: 'Nama sekolah wajib diisi (2–120 karakter).',
    };
  }

  if (!rawUrl || !isValidHttpUrl(rawUrl)) {
    return {
      valid: false,
      error: 'URL server harus valid dan menggunakan protokol http:// atau https://.',
    };
  }

  const cleanUrl = rawUrl.replace(/\/+$/, '');

  return {
    valid: true,
    normalized: {
      access_key,
      url: cleanUrl,
      school_name,
      active,
    },
  };
}

function sanitizeEntries(parsed: unknown): SchoolEntry[] {
  if (!Array.isArray(parsed)) {
    return DEFAULT_SCHOOLS;
  }
  return parsed
    .filter((item): item is SchoolEntry => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      access_key: normalizeAccessKey(item.access_key),
      url: typeof item.url === 'string' ? item.url.trim().replace(/\/+$/, '') : '',
      school_name: typeof item.school_name === 'string' ? item.school_name.trim() : '',
      active: item.active !== false,
    }))
    .filter((item) => item.access_key && item.url && item.school_name);
}

export function readSchools(): SchoolEntry[] {
  try {
    const { dataFile } = getDataPaths();
    if (!fs.existsSync(dataFile)) {
      return DEFAULT_SCHOOLS;
    }
    const raw = fs.readFileSync(dataFile, 'utf8');
    return sanitizeEntries(JSON.parse(raw));
  } catch {
    return DEFAULT_SCHOOLS;
  }
}

export function writeSchools(entries: SchoolEntry[]): void {
  const { dataDir, dataFile } = getDataPaths();
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const tmpFile = path.resolve(dataDir, 'schools.json.tmp');
    fs.writeFileSync(tmpFile, JSON.stringify(entries, null, 2) + '\n', 'utf8');
    fs.renameSync(tmpFile, dataFile);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EROFS' || code === 'EACCES' || code === 'EPERM' || process.env.VERCEL) {
      throw new ReadOnlyDeploymentError(
        'Filesystem Vercel bersifat read-only. Untuk menyimpan perubahan langsung di Vercel, tambahkan env KV_REST_API_URL & KV_REST_API_TOKEN atau perbarui data/schools.json lalu redeploy.'
      );
    }
    throw err;
  }
}

export async function readSchoolsAsync(): Promise<SchoolEntry[]> {
  const kv = getKvConfig();
  if (!kv) {
    return readSchools();
  }

  try {
    const res = await fetch(`${kv.url}/get/${encodeURIComponent(KV_STORAGE_KEY)}`, {
      headers: { Authorization: `Bearer ${kv.token}` },
    });
    if (!res.ok) {
      return readSchools();
    }
    const data = (await res.json()) as { result?: string | null };
    if (!data?.result) {
      return readSchools();
    }
    const parsed = typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
    return sanitizeEntries(parsed);
  } catch {
    return readSchools();
  }
}

export async function writeSchoolsAsync(entries: SchoolEntry[]): Promise<void> {
  const kv = getKvConfig();
  if (kv) {
    const res = await fetch(`${kv.url}/set/${encodeURIComponent(KV_STORAGE_KEY)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(entries)),
    });
    if (!res.ok) {
      throw new Error('Gagal menyimpan data ke Vercel KV / Upstash Redis.');
    }
    return;
  }

  if (process.env.VERCEL) {
    throw new ReadOnlyDeploymentError(
      'Filesystem Vercel bersifat read-only. Untuk edit langsung di Vercel, hubungkan Upstash/Vercel KV (KV_REST_API_URL & KV_REST_API_TOKEN) atau perbarui data/schools.json lalu redeploy.'
    );
  }

  writeSchools(entries);
}

export function resolveViewsFromList(schools: SchoolEntry[], rawKeys: unknown): ViewsQueryResult {
  const activeSchools = schools.filter((entry) => entry.active !== false);

  const keyParam = Array.isArray(rawKeys) ? rawKeys[0] : rawKeys;
  const normalizedKey = normalizeAccessKey(keyParam);

  if (!normalizedKey) {
    return {
      status: 200,
      body: activeSchools,
    };
  }

  const matched = activeSchools.find((entry) => entry.access_key === normalizedKey);
  if (!matched) {
    return {
      status: 404,
      body: { error: 'Kode akses tidak ditemukan.' },
    };
  }

  return {
    status: 200,
    body: [matched],
  };
}

export function queryViews(rawKeys: unknown): ViewsQueryResult {
  return resolveViewsFromList(readSchools(), rawKeys);
}

export async function queryViewsAsync(rawKeys: unknown): Promise<ViewsQueryResult> {
  const schools = await readSchoolsAsync();
  return resolveViewsFromList(schools, rawKeys);
}
