import type { AccessType, IssueTag, Locale, PianoStatus, PianoType } from '../../shared/types';

export interface Translations {
  brand: string;
  tagline: string;
  searchPlaceholder: string;
  searchShortcutHint: string;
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
  openDrawer: string;
  closeDrawer: string;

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
  hoursUnknown: string;
  closesAt: (t: string) => string;
  opensAt: (t: string) => string;
  localTime: (t: string) => string;
  verifiedDaysAgo: (d: number) => string;
  verifiedToday: string;
  unverifiedDate: string;
  verifiedCount: (n: number) => string;

  // Detail Dossier
  backToList: string;
  last50Meters: string;
  verifyPlayable: string;
  verifiedThanks: string;
  reportStatus: string;
  editNoLogin: string;
  historyTab: string;
  overviewTab: string;
  navigateGoogle: string;
  navigateApple: string;
  copyLink: string;
  linkCopied: string;
  officialLink: string;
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
  allWeather: string;
  etiquetteNotes: string;
  coordinatesLabel: string;

  // Quick Status Report
  reportDialogTitle: string;
  selectStatus: string;
  tuningRating: string;
  knownIssues: string;
  quickNotePlaceholder: string;
  submitReport: string;

  // Wiki Editor & Add Piano
  addModeBannerTitle: string;
  addModeBannerHint: string;
  editModeTitle: string;
  editModeSubtitle: string;
  noLoginBadge: string;
  fieldName: string;
  fieldNameEn: string;
  fieldAliases: string;
  fieldAliasesHint: string;
  fieldCity: string;
  fieldCountry: string;
  fieldCountryCode: string;
  fieldDistrict: string;
  fieldAddress: string;
  fieldMicroLocation: string;
  fieldMicroLocationHint: string;
  fieldTimezone: string;
  fieldPianoType: string;
  fieldBrand: string;
  fieldModel: string;
  fieldFinish: string;
  fieldStatus: string;
  fieldConditionRating: string;
  fieldConditionNotes: string;
  fieldHoursSummary: string;
  fieldHoursPreset: string;
  fieldOpenTime: string;
  fieldCloseTime: string;
  fieldIs24h: string;
  fieldAccessType: string;
  fieldIsIndoor: string;
  fieldTimeLimit: string;
  fieldRuleNotes: string;
  fieldSourceUrl: string;
  fieldEditorName: string;
  fieldEditSummary: string;
  fieldEditSummaryPlaceholder: string;
  saveChanges: string;
  createPiano: string;
  cancel: string;
  saving: string;
  locatingAddress: string;
  dragPinHint: string;

  // Revision History
  revisionHistoryTitle: string;
  revisionHistoryHint: string;
  revertToVersion: string;
  reverting: string;
  revertedToast: string;
  actionLabel: Record<string, string>;
  changedFieldsLabel: string;
  noRevisions: string;
}

const zhTW: Translations = {
  brand: 'Public Piano Map',
  tagline: '全球開放公共鋼琴地圖',
  searchPlaceholder: '搜尋車站、城市、地標、鋼琴品牌…（例：新宿、北車、St. Pancras、Yamaha）',
  searchShortcutHint: '/',
  clearSearch: '清除搜尋',
  jumpToPlace: '前往世界各地點',
  matchingPianos: '符合的公共鋼琴',
  noResultsTitle: '目前條件下找不到鋼琴',
  noResultsHint: '試著放寬篩選條件、移動地圖，或直接免登入新增你發現的公共鋼琴。',
  searchThisArea: '在此地圖範圍內搜尋',
  pianosInView: (n) => `視野內 ${n} 座鋼琴`,
  pianosWorldwide: (n) => `全球收錄 ${n} 座`,
  addPiano: '新增鋼琴',
  addPianoShort: '新增',
  locateMe: '定位到我的位置',
  exportGeoJson: '下載開放資料 (GeoJSON)',
  toggleTheme: '切換日夜地圖',
  openDrawer: '展開清單',
  closeDrawer: '收合面板',

  filterOpenNow: '此刻開放中',
  filterGrand: '平台鋼琴',
  filterUpright: '直立鋼琴',
  filterDigital: '電鋼琴',
  filterIndoor: '室內',
  filterFree: '免費免進站',
  filterVerified: '近期已驗證',
  filterGoodCondition: '琴況優良',
  filterEnsemble: '可聯彈／合奏',
  filterFilming: '允許錄影',
  filterIncludeRemoved: '顯示已撤除紀錄',
  moreFilters: '更多篩選',
  resetFilters: '重設全部',
  sortBy: '排序',
  sortRelevance: '最相關',
  sortDistance: '距離最近',
  sortFreshness: '最新驗證',
  sortCondition: '琴況最佳',
  sortVerified: '最多確認',
  withinMapArea: '僅限目前地圖範圍',

  statusLabel: {
    active: '開放彈奏',
    limited: '限定／時段開放',
    temporarily_closed: '暫停開放',
    removed: '已撤除',
    unverified: '待確認',
  },
  typeLabel: {
    grand: '平台鋼琴',
    upright: '直立鋼琴',
    digital: '電鋼琴',
    other: '其他琴種',
  },
  accessLabel: {
    free: '免費自由進入',
    ticket_gate: '需過驗票口／管制區',
    purchase_required: '需消費／低消',
    reservation: '需現場或線上預約',
    admission_fee: '需場館門票',
  },
  issueLabel: {
    out_of_tune: '略微走音',
    sticky_keys: '部分鍵卡頓',
    dead_keys: '有鍵不響',
    broken_pedal: '踏板異常',
    volume_muted: '有弱音裝置',
    weather_wear: '戶外受潮損耗',
  },
  openNow: '開放中',
  closedNow: '休息中',
  hoursUnknown: '時間未明',
  closesAt: (t) => `營業至 ${t}`,
  opensAt: (t) => `${t} 開放`,
  localTime: (t) => `當地 ${t}`,
  verifiedDaysAgo: (d) => `${d} 天前確認`,
  verifiedToday: '今日剛確認',
  unverifiedDate: '尚無近期確認',
  verifiedCount: (n) => `${n} 次現場確認`,

  backToList: '返回清單',
  last50Meters: '最後 50 公尺精確位置',
  verifyPlayable: '我剛確認還在且可彈',
  verifiedThanks: '已記錄現場確認！',
  reportStatus: '回報琴況',
  editNoLogin: '免登入編輯資訊',
  historyTab: '修訂紀錄',
  overviewTab: '詳情總覽',
  navigateGoogle: 'Google Maps 導航',
  navigateApple: 'Apple Maps',
  copyLink: '複製分享連結',
  linkCopied: '已複製連結',
  officialLink: '官方公告',
  instrumentSpecs: '樂器規格與琴況',
  brandModel: '品牌與型號',
  finishLabel: '外觀塗裝',
  conditionLabel: '調音與觸鍵',
  conditionScale: {
    5: '演奏級・維護極佳',
    4: '良好・音準穩定',
    3: '可彈・微走音',
    2: '需調音／小異常',
    1: '嚴重故障／難彈奏',
  },
  openingHours: '開放時間',
  localRules: '現地規則速覽',
  timeLimit: '限時規定',
  noStrictLimit: '無嚴格限時',
  minutesPerTurn: (m) => `每人 ${m} 分鐘`,
  environmentLabel: '空間環境',
  indoor: '室內',
  outdoor: '半戶外／室外',
  accessEntry: '入場方式',
  duetLabel: '四手聯彈',
  ensembleLabel: '其他樂器合奏',
  singingLabel: '伴奏唱歌',
  filmingLabel: '拍照錄影',
  weatherLabel: '天候影響',
  allowed: '允許',
  notAllowed: '禁止',
  unknown: '未明',
  weatherSensitive: '雨天／強風可能關閉',
  allWeather: '不受天候影響',
  etiquetteNotes: '現場備註與禮儀',
  coordinatesLabel: '經緯度座標',

  reportDialogTitle: '快速回報現場琴況（免登入）',
  selectStatus: '目前現場狀態',
  tuningRating: '琴況評分',
  knownIssues: '已知異常（可複選）',
  quickNotePlaceholder: '例如：高音 F 鍵略黏、今天剛好調完音超好彈…',
  submitReport: '送出回報',

  addModeBannerTitle: '拖曳地圖將十字準星對準鋼琴位置',
  addModeBannerHint: '免註冊登入・填完基本資料即可即時上線供全球琴友使用',
  editModeTitle: '編輯鋼琴資訊',
  editModeSubtitle: '免登入即時生效，所有修改皆保留完整維基修訂紀錄可供查閱與回溯。',
  noLoginBadge: '免登入開放協作',
  fieldName: '鋼琴地點名稱 *',
  fieldNameEn: '英文／國際名稱（選填，助全球搜尋）',
  fieldAliases: '搜尋別名／俗稱（以逗號分隔）',
  fieldAliasesHint: '例如：北車, 台北火車站, TMS, tocho, しんじゅく',
  fieldCity: '城市 *',
  fieldCountry: '國家／地區 *',
  fieldCountryCode: '國碼 (2碼)',
  fieldDistrict: '行政區（選填）',
  fieldAddress: '街道地址',
  fieldMicroLocation: '最後 50 公尺位置指引（樓層／出口／改札內外）',
  fieldMicroLocationHint: '越詳細越能幫下一位琴友不迷路！',
  fieldTimezone: '當地時區 (IANA)',
  fieldPianoType: '鋼琴類型',
  fieldBrand: '品牌（例：Yamaha, Kawai, Steinway）',
  fieldModel: '型號（例：C3X, U1）',
  fieldFinish: '外觀塗裝',
  fieldStatus: '目前狀態',
  fieldConditionRating: '琴況評分 (1–5)',
  fieldConditionNotes: '琴況與聲學描述',
  fieldHoursSummary: '開放時間摘要（例：10:00–20:00，週一公休）',
  fieldHoursPreset: '每日固定開放時段（供系統自動判斷此刻開放中）',
  fieldOpenTime: '開始時間',
  fieldCloseTime: '結束時間',
  fieldIs24h: '24 小時全天開放',
  fieldAccessType: '入場門檻',
  fieldIsIndoor: '室內空間',
  fieldTimeLimit: '每人限時（分鐘，留空為不限）',
  fieldRuleNotes: '現場規則補充說明',
  fieldSourceUrl: '官方資訊網址（選填）',
  fieldEditorName: '你的顯示暱稱（選填，預設匿名琴友）',
  fieldEditSummary: '本次修改摘要（選填）',
  fieldEditSummaryPlaceholder: '例如：2026/12 現場確認營業時間改至 21:00',
  saveChanges: '儲存並即時更新',
  createPiano: '發布到全球地圖',
  cancel: '取消',
  saving: '寫入中…',
  locatingAddress: '正在反查座標地址與時區…',
  dragPinHint: '可直接在地圖上拖曳朱紅座標調整精確位置',

  revisionHistoryTitle: '維基修訂歷史',
  revisionHistoryHint: '每次免登入修改都會完整留存，若發現錯誤或惡意編輯可一鍵回溯。',
  revertToVersion: '回溯至此版本',
  reverting: '回溯中…',
  revertedToast: '已還原至指定版本',
  actionLabel: {
    create: '建立條目',
    edit: '編輯資訊',
    verify: '現場確認',
    status_change: '狀態變更',
    revert: '版本回溯',
  },
  changedFieldsLabel: '變更欄位',
  noRevisions: '尚無修訂紀錄',
};

const en: Translations = {
  brand: 'Public Piano Map',
  tagline: 'Open Global Atlas of Public & Street Pianos',
  searchPlaceholder: 'Search station, city, landmark, or brand… (Shinjuku, Taipei, St. Pancras, Steinway)',
  searchShortcutHint: '/',
  clearSearch: 'Clear search',
  jumpToPlace: 'Jump to place worldwide',
  matchingPianos: 'Matching pianos',
  noResultsTitle: 'No pianos match these filters',
  noResultsHint: 'Broaden your filters, pan the map, or add a newly discovered piano without logging in.',
  searchThisArea: 'Search this area',
  pianosInView: (n) => `${n} in view`,
  pianosWorldwide: (n) => `${n} worldwide`,
  addPiano: 'Add piano',
  addPianoShort: 'Add',
  locateMe: 'Center on my location',
  exportGeoJson: 'Download Open Data (GeoJSON)',
  toggleTheme: 'Switch light / nocturne map',
  openDrawer: 'Open list',
  closeDrawer: 'Collapse panel',

  filterOpenNow: 'Open now',
  filterGrand: 'Grand',
  filterUpright: 'Upright',
  filterDigital: 'Digital',
  filterIndoor: 'Indoor',
  filterFree: 'Free access',
  filterVerified: 'Verified <60d',
  filterGoodCondition: 'Good condition',
  filterEnsemble: 'Duet / Ensemble',
  filterFilming: 'Filming OK',
  filterIncludeRemoved: 'Show removed archive',
  moreFilters: 'Filters',
  resetFilters: 'Reset all',
  sortBy: 'Sort',
  sortRelevance: 'Relevance',
  sortDistance: 'Nearest',
  sortFreshness: 'Recently verified',
  sortCondition: 'Best condition',
  sortVerified: 'Most verified',
  withinMapArea: 'Only within map view',

  statusLabel: {
    active: 'Active',
    limited: 'Limited hours',
    temporarily_closed: 'Temporarily closed',
    removed: 'Removed',
    unverified: 'Unverified',
  },
  typeLabel: {
    grand: 'Grand Piano',
    upright: 'Upright Piano',
    digital: 'Digital Piano',
    other: 'Other',
  },
  accessLabel: {
    free: 'Free public access',
    ticket_gate: 'Inside ticket gate / security',
    purchase_required: 'Purchase required',
    reservation: 'Reservation required',
    admission_fee: 'Venue admission fee',
  },
  issueLabel: {
    out_of_tune: 'Out of tune',
    sticky_keys: 'Sticky keys',
    dead_keys: 'Dead keys',
    broken_pedal: 'Pedal issue',
    volume_muted: 'Volume muted',
    weather_wear: 'Weather wear',
  },
  openNow: 'Open now',
  closedNow: 'Closed',
  hoursUnknown: 'Hours unverified',
  closesAt: (t) => `Closes ${t}`,
  opensAt: (t) => `Opens ${t}`,
  localTime: (t) => `Local ${t}`,
  verifiedDaysAgo: (d) => `Verified ${d}d ago`,
  verifiedToday: 'Verified today',
  unverifiedDate: 'Not recently verified',
  verifiedCount: (n) => `${n} confirmations`,

  backToList: 'All results',
  last50Meters: 'Last 50 Meters · Exact Spot',
  verifyPlayable: 'Still here & playable',
  verifiedThanks: 'Confirmation recorded!',
  reportStatus: 'Report condition',
  editNoLogin: 'Edit (No login)',
  historyTab: 'History',
  overviewTab: 'Overview',
  navigateGoogle: 'Google Maps',
  navigateApple: 'Apple Maps',
  copyLink: 'Copy link',
  linkCopied: 'Copied',
  officialLink: 'Official info',
  instrumentSpecs: 'Instrument & Condition',
  brandModel: 'Make & Model',
  finishLabel: 'Finish',
  conditionLabel: 'Tuning & Action',
  conditionScale: {
    5: 'Concert-grade · Excellent',
    4: 'Good · Stable tuning',
    3: 'Playable · Slightly out',
    2: 'Needs tuning / minor issue',
    1: 'Severe issues / unplayable',
  },
  openingHours: 'Opening Hours',
  localRules: 'Local Rules & Etiquette',
  timeLimit: 'Time limit',
  noStrictLimit: 'No strict limit',
  minutesPerTurn: (m) => `${m} min / turn`,
  environmentLabel: 'Setting',
  indoor: 'Indoor',
  outdoor: 'Outdoor / Semi-open',
  accessEntry: 'Entry',
  duetLabel: 'Duet',
  ensembleLabel: 'Other instruments',
  singingLabel: 'Singing',
  filmingLabel: 'Filming',
  weatherLabel: 'Weather',
  allowed: 'Allowed',
  notAllowed: 'Not allowed',
  unknown: 'Unknown',
  weatherSensitive: 'Weather-dependent',
  allWeather: 'All-weather',
  etiquetteNotes: 'Notes & Local Etiquette',
  coordinatesLabel: 'Coordinates',

  reportDialogTitle: 'Quick Condition Report (No Login)',
  selectStatus: 'Current status',
  tuningRating: 'Condition rating',
  knownIssues: 'Known issues',
  quickNotePlaceholder: 'e.g., Freshly tuned this week, or high F key sticks slightly…',
  submitReport: 'Submit report',

  addModeBannerTitle: 'Position the crosshair directly over the piano',
  addModeBannerHint: 'No account needed — goes live immediately with full revision history',
  editModeTitle: 'Edit Piano Details',
  editModeSubtitle: 'Edits publish instantly without login. Every change is logged and revertible.',
  noLoginBadge: 'Open Wiki · No Login',
  fieldName: 'Location Name *',
  fieldNameEn: 'English / International Name (optional)',
  fieldAliases: 'Search Aliases (comma-separated)',
  fieldAliasesHint: 'e.g., shinjuku, tocho, st pancras, 北車',
  fieldCity: 'City *',
  fieldCountry: 'Country *',
  fieldCountryCode: 'ISO Code',
  fieldDistrict: 'District / Neighborhood',
  fieldAddress: 'Street Address',
  fieldMicroLocation: 'Last 50 Meters (Floor, Exit, Gate, Landmark)',
  fieldMicroLocationHint: 'Help pianists find the exact corner without wandering.',
  fieldTimezone: 'Local Timezone (IANA)',
  fieldPianoType: 'Piano Type',
  fieldBrand: 'Brand (Yamaha, Kawai, Steinway…)',
  fieldModel: 'Model (C3X, U1…)',
  fieldFinish: 'Finish / Visual Note',
  fieldStatus: 'Status',
  fieldConditionRating: 'Condition (1–5)',
  fieldConditionNotes: 'Tuning & Acoustic Notes',
  fieldHoursSummary: 'Hours Summary (e.g., 09:00–21:00, Closed Mon)',
  fieldHoursPreset: 'Daily schedule (powers live "Open Now" filter)',
  fieldOpenTime: 'Opens',
  fieldCloseTime: 'Closes',
  fieldIs24h: 'Open 24 hours',
  fieldAccessType: 'Access Requirement',
  fieldIsIndoor: 'Indoor venue',
  fieldTimeLimit: 'Time limit (minutes)',
  fieldRuleNotes: 'Additional rules or notes',
  fieldSourceUrl: 'Official Reference URL (optional)',
  fieldEditorName: 'Your nickname (optional, defaults to Anonymous Pianist)',
  fieldEditSummary: 'Edit summary (optional)',
  fieldEditSummaryPlaceholder: 'e.g., Verified hours updated to 21:00 on site',
  saveChanges: 'Save & Publish',
  createPiano: 'Publish Piano',
  cancel: 'Cancel',
  saving: 'Saving…',
  locatingAddress: 'Looking up address & timezone…',
  dragPinHint: 'Drag the vermilion pin on the map to adjust exact coordinates',

  revisionHistoryTitle: 'Revision History',
  revisionHistoryHint: 'Every anonymous edit is versioned transparently and can be reverted in one click.',
  revertToVersion: 'Revert to this version',
  reverting: 'Reverting…',
  revertedToast: 'Restored selected revision',
  actionLabel: {
    create: 'Created',
    edit: 'Edited',
    verify: 'Verified',
    status_change: 'Status changed',
    revert: 'Reverted',
  },
  changedFieldsLabel: 'Changed',
  noRevisions: 'No revisions yet',
};

const ja: Translations = {
  brand: 'Public Piano Map',
  tagline: '世界のストリートピアノ・オープンマップ',
  searchPlaceholder: '駅名・都市・施設・メーカーを検索…（新宿、渋谷、京都駅、Yamaha）',
  searchShortcutHint: '/',
  clearSearch: '検索をクリア',
  jumpToPlace: '世界の場所へ移動',
  matchingPianos: '一致するピアノ',
  noResultsTitle: '条件に一致するピアノが見つかりません',
  noResultsHint: 'フィルターを緩めるか地図を移動してください。新しいピアノの登録もログイン不要です。',
  searchThisArea: 'このエリアで検索',
  pianosInView: (n) => `表示エリア内 ${n} 台`,
  pianosWorldwide: (n) => `世界 ${n} 台掲載`,
  addPiano: 'ピアノを追加',
  addPianoShort: '追加',
  locateMe: '現在地へ移動',
  exportGeoJson: 'オープンデータ (GeoJSON)',
  toggleTheme: '昼／夜マップ切替',
  openDrawer: 'リストを表示',
  closeDrawer: 'パネルを閉じる',

  filterOpenNow: '今弾ける',
  filterGrand: 'グランド',
  filterUpright: 'アップライト',
  filterDigital: '電子ピアノ',
  filterIndoor: '屋内',
  filterFree: '無料・改札外',
  filterVerified: '最近確認済み',
  filterGoodCondition: '状態良好',
  filterEnsemble: '連弾・合奏可',
  filterFilming: '撮影OK',
  filterIncludeRemoved: '撤去済みも表示',
  moreFilters: '詳細絞り込み',
  resetFilters: 'リセット',
  sortBy: '並び替え',
  sortRelevance: '関連度',
  sortDistance: '距離が近い順',
  sortFreshness: '確認が新しい順',
  sortCondition: 'コンディション順',
  sortVerified: '確認数が多い順',
  withinMapArea: '現在の地図範囲のみ',

  statusLabel: {
    active: '演奏可能',
    limited: '限定開放',
    temporarily_closed: '一時休止',
    removed: '撤去済み',
    unverified: '未確認',
  },
  typeLabel: {
    grand: 'グランドピアノ',
    upright: 'アップライトピアノ',
    digital: '電子ピアノ',
    other: 'その他',
  },
  accessLabel: {
    free: '無料・自由入場',
    ticket_gate: '改札内・入場券必要',
    purchase_required: '注文・利用条件あり',
    reservation: '事前予約制',
    admission_fee: '施設入場料あり',
  },
  issueLabel: {
    out_of_tune: 'やや調律ずれ',
    sticky_keys: '鍵盤の戻り遅い',
    dead_keys: '音が出ない鍵あり',
    broken_pedal: 'ペダル不具合',
    volume_muted: '弱音設定あり',
    weather_wear: '屋外経年劣化',
  },
  openNow: '開放中',
  closedNow: '時間外',
  hoursUnknown: '時間未確認',
  closesAt: (t) => `${t} まで`,
  opensAt: (t) => `${t} から`,
  localTime: (t) => `現地 ${t}`,
  verifiedDaysAgo: (d) => `${d}日前に確認`,
  verifiedToday: '本日確認済み',
  unverifiedDate: '最近の確認なし',
  verifiedCount: (n) => `現地確認 ${n} 回`,

  backToList: '一覧へ戻る',
  last50Meters: 'ラスト50m 詳細位置（階数・出口・改札）',
  verifyPlayable: '今ここにあって弾けた',
  verifiedThanks: '確認を記録しました！',
  reportStatus: '状態を報告',
  editNoLogin: 'ログイン不要で編集',
  historyTab: '編集履歴',
  overviewTab: '詳細情報',
  navigateGoogle: 'Google マップ',
  navigateApple: 'Apple マップ',
  copyLink: 'URLをコピー',
  linkCopied: 'コピー完了',
  officialLink: '公式サイト',
  instrumentSpecs: 'ピアノ機種・コンディション',
  brandModel: 'メーカー・機種',
  finishLabel: '外装・デザイン',
  conditionLabel: '調律・タッチ',
  conditionScale: {
    5: '極めて良好・定期調律',
    4: '良好・安定',
    3: '演奏可・わずかに狂いあり',
    2: '要調律／一部不具合',
    1: '故障・演奏困難',
  },
  openingHours: '演奏可能時間',
  localRules: '現地ルール一覧',
  timeLimit: '持ち時間',
  noStrictLimit: '厳密な制限なし',
  minutesPerTurn: (m) => `1人 ${m} 分`,
  environmentLabel: '設置環境',
  indoor: '屋内',
  outdoor: '屋外・半屋外',
  accessEntry: 'アクセス',
  duetLabel: '連弾',
  ensembleLabel: '他楽器との合奏',
  singingLabel: '歌唱・弾き語り',
  filmingLabel: '撮影・録画',
  weatherLabel: '天候の影響',
  allowed: '可',
  notAllowed: '不可',
  unknown: '不明',
  weatherSensitive: '雨天・強風時休止あり',
  allWeather: '全天候対応',
  etiquetteNotes: '現地メモ・マナー',
  coordinatesLabel: '緯度経度',

  reportDialogTitle: 'ピアノ状態をクイック報告（ログイン不要）',
  selectStatus: '現在の設置状況',
  tuningRating: 'コンディション評価',
  knownIssues: '気になる点',
  quickNotePlaceholder: '例：高音の戻りが少し重い、今日調律されていて最高でした…',
  submitReport: '報告を送信',

  addModeBannerTitle: '地図を動かして十字カーソルをピアノ位置に合わせてください',
  addModeBannerHint: '会員登録不要・入力してすぐ世界の地図に反映されます',
  editModeTitle: 'ピアノ情報を編集',
  editModeSubtitle: 'ログイン不要で即座に反映。すべての編集履歴が保存されワンクリックで復元できます。',
  noLoginBadge: 'ログイン不要Wiki',
  fieldName: '設置場所の名称 *',
  fieldNameEn: '英語名（任意・海外検索用）',
  fieldAliases: '検索用キーワード・別名（カンマ区切り）',
  fieldAliasesHint: '例：しんじゅく, 都庁ピアノ, tocho, 駅ピアノ',
  fieldCity: '市区町村・都市 *',
  fieldCountry: '国・地域 *',
  fieldCountryCode: '国コード',
  fieldDistrict: '区・エリア（任意）',
  fieldAddress: '住所',
  fieldMicroLocation: 'ラスト50m 案内（階数・改札内外・目印）',
  fieldMicroLocationHint: '初めて訪れる演奏者が迷わない詳細をぜひご記入ください。',
  fieldTimezone: '現地タイムゾーン (IANA)',
  fieldPianoType: 'ピアノ種別',
  fieldBrand: 'メーカー（Yamaha, Kawai 等）',
  fieldModel: '機種（C3X, U1 等）',
  fieldFinish: '外装・塗装',
  fieldStatus: '設置ステータス',
  fieldConditionRating: '状態評価 (1–5)',
  fieldConditionNotes: '調律・響きメモ',
  fieldHoursSummary: '演奏時間の要約（例：10:00–20:00 火曜休止）',
  fieldHoursPreset: '毎日の標準時間帯（「今弾ける」判定に使用）',
  fieldOpenTime: '開始',
  fieldCloseTime: '終了',
  fieldIs24h: '24時間開放',
  fieldAccessType: '入場条件',
  fieldIsIndoor: '屋内設置',
  fieldTimeLimit: '持ち時間制限（分）',
  fieldRuleNotes: 'ルール・注意事項',
  fieldSourceUrl: '公式案内URL（任意）',
  fieldEditorName: 'ニックネーム（任意・未入力は匿名）',
  fieldEditSummary: '編集内容のメモ（任意）',
  fieldEditSummaryPlaceholder: '例：2026年12月に現地確認、20時まで開放に変更',
  saveChanges: '保存して反映',
  createPiano: '地図に登録する',
  cancel: 'キャンセル',
  saving: '保存中…',
  locatingAddress: '座標から住所とタイムゾーンを取得中…',
  dragPinHint: '地図上の朱色ピンをドラッグして正確な位置を微調整できます',

  revisionHistoryTitle: 'Wiki 編集履歴',
  revisionHistoryHint: 'ログイン不要の編集履歴をすべて保持。誤編集はワンクリックで復元できます。',
  revertToVersion: 'この版へ復元',
  reverting: '復元中…',
  revertedToast: '指定したバージョンへ復元しました',
  actionLabel: {
    create: '新規作成',
    edit: '情報編集',
    verify: '現地確認',
    status_change: '状態変更',
    revert: 'バージョン復元',
  },
  changedFieldsLabel: '変更項目',
  noRevisions: '編集履歴はまだありません',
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
