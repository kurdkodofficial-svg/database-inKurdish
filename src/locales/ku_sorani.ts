import { TranslationSchema } from './types';

export const ku_sorani: TranslationSchema = {
  // App & Header
  appName: 'ماجیک (Magic)',
  tagline: 'سیستەمی بنکەی داتا بێ کۆدنوسین و بەڕێوەبردنی کار بۆ کوردستان',
  downloadZip: 'داگرتنی فایلی ZIP بۆ GitHub',
  exchangeRate: 'نرخی دۆلار بە دینار',
  rateSubtext: 'نرخی گۆڕینەوەی دۆلار بە دینار',
  rateClickEdit: 'کلیک بکە بۆ دەستکاریکردنی نرخی دۆلار بە دینار',

  // Tabs
  sheetsTab: 'خشتەکان و بنکەی داتا',
  aiAgentTab: 'بریکاری ژیریی دەستکرد (AI)',
  securityTab: 'ئاسایش و بلۆکی IP',
  seoTab: 'باشترکردنی گووگڵ (SEO)',
  githubTab: 'ڕەوانەکردن بۆ GitHub',
  settingsTab: 'ڕێکخستنەکان (Settings)',

  // Views & Controls
  viewGrid: 'خشتە (Excel)',
  viewKanban: 'کانبان (Kanban)',
  viewAnalytics: 'شیکاری و ڕاپۆرت',
  viewGantt: 'گانت چارت (Gantt)',
  realtimeFormulaNotice: '⚡ فۆرمولا و Link & Load بە کاتی ڕاستەقینە کاردەکات',

  // Actions
  addRow: '+ زیادکردنی تۆمار',
  addColumn: '+ زیادکردنی ستوون',
  backupButton: 'پاشەکەوتکردن (Backup SQL)',
  actions: 'کردارەکان',
  save: 'پاشەکەوتکردن',
  cancel: 'پاشگەزبوونەوە',
  close: 'داخستن',
  delete: 'سڕینەوە',
  filter: 'فلتەر',
  search: 'گەڕان...',
  copied: 'کۆپیکرا!',
  copy: 'کۆپیکردن',

  // Row Details & Version History
  rowDetails: 'وردەکاریی تۆمار',
  rowDetailsTitle: 'وردەکارییەکانی تۆمار و مێژووی وەشانەکان',
  tabFields: 'وردەکاریی خانەکان (Details)',
  tabVersionHistory: 'مێژووی وەشانەکان (Version History)',
  versionHistory: 'مێژووی وەشانەکان',
  restoreThisValue: 'گەڕاندنەوە بۆ ئەم نرخە',
  restorePreviousValue: 'گەڕاندنەوەی نرخی پێشوو',
  oldValue: 'نرخی پێشوو',
  newValue: 'نرخی نوێ',
  currentLiveValue: 'نرخی ئێستای خشتە:',
  emptyHistoryTitle: 'هیچ مێژوویەکی دەستکاری بۆ ئەم تۆمارە تۆمار نەکراوە',
  emptyHistoryDesc: 'هەر گۆڕانکارییەک لە خشتەکە یان لە تەبەی وردەکارییەکان ئەنجام بدەیت، دەستبەجێ لێرە وەک وەشانی نوێ لە لۆگی سیستەمدا تۆمار دەکرێت و دەتوانیت لە هەر ساتێکدا بیگەڕێنیتەوە.',
  searchHistoryPlaceholder: 'گەڕان لە مێژووی ئەم تۆمارەدا (خانە، بەکارهێنەر، بەها)...',
  allColumns: 'هەموو ستوونەکان',
  newestFirst: 'نوێترین',
  oldestFirst: 'کۆنترین',
  auditTrailStatus: 'پارێزراو بەپێی سیستەمی لۆگی وردبینی',
  currentUser: 'بەکارهێنەری ئێستا:',
  versionsCount: 'وەشان',
  restoreSuccessMessage: 'وەشانی پێشوو بە سەرکەوتوویی گەڕێندرایەوە!',
  revertNotice: 'ئایا دڵنیایت لە گەڕاندنەوەی ئەم بەهایە؟',

  // QR Code & Sharing
  qrShareTitle: 'ڕەمزی QR و هاوبەشکردنی گشتی',
  qrShareSubtitle: 'سکانکردنی ئەم کۆدە ڕاستەوخۆ دەتباتە سەر پەڕەی فەرمیی ئەم تۆمارە',
  qrScanInstruction: 'کامێرای مۆبایلەکەت ئاراستەی ئەم کۆدە بکە بۆ بینینی پەڕەی گشتی',
  publicViewLink: 'بەستەری بینینی گشتی',
  openPublicPage: 'کردنەوەی پەڕەی گشتی',
  copyShareLink: 'کۆپیکردنی لینکی هاوبەشکردن',
  printRecord: 'چاپکردنی بەڵگەنامە',

  // Language Switcher
  language: 'زمان و زاراوە',
  switchLanguage: 'گۆڕینی زمان',
  chooseLanguage: 'زمان و شێوەزاری دڵخوازت هەڵبژێرە',
  activeLanguage: 'زمانی چالاک',
  directionLabel: 'ئاراستەی نوسین:',
  rtlBadge: 'ڕاست بۆ چەپ (RTL)',
  ltrBadge: 'چەپ بۆ ڕاست (LTR)',

  // Settings
  settingsTitle: 'ڕێکخستنەکانی سیستەم و بنکەی داتا',
  workspaceSettings: 'ڕێکخستنی شوێنی کار',
  generalSettings: 'ڕێکخستنە گشتییەکان',
  dangerZone: 'ناوچەی هەستیار و سڕینەوە',
  resetDatabase: 'گەڕاندنەوە بۆ دۆخی سەرەتایی بنکەی داتا',
};
