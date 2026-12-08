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

export interface ExportFiles {
  schoolsJson: string;
  inboxJson: string;
  railwayJson: string;
  serverTs: string;
}

export type NavSection = 'directory' | 'inbox' | 'tester' | 'deploy';

export type StatusFilter = 'all' | 'active' | 'inactive';

export type InboxFilter = 'all' | 'pending' | 'added';
