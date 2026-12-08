export interface SchoolEntry {
  access_key: string;
  url: string;
  school_name: string;
  active: boolean;
}

export interface ExportFiles {
  schoolsJson: string;
  apiViewsTs: string;
  vercelJson: string;
  directoryLibTs: string;
}

export type NavSection = 'directory' | 'tester' | 'deploy';

export type StatusFilter = 'all' | 'active' | 'inactive';
