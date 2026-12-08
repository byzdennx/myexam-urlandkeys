import { useEffect, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { ExportFiles } from '../types';

interface RailwayDeployViewProps {
  refreshTrigger: number;
}

type FileTab = 'railwayJson' | 'schoolsJson' | 'inboxJson' | 'serverTs';

const FILE_META: { id: FileTab; path: string; label: string }[] = [
  { id: 'railwayJson', path: 'railway.json', label: 'railway.json' },
  { id: 'schoolsJson', path: 'data/schools.json', label: 'data/schools.json' },
  { id: 'inboxJson', path: 'data/inbox.json', label: 'data/inbox.json' },
  { id: 'serverTs', path: 'server.ts', label: 'server.ts' },
];

export function RailwayDeployView({ refreshTrigger }: RailwayDeployViewProps) {
  const [files, setFiles] = useState<ExportFiles | null>(null);
  const [activeTab, setActiveTab] = useState<FileTab>('railwayJson');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/export-files')
      .then((res) => res.json())
      .then((data: ExportFiles) => {
        if (!cancelled) setFiles(data);
      })
      .catch(() => {
        if (!cancelled) setFiles(null);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshTrigger]);

  const currentContent = files ? files[activeTab] : 'Memuat berkas proyek...';
  const currentMeta = FILE_META.find((item) => item.id === activeTab)!;

  const handleCopy = async () => {
    if (!files) return;
    try {
      await navigator.clipboard.writeText(currentContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadSchools = () => {
    if (!files?.schoolsJson) return;
    const blob = new Blob([files.schoolsJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'schools.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Backend Node.js &amp; Express Siap Deploy ke Railway
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
              Backend <code className="font-mono text-xs text-slate-900">server.ts</code> berjalan penuh di
              Railway menggunakan <code className="font-mono text-xs text-slate-900">railway.json</code>, lengkap dengan
              healthcheck <code className="font-mono text-xs text-slate-900">/api/health</code>, endpoint{' '}
              <code className="font-mono text-xs text-slate-900">/api/views</code>,{' '}
              <code className="font-mono text-xs text-slate-900">/api/req</code>, dan{' '}
              <code className="font-mono text-xs text-slate-900">/api/inbox</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadSchools}
            disabled={!files}
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh schools.json
          </button>
        </div>

        <ol className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 text-sm text-slate-600 md:grid-cols-3">
          <li>
            <p className="font-medium text-slate-900">01. Deploy ke Railway</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Hubungkan repositori ke Railway atau jalankan <code className="font-mono text-slate-800">railway up</code>.
              Railway otomatis menjalankan <code className="font-mono text-slate-800">npm run build</code> dan{' '}
              <code className="font-mono text-slate-800">npm run start</code>.
            </p>
          </li>
          <li>
            <p className="font-medium text-slate-900">02. Pasang Railway Volume (Opsional)</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Mount Volume di <code className="font-mono text-slate-800">/data</code> dan set env{' '}
              <code className="font-mono text-slate-800">DATA_DIR=/data</code> agar data sekolah &amp; inbox
              tetap tersimpan permanen saat redeploy.
            </p>
          </li>
          <li>
            <p className="font-medium text-slate-900">03. Endpoint Klien &amp; Request</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Arahkan MyExam Student ke <code className="font-mono text-slate-800">/api/views?keys=</code> dan kirim
              pengajuan sekolah baru ke <code className="font-mono text-slate-800">POST /api/req</code>.
            </p>
          </li>
        </ol>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Berkas proyek Railway">
            {FILE_META.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!files}
            className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Salin {currentMeta.path}
              </>
            )}
          </button>
        </div>

        <pre className="max-h-[460px] overflow-auto bg-slate-900 p-5 font-mono text-xs leading-relaxed text-slate-100">
          {currentContent}
        </pre>
      </section>
    </div>
  );
}
