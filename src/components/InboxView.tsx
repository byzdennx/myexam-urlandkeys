import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import type { InboxEntry, InboxFilter } from '../types';

interface InboxViewProps {
  inbox: InboxEntry[];
  loading: boolean;
  error: string | null;
  approvingId: string | null;
  onRetry: () => void;
  onApproveDirect: (item: InboxEntry) => Promise<void>;
  onEditAndApprove: (item: InboxEntry) => void;
  onDelete: (item: InboxEntry) => Promise<void>;
  onSubmittedRequest: () => Promise<void>;
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function InboxView({
  inbox,
  loading,
  error,
  approvingId,
  onRetry,
  onApproveDirect,
  onEditAndApprove,
  onDelete,
  onSubmittedRequest,
}: InboxViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);

  const [showSimulator, setShowSimulator] = useState(false);
  const [reqSchoolName, setReqSchoolName] = useState('');
  const [reqServerUrl, setReqServerUrl] = useState('https://');
  const [reqSupportPhone, setReqSupportPhone] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);
  const [reqFeedback, setReqFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const pendingCount = useMemo(
    () => inbox.filter((item) => item.status === 'pending').length,
    [inbox]
  );
  const addedCount = inbox.length - pendingCount;

  const filteredInbox = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inbox.filter((item) => {
      if (filter !== 'all' && item.status !== filter) return false;
      if (!q) return true;
      return (
        item.nama_sekolah.toLowerCase().includes(q) ||
        item.url_server.toLowerCase().includes(q) ||
        item.telepon_support.toLowerCase().includes(q)
      );
    });
  }, [inbox, searchQuery, filter]);

  const handleCopyReqEndpoint = async () => {
    try {
      const endpoint = `${window.location.origin}/api/req?nama_sekolah=&url_server=&telepon_support=`;
      await navigator.clipboard.writeText(endpoint);
      setCopiedEndpoint(true);
      window.setTimeout(() => setCopiedEndpoint(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSimulateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReq(true);
    setReqFeedback(null);

    try {
      const params = new URLSearchParams({
        nama_sekolah: reqSchoolName.trim(),
        url_server: reqServerUrl.trim(),
        telepon_support: reqSupportPhone.trim(),
      });
      const res = await fetch(`/api/req?${params.toString()}`, {
        method: 'POST',
      });
      const payload = await res.json();
      if (!res.ok) {
        setReqFeedback({
          type: 'err',
          text: payload?.error || 'Gagal mengirim permintaan ke /api/req.',
        });
        return;
      }

      setReqSchoolName('');
      setReqServerUrl('https://');
      setReqSupportPhone('');
      setReqFeedback({
        type: 'ok',
        text: 'Permintaan berhasil masuk ke inbox.',
      });
      await onSubmittedRequest();
    } catch {
      setReqFeedback({ type: 'err', text: 'Koneksi ke server terputus.' });
    } finally {
      setSubmittingReq(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <section
        aria-label="Ringkasan inbox permintaan"
        className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white md:grid-cols-3 md:divide-x md:divide-y-0"
      >
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Total Permintaan Inbox</p>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {inbox.length}
            </span>
            <span className="text-xs text-slate-500">
              {pendingCount} menunggu · {addedCount} ditambahkan
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Menunggu Setup Sekolah</p>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold text-amber-700 tabular-nums">
              {pendingCount}
            </span>
            <span className="text-xs text-slate-500">Siap ditambahkan 1 klik ke direktori</span>
          </div>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500">Endpoint Terima Permintaan (POST)</p>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <code className="truncate font-mono text-xs font-medium text-slate-900">
              POST /api/req?nama_sekolah=
            </code>
            <button
              type="button"
              onClick={handleCopyReqEndpoint}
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
              aria-label="Cari inbox permintaan"
              className="w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filter status inbox"
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-1"
          >
            {(
              [
                { id: 'all', label: `Semua (${inbox.length})` },
                { id: 'pending', label: `Menunggu (${pendingCount})` },
                { id: 'added', label: `Ditambahkan (${addedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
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
          onClick={() => {
            setShowSimulator((prev) => !prev);
            setReqFeedback(null);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Send className="h-3.5 w-3.5" />
          {showSimulator ? 'Tutup Form Simulasi' : 'Kirim Permintaan Baru'}
        </button>
      </div>

      {/* Simulator POST /api/req */}
      {showSimulator && (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Kirim Request ke POST /api/req
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Mengirim parameter{' '}
            <code className="font-mono text-slate-700">
              ?nama_sekolah=&amp;url_server=&amp;telepon_support=
            </code>{' '}
            langsung ke backend Railway.
          </p>

          {reqFeedback && (
            <div
              role="status"
              className={`mt-3 rounded-md border px-3 py-2 text-xs ${
                reqFeedback.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {reqFeedback.text}
            </div>
          )}

          <form
            onSubmit={handleSimulateSubmit}
            className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4"
          >
            <input
              type="text"
              value={reqSchoolName}
              onChange={(e) => setReqSchoolName(e.target.value)}
              placeholder="Nama Sekolah"
              aria-label="Nama Sekolah"
              required
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <input
              type="url"
              value={reqServerUrl}
              onChange={(e) => setReqServerUrl(e.target.value)}
              placeholder="https://exam.sekolah.sch.id"
              aria-label="URL Server"
              required
              className="rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <input
              type="tel"
              value={reqSupportPhone}
              onChange={(e) => setReqSupportPhone(e.target.value)}
              placeholder="0812-3456-7890"
              aria-label="Telepon Support Sekolah"
              required
              className="rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submittingReq}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              {submittingReq ? 'Mengirim...' : 'Kirim ke Inbox'}
            </button>
          </form>
        </section>
      )}

      {/* Inbox Table */}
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
            {[1, 2, 3].map((row) => (
              <div key={row} className="flex h-12 items-center gap-4 px-5">
                <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
                <div className="h-4 flex-1 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : filteredInbox.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-900">
              {inbox.length === 0
                ? 'Inbox permintaan masih kosong'
                : 'Tidak ada permintaan yang cocok dengan filter'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Permintaan masuk melalui <code className="font-mono">POST /api/req</code> akan
              tampil di sini agar Anda dapat menambahkannya ke direktori sekolah dengan satu klik.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Nama Sekolah</th>
                  <th className="px-5 py-3">URL Server</th>
                  <th className="px-5 py-3">Telepon Support</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi Setup</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredInbox.map((item) => {
                  const safeLink = isSafeHttpUrl(item.url_server);
                  const isBusy = approvingId === item.id;
                  return (
                    <tr
                      key={item.id}
                      className="h-12 transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-2.5 font-medium text-slate-900">
                        {item.nama_sekolah}
                      </td>

                      <td className="px-5 py-2.5">
                        {safeLink ? (
                          <a
                            href={item.url_server}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-xs items-center gap-1.5 font-mono text-xs text-blue-600 hover:underline"
                          >
                            <span className="truncate">{item.url_server}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="font-mono text-xs text-slate-600">
                            {item.url_server}
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-2.5 whitespace-nowrap">
                        {item.telepon_support ? (
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-700 tabular-nums">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {item.telepon_support}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-5 py-2.5 whitespace-nowrap">
                        {item.status === 'added' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Ditambahkan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                            <Clock className="h-3.5 w-3.5" />
                            Menunggu
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {item.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void onApproveDirect(item)}
                                className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                {isBusy ? 'Menambahkan...' : 'Tambah ke Sekolah'}
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditAndApprove(item)}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                                title="Edit detail sebelum menambahkan ke direktori"
                              >
                                <Pencil className="h-3 w-3" />
                                Edit
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => void onDelete(item)}
                            className="rounded p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                            aria-label={`Hapus permintaan ${item.nama_sekolah}`}
                            title="Hapus dari inbox"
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
