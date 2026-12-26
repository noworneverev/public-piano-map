import type { AccessType, IssueTag, Locale, PianoStatus, PianoType, UiStyle } from '../../shared/types';

export interface Translations {
  brand: string;
  searchPlaceholder: string;
  clearSearch: string;
  jumpToPlace: string;
  matchingPianos: string;
  noResultsTitle: string;
  noResultsHint: string;
  searchThisArea: string;
  pianosInView: (n: number) => string;
  pianosWorldwide: (n: number) => string;
  addPiano: string;
  addPianoShort: string;
  locateMe: string;
  exportGeoJson: string;
  toggleTheme: string;
  stylePickerTitle: string;
  styleLightMode: string;
  styleDarkMode: string;
  uiStyleMeta: Record<UiStyle, { name: string; subtitle: string }>;
  openDrawer: string;
  closeDrawer: string;
  languageLabel: string;
  offlineBanner: string;
  installApp: string;

  // Check-in & Passport
  passportLabel: string;
  passportTitle: string;
  checkInAction: string;
  checkedInCount: (n: number) => string;
  checkInDone: string;
  piecePlayedPlaceholder: string;
  checkinNotePlaceholder: string;
  submitCheckin: string;
  recentCheckinsTitle: string;
  statPianos: string;
  statCities: string;
  statCountries: string;
  filterPlayedOnly: string;
  signInGoogle: string;
  signOut: string;
  syncedCloud: string;
  localOnlyHint: string;
  passportEmptyTitle: string;
  passportEmptyHint: string;
  removeCheckin: string;
  bookletTitle: string;
  bookletOpenBtn: string;
  bookletStampCount: (n: number) => string;
  bookletCoverSubtitle: string;
  bookletCoverLabel: string;
  bookletOpenAction: string;
  bookletPrevPage: string;
  bookletNextPage: string;
  bookletHolderLabel: string;
  bookletDefaultHolder: string;
  bookletEditHolder: string;
  bookletFirstPlay: string;
  bookletLatestPlay: string;
  bookletVisitedRegions: string;
  bookletVisasHeader: string;
  bookletStampTapHint: string;
  bookletExportPng: string;
  bookletExported: string;
  exportFailed: string;
  signInFailed: string;
  checkinDeletedToast: string;
  undoAction: string;
  backupExportBtn: string;
  backupImportBtn: string;
  backupExportedToast: string;
  backupImportedToast: (n: number) => string;
  backupImportError: string;
  nearbyOpenNow: string;
  offlineDeltaNotice: string;
  shareCardBtn: string;
  shareCardDownloaded: string;
  nearbyDuplicateWarning: (dist: string, name: string) => string;
  openExistingPiano: string;
  discardChangesConfirm: string;
  photoUploadRetryHint: string;
  fieldRulesNotes: string;
  fieldRulesNotesPlaceholder: string;

  // Filters
  filterOpenNow: string;
  filterGrand: string;
  filterUpright: string;
  filterDigital: string;
  filterIndoor: string;
  filterFree: string;
  filterVerified: string;
  filterGoodCondition: string;
  filterEnsemble: string;
  filterFilming: string;
  filterIncludeRemoved: string;
  moreFilters: string;
  resetFilters: string;
  sortBy: string;
  sortRelevance: string;
  sortDistance: string;
  sortFreshness: string;
  sortCondition: string;
  sortVerified: string;
  withinMapArea: string;

  // Status & Freshness
  statusLabel: Record<PianoStatus, string>;
  typeLabel: Record<PianoType, string>;
  accessLabel: Record<AccessType, string>;
  issueLabel: Record<IssueTag, string>;
  openNow: string;
  closedNow: string;
  closesAt: (t: string) => string;
  opensAt: (t: string) => string;
  localTime: (t: string) => string;
  verifiedDaysAgo: (d: number) => string;
  verifiedToday: string;
  unverifiedDate: string;
  verifiedCount: (n: number) => string;

  // Detail Dossier
  backToList: string;
  exactSpot: string;
  verifiedThanks: string;
  reportStatus: string;
  editLabel: string;
  historyTab: string;
  overviewTab: string;
  navigateGoogle: string;
  navigateApple: string;
  copyLink: string;
  linkCopied: string;
  officialLink: string;
  addPhoto: string;
  uploadingPhoto: string;
  photoUploaded: string;
  instrumentSpecs: string;
  brandModel: string;
  finishLabel: string;
  conditionLabel: string;
  conditionScale: Record<number, string>;
  openingHours: string;
  localRules: string;
  timeLimit: string;
  noStrictLimit: string;
  minutesPerTurn: (m: number) => string;
  environmentLabel: string;
  indoor: string;
  outdoor: string;
  accessEntry: string;
  duetLabel: string;
  ensembleLabel: string;
  singingLabel: string;
  filmingLabel: string;
  weatherLabel: string;
  allowed: string;
  notAllowed: string;
  unknown: string;
  weatherSensitive: string;
  sparseDetailsPrompt: string;

  // Quick Status Report
  reportDialogTitle: string;
  tuningRating: string;
  knownIssues: string;
  reportNoteLabel: string;
  quickNotePlaceholder: string;
  submitReport: string;
  staleListingHint: string;

  // Simplified Editor & Add Piano
  addModeBannerTitle: string;
  confirmPinFillForm: string;
  adjustOnMap: string;
  doneAdjustingPin: string;
  errorNameRequired: string;
  errorGeoUnsupported: string;
  errorGeoDenied: string;
  editModeTitle: string;
  fieldPhotoHint: string;
  fieldName: string;
  fieldNamePlaceholder: string;
  fieldNameEn: string;
  fieldAliases: string;
  fieldAliasesPlaceholder: string;
  fieldCity: string;
  fieldCountry: string;
  fieldAddress: string;
  fieldMicroLocation: string;
  fieldMicroLocationPlaceholder: string;
  fieldPianoType: string;
  fieldBrand: string;
  fieldModel: string;
  fieldStatus: string;
  fieldConditionRating: string;
  fieldNotes: string;
  fieldNotesPlaceholder: string;
  fieldHours: string;
  fieldHoursPlaceholder: string;
  fieldIs24h: string;
  fieldAccessType: string;
  fieldIsIndoor: string;
  fieldTimeLimit: string;
  fieldSourceUrl: string;
  fieldEditNote: string;
  fieldEditNotePlaceholder: string;
  sectionMoreInstrument: string;
  sectionMoreLocation: string;
  saveChanges: string;
  createPiano: string;
  cancel: string;
  saving: string;
  locatingAddress: string;
  dragPinHint: string;

  // Revision History
  revisionHistoryTitle: string;
  revertToVersion: string;
  reverting: string;
  revertedToast: string;
  actionLabel: Record<string, string>;
  noRevisions: string;
}

const zhTW: Translations = {
  brand: 'Public Piano Map',
  searchPlaceholder: '搜尋車站、城市、地標…',
  clearSearch: '清除搜尋',
  jumpToPlace: '前往地點',
  matchingPianos: '符合的鋼琴',
  noResultsTitle: '目前條件下找不到鋼琴',
  noResultsHint: '試著放寬篩選條件、移動地圖，或新增你發現的公共鋼琴。',
  searchThisArea: '在此區域搜尋',
  pianosInView: (n) => `視野內 ${n.toLocaleString()} 座`,
  pianosWorldwide: (n) => `全球 ${n.toLocaleString()} 座`,
  addPiano: '新增鋼琴',
  addPianoShort: '新增',
  locateMe: '定位到我的位置',
  exportGeoJson: '下載 GeoJSON',
  toggleTheme: '切換淺色／深色地圖',
  stylePickerTitle: '介面風格',
  styleLightMode: '淺色',
  styleDarkMode: '深色',
  uiStyleMeta: {
    editorial: { name: '經典圖誌', subtitle: '瑞士地圖編輯風' },
    'cream-journal': { name: '奶油手帳', subtitle: '可愛貼紙風' },
    marshmallow: { name: '棉花糖粉彩', subtitle: '韓系軟萌風' },
    'grid-zine': { name: '方格筆記', subtitle: '手帳小誌風' },
  },
  openDrawer: '展開清單',
  closeDrawer: '收合',
  languageLabel: '語言',
  offlineBanner: '離線模式・可搜尋全部鋼琴',
  installApp: '安裝 App 到桌面',

  passportLabel: '足跡',
  passportTitle: '我的鋼琴足跡',
  checkInAction: '彈過打卡',
  checkedInCount: (n) => `已打卡 (${n})`,
  checkInDone: '已記錄打卡',
  piecePlayedPlaceholder: '今天彈了什麼曲子？（選填）',
  checkinNotePlaceholder: '一句心得或琴況備註（選填）',
  submitCheckin: '確認打卡',
  recentCheckinsTitle: '近期彈奏紀錄',
  statPianos: '鋼琴',
  statCities: '城市',
  statCountries: '國家',
  filterPlayedOnly: '只看我彈過的琴',
  signInGoogle: '使用 Google 登入同步',
  signOut: '登出',
  syncedCloud: '已同步至 Google 帳號',
  localOnlyHint: '目前紀錄暫存於此裝置，登入 Google 即可跨裝置同步。',
  passportEmptyTitle: '還沒有打卡足跡',
  passportEmptyHint: '點開任一座公共鋼琴按下「彈過打卡」，即可開始收集你的世界鋼琴地圖。',
  removeCheckin: '移除紀錄',
  bookletTitle: '世界公共鋼琴護照',
  bookletOpenBtn: '翻開護照小冊子',
  bookletStampCount: (n) => `${n} 枚印章`,
  bookletCoverSubtitle: '世界公共鋼琴護照',
  bookletCoverLabel: '封面',
  bookletOpenAction: '翻開內頁',
  bookletPrevPage: '上一頁',
  bookletNextPage: '下一頁',
  bookletHolderLabel: '持有人 HOLDER',
  bookletDefaultHolder: '旅人鋼琴家',
  bookletEditHolder: '編輯護照姓名',
  bookletFirstPlay: '首次彈奏',
  bookletLatestPlay: '最近打卡',
  bookletVisitedRegions: '造訪地區',
  bookletVisasHeader: '紀念印章 · PIANO STAMPS',
  bookletStampTapHint: '點擊印章前往該琴',
  bookletExportPng: '下載紀念圖',
  bookletExported: '已下載護照紀念圖 (PNG)',
  exportFailed: '圖片匯出失敗，請重試',
  signInFailed: 'Google 登入失敗，請稍後再試',
  checkinDeletedToast: '已移除這筆打卡紀錄',
  undoAction: '復原',
  backupExportBtn: '匯出備份',
  backupImportBtn: '匯入備份',
  backupExportedToast: '已下載護照 JSON 備份檔',
  backupImportedToast: (n) => (n > 0 ? `已匯入 ${n} 筆打卡紀錄` : '備份檔案中的紀錄皆已存在'),
  backupImportError: '無法讀取備份檔，請確認為有效的 JSON',
  nearbyOpenNow: '附近可彈',
  offlineDeltaNotice: '目前為離線快取資料，連線後自動同步最新社群更新',
  shareCardBtn: '資訊圖卡',
  shareCardDownloaded: '已下載鋼琴資訊圖卡 (PNG)',
  nearbyDuplicateWarning: (dist, name) => `距離 ${dist} 已有「${name}」，避免重複建立`,
  openExistingPiano: '直接查看或編輯這座琴',
  discardChangesConfirm: '尚有未儲存的修改，確定要放棄嗎？',
  photoUploadRetryHint: '鋼琴資料已儲存，但照片上傳失敗，稍後可在詳情頁補傳。',
  fieldRulesNotes: '使用規定補充',
  fieldRulesNotesPlaceholder: '例：需向櫃台登記、禁止伴奏、週二公休…',

  filterOpenNow: '開放中',
  filterGrand: '平台琴',
  filterUpright: '直立琴',
  filterDigital: '電鋼琴',
  filterIndoor: '室內',
  filterFree: '免費',
  filterVerified: '近期確認',
  filterGoodCondition: '琴況佳',
  filterEnsemble: '可聯彈／合奏',
  filterFilming: '可錄影',
  filterIncludeRemoved: '包含已撤除',
  moreFilters: '篩選',
  resetFilters: '重設',
  sortBy: '排序',
  sortRelevance: '預設排序',
  sortDistance: '距離最近',
  sortFreshness: '最新確認',
  sortCondition: '琴況最佳',
  sortVerified: '確認最多',
  withinMapArea: '僅限地圖範圍',

  statusLabel: {
    active: '可彈奏',
    limited: '限時段',
    temporarily_closed: '暫停開放',
    removed: '已撤除',
    unverified: '待確認',
  },
  typeLabel: {
    grand: '平台琴',
    upright: '直立琴',
    digital: '電鋼琴',
    other: '其他',
  },
  accessLabel: {
    free: '免費進入',
    ticket_gate: '需進驗票口／管制區',
    purchase_required: '需消費',
    reservation: '需預約',
    admission_fee: '需門票',
  },
  issueLabel: {
    out_of_tune: '略走音',
    sticky_keys: '鍵盤微黏',
    dead_keys: '有鍵不響',
    broken_pedal: '踏板異常',
    volume_muted: '音量受限／弱音',
    weather_wear: '受潮損耗',
  },
  openNow: '開放中',
  closedNow: '休息中',
  closesAt: (t) => `至 ${t}`,
  opensAt: (t) => `${t} 開放`,
  localTime: (t) => `當地 ${t}`,
  verifiedDaysAgo: (d) => `${d} 天前確認`,
  verifiedToday: '今日確認',
  unverifiedDate: '待確認',
  verifiedCount: (n) => `${n} 次確認`,

  backToList: '返回',
  exactSpot: '精確位置',
  verifiedThanks: '已更新確認',
  reportStatus: '回報琴況',
  editLabel: '編輯',
  historyTab: '紀錄',
  overviewTab: '詳情',
  navigateGoogle: 'Google Maps',
  navigateApple: 'Apple Maps',
  copyLink: '分享連結',
  linkCopied: '已複製連結',
  officialLink: '官方頁面',
  addPhoto: '上傳照片',
  uploadingPhoto: '上傳中…',
  photoUploaded: '照片已上傳',
  instrumentSpecs: '樂器與琴況',
  brandModel: '品牌型號',
  finishLabel: '外觀',
  conditionLabel: '琴況',
  conditionScale: {
    5: '極佳',
    4: '良好',
    3: '尚可',
    2: '需調音',
    1: '故障',
  },
  openingHours: '開放時間',
  localRules: '使用規定',
  timeLimit: '限時',
  noStrictLimit: '無嚴格限時',
  minutesPerTurn: (m) => `${m} 分鐘`,
  environmentLabel: '環境',
  indoor: '室內',
  outdoor: '室外／半戶外',
  accessEntry: '入場',
  duetLabel: '聯彈',
  ensembleLabel: '合奏',
  singingLabel: '唱歌',
  filmingLabel: '錄影',
  weatherLabel: '天候',
  allowed: '可',
  notAllowed: '不可',
  unknown: '未明',
  weatherSensitive: '雨天可能關閉',
  sparseDetailsPrompt: '知道這台琴的樓層位置、品牌或開放時間嗎？',

  reportDialogTitle: '更新現場琴況',
  tuningRating: '琴況評分',
  knownIssues: '異常項目',
  reportNoteLabel: '現場備註（選填）',
  quickNotePlaceholder: '例：今天剛調過音、高音 F 鍵略黏…',
  submitReport: '送出',
  staleListingHint: '久未確認',

  addModeBannerTitle: '移動地圖將準星對準鋼琴位置',
  confirmPinFillForm: '確認位置・填寫資料',
  adjustOnMap: '在地圖上微調紅點位置',
  doneAdjustingPin: '完成定位・繼續編輯',
  errorNameRequired: '請輸入鋼琴地點名稱',
  errorGeoUnsupported: '此瀏覽器不支援定位功能',
  errorGeoDenied: '無法取得定位權限',
  editModeTitle: '編輯資訊',
  fieldPhotoHint: '點選或拍照上傳，自動壓縮最佳化',
  fieldName: '地點名稱 *',
  fieldNamePlaceholder: '例：台北車站 1F 大廳',
  fieldNameEn: '英文名稱',
  fieldAliases: '其他別名（以逗號分隔）',
  fieldAliasesPlaceholder: '例：北車, TMS',
  fieldCity: '城市',
  fieldCountry: '國家／地區',
  fieldAddress: '街道地址',
  fieldMicroLocation: '樓層與位置說明',
  fieldMicroLocationPlaceholder: '例：1F 大廳東南角大鐘下、2F 新南改札外',
  fieldPianoType: '琴種',
  fieldBrand: '品牌',
  fieldModel: '型號',
  fieldStatus: '狀態',
  fieldConditionRating: '琴況 (1–5)',
  fieldNotes: '備註與規定',
  fieldNotesPlaceholder: '例：限彈 15 分鐘、音色宏亮、週一公休…',
  fieldHours: '開放時間',
  fieldHoursPlaceholder: '例：09:00–21:00',
  fieldIs24h: '24 小時',
  fieldAccessType: '入場方式',
  fieldIsIndoor: '室內',
  fieldTimeLimit: '限時（分鐘）',
  fieldSourceUrl: '官方網址',
  fieldEditNote: '更新備註（選填）',
  fieldEditNotePlaceholder: '例：現場確認改為 20:00 結束',
  sectionMoreInstrument: '品牌、入場方式與詳細規定',
  sectionMoreLocation: '地址、英文名與搜尋別名',
  saveChanges: '儲存',
  createPiano: '發布鋼琴',
  cancel: '取消',
  saving: '儲存中…',
  locatingAddress: '正在定位城市與地址…',
  dragPinHint: '可直接拖曳地圖上的紅點微調座標',

  revisionHistoryTitle: '編輯紀錄',
  revertToVersion: '還原此版本',
  reverting: '還原中…',
  revertedToast: '已還原至指定版本',
  actionLabel: {
    create: '建立',
    edit: '編輯',
    verify: '確認',
    status_change: '狀態變更',
    revert: '還原',
  },
  noRevisions: '尚無編輯紀錄',
};

const en: Translations = {
  brand: 'Public Piano Map',
  searchPlaceholder: 'Search station, city, or brand…',
  clearSearch: 'Clear',
  jumpToPlace: 'Jump to place',
  matchingPianos: 'Pianos',
  noResultsTitle: 'No pianos found',
  noResultsHint: 'Adjust your filters, pan the map, or add a piano you discovered.',
  searchThisArea: 'Search this area',
  pianosInView: (n) => `${n.toLocaleString()} in view`,
  pianosWorldwide: (n) => `${n.toLocaleString()} total`,
  addPiano: 'Add piano',
  addPianoShort: 'Add',
  locateMe: 'My location',
  exportGeoJson: 'Download GeoJSON',
  toggleTheme: 'Toggle light / dark map',
  stylePickerTitle: 'UI Style',
  styleLightMode: 'Light',
  styleDarkMode: 'Dark',
  uiStyleMeta: {
    editorial: { name: 'Classic Atlas', subtitle: 'Editorial cartography' },
    'cream-journal': { name: 'Cream Journal', subtitle: 'Cute vinyl sticker' },
    marshmallow: { name: 'Marshmallow', subtitle: 'Soft Korean pastel' },
    'grid-zine': { name: 'Grid Notebook', subtitle: 'Indie graph zine' },
  },
  openDrawer: 'List',
  closeDrawer: 'Close',
  languageLabel: 'Language',
  offlineBanner: 'Offline · All pianos searchable',
  installApp: 'Install app',

  passportLabel: 'Passport',
  passportTitle: 'Piano Passport',
  checkInAction: 'Check in',
  checkedInCount: (n) => `Played (${n})`,
  checkInDone: 'Checked in',
  piecePlayedPlaceholder: 'Piece played? (optional)',
  checkinNotePlaceholder: 'Quick note (optional)',
  submitCheckin: 'Save check-in',
  recentCheckinsTitle: 'Recent plays',
  statPianos: 'Pianos',
  statCities: 'Cities',
  statCountries: 'Countries',
  filterPlayedOnly: 'Only pianos I played',
  signInGoogle: 'Sync with Google',
  signOut: 'Sign out',
  syncedCloud: 'Synced to Google account',
  localOnlyHint: 'Saved on this device. Sign in with Google to sync across devices.',
  passportEmptyTitle: 'No check-ins yet',
  passportEmptyHint: 'Open any piano and tap Check in to start collecting your global map.',
  removeCheckin: 'Remove',
  bookletTitle: 'Piano Passport Booklet',
  bookletOpenBtn: 'Open Passport Booklet',
  bookletStampCount: (n) => `${n} ${n === 1 ? 'stamp' : 'stamps'}`,
  bookletCoverSubtitle: 'GLOBAL STREET PIANO PASSPORT',
  bookletCoverLabel: 'Cover',
  bookletOpenAction: 'Open booklet',
  bookletPrevPage: 'Prev',
  bookletNextPage: 'Next',
  bookletHolderLabel: 'HOLDER',
  bookletDefaultHolder: 'Traveling Pianist',
  bookletEditHolder: 'Edit holder name',
  bookletFirstPlay: 'FIRST PLAY',
  bookletLatestPlay: 'LATEST PLAY',
  bookletVisitedRegions: 'VISITED REGIONS',
  bookletVisasHeader: 'VISAS · PIANO STAMPS',
  bookletStampTapHint: 'Tap stamp to locate',
  bookletExportPng: 'Save PNG',
  bookletExported: 'Passport PNG saved',
  exportFailed: 'Could not export image. Please try again.',
  signInFailed: 'Google sign-in failed. Please try again.',
  checkinDeletedToast: 'Check-in removed',
  undoAction: 'Undo',
  backupExportBtn: 'Export JSON',
  backupImportBtn: 'Import JSON',
  backupExportedToast: 'Passport backup saved (JSON)',
  backupImportedToast: (n) => (n > 0 ? `Imported ${n} check-ins` : 'All records in backup already exist'),
  backupImportError: 'Invalid backup file. Please choose a Passport JSON file.',
  nearbyOpenNow: 'Near & open',
  offlineDeltaNotice: 'Showing cached global dataset — live updates will sync when online',
  shareCardBtn: 'Info card',
  shareCardDownloaded: 'Piano info card saved (PNG)',
  nearbyDuplicateWarning: (dist, name) => `"${name}" is already ${dist} away — avoid duplicates`,
  openExistingPiano: 'View or edit existing piano',
  discardChangesConfirm: 'Discard unsaved changes?',
  photoUploadRetryHint: 'Piano saved, but photo upload failed. You can add the photo from the detail page.',
  fieldRulesNotes: 'Additional venue rules',
  fieldRulesNotesPlaceholder: 'e.g., Sign in at reception, closed Tuesdays…',

  filterOpenNow: 'Open now',
  filterGrand: 'Grand',
  filterUpright: 'Upright',
  filterDigital: 'Digital',
  filterIndoor: 'Indoor',
  filterFree: 'Free',
  filterVerified: 'Recent',
  filterGoodCondition: 'Good condition',
  filterEnsemble: 'Duet / Ensemble',
  filterFilming: 'Filming OK',
  filterIncludeRemoved: 'Show removed',
  moreFilters: 'Filters',
  resetFilters: 'Reset',
  sortBy: 'Sort',
  sortRelevance: 'Default',
  sortDistance: 'Nearest',
  sortFreshness: 'Recently confirmed',
  sortCondition: 'Condition',
  sortVerified: 'Most confirmed',
  withinMapArea: 'Map area only',

  statusLabel: {
    active: 'Active',
    limited: 'Limited',
    temporarily_closed: 'Closed',
    removed: 'Removed',
    unverified: 'Unverified',
  },
  typeLabel: {
    grand: 'Grand',
    upright: 'Upright',
    digital: 'Digital',
    other: 'Other',
  },
  accessLabel: {
    free: 'Free access',
    ticket_gate: 'Inside ticket gate',
    purchase_required: 'Purchase required',
    reservation: 'Reservation',
    admission_fee: 'Admission fee',
  },
  issueLabel: {
    out_of_tune: 'Out of tune',
    sticky_keys: 'Sticky keys',
    dead_keys: 'Dead keys',
    broken_pedal: 'Pedal issue',
    volume_muted: 'Muted',
    weather_wear: 'Weather wear',
  },
  openNow: 'Open',
  closedNow: 'Closed',
  closesAt: (t) => `until ${t}`,
  opensAt: (t) => `opens ${t}`,
  localTime: (t) => `Local ${t}`,
  verifiedDaysAgo: (d) => `Confirmed ${d}d ago`,
  verifiedToday: 'Confirmed today',
  unverifiedDate: 'Unconfirmed',
  verifiedCount: (n) => `${n} confirmations`,

  backToList: 'Back',
  exactSpot: 'Exact spot',
  verifiedThanks: 'Confirmed',
  reportStatus: 'Report',
  editLabel: 'Edit',
  historyTab: 'History',
  overviewTab: 'Details',
  navigateGoogle: 'Google Maps',
  navigateApple: 'Apple Maps',
  copyLink: 'Share',
  linkCopied: 'Link copied',
  officialLink: 'Official site',
  addPhoto: 'Add photo',
  uploadingPhoto: 'Uploading…',
  photoUploaded: 'Photo added',
  instrumentSpecs: 'Instrument',
  brandModel: 'Make & Model',
  finishLabel: 'Finish',
  conditionLabel: 'Condition',
  conditionScale: {
    5: 'Excellent',
    4: 'Good',
    3: 'Playable',
    2: 'Needs tuning',
    1: 'Unplayable',
  },
  openingHours: 'Hours',
  localRules: 'Rules',
  timeLimit: 'Time limit',
  noStrictLimit: 'No strict limit',
  minutesPerTurn: (m) => `${m} min`,
  environmentLabel: 'Setting',
  indoor: 'Indoor',
  outdoor: 'Outdoor',
  accessEntry: 'Entry',
  duetLabel: 'Duet',
  ensembleLabel: 'Ensemble',
  singingLabel: 'Singing',
  filmingLabel: 'Filming',
  weatherLabel: 'Weather',
  allowed: 'Yes',
  notAllowed: 'No',
  unknown: 'Unknown',
  weatherSensitive: 'Weather-dependent',
  sparseDetailsPrompt: 'Know the exact floor, piano make, or hours?',

  reportDialogTitle: 'Update condition',
  tuningRating: 'Condition',
  knownIssues: 'Issues',
  reportNoteLabel: 'On-site note (optional)',
  quickNotePlaceholder: 'e.g., Freshly tuned, or high F sticks slightly…',
  submitReport: 'Submit',
  staleListingHint: 'Needs check',

  addModeBannerTitle: 'Drag map to place pin on the piano',
  confirmPinFillForm: 'Confirm spot & fill details',
  adjustOnMap: 'Adjust red pin on map',
  doneAdjustingPin: 'Done · Back to form',
  errorNameRequired: 'Please enter a location name.',
  errorGeoUnsupported: 'Geolocation is not supported in this browser.',
  errorGeoDenied: 'Could not access location permission.',
  editModeTitle: 'Edit piano',
  fieldPhotoHint: 'Upload or snap a photo (auto-compressed)',
  fieldName: 'Location name *',
  fieldNamePlaceholder: 'e.g., St. Pancras Main Arcade',
  fieldNameEn: 'English name',
  fieldAliases: 'Aliases (comma-separated)',
  fieldAliasesPlaceholder: 'e.g., st pancras, kings cross',
  fieldCity: 'City',
  fieldCountry: 'Country',
  fieldAddress: 'Street address',
  fieldMicroLocation: 'Exact floor / exit / landmark',
  fieldMicroLocationPlaceholder: 'e.g., Ground floor near Eurostar arrivals',
  fieldPianoType: 'Type',
  fieldBrand: 'Brand',
  fieldModel: 'Model',
  fieldStatus: 'Status',
  fieldConditionRating: 'Condition (1–5)',
  fieldNotes: 'Notes & rules',
  fieldNotesPlaceholder: 'e.g., 15 min limit, warm tone, closed Mondays…',
  fieldHours: 'Opening hours',
  fieldHoursPlaceholder: 'e.g., 09:00–21:00',
  fieldIs24h: '24h',
  fieldAccessType: 'Entry',
  fieldIsIndoor: 'Indoor',
  fieldTimeLimit: 'Time limit (min)',
  fieldSourceUrl: 'Official URL',
  fieldEditNote: 'Edit note (optional)',
  fieldEditNotePlaceholder: 'e.g., Updated closing time to 20:00',
  sectionMoreInstrument: 'Make, access & playing rules',
  sectionMoreLocation: 'Address, English name & aliases',
  saveChanges: 'Save',
  createPiano: 'Add to map',
  cancel: 'Cancel',
  saving: 'Saving…',
  locatingAddress: 'Looking up address…',
  dragPinHint: 'Drag the red pin on the map to adjust coordinates',

  revisionHistoryTitle: 'Edit history',
  revertToVersion: 'Restore version',
  reverting: 'Restoring…',
  revertedToast: 'Version restored',
  actionLabel: {
    create: 'Created',
    edit: 'Edited',
    verify: 'Confirmed',
    status_change: 'Status',
    revert: 'Restored',
  },
  noRevisions: 'No edits yet',
};

const ja: Translations = {
  brand: 'Public Piano Map',
  searchPlaceholder: '駅名・都市・施設を検索…',
  clearSearch: 'クリア',
  jumpToPlace: '場所へ移動',
  matchingPianos: '一致するピアノ',
  noResultsTitle: '該当するピアノがありません',
  noResultsHint: '絞り込みを変更するか地図を移動してください。新しいピアノも追加できます。',
  searchThisArea: 'このエリアで検索',
  pianosInView: (n) => `表示内 ${n.toLocaleString()} 台`,
  pianosWorldwide: (n) => `世界 ${n.toLocaleString()} 台`,
  addPiano: 'ピアノを追加',
  addPianoShort: '追加',
  locateMe: '現在地',
  exportGeoJson: 'GeoJSON 出力',
  toggleTheme: '昼／夜マップ切替',
  stylePickerTitle: 'デザイン切替',
  styleLightMode: 'ライト',
  styleDarkMode: 'ダーク',
  uiStyleMeta: {
    editorial: { name: 'クラシック図鑑', subtitle: 'ミニマル地図帳' },
    'cream-journal': { name: 'クリーム手帳', subtitle: 'かわいいステッカー風' },
    marshmallow: { name: 'マシュマロ', subtitle: '韓国パステル風' },
    'grid-zine': { name: '方眼ノート', subtitle: '手帳・ZINE風' },
  },
  openDrawer: '一覧',
  closeDrawer: '閉じる',
  languageLabel: '言語',
  offlineBanner: 'オフライン・全ピアノ検索可能',
  installApp: 'アプリをインストール',

  passportLabel: '足跡',
  passportTitle: 'マイ・ピアノ足跡',
  checkInAction: '弾いた記録',
  checkedInCount: (n) => `記録済み (${n})`,
  checkInDone: '記録しました',
  piecePlayedPlaceholder: '弾いた曲名（任意）',
  checkinNotePlaceholder: 'ひとことメモ（任意）',
  submitCheckin: '記録する',
  recentCheckinsTitle: '最近の演奏記録',
  statPianos: '台数',
  statCities: '都市',
  statCountries: '国',
  filterPlayedOnly: '弾いたピアノのみ表示',
  signInGoogle: 'Google で同期',
  signOut: 'ログアウト',
  syncedCloud: 'Google アカウントに同期済み',
  localOnlyHint: '現在この端末に保存されています。Google ログインで別端末にも同期できます。',
  passportEmptyTitle: 'まだ演奏記録がありません',
  passportEmptyHint: 'ピアノを選んで「弾いた記録」を押すと、あなただけのピアノ巡りマップが作れます。',
  removeCheckin: '削除',
  bookletTitle: 'ストリートピアノ旅券',
  bookletOpenBtn: 'パスポート冊子を開く',
  bookletStampCount: (n) => `スタンプ ${n} 個`,
  bookletCoverSubtitle: 'ストリートピアノ旅券',
  bookletCoverLabel: '表紙',
  bookletOpenAction: 'ページを開く',
  bookletPrevPage: '前へ',
  bookletNextPage: '次へ',
  bookletHolderLabel: '所持者 HOLDER',
  bookletDefaultHolder: '旅するピアニスト',
  bookletEditHolder: '名前を編集',
  bookletFirstPlay: '初演奏日',
  bookletLatestPlay: '最終記録',
  bookletVisitedRegions: '訪問地域',
  bookletVisasHeader: '記念スタンプ · PIANO STAMPS',
  bookletStampTapHint: 'スタンプを押して地図へ',
  bookletExportPng: '画像で保存',
  bookletExported: 'パスポート画像を保存しました',
  exportFailed: '画像の保存に失敗しました',
  signInFailed: 'Google ログインに失敗しました',
  checkinDeletedToast: '演奏記録を削除しました',
  undoAction: '元に戻す',
  backupExportBtn: 'JSON出力',
  backupImportBtn: 'JSON読込',
  backupExportedToast: 'パスポートのバックアップを保存しました',
  backupImportedToast: (n) => (n > 0 ? `${n} 件の記録を読み込みました` : '新しい記録はありませんでした'),
  backupImportError: '有効なバックアップ JSON を選択してください',
  nearbyOpenNow: '近くで今弾ける',
  offlineDeltaNotice: 'オフラインデータを表示中（再接続時に最新情報を取得）',
  shareCardBtn: '情報カード',
  shareCardDownloaded: 'ピアノ情報カード (PNG) を保存しました',
  nearbyDuplicateWarning: (dist, name) => `${dist} 先に「${name}」が登録済みです`,
  openExistingPiano: '登録済みのピアノを開く',
  discardChangesConfirm: '保存されていない変更を破棄しますか？',
  photoUploadRetryHint: 'ピアノ情報は保存されましたが写真送信に失敗しました。詳細画面から追加できます。',
  fieldRulesNotes: 'ルール補足',
  fieldRulesNotesPlaceholder: '例：受付で記帳が必要、火曜定休…',

  filterOpenNow: '開放中',
  filterGrand: 'グランド',
  filterUpright: 'アップライト',
  filterDigital: '電子',
  filterIndoor: '屋内',
  filterFree: '無料',
  filterVerified: '最近確認',
  filterGoodCondition: '状態良好',
  filterEnsemble: '連弾・合奏可',
  filterFilming: '撮影可',
  filterIncludeRemoved: '撤去済み含む',
  moreFilters: '絞り込み',
  resetFilters: 'リセット',
  sortBy: '並び替え',
  sortRelevance: '標準',
  sortDistance: '距離順',
  sortFreshness: '確認が新しい順',
  sortCondition: '状態順',
  sortVerified: '確認数順',
  withinMapArea: '表示エリア内のみ',

  statusLabel: {
    active: '演奏可',
    limited: '限定開放',
    temporarily_closed: '一時休止',
    removed: '撤去済み',
    unverified: '未確認',
  },
  typeLabel: {
    grand: 'グランド',
    upright: 'アップライト',
    digital: '電子ピアノ',
    other: 'その他',
  },
  accessLabel: {
    free: '無料・自由入場',
    ticket_gate: '改札内・入場券必要',
    purchase_required: '注文・利用条件あり',
    reservation: '要予約',
    admission_fee: '入場料あり',
  },
  issueLabel: {
    out_of_tune: '調律ずれ',
    sticky_keys: '鍵盤の戻り遅い',
    dead_keys: '音が出ない鍵あり',
    broken_pedal: 'ペダル不具合',
    volume_muted: '弱音設定',
    weather_wear: '経年劣化',
  },
  openNow: '開放中',
  closedNow: '時間外',
  closesAt: (t) => `${t} まで`,
  opensAt: (t) => `${t} から`,
  localTime: (t) => `現地 ${t}`,
  verifiedDaysAgo: (d) => `${d}日前に確認`,
  verifiedToday: '本日確認',
  unverifiedDate: '未確認',
  verifiedCount: (n) => `確認 ${n} 回`,

  backToList: '戻る',
  exactSpot: '設置場所',
  verifiedThanks: '確認を記録しました',
  reportStatus: '状態報告',
  editLabel: '編集',
  historyTab: '履歴',
  overviewTab: '詳細',
  navigateGoogle: 'Google マップ',
  navigateApple: 'Apple マップ',
  copyLink: '共有',
  linkCopied: 'URLをコピーしました',
  officialLink: '公式サイト',
  addPhoto: '写真を追加',
  uploadingPhoto: 'アップロード中…',
  photoUploaded: '写真を追加しました',
  instrumentSpecs: '機種・状態',
  brandModel: 'メーカー・機種',
  finishLabel: '外装',
  conditionLabel: 'コンディション',
  conditionScale: {
    5: '極良',
    4: '良好',
    3: '演奏可',
    2: '要調律',
    1: '故障',
  },
  openingHours: '演奏時間',
  localRules: 'ルール',
  timeLimit: '持ち時間',
  noStrictLimit: '制限なし',
  minutesPerTurn: (m) => `${m} 分`,
  environmentLabel: '環境',
  indoor: '屋内',
  outdoor: '屋外・半屋外',
  accessEntry: '入場',
  duetLabel: '連弾',
  ensembleLabel: '合奏',
  singingLabel: '歌唱',
  filmingLabel: '撮影',
  weatherLabel: '天候',
  allowed: '可',
  notAllowed: '不可',
  unknown: '不明',
  weatherSensitive: '雨天休止あり',
  sparseDetailsPrompt: '階数・改札内外・機種や時間をご存じですか？',

  reportDialogTitle: '状態を更新',
  tuningRating: '状態評価',
  knownIssues: '気になる点',
  reportNoteLabel: '現地メモ（任意）',
  quickNotePlaceholder: '例：調律されたばかり、高音に軽い引っかかりあり…',
  submitReport: '送信',
  staleListingHint: '要確認',

  addModeBannerTitle: '地図を動かして位置を合わせてください',
  confirmPinFillForm: 'この位置で情報を入力',
  adjustOnMap: '地図上で赤いピンを調整',
  doneAdjustingPin: '位置を決定・入力に戻る',
  errorNameRequired: '設置場所名を入力してください',
  errorGeoUnsupported: 'このブラウザは位置情報に対応していません',
  errorGeoDenied: '位置情報の権限を取得できませんでした',
  editModeTitle: '情報を編集',
  fieldPhotoHint: 'タップして写真を選択（自動圧縮）',
  fieldName: '設置場所の名称 *',
  fieldNamePlaceholder: '例：東京都庁 南展望室',
  fieldNameEn: '英語名',
  fieldAliases: '別名・検索語（カンマ区切り）',
  fieldAliasesPlaceholder: '例：都庁ピアノ, しんじゅく',
  fieldCity: '都市',
  fieldCountry: '国・地域',
  fieldAddress: '住所',
  fieldMicroLocation: '階数・出口・改札内外',
  fieldMicroLocationPlaceholder: '例：45F 南展望室中央、JR新南改札外',
  fieldPianoType: '種別',
  fieldBrand: 'メーカー',
  fieldModel: '機種',
  fieldStatus: 'ステータス',
  fieldConditionRating: '状態 (1–5)',
  fieldNotes: 'メモ・ルール',
  fieldNotesPlaceholder: '例：1人10分まで、火曜休室…',
  fieldHours: '演奏時間',
  fieldHoursPlaceholder: '例：10:00–20:00',
  fieldIs24h: '24時間',
  fieldAccessType: '入場条件',
  fieldIsIndoor: '屋内',
  fieldTimeLimit: '持ち時間（分）',
  fieldSourceUrl: '公式URL',
  fieldEditNote: '更新メモ（任意）',
  fieldEditNotePlaceholder: '例：終了時間を20時に修正',
  sectionMoreInstrument: 'メーカー・入場条件・詳細ルール',
  sectionMoreLocation: '住所・英語名・別名',
  saveChanges: '保存',
  createPiano: '地図に追加',
  cancel: 'キャンセル',
  saving: '保存中…',
  locatingAddress: '住所を取得中…',
  dragPinHint: '地図上の赤いピンをドラッグして位置を微調整できます',

  revisionHistoryTitle: '編集履歴',
  revertToVersion: 'この版へ復元',
  reverting: '復元中…',
  revertedToast: '指定した版へ復元しました',
  actionLabel: {
    create: '作成',
    edit: '編集',
    verify: '確認',
    status_change: '状態変更',
    revert: '復元',
  },
  noRevisions: '履歴はまだありません',
};

export const DICTIONARIES: Record<Locale, Translations> = {
  'zh-TW': zhTW,
  en,
  ja,
};

export function detectInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'zh-TW';
  const saved = window.localStorage.getItem('ppm_locale') as Locale | null;
  if (saved && saved in DICTIONARIES) return saved;
  const nav = (navigator.language || 'zh-TW').toLowerCase();
  if (nav.startsWith('ja')) return 'ja';
  if (nav.startsWith('zh')) return 'zh-TW';
  return 'en';
}
