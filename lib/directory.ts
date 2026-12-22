import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface SchoolEntry {
  id: string;
  school_name: string;
  url: string;
  support_phone: string;
  active: boolean;
}

export interface InboxEntry {
  id: string;
  nama_sekolah: string;
  url_server: string;
  telepon_support: string;
  created_at: string;
  status: 'pending' | 'added';
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  normalized?: Omit<SchoolEntry, 'id'> & { id?: string };
}

export interface InboxValidationResult {
  valid: boolean;
  error?: string;
  normalized?: {
    nama_sekolah: string;
    url_server: string;
    telepon_support: string;
  };
}

export interface ViewsQueryResult {
  status: number;
  body: SchoolEntry[] | { error: string };
}

const DEFAULT_SCHOOLS: SchoolEntry[] = [
  {
    id: 'sch-sman1nusantara',
    school_name: 'SMA Negeri 1 Nusantara',
    url: 'https://exam.sman1nusantara.sch.id',
    support_phone: '021-5550101',
    active: true,
  },
  {
    id: 'sch-smkn2merdeka',
    school_name: 'SMK Negeri 2 Merdeka',
    url: 'https://ujian.smkn2merdeka.sch.id',
    support_phone: '022-7204112',
    active: true,
  },
  {
    id: 'sch-man2cempaka',
    school_name: 'MAN 2 Cempaka Putih',
    url: 'https://cbt.man2cempaka.sch.id',
    support_phone: '021-4240988',
    active: true,
  },
  {
    id: 'sch-konsolex123',
    school_name: 'SMK BISA SMK HEBAT',
    url: 'https://konsolex123-production.up.railway.app',
    support_phone: '0812-3456-7890',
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

function getSafeDataFile(
  filename: 'schools.json' | 'inbox.json' | 'schools.json.tmp' | 'inbox.json.tmp'
): {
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

export function isValidHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

export function normalizePhone(rawPhone: unknown): string {
  if (typeof rawPhone !== 'string') return '';
  return rawPhone.trim().replace(/\s+/g, ' ');
}

export function isValidSupportPhone(phone: string): boolean {
  return /^[+\d][\d\s()-]{5,24}$/.test(phone);
}

function makeSchoolId(rawId: unknown, url: string): string {
  if (typeof rawId === 'string' && rawId.trim()) {
    return rawId.trim();
  }
  const digest = crypto.createHash('sha1').update(url.toLowerCase()).digest('hex').slice(0, 10);
  return `sch-${digest}`;
}

export function validateSchoolEntry(input: Partial<SchoolEntry>): ValidationResult {
  const school_name = typeof input.school_name === 'string' ? input.school_name.trim() : '';
  const rawUrl = typeof input.url === 'string' ? input.url.trim() : '';
  const support_phone = normalizePhone(input.support_phone);
  const active = input.active !== false;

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

  if (support_phone && !isValidSupportPhone(support_phone)) {
    return {
      valid: false,
      error: 'Format nomor telepon support tidak valid (6–25 karakter angka, +, -, spasi).',
    };
  }

  const cleanUrl = normalizeUrl(rawUrl);

  return {
    valid: true,
    normalized: {
      id: typeof input.id === 'string' && input.id.trim() ? input.id.trim() : undefined,
      school_name,
      url: cleanUrl,
      support_phone,
      active,
    },
  };
}

export function validateInboxRequest(input: {
  nama_sekolah?: unknown;
  url_server?: unknown;
  telepon_support?: unknown;
}): InboxValidationResult {
  const nama_sekolah = typeof input.nama_sekolah === 'string' ? input.nama_sekolah.trim() : '';
  const rawUrl = typeof input.url_server === 'string' ? input.url_server.trim() : '';
  const telepon_support = normalizePhone(input.telepon_support);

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

  if (!telepon_support || !isValidSupportPhone(telepon_support)) {
    return {
      valid: false,
      error:
        'Parameter telepon_support wajib diisi nomor telepon yang valid (6–25 karakter angka, +, -, spasi).',
    };
  }

  return {
    valid: true,
    normalized: {
      nama_sekolah,
      url_server: normalizeUrl(rawUrl),
      telepon_support,
    },
  };
}

function sanitizeSchoolEntries(parsed: unknown): SchoolEntry[] {
  if (!Array.isArray(parsed)) {
    return DEFAULT_SCHOOLS;
  }
  return parsed
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const cleanUrl = typeof item.url === 'string' ? normalizeUrl(item.url) : '';
      const schoolName = typeof item.school_name === 'string' ? item.school_name.trim() : '';
      const supportPhone = normalizePhone(item.support_phone);
      return {
        id: makeSchoolId(item.id, cleanUrl || schoolName),
        school_name: schoolName,
        url: cleanUrl,
        support_phone: supportPhone,
        active: item.active !== false,
      };
    })
    .filter((item) => item.url && item.school_name);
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

export function createSchoolId(): string {
  return `sch-${crypto.randomUUID().slice(0, 8)}`;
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
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `req-${crypto.randomUUID().slice(0, 8)}`,
        nama_sekolah: typeof item.nama_sekolah === 'string' ? item.nama_sekolah.trim() : '',
        url_server: typeof item.url_server === 'string' ? normalizeUrl(item.url_server) : '',
        telepon_support: normalizePhone(item.telepon_support ?? item.no_telp ?? item.support_phone),
        created_at:
          typeof item.created_at === 'string' && item.created_at
            ? item.created_at
            : new Date().toISOString(),
        status: item.status === 'added' ? ('added' as const) : ('pending' as const),
      }))
      .filter((item) => item.nama_sekolah && item.url_server);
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
  telepon_support: string;
}): InboxEntry {
  const entry: InboxEntry = {
    id: `req-${crypto.randomUUID().slice(0, 8)}`,
    nama_sekolah: input.nama_sekolah,
    url_server: input.url_server,
    telepon_support: input.telepon_support,
    created_at: new Date().toISOString(),
    status: 'pending',
  };
  const current = readInbox();
  writeInbox([entry, ...current]);
  return entry;
}

export function queryViews(rawQuery: unknown): ViewsQueryResult {
  const schools = readSchools();
  const activeSchools = schools.filter((entry) => entry.active !== false);

  const queryParam = Array.isArray(rawQuery) ? rawQuery[0] : rawQuery;
  const normalizedQuery = typeof queryParam === 'string' ? queryParam.trim().toLowerCase() : '';

  if (!normalizedQuery) {
    return {
      status: 200,
      body: activeSchools,
    };
  }

  const matched = activeSchools.filter(
    (entry) =>
      entry.school_name.toLowerCase().includes(normalizedQuery) ||
      entry.url.toLowerCase().includes(normalizedQuery)
  );

  if (matched.length === 0) {
    return {
      status: 404,
      body: { error: 'Sekolah tidak ditemukan.' },
    };
  }

  return {
    status: 200,
    body: matched,
  };
}
