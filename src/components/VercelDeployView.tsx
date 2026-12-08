import { useEffect, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { ExportFiles } from '../types';

interface VercelDeployViewProps {
  refreshTrigger: number;
}

type FileTab = 'schoolsJson' | 'apiViewsTs' | 'vercelJson' | 'directoryLibTs';

const FILE_META: { id: FileTab; path: string; label: string }[] = [
  { id: 'schoolsJson', path: 'data/schools.json', label: 'data/schools.json' },
  { id: 'apiViewsTs', path: 'api/views.ts', label: 'api/views.ts' },
  { id: 'vercelJson', path: 'vercel.json', label: 'vercel.json' },
  { id: 'directoryLibTs', path: 'lib/directory.ts', label: 'lib/directory.ts' },
];

export function VercelDeployView({ refreshTrigger }: VercelDeployViewProps) {
  const [files, setFiles] = useState<ExportFiles | null>(null);
  const [activeTab, setActiveTab] = useState<FileTab>('schoolsJson');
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
              Struktur Siap Deploy Vercel Serverless
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
              Proyek ini dikonfigurasi dengan <code className="font-mono text-xs text-slate-900">framework: vite</code>,{' '}
              <code className="font-mono text-xs text-slate-900">.vercelignore</code> (mengecualikan{' '}
              <code className="font-mono text-xs text-slate-900">server.ts</code> lokal), serta fungsi serverless terpisah di{' '}
              <code className="font-mono text-xs text-slate-900">api/views.ts</code> dan{' '}
              <code className="font-mono text-xs text-slate-900">api/schools.ts</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadSchools}
            disabled={!files}
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh data/schools.json
          </button>
        </div>

        <ol className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 text-sm text-slate-600 md:grid-cols-3">
          <li>
            <p className="font-medium text-slate-900">01. Siapkan Data Sekolah</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Kelola daftar sekolah pada <code className="font-mono text-slate-800">data/schools.json</code>, atau
              tambahkan <code className="font-mono text-slate-800">KV_REST_API_URL</code> &amp;{' '}
              <code className="font-mono text-slate-800">KV_REST_API_TOKEN</code> di Vercel untuk edit langsung tanpa redeploy.
            </p>
          </li>
          <li>
            <p className="font-medium text-slate-900">02. Deploy Serverless ke Vercel</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Jalankan <code className="font-mono text-slate-800">npx vercel --prod</code> atau hubungkan GitHub.
              Vercel otomatis membuat fungsi serverless untuk setiap file di folder{' '}
              <code className="font-mono text-slate-800">api/</code>.
            </p>
          </li>
          <li>
            <p className="font-medium text-slate-900">03. Hubungkan MyExam Student</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Arahkan aplikasi Android ke <code className="font-mono text-slate-800">https://domain.vercel.app/api/views?keys=</code>.
            </p>
          </li>
        </ol>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Berkas proyek Vercel">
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
