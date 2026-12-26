import { Dialect } from '../types';

export interface DialectMeta {
  code: Dialect;
  name: string;
  native: string;
  region: string;
  script: string;
  dir: 'rtl' | 'ltr';
  flag: string;
  greeting: string;
}

export interface TranslationSchema {
  // App & Header
  appName: string;
  tagline: string;
  downloadZip: string;
  exchangeRate: string;
  rateSubtext: string;
  rateClickEdit: string;

  // Tabs
  sheetsTab: string;
  aiAgentTab: string;
  securityTab: string;
  seoTab: string;
  githubTab: string;
  settingsTab: string;

  // Views & Controls
  viewGrid: string;
  viewKanban: string;
  viewAnalytics: string;
  viewGantt: string;
  realtimeFormulaNotice: string;

  // Actions
  addRow: string;
  addColumn: string;
  backupButton: string;
  actions: string;
  save: string;
  cancel: string;
  close: string;
  delete: string;
  filter: string;
  search: string;
  copied: string;
  copy: string;

  // Row Details & Version History
  rowDetails: string;
  rowDetailsTitle: string;
  tabFields: string;
  tabVersionHistory: string;
  versionHistory: string;
  restoreThisValue: string;
  restorePreviousValue: string;
  oldValue: string;
  newValue: string;
  currentLiveValue: string;
  emptyHistoryTitle: string;
  emptyHistoryDesc: string;
  searchHistoryPlaceholder: string;
  allColumns: string;
  newestFirst: string;
  oldestFirst: string;
  auditTrailStatus: string;
  currentUser: string;
  versionsCount: string;
  restoreSuccessMessage: string;
  revertNotice: string;

  // QR Code & Sharing
  qrShareTitle: string;
  qrShareSubtitle: string;
  qrScanInstruction: string;
  publicViewLink: string;
  openPublicPage: string;
  copyShareLink: string;
  printRecord: string;

  // Language Switcher
  language: string;
  switchLanguage: string;
  chooseLanguage: string;
  activeLanguage: string;
  directionLabel: string;
  rtlBadge: string;
  ltrBadge: string;

  // Settings
  settingsTitle: string;
  workspaceSettings: string;
  generalSettings: string;
  dangerZone: string;
  resetDatabase: string;
}
