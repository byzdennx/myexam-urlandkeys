import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  PauseCircle,
  Pencil,
  Phone,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { SchoolEntry, StatusFilter } from '../types';

interface DirectoryViewProps {
  schools: SchoolEntry[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onCreate: () => void;
  onEdit: (entry: SchoolEntry) => void;
  onDelete: (entry: SchoolEntry) => void;
  onToggleActive: (entry: SchoolEntry) => void;
  onTestSchool: (schoolName: string) => void;
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function DirectoryView({
  schools,
  loading,
  error,
  onRetry,
  onCreate,
  onEdit,
  onDelete,
  onToggleActive,
  onTestSchool,
}: DirectoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [copiedUrlId, setCopiedUrlId] = useState<string | null>(null);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);

  const activeCount = useMemo(
    () => schools.filter((item) => item.active !== false).length,
    [schools]
  );
  const inactiveCount = schools.length - activeCount;

  const filteredSchools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return schools.filter((item) => {
      if (statusFilter === 'active' && !item.active) return false;
      if (statusFilter === 'inactive' && item.active) return false;
      if (!q) return true;
      return (
        item.school_name.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q) ||
        (item.support_phone || '').toLowerCase().includes(q)
      );
    });
  }, [schools, searchQuery, statusFilter]);

  const handleCopyUrl = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrlId(id);
      window.setTimeout(() => setCopiedUrlId(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopyEndpoint = async () => {
    try {
      const endpointUrl = `${window.location.origin}/api/views`;
      await navigator.clipboard.writeText(endpointUrl);
      setCopiedEndpoint(true);
      window.setTimeout(() => setCopiedEndpoint(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(schools, null, 2) + '\n'], {
      type: 'application/json',
    });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'schools.json';
    link.click();
    URL.revokeObjectURL(objectUrl);
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <section
        aria-label="Ringkasan direktori"
        className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white md:grid-cols-3 md:divide-x md:divide-y-0"
      >
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Total Sekolah Terdaftar</p>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {schools.length}
            </span>
            <span className="text-xs text-slate-500">
              {activeCount} aktif · {inactiveCount} nonaktif
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Ditampilkan di /api/views</p>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {activeCount}
            </span>
            <span className="text-xs text-slate-500">Sekolah aktif untuk MyExam Student</span>
          </div>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Endpoint GET Klien Android</p>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <code className="truncate font-mono text-xs font-medium text-slate-900">
              /api/views
            </code>
            <button
              type="button"
              onClick={handleCopyEndpoint}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
            >
              {copiedEndpoint ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Salin URL
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama sekolah, URL server, atau telepon..."
              aria-label="Cari direktori sekolah"
              className="w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filter status sekolah"
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-1"
          >
            {(
              [
                { id: 'all', label: `Semua (${schools.length})` },
                { id: 'active', label: `Aktif (${activeCount})` },
                { id: 'inactive', label: `Nonaktif (${inactiveCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadJson}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Unduh schools.json
        </button>
      </div>

      {/* Table Surface */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {error && (
          <div className="flex items-center justify-between border-b border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={onRetry}
              className="font-medium underline hover:text-red-900 whitespace-nowrap"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="flex h-12 items-center gap-4 px-5">
                <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
                <div className="h-4 flex-1 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : filteredSchools.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-900">
              {schools.length === 0
                ? 'Belum ada sekolah terdaftar'
                : 'Tidak ada sekolah yang cocok dengan filter'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {schools.length === 0
                ? 'Tambahkan nama sekolah, URL server, dan kontak support sekolah pertama Anda.'
                : 'Ubah kata kunci pencarian atau pilih filter status Semua.'}
            </p>
            {schools.length === 0 && (
              <button
                type="button"
                onClick={onCreate}
                className="mt-4 inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Sekolah Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Nama Sekolah</th>
                  <th className="px-5 py-3">URL Server Sekolah</th>
                  <th className="px-5 py-3">Telepon Support</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredSchools.map((entry) => {
                  const safeLink = isSafeHttpUrl(entry.url);
                  return (
                    <tr
                      key={entry.id}
                      className="h-11 transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-2.5 font-medium text-slate-900">
                        {entry.school_name}
                      </td>

                      <td className="px-5 py-2.5">
                        <div className="inline-flex items-center gap-2">
                          {safeLink ? (
                            <a
                              href={entry.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-xs items-center gap-1.5 font-mono text-xs text-blue-600 hover:underline"
                            >
                              <span className="truncate">{entry.url}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <span className="font-mono text-xs text-slate-600">{entry.url}</span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyUrl(entry.id, entry.url)}
                            className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                            aria-label={`Salin URL ${entry.school_name}`}
                            title="Salin URL server"
                          >
                            {copiedUrlId === entry.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="px-5 py-2.5 whitespace-nowrap">
                        {entry.support_phone ? (
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-700 tabular-nums">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {entry.support_phone}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-5 py-2.5 whitespace-nowrap">
                        {entry.active ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Aktif
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                            <PauseCircle className="h-3.5 w-3.5" />
                            Nonaktif
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onTestSchool(entry.school_name)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            title="Uji di /api/views"
                          >
                            <Play className="h-3 w-3" />
                            Uji
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleActive(entry)}
                            className="rounded px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          >
                            {entry.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(entry)}
                            className="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            aria-label={`Edit ${entry.school_name}`}
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(entry)}
                            className="rounded p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                            aria-label={`Hapus ${entry.school_name}`}
                            title="Hapus"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
