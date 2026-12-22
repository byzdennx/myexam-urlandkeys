import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { SchoolEntry } from '../types';

export interface SchoolFormData {
  id?: string;
  school_name: string;
  url: string;
  support_phone: string;
  active: boolean;
}

interface SchoolModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialEntry: SchoolEntry | null;
  submitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (entry: SchoolFormData, targetId?: string) => Promise<void>;
}

export function SchoolModal({
  isOpen,
  mode,
  initialEntry,
  submitting,
  serverError,
  onClose,
  onSubmit,
}: SchoolModalProps) {
  const [schoolName, setSchoolName] = useState('');
  const [url, setUrl] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [active, setActive] = useState(true);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialEntry) {
      setSchoolName(initialEntry.school_name);
      setUrl(initialEntry.url);
      setSupportPhone(initialEntry.support_phone || '');
      setActive(initialEntry.active);
    } else {
      setSchoolName('');
      setUrl('https://');
      setSupportPhone('');
      setActive(true);
    }
    setLocalError(null);
  }, [isOpen, mode, initialEntry]);

  if (!isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const trimmedName = schoolName.trim();
    const trimmedUrl = url.trim().replace(/\/+$/, '');
    const trimmedPhone = supportPhone.trim().replace(/\s+/g, ' ');

    if (trimmedName.length < 2) {
      setLocalError('Nama sekolah wajib diisi minimal 2 karakter.');
      return;
    }

    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setLocalError('URL server harus diawali dengan https:// atau http://.');
        return;
      }
    } catch {
      setLocalError('Format URL server tidak valid. Contoh: https://exam.sekolah.sch.id');
      return;
    }

    if (trimmedPhone && !/^[+\d][\d\s()-]{5,24}$/.test(trimmedPhone)) {
      setLocalError('Format nomor telepon support tidak valid (6–25 karakter angka, +, -, spasi).');
      return;
    }

    await onSubmit(
      {
        id: initialEntry?.id || undefined,
        school_name: trimmedName,
        url: trimmedUrl,
        support_phone: trimmedPhone,
        active,
      },
      initialEntry?.id || undefined
    );
  };

  const displayError = localError || serverError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="school-modal-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="school-modal-title" className="text-base font-semibold text-slate-900">
            {mode === 'create' ? 'Tambah Sekolah Baru' : 'Edit Entri Sekolah'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
            aria-label="Tutup dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4 px-6 py-5">
          {displayError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {displayError}
            </div>
          )}

          <div>
            <label htmlFor="school-name-input" className="block text-sm font-medium text-slate-700">
              Nama Sekolah
            </label>
            <input
              id="school-name-input"
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="SMA Negeri 1 Nusantara"
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              required
            />
          </div>

          <div>
            <label htmlFor="server-url-input" className="block text-sm font-medium text-slate-700">
              URL Server Sekolah
            </label>
            <input
              id="server-url-input"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://exam.sman1nusantara.sch.id"
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              required
            />
          </div>

          <div>
            <label htmlFor="support-phone-input" className="block text-sm font-medium text-slate-700">
              Nomor Telepon Support Sekolah
            </label>
            <input
              id="support-phone-input"
              type="tel"
              value={supportPhone}
              onChange={(e) => setSupportPhone(e.target.value)}
              placeholder="0812-3456-7890"
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <p className="mt-1 text-xs text-slate-500">
              Kontak operator atau admin server sekolah yang dapat dihubungi.
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <label htmlFor="active-toggle" className="flex cursor-pointer items-center gap-2.5">
              <input
                id="active-toggle"
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span className="text-sm font-medium text-slate-700">
                Aktifkan di endpoint MyExam Student
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              {submitting ? 'Menyimpan...' : mode === 'create' ? 'Simpan Sekolah' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteModalProps {
  entry: SchoolEntry | null;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteSchoolModal({ entry, submitting, onCancel, onConfirm }: DeleteModalProps) {
  if (!entry) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6">
        <h2 id="delete-modal-title" className="text-base font-semibold text-slate-900">
          Hapus Entri Sekolah
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Anda akan menghapus <span className="font-semibold text-slate-900">{entry.school_name}</span>{' '}
          dengan URL server{' '}
          <code className="font-mono text-xs text-slate-900">{entry.url}</code>. Aplikasi
          MyExam Student tidak akan lagi menampilkan server sekolah ini.
        </p>
        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60 whitespace-nowrap"
          >
            {submitting ? 'Menghapus...' : 'Hapus Permanen'}
          </button>
        </div>
      </div>
    </div>
  );
}
