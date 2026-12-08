import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface SchoolEntry {
  access_key: string;
  url: string;
  school_name: string;
  active: boolean;
}

export interface InboxEntry {
  id: string;
  nama_sekolah: string;
  url_server: string;
  access_code: string;
  created_at: string;
  status: 'pending' | 'added';
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  normalized?: SchoolEntry;
}

export interface InboxValidationResult {
  valid: boolean;
  error?: string;
  normalized?: {
    nama_sekolah: string;
    url_server: string;
    access_code: string;
  };
}

export interface ViewsQueryResult {
  status: number;
  body: SchoolEntry[] | { error: string };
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
    active: true,
  },
];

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

  return process.cwd();
}

export function resolveDataDir(): string {
  const configured = process.env.DATA_DIR?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.resolve(resolveProjectRoot(), 'data');
}

function getSafeDataFile(filename: 'schools.json' | 'inbox.json' | 'schools.json.tmp' | 'inbox.json.tmp'): {
  dataDir: string;
  filePath: string;
} {
  const dataDir = resolveDataDir();
  const filePath = path.resolve(dataDir, filename);
  if (!filePath.startsWith(dataDir + path.sep)) {
    throw new Error('Invalid data file path configuration');
  }
  return { dataDir, filePath };
}

function ensureVolumeSeeded(): void {
  const configured = process.env.DATA_DIR?.trim();
  if (!configured) return;

  const targetDir = resolveDataDir();
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const bundledDir = path.resolve(resolveProjectRoot(), 'data');
  for (const name of ['schools.json', 'inbox.json'] as const) {
    const targetFile = path.resolve(targetDir, name);
    const bundledFile = path.resolve(bundledDir, name);
    if (!fs.existsSync(targetFile) && fs.existsSync(bundledFile)) {
      fs.copyFileSync(bundledFile, targetFile);
    }
  }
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

export function validateInboxRequest(input: {
  nama_sekolah?: unknown;
  url_server?: unknown;
  access_code?: unknown;
}): InboxValidationResult {
  const nama_sekolah = typeof input.nama_sekolah === 'string' ? input.nama_sekolah.trim() : '';
  const rawUrl = typeof input.url_server === 'string' ? input.url_server.trim() : '';
  const access_code = normalizeAccessKey(input.access_code);

  if (!nama_sekolah || nama_sekolah.length < 2 || nama_sekolah.length > 120) {
    return {
      valid: false,
      error: 'Parameter nama_sekolah wajib diisi (2–120 karakter).',
    };
  }

  if (!rawUrl || !isValidHttpUrl(rawUrl)) {
    return {
      valid: false,
      error: 'Parameter url_server wajib berupa URL valid dengan protokol http:// atau https://.',
    };
  }

  if (!access_code || !/^[A-Z0-9_-]{3,40}$/.test(access_code)) {
    return {
      valid: false,
      error:
        'Parameter access_code wajib diisi 3–40 karakter (huruf kapital, angka, tanda hubung, atau garis bawah).',
    };
  }

  return {
    valid: true,
    normalized: {
      nama_sekolah,
      url_server: rawUrl.replace(/\/+$/, ''),
      access_code,
    },
  };
}

function sanitizeSchoolEntries(parsed: unknown): SchoolEntry[] {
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
    ensureVolumeSeeded();
    const { filePath } = getSafeDataFile('schools.json');
    if (!fs.existsSync(filePath)) {
      return DEFAULT_SCHOOLS;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    return sanitizeSchoolEntries(JSON.parse(raw));
  } catch {
    return DEFAULT_SCHOOLS;
  }
}

export function writeSchools(entries: SchoolEntry[]): void {
  const { dataDir, filePath } = getSafeDataFile('schools.json');
  const { filePath: tmpFile } = getSafeDataFile('schools.json.tmp');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  fs.writeFileSync(tmpFile, JSON.stringify(entries, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpFile, filePath);
}

export function readInbox(): InboxEntry[] {
  try {
    ensureVolumeSeeded();
    const { filePath } = getSafeDataFile('inbox.json');
    if (!fs.existsSync(filePath)) {
      return [];
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((item): item is InboxEntry => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        id: typeof item.id === 'string' && item.id ? item.id : crypto.randomUUID(),
        nama_sekolah: typeof item.nama_sekolah === 'string' ? item.nama_sekolah.trim() : '',
        url_server: typeof item.url_server === 'string' ? item.url_server.trim().replace(/\/+$/, '') : '',
        access_code: normalizeAccessKey(item.access_code),
        created_at:
          typeof item.created_at === 'string' && item.created_at
            ? item.created_at
            : new Date().toISOString(),
        status: item.status === 'added' ? ('added' as const) : ('pending' as const),
      }))
      .filter((item) => item.nama_sekolah && item.url_server && item.access_code);
  } catch {
    return [];
  }
}

export function writeInbox(entries: InboxEntry[]): void {
  const { dataDir, filePath } = getSafeDataFile('inbox.json');
  const { filePath: tmpFile } = getSafeDataFile('inbox.json.tmp');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  fs.writeFileSync(tmpFile, JSON.stringify(entries, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpFile, filePath);
}

export function createInboxEntry(input: {
  nama_sekolah: string;
  url_server: string;
  access_code: string;
}): InboxEntry {
  const entry: InboxEntry = {
    id: `req-${crypto.randomUUID().slice(0, 8)}`,
    nama_sekolah: input.nama_sekolah,
    url_server: input.url_server,
    access_code: input.access_code,
    created_at: new Date().toISOString(),
    status: 'pending',
  };
  const current = readInbox();
  writeInbox([entry, ...current]);
  return entry;
}

export function queryViews(rawKeys: unknown): ViewsQueryResult {
  const schools = readSchools();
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
