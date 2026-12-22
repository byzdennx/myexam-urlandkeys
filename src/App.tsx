import { useCallback, useEffect, useState } from 'react';
import { Database, Inbox, Menu, Plus, Server, Terminal, X } from 'lucide-react';
import { ApiTesterView } from './components/ApiTesterView';
import { DirectoryView } from './components/DirectoryView';
import { InboxView } from './components/InboxView';
import { RailwayDeployView } from './components/RailwayDeployView';
import { DeleteSchoolModal, SchoolModal, type SchoolFormData } from './components/SchoolModal';
import type { InboxEntry, NavSection, SchoolEntry } from './types';

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof Database }[] = [
  { id: 'directory', label: 'Direktori Sekolah', icon: Database },
  { id: 'inbox', label: 'Inbox Permintaan', icon: Inbox },
  { id: 'tester', label: 'Uji Endpoint API', icon: Terminal },
  { id: 'deploy', label: 'Deploy Railway', icon: Server },
];

export default function App() {
  const [section, setSection] = useState<NavSection>('directory');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [schools, setSchools] = useState<SchoolEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [inbox, setInbox] = useState<InboxEntry[]>([]);
  const [inboxLoading, setInboxLoading] = useState(true);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const [syncVersion, setSyncVersion] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingEntry, setEditingEntry] = useState<SchoolEntry | null>(null);
  const [pendingInboxId, setPendingInboxId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<SchoolEntry | null>(null);
  const [testerInitialQuery, setTesterInitialQuery] = useState('');

  const loadSchools = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch('/api/schools');
      if (!res.ok) {
        throw new Error('Gagal memuat daftar sekolah dari server.');
      }
      const data: SchoolEntry[] = await res.json();
      setSchools(data);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadInbox = useCallback(async () => {
    setInboxLoading(true);
    setInboxError(null);
    try {
      const res = await fetch('/api/inbox');
      if (!res.ok) {
        throw new Error('Gagal memuat data inbox dari server.');
      }
      const data: InboxEntry[] = await res.json();
      setInbox(data);
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat inbox.');
    } finally {
      setInboxLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSchools();
    void loadInbox();
  }, [loadSchools, loadInbox]);

  const pendingInboxCount = inbox.filter((item) => item.status === 'pending').length;

  const handleOpenCreate = () => {
    setModalMode('create');
    setEditingEntry(null);
    setPendingInboxId(null);
    setModalError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (entry: SchoolEntry) => {
    setModalMode('edit');
    setEditingEntry(entry);
    setPendingInboxId(null);
    setModalError(null);
    setModalOpen(true);
  };

  const handleEditAndApproveInbox = (item: InboxEntry) => {
    setModalMode('create');
    setEditingEntry({
      id: '',
      school_name: item.nama_sekolah,
      url: item.url_server,
      support_phone: item.telepon_support,
      active: true,
    });
    setPendingInboxId(item.id);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSaveSchool = async (entry: SchoolFormData, targetId?: string) => {
    setSubmitting(true);
    setModalError(null);
    try {
      if (pendingInboxId) {
        const res = await fetch(`/api/inbox/${encodeURIComponent(pendingInboxId)}/approve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nama_sekolah: entry.school_name,
            url_server: entry.url,
            telepon_support: entry.support_phone,
            active: entry.active,
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          setModalError(payload?.error || 'Gagal menambahkan sekolah dari inbox.');
          return;
        }
        setModalOpen(false);
        setPendingInboxId(null);
        await Promise.all([loadSchools(), loadInbox()]);
        setSyncVersion((v) => v + 1);
        return;
      }

      const isEdit = modalMode === 'edit' && targetId;
      const endpoint = isEdit
        ? `/api/schools/${encodeURIComponent(targetId)}`
        : '/api/schools';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          school_name: entry.school_name,
          url: entry.url,
          support_phone: entry.support_phone,
          active: entry.active,
        }),
      });
      const payload = await res.json();

      if (!res.ok) {
        setModalError(payload?.error || 'Gagal menyimpan data sekolah.');
        return;
      }

      setModalOpen(false);
      await loadSchools();
      setSyncVersion((v) => v + 1);
    } catch {
      setModalError('Koneksi ke server terputus.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveInboxDirect = async (item: InboxEntry) => {
    setApprovingId(item.id);
    setInboxError(null);
    try {
      const res = await fetch(`/api/inbox/${encodeURIComponent(item.id)}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: true }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setInboxError(payload?.error || 'Gagal menambahkan sekolah dari inbox.');
        return;
      }
      await Promise.all([loadSchools(), loadInbox()]);
      setSyncVersion((v) => v + 1);
    } catch {
      setInboxError('Koneksi ke server terputus.');
    } finally {
      setApprovingId(null);
    }
  };

  const handleDeleteInbox = async (item: InboxEntry) => {
    setInboxError(null);
    try {
      const res = await fetch(`/api/inbox/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const payload = await res.json();
        setInboxError(payload?.error || 'Gagal menghapus permintaan dari inbox.');
        return;
      }
      setInbox((prev) => prev.filter((entry) => entry.id !== item.id));
      setSyncVersion((v) => v + 1);
    } catch {
      setInboxError('Koneksi ke server terputus.');
    }
  };

  const handleToggleActive = async (entry: SchoolEntry) => {
    setFetchError(null);
    try {
      const res = await fetch(
        `/api/schools/${encodeURIComponent(entry.id)}/toggle`,
        { method: 'PATCH' }
      );
      const payload = await res.json();
      if (res.ok) {
        const updated = payload as SchoolEntry;
        setSchools((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        setSyncVersion((v) => v + 1);
      } else {
        setFetchError(payload?.error || 'Gagal mengubah status sekolah.');
      }
    } catch {
      setFetchError('Gagal mengubah status sekolah.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    setFetchError(null);
    try {
      const res = await fetch(
        `/api/schools/${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' }
      );
      const payload = await res.json();
      if (res.ok) {
        setSchools((prev) => prev.filter((item) => item.id !== deleteTarget.id));
        setDeleteTarget(null);
        setSyncVersion((v) => v + 1);
      } else {
        setDeleteTarget(null);
        setFetchError(payload?.error || 'Gagal menghapus entri sekolah.');
      }
    } catch {
      setFetchError('Koneksi ke server terputus.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestSchool = (schoolName: string) => {
    setTesterInitialQuery(schoolName);
    setSection('tester');
  };

  const activeNavMeta = NAV_ITEMS.find((item) => item.id === section)!;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-14 items-center border-b border-slate-200 px-5">
          <span className="font-mono text-sm font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            myexam-urlandkey
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </span>
                {item.id === 'inbox' && pendingInboxCount > 0 && (
                  <span className="font-mono text-xs font-semibold text-amber-700 tabular-nums">
                    {pendingInboxCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500">
          Direktori Nama Sekolah &amp; URL Server untuk MyExam Student
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-mono text-sm font-semibold text-slate-900 whitespace-nowrap">
                myexam-urlandkey
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Tutup menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-sm font-medium whitespace-nowrap ${
                      active
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'inbox' && pendingInboxCount > 0 && (
                      <span className="font-mono text-xs font-semibold text-amber-700 tabular-nums">
                        {pendingInboxCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary CTA on right */}
        <header className="flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden font-mono text-slate-500 sm:inline whitespace-nowrap">
                myexam-urlandkey
              </span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <h1 className="truncate font-semibold text-slate-900">{activeNavMeta.label}</h1>
            </nav>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Sekolah
          </button>
        </header>

        {/* Viewport Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {section === 'directory' && (
            <DirectoryView
              schools={schools}
              loading={loading}
              error={fetchError}
              onRetry={() => void loadSchools()}
              onCreate={handleOpenCreate}
              onEdit={handleOpenEdit}
              onDelete={(entry) => setDeleteTarget(entry)}
              onToggleActive={(entry) => void handleToggleActive(entry)}
              onTestSchool={handleTestSchool}
            />
          )}

          {section === 'inbox' && (
            <InboxView
              inbox={inbox}
              loading={inboxLoading}
              error={inboxError}
              approvingId={approvingId}
              onRetry={() => void loadInbox()}
              onApproveDirect={handleApproveInboxDirect}
              onEditAndApprove={handleEditAndApproveInbox}
              onDelete={handleDeleteInbox}
              onSubmittedRequest={async () => {
                await loadInbox();
                setSyncVersion((v) => v + 1);
              }}
            />
          )}

          {section === 'tester' && (
            <ApiTesterView schools={schools} initialQuery={testerInitialQuery} />
          )}

          {section === 'deploy' && <RailwayDeployView refreshTrigger={syncVersion} />}
        </main>
      </div>

      <SchoolModal
        isOpen={modalOpen}
        mode={modalMode}
        initialEntry={editingEntry}
        submitting={submitting}
        serverError={modalError}
        onClose={() => {
          setModalOpen(false);
          setPendingInboxId(null);
        }}
        onSubmit={handleSaveSchool}
      />

      <DeleteSchoolModal
        entry={deleteTarget}
        submitting={submitting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
