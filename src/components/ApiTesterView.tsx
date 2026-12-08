import React, { useEffect, useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import type { SchoolEntry } from '../types';

interface ApiTesterViewProps {
  schools: SchoolEntry[];
  initialKey: string;
}

interface TestResponse {
  status: number;
  statusText: string;
  contentType: string;
  durationMs: number;
  requestUrl: string;
  bodyText: string;
}

export function ApiTesterView({ schools, initialKey }: ApiTesterViewProps) {
  const [keysParam, setKeysParam] = useState(initialKey);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<TestResponse | null>(null);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const runRequest = async (keyValue: string) => {
    setLoading(true);
    const encoded = encodeURIComponent(keyValue);
    const requestPath = `/api/views?keys=${encoded}`;
    const start = performance.now();
    try {
      const res = await fetch(requestPath, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      const durationMs = Math.round(performance.now() - start);
      const rawText = await res.text();
      let prettyBody = rawText;
      try {
        prettyBody = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // Keep raw text if not JSON
      }
      setResponse({
        status: res.status,
        statusText: res.statusText || (res.status === 200 ? 'OK' : 'Not Found'),
        contentType: res.headers.get('content-type') || 'application/json',
        durationMs,
        requestUrl: `${window.location.origin}${requestPath}`,
        bodyText: prettyBody,
      });
    } catch (err) {
      const durationMs = Math.round(performance.now() - start);
      setResponse({
        status: 0,
        statusText: 'Network Error',
        contentType: '-',
        durationMs,
        requestUrl: `${window.location.origin}${requestPath}`,
        bodyText: err instanceof Error ? err.message : 'Gagal menghubungi server',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setKeysParam(initialKey);
    void runRequest(initialKey);
  }, [initialKey]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runRequest(keysParam);
  };

  const activeSamples = schools.filter((s) => s.active).slice(0, 3);
  const currentCurl = `curl -i "${typeof window !== 'undefined' ? window.location.origin : ''}/api/views?keys=${encodeURIComponent(keysParam)}"`;

  const handleCopyCurl = async () => {
    try {
      await navigator.clipboard.writeText(currentCurl);
      setCopiedCurl(true);
      window.setTimeout(() => setCopiedCurl(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      {/* Request Builder */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Simulasi Request Klien MyExam Student
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Uji langsung kontrak endpoint <code className="font-mono text-xs text-slate-900">GET /api/views</code>{' '}
          dengan parameter <code className="font-mono text-xs text-slate-900">keys</code> kosong maupun spesifik.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="flex flex-1 items-center overflow-hidden rounded-md border border-slate-300 bg-white focus-within:border-blue-600">
            <span className="border-r border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
              GET
            </span>
            <span className="pl-3 font-mono text-xs text-slate-500 whitespace-nowrap">
              /api/views?keys=
            </span>
            <input
              type="text"
              value={keysParam}
              onChange={(e) => setKeysParam(e.target.value)}
              placeholder="(kosongkan untuk semua sekolah aktif)"
              aria-label="Nilai parameter keys"
              className="w-full bg-transparent px-2 py-2 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            {loading ? 'Mengirim...' : 'Kirim Request'}
          </button>
        </form>

        {/* Quick Presets */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Preset cepat:</span>
          <button
            type="button"
            onClick={() => {
              setKeysParam('');
              void runRequest('');
            }}
            className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
          >
            ?keys= (Semua aktif)
          </button>
          {activeSamples.map((sample) => (
            <button
              key={sample.access_key}
              type="button"
              onClick={() => {
                setKeysParam(sample.access_key);
                void runRequest(sample.access_key);
              }}
              className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
            >
              {sample.access_key}
            </button>
          ))}
          {activeSamples[0] && (
            <button
              type="button"
              onClick={() => {
                const lower = activeSamples[0].access_key.toLowerCase();
                setKeysParam(lower);
                void runRequest(lower);
              }}
              className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
            >
              {activeSamples[0].access_key.toLowerCase()} (huruf kecil)
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setKeysParam('MYX-TIDAKADA');
              void runRequest('MYX-TIDAKADA');
            }}
            className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap"
          >
            MYX-TIDAKADA (uji 404)
          </button>
        </div>
      </section>

      {/* Response Inspector */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="font-medium text-slate-500">
              Status:{' '}
              {response ? (
                <strong
                  className={`font-mono font-semibold tabular-nums ${
                    response.status >= 200 && response.status < 300
                      ? 'text-emerald-700'
                      : 'text-red-600'
                  }`}
                >
                  {response.status} {response.statusText}
                </strong>
              ) : (
                '—'
              )}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="font-medium text-slate-500">
              Content-Type:{' '}
              <code className="font-mono text-slate-800">{response?.contentType ?? '—'}</code>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="font-medium text-slate-500">
              Waktu Respons:{' '}
              <strong className="font-mono text-slate-800 tabular-nums">
                {response ? `${response.durationMs} ms` : '—'}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyCurl}
            className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            {copiedCurl ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                cURL Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Salin cURL
              </>
            )}
          </button>
        </div>

        <pre className="max-h-96 overflow-auto bg-slate-900 p-5 font-mono text-xs leading-relaxed text-slate-100">
          {response ? response.bodyText : 'Memuat respons...'}
        </pre>
      </section>
    </div>
  );
}
