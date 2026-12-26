import { TranslationSchema } from './types';

export const en: TranslationSchema = {
  // App & Header
  appName: 'Magic Platform',
  tagline: 'No-Code Spreadsheet Database & ERP Platform with Kurdish AI',
  downloadZip: 'Download GitHub ZIP',
  exchangeRate: 'Exchange Rate (USD ↔ IQD)',
  rateSubtext: 'US Dollar to Iraqi Dinar rate',
  rateClickEdit: 'Click to edit exchange rate',

  // Tabs
  sheetsTab: 'Database Sheets',
  aiAgentTab: 'AI Agent Copilot',
  securityTab: 'Security & IP Blocker',
  seoTab: 'Google SEO & Public Portal',
  githubTab: 'Export to GitHub',
  settingsTab: 'Settings & Backup',

  // Views & Controls
  viewGrid: 'Grid (Excel)',
  viewKanban: 'Kanban Board',
  viewAnalytics: 'Analytics & Pivot',
  viewGantt: 'Gantt Timeline',
  realtimeFormulaNotice: '⚡ Dynamic Formulas & Link & Load recalculate in real-time',

  // Actions
  addRow: '+ Add Record',
  addColumn: '+ Add Column',
  backupButton: 'Backup Database (SQL)',
  actions: 'Actions',
  save: 'Save Changes',
  cancel: 'Cancel',
  close: 'Close',
  delete: 'Delete',
  filter: 'Filter',
  search: 'Search...',
  copied: 'Copied!',
  copy: 'Copy',

  // Row Details & Version History
  rowDetails: 'Row Details',
  rowDetailsTitle: 'Row Details & Version History',
  tabFields: 'Record Details (Fields)',
  tabVersionHistory: 'Version History & Restore',
  versionHistory: 'Version History',
  restoreThisValue: 'Restore This Value',
  restorePreviousValue: 'Restore Previous Value',
  oldValue: 'Old Value',
  newValue: 'New Value',
  currentLiveValue: 'Current live value in sheet:',
  emptyHistoryTitle: 'No version history recorded for this row yet',
  emptyHistoryDesc: 'Any edits made to cells in the table or from this detail view will be logged immediately with timestamp, author, and previous values, allowing 1-click restore.',
  searchHistoryPlaceholder: 'Search in row history (field, author, value)...',
  allColumns: 'All Columns',
  newestFirst: 'Newest First',
  oldestFirst: 'Oldest First',
  auditTrailStatus: 'Protected with strict audit logging',
  currentUser: 'Current User:',
  versionsCount: 'versions',
  restoreSuccessMessage: 'Successfully restored previous version value!',
  revertNotice: 'Are you sure you want to restore this value?',

  // QR Code & Sharing
  qrShareTitle: 'QR Code & Public Record Sharing',
  qrShareSubtitle: 'Scan this QR code to access the verified public page for this record',
  qrScanInstruction: 'Point your mobile phone camera to view the public record',
  publicViewLink: 'Public Direct Link',
  openPublicPage: 'Open Public View',
  copyShareLink: 'Copy Share Link',
  printRecord: 'Print Record / Invoice',

  // Language Switcher
  language: 'Language & Dialect',
  switchLanguage: 'Switch Language',
  chooseLanguage: 'Choose your preferred language and dialect',
  activeLanguage: 'Active Language',
  directionLabel: 'Text Direction:',
  rtlBadge: 'Right to Left (RTL)',
  ltrBadge: 'Left to Right (LTR)',

  // Settings
  settingsTitle: 'System & Database Settings',
  workspaceSettings: 'Workspace Settings',
  generalSettings: 'General Settings',
  dangerZone: 'Danger Zone & Reset',
  resetDatabase: 'Reset Database to Factory Defaults',
};
