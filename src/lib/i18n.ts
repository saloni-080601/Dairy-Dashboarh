export type Language = 'en' | 'hi';

export interface Translations {
  // Common
  appName: string;
  loading: string;
  save: string;
  saving: string;
  saved: string;
  cancel: string;
  close: string;
  delete: string;
  deleting: string;
  edit: string;
  add: string;
  back: string;
  retry: string;
  refresh: string;
  today: string;
  all: string;
  yes: string;
  no: string;
  confirm: string;
  continueBtn: string;
  search: string;
  status: string;
  actions: string;
  date: string;
  month: string;
  total: string;
  average: string;
  morning: string;
  evening: string;
  cow: string;
  buffalo: string;
  litres: string;
  logout: string;
  admin: string;
  staff: string;
  connected: string;
  notConnected: string;
  errorGeneric: string;
  connectionError: string;
  more: string;
  menu: string;
  rateAndPricing: string;
  rateChart: string;
  rateSettings: string;
  footerTagline: string;
  optional: string;
  required: string;
  active: string;
  inactive: string;
  days: string;
  day: string;
  records: string;

  // Language Selection
  langEnglish: string;
  langHindi: string;
  langEnglishNative: string;
  langHindiNative: string;
  langModalTitle: string;
  langModalSubtitle: string;
  langModalHint: string;
  langEnglishDesc: string;
  langHindiDesc: string;
  langChangeLaterNote: string;
  langSavedMessage: string;
  langSaveError: string;

  // Login & Auth
  loginTagline: string;
  loginHeading: string;
  registerHeading: string;
  resetHeading: string;
  recoveryHeading: string;
  farmDetailsBox: string;
  farmNameLabel: string;
  farmNamePlaceholder: string;
  locationLabel: string;
  locationPlaceholder: string;
  farmPhoneLabel: string;
  farmPhonePlaceholder: string;
  emailOrUsernameLabel: string;
  emailLabel: string;
  yourNameLabel: string;
  yourNamePlaceholder: string;
  passwordLabel: string;
  newPasswordLabel: string;
  pleaseWait: string;
  loginBtn: string;
  createFarmBtn: string;
  sendResetBtn: string;
  updatePasswordBtn: string;
  forgotPassword: string;
  backToLogin: string;
  alreadyHaveAccount: string;
  registerFarmLink: string;
  supabaseSettingsLink: string;
  connectSupabaseFirst: string;
  staffResetError: string;
  resetSentNotice: string;
  signupSuccessNotice: string;
  rateLimitError: string;
  passwordUpdatedNotice: string;
  loginFailedError: string;

  // Farm Setup
  farmSetupEyebrow: string;
  farmSetupTitle: string;
  farmSetupSubtitle: string;
  creatingFarm: string;
  createFarmAction: string;
  farmDeactivatedTitle: string;
  farmDeactivatedDesc: string;
  noAccessTitle: string;
  noAccessDesc: string;
  farmLoadErrorTitle: string;
  farmLoadErrorHint: string;

  // Header
  todaysMilkDesk: string;
  centerLabel: string;
  tenDayBill: string;
  refreshData: string;

  // Navigation
  navHome: string;
  navSell: string;
  navProduction: string;
  navCattle: string;
  navBills: string;
  navBillsRecords: string;
  navExpensesProfit: string;
  navExpenses: string;
  navInventory: string;
  navReport: string;
  navSettings: string;
  navBackToCattle: string;
  navCow: string;
  navCalves: string;

  // Page Titles & Subtitles
  pageOverviewTitle: string;
  pageOverviewSub: string;
  pageDailyEntryTitle: string;
  pageDailyEntrySub: string;
  pageRecordsTitle: string;
  pageRecordsSub: string;
  pageProductionTitle: string;
  pageProductionSub: string;
  pageCalvesTitle: string;
  pageCalvesSub: string;
  pageCowHealthTitle: string;
  pageCowHealthSub: string;
  pageExpensesTitle: string;
  pageExpensesSub: string;
  pageInventoryTitle: string;
  pageInventorySub: string;
  pageReportTitle: string;
  pageReportSub: string;
  pageSettingsTitle: string;
  pageSettingsSub: string;

  // Overview
  quickActions: string;
  milkEntryShortcut: string;
  cowMilkShortcut: string;
  billsShortcut: string;
  monthMilk: string;
  daysRecorded: string;
  monthMoney: string;
  allThreeCycles: string;
  averagePrice: string;
  rupeesPerLitre: string;
  thisCycle: string;
  cycleOfThree: string;
  allRecords: string;
  sinceDate: string;
  totalEarned: string;
  everySavedDay: string;
  daysWithMilk: string;
  averagePerDay: string;
  moneyAcrossDays: string;
  todaysCollection: string;
  tapMoneyForGraph: string;
  milkLabel: string;
  moneyLabel: string;
  pricePerLitre: string;
  fatLabel: string;
  clrLabel: string;
  snfLabel: string;
  entriesLabel: string;
  dayTotal: string;
  entriesForDay: string;
  noMilkRecordedDay: string;
  ofTheDay: string;
  animalLabel: string;
  sessionLabel: string;
  rateLabel: string;
  amountLabel: string;

  // Daily Milk Entry (Sell)
  entryTabMorning: string;
  entryTabEvening: string;
  entryAddMilk: string;
  entryEditMilk: string;
  entryFat: string;
  entryClr: string;
  entryLitres: string;
  entryMilkType: string;
  entryBatchLabel: string;
  entryNotes: string;
  entrySaveBtn: string;
  entryUpdateBtn: string;
  entrySavedToast: string;
  entryNoRateError: string;
  entryFillRequired: string;
  entryDeleteConfirm: string;
  entryNoEntriesYet: string;

  // Records & Billing
  tabTenDayBill: string;
  tabDailyRecords: string;
  tabMonthlyTotal: string;
  printBill: string;
  totalMilk: string;
  amountTitle: string;
  monthlyCollection: string;
  monthlyCollectionSub: string;
  totalRevenue: string;
  avgRevenuePerDay: string;
  allMonthsRevenue: string;
  noCollectionData: string;
  daysCol: string;
  avgFat: string;
  avgRate: string;

  // Production / Cow Management
  prodEmptyTitle: string;
  prodEmptySubtitle: string;
  prodEmptyHint: string;
  addYourFirstCow: string;
  addCowTitle: string;
  addCowSubtitle: string;
  cowNameInputLabel: string;
  cowNamePlaceholder: string;
  saveCowBtn: string;
  addingCow: string;
  cowAddedSuccess: string;
  cowDuplicateError: string;
  cowNameRequired: string;
  cowDeleteTitle: string;
  cowDeleteConfirm: string;
  cowDeleteLastWarning: string;
  cowDeletedSuccess: string;
  cowsRegisteredCount: string;
  tabDailyCollection: string;
  tabHistoryTotals: string;
  dailyLogging: string;
  cowMilkEntryForm: string;
  addCow: string;
  collectionDate: string;
  tapToChange: string;
  alreadyEnteredBanner: string;
  enterLitresForAllCows: string;
  editCowSessionEntry: string;
  fillRowsHint: string;
  savedBadge: string;
  donePlaceholder: string;
  saveAllEntries: string;
  updateMilkRecord: string;
  entryRecordedFor: string;
  dailyCowCollectionHeading: string;
  morningMilk: string;
  eveningMilk: string;
  dayGrandTotal: string;
  morningPlusEvening: string;
  dailyAvgPerCow: string;
  dayTotalDivCows: string;
  cowsMilked: string;
  activeCowsOnDate: string;
  cowGroupCol: string;
  morningMilkCol: string;
  eveningMilkCol: string;
  dayTotalCol: string;
  statusCol: string;
  quickActionCol: string;
  bothMilked: string;
  amOnly: string;
  pmOnly: string;
  pending: string;
  addAM: string;
  addPM: string;
  enterMilk: string;
  allCowsDayTotal: string;
  allCowsLifetime: string;
  selectCowLabel: string;
  milkCollectionTrend: string;
  allTime: string;
  graphPeriod: string;
  graphType: string;
  lineGraph: string;
  barGraph: string;
  highestDaily: string;
  lowestDaily: string;
  avgDaily: string;
  noRecordsPeriod: string;
  dayByDayHistory: string;
  selectMonth: string;
  monthTotal: string;
  loadErrorPrefix: string;
  deleteRecordConfirm: string;
  recordDeleted: string;

  // Cattle Hub / Empty States
  cattleEmptyTitle: string;
  cattleEmptySubtitle: string;
  calfEmptyNoCowsNote: string;

  // Expenses & Inventory & Reports
  addInventoryItem: string;
  recordSale: string;
  savedToFarmHint: string;
  itemName: string;
  category: string;
  quantity: string;
  unit: string;
  reorderBelow: string;
  saveItem: string;
  noInventoryYet: string;
  farmReports: string;
  farmReportsSub: string;
  reportMonth: string;
  milkCollected: string;
  milkValue: string;
  recordedExpenses: string;
  netMilkValue: string;
  dailyMilkCollection: string;
  noMilkMonth: string;
  cattleOverview: string;
  cowsLabel: string;
  activeCalves: string;
  cowMilkThisMonth: string;
  expenseSummary: string;
  exportCsv: string;
  allCowsFarm: string;

  // Settings (Redesigned)
  settingsSectionNav: string;
  settingsSubtitleFull: string;
  settingsTabLanguage: string;
  settingsTabLanguageDesc: string;
  settingsTabProfile: string;
  settingsTabProfileDesc: string;
  settingsTabFarm: string;
  settingsTabFarmDesc: string;
  settingsTabCows: string;
  settingsTabCowsDesc: string;
  settingsTabRate: string;
  settingsTabRateDesc: string;
  settingsTabChart: string;
  settingsTabChartDesc: string;
  settingsTabStaff: string;
  settingsTabStaffDesc: string;
  settingsTabAccount: string;
  settingsTabAccountDesc: string;

  // Language Settings Card
  langCardTitle: string;
  langCardDesc: string;
  langActiveBadge: string;
  langApplyNote: string;

  // Profile Settings Card
  profileCardTitle: string;
  profileCardDesc: string;
  profileDisplayName: string;
  profileDisplayNamePlaceholder: string;
  profileEmailLabel: string;
  profileRoleLabel: string;
  profileSaveBtn: string;
  profileSavedSuccess: string;
  profileSaveError: string;
  passwordCardTitle: string;
  passwordCardDesc: string;
  confirmPasswordLabel: string;
  passwordMismatchError: string;
  passwordMinError: string;
  passwordSavedSuccess: string;

  // Farm Details Card
  farmCardTitle: string;
  farmCardDesc: string;
  farmDairyName: string;
  farmCenterCode: string;
  farmFarmerName: string;
  farmContactPhone: string;
  farmLocation: string;
  farmDetailsSaved: string;
  pregnancyCheckTitle: string;
  pregnancyCheckDesc: string;
  checkAfterDays: string;
  pregnancyRangeError: string;
  saveSettingsBtn: string;
  settingsSaved: string;
  settingsSaveError: string;

  // Cow Management Card
  cowMgmtTitle: string;
  cowMgmtDesc: string;
  cowMgmtEmptyTitle: string;
  cowMgmtEmptyDesc: string;
  cowMgmtGoToProduction: string;
  cowMgmtTotalLabel: string;

  // Rate Chart Card
  rateChartCardTitle: string;
  rateChartCardDesc: string;
  openRateChartEditor: string;

  // Account Settings Card
  accountCardTitle: string;
  accountCardDesc: string;
  accountStatusLabel: string;
  accountDbLabel: string;
  accountSyncTitle: string;
  accountSyncDesc: string;
  accountSyncBtn: string;
  accountSyncing: string;
  accountSyncSuccess: string;
  accountSupabaseBtn: string;
  accountLogoutTitle: string;
  accountLogoutDesc: string;
  accountLogoutBtn: string;
  accountLogoutConfirm: string;
}

const en: Translations = {
  appName: 'DairyFlow',
  loading: 'Loading…',
  save: 'Save',
  saving: 'Saving…',
  saved: 'Saved',
  cancel: 'Cancel',
  close: 'Close',
  delete: 'Delete',
  deleting: 'Deleting…',
  edit: 'Edit',
  add: 'Add',
  back: 'Back',
  retry: 'Retry',
  refresh: 'Refresh',
  today: 'Today',
  all: 'All',
  yes: 'Yes',
  no: 'No',
  confirm: 'Confirm',
  continueBtn: 'Continue',
  search: 'Search',
  status: 'Status',
  actions: 'Actions',
  date: 'Date',
  month: 'Month',
  total: 'Total',
  average: 'Average',
  morning: 'Morning',
  evening: 'Evening',
  cow: 'Cow',
  buffalo: 'Buffalo',
  litres: 'L',
  logout: 'Log out',
  admin: 'Admin',
  staff: 'Staff',
  connected: 'Connected',
  notConnected: 'Not connected',
  errorGeneric: 'Something went wrong. Please try again.',
  connectionError: 'Check your connection and try again.',
  more: 'More',
  menu: 'Menu',
  rateAndPricing: 'Rate & Pricing',
  rateChart: 'Rate Chart',
  rateSettings: 'Rate Settings',
  footerTagline: 'Milk, price, and bills in one place',
  optional: 'Optional',
  required: 'Required',
  active: 'Active',
  inactive: 'Inactive',
  days: 'days',
  day: 'day',
  records: 'records',

  // Language
  langEnglish: 'English',
  langHindi: 'Hindi',
  langEnglishNative: 'English',
  langHindiNative: 'हिन्दी',
  langModalTitle: 'Choose your preferred language',
  langModalSubtitle: 'Select how you would like to use DairyFlow across your farm.',
  langModalHint: 'आप कभी भी सेटिंग्स से भाषा बदल सकते हैं।',
  langEnglishDesc: 'Menus, forms, dashboard, reports & settings in English',
  langHindiDesc: 'मेनू, फॉर्म, डैशबोर्ड, रिपोर्ट और सेटिंग्स हिन्दी में',
  langChangeLaterNote: 'You can change your language anytime from Settings.',
  langSavedMessage: 'Language preference saved.',
  langSaveError: 'Saved locally. Could not sync preference to account.',

  // Login
  loginTagline: 'Multi-dairy farm management',
  loginHeading: 'Login to your account',
  registerHeading: 'Register your dairy farm',
  resetHeading: 'Reset your password',
  recoveryHeading: 'Set a new password',
  farmDetailsBox: 'Farm details',
  farmNameLabel: 'Farm name',
  farmNamePlaceholder: 'e.g. Green Valley Dairy',
  locationLabel: 'Location',
  locationPlaceholder: 'Village, city, or address',
  farmPhoneLabel: 'Farm contact number',
  farmPhonePlaceholder: 'Phone number',
  emailOrUsernameLabel: 'Username or email',
  emailLabel: 'Gmail / Email',
  yourNameLabel: 'Your name',
  yourNamePlaceholder: 'Enter your name',
  passwordLabel: 'Password',
  newPasswordLabel: 'New password',
  pleaseWait: 'Please wait…',
  loginBtn: 'Login',
  createFarmBtn: 'Create farm account',
  sendResetBtn: 'Send reset link',
  updatePasswordBtn: 'Update password',
  forgotPassword: 'Forgot password?',
  backToLogin: 'Back to login',
  alreadyHaveAccount: 'Already have an account? Log in',
  registerFarmLink: 'Register a dairy farm',
  supabaseSettingsLink: 'Connection settings',
  connectSupabaseFirst: 'Server is not connected. Please try again later.',
  staffResetError: 'Ask your farm admin to reset a staff password.',
  resetSentNotice: 'If an account exists for this email, a password reset link has been sent.',
  signupSuccessNotice: 'Account created. Verify your email, then log in to finish setting up your farm.',
  rateLimitError: 'Signup is temporarily rate-limited. Please wait before trying again.',
  passwordUpdatedNotice: 'Password updated. You can continue to your farm.',
  loginFailedError: 'Login failed. Check the connection and try again.',

  // Farm Setup
  farmSetupEyebrow: 'DairyFlow setup',
  farmSetupTitle: 'Create your dairy farm',
  farmSetupSubtitle: 'Your account will be the farm admin. Add your farm details to finish registration.',
  creatingFarm: 'Creating…',
  createFarmAction: 'Create farm',
  farmDeactivatedTitle: 'Farm access is deactivated',
  farmDeactivatedDesc: 'Ask the admin of {farm} to restore your access.',
  noAccessTitle: 'No farm access assigned',
  noAccessDesc: 'Ask the admin of {farm} to assign the operations you need.',
  farmLoadErrorTitle: 'Farm access could not be loaded',
  farmLoadErrorHint: 'Apply the multi-dairy database migration, then refresh this page.',

  // Header
  todaysMilkDesk: 'Today’s milk desk',
  centerLabel: 'Center',
  tenDayBill: '10-Day Bill',
  refreshData: 'Refresh data',

  // Nav
  navHome: 'Home',
  navSell: 'Sell',
  navProduction: 'Production',
  navCattle: 'Cattle',
  navBills: 'Bills',
  navBillsRecords: 'Bills & Records',
  navExpensesProfit: 'Expenses & Profit',
  navExpenses: 'Expenses',
  navInventory: 'Inventory',
  navReport: 'Report',
  navSettings: 'Settings',
  navBackToCattle: 'Back to Cattle',
  navCow: 'Cow',
  navCalves: 'Calves',

  // Pages
  pageOverviewTitle: 'Overview',
  pageOverviewSub: 'Today’s milk, this month, and the graph behind every number.',
  pageDailyEntryTitle: 'Daily Milk Entry',
  pageDailyEntrySub: 'Enter litres, fat, and lactometer reading. The price is calculated for you.',
  pageRecordsTitle: 'Bills & Records',
  pageRecordsSub: '10-day bill, day-by-day records, and the monthly total.',
  pageProductionTitle: 'Production',
  pageProductionSub: 'Daily morning and evening milk from each cow, plus totals and trends.',
  pageCalvesTitle: 'Cattle',
  pageCalvesSub: 'Manage cows and calves.',
  pageCowHealthTitle: 'Cow',
  pageCowHealthSub: 'Breeding, pregnancy, and health records.',
  pageExpensesTitle: 'Expenses & Profit',
  pageExpensesSub: 'Feed, medicine, and dairy costs next to milk income and net profit.',
  pageInventoryTitle: 'Inventory',
  pageInventorySub: 'Track farm supplies and reorder levels.',
  pageReportTitle: 'Report',
  pageReportSub: 'Monthly milk collection, expenses, and cattle summary.',
  pageSettingsTitle: 'Settings',
  pageSettingsSub: 'Manage language, profile, farm details, cows, pricing, and account.',

  // Overview
  quickActions: 'Quick actions',
  milkEntryShortcut: 'Milk Entry',
  cowMilkShortcut: 'Production',
  billsShortcut: 'Bills',
  monthMilk: 'Month milk',
  daysRecorded: '{count} days recorded',
  monthMoney: 'Month money',
  allThreeCycles: 'All 3 billing cycles',
  averagePrice: 'Average price',
  rupeesPerLitre: 'Rupees per litre',
  thisCycle: 'This cycle',
  cycleOfThree: '{month} · cycle {cycle} of 3',
  allRecords: 'All records',
  sinceDate: 'Since {date}',
  totalEarned: 'Total earned',
  everySavedDay: 'Every saved day',
  daysWithMilk: 'Days with milk',
  averagePerDay: 'Average / day',
  moneyAcrossDays: 'Money across all days',
  todaysCollection: 'Today’s collection',
  tapMoneyForGraph: 'Tap money for the graph',
  milkLabel: 'Milk',
  moneyLabel: 'Money',
  pricePerLitre: 'Price / litre',
  fatLabel: 'Fat',
  clrLabel: 'CLR',
  snfLabel: 'SNF',
  entriesLabel: 'Entries',
  dayTotal: 'Day total',
  entriesForDay: 'Entries for this day',
  noMilkRecordedDay: 'No milk recorded for this day yet.',
  ofTheDay: '{pct}% of the day',
  animalLabel: 'Animal',
  sessionLabel: 'Session',
  rateLabel: 'Rate',
  amountLabel: 'Amount',

  // Daily Milk Entry
  entryTabMorning: 'Morning',
  entryTabEvening: 'Evening',
  entryAddMilk: 'Add milk entry',
  entryEditMilk: 'Edit entry',
  entryFat: 'Fat %',
  entryClr: 'CLR',
  entryLitres: 'Litres (L)',
  entryMilkType: 'Milk type',
  entryBatchLabel: 'Batch label',
  entryNotes: 'Notes',
  entrySaveBtn: 'Save entry',
  entryUpdateBtn: 'Update entry',
  entrySavedToast: 'Entry saved.',
  entryNoRateError: 'No rate is set for this farm and milk type. Add its rate chart in Settings → Rate Chart first.',
  entryFillRequired: 'Enter litres, fat, and lactometer reading, then save.',
  entryDeleteConfirm: 'Delete this entry?',
  entryNoEntriesYet: 'No entries for this session yet.',

  // Records & Billing
  tabTenDayBill: '10-day bill',
  tabDailyRecords: 'Daily records',
  tabMonthlyTotal: 'Monthly total',
  printBill: 'Print bill',
  totalMilk: 'Total milk',
  amountTitle: 'Amount',
  monthlyCollection: 'Monthly collection',
  monthlyCollectionSub: 'Milk, collection days, and revenue by month.',
  totalRevenue: 'Total Revenue',
  avgRevenuePerDay: 'Average Revenue / Day',
  allMonthsRevenue: 'All months revenue',
  noCollectionData: 'No collection data yet.',
  daysCol: 'Days',
  avgFat: 'Avg fat',
  avgRate: 'Avg rate',

  // Production / Cow Management
  prodEmptyTitle: 'No cows added yet!',
  prodEmptySubtitle: 'Register your first cow to unlock daily morning & evening milk entry, production charts, and individual cow tracking.',
  prodEmptyHint: 'No dummy or placeholder data is shown. Only records for your registered cows appear here.',
  addYourFirstCow: 'Add Your First Cow',
  addCowTitle: 'Add a Cow',
  addCowSubtitle: 'Enter a unique cow tag or name (for example: G1, Ganga, Kamdhenu). Once saved, production tracking unlocks automatically.',
  cowNameInputLabel: 'Cow ID / Name',
  cowNamePlaceholder: 'e.g. G1, Ganga',
  saveCowBtn: 'Save Cow',
  addingCow: 'Adding…',
  cowAddedSuccess: '{name} was added.',
  cowDuplicateError: 'This cow is already added.',
  cowNameRequired: 'Please enter a cow name or tag.',
  cowDeleteTitle: 'Delete cow {name}?',
  cowDeleteConfirm: 'This will remove {name} and all its milk production records from this farm. This cannot be undone.',
  cowDeleteLastWarning: 'Since this is your last cow, Production will return to the empty state until you add a cow again.',
  cowDeletedSuccess: '{name} was deleted.',
  cowsRegisteredCount: '{count} registered',
  tabDailyCollection: 'Daily Collection',
  tabHistoryTotals: 'History & Totals',
  dailyLogging: 'Daily Logging',
  cowMilkEntryForm: 'Cow Milk Entry Form',
  addCow: 'Add Cow',
  collectionDate: 'Collection Date',
  tapToChange: 'Tap to change',
  alreadyEnteredBanner: '{session} entries already exist for this date ({count} cows). Tap a quantity below to edit, or delete to remove.',
  enterLitresForAllCows: 'Enter {session} litres for all cows',
  editCowSessionEntry: 'Edit {cow} {session} entry',
  fillRowsHint: 'Fill any rows, then save together',
  savedBadge: 'Saved',
  donePlaceholder: 'Done',
  saveAllEntries: 'Save All Entries',
  updateMilkRecord: 'Update Milk Record',
  entryRecordedFor: 'Entry will be recorded for {date} ({session}).',
  dailyCowCollectionHeading: 'Daily Cow Collection',
  morningMilk: 'Morning Milk',
  eveningMilk: 'Evening Milk',
  dayGrandTotal: 'Total Milk',
  morningPlusEvening: 'Morning + Evening',
  dailyAvgPerCow: 'Avg per Cow',
  dayTotalDivCows: 'Day total ÷ cows milked',
  cowsMilked: 'Cows Milked',
  activeCowsOnDate: 'Recorded on this date',
  cowGroupCol: 'Cow',
  morningMilkCol: 'Morning (L)',
  eveningMilkCol: 'Evening (L)',
  dayTotalCol: 'Day Total (L)',
  statusCol: 'Status',
  quickActionCol: 'Actions',
  bothMilked: 'Both Milked',
  amOnly: 'AM Only',
  pmOnly: 'PM Only',
  pending: 'Pending',
  addAM: 'Add AM',
  addPM: 'Add PM',
  enterMilk: 'Enter Milk',
  allCowsDayTotal: 'All Cows Total',
  allCowsLifetime: 'All Cows — Lifetime',
  selectCowLabel: 'Select cow',
  milkCollectionTrend: 'Milk Collection Trend',
  allTime: 'All time',
  graphPeriod: 'Graph period',
  graphType: 'Graph type',
  lineGraph: 'Line graph',
  barGraph: 'Bar graph',
  highestDaily: 'Highest daily',
  lowestDaily: 'Lowest daily',
  avgDaily: 'Average daily',
  noRecordsPeriod: 'No production records for this period yet.',
  dayByDayHistory: 'Day-by-Day Production History',
  selectMonth: 'Select Month',
  monthTotal: 'Month Total',
  loadErrorPrefix: 'Could not load cows from the server:',
  deleteRecordConfirm: 'Delete this {session} record?',
  recordDeleted: 'Record deleted.',

  // Cattle Hub
  cattleEmptyTitle: 'No cows added yet!',
  cattleEmptySubtitle: 'Add your first cow to start tracking breeding, pregnancy, health, and calf records.',
  calfEmptyNoCowsNote: 'Add a cow first before registering calves.',

  // Expenses / Inventory / Reports
  addInventoryItem: 'Add inventory item',
  recordSale: 'Record a sale',
  savedToFarmHint: 'Records are saved to the signed-in farm.',
  itemName: 'Item name',
  category: 'Category',
  quantity: 'Quantity',
  unit: 'Unit',
  reorderBelow: 'Reorder below',
  saveItem: 'Save item',
  noInventoryYet: 'No inventory items added yet.',
  farmReports: 'Farm reports',
  farmReportsSub: 'Monthly milk collection, recorded expenses, and cattle overview.',
  reportMonth: 'Report month',
  milkCollected: 'Milk collected',
  milkValue: 'Milk value',
  recordedExpenses: 'Recorded expenses',
  netMilkValue: 'Net milk value',
  dailyMilkCollection: 'Daily milk collection',
  noMilkMonth: 'No milk collection records for this month.',
  cattleOverview: 'Cattle overview',
  cowsLabel: 'Cows',
  activeCalves: 'Active calves',
  cowMilkThisMonth: 'Cow milk this month',
  expenseSummary: 'Expense summary',
  exportCsv: 'CSV',
  allCowsFarm: 'All Cows / Farm',

  // Settings
  settingsSectionNav: 'Settings sections',
  settingsSubtitleFull: 'Configure language, profile, farm details, registered cows, pricing, and account.',
  settingsTabLanguage: 'Language Preferences',
  settingsTabLanguageDesc: 'Choose English or Hindi',
  settingsTabProfile: 'Profile Settings',
  settingsTabProfileDesc: 'Name & password',
  settingsTabFarm: 'Farm Details',
  settingsTabFarmDesc: 'Farm info & breeding',
  settingsTabCows: 'Cow Management',
  settingsTabCowsDesc: 'Add or remove cows',
  settingsTabRate: 'Rate Settings',
  settingsTabRateDesc: 'Pricing formula',
  settingsTabChart: 'Rate Chart',
  settingsTabChartDesc: 'Fat / CLR matrix',
  settingsTabStaff: 'Staff Management',
  settingsTabStaffDesc: 'Team & permissions',
  settingsTabAccount: 'Account Settings',
  settingsTabAccountDesc: 'Sync, connection & logout',

  // Language Card
  langCardTitle: 'Language Preferences',
  langCardDesc: 'Choose the display language for navigation, buttons, forms, dashboard, and settings. Changes apply immediately.',
  langActiveBadge: 'Selected',
  langApplyNote: 'Your preference is saved to your account so you don’t have to pick it again on future logins.',

  // Profile Card
  profileCardTitle: 'Profile Settings',
  profileCardDesc: 'Update your personal display name and view your account role.',
  profileDisplayName: 'Display name',
  profileDisplayNamePlaceholder: 'Enter your full name',
  profileEmailLabel: 'Email / Username',
  profileRoleLabel: 'Role',
  profileSaveBtn: 'Save Profile',
  profileSavedSuccess: 'Profile updated successfully.',
  profileSaveError: 'Could not update profile.',
  passwordCardTitle: 'Change Password',
  passwordCardDesc: 'Use a strong password with at least 6 characters.',
  confirmPasswordLabel: 'Confirm new password',
  passwordMismatchError: 'Passwords do not match.',
  passwordMinError: 'Password must be at least 6 characters.',
  passwordSavedSuccess: 'Password updated successfully.',

  // Farm Details Card
  farmCardTitle: 'Farm Details',
  farmCardDesc: 'Keep your dairy farm name, location, and contact details up to date.',
  farmDairyName: 'Dairy / Bill header name',
  farmCenterCode: 'Center code',
  farmFarmerName: 'Owner / Farmer name',
  farmContactPhone: 'Contact phone',
  farmLocation: 'Location / Address',
  farmDetailsSaved: 'Farm details saved successfully.',
  pregnancyCheckTitle: 'Pregnancy Check Reminder',
  pregnancyCheckDesc: 'Set how many days after AI the pregnancy diagnosis check is due.',
  checkAfterDays: 'Check after (days)',
  pregnancyRangeError: 'Enter a whole number from 1 to 365.',
  saveSettingsBtn: 'Save Settings',
  settingsSaved: 'Settings saved.',
  settingsSaveError: 'Could not save settings. Check the connection and try again.',

  // Cow Management Card
  cowMgmtTitle: 'Cow Management',
  cowMgmtDesc: 'Add new cows or remove cows that are no longer on your farm. Changes immediately update the Production section.',
  cowMgmtEmptyTitle: 'No cows added yet!',
  cowMgmtEmptyDesc: 'Add your first cow above to unlock daily milk production tracking and cattle management.',
  cowMgmtGoToProduction: 'Go to Production',
  cowMgmtTotalLabel: 'Registered cows',

  // Rate Chart Card
  rateChartCardTitle: 'Cow and Buffalo Rate Charts',
  rateChartCardDesc: 'Open the chart editor to enter rates cell by cell or import a rate chart image. Review imported rates before saving them to this farm.',
  openRateChartEditor: 'Open Rate Chart Editor',

  // Account Card
  accountCardTitle: 'Account Settings',
  accountCardDesc: 'Review your connection status, sync offline entries, and manage your session.',
  accountStatusLabel: 'Account status',
  accountDbLabel: 'Database connection',
  accountSyncTitle: 'Data Sync & Refresh',
  accountSyncDesc: 'Sync any pending local entries to the cloud and reload the latest farm data.',
  accountSyncBtn: 'Sync & Refresh',
  accountSyncing: 'Syncing…',
  accountSyncSuccess: 'Synced {count} entries and refreshed data.',
  accountSupabaseBtn: 'Cloud Connection',
  accountLogoutTitle: 'Sign out',
  accountLogoutDesc: 'Sign out of DairyFlow on this device. Your saved data and language preference remain safe.',
  accountLogoutBtn: 'Log out',
  accountLogoutConfirm: 'Are you sure you want to log out?',
};

const hi: Translations = {
  appName: 'DairyFlow',
  loading: 'लोड हो रहा है…',
  save: 'सहेजें',
  saving: 'सहेजा जा रहा है…',
  saved: 'सहेजा गया',
  cancel: 'रद्द करें',
  close: 'बंद करें',
  delete: 'हटाएँ',
  deleting: 'हटाया जा रहा है…',
  edit: 'बदलें',
  add: 'जोड़ें',
  back: 'वापस',
  retry: 'फिर से कोशिश करें',
  refresh: 'रीफ्रेश',
  today: 'आज',
  all: 'सभी',
  yes: 'हाँ',
  no: 'नहीं',
  confirm: 'पुष्टि करें',
  continueBtn: 'जारी रखें',
  search: 'खोजें',
  status: 'स्थिति',
  actions: 'कार्रवाई',
  date: 'तारीख',
  month: 'महीना',
  total: 'कुल',
  average: 'औसत',
  morning: 'सुबह',
  evening: 'शाम',
  cow: 'गाय',
  buffalo: 'भैंस',
  litres: 'ली.',
  logout: 'लॉग आउट',
  admin: 'एडमिन',
  staff: 'स्टाफ',
  connected: 'जुड़ा हुआ',
  notConnected: 'नहीं जुड़ा',
  errorGeneric: 'कुछ गलत हो गया। कृपया फिर से कोशिश करें।',
  connectionError: 'अपना कनेक्शन जाँचें और फिर से कोशिश करें।',
  more: 'और',
  menu: 'मेनू',
  rateAndPricing: 'रेट और कीमत',
  rateChart: 'रेट चार्ट',
  rateSettings: 'रेट सेटिंग्स',
  footerTagline: 'दूध, रेट और बिल एक ही जगह',
  optional: 'वैकल्पिक',
  required: 'आवश्यक',
  active: 'सक्रिय',
  inactive: 'निष्क्रिय',
  days: 'दिन',
  day: 'दिन',
  records: 'रिकॉर्ड',

  // Language
  langEnglish: 'English',
  langHindi: 'हिन्दी',
  langEnglishNative: 'English',
  langHindiNative: 'हिन्दी',
  langModalTitle: 'अपनी पसंदीदा भाषा चुनें',
  langModalSubtitle: 'चुनें कि आप DairyFlow ऐप किस भाषा में उपयोग करना चाहते हैं।',
  langModalHint: 'You can change your language anytime from Settings.',
  langEnglishDesc: 'Menus, forms, dashboard, reports & settings in English',
  langHindiDesc: 'मेनू, फॉर्म, डैशबोर्ड, रिपोर्ट और सेटिंग्स हिन्दी में',
  langChangeLaterNote: 'आप सेटिंग्स से कभी भी अपनी भाषा बदल सकते हैं।',
  langSavedMessage: 'भाषा की पसंद सहेजी गई।',
  langSaveError: 'ब्राउज़र में सहेजी गई। खाते में सिंक नहीं हो सकी।',

  // Login
  loginTagline: 'मल्टी-डेयरी फार्म प्रबंधन',
  loginHeading: 'अपने खाते में लॉग इन करें',
  registerHeading: 'अपना डेयरी फार्म रजिस्टर करें',
  resetHeading: 'अपना पासवर्ड रीसेट करें',
  recoveryHeading: 'नया पासवर्ड सेट करें',
  farmDetailsBox: 'फार्म का विवरण',
  farmNameLabel: 'फार्म का नाम',
  farmNamePlaceholder: 'उदा. ग्रीन वैली डेयरी',
  locationLabel: 'पता / स्थान',
  locationPlaceholder: 'गाँव, शहर या पता',
  farmPhoneLabel: 'फार्म संपर्क नंबर',
  farmPhonePlaceholder: 'फोन नंबर',
  emailOrUsernameLabel: 'यूज़रनेम या ईमेल',
  emailLabel: 'Gmail / ईमेल',
  yourNameLabel: 'आपका नाम',
  yourNamePlaceholder: 'अपना नाम लिखें',
  passwordLabel: 'पासवर्ड',
  newPasswordLabel: 'नया पासवर्ड',
  pleaseWait: 'कृपया प्रतीक्षा करें…',
  loginBtn: 'लॉग इन',
  createFarmBtn: 'फार्म खाता बनाएँ',
  sendResetBtn: 'रीसेट लिंक भेजें',
  updatePasswordBtn: 'पासवर्ड अपडेट करें',
  forgotPassword: 'पासवर्ड भूल गए?',
  backToLogin: 'लॉग इन पर वापस जाएँ',
  alreadyHaveAccount: 'पहले से खाता है? लॉग इन करें',
  registerFarmLink: 'नया डेयरी फार्म रजिस्टर करें',
  supabaseSettingsLink: 'कनेक्शन सेटिंग्स',
  connectSupabaseFirst: 'सर्वर से कनेक्शन उपलब्ध नहीं है। कृपया थोड़ी देर बाद प्रयास करें।',
  staffResetError: 'स्टाफ पासवर्ड रीसेट करने के लिए फार्म एडमिन से संपर्क करें।',
  resetSentNotice: 'यदि इस ईमेल का खाता मौजूद है, तो रीसेट लिंक भेज दिया गया है।',
  signupSuccessNotice: 'खाता बन गया। ईमेल सत्यापित करें और लॉग इन करके फार्म सेटअप पूरा करें।',
  rateLimitError: 'साइन अप पर अस्थायी सीमा है। कृपया थोड़ी देर बाद फिर प्रयास करें।',
  passwordUpdatedNotice: 'पासवर्ड अपडेट हो गया। अब आप अपने फार्म में आगे बढ़ सकते हैं।',
  loginFailedError: 'लॉग इन विफल रहा। कनेक्शन जाँचें और फिर कोशिश करें।',

  // Farm Setup
  farmSetupEyebrow: 'DairyFlow सेटअप',
  farmSetupTitle: 'अपना डेयरी फार्म बनाएँ',
  farmSetupSubtitle: 'आपका खाता फार्म एडमिन होगा। रजिस्ट्रेशन पूरा करने के लिए फार्म विवरण भरें।',
  creatingFarm: 'बनाया जा रहा है…',
  createFarmAction: 'फार्म बनाएँ',
  farmDeactivatedTitle: 'फार्म एक्सेस निष्क्रिय है',
  farmDeactivatedDesc: 'अपना एक्सेस फिर से चालू कराने के लिए {farm} के एडमिन से संपर्क करें।',
  noAccessTitle: 'कोई फार्म एक्सेस नहीं दिया गया',
  noAccessDesc: 'आवश्यक सेक्शन की अनुमति के लिए {farm} के एडमिन से संपर्क करें।',
  farmLoadErrorTitle: 'फार्म एक्सेस लोड नहीं हो सका',
  farmLoadErrorHint: 'कृपया मल्टी-डेयरी डेटाबेस माइग्रेशन लागू करें और पेज रीफ्रेश करें।',

  // Header
  todaysMilkDesk: 'आज का दूध डेस्क',
  centerLabel: 'केंद्र',
  tenDayBill: '10-दिन बिल',
  refreshData: 'डेटा रीफ्रेश करें',

  // Nav
  navHome: 'होम',
  navSell: 'बिक्री',
  navProduction: 'उत्पादन',
  navCattle: 'पशु',
  navBills: 'बिल',
  navBillsRecords: 'बिल और रिकॉर्ड',
  navExpensesProfit: 'खर्च और लाभ',
  navExpenses: 'खर्च',
  navInventory: 'इन्वेंटरी',
  navReport: 'रिपोर्ट',
  navSettings: 'सेटिंग्स',
  navBackToCattle: 'पशु सेक्शन पर वापस',
  navCow: 'गाय',
  navCalves: 'बछड़े',

  // Pages
  pageOverviewTitle: 'ओवरव्यू',
  pageOverviewSub: 'आज का दूध, इस महीने का हिसाब और हर आँकड़े का ग्राफ।',
  pageDailyEntryTitle: 'दैनिक दूध एंट्री',
  pageDailyEntrySub: 'लीटर, फैट और CLR लिखें। कीमत अपने आप निकल जाएगी।',
  pageRecordsTitle: 'बिल और रिकॉर्ड',
  pageRecordsSub: '10-दिन का बिल, रोज़ का रिकॉर्ड और मासिक कुल।',
  pageProductionTitle: 'उत्पादन',
  pageProductionSub: 'हर गाय का सुबह-शाम का दूध, कुल योग और ट्रेंड।',
  pageCalvesTitle: 'पशु',
  pageCalvesSub: 'गाय और बछड़ों का प्रबंधन करें।',
  pageCowHealthTitle: 'गाय',
  pageCowHealthSub: 'प्रजनन, गर्भावस्था और स्वास्थ्य रिकॉर्ड।',
  pageExpensesTitle: 'खर्च और लाभ',
  pageExpensesSub: 'चारा, दवाई और डेयरी खर्च के साथ कुल कमाई और शुद्ध लाभ।',
  pageInventoryTitle: 'इन्वेंटरी',
  pageInventorySub: 'फार्म का सामान और स्टॉक स्तर ट्रैक करें।',
  pageReportTitle: 'रिपोर्ट',
  pageReportSub: 'मासिक दूध संग्रह, खर्च और पशु सारांश।',
  pageSettingsTitle: 'सेटिंग्स',
  pageSettingsSub: 'भाषा, प्रोफ़ाइल, फार्म विवरण, गाय, रेट और खाता प्रबंधन।',

  // Overview
  quickActions: 'त्वरित विकल्प',
  milkEntryShortcut: 'दूध एंट्री',
  cowMilkShortcut: 'उत्पादन',
  billsShortcut: 'बिल',
  monthMilk: 'महीने का दूध',
  daysRecorded: '{count} दिन दर्ज',
  monthMoney: 'महीने की रकम',
  allThreeCycles: 'तीनों बिलिंग चक्र',
  averagePrice: 'औसत कीमत',
  rupeesPerLitre: 'रुपये प्रति लीटर',
  thisCycle: 'वर्तमान चक्र',
  cycleOfThree: '{month} · चक्र {cycle} / 3',
  allRecords: 'सभी रिकॉर्ड',
  sinceDate: '{date} से अब तक',
  totalEarned: 'कुल कमाई',
  everySavedDay: 'हर सहेजे गए दिन',
  daysWithMilk: 'दूध दर्ज दिन',
  averagePerDay: 'औसत / दिन',
  moneyAcrossDays: 'सभी दिनों की औसत कमाई',
  todaysCollection: 'आज का संग्रह',
  tapMoneyForGraph: 'ग्राफ देखने के लिए रकम पर टैप करें',
  milkLabel: 'दूध',
  moneyLabel: 'रकम',
  pricePerLitre: 'कीमत / लीटर',
  fatLabel: 'फैट',
  clrLabel: 'CLR',
  snfLabel: 'SNF',
  entriesLabel: 'एंट्री',
  dayTotal: 'दिन का कुल',
  entriesForDay: 'इस दिन की एंट्री',
  noMilkRecordedDay: 'इस दिन के लिए अभी कोई दूध दर्ज नहीं है।',
  ofTheDay: 'दिन का {pct}%',
  animalLabel: 'पशु',
  sessionLabel: 'शिफ्ट',
  rateLabel: 'रेट',
  amountLabel: 'रकम',

  // Daily Milk Entry
  entryTabMorning: 'सुबह',
  entryTabEvening: 'शाम',
  entryAddMilk: 'दूध एंट्री जोड़ें',
  entryEditMilk: 'एंट्री बदलें',
  entryFat: 'फैट %',
  entryClr: 'CLR',
  entryLitres: 'लीटर (L)',
  entryMilkType: 'दूध का प्रकार',
  entryBatchLabel: 'बैच नाम',
  entryNotes: 'नोट्स',
  entrySaveBtn: 'एंट्री सहेजें',
  entryUpdateBtn: 'एंट्री अपडेट करें',
  entrySavedToast: 'एंट्री सहेजी गई।',
  entryNoRateError: 'इस फार्म और दूध प्रकार के लिए रेट चार्ट नहीं मिला। पहले सेटिंग्स → रेट चार्ट में रेट जोड़ें।',
  entryFillRequired: 'लीटर, फैट और CLR लिखें, फिर सहेजें।',
  entryDeleteConfirm: 'क्या आप यह एंट्री हटाना चाहते हैं?',
  entryNoEntriesYet: 'इस शिफ्ट के लिए अभी कोई एंट्री नहीं है।',

  // Records & Billing
  tabTenDayBill: '10-दिन बिल',
  tabDailyRecords: 'दैनिक रिकॉर्ड',
  tabMonthlyTotal: 'मासिक कुल',
  printBill: 'बिल प्रिंट करें',
  totalMilk: 'कुल दूध',
  amountTitle: 'रकम',
  monthlyCollection: 'मासिक संग्रह',
  monthlyCollectionSub: 'महीने के अनुसार दूध, दिन और कुल कमाई।',
  totalRevenue: 'कुल कमाई',
  avgRevenuePerDay: 'औसत कमाई / दिन',
  allMonthsRevenue: 'सभी महीनों की कुल कमाई',
  noCollectionData: 'अभी तक कोई संग्रह डेटा नहीं है।',
  daysCol: 'दिन',
  avgFat: 'औसत फैट',
  avgRate: 'औसत रेट',

  // Production / Cow Management
  prodEmptyTitle: 'अभी तक कोई गाय नहीं जोड़ी गई है!',
  prodEmptySubtitle: 'दैनिक सुबह-शाम की दूध एंट्री, उत्पादन चार्ट और हर गाय का रिकॉर्ड शुरू करने के लिए अपनी पहली गाय जोड़ें।',
  prodEmptyHint: 'कोई डमी या नकली डेटा नहीं दिखाया जाता। यहाँ केवल आपकी रजिस्टर्ड गायों का डेटा दिखाई देगा।',
  addYourFirstCow: 'अपनी पहली गाय जोड़ें',
  addCowTitle: 'नई गाय जोड़ें',
  addCowSubtitle: 'गाय का यूनिक टैग या नाम लिखें (जैसे: G1, गंगा, कामधेनु)। सहेजने के तुरंत बाद उत्पादन डैशबोर्ड खुल जाएगा।',
  cowNameInputLabel: 'गाय ID / नाम',
  cowNamePlaceholder: 'उदा. G1, गंगा',
  saveCowBtn: 'गाय सहेजें',
  addingCow: 'जोड़ा जा रहा है…',
  cowAddedSuccess: '{name} को जोड़ दिया गया है।',
  cowDuplicateError: 'यह गाय पहले से जोड़ी गई है।',
  cowNameRequired: 'कृपया गाय का नाम या टैग लिखें।',
  cowDeleteTitle: '{name} को हटाएँ?',
  cowDeleteConfirm: 'इससे {name} और उसके सभी दूध उत्पादन रिकॉर्ड हट जाएँगे। यह क्रिया वापस नहीं ली जा सकती।',
  cowDeleteLastWarning: 'यह आपकी आखिरी गाय है। इसे हटाने पर उत्पादन सेक्शन फिर से खाली अवस्था में आ जाएगा।',
  cowDeletedSuccess: '{name} को हटा दिया गया।',
  cowsRegisteredCount: '{count} गाय दर्ज',
  tabDailyCollection: 'दैनिक संग्रह',
  tabHistoryTotals: 'इतिहास और कुल',
  dailyLogging: 'दैनिक लॉगिंग',
  cowMilkEntryForm: 'गाय दूध एंट्री फॉर्म',
  addCow: 'गाय जोड़ें',
  collectionDate: 'संग्रह तारीख',
  tapToChange: 'बदलने के लिए टैप करें',
  alreadyEnteredBanner: 'इस तारीख की {session} एंट्री पहले से दर्ज है ({count} गाय)। बदलने के लिए नीचे मात्रा पर टैप करें, या हटाने के लिए डिलीट दबाएँ।',
  enterLitresForAllCows: 'सभी गायों का {session} का दूध (लीटर में) लिखें',
  editCowSessionEntry: '{cow} की {session} एंट्री बदलें',
  fillRowsHint: 'जितनी गायों की मात्रा भरनी हो भरें और एक साथ सहेजें',
  savedBadge: 'दर्ज',
  donePlaceholder: 'हो गया',
  saveAllEntries: 'सभी एंट्री सहेजें',
  updateMilkRecord: 'रिकॉर्ड अपडेट करें',
  entryRecordedFor: 'एंट्री {date} ({session}) के लिए दर्ज होगी।',
  dailyCowCollectionHeading: 'दैनिक गाय दूध संग्रह',
  morningMilk: 'सुबह का दूध',
  eveningMilk: 'शाम का दूध',
  dayGrandTotal: 'कुल दूध',
  morningPlusEvening: 'सुबह + शाम का योग',
  dailyAvgPerCow: 'औसत प्रति गाय',
  dayTotalDivCows: 'दिन का कुल ÷ दूध देने वाली गाय',
  cowsMilked: 'दूध दर्ज गायें',
  activeCowsOnDate: 'इस तारीख पर दर्ज',
  cowGroupCol: 'गाय',
  morningMilkCol: 'सुबह (ली.)',
  eveningMilkCol: 'शाम (ली.)',
  dayTotalCol: 'दिन कुल (ली.)',
  statusCol: 'स्थिति',
  quickActionCol: 'कार्रवाई',
  bothMilked: 'दोनों शिफ्ट दर्ज',
  amOnly: 'केवल सुबह',
  pmOnly: 'केवल शाम',
  pending: 'बाकी',
  addAM: 'सुबह जोड़ें',
  addPM: 'शाम जोड़ें',
  enterMilk: 'दूध दर्ज करें',
  allCowsDayTotal: 'सभी गायों का कुल',
  allCowsLifetime: 'सभी गायें — कुल जीवनकाल',
  selectCowLabel: 'गाय चुनें',
  milkCollectionTrend: 'दूध उत्पादन ट्रेंड',
  allTime: 'संपूर्ण समय',
  graphPeriod: 'ग्राफ अवधि',
  graphType: 'ग्राफ प्रकार',
  lineGraph: 'लाइन ग्राफ',
  barGraph: 'बार ग्राफ',
  highestDaily: 'सबसे ज़्यादा (एक दिन)',
  lowestDaily: 'सबसे कम (एक दिन)',
  avgDaily: 'औसत दैनिक',
  noRecordsPeriod: 'इस अवधि के लिए अभी कोई उत्पादन रिकॉर्ड नहीं है।',
  dayByDayHistory: 'दिन-प्रतिदिन उत्पादन इतिहास',
  selectMonth: 'महीना चुनें',
  monthTotal: 'महीने का कुल',
  loadErrorPrefix: 'सर्वर से गायें लोड नहीं हो सकीं:',
  deleteRecordConfirm: 'क्या यह {session} रिकॉर्ड हटाना है?',
  recordDeleted: 'रिकॉर्ड हटा दिया गया।',

  // Cattle Hub
  cattleEmptyTitle: 'अभी तक कोई गाय नहीं जोड़ी गई है!',
  cattleEmptySubtitle: 'प्रजनन, गर्भावस्था, स्वास्थ्य और बछड़ों का रिकॉर्ड रखने के लिए पहले अपनी पहली गाय जोड़ें।',
  calfEmptyNoCowsNote: 'बछड़ा जोड़ने से पहले कम से कम एक गाय जोड़ें।',

  // Expenses / Inventory / Reports
  addInventoryItem: 'इन्वेंटरी आइटम जोड़ें',
  recordSale: 'बिक्री दर्ज करें',
  savedToFarmHint: 'रिकॉर्ड आपके लॉग-इन फार्म में सहेजे जाते हैं।',
  itemName: 'आइटम का नाम',
  category: 'श्रेणी',
  quantity: 'मात्रा',
  unit: 'इकाई',
  reorderBelow: 'न्यूनतम स्टॉक',
  saveItem: 'आइटम सहेजें',
  noInventoryYet: 'अभी तक कोई इन्वेंटरी आइटम नहीं जोड़ा गया है।',
  farmReports: 'फार्म रिपोर्ट',
  farmReportsSub: 'मासिक दूध संग्रह, खर्च और पशु ओवरव्यू।',
  reportMonth: 'रिपोर्ट महीना',
  milkCollected: 'कुल संग्रहित दूध',
  milkValue: 'दूध की कीमत',
  recordedExpenses: 'दर्ज खर्च',
  netMilkValue: 'शुद्ध दूध मूल्य',
  dailyMilkCollection: 'दैनिक दूध संग्रह',
  noMilkMonth: 'इस महीने के लिए कोई दूध रिकॉर्ड नहीं है।',
  cattleOverview: 'पशु ओवरव्यू',
  cowsLabel: 'गायें',
  activeCalves: 'सक्रिय बछड़े',
  cowMilkThisMonth: 'इस महीने गाय का दूध',
  expenseSummary: 'खर्च सारांश',
  exportCsv: 'CSV',
  allCowsFarm: 'सभी गायें / फार्म',

  // Settings
  settingsSectionNav: 'सेटिंग्स अनुभाग',
  settingsSubtitleFull: 'भाषा, प्रोफ़ाइल, फार्म विवरण, गाय प्रबंधन, रेट और खाते को व्यवस्थित करें।',
  settingsTabLanguage: 'भाषा प्राथमिकताएँ',
  settingsTabLanguageDesc: 'हिन्दी या अंग्रेज़ी चुनें',
  settingsTabProfile: 'प्रोफ़ाइल सेटिंग्स',
  settingsTabProfileDesc: 'नाम और पासवर्ड',
  settingsTabFarm: 'फार्म विवरण',
  settingsTabFarmDesc: 'फार्म जानकारी व प्रजनन',
  settingsTabCows: 'गाय प्रबंधन',
  settingsTabCowsDesc: 'गाय जोड़ें या हटाएँ',
  settingsTabRate: 'रेट सेटिंग्स',
  settingsTabRateDesc: 'रेट फॉर्मूला',
  settingsTabChart: 'रेट चार्ट',
  settingsTabChartDesc: 'फैट / CLR चार्ट',
  settingsTabStaff: 'स्टाफ प्रबंधन',
  settingsTabStaffDesc: 'टीम और अनुमतियाँ',
  settingsTabAccount: 'खाता सेटिंग्स',
  settingsTabAccountDesc: 'सिंक, कनेक्शन व लॉग आउट',

  // Language Card
  langCardTitle: 'भाषा प्राथमिकताएँ',
  langCardDesc: 'नेविगेशन, बटन, फॉर्म, डैशबोर्ड और सेटिंग्स के लिए अपनी पसंदीदा भाषा चुनें। बदलाव तुरंत लागू होगा।',
  langActiveBadge: 'चयनित',
  langApplyNote: 'आपकी भाषा की पसंद आपके खाते में सहेजी जाती है, ताकि अगली बार लॉग इन करने पर दोबारा न चुननी पड़े।',

  // Profile Card
  profileCardTitle: 'प्रोफ़ाइल सेटिंग्स',
  profileCardDesc: 'अपना नाम अपडेट करें और अपनी भूमिका देखें।',
  profileDisplayName: 'आपका नाम',
  profileDisplayNamePlaceholder: 'अपना पूरा नाम लिखें',
  profileEmailLabel: 'ईमेल / यूज़रनेम',
  profileRoleLabel: 'भूमिका',
  profileSaveBtn: 'प्रोफ़ाइल सहेजें',
  profileSavedSuccess: 'प्रोफ़ाइल सफलतापूर्वक अपडेट हो गई।',
  profileSaveError: 'प्रोफ़ाइल अपडेट नहीं हो सकी।',
  passwordCardTitle: 'पासवर्ड बदलें',
  passwordCardDesc: 'कम से कम 6 अक्षरों का मजबूत पासवर्ड रखें।',
  confirmPasswordLabel: 'नए पासवर्ड की पुष्टि करें',
  passwordMismatchError: 'दोनों पासवर्ड मेल नहीं खा रहे हैं।',
  passwordMinError: 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।',
  passwordSavedSuccess: 'पासवर्ड सफलतापूर्वक बदल गया।',

  // Farm Details Card
  farmCardTitle: 'फार्म विवरण',
  farmCardDesc: 'अपने डेयरी फार्म का नाम, पता और संपर्क जानकारी अपडेट रखें।',
  farmDairyName: 'डेयरी / बिल शीर्षक नाम',
  farmCenterCode: 'केंद्र कोड',
  farmFarmerName: 'मालिक / किसान का नाम',
  farmContactPhone: 'संपर्क फोन',
  farmLocation: 'स्थान / पता',
  farmDetailsSaved: 'फार्म विवरण सफलतापूर्वक सहेजा गया।',
  pregnancyCheckTitle: 'गर्भ जाँच अनुस्मारक',
  pregnancyCheckDesc: 'AI के कितने दिन बाद गर्भ जाँच (PD) करनी है, यह निर्धारित करें।',
  checkAfterDays: 'कितने दिन बाद जाँच',
  pregnancyRangeError: '1 से 365 के बीच एक पूर्ण संख्या लिखें।',
  saveSettingsBtn: 'सेटिंग्स सहेजें',
  settingsSaved: 'सेटिंग्स सहेजी गईं।',
  settingsSaveError: 'सेटिंग्स सहेजी नहीं जा सकीं। कनेक्शन जाँचें और फिर प्रयास करें।',

  // Cow Management Card
  cowMgmtTitle: 'गाय प्रबंधन',
  cowMgmtDesc: 'नई गाय जोड़ें या जो गायें अब फार्म में नहीं हैं उन्हें हटाएँ। बदलाव तुरंत उत्पादन सेक्शन में दिखेगा।',
  cowMgmtEmptyTitle: 'अभी तक कोई गाय नहीं जोड़ी गई है!',
  cowMgmtEmptyDesc: 'दैनिक दूध उत्पादन और पशु प्रबंधन शुरू करने के लिए ऊपर से अपनी पहली गाय जोड़ें।',
  cowMgmtGoToProduction: 'उत्पादन सेक्शन खोलें',
  cowMgmtTotalLabel: 'कुल दर्ज गायें',

  // Rate Chart Card
  rateChartCardTitle: 'गाय और भैंस का रेट चार्ट',
  rateChartCardDesc: 'रेट चार्ट एडिटर खोलकर हर सेल में रेट लिखें या इमेज से इंपोर्ट करें। सहेजने से पहले सभी दरें जाँच लें।',
  openRateChartEditor: 'रेट चार्ट एडिटर खोलें',

  // Account Card
  accountCardTitle: 'खाता सेटिंग्स',
  accountCardDesc: 'अपना कनेक्शन स्टेटस देखें, ऑफ़लाइन डेटा सिंक करें और सेशन प्रबंधित करें।',
  accountStatusLabel: 'खाता स्थिति',
  accountDbLabel: 'डेटाबेस कनेक्शन',
  accountSyncTitle: 'डेटा सिंक और रीफ्रेश',
  accountSyncDesc: 'लंबित स्थानीय एंट्री को क्लाउड में सिंक करें और नवीनतम फार्म डेटा लोड करें।',
  accountSyncBtn: 'सिंक और रीफ्रेश',
  accountSyncing: 'सिंक हो रहा है…',
  accountSyncSuccess: '{count} एंट्री सिंक हुईं और डेटा रीफ्रेश हुआ।',
  accountSupabaseBtn: 'क्लाउड कनेक्शन',
  accountLogoutTitle: 'लॉग आउट',
  accountLogoutDesc: 'इस डिवाइस से DairyFlow से लॉग आउट करें। आपका डेटा और भाषा प्राथमिकता सुरक्षित रहेगी।',
  accountLogoutBtn: 'लॉग आउट करें',
  accountLogoutConfirm: 'क्या आप वाकई लॉग आउट करना चाहते हैं?',
};

export type TranslationKey = keyof Translations;

export const TRANSLATIONS: Record<Language, Translations> = { en, hi };

export function translate(
  lang: Language,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const dict = TRANSLATIONS[lang] ?? TRANSLATIONS.en;
  let text = dict[key] ?? TRANSLATIONS.en[key] ?? String(key);
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.split(`{${k}}`).join(String(v));
    }
  }
  return text;
}
