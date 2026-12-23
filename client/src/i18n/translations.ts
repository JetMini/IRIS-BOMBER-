/**
 * Multi-language translation dictionary for IRIS BOMBER.
 * Supports 3 languages: Thai (th), English (en), Chinese (zh).
 */

export type LanguageCode = 'th' | 'en' | 'zh';

export interface LanguageOption {
  code: LanguageCode;
  nativeName: string;
  subLabel: string;
  shortLabel: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'th', nativeName: 'ไทย', subLabel: 'ภาษาไทย (Thai)', shortLabel: 'TH' },
  { code: 'en', nativeName: 'English', subLabel: 'อังกฤษ (English)', shortLabel: 'EN' },
  { code: 'zh', nativeName: '中文', subLabel: 'จีน (Chinese)', shortLabel: 'ZH' },
];

export interface TranslationStrings {
  tagline: string;
  heroSubtitle: string;
  quickPlay: string;
  singlePlayer: string;
  multiplayer: string;
  createRoom: string;
  joinRoom: string;
  character: string;
  customize: string;
  profile: string;
  settings: string;
  login: string;
  logout: string;
  guest: string;
  account: string;
  wins: string;
  matches: string;
  backToMenu: string;

  // Settings
  settingsTitle: string;
  languageTitle: string;
  languageDesc: string;
  heroFrameTitle: string;
  heroFrameDesc: string;
  previewFrameTitle: string;
  confirmApply: string;
  cancelChooseAnother: string;
  sfxTitle: string;
  sfxDesc: string;
  enabled: string;
  muted: string;
  masterVolume: string;
  testExplosion: string;
  testPowerUp: string;
  testVictory: string;
  controlsTitle: string;
  moveKeys: string;
  placeBombKey: string;
  remoteKey: string;
  pauseKey: string;

  // Single Player Setup & Modes
  spTitle: string;
  selectMode: string;
  selectMap: string;
  randomMap: string;
  surpriseArena: string;
  aiDifficulty: string;
  diffEasy: string;
  diffNormal: string;
  diffHard: string;
  aiOpponents: string;
  fixedForMode: string;
  enableHearts: string;
  friendlyFire: string;
  teamColors: string;
  teamRedGreen: string;
  teamRedBlue: string;
  startBattle: string;
  modeSingleLabel: string;
  modeSingleDesc: string;
  modeFfa4Label: string;
  modeFfa4Desc: string;
  modeFfa8Label: string;
  modeFfa8Desc: string;
  modeTeam2v2Label: string;
  modeTeam2v2Desc: string;
  modeTeam2x4Label: string;
  modeTeam2x4Desc: string;
  modeTeam4v4Label: string;
  modeTeam4v4Desc: string;
  soloSectionTitle: string;
  teamSectionTitle: string;
  yellowTeam: string;
  xlBadge: string;

  // Multiplayer
  onlineMultiplayer: string;
  refresh: string;
  roomList: string;
  joinByCode: string;
  noActiveRooms: string;
  roomName: string;
  privatePassword: string;
  leaveBlankPublic: string;
  gameMode: string;
  arenaMap: string;
  aiBackfillDiff: string;
  fillWithBots: string;
  createAndEnterLobby: string;
  inviteRoomCode: string;
  roomPasswordOptional: string;
  optionalPlaceholder: string;
  enterPassword: string;
  leaveRoom: string;
  lobbyPlayers: string;
  roomConfig: string;
  readyUp: string;
  unready: string;
  readyStatus: string;
  waitingStatus: string;
  copied: string;
  codeLabel: string;
  startOnlineMatch: string;
  playersLabel: string;
  mapLabel: string;
  statusLabel: string;

  // Character Select & Customize
  chooseFighter: string;
  balancedStatsNote: string;
  customizeTitle: string;
  livePreview: string;
  cosmeticsVisualNote: string;
  saveLoadout: string;
  saved: string;
  slotHat: string;
  slotGlasses: string;
  slotClothing: string;
  slotShoes: string;
  slotAccessory: string;
  slotBombSkin: string;
  slotExplosionSkin: string;
  slotVictoryEffect: string;

  // Profile & Auth
  profileTitle: string;
  guestTrialMode: string;
  registeredAccount: string;
  activeFighter: string;
  unlockedCharacters: string;
  guestProgressNote: string;
  totalWins: string;
  matchesPlayed: string;
  opponentsEliminated: string;
  blocksDestroyed: string;
  accountLogin: string;
  createAccount: string;
  authSubtitle: string;
  registerTab: string;
  usernameLabel: string;
  passwordLabel: string;
  usernamePlaceholder: string;
  passwordPlaceholder: string;
  signInBtn: string;
  pleaseWait: string;
  continueGuestBtn: string;

  // Game HUD & Results
  alive: string;
  outStatus: string;
  pause: string;
  resume: string;
  exit: string;
  fighters: string;
  pausedTitle: string;
  resumeMatch: string;
  restartMatch: string;
  returnToMenu: string;
  rematch: string;
  returnToLobby: string;
  drawMatch: string;
  teamWins: string;
  playerWins: string;
  redTeam: string;
  greenTeam: string;
  blueTeam: string;
  matchDuration: string;
  controlsHeader: string;
  powerUpsHeader: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationStrings> = {
  en: {
    tagline: '1990s Arcade Bomb Battle',
    heroSubtitle: '6 Worlds • 14 Heroes • Up to 8-Player Online & Team Battles',
    quickPlay: 'PLAY (QUICK 4-PLAYER MATCH)',
    singlePlayer: 'SINGLE PLAYER',
    multiplayer: 'MULTIPLAYER',
    createRoom: 'CREATE ROOM',
    joinRoom: 'JOIN ROOM',
    character: 'CHARACTER',
    customize: 'CUSTOMIZE',
    profile: 'PROFILE',
    settings: 'SETTINGS',
    login: 'Login',
    logout: 'Logout',
    guest: 'Guest',
    account: 'Account',
    wins: 'Wins',
    matches: 'Matches',
    backToMenu: 'Back to Menu',

    settingsTitle: 'Settings',
    languageTitle: 'Game Language',
    languageDesc: 'Choose your preferred interface language (Thai / English / Chinese)',
    heroFrameTitle: 'Hero Frame',
    heroFrameDesc: 'Choose a hero showcase frame style for Main Menu and Character Select',
    previewFrameTitle: 'Hero Frame Preview',
    confirmApply: 'Confirm & Use',
    cancelChooseAnother: 'Cancel',
    sfxTitle: 'Arcade Sound Effects',
    sfxDesc: 'Bombs, explosions, pickups, and menu clicks',
    enabled: 'Enabled',
    muted: 'Muted',
    masterVolume: 'Master SFX Volume',
    testExplosion: 'Test Explosion',
    testPowerUp: 'Test Power-Up',
    testVictory: 'Test Victory',
    controlsTitle: 'Keyboard Controls',
    moveKeys: 'Move Up / Down / Left / Right',
    placeBombKey: 'Place Bomb',
    remoteKey: 'Detonate Remote Bomb',
    pauseKey: 'Pause Single-Player Match',

    spTitle: 'Create Room',
    selectMode: 'Select Game Mode',
    selectMap: 'Select Arena Map',
    randomMap: 'Random Map',
    surpriseArena: 'Surprise arena',
    aiDifficulty: 'AI Difficulty',
    diffEasy: 'Easy',
    diffNormal: 'Normal',
    diffHard: 'Hard',
    aiOpponents: 'AI Opponents',
    fixedForMode: 'Fixed for selected mode',
    enableHearts: 'Enable Extra Hearts',
    friendlyFire: 'Team Friendly Fire',
    teamColors: 'Team Colors',
    teamRedGreen: 'Red vs Green',
    teamRedBlue: 'Red vs Blue',
    startBattle: 'START BATTLE',
    modeSingleLabel: 'Single Player',
    modeSingleDesc: 'Custom bots (1 to 7 AI)',
    modeFfa4Label: '4-Player FFA',
    modeFfa4Desc: '4 fighters, last standing wins',
    modeFfa8Label: '8-Player FFA',
    modeFfa8Desc: 'Large arena chaos, 8 fighters',
    modeTeam2v2Label: 'Team 2 Players • 2 Teams',
    modeTeam2v2Desc: '2 vs 2 (4 fighters total)',
    modeTeam2x4Label: 'Team 2 Players • 4 Teams',
    modeTeam2x4Desc: '2v2v2v2 (8 fighters • Red/Green/Blue/Yellow)',
    modeTeam4v4Label: 'Team 4 Players • 2 Teams',
    modeTeam4v4Desc: '4 vs 4 (8 fighters total)',
    soloSectionTitle: 'Solo Mode (Free For All)',
    teamSectionTitle: 'Team Battle Modes',
    yellowTeam: 'Yellow Team',
    xlBadge: 'XL 8P NEW',

    onlineMultiplayer: 'Online Multiplayer',
    refresh: 'Refresh',
    roomList: 'Room List',
    joinByCode: 'Join by Code',
    noActiveRooms: 'No active rooms right now. Host the first arena!',
    roomName: 'Room Name',
    privatePassword: 'Private Password (optional)',
    leaveBlankPublic: 'Leave blank for public room',
    gameMode: 'Game Mode',
    arenaMap: 'Arena Map',
    aiBackfillDiff: 'AI Backfill Difficulty',
    fillWithBots: 'Fill empty slots with AI bots',
    createAndEnterLobby: 'Create & Enter Lobby',
    inviteRoomCode: 'Invite Room Code',
    roomPasswordOptional: 'Room Password (if private)',
    optionalPlaceholder: 'Optional',
    enterPassword: 'Enter Password',
    leaveRoom: 'Leave Room',
    lobbyPlayers: 'Lobby Players',
    roomConfig: 'Room Configuration',
    readyUp: 'Ready Up',
    unready: 'Unready',
    readyStatus: 'Ready',
    waitingStatus: 'Waiting',
    copied: 'Copied!',
    codeLabel: 'Code',
    startOnlineMatch: 'Start Online Match',
    playersLabel: 'Players',
    mapLabel: 'Map',
    statusLabel: 'Status',

    chooseFighter: 'Choose Your Fighter',
    balancedStatsNote: 'All characters feature balanced competitive stats — victory depends on skill!',
    customizeTitle: 'Character Customization',
    livePreview: 'Live Preview',
    cosmeticsVisualNote: 'Preview cosmetics before equipping. All cosmetics are purely visual with zero competitive advantage.',
    saveLoadout: 'Save Loadout',
    saved: 'Saved!',
    slotHat: 'Hats',
    slotGlasses: 'Glasses',
    slotClothing: 'Clothing',
    slotShoes: 'Shoes',
    slotAccessory: 'Accessories',
    slotBombSkin: 'Bomb Skins',
    slotExplosionSkin: 'Explosions',
    slotVictoryEffect: 'Victory FX',

    profileTitle: 'Player Profile',
    guestTrialMode: 'Guest Trial Mode',
    registeredAccount: 'Registered Account',
    activeFighter: 'Active Fighter',
    unlockedCharacters: 'Unlocked Characters',
    guestProgressNote: 'Guest progress is saved locally in this browser. Create an account to save your profile in the database!',
    totalWins: 'Total Wins',
    matchesPlayed: 'Matches Played',
    opponentsEliminated: 'Opponents Eliminated',
    blocksDestroyed: 'Blocks Destroyed',
    accountLogin: 'Account Login',
    createAccount: 'Create Account',
    authSubtitle: 'Save your cosmetics, unlocked characters, and match statistics permanently.',
    registerTab: 'Register',
    usernameLabel: 'Username',
    passwordLabel: 'Password',
    usernamePlaceholder: '3-20 letters, numbers, _ or -',
    passwordPlaceholder: 'Minimum 6 characters',
    signInBtn: 'Sign In',
    pleaseWait: 'Please wait...',
    continueGuestBtn: 'Continue in Guest Trial Mode',

    alive: 'Alive',
    outStatus: 'Out',
    pause: 'Pause',
    resume: 'Resume',
    exit: 'Exit',
    fighters: 'Fighters',
    pausedTitle: 'PAUSED',
    resumeMatch: 'Resume Match',
    restartMatch: 'Restart Match',
    returnToMenu: 'Return to Menu',
    rematch: 'Rematch',
    returnToLobby: 'Return to Lobby',
    drawMatch: 'DRAW MATCH!',
    teamWins: 'WINS!',
    playerWins: 'WINS!',
    redTeam: 'Red Team',
    greenTeam: 'Green Team',
    blueTeam: 'Blue Team',
    matchDuration: 'Match Duration',
    controlsHeader: 'CONTROLS',
    powerUpsHeader: 'POWER-UPS',
  },

  th: {
    tagline: 'เกมวางระเบิดอาร์เคดยุค 90',
    heroSubtitle: '6 แผนที่ • 14 ตัวละคร • รองรับออนไลน์สูงสุด 8 คน และโหมดทีม',
    quickPlay: 'เล่นทันที (โหมด 4 คน)',
    singlePlayer: 'เล่นคนเดียว',
    multiplayer: 'มัลติเพลเยอร์',
    createRoom: 'สร้างห้อง',
    joinRoom: 'เข้าร่วมห้อง',
    character: 'ตัวละคร',
    customize: 'แต่งตัว',
    profile: 'โปรไฟล์',
    settings: 'ตั้งค่า',
    login: 'เข้าสู่ระบบ',
    logout: 'ออกจากระบบ',
    guest: 'ทดลองเล่น',
    account: 'บัญชี',
    wins: 'ชนะ',
    matches: 'เล่นแล้ว',
    backToMenu: 'กลับเมนูหลัก',

    settingsTitle: 'ตั้งค่าเกม',
    languageTitle: 'ภาษาในเกม (Language)',
    languageDesc: 'เลือกภาษาที่ต้องการใช้งาน (ไทย / อังกฤษ / จีน)',
    heroFrameTitle: 'กรอบตัวละคร (Hero Frame)',
    heroFrameDesc: 'เลือกรูปแบบกรอบโชว์ตัวละครสำหรับหน้าเมนูหลักและหน้าเลือกตัวละคร',
    previewFrameTitle: 'ตัวอย่างเมื่อใส่กรอบตัวละคร',
    confirmApply: 'ตกลง (ใช้กรอบนี้)',
    cancelChooseAnother: 'ยกเลิก (เลือกอันใหม่)',
    sfxTitle: 'เสียงเอฟเฟกต์อาร์เคด',
    sfxDesc: 'เสียงวางระเบิด ระเบิด เก็บไอเทม และกดเมนู',
    enabled: 'เปิดเสียง',
    muted: 'ปิดเสียง',
    masterVolume: 'ระดับเสียงเอฟเฟกต์',
    testExplosion: 'ทดสอบเสียงระเบิด',
    testPowerUp: 'ทดสอบเสียงไอเทม',
    testVictory: 'ทดสอบเสียงชนะ',
    controlsTitle: 'ปุ่มควบคุมคีย์บอร์ด',
    moveKeys: 'เดิน ขึ้น / ลง / ซ้าย / ขวา',
    placeBombKey: 'วางระเบิด',
    remoteKey: 'จุดระเบิดรีโมท',
    pauseKey: 'หยุดเกมชั่วคราว',

    spTitle: 'สร้างห้องแข่งขัน',
    selectMode: 'เลือกโหมดการเล่น',
    selectMap: 'เลือกแผนที่สนามประลอง',
    randomMap: 'สุ่มแผนที่',
    surpriseArena: 'สุ่มสนามอัตโนมัติ',
    aiDifficulty: 'ระดับความยาก AI',
    diffEasy: 'ง่าย',
    diffNormal: 'ปานกลาง',
    diffHard: 'ยาก',
    aiOpponents: 'จำนวนบอท AI',
    fixedForMode: 'กำหนดอัตโนมัติตามโหมดที่เลือก',
    enableHearts: 'เปิดใช้งานหัวใจเพิ่มชีวิต',
    friendlyFire: 'เปิดยิงพวกเดียวกัน (โหมดทีม)',
    teamColors: 'สีทีมการแข่งขัน',
    teamRedGreen: 'ทีมสีแดง vs ทีมสีเขียว',
    teamRedBlue: 'ทีมสีแดง vs ทีมสีน้ำเงิน',
    startBattle: 'เริ่มการต่อสู้',
    modeSingleLabel: 'เล่นคนเดียว',
    modeSingleDesc: 'ปรับจำนวนบอทได้ 1 ถึง 7 ตัว',
    modeFfa4Label: 'เล่นคนเดียว 4 ตัว',
    modeFfa4Desc: 'ผู้เล่น 4 คน ใครรอดคนสุดท้ายชนะ',
    modeFfa8Label: 'เล่นคนเดียว 8 ตัว',
    modeFfa8Desc: 'สนามใหญ่สุดมันส์ 8 ผู้เล่น',
    modeTeam2v2Label: 'เล่นทีม 2 คน • 2 ทีม',
    modeTeam2v2Desc: '2 vs 2 (รวม 4 ตัว)',
    modeTeam2x4Label: 'เล่นทีม 2 คน • 4 ทีม',
    modeTeam2x4Desc: '4 ทีม × 2 คน (รวม 8 ตัว • แดง/เขียว/น้ำเงิน/เหลือง)',
    modeTeam4v4Label: 'เล่นทีม 4 คน • 2 ทีม',
    modeTeam4v4Desc: '4 vs 4 (รวม 8 ตัว)',
    soloSectionTitle: 'โหมดเล่นคนเดียว (Solo)',
    teamSectionTitle: 'โหมดเล่นเป็นทีม (Team Battle)',
    yellowTeam: 'ทีมสีเหลือง',
    xlBadge: 'แมพใหญ่ 8 คน (ใหม่)',

    onlineMultiplayer: 'มัลติเพลเยอร์ออนไลน์',
    refresh: 'รีเฟรช',
    roomList: 'รายการห้อง',
    joinByCode: 'ใส่รหัสเข้าห้อง',
    noActiveRooms: 'ยังไม่มีห้องที่เปิดอยู่ตอนนี้ สร้างห้องแรกเลย!',
    roomName: 'ชื่อห้อง',
    privatePassword: 'รหัสผ่านห้องส่วนตัว (ไม่บังคับ)',
    leaveBlankPublic: 'เว้นว่างไว้เพื่อเปิดเป็นห้องสาธารณะ',
    gameMode: 'โหมดการเล่น',
    arenaMap: 'แผนที่สนามประลอง',
    aiBackfillDiff: 'ระดับความยากบอท AI เติมห้อง',
    fillWithBots: 'เติมบอท AI ในช่องว่างอัตโนมัติ',
    createAndEnterLobby: 'สร้างห้องและเข้าล็อบบี้',
    inviteRoomCode: 'รหัสเชิญเข้าห้อง',
    roomPasswordOptional: 'รหัสผ่านห้อง (กรณีห้องส่วนตัว)',
    optionalPlaceholder: 'ไม่บังคับ',
    enterPassword: 'ใส่รหัสผ่าน',
    leaveRoom: 'ออกจากห้อง',
    lobbyPlayers: 'ผู้เล่นในห้อง',
    roomConfig: 'ตั้งค่าห้องแข่งขัน',
    readyUp: 'พร้อมแล้ว',
    unready: 'ยกเลิกพร้อม',
    readyStatus: 'พร้อม',
    waitingStatus: 'รออยู่',
    copied: 'คัดลอกแล้ว!',
    codeLabel: 'รหัสห้อง',
    startOnlineMatch: 'เริ่มแมตช์ออนไลน์',
    playersLabel: 'ผู้เล่น',
    mapLabel: 'แผนที่',
    statusLabel: 'สถานะ',

    chooseFighter: 'เลือกตัวละครของคุณ',
    balancedStatsNote: 'ทุกตัวละครมีค่าพลังสมดุลเท่าเทียมกัน ชัยชนะวัดกันที่ฝีมือ!',
    customizeTitle: 'ปรับแต่งตัวละคร',
    livePreview: 'ตัวอย่างแบบเรียลไทม์',
    cosmeticsVisualNote: 'ดูตัวอย่างชุดก่อนสวมใส่ ของแต่งกายทั้งหมดเพื่อความสวยงามเท่านั้น ไม่มีผลต่อความได้เปรียบ',
    saveLoadout: 'บันทึกชุดแต่งกาย',
    saved: 'บันทึกแล้ว!',
    slotHat: 'หมวก',
    slotGlasses: 'แว่นตา',
    slotClothing: 'เสื้อผ้า',
    slotShoes: 'รองเท้า',
    slotAccessory: 'เครื่องประดับ',
    slotBombSkin: 'สกินระเบิด',
    slotExplosionSkin: 'เอฟเฟกต์ระเบิด',
    slotVictoryEffect: 'ท่าฉลองชัย',

    profileTitle: 'โปรไฟล์ผู้เล่น',
    guestTrialMode: 'โหมดทดลองเล่น',
    registeredAccount: 'บัญชีสมาชิก',
    activeFighter: 'ตัวละครที่ใช้งาน',
    unlockedCharacters: 'ตัวละครที่ปลดล็อก',
    guestProgressNote: 'ข้อมูลโหมดทดลองเล่นจะเก็บไว้ในเบราว์เซอร์นี้ สมัครสมาชิกเพื่อบันทึกข้อมูลถาวรในฐานข้อมูล!',
    totalWins: 'ชนะทั้งหมด',
    matchesPlayed: 'จำนวนแมตช์ที่เล่น',
    opponentsEliminated: 'กำจัดคู่ต่อสู้',
    blocksDestroyed: 'ทำลายกล่อง',
    accountLogin: 'เข้าสู่ระบบบัญชี',
    createAccount: 'สมัครสมาชิกใหม่',
    authSubtitle: 'บันทึกชุดแต่งกาย ตัวละคร และสถิติการแข่งขันของคุณไว้ถาวร',
    registerTab: 'สมัครสมาชิก',
    usernameLabel: 'ชื่อผู้ใช้',
    passwordLabel: 'รหัสผ่าน',
    usernamePlaceholder: '3-20 ตัวอักษรภาษาอังกฤษ ตัวเลข _ หรือ -',
    passwordPlaceholder: 'อย่างน้อย 6 ตัวอักษร',
    signInBtn: 'เข้าสู่ระบบ',
    pleaseWait: 'กรุณารอสักครู่...',
    continueGuestBtn: 'เล่นต่อในโหมดทดลองเล่น',

    alive: 'รอดชีวิต',
    outStatus: 'ออกแล้ว',
    pause: 'หยุด',
    resume: 'เล่นต่อ',
    exit: 'ออก',
    fighters: 'ผู้เข้าแข่งขัน',
    pausedTitle: 'หยุดเกมชั่วคราว',
    resumeMatch: 'เล่นต่อ',
    restartMatch: 'เริ่มเกมใหม่',
    returnToMenu: 'กลับเมนูหลัก',
    rematch: 'แข่งอีกครั้ง',
    returnToLobby: 'กลับหน้าล็อบบี้',
    drawMatch: 'เสมอกัน!',
    teamWins: 'ชนะการแข่งขัน!',
    playerWins: 'เป็นผู้ชนะ!',
    redTeam: 'ทีมสีแดง',
    greenTeam: 'ทีมสีเขียว',
    blueTeam: 'ทีมสีน้ำเงิน',
    matchDuration: 'ระยะเวลาการแข่งขัน',
    controlsHeader: 'ปุ่มควบคุม',
    powerUpsHeader: 'ไอเทมเสริมพลัง',
  },

  zh: {
    tagline: '90年代经典街机炸弹对战',
    heroSubtitle: '6大地图 • 14位英雄 • 支持最多8人联机与团队对战',
    quickPlay: '快速开始 (4人乱斗)',
    singlePlayer: '单人模式',
    multiplayer: '多人联机',
    createRoom: '创建房间',
    joinRoom: '加入房间',
    character: '选择角色',
    customize: '角色装扮',
    profile: '个人资料',
    settings: '游戏设置',
    login: '登录',
    logout: '退出登录',
    guest: '游客模式',
    account: '正式账号',
    wins: '胜场',
    matches: '总场次',
    backToMenu: '返回主菜单',

    settingsTitle: '游戏设置',
    languageTitle: '语言设置 (Language)',
    languageDesc: '选择游戏界面显示语言（泰语 / 英语 / 中文）',
    heroFrameTitle: '英雄展示框',
    heroFrameDesc: '为主菜单和角色选择界面挑选英雄展示框样式',
    previewFrameTitle: '展示框效果预览',
    confirmApply: '确认使用',
    cancelChooseAnother: '取消重选',
    sfxTitle: '街机音效',
    sfxDesc: '放置炸弹、爆炸、道具拾取和菜单音效',
    enabled: '已开启',
    muted: '已静音',
    masterVolume: '主音效音量',
    testExplosion: '测试爆炸音',
    testPowerUp: '测试道具音',
    testVictory: '测试胜利音',
    controlsTitle: '键盘按键说明',
    moveKeys: '上 / 下 / 左 / 右移动',
    placeBombKey: '放置炸弹',
    remoteKey: '遥控引爆炸弹',
    pauseKey: '暂停单人比赛',

    spTitle: '创建房间',
    selectMode: '选择游戏模式',
    selectMap: '选择竞技场地图',
    randomMap: '随机地图',
    surpriseArena: '随机惊喜地图',
    aiDifficulty: 'AI 难度',
    diffEasy: '简单',
    diffNormal: '普通',
    diffHard: '困难',
    aiOpponents: 'AI 机器人数量',
    fixedForMode: '由当前模式固定人数',
    enableHearts: '启用额外生命心',
    friendlyFire: '开启队友伤害',
    teamColors: '队伍配色',
    teamRedGreen: '红队 vs 绿队',
    teamRedBlue: '红队 vs 蓝队',
    startBattle: '开始战斗',
    modeSingleLabel: '单人模式',
    modeSingleDesc: '自定义 1 至 7 个 AI 机器人',
    modeFfa4Label: '4人混战',
    modeFfa4Desc: '4人对决，最后存活者获胜',
    modeFfa8Label: '8人混战',
    modeFfa8Desc: '大型地图8人激烈混战',
    modeTeam2v2Label: '2人小队 • 2队对战',
    modeTeam2v2Desc: '2 vs 2（共4人）',
    modeTeam2x4Label: '2人小队 • 4队混战',
    modeTeam2x4Desc: '4队×2人（共8人・红/绿/蓝/黄）',
    modeTeam4v4Label: '4人小队 • 2队对战',
    modeTeam4v4Desc: '4 vs 4（共8人）',
    soloSectionTitle: '单人模式 (个人混战)',
    teamSectionTitle: '团队对战模式',
    yellowTeam: '黄队',
    xlBadge: '超大8人图 NEW',

    onlineMultiplayer: '在线多人对战',
    refresh: '刷新',
    roomList: '房间列表',
    joinByCode: '输入房间码加入',
    noActiveRooms: '当前暂无活跃房间，快来创建第一个房间吧！',
    roomName: '房间名称',
    privatePassword: '私人密码（可选）',
    leaveBlankPublic: '留空则为公开房间',
    gameMode: '游戏模式',
    arenaMap: '竞技场地图',
    aiBackfillDiff: '补位 AI 难度',
    fillWithBots: '自动用 AI 机器人填满空位',
    createAndEnterLobby: '创建并进入大厅',
    inviteRoomCode: '房间邀请码',
    roomPasswordOptional: '房间密码（如为私人房）',
    optionalPlaceholder: '可选',
    enterPassword: '输入密码',
    leaveRoom: '离开房间',
    lobbyPlayers: '大厅玩家',
    roomConfig: '房间配置',
    readyUp: '准备就绪',
    unready: '取消准备',
    readyStatus: '已准备',
    waitingStatus: '等待中',
    copied: '已复制！',
    codeLabel: '房间码',
    startOnlineMatch: '开始联机对战',
    playersLabel: '人数',
    mapLabel: '地图',
    statusLabel: '状态',

    chooseFighter: '选择你的战士',
    balancedStatsNote: '所有角色属性完全平衡，胜负全凭操作实力！',
    customizeTitle: '角色外观自定义',
    livePreview: '实时预览',
    cosmeticsVisualNote: '装备前可实时预览。所有装扮均为纯外观，无属性加成。',
    saveLoadout: '保存装扮',
    saved: '已保存！',
    slotHat: '帽子',
    slotGlasses: '眼镜',
    slotClothing: '服装',
    slotShoes: '鞋子',
    slotAccessory: '配饰',
    slotBombSkin: '炸弹皮肤',
    slotExplosionSkin: '爆炸特效',
    slotVictoryEffect: '胜利特效',

    profileTitle: '玩家资料',
    guestTrialMode: '游客体验模式',
    registeredAccount: '已注册账号',
    activeFighter: '当前出战角色',
    unlockedCharacters: '已解锁角色',
    guestProgressNote: '游客数据仅保存在本地浏览器，注册账号即可永久保存战绩！',
    totalWins: '总胜场',
    matchesPlayed: '总场次',
    opponentsEliminated: '击败对手',
    blocksDestroyed: '摧毁方块',
    accountLogin: '账号登录',
    createAccount: '注册新账号',
    authSubtitle: '永久保存你的装扮、角色与历史战绩。',
    registerTab: '注册',
    usernameLabel: '用户名',
    passwordLabel: '密码',
    usernamePlaceholder: '3-20位字母、数字、_ 或 -',
    passwordPlaceholder: '至少6位字符',
    signInBtn: '立即登录',
    pleaseWait: '请稍候...',
    continueGuestBtn: '以游客模式继续',

    alive: '存活',
    outStatus: '淘汰',
    pause: '暂停',
    resume: '继续',
    exit: '退出',
    fighters: '参赛选手',
    pausedTitle: '游戏已暂停',
    resumeMatch: '继续比赛',
    restartMatch: '重新开始',
    returnToMenu: '返回主菜单',
    rematch: '再来一局',
    returnToLobby: '返回大厅',
    drawMatch: '平局！',
    teamWins: '获胜！',
    playerWins: '获胜！',
    redTeam: '红队',
    greenTeam: '绿队',
    blueTeam: '蓝队',
    matchDuration: '比赛时长',
    controlsHeader: '操作按键',
    powerUpsHeader: '道具图鉴',
  },
};
