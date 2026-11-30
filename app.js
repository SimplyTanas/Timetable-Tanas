/**
 * Thời Gian Biểu Tanas - Mobile & Desktop App
 * Fully responsive, local & backend synced, hand-drawn sketch UI
 */

// --- Default Data with Hand-drawn Crayon Themes ---
const DEFAULT_BOARDS = [
  { id: 'b_t2', title: 'Thứ Hai', color: '#f472b6', tape: 'pink' },
  { id: 'b_t3', title: 'Thứ Ba', color: '#38bdf8', tape: 'blue' },
  { id: 'b_t4', title: 'Thứ Tư', color: '#4ade80', tape: 'mint' },
  { id: 'b_t5', title: 'Thứ Năm', color: '#fb923c', tape: 'yellow' },
  { id: 'b_t6', title: 'Thứ Sáu', color: '#c084fc', tape: 'purple' },
  { id: 'b_t7', title: 'Thứ Bảy', color: '#facc15', tape: 'yellow' },
  { id: 'b_cn', title: 'Chủ Nhật', color: '#fb7185', tape: 'pink' }
];

const DEFAULT_TASKS = [
  {
    id: 't_1',
    boardId: 'b_t2',
    title: 'Chạy bộ hít thở & Ăn sáng',
    startTime: '06:30',
    endTime: '07:30',
    category: 'Thể thao',
    priority: 'medium',
    notes: 'Uống 1 ly nước ấm và chạy bộ 20 phút',
    sketchyKey: 'runner',
    completed: true,
    createdAt: Date.now() - 100000
  },
  {
    id: 't_2',
    boardId: 'b_t2',
    title: 'Học Lập trình Web & Thiết kế giao diện',
    startTime: '08:00',
    endTime: '11:30',
    category: 'Học bài',
    priority: 'high',
    notes: 'Làm bài tập thiết kế tỷ lệ màn hình điện thoại & máy tính',
    sketchyKey: 'code',
    completed: false,
    createdAt: Date.now() - 80000
  },
  {
    id: 't_3',
    boardId: 'b_t2',
    title: 'Họp nhóm triển khai ý tưởng mới',
    startTime: '14:00',
    endTime: '15:30',
    category: 'Công việc',
    priority: 'high',
    notes: 'Thảo luận cùng đồng đội qua Google Meet',
    sketchyKey: 'briefcase',
    completed: false,
    createdAt: Date.now() - 60000
  },
  {
    id: 't_4',
    boardId: 'b_t3',
    title: 'Học Tiếng Anh - Luyện nghe Podcast',
    startTime: '08:30',
    endTime: '10:00',
    category: 'Học bài',
    priority: 'medium',
    notes: 'Ghi chép 10 từ vựng mới vào sổ tay nhỏ',
    sketchyKey: 'headphones',
    completed: false,
    createdAt: Date.now() - 50000
  },
  {
    id: 't_5',
    boardId: 'b_t3',
    title: 'Vẽ sketch & Thiết kế icon',
    startTime: '14:30',
    endTime: '16:30',
    category: 'Sáng tạo & Chill',
    priority: 'high',
    notes: 'Tô màu pastel bằng bút chì sáp',
    sketchyKey: 'palette',
    completed: false,
    createdAt: Date.now() - 40000
  },
  {
    id: 't_6',
    boardId: 'b_t4',
    title: 'Đọc truyện & Nghe nhạc Lofi thư giãn',
    startTime: '20:30',
    endTime: '21:30',
    category: 'Ăn uống & Nghỉ ngơi',
    priority: 'low',
    notes: 'Pha một tách trà hoa cúc ấm áp',
    sketchyKey: 'book',
    completed: false,
    createdAt: Date.now() - 30000
  }
];

// --- Templates ---
const TEMPLATES = {
  weekly: {
    boards: [
      { id: 'b_t2', title: 'Thứ Hai', color: '#f472b6', tape: 'pink' },
      { id: 'b_t3', title: 'Thứ Ba', color: '#38bdf8', tape: 'blue' },
      { id: 'b_t4', title: 'Thứ Tư', color: '#4ade80', tape: 'mint' },
      { id: 'b_t5', title: 'Thứ Năm', color: '#fb923c', tape: 'yellow' },
      { id: 'b_t6', title: 'Thứ Sáu', color: '#c084fc', tape: 'purple' },
      { id: 'b_t7', title: 'Thứ Bảy', color: '#facc15', tape: 'yellow' },
      { id: 'b_cn', title: 'Chủ Nhật', color: '#fb7185', tape: 'pink' }
    ],
    tasks: DEFAULT_TASKS
  },
  dayparts: {
    boards: [
      { id: 'b_sang', title: 'Buổi Sáng', color: '#f59e0b', tape: 'yellow' },
      { id: 'b_trua', title: 'Buổi Trưa', color: '#10b981', tape: 'mint' },
      { id: 'b_chieu', title: 'Buổi Chiều', color: '#0284c7', tape: 'blue' },
      { id: 'b_toi', title: 'Buổi Tối', color: '#a855f7', tape: 'purple' }
    ],
    tasks: [
      {
        id: 'dp_1',
        boardId: 'b_sang',
        title: 'Chạy bộ 25 phút & Tắm rửa',
        startTime: '06:30',
        endTime: '07:30',
        category: 'Thể thao',
        priority: 'medium',
        notes: '',
        sketchyKey: 'runner',
        completed: false,
        createdAt: Date.now()
      },
      {
        id: 'dp_2',
        boardId: 'b_sang',
        title: 'Học tập sâu & Xử lý bài vở khó nhất',
        startTime: '08:30',
        endTime: '11:30',
        category: 'Học bài',
        priority: 'high',
        notes: '',
        sketchyKey: 'rabbit',
        completed: false,
        createdAt: Date.now()
      },
      {
        id: 'dp_3',
        boardId: 'b_trua',
        title: 'Ăn trưa & Chợp mắt 20 phút',
        startTime: '12:00',
        endTime: '13:00',
        category: 'Ăn uống & Nghỉ ngơi',
        priority: 'low',
        notes: '',
        sketchyKey: 'food',
        completed: false,
        createdAt: Date.now()
      },
      {
        id: 'dp_4',
        boardId: 'b_chieu',
        title: 'Xử lý công việc & Hoàn thiện bài tập',
        startTime: '14:00',
        endTime: '17:00',
        category: 'Công việc',
        priority: 'medium',
        notes: '',
        sketchyKey: 'code',
        completed: false,
        createdAt: Date.now()
      },
      {
        id: 'dp_5',
        boardId: 'b_toi',
        title: 'Ăn tối cùng gia đình & Đọc sách',
        startTime: '19:00',
        endTime: '21:30',
        category: 'Mục tiêu quan trọng',
        priority: 'low',
        notes: 'Đọc 15 trang sách trước khi ngủ',
        sketchyKey: 'book',
        completed: false,
        createdAt: Date.now()
      }
    ]
  },
  categories: {
    boards: [
      { id: 'c_hoc', title: 'Học Bài', color: '#f472b6', tape: 'pink' },
      { id: 'c_work', title: 'Công Việc', color: '#38bdf8', tape: 'blue' },
      { id: 'c_life', title: 'Thể Thao & Sức Khỏe', color: '#4ade80', tape: 'mint' },
      { id: 'c_chill', title: 'Sở Thích & Nghỉ Ngơi', color: '#fb923c', tape: 'yellow' }
    ],
    tasks: [
      {
        id: 'cg_1',
        boardId: 'c_hoc',
        title: 'Ôn bài thi & Làm đề cương',
        startTime: '08:00',
        endTime: '10:30',
        category: 'Học bài',
        priority: 'high',
        notes: 'Ghi chú các ý quan trọng',
        sketchyKey: 'rabbit',
        completed: false,
        createdAt: Date.now()
      },
      {
        id: 'cg_2',
        boardId: 'c_chill',
        title: 'Tập đàn hoặc vẽ tranh',
        startTime: '16:00',
        endTime: '17:30',
        category: 'Sáng tạo & Chill',
        priority: 'low',
        notes: '',
        sketchyKey: 'palette',
        completed: true,
        createdAt: Date.now()
      }
    ]
  }
};

// --- Calendar & Local Date Utilities ---
const WEEKDAY_NAMES_VN = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const WEEKDAY_SHORT_VN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function getLocalDateStr(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isValidDateStr(dateStr) {
  return typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

function parseLocalDateStr(dateStr) {
  if (!isValidDateStr(dateStr)) return new Date();
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

function addDays(dateStr, delta) {
  const d = parseLocalDateStr(dateStr);
  d.setDate(d.getDate() + delta);
  return getLocalDateStr(d);
}

function addMonths(dateStr, delta) {
  const d = parseLocalDateStr(dateStr);
  const origDay = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + delta);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(origDay, maxDay));
  return getLocalDateStr(d);
}

function getWeekStartStr(dateStr = getLocalDateStr()) {
  const d = parseLocalDateStr(dateStr);
  const offsetFromMon = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offsetFromMon);
  return getLocalDateStr(d);
}

function getWeekDates(weekStartStr) {
  const start = getWeekStartStr(weekStartStr);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

function getMonthGridDates(year, monthIdx) {
  const firstStr = `${year}-${String(monthIdx + 1).padStart(2, '0')}-01`;
  const monthPrefix = firstStr.slice(0, 7);
  const gridStart = getWeekStartStr(firstStr);
  const lastDay = new Date(year, monthIdx + 1, 0);
  const gridEnd = addDays(getWeekStartStr(getLocalDateStr(lastDay)), 6);
  const cells = [];
  let cursor = gridStart;
  while (cursor <= gridEnd && cells.length < 42) {
    const dt = parseLocalDateStr(cursor);
    cells.push({
      dateStr: cursor,
      dayNum: dt.getDate(),
      dayOfWeek: dt.getDay(),
      inMonth: cursor.slice(0, 7) === monthPrefix
    });
    cursor = addDays(cursor, 1);
  }
  return cells;
}

function formatShortDateVN(dateStr, includeYear = false) {
  if (!isValidDateStr(dateStr)) return '';
  const [y, m, d] = dateStr.split('-');
  return includeYear ? `${d}/${m}/${y}` : `${d}/${m}`;
}

function formatFullDateVN(dateStr) {
  if (!isValidDateStr(dateStr)) return '';
  const dt = parseLocalDateStr(dateStr);
  return `${WEEKDAY_NAMES_VN[dt.getDay()]}, ${formatShortDateVN(dateStr, true)}`;
}

function formatWeekRangeVN(weekStartStr) {
  const start = getWeekStartStr(weekStartStr);
  const end = addDays(start, 6);
  const [sy] = start.split('-');
  const [ey] = end.split('-');
  if (sy === ey) {
    return `${formatShortDateVN(start)} – ${formatShortDateVN(end, true)}`;
  }
  return `${formatShortDateVN(start, true)} – ${formatShortDateVN(end, true)}`;
}

function formatMonthYearVN(dateStr) {
  const dt = parseLocalDateStr(dateStr);
  return `Tháng ${dt.getMonth() + 1} / ${dt.getFullYear()}`;
}

function diffDaysBetween(fromStr, toStr) {
  const a = parseLocalDateStr(fromStr).getTime();
  const b = parseLocalDateStr(toStr).getTime();
  return Math.round((b - a) / 86400000);
}

// --- Application State ---
let state = {
  boards: [],
  tasks: [],
  history: { version: 1 },
  viewMode: 'week',      // 'day' | 'week' | 'month' — default on open is always 'week'
  cursorDate: getLocalDateStr(),
  layout: 'columns',     // 'columns', 'grid'
  filterStatus: 'all',   // 'all', 'pending', 'completed'
  searchQuery: '',
  activeMobileBoardId: null,
  draggedTaskId: null,
  dragSourceDateStr: null,
  hideStickers: false
};

function isMobileViewport() {
  return window.innerWidth < 768;
}

function findTodayBoardId(dateStr = state.cursorDate || getLocalDateStr()) {
  const targetDay = parseLocalDateStr(dateStr).getDay();
  const matchedBoard = state.boards.find(b => isBoardMatchingDay(b.title, targetDay));
  return matchedBoard?.id || state.boards[0]?.id || null;
}

function syncMobileStickyOffset() {
  const header = document.getElementById('app-header');
  const mobileTabs = document.getElementById('mobile-tabs-container');
  if (!header || !mobileTabs) return;
  mobileTabs.style.top = `${header.offsetHeight}px`;
}

let modalSubtasks = [];

// --- Poster 1-Image Export Configuration ---
let posterConfig = {
  format: 'mobile', // 'mobile', 'desktop', 'poster'
  bg: '#fffdf7',
  border: '#f472b6',
  theme: 'light'
};

// --- LocalStorage Keys ---
const LS_KEYS = {
  BOARDS: 'schedule_app_boards_cute_v2',
  TASKS: 'schedule_app_tasks_cute_v2',
  HISTORY: 'schedule_app_history_v1',
  THEME: 'schedule_app_theme_cute_v2',
  MODE: 'schedule_app_mode_cute_v2',
  LAYOUT: 'schedule_app_layout_v1',
  STREAK: 'schedule_app_streak_v1',
  NOTIF: 'schedule_app_notif_v1',
  DATA_OWNER: 'tanas_data_owner_id',
  HIDE_STICKERS: 'schedule_app_hide_stickers_v1'
};

const TAPE_CLASSES = ['pink', 'mint', 'blue', 'purple', 'yellow'];

const DAY_ALIASES = [
  ['chủ nhật', 'cn'],
  ['thứ hai', 'thứ 2', 't2'],
  ['thứ ba', 'thứ 3', 't3'],
  ['thứ tư', 'thứ 4', 't4'],
  ['thứ năm', 'thứ 5', 't5'],
  ['thứ sáu', 'thứ 6', 't6'],
  ['thứ bảy', 'thứ 7', 't7']
];

function getTodayAliases(dayIdx = new Date().getDay()) {
  return DAY_ALIASES[dayIdx] || [];
}

function isBoardMatchingDay(boardTitle, dayIdx = new Date().getDay()) {
  if (!boardTitle) return false;
  const lower = boardTitle.toLowerCase();
  return getTodayAliases(dayIdx).some(alias => lower.includes(alias));
}

function getBoardDayIndex(board) {
  if (!board || !board.title) return null;
  for (let d = 0; d < DAY_ALIASES.length; d++) {
    if (isBoardMatchingDay(board.title, d)) return d;
  }
  return null;
}

const BOARD_DAY_SKETCHY = {
  0: { key: 'sun', accent: '#fbcfe8' },       // Chủ Nhật
  1: { key: 'pencil', accent: '#fbcfe8' },    // Thứ Hai
  2: { key: 'book', accent: '#bae6fd' },      // Thứ Ba
  3: { key: 'rabbit', accent: '#bbf7d0' },    // Thứ Tư
  4: { key: 'star', accent: '#fed7aa' },      // Thứ Năm
  5: { key: 'music', accent: '#e9d5ff' },     // Thứ Sáu
  6: { key: 'palette', accent: '#fef08a' }    // Thứ Bảy
};

function getBoardSketchyMeta(board) {
  const dayIdx = getBoardDayIndex(board);
  if (dayIdx !== null && BOARD_DAY_SKETCHY[dayIdx]) return BOARD_DAY_SKETCHY[dayIdx];
  const lower = String(board?.title || '').toLowerCase();
  if (lower.includes('sáng')) return { key: 'sun', accent: '#fef08a' };
  if (lower.includes('trưa')) return { key: 'coffee', accent: '#bbf7d0' };
  if (lower.includes('chiều')) return { key: 'sparkles', accent: '#bae6fd' };
  if (lower.includes('tối')) return { key: 'moon', accent: '#e9d5ff' };
  return { key: 'clipboard', accent: '#fbcfe8' };
}

function getDateForBoardInWeek(board, weekDates) {
  const dayIdx = getBoardDayIndex(board);
  if (dayIdx === null || !Array.isArray(weekDates) || weekDates.length < 7) return null;
  return weekDates[(dayIdx + 6) % 7] || null;
}

function findBoardForDate(dateStr) {
  if (!isValidDateStr(dateStr)) return state.boards[0] || null;
  const dayIdx = parseLocalDateStr(dateStr).getDay();
  return state.boards.find(b => getBoardDayIndex(b) === dayIdx) || state.boards[0] || null;
}

function hasAnyDayNamedBoard() {
  return state.boards.some(b => getBoardDayIndex(b) !== null);
}

function getCurrentHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function isTaskLiveNow(task, board, dateStr = getLocalDateStr()) {
  if (!task || task.completed || !task.startTime || !task.endTime) return false;
  if (dateStr !== getLocalDateStr()) return false;
  if (hasAnyDayNamedBoard() && board && !isBoardMatchingDay(board.title)) return false;
  const nowStr = getCurrentHHMM();
  return nowStr >= task.startTime && nowStr <= task.endTime;
}

// --- Cute Irasutoya Stickers Collection (https://www.irasutoya.com/) ---
const IRASUTOYA_ICONS = [
  {
    id: 'ira_study_usagi',
    name: 'Thỏ Học Bài Chăm Chỉ',
    cat: 'study',
    emoji: '🐰',
    desc: 'Học bài, làm bài tập',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEj9pKYM8bAN7s9UwKcoy25wh-Meq6dmvRHRXwrc9F_pKZbyV-qUS6lGrcBkEx1MGfI8fjZte6O0mN2SCNajBWty2NeGdm1KF41ncXDkZjGsNJ5-5OUahQwwjr0Cj1W0oP0ElhbnY-hzSMg/s400/animal_study_usagi.png'
  },
  {
    id: 'ira_cat_study',
    name: 'Mèo Ôn Thi Đeo Kính',
    cat: 'study',
    emoji: '🐱',
    desc: 'Tập trung ôn luyện',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEj72XC7BDxBcvN8ukOQFdnubPQxgEdxg7BYJAcHpIIXKQJahBhuJFzY3-gWOEWr7RLJsqHifHNKKyDMT6tFw1Jw1TLcJ8a4ZGXCwbAqHBHQq_91QLGT-DAgZtabix0cztyJGJngTSQiLlJD/s400/cat_study.png'
  },
  {
    id: 'ira_study_girl',
    name: 'Nữ Sinh Học Bài',
    cat: 'study',
    emoji: '👧',
    desc: 'Giờ học trên lớp / Tự học',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEh5_OXuUbfE-xfQW7u6vWx2DMnjQmBJsqegM2CCNrIwA7WJcsIhBFbNy5fGrG391NNyt48cnNLixnbYmMq-GV2FTEmZ7F5nmXMXtDNw_fPUHHNiOyq30vkgu_gU8n6p5vkCFrz8xa2dhSDa/s400/study_school_jugyou_woman.png'
  },
  {
    id: 'ira_study_boy',
    name: 'Nam Sinh Học Bài',
    cat: 'study',
    emoji: '👦',
    desc: 'Giờ học chăm chú',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjPNTcbjtbSny8wwKPkdap6-W1zbnThxWfTKvO3SVswsh_3B-4-HDO4UzxXjgmaqD8cEwkPscG9M5kgmTLV53dcLA4pPWO7MmM4asf57vu5JRrcxMwm1-MeBC8C5ux0hQF-B34Q0jnFzFE8/s400/study_school_jugyou_man.png'
  },
  {
    id: 'ira_reading_autumn',
    name: 'Đọc Sách Thư Thái',
    cat: 'study',
    emoji: '📖',
    desc: 'Đọc sách, nghiên cứu',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjfjPQm_tclIdceOn0RImVyQTOH9i4HdNNH5zrzwlCiNakrzCCczse7klkAbTl4zuZ12GhUL3ERtxNLLK9e8SUqTVmMkaUL9f2EP1mRGT6QNAV3ueUtrgsPZ276_2Jgl6kUaOQtgqn8et6g/s400/dokusyo_aki_man.png'
  },
  {
    id: 'ira_exam_pass',
    name: 'Đỗ Kỳ Thi Xuất Sắc',
    cat: 'study',
    emoji: '💮',
    desc: 'Giấy chứng nhận đậu kỳ thi',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgZ9gnQkQJo1KPLwbUah_O-bwka6O75RDJoARGSSmG7x3f3E3CK1ZTWEK_bMtX80vKmNd0df6ooxoeSUH4rmLGsCHYPTkhxeIxFBVFut1VvIBxlpRmKqT-dSz4xNmIpCp8xtxpK88Ky1Spl/s400/document_shinsa_goukaku.png'
  },
  {
    id: 'ira_laptop_smile',
    name: 'Laptop Cười',
    cat: 'work',
    emoji: '💻',
    desc: 'Làm việc trên máy tính',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEicH8KK_hg1llbPHwlkZx9RzBvnAUiPoF7D7rfa8-tX3Z40vhNWpOs2vdbDSuIx7PHB7OCgXbBbfUN_8fqb5-nU34SXi7JD77ehPn-CHXx6WEsg7f6wz91TlXFfse9Slk4DjZJWKFsOzjF5/s400/computer01_smile.png'
  },
  {
    id: 'ira_computer_worker',
    name: 'Lập Trình & Đồ Họa',
    cat: 'work',
    emoji: '👨‍💻',
    desc: 'Thiết kế, code dự án',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgWDyVXzkfaHdxf6NeqW9JslA_vAcV0Gbj8HHlyZHfE2ivuA-Avf53lJMOiCzi6f8ieBrthqBIluXZTHg7yKOLgn7Op_GmHaZSCh8sLDiTdrfQeLO1adBz304VZT8JZP7qRos9Y_2E-MeeO/s400/computer_sagyouin_man.png'
  },
  {
    id: 'ira_alarm_clock',
    name: 'Đồng Hồ Báo Thức Reo',
    cat: 'work',
    emoji: '⏰',
    desc: 'Dậy đúng giờ, hẹn giờ',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEg7n3eo5afHIEY5lJBrgrG2KShtlYRLu0oJRs4v9QAvm5-h_lXAOFrlf1_hhQXC0C1i190rjqE0cRhp_FE9EszZwxg8DFQR5znd8Xw44G09z1w6P8_CD05IiP3odR5nixYgeBnMa3vrMRw/s400/character_mezamashidokei.png'
  },
  {
    id: 'ira_usagi_banzai',
    name: 'Thỏ Banzai Ăn Mừng',
    cat: 'animal',
    emoji: '🎉',
    desc: 'Hoàn thành việc, chúc mừng',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEil4F0c37zeO32I97NAb9K97bmwY0JzXpv2R2kgcbyrWDHKpV07LE1NFuRaQ_e0wRdUIZzG3kdVubrlWeCh4R8J_DwhtgTr_ulwsdyT2-0lmqyXR8sPx4G5uYrndslL_Hxmr0RX96mlgkqDVV4Y_8miWzXaz5gd2ePAwwgP7uKzcggdAw0I64lVQ6oOXQ/s400/eto_usagi_banzai.png'
  },
  {
    id: 'ira_usagi_daruma',
    name: 'Thỏ Daruma May Mắn',
    cat: 'animal',
    emoji: '🍀',
    desc: 'May mắn, quyết tâm',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhtmqRuPPIyDuSB-omEwUO9H_Gq30rlnPFGjYjKbmvkKlOURLIXYUn983MdXhBDLi9O1_4bK6HrFmRt0XCjhnbddVtBIcnAfv-AxuobSfmIj2TEfYeyZWJk88DNSXEPaleHIVtt8cJIpxH_k3h9GVSfRt54crTnwFj63R2j5YS2ESbQHTUPGL39y8IXVw/s400/eto_usagi_daruma.png'
  },
  {
    id: 'ira_shirokuma_ice',
    name: 'Gấu Kem Tuyết Shirokuma',
    cat: 'animal',
    emoji: '🍧',
    desc: 'Mát lạnh, thư thái',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEggQai94vm15S7EJWZ-uPGh0QIryDGjrYOzD_GDSHD-PUbQOgY3jx3wcxghFb38Rx2JbQ8HXMmlY1a494AHr5ybYaZBb-2Lzx9wU862HU_J2GdhLcw9BbK6TFhIzzofh2QMug60svOH0TUN/s800/kakigoori_shirokuma.png'
  },
  {
    id: 'ira_exercise_girl',
    name: 'Tập Thể Dục Năng Động',
    cat: 'fitness',
    emoji: '🏃',
    desc: 'Chạy bộ, giữ dáng',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEg_PL8lWSThinrawZuWcdV2ilNosCpbdNIzLGRHBzoE3ZXjTgy0fZp7FdhmXbA-2LIodXekar4d_qiwEJC88eXMy9FO5peZZwDuorLCXdBkMqIjI0kFjzej2uXMhDmDe2YPzjdjMbKM6Rk/s400/taiiku_white_girl.png'
  },
  {
    id: 'ira_bento_box',
    name: 'Hộp Cơm Bento Nhật Bản',
    cat: 'chill',
    emoji: '🍱',
    desc: 'Ăn trưa, nạp năng lượng',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgNYb8_90UwsnC-IkWACgv4Er302m9Fp9_1iKEyXMTEmq5fpftwJTg4gmCwFO4ASkj4LoEAor7vwnD-kJzmkq8dHaI3ktvWrU9d59Blf_F37ehxPvFKddW6cKG257ClpwhAhWC0fvR2rTIa/s400/food_obentou.png'
  },
  {
    id: 'ira_coffee_relax',
    name: 'Thưởng Thức Cà Phê Chill',
    cat: 'chill',
    emoji: '☕',
    desc: 'Nghỉ ngơi, giải lao',
    url: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEg7VbK6ANRPdqvJ9p61g92fVTzuhKQ8kMRpAvPBI-TdwT9FLClDyA5b_8vhnlNXeCdUo_MJwob3MZp8lPXzA3vPS3Rl7CiIy2RMOhmGx-Urk64dmLqsn9ZnU5zcghvOz-iZPHQe_NxfWgyr/s400/figure_cafe.png'
  }
];

// --- Dashboard Icons & Cute Emojis Collection (Connected with MCP) ---
const DASHBOARD_ICONS = [
  { id: 'notion', name: 'Notion', cat: 'study', emoji: '📝', desc: 'Ghi chú & học tập', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/notion.svg' },
  { id: 'obsidian', name: 'Obsidian', cat: 'study', emoji: '💎', desc: 'Sổ tay tri thức', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/obsidian.svg' },
  { id: 'duolingo', name: 'Duolingo', cat: 'study', emoji: '🦉', desc: 'Học ngoại ngữ', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/duolingo.svg' },
  { id: 'booko', name: 'Đọc Sách (Book)', cat: 'study', emoji: '📚', desc: 'Đọc & tra cứu', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/booko.svg' },
  { id: 'todoist', name: 'Todoist', cat: 'work', emoji: '✅', desc: 'Quản lý việc cần làm', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/todoist.svg' },
  { id: 'figma', name: 'Figma', cat: 'work', emoji: '🎨', desc: 'Thiết kế giao diện', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/figma.svg' },
  { id: 'canva', name: 'Canva', cat: 'work', emoji: '🖌️', desc: 'Thiết kế poster/ảnh', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/png/canva.png' },
  { id: 'github', name: 'GitHub Code', cat: 'work', emoji: '💻', desc: 'Lập trình dự án', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/github.svg' },
  { id: 'calendar', name: 'Lịch Biểu', cat: 'work', emoji: '📅', desc: 'Thời khóa biểu', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/p-cal.svg' },
  { id: 'spotify', name: 'Spotify Music', cat: 'chill', emoji: '🎧', desc: 'Nghe nhạc chill', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/spotify.svg' },
  { id: 'music', name: 'Âm Nhạc', cat: 'chill', emoji: '🎵', desc: 'Nhạc thư giãn', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/music.svg' },
  { id: 'youtube', name: 'YouTube Video', cat: 'chill', emoji: '▶️', desc: 'Xem video giải trí', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/youtube.svg' },
  { id: 'discord', name: 'Discord', cat: 'work', emoji: '💬', desc: 'Tán gẫu bạn bè', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/discord.svg' },
  { id: 'gameyfin', name: 'Chơi Game', cat: 'chill', emoji: '🎮', desc: 'Giải tỏa căng thẳng', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/png/gameyfin.png' },
  { id: 'sparkyfitness', name: 'Tập Gym / Thể Thao', cat: 'fitness', emoji: '🏋️', desc: 'Rèn luyện sức khỏe', url: 'https://cdn.jsdelivr.net/gh/selfhst/icons/png/sparkyfitness.png' },
  { id: 'health', name: 'Chạy Bộ & Yoga', cat: 'fitness', emoji: '🏃', desc: 'Vận động giữ dáng', url: 'https://cdn.jsdelivr.net/gh/selfhst/icons/svg/wger.svg' },
  { id: 'coffee', name: 'Cà Phê Sáng', cat: 'chill', emoji: '☕', desc: 'Tỉnh táo ngày mới', url: 'https://cdn.jsdelivr.net/gh/selfhst/icons/svg/buy-me-a-coffee.svg' },
  { id: 'tea', name: 'Trà Chiều & Bánh', cat: 'chill', emoji: '🍵', desc: 'Thưởng trà thư giãn', url: 'https://cdn.jsdelivr.net/gh/selfhst/icons/svg/mealie.svg' },
  { id: 'artix', name: 'Vẽ Vời & Tranh', cat: 'work', emoji: '🎨', desc: 'Hội họa sáng tạo', url: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/png/artix.png' },
  { id: 'weather', name: 'Thời Tiết Nắng Đẹp', cat: 'chill', emoji: '☀️', desc: 'Hít thở khí trời', url: 'https://cdn.jsdelivr.net/gh/selfhst/icons/png/weatherstar-4000-plus.png' }
];

let activeIconSource = 'sketchy'; // Default: hand-drawn Sketchy icons ('sketchy' | 'irasutoya' | 'dashboard')
let activeIconCategory = 'all';
let iconSearchQuery = '';

function sketchyHtml(name, opts = {}) {
  if (window.Sketchy && typeof window.Sketchy.icon === 'function') {
    return window.Sketchy.icon(name, opts);
  }
  return '';
}

function hydrateSketchy(root = document) {
  if (window.Sketchy && typeof window.Sketchy.hydrate === 'function') {
    window.Sketchy.hydrate(root);
  }
}

function resetModalDragPositions(modalEl) {
  const box = modalEl ? modalEl.querySelector('.sketch-box') : null;
  if (box) {
    box.style.position = '';
    box.style.left = '';
    box.style.top = '';
    box.style.right = '';
    box.style.bottom = '';
    box.style.width = '';
    box.style.transform = '';
    box.style.margin = '';
  }
}

let diskSyncReady = false;
let diskSaveTimer = null;

function encodeSyncPayload(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeSyncPayload(b64url) {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes));
}

function isLocalHttpOrigin() {
  return window.location.protocol === 'http:' &&
    (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost');
}

function isUsingDefaultSampleOnly() {
  if (!Array.isArray(state.tasks) || state.tasks.length !== DEFAULT_TASKS.length) return false;
  if (!Array.isArray(state.boards) || state.boards.length !== DEFAULT_BOARDS.length) return false;
  return state.tasks.every((t, i) => t.id === DEFAULT_TASKS[i].id && t.title === DEFAULT_TASKS[i].title);
}

function handleIncomingUrlSync() {
  const hash = window.location.hash || '';
  if (!hash.startsWith('#sync=')) return false;
  try {
    const payload = decodeSyncPayload(hash.slice(6));
    if (payload && Array.isArray(payload.boards) && Array.isArray(payload.tasks)) {
      localStorage.setItem(LS_KEYS.BOARDS, JSON.stringify(payload.boards));
      localStorage.setItem(LS_KEYS.TASKS, JSON.stringify(payload.tasks));
      if (payload.history) localStorage.setItem(LS_KEYS.HISTORY, JSON.stringify(payload.history));
      if (payload.mode) localStorage.setItem(LS_KEYS.MODE, payload.mode);
      if (payload.theme) localStorage.setItem(LS_KEYS.THEME, payload.theme);
      if (payload.streak) localStorage.setItem(LS_KEYS.STREAK, JSON.stringify(payload.streak));
      if (payload.aiConfig) localStorage.setItem('schedule_ai_config_v1', JSON.stringify(payload.aiConfig));
      localStorage.setItem('schedule_last_saved_at', String(Date.now()));
      localStorage.setItem('schedule_sync_banner_dismissed', '1');
      history.replaceState(null, '', window.location.pathname + window.location.search);
      return true;
    }
  } catch (err) {
    console.warn('Sync payload decode failed:', err);
  }
  return false;
}

function persistToLocalDiskImmediate() {
  if (!isLocalHttpOrigin()) return;
  const payload = {
    boards: state.boards,
    tasks: state.tasks,
    history: state.history,
    deviceMode: isMobileViewport() ? 'mobile' : 'desktop',
    theme: localStorage.getItem(LS_KEYS.THEME) || 'light',
    streak: (() => {
      try { return JSON.parse(localStorage.getItem(LS_KEYS.STREAK) || 'null'); } catch (_) { return null; }
    })(),
    updatedAt: Number(localStorage.getItem('schedule_last_saved_at') || Date.now())
  };
  fetch('/api/data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }).catch(() => {});
}

function scheduleDiskSave() {
  if (!diskSyncReady || !isLocalHttpOrigin()) return;
  clearTimeout(diskSaveTimer);
  diskSaveTimer = setTimeout(persistToLocalDiskImmediate, 180);
}

async function syncWithLocalDisk() {
  if (!isLocalHttpOrigin()) {
    diskSyncReady = true;
    return;
  }
  if (window.TanasAuth && typeof window.TanasAuth.isLoggedIn === 'function' && window.TanasAuth.isLoggedIn()) {
    diskSyncReady = true;
    return;
  }
  try {
    const res = await fetch('/api/data', { cache: 'no-store' });
    if (!res.ok) {
      diskSyncReady = true;
      return;
    }
    const body = await res.json();
    const localTs = Number(localStorage.getItem('schedule_last_saved_at') || 0);
    if (body && body.exists && body.data && Array.isArray(body.data.boards) && Array.isArray(body.data.tasks)) {
      const diskTs = Number(body.data.updatedAt || 0);
      if (isUsingDefaultSampleOnly() || diskTs > localTs) {
        window.ScheduleAPI?.applyRemoteSchedule(body.data, 'guest');
      }
    } else if (!isUsingDefaultSampleOnly()) {
      persistToLocalDiskImmediate();
    }
  } catch (_) {
    // Ignore when static server is readonly or offline
  } finally {
    diskSyncReady = true;
  }
}

function setupMigrationBanner() {
  const banner = document.getElementById('data-migration-banner');
  const textEl = document.getElementById('migration-banner-text');
  const btnPrimary = document.getElementById('btn-migration-primary');
  const btnSecondary = document.getElementById('btn-migration-secondary');
  const btnDismiss = document.getElementById('btn-migration-dismiss');
  if (!banner || !textEl || !btnPrimary || !btnSecondary || !btnDismiss) return;

  const isFileProtocol = window.location.protocol === 'file:';
  const dismissed = localStorage.getItem('schedule_sync_banner_dismissed') === '1';

  if (isFileProtocol && !dismissed && state.tasks.length > 0) {
    textEl.textContent = `Đang mở bằng tệp (file://) với ${state.tasks.length} công việc. Chuyển toàn bộ lịch sang bản .bat (127.0.0.1:58123) để đồng bộ & phát YouTube:`;
    btnPrimary.textContent = 'Chuyển lịch sang bản .bat ↗';
    btnSecondary.textContent = 'Tải file sao lưu JSON';
    btnSecondary.classList.remove('hidden');

    btnPrimary.onclick = () => {
      const payload = {
        boards: state.boards,
        tasks: state.tasks,
        history: state.history,
        mode: isMobileViewport() ? 'mobile' : 'desktop',
        theme: localStorage.getItem(LS_KEYS.THEME) || 'light',
        streak: (() => { try { return JSON.parse(localStorage.getItem(LS_KEYS.STREAK) || 'null'); } catch (_) { return null; } })(),
        aiConfig: (() => { try { return JSON.parse(localStorage.getItem('schedule_ai_config_v1') || 'null'); } catch (_) { return null; } })()
      };
      const targetUrl = `http://127.0.0.1:58123/index.html#sync=${encodeSyncPayload(payload)}`;
      const win = window.open(targetUrl, '_blank');
      if (!win) {
        window.location.href = targetUrl;
      } else {
        showToast('Đang mở bản .bat với toàn bộ dữ liệu của bạn!');
      }
    };
    btnSecondary.onclick = exportDataJSON;
    btnDismiss.onclick = () => {
      localStorage.setItem('schedule_sync_banner_dismissed', '1');
      banner.classList.add('hidden');
    };

    banner.classList.remove('hidden');
    hydrateSketchy(banner);
    return;
  }

  if (!isFileProtocol && isUsingDefaultSampleOnly() && !dismissed) {
    textEl.textContent = 'Lịch cũ nằm ở tab tệp (file://)? Ở tab file:// đó hãy bấm F5 rồi nhấn "Chuyển lịch sang bản .bat ↗", hoặc nhập từ file JSON:';
    btnPrimary.textContent = 'Nhập file JSON';
    btnSecondary.textContent = 'Mở Sao lưu / Khôi phục';
    btnSecondary.classList.remove('hidden');

    btnPrimary.onclick = () => {
      document.getElementById('input-import-file')?.click();
    };
    btnSecondary.onclick = () => {
      const modal = document.getElementById('modal-backup');
      if (modal) {
        resetModalDragPositions(modal);
        modal.classList.remove('hidden');
        hydrateSketchy(modal);
      }
    };
    btnDismiss.onclick = () => {
      localStorage.setItem('schedule_sync_banner_dismissed', '1');
      banner.classList.add('hidden');
    };

    banner.classList.remove('hidden');
    hydrateSketchy(banner);
    return;
  }

  banner.classList.add('hidden');
}

// --- Init Application ---
document.addEventListener('DOMContentLoaded', () => {
  const syncedFromUrl = handleIncomingUrlSync();
  loadData();
  setupEventListeners();
  setupMobileSwipeNavigation();
  applySavedTheme();
  applyLayoutUI();
  renderAll();
  hydrateSketchy(document);
  syncMobileStickyOffset();
  setupMigrationBanner();

  let resizeTimer = null;
  let lastMobileState = isMobileViewport();
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      syncMobileStickyOffset();
      const nowMobile = isMobileViewport();
      if (nowMobile !== lastMobileState) {
        lastMobileState = nowMobile;
        if (!nowMobile) {
          const panel = document.getElementById('header-tools-panel');
          panel?.classList.remove('is-mobile-open');
          document.getElementById('btn-mobile-tools-toggle')?.setAttribute('aria-expanded', 'false');
        }
        renderAll();
      } else if (!document.getElementById('modal-export-image')?.classList.contains('hidden')) {
        updatePosterPreview();
      }
    }, 120);
  });

  if (syncedFromUrl) {
    diskSyncReady = true;
    persistToLocalDiskImmediate();
    showToast('Đã đồng bộ toàn bộ lịch cũ sang bản .bat thành công!', 4500);
  } else {
    syncWithLocalDisk();
  }
});

// --- Data Management Functions ---
function stripLegacyAndBrokenChars(text) {
  if (!text) return '';
  return String(text)
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0E\uFE0F\u200D]/gu, '')
    .replace(/[\uD800-\uDFFF\uFFFD]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeBoardTitle(title) {
  return stripLegacyAndBrokenChars(title);
}

function sanitizeCategoryLabel(cat) {
  if (!cat) return '';
  return stripLegacyAndBrokenChars(cat)
    .replace(/\b(?:dễ thương|cute)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanLegacyLabels() {
  let dirty = false;

  // Clean any legacy emoji suffixes, orphaned surrogates (\uFFFD), or "cute" labels in saved boards/tasks
  state.boards.forEach(board => {
    if (board && board.title) {
      const cleanedTitle = sanitizeBoardTitle(board.title) || board.title.replace(/[\uD800-\uDFFF\uFFFD]/g, '').trim();
      if (cleanedTitle && cleanedTitle !== board.title) {
        board.title = cleanedTitle;
        dirty = true;
      }
    }
  });

  state.tasks.forEach(task => {
    if (task.category) {
      const cleanedCat = sanitizeCategoryLabel(task.category) || 'Việc cá nhân';
      if (cleanedCat !== task.category) {
        task.category = cleanedCat;
        dirty = true;
      }
    }
    // Convert legacy external default bitmaps (blogger / dashboard-icons / selfhst) into cohesive hand-drawn Sketchy SVG keys
    const isExternalLegacyIcon = typeof task.iconUrl === 'string' && /blogger\.googleusercontent\.com|homarr-labs\/dashboard-icons|selfhst\/icons/i.test(task.iconUrl);
    if (isExternalLegacyIcon) {
      if (!task.sketchyKey && !task.stickerRemoved) {
        task.sketchyKey = suggestSketchyKeyForText(task.title, task.category || '');
      }
      task.iconUrl = null;
      dirty = true;
    }
    if (Array.isArray(task.revisions)) {
      task.revisions.forEach(rev => {
        if (rev && typeof rev.iconUrl === 'string' && /blogger\.googleusercontent\.com|homarr-labs\/dashboard-icons|selfhst\/icons/i.test(rev.iconUrl)) {
          if (!rev.sketchyKey) rev.sketchyKey = suggestSketchyKeyForText(rev.title || task.title, rev.category || task.category || '');
          rev.iconUrl = null;
          dirty = true;
        }
      });
    }
    if (!state.hideStickers && !task.stickerRemoved && !task.iconUrl && !task.sketchyKey) {
      const def = DEFAULT_TASKS.find(d => d.id === task.id);
      task.sketchyKey = (def && def.sketchyKey)
        ? def.sketchyKey
        : suggestSketchyKeyForText(task.title, task.category || '');
      dirty = true;
    }
  });

  return dirty;
}

// --- Schedule Normalization, Migration & Per-Date History Resolution ---
function normalizeScheduleData(anchorMs = null) {
  let dirty = cleanLegacyLabels();
  const fallbackMs = Number(anchorMs) || Number(localStorage.getItem('schedule_last_saved_at')) || Date.now();
  const anchorDateStr = getLocalDateStr(new Date(fallbackMs));
  const anchorWeekDates = getWeekDates(getWeekStartStr(anchorDateStr));

  if (!state.history || typeof state.history !== 'object') {
    state.history = { version: 1 };
    dirty = true;
  }

  state.tasks.forEach(task => {
    if (!task || typeof task !== 'object') return;
    if (isValidDateStr(task.date)) {
      if (task.repeatWeekly !== false) {
        task.repeatWeekly = false;
        dirty = true;
      }
      return;
    }

    const alreadyMigrated = typeof task.repeatWeekly === 'boolean' && task.completedDates && typeof task.completedDates === 'object';
    if (!alreadyMigrated) {
      task.date = null;
      task.repeatWeekly = true;
      if (!isValidDateStr(task.effectiveFrom)) {
        const createdMs = Number(task.createdAt) || fallbackMs;
        task.effectiveFrom = getWeekStartStr(getLocalDateStr(new Date(createdMs)));
      }
      if (!task.completedDates || typeof task.completedDates !== 'object') {
        task.completedDates = {};
      }
      if (!task.subtasksDoneByDate || typeof task.subtasksDoneByDate !== 'object') {
        task.subtasksDoneByDate = {};
      }
      if (task.completed) {
        const board = state.boards.find(b => b.id === task.boardId);
        const mappedDate = getDateForBoardInWeek(board, anchorWeekDates) || anchorDateStr;
        task.completedDates[mappedDate] = true;
        if (Array.isArray(task.subtasks)) {
          const doneIds = task.subtasks.filter(s => s && s.done).map(s => s.id);
          if (doneIds.length > 0) task.subtasksDoneByDate[mappedDate] = doneIds;
        }
      }
      dirty = true;
    } else {
      if (!task.completedDates || typeof task.completedDates !== 'object') {
        task.completedDates = {};
        dirty = true;
      }
      if (!task.subtasksDoneByDate || typeof task.subtasksDoneByDate !== 'object') {
        task.subtasksDoneByDate = {};
        dirty = true;
      }
    }
  });

  return dirty;
}

function resolveTaskForDate(task, dateStr, opts = {}) {
  if (!task || !isValidDateStr(dateStr)) return null;

  let viewTask = task;
  if (Array.isArray(task.revisions) && task.revisions.length > 0) {
    const sortedRevs = [...task.revisions].sort((a, b) => (a.untilDate || '').localeCompare(b.untilDate || ''));
    const matchingRev = sortedRevs.find(r => r && r.untilDate && dateStr <= r.untilDate);
    if (matchingRev) {
      viewTask = { ...task, ...matchingRev };
    }
  }

  const isSkipped = Array.isArray(task.excludedDates) && task.excludedDates.includes(dateStr);
  if (isSkipped && !opts.includeExcluded) return null;

  if (isValidDateStr(task.date)) {
    if (task.date !== dateStr) return null;
    return {
      task,
      viewTask,
      dateStr,
      completed: Boolean(task.completed),
      skipped: isSkipped,
      subtasks: Array.isArray(task.subtasks) ? task.subtasks.map(s => ({ ...s })) : []
    };
  }

  if (task.repeatWeekly === false) return null;
  if (isValidDateStr(task.effectiveFrom) && dateStr < task.effectiveFrom) return null;
  if (isValidDateStr(task.endedBefore) && dateStr >= task.endedBefore) return null;

  const completed = Boolean(task.completedDates && task.completedDates[dateStr]);
  const doneIds = new Set(
    task.subtasksDoneByDate && Array.isArray(task.subtasksDoneByDate[dateStr])
      ? task.subtasksDoneByDate[dateStr]
      : []
  );
  const baseSubs = Array.isArray(viewTask.subtasks) ? viewTask.subtasks : (Array.isArray(task.subtasks) ? task.subtasks : []);
  const subtasks = baseSubs.map(s => ({ ...s, done: doneIds.has(s.id) }));

  return {
    task,
    viewTask,
    dateStr,
    completed,
    skipped: isSkipped,
    subtasks
  };
}

function filterResolvedItems(items) {
  let out = items;
  if (state.searchQuery.trim()) {
    const q = state.searchQuery.toLowerCase();
    out = out.filter(({ viewTask }) =>
      (viewTask.title || '').toLowerCase().includes(q) ||
      (viewTask.notes && viewTask.notes.toLowerCase().includes(q)) ||
      (viewTask.category && viewTask.category.toLowerCase().includes(q))
    );
  }
  if (state.filterStatus === 'completed') {
    out = out.filter(item => item.completed);
  } else if (state.filterStatus === 'pending') {
    out = out.filter(item => !item.completed);
  }
  return out;
}

function getTasksForDate(dateStr, opts = {}) {
  if (!isValidDateStr(dateStr)) return [];
  const hasDayBoards = hasAnyDayNamedBoard();
  const targetDayIdx = parseLocalDateStr(dateStr).getDay();
  const results = [];

  for (const task of state.tasks) {
    const resolved = resolveTaskForDate(task, dateStr);
    if (!resolved) continue;
    const board = state.boards.find(b => b.id === resolved.viewTask.boardId) || null;

    if (!isValidDateStr(task.date)) {
      if (!board) continue;
      const bDay = getBoardDayIndex(board);
      if (hasDayBoards) {
        if (bDay !== targetDayIdx) continue;
      }
    }
    results.push({ ...resolved, board });
  }

  results.sort((a, b) => (a.viewTask.startTime || '').localeCompare(b.viewTask.startTime || ''));
  return opts.applyFilters ? filterResolvedItems(results) : results;
}

function getTasksForBoardInWeek(board, weekDates, opts = {}) {
  const boardDateStr = getDateForBoardInWeek(board, weekDates);
  const results = [];

  if (boardDateStr) {
    for (const task of state.tasks) {
      const resolved = resolveTaskForDate(task, boardDateStr);
      if (!resolved || resolved.viewTask.boardId !== board.id) continue;
      results.push({ ...resolved, board, showDateBadge: false });
    }
  } else {
    const weekStart = weekDates[0];
    const weekEnd = weekDates[6];
    const fallbackDate = (state.cursorDate >= weekStart && state.cursorDate <= weekEnd)
      ? state.cursorDate
      : weekStart;

    for (const task of state.tasks) {
      if (isValidDateStr(task.date)) {
        if (task.date < weekStart || task.date > weekEnd) continue;
        const resolved = resolveTaskForDate(task, task.date);
        if (!resolved || resolved.viewTask.boardId !== board.id) continue;
        results.push({ ...resolved, board, showDateBadge: true });
      } else {
        const resolved = resolveTaskForDate(task, fallbackDate);
        if (!resolved || resolved.viewTask.boardId !== board.id) continue;
        results.push({ ...resolved, board, showDateBadge: false });
      }
    }
  }

  results.sort((a, b) => {
    if (a.dateStr !== b.dateStr) return a.dateStr.localeCompare(b.dateStr);
    return (a.viewTask.startTime || '').localeCompare(b.viewTask.startTime || '');
  });
  return opts.applyFilters ? filterResolvedItems(results) : results;
}

function getActivePeriodItems() {
  const cursor = state.cursorDate || getLocalDateStr();
  if (state.viewMode === 'day') {
    return getTasksForDate(cursor);
  }
  if (state.viewMode === 'month') {
    const dt = parseLocalDateStr(cursor);
    const year = dt.getFullYear();
    const monthIdx = dt.getMonth();
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const all = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dStr = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      all.push(...getTasksForDate(dStr));
    }
    return all;
  }
  const weekDates = getWeekDates(getWeekStartStr(cursor));
  const seen = [];
  for (const board of state.boards) {
    seen.push(...getTasksForBoardInWeek(board, weekDates));
  }
  return seen;
}

function loadData() {
  const savedBoards = localStorage.getItem(LS_KEYS.BOARDS);
  const savedTasks = localStorage.getItem(LS_KEYS.TASKS);
  const savedHistory = localStorage.getItem(LS_KEYS.HISTORY);
  const savedLayout = localStorage.getItem(LS_KEYS.LAYOUT);
  state.hideStickers = localStorage.getItem(LS_KEYS.HIDE_STICKERS) === '1';

  state.boards = savedBoards ? JSON.parse(savedBoards) : JSON.parse(JSON.stringify(DEFAULT_BOARDS));
  state.tasks = savedTasks ? JSON.parse(savedTasks) : JSON.parse(JSON.stringify(DEFAULT_TASKS));
  try {
    state.history = savedHistory ? JSON.parse(savedHistory) : { version: 1 };
  } catch (_) {
    state.history = { version: 1 };
  }

  // Always start in Week view at today's week on entry ("mặc định vô là tuần")
  state.viewMode = 'week';
  state.cursorDate = getLocalDateStr();

  if (normalizeScheduleData()) {
    localStorage.setItem(LS_KEYS.BOARDS, JSON.stringify(state.boards));
    localStorage.setItem(LS_KEYS.TASKS, JSON.stringify(state.tasks));
    localStorage.setItem(LS_KEYS.HISTORY, JSON.stringify(state.history));
  }

  if (savedLayout === 'grid' || savedLayout === 'columns') state.layout = savedLayout;
  state.activeMobileBoardId = findTodayBoardId(state.cursorDate);
}

function saveData() {
  localStorage.setItem(LS_KEYS.BOARDS, JSON.stringify(state.boards));
  localStorage.setItem(LS_KEYS.TASKS, JSON.stringify(state.tasks));
  localStorage.setItem(LS_KEYS.HISTORY, JSON.stringify(state.history || { version: 1 }));
  localStorage.setItem(LS_KEYS.MODE, isMobileViewport() ? 'mobile' : 'desktop');
  localStorage.setItem(LS_KEYS.LAYOUT, state.layout);
  localStorage.setItem(LS_KEYS.HIDE_STICKERS, state.hideStickers ? '1' : '0');
  localStorage.setItem('schedule_last_saved_at', String(Date.now()));
  if (window.TanasAuth && typeof window.TanasAuth.isLoggedIn === 'function' && window.TanasAuth.isLoggedIn()) {
    const uid = window.TanasAuth.getUser?.()?.id;
    if (uid) localStorage.setItem(LS_KEYS.DATA_OWNER, String(uid));
    window.TanasAuth.queueRemoteSave();
  } else {
    if (!localStorage.getItem(LS_KEYS.DATA_OWNER)) {
      localStorage.setItem(LS_KEYS.DATA_OWNER, 'guest');
    }
    scheduleDiskSave();
  }
}

function applyLayoutUI(layout = state.layout) {
  state.layout = layout === 'grid' ? 'grid' : 'columns';
  localStorage.setItem(LS_KEYS.LAYOUT, state.layout);
  const btnCol = document.getElementById('btn-layout-columns');
  const btnGrid = document.getElementById('btn-layout-grid');
  const setBtn = (btn, active) => {
    if (!btn) return;
    btn.classList.toggle('bg-pink-200', active);
    btn.classList.toggle('text-stone-900', active);
    btn.classList.toggle('border', active);
    btn.classList.toggle('border-stone-800', active);
    btn.classList.toggle('text-stone-500', !active);
  };
  setBtn(btnCol, state.layout === 'columns');
  setBtn(btnGrid, state.layout === 'grid');
}

// --- Calendar View Mode & Period Navigation ---
function getPeriodRelationInfo() {
  const todayStr = getLocalDateStr();
  const cursor = state.cursorDate || todayStr;

  if (state.viewMode === 'day') {
    const diff = diffDaysBetween(todayStr, cursor);
    if (diff === 0) return { rel: 'current', label: 'Hôm nay', historyMsg: '' };
    if (diff === -1) return { rel: 'past', label: 'Quá khứ · Hôm qua', historyMsg: `Đang xem lịch sử ngày ${formatFullDateVN(cursor)} (Hôm qua).` };
    if (diff < -1) return { rel: 'past', label: `Quá khứ · ${Math.abs(diff)} ngày trước`, historyMsg: `Đang xem lịch sử ngày ${formatFullDateVN(cursor)} (${Math.abs(diff)} ngày trước).` };
    if (diff === 1) return { rel: 'future', label: 'Ngày mai', historyMsg: '' };
    return { rel: 'future', label: `Sau ${diff} ngày`, historyMsg: '' };
  }

  if (state.viewMode === 'month') {
    const todayYm = todayStr.slice(0, 7);
    const cursorYm = cursor.slice(0, 7);
    const [ty, tm] = todayYm.split('-').map(Number);
    const [cy, cm] = cursorYm.split('-').map(Number);
    const diffMonths = (cy - ty) * 12 + (cm - tm);
    if (diffMonths === 0) return { rel: 'current', label: 'Tháng này', historyMsg: '' };
    if (diffMonths === -1) return { rel: 'past', label: 'Quá khứ · Tháng trước', historyMsg: `Đang xem lịch sử ${formatMonthYearVN(cursor)} (Tháng trước).` };
    if (diffMonths < -1) return { rel: 'past', label: `Quá khứ · ${Math.abs(diffMonths)} tháng trước`, historyMsg: `Đang xem lịch sử ${formatMonthYearVN(cursor)} (${Math.abs(diffMonths)} tháng trước).` };
    if (diffMonths === 1) return { rel: 'future', label: 'Tháng sau', historyMsg: '' };
    return { rel: 'future', label: `Sau ${diffMonths} tháng`, historyMsg: '' };
  }

  // Week mode
  const todayWeek = getWeekStartStr(todayStr);
  const cursorWeek = getWeekStartStr(cursor);
  const diffWeeks = Math.round(diffDaysBetween(todayWeek, cursorWeek) / 7);
  if (diffWeeks === 0) return { rel: 'current', label: 'Tuần này', historyMsg: '' };
  if (diffWeeks === -1) return { rel: 'past', label: 'Quá khứ · Tuần trước', historyMsg: `Đang xem lịch sử Tuần ${formatWeekRangeVN(cursorWeek)} (Tuần trước).` };
  if (diffWeeks < -1) return { rel: 'past', label: `Quá khứ · ${Math.abs(diffWeeks)} tuần trước`, historyMsg: `Đang xem lịch sử Tuần ${formatWeekRangeVN(cursorWeek)} (${Math.abs(diffWeeks)} tuần trước).` };
  if (diffWeeks === 1) return { rel: 'future', label: 'Tuần sau', historyMsg: '' };
  return { rel: 'future', label: `Sau ${diffWeeks} tuần`, historyMsg: '' };
}

function updateCalendarNavUI() {
  const mode = state.viewMode || 'week';
  const cursor = state.cursorDate || getLocalDateStr();

  document.querySelectorAll('.btn-view-mode').forEach(btn => {
    const isActive = btn.getAttribute('data-view-mode') === mode;
    btn.classList.toggle('bg-pink-300', isActive);
    btn.classList.toggle('text-stone-900', isActive);
    btn.classList.toggle('font-black', isActive);
    btn.classList.toggle('border', isActive);
    btn.classList.toggle('border-stone-800', isActive);
    btn.classList.toggle('shadow-[1.5px_1.5px_0px_#292524]', isActive);
    btn.classList.toggle('text-stone-600', !isActive);
    btn.classList.toggle('dark:text-stone-300', !isActive);
    btn.classList.toggle('font-bold', !isActive);
  });

  const periodLabelEl = document.getElementById('calendar-period-label');
  if (periodLabelEl) {
    if (mode === 'day') periodLabelEl.textContent = formatFullDateVN(cursor);
    else if (mode === 'month') periodLabelEl.textContent = formatMonthYearVN(cursor);
    else periodLabelEl.textContent = `Tuần ${formatWeekRangeVN(getWeekStartStr(cursor))}`;
  }

  const relInfo = getPeriodRelationInfo();
  const relBadge = document.getElementById('calendar-relative-badge');
  if (relBadge) {
    relBadge.textContent = relInfo.label;
    relBadge.className = 'hidden min-[420px]:inline-flex text-[10px] font-black px-1.5 py-0.5 rounded-full border border-stone-800 flex-shrink-0';
    if (relInfo.rel === 'past') {
      relBadge.classList.add('bg-amber-200', 'text-amber-950');
    } else if (relInfo.rel === 'future') {
      relBadge.classList.add('bg-sky-200', 'text-sky-950');
    } else {
      relBadge.classList.add('bg-emerald-200', 'text-emerald-950');
    }
  }

  const historyBanner = document.getElementById('calendar-history-banner');
  const historyText = document.getElementById('calendar-history-text');
  if (historyBanner && historyText) {
    if (relInfo.rel === 'past' && relInfo.historyMsg) {
      historyText.textContent = relInfo.historyMsg;
      historyBanner.classList.remove('hidden');
    } else {
      historyBanner.classList.add('hidden');
    }
  }

  const jumpDate = document.getElementById('input-jump-date');
  const jumpMonth = document.getElementById('input-jump-month');
  if (jumpDate) jumpDate.value = cursor;
  if (jumpMonth) jumpMonth.value = cursor.slice(0, 7);

  const btnToday = document.getElementById('btn-nav-today');
  if (btnToday) {
    const isCurrent = relInfo.rel === 'current';
    btnToday.classList.toggle('opacity-75', isCurrent);
    btnToday.classList.toggle('bg-emerald-200', !isCurrent);
    btnToday.classList.toggle('hover:bg-emerald-300', !isCurrent);
    btnToday.classList.toggle('bg-emerald-100', isCurrent);
    btnToday.classList.toggle('dark:bg-stone-800', isCurrent);
    btnToday.classList.toggle('text-stone-900', !isCurrent);
    btnToday.classList.toggle('text-emerald-900', isCurrent);
    btnToday.classList.toggle('dark:text-emerald-200', isCurrent);
  }

  const layoutGroup = document.getElementById('layout-toggle-group');
  if (layoutGroup) {
    layoutGroup.classList.toggle('hidden', mode === 'month');
  }
}

function setViewMode(mode, targetDateStr = null) {
  if (!['day', 'week', 'month'].includes(mode)) return;
  const todayStr = getLocalDateStr();
  state.viewMode = mode;
  if (isValidDateStr(targetDateStr)) {
    state.cursorDate = targetDateStr;
  } else if (mode === 'day') {
    const curWeek = getWeekStartStr(state.cursorDate);
    if (curWeek === getWeekStartStr(todayStr)) {
      state.cursorDate = todayStr;
    }
  }
  state.activeMobileBoardId = findTodayBoardId(state.cursorDate);
  closeCalendarPicker();
  renderAll();
}

function navigatePeriod(delta) {
  const cur = state.cursorDate || getLocalDateStr();
  if (state.viewMode === 'day') {
    state.cursorDate = addDays(cur, delta);
  } else if (state.viewMode === 'month') {
    state.cursorDate = addMonths(cur, delta);
  } else {
    state.cursorDate = addDays(cur, delta * 7);
  }
  state.activeMobileBoardId = findTodayBoardId(state.cursorDate);
  closeCalendarPicker();
  renderAll();
}

function jumpToDate(dateStr) {
  if (!isValidDateStr(dateStr)) return;
  state.cursorDate = dateStr;
  state.activeMobileBoardId = findTodayBoardId(dateStr);
  closeCalendarPicker();
  renderAll();
}

function jumpToMonth(ymStr) {
  if (typeof ymStr !== 'string' || !/^\d{4}-\d{2}$/.test(ymStr)) return;
  const todayStr = getLocalDateStr();
  state.cursorDate = todayStr.startsWith(ymStr) ? todayStr : `${ymStr}-01`;
  state.activeMobileBoardId = findTodayBoardId(state.cursorDate);
  closeCalendarPicker();
  renderAll();
}

function jumpToToday() {
  state.cursorDate = getLocalDateStr();
  state.activeMobileBoardId = findTodayBoardId(state.cursorDate);
  closeCalendarPicker();
  renderAll();
}

// --- Sketchy Context-Aware Date / Week / Month Popover Picker ---
const calendarPickerState = {
  open: false,
  panel: 'days', // 'days' | 'months'
  year: new Date().getFullYear(),
  monthIdx: new Date().getMonth()
};

function positionCalendarPicker() {
  const popover = document.getElementById('calendar-picker-popover');
  const trigger = document.getElementById('calendar-picker-trigger');
  if (!popover || !trigger || popover.classList.contains('hidden')) return;

  const rect = trigger.getBoundingClientRect();
  const popW = Math.min(336, window.innerWidth - 16);
  const popH = popover.offsetHeight || 330;

  let left = rect.left + rect.width / 2 - popW / 2;
  left = Math.max(8, Math.min(left, window.innerWidth - popW - 8));

  const spaceBelow = window.innerHeight - rect.bottom - 10;
  let top = rect.bottom + 8;
  if (spaceBelow < popH && rect.top > popH + 16) {
    top = rect.top - popH - 8;
  }

  popover.style.width = `${popW}px`;
  popover.style.left = `${Math.round(left)}px`;
  popover.style.top = `${Math.round(Math.max(8, top))}px`;
}

function getCalendarPickerModeMeta(mode) {
  if (mode === 'day') {
    return { badge: 'Chọn theo Ngày', todayLabel: 'Hôm nay', hint: 'Bấm ngày để xem lại' };
  }
  if (mode === 'month') {
    return { badge: 'Chọn Tháng / Năm', todayLabel: 'Tháng này', hint: 'Bấm tháng để mở lịch' };
  }
  return { badge: 'Chọn theo Tuần', todayLabel: 'Tuần này', hint: 'Bấm tuần để chuyển nhanh' };
}

function renderCalendarPickerDaysHtml(cursor, todayStr, streakSet, mode) {
  const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const headerHtml = weekdays.map((w, idx) => `
    <div class="text-center text-[10px] font-black pb-1 ${idx >= 5 ? 'text-rose-600 dark:text-rose-400' : 'text-stone-500 dark:text-stone-400'}">${w}</div>
  `).join('');

  const gridCells = getMonthGridDates(calendarPickerState.year, calendarPickerState.monthIdx);
  const activeWeekStart = getWeekStartStr(cursor);
  const rows = [];
  for (let i = 0; i < gridCells.length; i += 7) {
    rows.push(gridCells.slice(i, i + 7));
  }

  const rowsHtml = rows.map(row => {
    const rowWeekStart = getWeekStartStr(row[0].dateStr);
    const isWeekSelected = mode === 'week' && rowWeekStart === activeWeekStart;
    const rowCls = [
      'picker-week-row',
      mode === 'week' ? 'is-week-mode' : '',
      isWeekSelected ? 'is-week-selected' : ''
    ].filter(Boolean).join(' ');

    const daysHtml = row.map(cell => {
      const items = getTasksForDate(cell.dateStr);
      const total = items.length;
      const done = items.filter(it => it.completed).length;
      const isToday = cell.dateStr === todayStr;
      const isDaySelected = mode === 'day' && cell.dateStr === cursor;
      const isWeekend = cell.dayOfWeek === 0 || cell.dayOfWeek === 6;
      const hasStreak = streakSet.has(cell.dateStr);

      let dotHtml = '';
      if (total > 0 || hasStreak) {
        const dots = [];
        if (total > 0 && done === total) {
          dots.push('<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>');
        } else if (total > 0) {
          dots.push('<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>');
        }
        if (hasStreak) {
          dots.push('<span class="w-1.5 h-1.5 rounded-full bg-orange-500"></span>');
        }
        dotHtml = `<span class="flex items-center justify-center gap-0.5 h-1.5">${dots.join('')}</span>`;
      } else {
        dotHtml = '<span class="h-1.5"></span>';
      }

      const btnCls = [
        'picker-day-btn',
        cell.inMonth ? '' : 'is-outside',
        isWeekend ? 'is-weekend' : '',
        isToday ? 'is-today' : '',
        isDaySelected ? 'is-day-selected' : ''
      ].filter(Boolean).join(' ');

      return `
        <button type="button" data-picker-date="${cell.dateStr}" class="${btnCls}" title="${escapeHtml(formatFullDateVN(cell.dateStr))}${total > 0 ? ` (${done}/${total} việc)` : ''}">
          <span class="leading-none">${cell.dayNum}</span>
          ${dotHtml}
        </button>
      `;
    }).join('');

    return `<div class="${rowCls}">${daysHtml}</div>`;
  }).join('');

  return `
    <div class="grid grid-cols-7 gap-0.5 px-0.5">${headerHtml}</div>
    <div class="space-y-1 mt-0.5">${rowsHtml}</div>
  `;
}

function renderCalendarPickerMonthsHtml(cursor, todayStr) {
  const activeYm = cursor.slice(0, 7);
  const currentYm = todayStr.slice(0, 7);
  const year = calendarPickerState.year;

  const cards = [];
  for (let m = 0; m < 12; m++) {
    const ymStr = `${year}-${String(m + 1).padStart(2, '0')}`;
    const isSelected = ymStr === activeYm;
    const isCurrent = ymStr === currentYm;
    const cls = [
      'picker-month-btn',
      isSelected ? 'is-month-selected' : '',
      isCurrent ? 'is-current-month' : ''
    ].filter(Boolean).join(' ');

    cards.push(`
      <button type="button" data-picker-month="${ymStr}" class="${cls}">
        <div class="text-xs font-black">Tháng ${m + 1}</div>
        <div class="text-[10px] font-bold opacity-75 mt-0.5">
          ${isCurrent ? 'Hiện tại' : (isSelected ? 'Đang xem' : `${year}`)}
        </div>
      </button>
    `);
  }
  return `<div class="grid grid-cols-3 gap-2 py-1">${cards.join('')}</div>`;
}

function renderCalendarPickerPopover() {
  const content = document.getElementById('calendar-picker-content');
  const popover = document.getElementById('calendar-picker-popover');
  if (!content || !popover) return;

  const mode = state.viewMode || 'week';
  const cursor = state.cursorDate || getLocalDateStr();
  const todayStr = getLocalDateStr();
  const meta = getCalendarPickerModeMeta(mode);
  const isMonthsPanel = calendarPickerState.panel === 'months';
  const streakSet = getStreakDateSet();

  const headerTitle = isMonthsPanel
    ? `Năm ${calendarPickerState.year}`
    : `Tháng ${calendarPickerState.monthIdx + 1} / ${calendarPickerState.year} ▾`;

  const bodyHtml = isMonthsPanel
    ? renderCalendarPickerMonthsHtml(cursor, todayStr)
    : renderCalendarPickerDaysHtml(cursor, todayStr, streakSet, mode);

  const legendHtml = isMonthsPanel
    ? `<span class="text-[10px] font-bold text-stone-500 dark:text-stone-400">${escapeHtml(meta.hint)}</span>`
    : `
      <span class="inline-flex items-center gap-2 text-[10px] font-bold text-stone-500 dark:text-stone-400">
        <span class="inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Xong</span>
        <span class="inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Việc</span>
      </span>
    `;

  content.innerHTML = `
    <div class="flex items-center justify-between gap-2 mb-2">
      <span class="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-pink-200 text-stone-900 border border-stone-800 shadow-[1px_1px_0px_#292524]">
        ${sketchyHtml('calendar', { size: 12, accent: '#fef08a', animate: false })}
        <span>${escapeHtml(meta.badge)}</span>
      </span>
      <button type="button" data-picker-action="close" class="w-6 h-6 rounded-lg border border-stone-300 dark:border-stone-600 bg-stone-100 dark:bg-stone-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-black text-stone-700 dark:text-stone-200 flex items-center justify-center" title="Đóng lịch">✕</button>
    </div>

    <div class="flex items-center justify-between gap-1.5 mb-2.5">
      <button type="button" data-picker-action="prev" class="btn-cute bg-stone-100 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-100 p-1.5" title="${isMonthsPanel ? 'Năm trước' : 'Tháng trước'}">
        ${sketchyHtml('chevron-left', { size: 15, animate: false })}
      </button>
      <button type="button" data-picker-action="toggle-panel" class="flex-1 py-1 px-2.5 rounded-xl border-2 border-stone-800 dark:border-stone-400 bg-amber-50/90 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-stone-700 text-xs font-black text-stone-800 dark:text-stone-100 transition text-center" title="${isMonthsPanel ? 'Quay lại chọn ngày' : 'Chọn nhanh tháng / năm'}">
        ${escapeHtml(headerTitle)}
      </button>
      <button type="button" data-picker-action="next" class="btn-cute bg-stone-100 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-100 p-1.5" title="${isMonthsPanel ? 'Năm sau' : 'Tháng sau'}">
        ${sketchyHtml('chevron-right', { size: 15, animate: false })}
      </button>
    </div>

    ${bodyHtml}

    <div class="mt-2.5 pt-2 border-t border-dashed border-stone-300 dark:border-stone-700 flex items-center justify-between gap-2">
      <button type="button" data-picker-action="today" class="btn-cute bg-emerald-200 hover:bg-emerald-300 text-stone-900 text-[11px] font-black px-2.5 py-1">
        ${sketchyHtml('history', { size: 13, accent: '#fef08a', animate: false })}
        <span>${escapeHtml(meta.todayLabel)}</span>
      </button>
      ${legendHtml}
    </div>
  `;

  hydrateSketchy(popover);
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(positionCalendarPicker);
  } else {
    positionCalendarPicker();
  }
}

function openCalendarPicker() {
  const popover = document.getElementById('calendar-picker-popover');
  const trigger = document.getElementById('calendar-picker-trigger');
  if (!popover || !trigger) return;

  const dt = parseLocalDateStr(state.cursorDate || getLocalDateStr());
  calendarPickerState.year = dt.getFullYear();
  calendarPickerState.monthIdx = dt.getMonth();
  calendarPickerState.panel = state.viewMode === 'month' ? 'months' : 'days';
  calendarPickerState.open = true;

  popover.classList.remove('hidden');
  trigger.setAttribute('aria-expanded', 'true');
  renderCalendarPickerPopover();
  positionCalendarPicker();
}

function closeCalendarPicker() {
  const popover = document.getElementById('calendar-picker-popover');
  const trigger = document.getElementById('calendar-picker-trigger');
  calendarPickerState.open = false;
  popover?.classList.add('hidden');
  trigger?.setAttribute('aria-expanded', 'false');
}

function toggleCalendarPicker() {
  if (calendarPickerState.open) closeCalendarPicker();
  else openCalendarPicker();
}

// --- DOM Rendering ---
function renderAll() {
  updateCalendarNavUI();
  renderMobileTabs();
  renderBoards();
  renderStats();
  populateBoardSelectOptions();
  hydrateSketchy(document);
  syncMobileStickyOffset();
}

function renderMobileTabs() {
  const container = document.getElementById('mobile-tabs-container');
  if (!container) return;

  if (!isMobileViewport() || state.boards.length === 0 || state.viewMode !== 'week') {
    container.classList.add('hidden');
    return;
  }

  container.classList.remove('hidden');

  if (!state.activeMobileBoardId || !state.boards.some(b => b.id === state.activeMobileBoardId)) {
    state.activeMobileBoardId = findTodayBoardId(state.cursorDate);
  }

  const weekDates = getWeekDates(getWeekStartStr(state.cursorDate));
  const todayStr = getLocalDateStr();

  container.innerHTML = state.boards.map(board => {
    const isActive = board.id === state.activeMobileBoardId;
    const boardDateStr = getDateForBoardInWeek(board, weekDates);
    const isToday = boardDateStr ? boardDateStr === todayStr : isBoardMatchingDay(board.title);
    const taskCount = getTasksForBoardInWeek(board, weekDates).length;
    const shortDate = boardDateStr ? formatShortDateVN(boardDateStr) : '';
    const displayTitle = sanitizeBoardTitle(board.title) || board.title;
    const boardMeta = getBoardSketchyMeta({ ...board, title: displayTitle });

    return `
      <button 
        type="button"
        data-mobile-board-id="${board.id}"
        onclick="setActiveMobileBoard('${board.id}')"
        class="flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition btn-cute ${
          isActive 
            ? 'bg-pink-400 text-stone-900 shadow-[2px_2px_0px_#292524]' 
            : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
        }"
      >
        <span class="w-2.5 h-2.5 rounded-full border border-stone-800 flex-shrink-0" style="background-color: ${board.color}"></span>
        <span>${escapeHtml(displayTitle)}${shortDate ? ` · ${shortDate}` : ''}</span>
        <span class="inline-flex items-center flex-shrink-0">${sketchyHtml(boardMeta.key, { size: 13, accent: boardMeta.accent, animate: false })}</span>
        ${isToday ? '<span class="w-1.5 h-1.5 rounded-full bg-rose-600 flex-shrink-0" title="Hôm nay"></span>' : ''}
        <span class="text-[10px] px-1.5 py-0.2 rounded-full border border-stone-800 ${isActive ? 'bg-white text-stone-900' : 'bg-stone-200 dark:bg-stone-700'}">${taskCount}</span>
      </button>
    `;
  }).join('');

  requestAnimationFrame(() => {
    const activeChip = container.querySelector(`[data-mobile-board-id="${state.activeMobileBoardId}"]`);
    if (activeChip) {
      const targetLeft = activeChip.offsetLeft - (container.clientWidth / 2) + (activeChip.clientWidth / 2);
      container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }
  });
}

function setActiveMobileBoard(boardId) {
  state.activeMobileBoardId = boardId;
  renderMobileTabs();
  if (state.layout === 'grid') {
    const el = document.querySelector(`.board-column[data-board-id="${boardId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return;
  }
  renderBoards();
  hydrateSketchy(document.getElementById('boards-container'));
}

function stepMobileBoard(delta) {
  if (!isMobileViewport() || state.viewMode !== 'week' || state.layout === 'grid' || state.boards.length < 2) return;
  const idx = state.boards.findIndex(b => b.id === state.activeMobileBoardId);
  if (idx === -1) return;
  const nextIdx = (idx + delta + state.boards.length) % state.boards.length;
  setActiveMobileBoard(state.boards[nextIdx].id);
}

function setupMobileSwipeNavigation() {
  const container = document.getElementById('boards-container');
  if (!container) return;
  let touchStart = null;

  container.addEventListener('touchstart', (e) => {
    if (!isMobileViewport() || state.viewMode !== 'week' || state.layout === 'grid' || e.touches.length !== 1) return;
    if (e.target.closest('button, a, input, select, textarea, label')) return;
    touchStart = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now()
    };
  }, { passive: true });

  container.addEventListener('touchend', (e) => {
    if (!touchStart || !isMobileViewport() || state.viewMode !== 'week' || state.layout === 'grid' || e.changedTouches.length !== 1) {
      touchStart = null;
      return;
    }
    const dx = e.changedTouches[0].clientX - touchStart.x;
    const dy = e.changedTouches[0].clientY - touchStart.y;
    const dt = Date.now() - touchStart.time;
    touchStart = null;
    if (dt < 550 && Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      stepMobileBoard(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
}

function renderBoards() {
  const container = document.getElementById('boards-container');
  if (!container) return;

  container.classList.remove('view-day-mode', 'view-month-mode');
  if (state.layout === 'grid' && state.viewMode !== 'month') {
    container.classList.add('layout-grid');
  } else {
    container.classList.remove('layout-grid');
  }

  if (state.boards.length === 0 && state.viewMode !== 'month') {
    container.innerHTML = `
      <div class="col-span-full py-16 text-center text-stone-500 dark:text-stone-400">
        <div class="mb-2 flex justify-center">${window.Sketchy ? window.Sketchy.emptyState('no-boards') : ''}</div>
        <p class="font-bold text-base text-stone-700 dark:text-stone-200">Chưa có bảng thời gian biểu nào</p>
        <p class="text-xs mt-1">Bấm nút "Thêm Bảng" hoặc "Chọn Mẫu" ở thanh công cụ để tạo bảng mới</p>
      </div>
    `;
    hydrateSketchy(container);
    return;
  }

  if (state.viewMode === 'day') {
    container.classList.add('view-day-mode');
    renderDayView(container);
    return;
  }

  if (state.viewMode === 'month') {
    container.classList.add('view-month-mode');
    renderMonthView(container);
    return;
  }

  renderWeekView(container);
}

function getSkippedItemsForBoard(board, boardDateStr = null) {
  const weekDates = getWeekDates(getWeekStartStr(boardDateStr || state.cursorDate || getLocalDateStr()));
  const checkDates = boardDateStr ? [boardDateStr] : weekDates;
  const skipped = [];
  const seen = new Set();

  for (const task of state.tasks) {
    if (!Array.isArray(task.excludedDates) || task.excludedDates.length === 0) continue;
    for (const dStr of checkDates) {
      if (!task.excludedDates.includes(dStr)) continue;
      const resolved = resolveTaskForDate(task, dStr, { includeExcluded: true });
      if (!resolved || !resolved.skipped) continue;
      if (resolved.viewTask.boardId !== board.id) continue;
      const key = `${task.id}__${dStr}`;
      if (!seen.has(key)) {
        seen.add(key);
        skipped.push(resolved);
      }
    }
  }
  return skipped;
}

function renderBoardColumnHtml(board, items, index, opts = {}) {
  const todayStr = getLocalDateStr();
  const boardDateStr = opts.boardDateStr || null;
  const isToday = boardDateStr ? boardDateStr === todayStr : isBoardMatchingDay(board.title);
  const isPast = boardDateStr ? boardDateStr < todayStr : false;
  const completedCount = items.filter(it => it.completed).length;
  const tapeColor = board.tape || TAPE_CLASSES[index % TAPE_CLASSES.length];
  const dateLabel = boardDateStr
    ? formatShortDateVN(boardDateStr, boardDateStr.slice(0, 4) !== todayStr.slice(0, 4))
    : '';
  const extraClass = opts.extraClass || '';
  const modalDateParam = boardDateStr || state.cursorDate || todayStr;
  const emptyText = opts.emptyText || (isPast ? 'Không có công việc trong ngày này' : 'Chưa có công việc');
  const displayTitle = sanitizeBoardTitle(board.title) || board.title;
  const boardMeta = getBoardSketchyMeta({ ...board, title: displayTitle });
  const skippedItems = getSkippedItemsForBoard(board, boardDateStr);

  return `
    <div class="board-column sketch-box ${isToday ? 'is-today-board' : ''} ${isPast ? 'is-past-board' : ''} ${extraClass}" data-board-id="${board.id}" data-board-date="${boardDateStr || ''}" ondragover="handleBoardDragOver(event)" ondragenter="handleBoardDragEnter(event, '${board.id}')" ondragleave="handleBoardDragLeave(event)" ondrop="handleBoardDrop(event, '${board.id}', '${boardDateStr || ''}')">
      
      <!-- Washi Tape on top of board -->
      <div class="washi-tape ${tapeColor}"></div>

      <!-- Board Header -->
      <div class="px-4 pt-4 pb-2.5 border-b-2 border-stone-800 dark:border-stone-200">
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <div class="flex items-center gap-1.5 overflow-hidden min-w-0">
            <h3 class="font-black text-sm tracking-tight truncate text-stone-800 dark:text-stone-100" title="${escapeHtml(displayTitle)}">
              ${escapeHtml(displayTitle)}
            </h3>
            <span class="board-title-icon inline-flex items-center justify-center flex-shrink-0" title="${escapeHtml(displayTitle)}">${sketchyHtml(boardMeta.key, { size: 15, accent: boardMeta.accent })}</span>
          </div>

          <!-- Board Actions Menu -->
          <div class="flex items-center gap-1 flex-shrink-0">
            ${opts.showDaySwitch && boardDateStr ? `
              <button onclick="setViewMode('day', '${boardDateStr}')" class="px-1.5 py-0.5 rounded-lg hover:bg-sky-100 dark:hover:bg-stone-800 text-[10px] font-black text-sky-700 dark:text-sky-300 transition" title="Phóng to xem riêng ngày ${formatShortDateVN(boardDateStr)}">
                Xem
              </button>
            ` : ''}
            <button onclick="openTaskModalForBoard('${board.id}', '${modalDateParam}')" class="p-1 rounded-lg hover:bg-pink-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition inline-flex items-center justify-center" title="Thêm việc vào bảng này">
              ${sketchyHtml('plus', { size: 15 })}
            </button>
            <button onclick="editBoard('${board.id}')" class="p-1 rounded-lg hover:bg-yellow-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition inline-flex items-center justify-center" title="Chỉnh sửa bảng">
              ${sketchyHtml('edit', { size: 14 })}
            </button>
            <button onclick="deleteBoard('${board.id}')" class="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-600 transition inline-flex items-center justify-center" title="Xóa bảng này">
              ${sketchyHtml('trash', { size: 14 })}
            </button>
          </div>
        </div>

        <div class="flex items-center flex-wrap gap-1.5 mb-2">
          ${dateLabel ? `
            <span class="text-[10px] font-black px-2 py-0.5 rounded-full ${isToday ? 'bg-rose-200 text-rose-900 border border-rose-500' : (isPast ? 'bg-amber-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-400 dark:border-stone-600' : 'bg-sky-100 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200 border border-sky-400 dark:border-sky-700')}">
              ${escapeHtml(dateLabel)}
            </span>
          ` : ''}
          ${isToday ? `
            <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-200 text-rose-900 border border-rose-500">Hôm nay</span>
          ` : ''}
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 border border-stone-800 dark:border-stone-400 text-stone-700 dark:text-stone-300">
            ${completedCount}/${items.length}
          </span>
        </div>

        <!-- Organic Hand-drawn Crayon Underline -->
        <div class="board-crayon-bar" style="background-color: ${board.color};"></div>
      </div>

      <!-- Task List Area -->
      <div class="task-drop-zone p-3 space-y-3 flex-1 overflow-y-auto max-h-[580px]">
        ${items.length === 0 ? `
          <div class="py-7 text-center text-stone-400">
            <div class="mx-auto mb-1 flex items-center justify-center text-stone-700 dark:text-stone-300">
              ${window.Sketchy ? window.Sketchy.emptyState('no-tasks') : ''}
            </div>
            <p class="text-xs font-bold text-stone-600 dark:text-stone-300">${emptyText}</p>
            <button onclick="openTaskModalForBoard('${board.id}', '${modalDateParam}')" class="text-xs text-pink-600 dark:text-pink-400 hover:underline mt-1 font-bold">
              + Thêm công việc
            </button>
          </div>
        ` : items.map(item => renderTaskCard(item, board)).join('')}
      </div>

      ${skippedItems.length > 0 ? `
        <div class="skipped-week-tray px-2.5 py-1.5 border-t border-dashed border-amber-400/70 dark:border-amber-700/70 bg-amber-50/50 dark:bg-amber-950/20 space-y-1 max-h-[88px] overflow-y-auto">
          <div class="text-[10px] font-black text-amber-700 dark:text-amber-300 flex items-center gap-1">
            ${sketchyHtml('pause', { size: 11, animate: false })}
            <span>Đã tạm hủy tuần này (${skippedItems.length})</span>
          </div>
          ${skippedItems.map(sk => `
            <div class="flex items-center justify-between gap-1.5 px-2 py-0.5 rounded-lg bg-white/80 dark:bg-stone-900/80 border border-dashed border-amber-300 dark:border-amber-700 text-[11px]">
              <span class="line-through opacity-75 truncate font-semibold text-stone-700 dark:text-stone-300" title="${escapeHtml(sk.viewTask.title)}">${escapeHtml(sk.viewTask.title)}</span>
              <button type="button" onclick="restoreSkippedTask('${sk.task.id}', '${sk.dateStr}')" class="btn-restore-skipped flex-shrink-0 px-1.5 py-0.5 rounded bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/60 dark:hover:bg-emerald-800 text-emerald-800 dark:text-emerald-200 border border-emerald-400 text-[10px] font-black inline-flex items-center gap-1 transition" title="Khôi phục việc này lại vào tuần">
                ${sketchyHtml('reset', { size: 10, animate: false })} Khôi phục
              </button>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <!-- Quick Add Footer -->
      <div class="p-2 border-t-2 border-stone-800 dark:border-stone-200 bg-stone-50/60 dark:bg-stone-900/60">
        <button onclick="openTaskModalForBoard('${board.id}', '${modalDateParam}')" class="w-full py-1.5 px-3 rounded-xl border-2 border-dashed border-stone-400 dark:border-stone-600 hover:border-pink-500 hover:bg-pink-50 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 text-xs font-bold flex items-center justify-center gap-1.5 transition">
          ${sketchyHtml('pencil', { size: 13, accent: '#fef08a' })}
          <span>${boardDateStr ? `Thêm việc ngày ${formatShortDateVN(boardDateStr)}` : 'Thêm việc cần làm'}</span>
        </button>
      </div>

    </div>
  `;
}

function renderWeekView(container) {
  const weekStartStr = getWeekStartStr(state.cursorDate);
  const weekDates = getWeekDates(weekStartStr);
  let boardsToRender = state.boards;

  if (isMobileViewport() && state.layout !== 'grid' && state.activeMobileBoardId) {
    boardsToRender = state.boards.filter(b => b.id === state.activeMobileBoardId);
  }

  container.innerHTML = boardsToRender.map((board, index) => {
    const boardDateStr = getDateForBoardInWeek(board, weekDates);
    const items = getTasksForBoardInWeek(board, weekDates, { applyFilters: true });
    return renderBoardColumnHtml(board, items, index, {
      boardDateStr,
      showDaySwitch: Boolean(boardDateStr)
    });
  }).join('');
}

function renderDayView(container) {
  const cursor = state.cursorDate || getLocalDateStr();
  const todayStr = getLocalDateStr();
  const weekDates = getWeekDates(getWeekStartStr(cursor));

  const stripHtml = `
    <div class="max-w-4xl mx-auto mb-4">
      <div class="day-week-strip no-scrollbar drag-scroll-x">
        ${weekDates.map(dStr => {
          const dt = parseLocalDateStr(dStr);
          const dayShort = WEEKDAY_SHORT_VN[dt.getDay()];
          const dayItems = getTasksForDate(dStr);
          const doneCount = dayItems.filter(it => it.completed).length;
          const isSelected = dStr === cursor;
          const isToday = dStr === todayStr;
          return `
            <button type="button" onclick="jumpToDate('${dStr}')" class="day-strip-pill ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}">
              <div class="text-[10px] font-black uppercase tracking-wide ${isToday && !isSelected ? 'text-rose-600 dark:text-rose-400' : 'opacity-75'}">${dayShort}</div>
              <div class="text-xs font-black mt-0.5">${formatShortDateVN(dStr)}</div>
              <div class="text-[10px] font-bold mt-0.5 ${dayItems.length > 0 ? 'opacity-90' : 'opacity-45'}">
                ${dayItems.length > 0 ? `${doneCount}/${dayItems.length}` : '—'}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;

  if (hasAnyDayNamedBoard()) {
    const matchedBoard = findBoardForDate(cursor) || state.boards[0];
    const items = getTasksForDate(cursor, { applyFilters: true });
    const dt = parseLocalDateStr(cursor);
    const displayBoard = matchedBoard
      ? { ...matchedBoard, title: WEEKDAY_NAMES_VN[dt.getDay()] }
      : { id: 'day_virtual', title: WEEKDAY_NAMES_VN[dt.getDay()], color: '#f472b6', tape: 'pink' };

    container.innerHTML = `
      ${stripHtml}
      ${renderBoardColumnHtml(displayBoard, items, 0, {
        boardDateStr: cursor,
        extraClass: 'day-view-single-board',
        emptyText: cursor < todayStr ? `Không có công việc nào được ghi vào ngày ${formatShortDateVN(cursor, true)}` : 'Chưa có công việc nào trong ngày này'
      })}
    `;
    return;
  }

  // Non-weekday boards (e.g., dayparts: Buổi Sáng/Trưa/Chiều/Tối or categories)
  const boardsHtml = state.boards.map((board, index) => {
    const items = getTasksForDate(cursor, { applyFilters: true }).filter(it => it.viewTask.boardId === board.id);
    return renderBoardColumnHtml(board, items, index, {
      boardDateStr: cursor
    });
  }).join('');

  container.innerHTML = `
    ${stripHtml}
    <div class="boards-grid ${state.layout === 'grid' ? 'layout-grid' : ''} !p-0">
      ${boardsHtml}
    </div>
  `;
}

function getStreakDateSet() {
  try {
    const raw = localStorage.getItem(LS_KEYS.STREAK);
    const data = raw ? JSON.parse(raw) : { dates: [] };
    return new Set(Array.isArray(data.dates) ? data.dates : []);
  } catch (_) {
    return new Set();
  }
}

function renderMonthView(container) {
  const cursor = state.cursorDate || getLocalDateStr();
  const todayStr = getLocalDateStr();
  const dt = parseLocalDateStr(cursor);
  const year = dt.getFullYear();
  const monthIdx = dt.getMonth();
  const gridCells = getMonthGridDates(year, monthIdx);
  const streakSet = getStreakDateSet();

  const weekdayHeaders = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

  const cellsHtml = gridCells.map(cell => {
    const items = getTasksForDate(cell.dateStr, { applyFilters: true });
    const total = items.length;
    const done = items.filter(it => it.completed).length;
    const isToday = cell.dateStr === todayStr;
    const isSelected = cell.dateStr === cursor;
    const isPast = cell.dateStr < todayStr;
    const hasStreak = streakSet.has(cell.dateStr);

    let badgeClass = 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200';
    if (total > 0 && done === total) {
      badgeClass = 'bg-emerald-200 text-emerald-900 border border-emerald-500';
    } else if (done > 0) {
      badgeClass = 'bg-amber-200 text-amber-900 border border-amber-500';
    }

    const chipsHtml = items.slice(0, 3).map(it => `
      <div class="month-task-chip ${it.completed ? 'is-done' : ''}" title="${escapeHtml(`${it.viewTask.startTime || ''} ${it.viewTask.title}`)}">
        ${it.completed ? '✓ ' : ''}${it.viewTask.startTime ? `<span class="opacity-70">${escapeHtml(it.viewTask.startTime)}</span> ` : ''}${escapeHtml(it.viewTask.title)}
      </div>
    `).join('') + (items.length > 3 ? `<div class="text-[10px] font-black text-pink-600 dark:text-pink-400 px-1">+${items.length - 3} việc</div>` : '');

    return `
      <button type="button" onclick="jumpToDate('${cell.dateStr}')" class="month-day-cell ${cell.inMonth ? '' : 'is-outside'} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''} ${isPast ? 'is-past' : ''}">
        <div class="w-full flex items-center justify-between gap-1">
          <span class="text-xs font-black ${isToday ? 'px-1.5 py-0.5 rounded-full bg-rose-500 text-white' : (cell.dayOfWeek === 0 || cell.dayOfWeek === 6 ? 'text-rose-600 dark:text-rose-400' : 'text-stone-800 dark:text-stone-100')}">
            ${cell.dayNum}
          </span>
          <div class="flex items-center gap-1">
            ${hasStreak ? '<span class="w-1.5 h-1.5 rounded-full bg-orange-500 flex-shrink-0" title="Ngày có hoàn thành việc"></span>' : ''}
            ${total > 0 ? `<span class="text-[9.5px] font-black px-1.5 py-0.2 rounded-full ${badgeClass}">${done}/${total}</span>` : ''}
          </div>
        </div>
        <div class="month-day-chips w-full space-y-1 mt-0.5">
          ${chipsHtml}
        </div>
      </button>
    `;
  }).join('');

  // Selected Day Detail Panel
  const selectedItems = getTasksForDate(cursor, { applyFilters: true });
  const selectedDone = selectedItems.filter(it => it.completed).length;
  const targetBoardForDay = findBoardForDate(cursor) || state.boards[0];
  const targetBoardId = targetBoardForDay ? targetBoardForDay.id : '';
  const isSelectedPast = cursor < todayStr;
  const isSelectedToday = cursor === todayStr;

  container.innerHTML = `
    <div class="month-view-layout">
      <!-- Left/Top: Monthly Sketchy Calendar -->
      <div class="sketch-box bg-white dark:bg-stone-900 p-3 sm:p-4 relative">
        <div class="washi-tape blue"></div>
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b-2 border-stone-800 dark:border-stone-200">
          <div class="flex items-center gap-2">
            <span data-sketchy="calendar" data-size="18" data-accent="#bae6fd"></span>
            <h3 class="font-black text-sm sm:text-base text-stone-800 dark:text-stone-100">${escapeHtml(formatMonthYearVN(cursor))}</h3>
          </div>
          <div class="flex items-center gap-2 text-[10px] sm:text-[11px] font-bold text-stone-500 dark:text-stone-400">
            <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-emerald-300 border border-stone-800"></span>Xong hết</span>
            <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-amber-200 border border-stone-800"></span>Đang làm</span>
            <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-orange-500"></span>Streak</span>
          </div>
        </div>

        <div class="month-calendar-grid mb-1.5">
          ${weekdayHeaders.map((wd, i) => `
            <div class="text-center text-[11px] font-black py-1 ${i >= 5 ? 'text-rose-600 dark:text-rose-400' : 'text-stone-600 dark:text-stone-300'}">${wd}</div>
          `).join('')}
        </div>

        <div class="month-calendar-grid">
          ${cellsHtml}
        </div>
      </div>

      <!-- Right/Bottom: Selected Date Tasks & History Panel -->
      <div class="sketch-box bg-white dark:bg-stone-900 p-3.5 sm:p-4 relative flex flex-col">
        <div class="washi-tape pink"></div>
        <div class="pb-2.5 mb-3 border-b-2 border-stone-800 dark:border-stone-200 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <h4 class="font-black text-sm sm:text-base text-stone-800 dark:text-stone-100">${escapeHtml(formatFullDateVN(cursor))}</h4>
                ${isSelectedToday ? '<span class="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-rose-200 text-rose-900 border border-rose-500">Hôm nay</span>' : ''}
                ${isSelectedPast ? '<span class="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-amber-200 text-amber-950 border border-amber-500">Quá khứ</span>' : ''}
              </div>
              <p class="text-[11px] text-stone-500 dark:text-stone-400 font-bold mt-0.5">
                Hoàn thành ${selectedDone}/${selectedItems.length} công việc
              </p>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="setViewMode('day', '${cursor}')" class="btn-cute bg-sky-200 hover:bg-sky-300 text-stone-900 px-2.5 py-1 text-[11px] font-black">Xem Ngày</button>
              <button type="button" onclick="setViewMode('week', '${cursor}')" class="btn-cute bg-amber-200 hover:bg-amber-300 text-stone-900 px-2.5 py-1 text-[11px] font-black">Xem Tuần</button>
            </div>
          </div>
        </div>

        <div class="space-y-3 flex-1 overflow-y-auto max-h-[520px] pr-0.5">
          ${selectedItems.length === 0 ? `
            <div class="py-8 text-center text-stone-400">
              <div class="mx-auto mb-1 flex items-center justify-center text-stone-700 dark:text-stone-300">
                ${window.Sketchy ? window.Sketchy.emptyState('no-tasks') : ''}
              </div>
              <p class="text-xs font-bold text-stone-600 dark:text-stone-300">
                ${isSelectedPast ? `Không có công việc nào vào ${formatShortDateVN(cursor, true)}` : 'Chưa có công việc trong ngày này'}
              </p>
              ${targetBoardId ? `
                <button type="button" onclick="openTaskModalForBoard('${targetBoardId}', '${cursor}')" class="text-xs text-pink-600 dark:text-pink-400 hover:underline mt-1 font-bold">
                  + Thêm việc vào ngày ${formatShortDateVN(cursor)}
                </button>
              ` : ''}
            </div>
          ` : selectedItems.map(it => renderTaskCard(it, it.board)).join('')}
        </div>

        ${targetBoardId ? `
          <div class="pt-3 mt-3 border-t-2 border-stone-800 dark:border-stone-200">
            <button type="button" onclick="openTaskModalForBoard('${targetBoardId}', '${cursor}')" class="w-full py-2 px-3 rounded-xl border-2 border-dashed border-stone-400 dark:border-stone-600 hover:border-pink-500 hover:bg-pink-50 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 text-xs font-bold flex items-center justify-center gap-1.5 transition">
              ${sketchyHtml('pencil', { size: 13, accent: '#fef08a' })}
              <span>Thêm việc ngày ${formatShortDateVN(cursor, true)}</span>
            </button>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function renderTaskCard(taskOrItem, boardArg = null) {
  const isResolved = Boolean(taskOrItem && taskOrItem.task && taskOrItem.viewTask);
  const task = isResolved ? taskOrItem.task : taskOrItem;
  const viewTask = isResolved ? taskOrItem.viewTask : taskOrItem;
  const board = isResolved ? (taskOrItem.board || boardArg) : boardArg;
  const dateStr = isResolved ? taskOrItem.dateStr : (state.cursorDate || getLocalDateStr());
  const isCompleted = isResolved ? taskOrItem.completed : Boolean(task.completed);
  const subtasks = isResolved
    ? (Array.isArray(taskOrItem.subtasks) ? taskOrItem.subtasks : [])
    : (Array.isArray(task.subtasks) ? task.subtasks : []);
  const showDateBadge = isResolved && Boolean(taskOrItem.showDateBadge);

  const priorityClass = `priority-${viewTask.priority || 'medium'}`;
  const isLive = isTaskLiveNow({ ...viewTask, completed: isCompleted }, board, dateStr);
  const doneSubs = subtasks.filter(s => s.done).length;
  const isRecurring = !isValidDateStr(task.date);

  return `
    <div 
      class="task-item p-3 ${priorityClass} ${isCompleted ? 'completed' : ''} ${isLive ? 'is-live-now' : ''}" 
      draggable="true" 
      data-task-id="${task.id}"
      data-task-date="${dateStr}"
      ondragstart="handleTaskDragStart(event, '${task.id}', '${dateStr}')"
      ondragend="handleTaskDragEnd(event)"
    >
      
      <!-- Stamp when completed -->
      <div class="stamp-completed">ĐÃ XONG! ${sketchyHtml('star', { size: 12, accent: '#fef08a', animate: false })}</div>

      <!-- Top: Crayon Marker Time, Live Badge & Category -->
      <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
        <div class="flex items-center gap-1.5">
          <div class="crayon-highlight text-xs text-stone-900 inline-flex items-center gap-1">
            ${sketchyHtml('clock', { size: 13, accent: '#fef08a' })}
            <span>${viewTask.startTime || '00:00'} - ${viewTask.endTime || '00:00'}</span>
          </div>
          ${showDateBadge ? `
            <span class="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-sky-100 dark:bg-sky-900/60 text-sky-900 dark:text-sky-200 border border-sky-400">
              ${formatShortDateVN(dateStr)}
            </span>
          ` : ''}
          ${isLive ? `
            <span class="live-now-badge">● Đang diễn ra</span>
          ` : ''}
        </div>
        
        <div class="flex items-center gap-1">
          ${isRecurring || viewTask.isHabit || viewTask.habitGroupId ? `
            <span class="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 border border-amber-400 inline-flex items-center justify-center" title="${isRecurring ? 'Lặp lại hàng tuần' : 'Thói quen'}">${sketchyHtml('repeat', { size: 11 })}</span>
          ` : ''}
          ${viewTask.remindMinutes > 0 ? `
            <span class="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-sky-100 text-sky-800 border border-sky-400 inline-flex items-center justify-center" title="Nhắc trước ${viewTask.remindMinutes} phút">${sketchyHtml('bell', { size: 11, accent: '#bae6fd' })}</span>
          ` : ''}
          ${sanitizeCategoryLabel(viewTask.category) ? `
            <span class="badge-tag-cute bg-white dark:bg-stone-700 text-stone-800 dark:text-stone-200">
              ${escapeHtml(sanitizeCategoryLabel(viewTask.category))}
            </span>
          ` : ''}
        </div>
      </div>

      <!-- Main: Checkbox, Sticker or Sketchy Icon and Title -->
      <div class="flex items-start gap-2.5">
        <input 
          type="checkbox" 
          ${isCompleted ? 'checked' : ''} 
          onchange="toggleTaskComplete('${task.id}', '${dateStr}')"
          class="mt-0.5 sm:mt-1 w-5 h-5 sm:w-4 sm:h-4 rounded-md border-2 border-stone-800 text-pink-500 focus:ring-pink-400 cursor-pointer flex-shrink-0"
        >
        ${!state.hideStickers && viewTask.sketchyKey ? `
          <div class="task-card-sticker w-9 h-9 rounded-xl bg-pink-50 dark:bg-stone-800 border-2 border-stone-800 dark:border-stone-500 flex items-center justify-center flex-shrink-0 text-stone-800 dark:text-stone-100 shadow-sm">
            ${sketchyHtml(viewTask.sketchyKey, { size: 22, accent: '#fef08a' })}
          </div>
        ` : (!state.hideStickers && viewTask.iconUrl ? `
          <img src="${viewTask.iconUrl}" alt="sticker" class="task-card-sticker task-sticker-img flex-shrink-0 animate-cute-bounce">
        ` : '')}
        <div class="flex-1 min-w-0">
          <h4 class="task-title font-bold text-xs sm:text-sm text-stone-800 dark:text-stone-100 leading-snug">
            ${escapeHtml(viewTask.title)}
          </h4>
          
          ${viewTask.notes ? `
            <p class="text-[11px] text-stone-500 dark:text-stone-400 mt-1 line-clamp-2 font-medium">
              ${escapeHtml(viewTask.notes)}
            </p>
          ` : ''}
        </div>
      </div>

      ${subtasks.length > 0 ? `
        <div class="mt-2 pt-1.5 border-t border-dashed border-stone-200 dark:border-stone-700 space-y-1">
          <div class="flex items-center justify-between text-[10px] font-bold text-stone-500 dark:text-stone-400">
            <span class="inline-flex items-center gap-1">${sketchyHtml('checklist', { size: 12, accent: '#a7f3d0' })}<span>Checklist (${doneSubs}/${subtasks.length})</span></span>
            <div class="w-16 h-1.5 bg-stone-200 dark:bg-stone-700 rounded-full overflow-hidden">
              <div class="h-full bg-emerald-400 transition-all" style="width: ${Math.round((doneSubs / subtasks.length) * 100)}%"></div>
            </div>
          </div>
          ${subtasks.map(st => `
            <label class="flex items-center gap-1.5 text-[11px] cursor-pointer text-stone-700 dark:text-stone-300 hover:text-pink-600 dark:hover:text-pink-400">
              <input type="checkbox" ${st.done ? 'checked' : ''} onchange="toggleSubtask('${task.id}', '${st.id}', '${dateStr}')" class="w-3.5 h-3.5 rounded border-stone-600 text-emerald-500 cursor-pointer">
              <span class="${st.done ? 'line-through opacity-55' : ''} truncate">${escapeHtml(st.title)}</span>
            </label>
          `).join('')}
        </div>
      ` : ''}

      <!-- Bottom Card Actions -->
      <div class="flex flex-wrap items-center justify-between gap-1.5 mt-2 pt-1.5 border-t border-dashed border-stone-300 dark:border-stone-700">
        <div class="flex items-center gap-1">
          ${viewTask.youtubeUrl ? `
            <button onclick="openTaskYouTube('${task.id}')" class="px-2 py-0.5 rounded-lg bg-rose-100 hover:bg-rose-200 dark:bg-rose-950/70 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700 text-[10px] font-black flex items-center gap-1 transition" title="Phát video / nhạc YouTube đính kèm">
              ${sketchyHtml('play', { size: 11, accent: '#fecdd3' })}<span>YouTube</span>
            </button>
          ` : ''}
          <button onclick="startPomodoroForTask('${task.id}')" class="px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/70 dark:hover:bg-amber-900 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-[10px] font-bold flex items-center gap-1 transition" title="Bắt đầu đồng hồ tập trung cho việc này">
            ${sketchyHtml('timer', { size: 12, accent: '#fde68a' })}<span>Tập trung</span>
          </button>
          <button onclick="openCallForTask('${task.id}', '${dateStr}')" class="px-2 py-0.5 rounded-lg bg-cyan-100 hover:bg-cyan-200 dark:bg-cyan-950/70 dark:hover:bg-cyan-900 text-cyan-800 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-700 text-[10px] font-bold flex items-center gap-1 transition" title="${viewTask.callServerMode === 'fallback' ? 'Call MiroTalk P2P (Đang đồng bộ: Dự phòng)' : viewTask.callServerMode === 'self' ? 'Call MiroTalk P2P (Đang đồng bộ: Tự host)' : 'Mở hoặc vào phòng Call Nhóm / Riêng cho việc này'}">
            ${sketchyHtml('phone', { size: 11, accent: '#a5f3fc' })}<span>Call${viewTask.callServerMode === 'fallback' ? ' · Dự phòng' : (viewTask.callServerMode === 'self' ? ' · Tự host' : '')}</span>
          </button>
        </div>

        <div class="flex items-center gap-2 ml-auto">
          <button type="button" onclick="skipTaskForWeek('${task.id}', '${dateStr}')" class="btn-skip-week text-[11px] font-bold text-stone-500 sm:text-stone-400 hover:text-amber-600 dark:hover:text-amber-400 flex items-center gap-1 py-1 px-1.5 sm:p-0 rounded-lg transition" title="${isRecurring ? 'Tạm hủy riêng trong tuần này (các tuần sau vẫn lặp lại)' : 'Tạm hủy trong tuần này (có thể khôi phục bên dưới)'}">
            ${sketchyHtml('pause', { size: 12 })} Tạm hủy
          </button>
          <button onclick="editTask('${task.id}', '${dateStr}')" class="text-[11px] font-bold text-stone-500 sm:text-stone-400 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 py-1 px-1.5 sm:p-0 rounded-lg transition">
            ${sketchyHtml('edit', { size: 12 })} Sửa
          </button>
          <button onclick="deleteTask('${task.id}', '${dateStr}')" class="text-[11px] font-bold text-stone-500 sm:text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center gap-1 py-1 px-1.5 sm:p-0 rounded-lg transition">
            ${sketchyHtml('trash', { size: 12 })} Xóa
          </button>
        </div>
      </div>

    </div>
  `;
}

// --- Drag & Drop Handlers for Tasks between Boards ---
function handleTaskDragStart(event, taskId, dateStr = null) {
  state.draggedTaskId = taskId;
  state.dragSourceDateStr = isValidDateStr(dateStr) ? dateStr : null;
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', taskId);
  if (event.currentTarget) {
    setTimeout(() => event.currentTarget.classList.add('is-dragging'), 0);
  }
}

function handleTaskDragEnd(event) {
  state.draggedTaskId = null;
  state.dragSourceDateStr = null;
  document.querySelectorAll('.task-item.is-dragging').forEach(el => el.classList.remove('is-dragging'));
  document.querySelectorAll('.board-column.drag-over').forEach(el => el.classList.remove('drag-over'));
}

function handleBoardDragOver(event) {
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
}

function handleBoardDragEnter(event, boardId) {
  event.preventDefault();
  const col = event.currentTarget;
  if (col && col.classList.contains('board-column')) {
    col.classList.add('drag-over');
  }
}

function handleBoardDragLeave(event) {
  const col = event.currentTarget;
  if (col && !col.contains(event.relatedTarget)) {
    col.classList.remove('drag-over');
  }
}

function handleBoardDrop(event, targetBoardId, targetDateStr = '') {
  event.preventDefault();
  document.querySelectorAll('.board-column.drag-over').forEach(el => el.classList.remove('drag-over'));
  const taskId = state.draggedTaskId || event.dataTransfer.getData('text/plain');
  if (!taskId || !targetBoardId) return;

  const task = state.tasks.find(t => t.id === taskId);
  const targetBoard = state.boards.find(b => b.id === targetBoardId);
  if (!task || !targetBoard) return;

  const cleanTargetDate = isValidDateStr(targetDateStr) ? targetDateStr : null;
  const sourceDate = state.dragSourceDateStr;
  let changed = false;

  if (task.boardId !== targetBoardId) {
    task.boardId = targetBoardId;
    changed = true;
  }

  if (isValidDateStr(task.date) && cleanTargetDate && task.date !== cleanTargetDate) {
    task.date = cleanTargetDate;
    changed = true;
  } else if (!isValidDateStr(task.date) && sourceDate && cleanTargetDate && sourceDate !== cleanTargetDate) {
    if (task.completedDates && task.completedDates[sourceDate]) {
      delete task.completedDates[sourceDate];
      task.completedDates[cleanTargetDate] = true;
    }
  }

  if (changed) {
    saveData();
    renderAll();
    showToast(`Đã chuyển "${task.title}" sang ${targetBoard.title}${cleanTargetDate ? ` (${formatShortDateVN(cleanTargetDate)})` : ''}!`);
  }
}

function toggleSubtask(taskId, subtaskId, dateStr = null) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task || !Array.isArray(task.subtasks)) return;
  const targetDate = isValidDateStr(dateStr) ? dateStr : (state.cursorDate || getLocalDateStr());

  if (isValidDateStr(task.date)) {
    const sub = task.subtasks.find(s => s.id === subtaskId);
    if (!sub) return;
    sub.done = !sub.done;
  } else {
    if (!task.subtasksDoneByDate || typeof task.subtasksDoneByDate !== 'object') {
      task.subtasksDoneByDate = {};
    }
    const list = Array.isArray(task.subtasksDoneByDate[targetDate]) ? [...task.subtasksDoneByDate[targetDate]] : [];
    const idx = list.indexOf(subtaskId);
    if (idx === -1) list.push(subtaskId);
    else list.splice(idx, 1);

    if (list.length > 0) task.subtasksDoneByDate[targetDate] = list;
    else delete task.subtasksDoneByDate[targetDate];
  }

  saveData();
  renderBoards();
  hydrateSketchy(document.getElementById('boards-container'));
}

function recordStreakCompletion(dateStr = getLocalDateStr()) {
  try {
    const targetDate = isValidDateStr(dateStr) ? dateStr : getLocalDateStr();
    const raw = localStorage.getItem(LS_KEYS.STREAK);
    const data = raw ? JSON.parse(raw) : { dates: [] };
    if (!Array.isArray(data.dates)) data.dates = [];
    if (!data.dates.includes(targetDate)) {
      data.dates.push(targetDate);
      data.dates = Array.from(new Set(data.dates)).sort().slice(-365);
      localStorage.setItem(LS_KEYS.STREAK, JSON.stringify(data));
    }
  } catch (_) {}
}

function syncStreakForDate(dateStr) {
  if (!isValidDateStr(dateStr)) return;
  const dayItems = getTasksForDate(dateStr);
  const completedInDay = dayItems.filter(it => it.completed).length;
  if (completedInDay > 0) {
    recordStreakCompletion(dateStr);
    return;
  }
  try {
    const raw = localStorage.getItem(LS_KEYS.STREAK);
    const data = raw ? JSON.parse(raw) : { dates: [] };
    if (Array.isArray(data.dates) && data.dates.includes(dateStr)) {
      data.dates = data.dates.filter(d => d !== dateStr);
      localStorage.setItem(LS_KEYS.STREAK, JSON.stringify(data));
    }
  } catch (_) {}
}

function computeCurrentStreak() {
  try {
    const raw = localStorage.getItem(LS_KEYS.STREAK);
    const data = raw ? JSON.parse(raw) : { dates: [] };
    const dateSet = new Set(data.dates || []);
    if (dateSet.size === 0) return 0;

    let streak = 0;
    const cursor = new Date();
    const todayStr = getLocalDateStr(cursor);
    if (!dateSet.has(todayStr)) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (dateSet.has(getLocalDateStr(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  } catch (_) {
    return 0;
  }
}

function renderStats() {
  const periodItems = getActivePeriodItems();
  const total = periodItems.length;
  const completed = periodItems.filter(it => it.completed).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  const ring = document.getElementById('stat-progress-ring');
  if (ring) {
    ring.setAttribute('stroke-dasharray', `${percent}, 100`);
  }

  const percentText = document.getElementById('stat-percent-text');
  if (percentText) {
    percentText.textContent = `${percent}%`;
  }

  const badge = document.getElementById('stat-summary-badge');
  if (badge) {
    badge.textContent = `${completed}/${total} việc`;
  }

  const streakText = document.getElementById('stat-streak-text');
  if (streakText) {
    const streak = computeCurrentStreak();
    streakText.textContent = `${streak} ngày`;
  } else {
    const streakBadge = document.getElementById('stat-streak-badge');
    if (streakBadge) {
      const streak = computeCurrentStreak();
      streakBadge.innerHTML = `${sketchyHtml('flame', { size: 13, accent: '#fb923c' })} <span>${streak} ngày</span>`;
    }
  }

  const msg = document.getElementById('stat-status-message');
  if (msg) {
    const cursor = state.cursorDate || getLocalDateStr();
    const scopeText = state.viewMode === 'day'
      ? `Ngày ${formatShortDateVN(cursor, true)}`
      : (state.viewMode === 'month'
          ? formatMonthYearVN(cursor)
          : `Tuần ${formatWeekRangeVN(getWeekStartStr(cursor))}`);

    if (total === 0) {
      msg.textContent = `${scopeText}: Chưa có công việc nào được ghi.`;
    } else if (percent === 100) {
      msg.textContent = `${scopeText}: Tuyệt vời! Đã hoàn thành 100% mục tiêu.`;
    } else if (percent >= 50) {
      msg.textContent = `${scopeText}: Đã hoàn thành hơn một nửa kế hoạch.`;
    } else {
      msg.textContent = `${scopeText}: Đã xong ${completed}/${total} công việc.`;
    }
  }
}

function populateBoardSelectOptions() {
  const select = document.getElementById('task-board-id');
  if (!select) return;

  select.innerHTML = state.boards.map(b => `
    <option value="${b.id}">${escapeHtml(b.title)}</option>
  `).join('');
}

function renderModalSubtasks() {
  const container = document.getElementById('task-subtasks-list');
  if (!container) return;
  if (modalSubtasks.length === 0) {
    container.innerHTML = '<p class="text-[11px] text-stone-400 italic">Chưa có mục con nào</p>';
    return;
  }
  container.innerHTML = modalSubtasks.map((st, idx) => `
    <div class="flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-xs">
      <label class="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
        <input type="checkbox" ${st.done ? 'checked' : ''} onchange="toggleModalSubtaskDone(${idx})" class="w-3.5 h-3.5 rounded text-emerald-500">
        <span class="${st.done ? 'line-through opacity-55' : ''} truncate font-semibold">${escapeHtml(st.title)}</span>
      </label>
      <button type="button" onclick="removeModalSubtask(${idx})" class="text-stone-400 hover:text-rose-500 font-bold text-xs">✕</button>
    </div>
  `).join('');
}

function toggleModalSubtaskDone(idx) {
  if (modalSubtasks[idx]) {
    modalSubtasks[idx].done = !modalSubtasks[idx].done;
    renderModalSubtasks();
  }
}

function removeModalSubtask(idx) {
  modalSubtasks.splice(idx, 1);
  renderModalSubtasks();
}

function renderRepeatBoardChips(primaryBoardId) {
  const container = document.getElementById('task-repeat-boards');
  if (!container) return;
  container.innerHTML = state.boards.map(b => {
    const isPrimary = b.id === primaryBoardId;
    return `
      <label class="inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition ${
        isPrimary
          ? 'bg-stone-200 dark:bg-stone-700 border-stone-400 opacity-50 cursor-not-allowed'
          : 'bg-white dark:bg-stone-900 border-stone-800 dark:border-stone-400 hover:bg-amber-100 dark:hover:bg-amber-950/60'
      }">
        <input type="checkbox" class="chk-repeat-board w-3 h-3 rounded text-amber-500" value="${b.id}" ${isPrimary ? 'disabled' : ''}>
        <span>${escapeHtml(b.title)}</span>
      </label>
    `;
  }).join('');
}

function updateTaskRecurrenceUI(mode = 'single') {
  const isWeekly = mode === 'weekly';
  const hiddenInput = document.getElementById('task-repeat-weekly');
  const dateWrap = document.getElementById('task-date-picker-wrap');
  const weeklyWrap = document.getElementById('task-weekly-info-wrap');
  if (hiddenInput) hiddenInput.value = isWeekly ? '1' : '0';
  if (dateWrap) dateWrap.classList.toggle('hidden', isWeekly);
  if (weeklyWrap) weeklyWrap.classList.toggle('hidden', !isWeekly);

  document.querySelectorAll('.btn-task-recurrence').forEach(btn => {
    const active = btn.getAttribute('data-recurrence') === (isWeekly ? 'weekly' : 'single');
    btn.classList.toggle('bg-pink-300', active);
    btn.classList.toggle('text-stone-900', active);
    btn.classList.toggle('font-black', active);
    btn.classList.toggle('text-stone-600', !active);
    btn.classList.toggle('dark:text-stone-300', !active);
  });
}

function updateTaskDateHint() {
  const dateInput = document.getElementById('task-date');
  const hint = document.getElementById('task-date-weekday-hint');
  if (!dateInput || !hint) return;
  const val = dateInput.value;
  hint.textContent = isValidDateStr(val) ? formatFullDateVN(val) : '';
}

function computeDefaultDateForBoard(boardId, explicitDateStr = null) {
  if (isValidDateStr(explicitDateStr)) return explicitDateStr;
  const cursor = state.cursorDate || getLocalDateStr();
  if (state.viewMode !== 'week') return cursor;
  const board = state.boards.find(b => b.id === boardId);
  const weekDates = getWeekDates(getWeekStartStr(cursor));
  return getDateForBoardInWeek(board, weekDates) || cursor;
}

// --- Task CRUD Operations ---
function openTaskModal(taskId = null, presetBoardId = null, presetDateStr = null) {
  const modal = document.getElementById('modal-task');
  const titleElem = document.getElementById('modal-task-title');
  const form = document.getElementById('form-task');

  resetModalDragPositions(modal);
  form.reset();
  populateBoardSelectOptions();

  const iconUrlInput = document.getElementById('task-icon-url');
  const sketchyKeyInput = document.getElementById('task-sketchy-key');
  const badge = document.getElementById('task-selected-icon-badge');
  const badgeImg = document.getElementById('task-selected-icon-img');
  const badgeSketchy = document.getElementById('task-selected-sketchy-preview');
  const badgeName = document.getElementById('task-selected-icon-name');
  const ytInput = document.getElementById('task-youtube-url');
  const remindSelect = document.getElementById('task-remind-minutes');
  const habitCheck = document.getElementById('task-is-habit');
  const taskDateInput = document.getElementById('task-date');
  const effFromInput = document.getElementById('task-effective-from');
  const contextDateInput = document.getElementById('task-context-date');

  if (taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    const contextDate = isValidDateStr(presetDateStr) ? presetDateStr : (task.date || state.cursorDate || getLocalDateStr());
    const resolved = resolveTaskForDate(task, contextDate);
    const vTask = resolved ? resolved.viewTask : task;

    titleElem.textContent = 'Chỉnh Sửa Việc Cần Làm';
    document.getElementById('task-id').value = task.id;
    document.getElementById('task-board-id').value = vTask.boardId || task.boardId;
    document.getElementById('task-title').value = vTask.title;
    document.getElementById('task-start-time').value = vTask.startTime || '';
    document.getElementById('task-end-time').value = vTask.endTime || '';
    document.getElementById('task-category').value = vTask.category || 'Học bài';
    document.getElementById('task-priority').value = vTask.priority || 'medium';
    document.getElementById('task-notes').value = vTask.notes || '';
    if (ytInput) ytInput.value = vTask.youtubeUrl || '';
    if (remindSelect) remindSelect.value = String(vTask.remindMinutes || 0);
    if (habitCheck) habitCheck.checked = Boolean(vTask.isHabit || task.habitGroupId);
    if (contextDateInput) contextDateInput.value = contextDate;

    if (isValidDateStr(task.date)) {
      updateTaskRecurrenceUI('single');
      if (taskDateInput) taskDateInput.value = task.date;
      if (effFromInput) effFromInput.value = getWeekStartStr(task.date);
    } else {
      updateTaskRecurrenceUI('weekly');
      if (taskDateInput) taskDateInput.value = contextDate;
      if (effFromInput) effFromInput.value = isValidDateStr(task.effectiveFrom) ? task.effectiveFrom : getWeekStartStr(contextDate);
    }
    updateTaskDateHint();

    modalSubtasks = Array.isArray(resolved?.subtasks)
      ? resolved.subtasks.map(s => ({ ...s }))
      : (Array.isArray(task.subtasks) ? task.subtasks.map(s => ({ ...s })) : []);
    renderRepeatBoardChips(vTask.boardId || task.boardId);

    if (iconUrlInput) iconUrlInput.value = vTask.iconUrl || '';
    if (sketchyKeyInput) sketchyKeyInput.value = vTask.sketchyKey || '';

    if (vTask.sketchyKey && badge) {
      if (badgeImg) badgeImg.classList.add('hidden');
      if (badgeSketchy) {
        badgeSketchy.innerHTML = sketchyHtml(vTask.sketchyKey, { size: 18, accent: '#fef08a', animate: false });
        badgeSketchy.classList.remove('hidden');
        badgeSketchy.classList.add('inline-flex');
      }
      if (badgeName) badgeName.textContent = `Sketchy (${vTask.sketchyKey})`;
      badge.classList.remove('hidden');
      badge.classList.add('flex');
    } else if (vTask.iconUrl && badge) {
      if (badgeSketchy) {
        badgeSketchy.innerHTML = '';
        badgeSketchy.classList.add('hidden');
        badgeSketchy.classList.remove('inline-flex');
      }
      if (badgeImg) {
        badgeImg.src = vTask.iconUrl;
        badgeImg.classList.remove('hidden');
      }
      if (badgeName) badgeName.textContent = 'Sticker いらすとや';
      badge.classList.remove('hidden');
      badge.classList.add('flex');
    } else if (badge) {
      badge.classList.add('hidden');
      badge.classList.remove('flex');
    }
  } else {
    titleElem.textContent = 'Viết Việc Cần Làm Mới';
    document.getElementById('task-id').value = '';
    if (ytInput) ytInput.value = '';
    if (remindSelect) remindSelect.value = '0';
    if (habitCheck) habitCheck.checked = false;
    modalSubtasks = [];

    if (iconUrlInput) iconUrlInput.value = '';
    if (sketchyKeyInput) sketchyKeyInput.value = '';
    if (badgeSketchy) {
      badgeSketchy.innerHTML = '';
      badgeSketchy.classList.add('hidden');
      badgeSketchy.classList.remove('inline-flex');
    }
    if (badgeImg) badgeImg.classList.remove('hidden');
    if (badge) {
      badge.classList.add('hidden');
      badge.classList.remove('flex');
    }

    const defaultBoardId = presetBoardId
      || (presetDateStr ? findBoardForDate(presetDateStr)?.id : null)
      || (isMobileViewport() && state.viewMode === 'week' ? state.activeMobileBoardId : null)
      || findTodayBoardId(state.cursorDate)
      || (state.boards[0]?.id || '');

    if (defaultBoardId) {
      document.getElementById('task-board-id').value = defaultBoardId;
    }
    const defaultDate = computeDefaultDateForBoard(defaultBoardId, presetDateStr);
    if (contextDateInput) contextDateInput.value = defaultDate;
    if (taskDateInput) taskDateInput.value = defaultDate;
    if (effFromInput) effFromInput.value = getWeekStartStr(defaultDate);
    updateTaskRecurrenceUI('single');
    updateTaskDateHint();

    renderRepeatBoardChips(document.getElementById('task-board-id').value);

    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    document.getElementById('task-start-time').value = `${h}:00`;
    document.getElementById('task-end-time').value = `${String((now.getHours() + 1) % 24).padStart(2, '0')}:00`;
  }

  renderModalSubtasks();
  modal.classList.remove('hidden');
  hydrateSketchy(modal);
}

function openTaskModalForBoard(boardId, dateStr = null) {
  openTaskModal(null, boardId, dateStr);
}

function editTask(taskId, dateStr = null) {
  openTaskModal(taskId, null, dateStr);
}

function toggleTaskComplete(taskId, dateStr = null) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;
  const targetDate = isValidDateStr(dateStr)
    ? dateStr
    : (isValidDateStr(task.date) ? task.date : (state.cursorDate || getLocalDateStr()));

  let isNowDone = false;
  if (isValidDateStr(task.date)) {
    task.completed = !task.completed;
    isNowDone = task.completed;
  } else {
    if (!task.completedDates || typeof task.completedDates !== 'object') {
      task.completedDates = {};
    }
    isNowDone = !Boolean(task.completedDates[targetDate]);
    if (isNowDone) task.completedDates[targetDate] = true;
    else delete task.completedDates[targetDate];
    if (targetDate === getLocalDateStr()) {
      task.completed = isNowDone;
    }
  }

  syncStreakForDate(targetDate);
  saveData();
  renderAll();
  showToast(isNowDone ? 'Tuyệt vời! Đã hoàn thành 1 việc ⭐' : 'Đã đổi trạng thái sang chưa xong.');
}

function deleteTask(taskId, contextDateStr = null) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;

  const targetDate = isValidDateStr(contextDateStr) ? contextDateStr : (state.cursorDate || getLocalDateStr());
  const isRecurring = !isValidDateStr(task.date);
  const pastCompletionDates = isRecurring && task.completedDates
    ? Object.keys(task.completedDates).filter(d => task.completedDates[d] && d < targetDate)
    : [];

  if (isRecurring && pastCompletionDates.length > 0) {
    if (!confirm(`"${task.title}" là việc lặp lại và đã có lịch sử hoàn thành ở ${pastCompletionDates.length} ngày trước.\nBấm OK để ngừng lặp từ ngày ${formatShortDateVN(targetDate, true)} trở đi (vẫn giữ nguyên lịch sử quá khứ).`)) {
      return;
    }
    if (!isValidDateStr(task.endedBefore) || targetDate < task.endedBefore) {
      task.endedBefore = targetDate;
    }
    if (task.completedDates) delete task.completedDates[targetDate];
    syncStreakForDate(targetDate);
    saveData();
    renderAll();
    showToast(`Đã ngừng lặp từ ${formatShortDateVN(targetDate, true)} (lịch sử cũ vẫn được giữ).`);
    return;
  }

  if (confirm('Bạn có chắc muốn xóa việc cần làm này không?')) {
    const affectedDate = isValidDateStr(task.date) ? task.date : targetDate;
    state.tasks = state.tasks.filter(t => t.id !== taskId);
    syncStreakForDate(affectedDate);
    saveData();
    renderAll();
    showToast('Đã xóa việc cần làm khỏi sổ.');
  }
}

function setTaskWeekSkipped(taskId, contextDateStr = null, shouldSkip = true) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return null;

  const targetDate = isValidDateStr(contextDateStr)
    ? contextDateStr
    : (isValidDateStr(task.date) ? task.date : (state.cursorDate || getLocalDateStr()));

  if (!Array.isArray(task.excludedDates)) task.excludedDates = [];
  if (shouldSkip) {
    if (!task.excludedDates.includes(targetDate)) task.excludedDates.push(targetDate);
    if (task.completedDates) delete task.completedDates[targetDate];
    if (task.subtasksDoneByDate) delete task.subtasksDoneByDate[targetDate];
  } else {
    task.excludedDates = task.excludedDates.filter(d => d !== targetDate);
  }

  syncStreakForDate(targetDate);
  saveData();
  renderAll();
  return { task, targetDate };
}

function skipTaskForWeek(taskId, contextDateStr = null) {
  const res = setTaskWeekSkipped(taskId, contextDateStr, true);
  if (!res) return;
  const isRecurring = !isValidDateStr(res.task.date);
  showToast(
    isRecurring
      ? `Đã tạm hủy "${res.task.title}" trong tuần này (tuần sau vẫn lặp lại).`
      : `Đã tạm hủy "${res.task.title}" trong tuần này (bấm Khôi phục để mở lại).`
  );
}

function restoreSkippedTask(taskId, contextDateStr = null) {
  const res = setTaskWeekSkipped(taskId, contextDateStr, false);
  if (!res) return;
  showToast(`Đã khôi phục "${res.task.title}" trở lại lịch!`);
}

// --- Board CRUD Operations ---
function openBoardModal(boardId = null) {
  const modal = document.getElementById('modal-board');
  const titleElem = document.getElementById('modal-board-title');
  const form = document.getElementById('form-board');

  resetModalDragPositions(modal);
  form.reset();

  if (boardId) {
    const board = state.boards.find(b => b.id === boardId);
    if (!board) return;
    titleElem.textContent = 'Chỉnh Sửa Bảng Sổ Tay';
    document.getElementById('board-id').value = board.id;
    document.getElementById('board-name').value = board.title;
    document.getElementById('board-color').value = board.color || '#f472b6';
  } else {
    titleElem.textContent = 'Thêm Bảng Sổ Tay Mới';
    document.getElementById('board-id').value = '';
    document.getElementById('board-color').value = '#f472b6';
  }

  modal.classList.remove('hidden');
  hydrateSketchy(modal);
}

function editBoard(boardId) {
  openBoardModal(boardId);
}

function deleteBoard(boardId) {
  const board = state.boards.find(b => b.id === boardId);
  if (!board) return;

  const count = state.tasks.filter(t => t.boardId === boardId).length;
  const msg = count > 0 
    ? `Bảng "${board.title}" đang có ${count} việc cần làm. Bạn có chắc muốn xóa cả bảng này không?`
    : `Bạn có muốn xóa bảng "${board.title}" không?`;

  if (confirm(msg)) {
    state.boards = state.boards.filter(b => b.id !== boardId);
    state.tasks = state.tasks.filter(t => t.boardId !== boardId);
    if (state.activeMobileBoardId === boardId) {
      state.activeMobileBoardId = state.boards[0]?.id || null;
    }
    saveData();
    renderAll();
    showToast('Đã xóa bảng thành công!');
  }
}

// --- Event Listeners Setup ---
function setupEventListeners() {
  const mobileToolsBtn = document.getElementById('btn-mobile-tools-toggle');
  const toolsPanel = document.getElementById('header-tools-panel');
  const closeMobileTools = () => {
    if (!toolsPanel || !toolsPanel.classList.contains('is-mobile-open')) return;
    toolsPanel.classList.remove('is-mobile-open');
    mobileToolsBtn?.setAttribute('aria-expanded', 'false');
    syncMobileStickyOffset();
  };

  mobileToolsBtn?.addEventListener('click', () => {
    if (!toolsPanel) return;
    const isOpen = toolsPanel.classList.toggle('is-mobile-open');
    mobileToolsBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    syncMobileStickyOffset();
  });

  toolsPanel?.addEventListener('click', (e) => {
    if (!isMobileViewport()) return;
    const clickedBtn = e.target.closest('button');
    if (clickedBtn && clickedBtn.id !== 'btn-toggle-theme' && clickedBtn.id !== 'btn-toggle-notifications') {
      closeMobileTools();
    }
  });

  // Calendar View Mode (Ngày / Tuần / Tháng) & Period Navigation
  document.querySelectorAll('.btn-view-mode').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-view-mode');
      setViewMode(mode);
    });
  });

  document.getElementById('btn-nav-prev')?.addEventListener('click', () => navigatePeriod(-1));
  document.getElementById('btn-nav-next')?.addEventListener('click', () => navigatePeriod(1));
  document.getElementById('btn-nav-today')?.addEventListener('click', jumpToToday);
  document.getElementById('btn-history-back-now')?.addEventListener('click', jumpToToday);

  const pickerTrigger = document.getElementById('calendar-picker-trigger');
  const pickerPopover = document.getElementById('calendar-picker-popover');
  const jumpDateEl = document.getElementById('input-jump-date');
  const jumpMonthEl = document.getElementById('input-jump-month');

  pickerTrigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleCalendarPicker();
  });

  pickerPopover?.addEventListener('click', (e) => {
    e.stopPropagation();
    const dateBtn = e.target.closest('[data-picker-date]');
    if (dateBtn) {
      const dateStr = dateBtn.getAttribute('data-picker-date');
      if (dateStr) jumpToDate(dateStr);
      return;
    }

    const monthBtn = e.target.closest('[data-picker-month]');
    if (monthBtn) {
      const ymStr = monthBtn.getAttribute('data-picker-month');
      if (!ymStr) return;
      if (state.viewMode === 'month') {
        jumpToMonth(ymStr);
      } else {
        const [y, m] = ymStr.split('-').map(Number);
        calendarPickerState.year = y;
        calendarPickerState.monthIdx = m - 1;
        calendarPickerState.panel = 'days';
        renderCalendarPickerPopover();
      }
      return;
    }

    const actionBtn = e.target.closest('[data-picker-action]');
    if (!actionBtn) return;
    const action = actionBtn.getAttribute('data-picker-action');
    if (action === 'close') {
      closeCalendarPicker();
    } else if (action === 'today') {
      jumpToToday();
    } else if (action === 'toggle-panel') {
      calendarPickerState.panel = calendarPickerState.panel === 'months' ? 'days' : 'months';
      renderCalendarPickerPopover();
    } else if (action === 'prev' || action === 'next') {
      const step = action === 'prev' ? -1 : 1;
      if (calendarPickerState.panel === 'months') {
        calendarPickerState.year += step;
      } else {
        calendarPickerState.monthIdx += step;
        if (calendarPickerState.monthIdx < 0) {
          calendarPickerState.monthIdx = 11;
          calendarPickerState.year -= 1;
        } else if (calendarPickerState.monthIdx > 11) {
          calendarPickerState.monthIdx = 0;
          calendarPickerState.year += 1;
        }
      }
      renderCalendarPickerPopover();
    }
  });

  document.addEventListener('click', (e) => {
    if (!calendarPickerState.open) return;
    if (pickerPopover?.contains(e.target) || pickerTrigger?.contains(e.target)) return;
    closeCalendarPicker();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && calendarPickerState.open) {
      closeCalendarPicker();
    }
  });

  window.addEventListener('scroll', () => {
    if (calendarPickerState.open) positionCalendarPicker();
  }, { passive: true });

  window.addEventListener('resize', () => {
    if (calendarPickerState.open) positionCalendarPicker();
  });

  jumpDateEl?.addEventListener('change', (e) => {
    if (e.target.value) jumpToDate(e.target.value);
  });
  jumpMonthEl?.addEventListener('change', (e) => {
    if (e.target.value) jumpToMonth(e.target.value);
  });

  // Task modal recurrence mode toggle & date/board sync
  document.querySelectorAll('.btn-task-recurrence').forEach(btn => {
    btn.addEventListener('click', () => {
      updateTaskRecurrenceUI(btn.getAttribute('data-recurrence') || 'single');
    });
  });

  document.getElementById('task-date')?.addEventListener('change', (e) => {
    updateTaskDateHint();
    const val = e.target.value;
    if (isValidDateStr(val) && hasAnyDayNamedBoard()) {
      const matchedBoard = findBoardForDate(val);
      const sel = document.getElementById('task-board-id');
      if (matchedBoard && sel && sel.value !== matchedBoard.id) {
        sel.value = matchedBoard.id;
        renderRepeatBoardChips(matchedBoard.id);
      }
    }
  });

  document.getElementById('btn-open-task-modal').addEventListener('click', () => openTaskModal());
  document.getElementById('btn-open-board-modal').addEventListener('click', () => openBoardModal());
  
  // Open 1-Image Poster Export Modal
  const btnOpenImageModal = document.getElementById('btn-open-image-modal');
  if (btnOpenImageModal) {
    btnOpenImageModal.addEventListener('click', openImageExportModal);
  }

  // Open Cute Icons Library Modal (Dashboard-Icons MCP)
  const btnOpenIcons = document.getElementById('btn-open-icons-modal');
  if (btnOpenIcons) {
    btnOpenIcons.addEventListener('click', openIconsModal);
  }

  const btnQuickIcons = document.getElementById('btn-quick-open-icons');
  if (btnQuickIcons) {
    btnQuickIcons.addEventListener('click', openIconsModal);
  }

  document.querySelectorAll('.btn-close-modal').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#modal-task, #modal-board, #modal-templates, #modal-backup, #modal-export-image, #modal-icons').forEach(m => {
        m.classList.add('hidden');
        resetModalDragPositions(m);
      });
    });
  });

  ['modal-task', 'modal-board', 'modal-templates', 'modal-backup', 'modal-export-image', 'modal-icons'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('click', (e) => {
        if (e.target === el) {
          el.classList.add('hidden');
          resetModalDragPositions(el);
        }
      });
    }
  });

  // Pick sticker button inside task modal
  const btnPickTaskSticker = document.getElementById('btn-pick-task-sticker');
  if (btnPickTaskSticker) {
    btnPickTaskSticker.addEventListener('click', () => {
      openIconsModal();
    });
  }

  // Remove sticker/sketchy icon button inside task modal
  const btnRemoveTaskIcon = document.getElementById('btn-remove-task-icon');
  if (btnRemoveTaskIcon) {
    btnRemoveTaskIcon.addEventListener('click', () => {
      const input = document.getElementById('task-icon-url');
      if (input) input.value = '';
      const sketchyInput = document.getElementById('task-sketchy-key');
      if (sketchyInput) sketchyInput.value = '';
      const badgeImg = document.getElementById('task-selected-icon-img');
      if (badgeImg) badgeImg.classList.remove('hidden');
      const badgeSketchy = document.getElementById('task-selected-sketchy-preview');
      if (badgeSketchy) {
        badgeSketchy.innerHTML = '';
        badgeSketchy.classList.add('hidden');
        badgeSketchy.classList.remove('inline-flex');
      }
      const badge = document.getElementById('task-selected-icon-badge');
      if (badge) {
        badge.classList.add('hidden');
        badge.classList.remove('flex');
      }
    });
  }

  // Quick Irasutoya Sticker Palette Buttons in Task Modal
  document.querySelectorAll('.btn-quick-sticker').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const url = e.currentTarget.getAttribute('data-sticker');
      const name = e.currentTarget.getAttribute('data-name');
      const input = document.getElementById('task-icon-url');
      const sketchyInput = document.getElementById('task-sketchy-key');
      const badge = document.getElementById('task-selected-icon-badge');
      const badgeImg = document.getElementById('task-selected-icon-img');
      const badgeSketchy = document.getElementById('task-selected-sketchy-preview');
      const badgeName = document.getElementById('task-selected-icon-name');
      if (input) input.value = url;
      if (sketchyInput) sketchyInput.value = '';
      if (badgeSketchy) {
        badgeSketchy.innerHTML = '';
        badgeSketchy.classList.add('hidden');
        badgeSketchy.classList.remove('inline-flex');
      }
      if (badgeImg) {
        badgeImg.src = url;
        badgeImg.classList.remove('hidden');
      }
      if (badgeName) badgeName.textContent = name;
      if (badge) {
        badge.classList.remove('hidden');
        badge.classList.add('flex');
      }
      showToast(`Đã chọn sticker: ${name}`);
    });
  });

  // Source Switcher Tabs (Irasutoya Stickers vs Sketchy Hand-Drawn vs Dashboard Icons)
  document.querySelectorAll('.btn-source-tab').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const source = e.currentTarget.getAttribute('data-source');
      activeIconSource = source;
      activeIconCategory = 'all';
      iconSearchQuery = '';
      const input = document.getElementById('input-search-icons');
      if (input) input.value = '';

      document.querySelectorAll('.btn-source-tab').forEach(b => {
        b.classList.remove('bg-pink-300', 'bg-amber-300', 'bg-teal-300', 'text-stone-900', 'shadow-[2px_2px_0px_#292524]', 'active-source');
        b.classList.add('bg-stone-100', 'dark:bg-stone-800', 'text-stone-600', 'dark:text-stone-300');
      });
      e.currentTarget.classList.remove('bg-stone-100', 'dark:bg-stone-800', 'text-stone-600', 'dark:text-stone-300');
      const activeBg = source === 'irasutoya' ? 'bg-pink-300' : (source === 'sketchy' ? 'bg-amber-300' : 'bg-teal-300');
      e.currentTarget.classList.add(activeBg, 'text-stone-900', 'shadow-[2px_2px_0px_#292524]', 'active-source');

      // Reset category chips
      document.querySelectorAll('.btn-icon-cat').forEach(b => {
        if (b.getAttribute('data-cat') === 'all') {
          b.classList.add('bg-teal-200', 'text-stone-900', 'border-stone-800');
          b.classList.remove('bg-stone-100', 'dark:bg-stone-800', 'text-stone-600');
        } else {
          b.classList.remove('bg-teal-200', 'text-stone-900', 'border-stone-800');
          b.classList.add('bg-stone-100', 'dark:bg-stone-800', 'text-stone-600', 'dark:text-stone-300');
        }
      });

      renderIconsGrid('all', '');
    });
  });

  // Quick Emoji Insert Buttons in Task Form
  document.querySelectorAll('.btn-insert-emoji').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const emoji = e.currentTarget.textContent.trim();
      const input = document.getElementById('task-title');
      if (input) {
        input.value = `${emoji} ${input.value.trim()}`.trim();
        input.focus();
      }
    });
  });

  // Icon Category Chips
  document.querySelectorAll('.btn-icon-cat').forEach(btn => {
    btn.addEventListener('click', (e) => {
      activeIconCategory = e.currentTarget.getAttribute('data-cat');
      document.querySelectorAll('.btn-icon-cat').forEach(b => {
        b.classList.remove('bg-teal-200', 'text-stone-900', 'border-stone-800');
        b.classList.add('bg-stone-100', 'dark:bg-stone-800', 'text-stone-600', 'dark:text-stone-300');
      });
      e.currentTarget.classList.add('bg-teal-200', 'text-stone-900', 'border-stone-800');
      e.currentTarget.classList.remove('bg-stone-100', 'dark:bg-stone-800', 'text-stone-600');
      renderIconsGrid(activeIconCategory, iconSearchQuery);
    });
  });

  // Icon Search Input
  const inputSearchIcons = document.getElementById('input-search-icons');
  if (inputSearchIcons) {
    inputSearchIcons.addEventListener('input', (e) => {
      iconSearchQuery = e.target.value.toLowerCase().trim();
      renderIconsGrid(activeIconCategory, iconSearchQuery);
    });
  }

  // Poster Ratio Buttons
  document.querySelectorAll('.btn-poster-ratio').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const ratio = e.currentTarget.getAttribute('data-ratio');
      setPosterRatio(ratio);
    });
  });

  // Poster Theme Buttons
  document.querySelectorAll('.btn-poster-theme').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const bg = e.currentTarget.getAttribute('data-bg');
      const border = e.currentTarget.getAttribute('data-border');
      setPosterTheme(bg, border, e.currentTarget);
    });
  });

  // Download Poster Button & Mobile Export Result Controls
  const btnDownloadPoster = document.getElementById('btn-download-poster');
  if (btnDownloadPoster) {
    btnDownloadPoster.addEventListener('click', downloadPosterImage);
  }
  const btnSharePoster = document.getElementById('btn-share-poster');
  if (btnSharePoster) {
    btnSharePoster.addEventListener('click', async () => {
      if (!lastExportedPoster?.blob) return;
      try {
        const file = new File([lastExportedPoster.blob], lastExportedPoster.filename, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Thời Gian Biểu Tanas' });
          return;
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
      const linkEl = document.getElementById('link-save-poster');
      if (linkEl && linkEl.href) linkEl.click();
    });
  }
  const btnCloseExportResult = document.getElementById('btn-close-export-result');
  if (btnCloseExportResult) {
    btnCloseExportResult.addEventListener('click', () => {
      document.getElementById('poster-export-result')?.classList.add('hidden');
    });
  }

  // Task Modal Subtask Adder
  const btnAddSubtask = document.getElementById('btn-add-subtask');
  const inputNewSubtask = document.getElementById('input-new-subtask');
  const addSubtaskFromInput = () => {
    if (!inputNewSubtask) return;
    const text = inputNewSubtask.value.trim();
    if (!text) return;
    modalSubtasks.push({
      id: 'st_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title: text,
      done: false
    });
    inputNewSubtask.value = '';
    renderModalSubtasks();
    inputNewSubtask.focus();
  };
  if (btnAddSubtask) btnAddSubtask.addEventListener('click', addSubtaskFromInput);
  if (inputNewSubtask) {
    inputNewSubtask.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addSubtaskFromInput();
      }
    });
  }

  // Task Modal Primary Board Change -> update repeat chips & sync date in week
  const taskBoardSelect = document.getElementById('task-board-id');
  if (taskBoardSelect) {
    taskBoardSelect.addEventListener('change', (e) => {
      renderRepeatBoardChips(e.target.value);
      const isWeekly = document.getElementById('task-repeat-weekly')?.value === '1';
      const dateInput = document.getElementById('task-date');
      if (!isWeekly && dateInput && hasAnyDayNamedBoard()) {
        const board = state.boards.find(b => b.id === e.target.value);
        const baseWeek = getWeekDates(getWeekStartStr(isValidDateStr(dateInput.value) ? dateInput.value : state.cursorDate));
        const mapped = getDateForBoardInWeek(board, baseWeek);
        if (mapped) {
          dateInput.value = mapped;
          updateTaskDateHint();
        }
      }
    });
  }

  // Select All Repeat Boards
  const btnSelectAllRepeat = document.getElementById('btn-select-all-repeat');
  if (btnSelectAllRepeat) {
    btnSelectAllRepeat.addEventListener('click', () => {
      const checks = Array.from(document.querySelectorAll('.chk-repeat-board:not(:disabled)'));
      const allChecked = checks.every(c => c.checked);
      checks.forEach(c => { c.checked = !allChecked; });
    });
  }

  // Task Form Submit
  document.getElementById('form-task').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('task-id').value;
    let boardId = document.getElementById('task-board-id').value;
    const title = document.getElementById('task-title').value.trim();
    const startTime = document.getElementById('task-start-time').value;
    const endTime = document.getElementById('task-end-time').value;
    const category = document.getElementById('task-category').value;
    const priority = document.getElementById('task-priority').value;
    const notes = document.getElementById('task-notes').value.trim();
    const iconUrl = document.getElementById('task-icon-url') ? document.getElementById('task-icon-url').value.trim() : '';
    const sketchyKey = document.getElementById('task-sketchy-key') ? document.getElementById('task-sketchy-key').value.trim() : '';
    const youtubeUrl = document.getElementById('task-youtube-url') ? document.getElementById('task-youtube-url').value.trim() : '';
    const remindMinutes = parseInt(document.getElementById('task-remind-minutes')?.value || '0', 10) || 0;
    const isHabit = Boolean(document.getElementById('task-is-habit')?.checked);
    const isWeekly = document.getElementById('task-repeat-weekly')?.value === '1';
    const rawDateVal = document.getElementById('task-date')?.value || '';
    const effectiveFromVal = document.getElementById('task-effective-from')?.value || '';
    const contextDate = document.getElementById('task-context-date')?.value || state.cursorDate || getLocalDateStr();
    const chosenDate = isValidDateStr(rawDateVal) ? rawDateVal : contextDate;
    const repeatTargets = Array.from(document.querySelectorAll('.chk-repeat-board:checked:not(:disabled)')).map(el => el.value);

    if (!title || !boardId) return;

    if (!isWeekly && hasAnyDayNamedBoard()) {
      const selectedBoard = state.boards.find(b => b.id === boardId);
      const selectedBoardDay = getBoardDayIndex(selectedBoard);
      const dateDay = parseLocalDateStr(chosenDate).getDay();
      if (selectedBoardDay !== null && selectedBoardDay !== dateDay) {
        const aligned = findBoardForDate(chosenDate);
        if (aligned) boardId = aligned.id;
      }
    }

    const cleanSubtasks = modalSubtasks.map(s => ({ ...s }));
    const habitGroupId = (repeatTargets.length > 0 || isHabit || isWeekly) ? ('hb_' + Date.now()) : null;

    if (id) {
      const task = state.tasks.find(t => t.id === id);
      if (task) {
        const wasRecurring = !isValidDateStr(task.date);
        if (isWeekly) {
          const contextWeekStart = getWeekStartStr(contextDate);
          const hasEarlierCompletions = wasRecurring && task.completedDates
            && Object.keys(task.completedDates).some(d => task.completedDates[d] && d < contextWeekStart);

          if (hasEarlierCompletions && (
            task.title !== title ||
            task.startTime !== startTime ||
            task.endTime !== endTime ||
            task.boardId !== boardId ||
            task.category !== category ||
            task.priority !== priority
          )) {
            if (!Array.isArray(task.revisions)) task.revisions = [];
            const untilDate = addDays(contextWeekStart, -1);
            if (!task.revisions.some(r => r.untilDate === untilDate)) {
              task.revisions.push({
                untilDate,
                boardId: task.boardId,
                title: task.title,
                startTime: task.startTime,
                endTime: task.endTime,
                category: task.category,
                priority: task.priority,
                notes: task.notes,
                iconUrl: task.iconUrl,
                sketchyKey: task.sketchyKey
              });
            }
          }

          const nextEffFrom = isValidDateStr(effectiveFromVal)
            ? effectiveFromVal
            : (isValidDateStr(task.effectiveFrom) ? task.effectiveFrom : contextWeekStart);

          if (!wasRecurring) {
            task.completedDates = task.completed ? { [contextDate]: true } : {};
            task.subtasksDoneByDate = {};
          }
          if (!task.subtasksDoneByDate || typeof task.subtasksDoneByDate !== 'object') {
            task.subtasksDoneByDate = {};
          }
          const doneIds = cleanSubtasks.filter(s => s.done).map(s => s.id);
          if (doneIds.length > 0) task.subtasksDoneByDate[contextDate] = doneIds;
          else delete task.subtasksDoneByDate[contextDate];

          Object.assign(task, {
            boardId,
            title,
            startTime,
            endTime,
            category,
            priority,
            notes,
            iconUrl: iconUrl || null,
            sketchyKey: sketchyKey || null,
            youtubeUrl: youtubeUrl || '',
            remindMinutes,
            subtasks: cleanSubtasks.map(s => ({ ...s, done: false })),
            isHabit: isHabit || true,
            habitGroupId: task.habitGroupId || habitGroupId,
            date: null,
            repeatWeekly: true,
            effectiveFrom: nextEffFrom
          });
          if (!iconUrl && !sketchyKey) task.stickerRemoved = true;
          else delete task.stickerRemoved;
        } else {
          if (wasRecurring) {
            task.completed = Boolean(task.completedDates && task.completedDates[chosenDate]);
          }
          Object.assign(task, {
            boardId,
            title,
            startTime,
            endTime,
            category,
            priority,
            notes,
            iconUrl: iconUrl || null,
            sketchyKey: sketchyKey || null,
            youtubeUrl: youtubeUrl || '',
            remindMinutes,
            subtasks: cleanSubtasks,
            isHabit,
            habitGroupId: task.habitGroupId || habitGroupId,
            date: chosenDate,
            repeatWeekly: false
          });
          if (!iconUrl && !sketchyKey) task.stickerRemoved = true;
          else delete task.stickerRemoved;
        }
        showToast('Đã cập nhật việc cần làm!');
      }
    } else {
      const baseNow = Date.now();
      const nextEffFrom = isValidDateStr(effectiveFromVal) ? effectiveFromVal : getWeekStartStr(chosenDate);
      const createSketchyKey = (!sketchyKey && !iconUrl && !state.hideStickers)
        ? suggestSketchyKeyForText(title, category || '')
        : (sketchyKey || null);
      const newTask = isWeekly
        ? {
            id: 't_' + baseNow,
            boardId,
            title,
            startTime,
            endTime,
            category,
            priority,
            notes,
            iconUrl: iconUrl || null,
            sketchyKey: createSketchyKey,
            youtubeUrl: youtubeUrl || '',
            remindMinutes,
            subtasks: cleanSubtasks.map(s => ({ ...s, done: false })),
            isHabit: true,
            habitGroupId,
            date: null,
            repeatWeekly: true,
            effectiveFrom: nextEffFrom,
            completedDates: {},
            subtasksDoneByDate: {},
            completed: false,
            createdAt: baseNow
          }
        : {
            id: 't_' + baseNow,
            boardId,
            title,
            startTime,
            endTime,
            category,
            priority,
            notes,
            iconUrl: iconUrl || null,
            sketchyKey: createSketchyKey,
            youtubeUrl: youtubeUrl || '',
            remindMinutes,
            subtasks: cleanSubtasks,
            isHabit,
            habitGroupId,
            date: chosenDate,
            repeatWeekly: false,
            completed: false,
            createdAt: baseNow
          };
      state.tasks.push(newTask);
      if (!isWeekly) {
        state.cursorDate = chosenDate;
        state.activeMobileBoardId = boardId;
      }
      showToast(repeatTargets.length > 0 ? `Đã thêm vào ${1 + repeatTargets.length} bảng!` : 'Đã thêm công việc mới!');
    }

    // Clone to additional selected repeat boards
    if (repeatTargets.length > 0) {
      const weekDates = getWeekDates(getWeekStartStr(chosenDate));
      const nextEffFrom = isValidDateStr(effectiveFromVal) ? effectiveFromVal : getWeekStartStr(chosenDate);
      const cloneSketchyKey = (!sketchyKey && !iconUrl && !state.hideStickers)
        ? suggestSketchyKeyForText(title, category || '')
        : (sketchyKey || null);
      repeatTargets.forEach((targetBId, idx) => {
        const targetBoard = state.boards.find(b => b.id === targetBId);
        const mappedDate = getDateForBoardInWeek(targetBoard, weekDates) || chosenDate;
        const clonedSubs = cleanSubtasks.map((s, sIdx) => ({
          id: `st_${Date.now()}_${idx}_${sIdx}`,
          title: s.title,
          done: false
        }));
        const baseClone = {
          id: `t_${Date.now()}_rep_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          boardId: targetBId,
          title,
          startTime,
          endTime,
          category,
          priority,
          notes,
          iconUrl: iconUrl || null,
          sketchyKey: cloneSketchyKey,
          youtubeUrl: youtubeUrl || '',
          remindMinutes,
          subtasks: clonedSubs,
          isHabit: true,
          habitGroupId,
          completed: false,
          createdAt: Date.now() + idx + 1
        };
        if (isWeekly) {
          state.tasks.push({
            ...baseClone,
            date: null,
            repeatWeekly: true,
            effectiveFrom: nextEffFrom,
            completedDates: {},
            subtasksDoneByDate: {}
          });
        } else {
          state.tasks.push({
            ...baseClone,
            date: mappedDate,
            repeatWeekly: false
          });
        }
      });
    }

    saveData();
    const taskModalEl = document.getElementById('modal-task');
    taskModalEl.classList.add('hidden');
    resetModalDragPositions(taskModalEl);
    renderAll();
  });

  // Board Form Submit
  document.getElementById('form-board').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('board-id').value;
    const rawTitle = document.getElementById('board-name').value.trim();
    const title = sanitizeBoardTitle(rawTitle) || rawTitle;
    const color = document.getElementById('board-color').value;

    if (!title) return;

    if (id) {
      const board = state.boards.find(b => b.id === id);
      if (board) {
        board.title = title;
        board.color = color;
        showToast('Đã cập nhật bảng!');
      }
    } else {
      const newBoard = {
        id: 'b_' + Date.now(),
        title,
        color,
        tape: TAPE_CLASSES[state.boards.length % TAPE_CLASSES.length]
      };
      state.boards.push(newBoard);
      if (!state.activeMobileBoardId) state.activeMobileBoardId = newBoard.id;
      showToast('Đã thêm bảng mới thành công!');
    }

    saveData();
    const boardModalEl = document.getElementById('modal-board');
    boardModalEl.classList.add('hidden');
    resetModalDragPositions(boardModalEl);
    renderAll();
  });

  // Preset color buttons for Board
  document.querySelectorAll('#preset-colors button').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const color = e.currentTarget.getAttribute('data-color');
      document.getElementById('board-color').value = color;
    });
  });

  // Templates Modal
  document.getElementById('btn-open-templates-modal').addEventListener('click', () => {
    const modal = document.getElementById('modal-templates');
    resetModalDragPositions(modal);
    modal.classList.remove('hidden');
    hydrateSketchy(modal);
  });

  document.querySelectorAll('.btn-apply-template').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const templateKey = e.currentTarget.getAttribute('data-template');
      const tpl = TEMPLATES[templateKey];
      if (tpl && confirm('Áp dụng mẫu này sẽ thay đổi các bảng hiện tại. Bạn có muốn đổi không?')) {
        state.boards = JSON.parse(JSON.stringify(tpl.boards));
        state.tasks = JSON.parse(JSON.stringify(tpl.tasks));
        normalizeScheduleData(Date.now());
        state.activeMobileBoardId = findTodayBoardId(state.cursorDate);
        saveData();
        const tplModal = document.getElementById('modal-templates');
        tplModal.classList.add('hidden');
        resetModalDragPositions(tplModal);
        renderAll();
        showToast('Đã áp dụng mẫu thời gian biểu mới!');
      }
    });
  });

  // Search Input
  const inputSearch = document.getElementById('input-search');
  inputSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderBoards();
    hydrateSketchy(document.getElementById('boards-container'));
  });

  // Status Filter Select
  document.getElementById('select-filter-status').addEventListener('change', (e) => {
    state.filterStatus = e.target.value;
    renderBoards();
    hydrateSketchy(document.getElementById('boards-container'));
  });

  // Layout View Toggles
  const btnCol = document.getElementById('btn-layout-columns');
  const btnGrid = document.getElementById('btn-layout-grid');

  btnCol?.addEventListener('click', () => {
    applyLayoutUI('columns');
    saveData();
    renderAll();
  });

  btnGrid?.addEventListener('click', () => {
    applyLayoutUI('grid');
    saveData();
    renderAll();
  });

  // Theme Toggle
  document.getElementById('btn-toggle-theme').addEventListener('click', toggleTheme);

  // Print button
  document.getElementById('btn-print').addEventListener('click', () => {
    window.print();
  });

  // Backup & Restore
  document.getElementById('btn-backup').addEventListener('click', () => {
    const modal = document.getElementById('modal-backup');
    resetModalDragPositions(modal);
    modal.classList.remove('hidden');
    hydrateSketchy(modal);
  });

  document.getElementById('btn-export-json').addEventListener('click', exportDataJSON);
  
  const fileInput = document.getElementById('input-import-file');
  document.getElementById('btn-trigger-import').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', importDataJSON);

  document.getElementById('btn-reset-default').addEventListener('click', () => {
    if (confirm('Khôi phục lại dữ liệu mẫu gốc ban đầu?')) {
      state.boards = JSON.parse(JSON.stringify(DEFAULT_BOARDS));
      state.tasks = JSON.parse(JSON.stringify(DEFAULT_TASKS));
      state.history = { version: 1 };
      normalizeScheduleData(Date.now());
      state.activeMobileBoardId = findTodayBoardId(state.cursorDate);
      saveData();
      const backupModal = document.getElementById('modal-backup');
      backupModal.classList.add('hidden');
      resetModalDragPositions(backupModal);
      renderAll();
      showToast('Đã khôi phục sổ tay gốc!');
    }
  });
}

// --- Theme Management ---
function updateThemeToggleIcon(isDark) {
  const iconEl = document.getElementById('icon-theme-emoji');
  if (!iconEl) return;
  const iconName = isDark ? 'sun' : 'moon';
  iconEl.setAttribute('data-sketchy', iconName);
  iconEl.setAttribute('data-accent', isDark ? '#fde047' : '#fef08a');
  if (window.Sketchy) {
    iconEl.innerHTML = window.Sketchy.icon(iconName, {
      size: 16,
      accent: isDark ? '#fde047' : '#fef08a'
    });
  }
}

function applySavedTheme() {
  const saved = localStorage.getItem(LS_KEYS.THEME);
  const isDark = saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (isDark) {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  updateThemeToggleIcon(isDark);
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem(LS_KEYS.THEME, isDark ? 'dark' : 'light');
  updateThemeToggleIcon(isDark);
  if (window.TanasAuth && typeof window.TanasAuth.isLoggedIn === 'function' && window.TanasAuth.isLoggedIn()) {
    window.TanasAuth.queueRemoteSave();
  } else {
    scheduleDiskSave();
  }
}

// --- Backup & Export ---
function exportDataJSON() {
  const exportPayload = {
    appName: 'ThoiGianBieuTanas',
    version: '3.2',
    exportDate: new Date().toISOString(),
    boards: state.boards,
    tasks: state.tasks,
    history: state.history
  };

  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportPayload, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `thoi-gian-bieu-${getLocalDateStr()}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();

  showToast('Đã xuất file sao lưu thành công!');
}

function importDataJSON(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (data && Array.isArray(data.boards) && Array.isArray(data.tasks)) {
        state.boards = data.boards;
        state.tasks = data.tasks;
        state.history = data.history && typeof data.history === 'object' ? data.history : { version: 1 };
        const anchorMs = data.exportDate ? Date.parse(data.exportDate) : Date.now();
        normalizeScheduleData(Number.isFinite(anchorMs) ? anchorMs : Date.now());
        state.activeMobileBoardId = findTodayBoardId(state.cursorDate);
        localStorage.setItem('schedule_sync_banner_dismissed', '1');
        saveData();
        renderAll();
        setupMigrationBanner();
        const backupModal = document.getElementById('modal-backup');
        backupModal.classList.add('hidden');
        resetModalDragPositions(backupModal);
        showToast('Nhập dữ liệu thành công!');
      } else {
        alert('File không hợp lệ hoặc thiếu dữ liệu bảng biểu.');
      }
    } catch (err) {
      alert('Không thể đọc file JSON. Vui lòng kiểm tra lại!');
    }
  };
  reader.readAsText(file);
}

// --- Toast System Cute ---
function showToast(message, duration = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'pointer-events-auto bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 px-4 py-2.5 rounded-2xl border-2 border-pink-400 shadow-[3px_3px_0px_#db2777] text-xs font-bold flex items-center gap-2 transform transition-all duration-300 translate-y-4 opacity-0';
  toast.innerHTML = `
    <span class="inline-flex items-center text-pink-300 dark:text-pink-600">${sketchyHtml('sparkles', { size: 15, accent: '#fef08a', animate: false })}</span>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-4', 'opacity-0');
  });

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// --- 1-Image All Days Poster Export System ---
function openImageExportModal() {
  const modal = document.getElementById('modal-export-image');
  if (!modal) return;

  resetModalDragPositions(modal);

  // Set default ratio active
  setPosterRatio(posterConfig.format || 'mobile');

  // Open modal
  modal.classList.remove('hidden');
  hydrateSketchy(modal);
  updatePosterPreview();
}

function setPosterRatio(ratio) {
  posterConfig.format = ratio;

  // Update ratio buttons active state
  document.querySelectorAll('.btn-poster-ratio').forEach(btn => {
    if (btn.getAttribute('data-ratio') === ratio) {
      btn.classList.add('active-ratio');
    } else {
      btn.classList.remove('active-ratio');
    }
  });

  // Update ratio label badge
  const labelBadge = document.getElementById('poster-ratio-badge');
  if (labelBadge) {
    if (ratio === 'mobile') labelBadge.textContent = 'Tỷ lệ: 9:16 (Hình nền Điện thoại)';
    else if (ratio === 'desktop') labelBadge.textContent = 'Tỷ lệ: 16:9 (Hình nền Máy tính)';
    else labelBadge.textContent = 'Tỷ lệ: Lưới Sổ Tay Poster';
  }

  updatePosterPreview();
}

function setPosterTheme(bg, border, btnElem) {
  posterConfig.bg = bg;
  posterConfig.border = border;
  posterConfig.theme = btnElem ? (btnElem.getAttribute('data-theme') || (bg === '#18181b' ? 'dark' : 'light')) : (bg === '#18181b' ? 'dark' : 'light');

  // Update ring indicator on theme buttons
  document.querySelectorAll('.btn-poster-theme').forEach(b => {
    b.classList.remove('ring-2', 'ring-pink-500', 'ring-amber-400', 'border-pink-500', 'border-amber-400');
    b.classList.add('border-stone-700');
  });

  if (btnElem) {
    const ringClass = posterConfig.theme === 'dark' ? 'ring-amber-400' : 'ring-pink-500';
    btnElem.classList.add('ring-2', ringClass);
    btnElem.classList.remove('border-stone-700');
  }

  updatePosterPreview();
}

function renderPosterBoards(isDark, weekDates = null) {
  const emptyIcons = ['sun', 'coffee', 'sparkles', 'heart', 'star', 'music', 'moon'];
  const emptyLabels = [
    'Ngày thảnh thơi',
    'Thư giãn nghỉ ngơi',
    'Tự do chill chill',
    'Nạp năng lượng',
    'Ngày tự do',
    'Thong thả chill',
    'Thư thái cuối tuần'
  ];
  const dates = weekDates || getWeekDates(getWeekStartStr(state.cursorDate));

  return state.boards.map((board, index) => {
    const boardDateStr = getDateForBoardInWeek(board, dates);
    const items = getTasksForBoardInWeek(board, dates);
    const emptyIcon = sketchyHtml(emptyIcons[index % emptyIcons.length], {
      size: 12,
      accent: isDark ? '#52525b' : '#fef08a',
      animate: false
    });
    const emptyMsg = emptyLabels[index % emptyLabels.length];
    const displayTitle = sanitizeBoardTitle(board.title) || board.title;
    const boardMeta = getBoardSketchyMeta({ ...board, title: displayTitle });

    return `
      <div class="poster-day-card" data-board-date="${escapeHtml(boardDateStr || '')}" style="border-top: 3px solid ${board.color};">
        <!-- Mini Washi Tape accent pinning the card -->
        <div class="poster-mini-tape" style="background-color: ${board.color};"></div>

        <div class="poster-day-header">
          <span class="flex items-center gap-1.5 poster-day-title" style="color: ${isDark ? '#f5f5f4' : '#1c1917'}; font-size: 0.78rem; font-weight: 800;">
            <span style="width: 7px; height: 7px; border-radius: 50%; background-color: ${board.color}; display: inline-block;"></span>
            <span class="poster-day-title-text">${escapeHtml(displayTitle)}</span>
            <span class="poster-day-icon inline-flex items-center">${sketchyHtml(boardMeta.key, { size: 13, accent: boardMeta.accent, animate: false })}</span>
          </span>
          <span class="poster-day-count" style="background: ${isDark ? '#27272a' : '#f5f5f4'}; border: 1px solid ${isDark ? '#52525b' : '#d6d3d1'}; color: ${isDark ? '#e4e4e7' : '#292524'};">
            <span class="poster-day-count-text">${items.length} việc</span>
          </span>
        </div>

        <div class="poster-task-list">
          ${items.length === 0 ? `
            <div class="poster-empty-text" style="display: flex; align-items: center; justify-content: center; gap: 4px; text-align: center; font-size: 0.68rem; color: ${isDark ? '#71717a' : '#a8a29e'}; padding: 0.3rem 0; font-weight: 600;">
              ${emptyIcon}
              <span>${emptyMsg}</span>
            </div>
          ` : items.map(it => {
            const task = it.viewTask;
            const skIconHtml = (!state.hideStickers && task.sketchyKey)
              ? `<span class="poster-task-sketchy" style="display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:2px;color:${isDark ? '#f5f5f4' : '#1c1917'};">${sketchyHtml(task.sketchyKey, { size: 13, accent: isDark ? '#52525b' : '#fef08a', animate: false })}</span>`
              : '';
            const customImgHtml = (!state.hideStickers && !task.sketchyKey && task.iconUrl && task.iconUrl.startsWith('data:'))
              ? `<img src="${task.iconUrl}" class="poster-task-sticker" style="width:15px;height:15px;object-fit:contain;flex-shrink:0;margin-top:2px;">`
              : '';
            return `
            <div class="poster-task-item" style="border-left: 3px solid ${task.priority === 'high' ? '#f43f5e' : (task.priority === 'low' ? '#34d399' : '#fbbf24')};">
              <span class="poster-task-time">${task.startTime || '00:00'}-${task.endTime || '00:00'}</span>
              ${skIconHtml}${customImgHtml}
              <div class="poster-task-body" style="flex: 1; min-width: 0;">
                <div class="poster-task-title" style="font-weight: 800; color: ${isDark ? '#f5f5f4' : '#1c1917'}; line-height: 1.42;">
                  ${escapeHtml(task.title)}
                </div>
                ${sanitizeCategoryLabel(task.category) ? `
                  <div class="poster-task-category" style="font-size: 0.62rem; line-height: 1.3; color: ${isDark ? '#a1a1aa' : '#57534e'};">
                    ${escapeHtml(sanitizeCategoryLabel(task.category))}
                  </div>
                ` : ''}
              </div>
            </div>
          `; }).join('')}
        </div>
      </div>
    `;
  }).join('');
}

const posterDotPatternCache = {};
let lastExportedPoster = null;

function getPosterDotPatternUrl(isDark) {
  const key = isDark ? 'dark' : 'light';
  if (posterDotPatternCache[key]) return posterDotPatternCache[key];
  try {
    const c = document.createElement('canvas');
    c.width = 20;
    c.height = 20;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = isDark ? 'rgba(63, 63, 70, 0.65)' : 'rgba(203, 213, 225, 0.6)';
      ctx.beginPath();
      ctx.arc(3, 3, 1.1, 0, Math.PI * 2);
      ctx.fill();
      posterDotPatternCache[key] = c.toDataURL('image/png');
      return posterDotPatternCache[key];
    }
  } catch (_) {}
  return '';
}

function generatePosterHTML(forCapture = false) {
  const format = posterConfig.format || 'mobile';
  const bg = posterConfig.bg || '#fffdf7';
  const isDark = posterConfig.theme === 'dark' || bg === '#18181b';
  const dotBg = getPosterDotPatternUrl(isDark);
  const dotStyle = dotBg ? ` background-image: url('${dotBg}');` : '';

  const weekStartStr = getWeekStartStr(state.cursorDate);
  const weekDates = getWeekDates(weekStartStr);
  const weekRangeLabel = formatWeekRangeVN(weekStartStr);

  const captureCls = forCapture ? 'for-capture' : '';

  if (format === 'mobile') {
    return `
      <div class="poster-canvas format-mobile ${isDark ? 'dark-theme' : ''} ${captureCls}" data-week-range="${escapeHtml(weekRangeLabel)}" style="${isDark ? 'background-color: #121214;' : `background-color: ${bg};`}${dotStyle}">
        
        <!-- Top Decorative Washi Tape -->
        <div class="washi-tape coral" style="top: -6px;"></div>

        <!-- Top Lock Screen Clock Reservation -->
        <div class="poster-clock-area">
          ${!forCapture ? `
            <div class="lockscreen-clock-mockup">
              <div class="mockup-time">09:41</div>
              <div class="mockup-date">${escapeHtml(formatFullDateVN(state.cursorDate || getLocalDateStr()))}</div>
              <div class="mockup-hint" style="display:inline-flex;align-items:center;gap:4px;">${sketchyHtml('clock', { size: 12, accent: isDark ? '#52525b' : '#fef08a', animate: false })} Vị trí đồng hồ màn hình khóa (để trống khi lưu ảnh)</div>
            </div>
          ` : `
            <!-- Empty space reserved for phone lock screen clock -->
          `}
        </div>

        <!-- Schedule Area -->
        <div class="poster-schedule-area">
          <!-- Boards Container (2 columns grid for Mon-Sun) -->
          <div class="poster-boards-wrap">
            ${renderPosterBoards(isDark, weekDates)}
          </div>
        </div>

        <!-- Bottom Lock Screen Flashlight & Camera Safe Zone -->
        <div class="poster-bottom-lockscreen">
          ${!forCapture ? `
            <div class="lockscreen-bottom-mockup">
              <span class="lockscreen-btn-circle" aria-hidden="true">${sketchyHtml('sun', { size: 15, accent: isDark ? '#52525b' : '#fef08a', animate: false })}</span>
              <span class="mockup-hint" style="margin-top:0;">Chừa khoảng trống cho nút Đèn pin &amp; Camera (để trống khi lưu ảnh)</span>
              <span class="lockscreen-btn-circle" aria-hidden="true">${sketchyHtml('camera', { size: 15, accent: isDark ? '#52525b' : '#fef08a', animate: false })}</span>
            </div>
          ` : `
            <!-- Empty bottom space reserved for phone lock screen flashlight/camera buttons -->
          `}
        </div>

      </div>
    `;
  }

  // Desktop or Poster format
  return `
    <div class="poster-canvas format-${format} ${isDark ? 'dark-theme' : ''} ${captureCls}" data-week-range="${escapeHtml(weekRangeLabel)}" style="${isDark ? 'background-color: #121214;' : `background-color: ${bg};`}${dotStyle}">
      
      <!-- Top Decorative Washi Tape -->
      <div class="washi-tape coral" style="top: -6px;"></div>

      <!-- Boards Container -->
      <div class="poster-boards-wrap">
        ${renderPosterBoards(isDark, weekDates)}
      </div>

    </div>
  `;
}

function updatePosterPreview() {
  document.getElementById('poster-export-result')?.classList.add('hidden');
  const previewContainer = document.getElementById('poster-preview-container');
  if (!previewContainer) return;

  // Insert poster HTML
  previewContainer.innerHTML = generatePosterHTML(false);

  // Apply preview scale so it fits cleanly inside modal on both desktop and mobile
  const format = posterConfig.format || 'mobile';
  let baseScale = 0.26;
  let targetWidth = 720;
  if (format === 'desktop') {
    baseScale = 0.38;
    targetWidth = 1280;
  } else if (format === 'poster') {
    baseScale = 0.30;
    targetWidth = 900;
  }

  const previewBox = document.getElementById('poster-preview-box');
  const availWidth = Math.max(240, (previewBox?.clientWidth || (window.innerWidth - 48)) - 20);
  const scale = Math.min(baseScale, availWidth / targetWidth);

  previewContainer.style.width = `${targetWidth}px`;
  previewContainer.style.transform = `scale(${scale})`;
  previewContainer.style.transformOrigin = 'top center';

  // Prevent excess scroll space caused by unscaled bounding box
  requestAnimationFrame(() => {
    const canvas = previewContainer.querySelector('.poster-canvas');
    if (canvas) {
      const actualHeight = canvas.offsetHeight;
      previewContainer.style.height = `${actualHeight}px`;
      previewContainer.style.marginBottom = `-${(1 - scale) * actualHeight}px`;
      previewContainer.style.marginRight = `-${(1 - scale) * (targetWidth / 2)}px`;
      previewContainer.style.marginLeft = `-${(1 - scale) * (targetWidth / 2)}px`;
    }
  });
}

function preparePosterCaptureDOM(root) {
  root.querySelectorAll('img').forEach(img => {
    if (!img.complete || img.naturalWidth === 0) img.remove();
  });
  root.querySelectorAll('svg').forEach(svg => {
    const color = getComputedStyle(svg).color || '#1c1917';
    if (!svg.getAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.querySelectorAll('path, circle, rect, line, polyline, polygon').forEach(node => {
      if (node.getAttribute('stroke') === 'currentColor' || (!node.getAttribute('stroke') && svg.getAttribute('stroke') === 'currentColor')) {
        node.setAttribute('stroke', color);
      }
      const fillVal = node.getAttribute('fill') || '';
      if (fillVal.includes('var(')) {
        node.setAttribute('fill', fillVal.includes('#52525b') ? '#52525b' : '#fef08a');
      }
    });
    if (svg.getAttribute('stroke') === 'currentColor') svg.setAttribute('stroke', color);
  });
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    if (!canvas || canvas.width <= 0 || canvas.height <= 0) {
      return reject(new Error('Empty canvas'));
    }
    const decodeDataUrl = () => {
      try {
        const dataURL = canvas.toDataURL('image/png');
        if (!dataURL || dataURL === 'data:,' || !dataURL.startsWith('data:image/png')) {
          return reject(new Error('Invalid canvas PNG output'));
        }
        const parts = dataURL.split(',');
        const bin = atob(parts[1]);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        resolve(new Blob([arr], { type: 'image/png' }));
      } catch (err) {
        reject(err);
      }
    };
    if (typeof canvas.toBlob === 'function') {
      try {
        canvas.toBlob(blob => {
          if (blob && blob.size > 0) resolve(blob);
          else decodeDataUrl();
        }, 'image/png');
      } catch (_) {
        decodeDataUrl();
      }
    } else {
      decodeDataUrl();
    }
  });
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawInlineSvgIntoCanvas(ctx, svgEl, baseRect, fallbackColor) {
  if (!svgEl) return;
  const r = svgEl.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const sx = r.left - baseRect.left;
  const sy = r.top - baseRect.top;
  const scaleFactor = r.width / 24;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(scaleFactor, scaleFactor);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const strokeColor = getComputedStyle(svgEl).color || fallbackColor;
  svgEl.querySelectorAll('path, circle, line, rect').forEach(p => {
    try {
      const tag = p.tagName.toLowerCase();
      let path2d = null;
      if (tag === 'path') {
        const d = p.getAttribute('d');
        if (!d || typeof Path2D === 'undefined') return;
        path2d = new Path2D(d);
      } else {
        path2d = new Path2D();
        if (tag === 'circle') {
          path2d.arc(parseFloat(p.getAttribute('cx') || '0'), parseFloat(p.getAttribute('cy') || '0'), parseFloat(p.getAttribute('r') || '0'), 0, Math.PI * 2);
        } else if (tag === 'line') {
          path2d.moveTo(parseFloat(p.getAttribute('x1') || '0'), parseFloat(p.getAttribute('y1') || '0'));
          path2d.lineTo(parseFloat(p.getAttribute('x2') || '0'), parseFloat(p.getAttribute('y2') || '0'));
        } else if (tag === 'rect') {
          path2d.rect(parseFloat(p.getAttribute('x') || '0'), parseFloat(p.getAttribute('y') || '0'), parseFloat(p.getAttribute('width') || '0'), parseFloat(p.getAttribute('height') || '0'));
        }
      }
      const fillAttr = p.getAttribute('fill');
      const fillOp = parseFloat(p.getAttribute('fill-opacity') || '1');
      if (fillAttr && fillAttr !== 'none') {
        ctx.save();
        ctx.globalAlpha = isNaN(fillOp) ? 1 : fillOp;
        ctx.fillStyle = fillAttr.includes('var(') ? '#fef08a' : fillAttr;
        ctx.fill(path2d);
        ctx.restore();
      }
      const strokeAttr = p.getAttribute('stroke');
      if (strokeAttr !== 'none') {
        const strokeOp = parseFloat(p.getAttribute('opacity') || '1');
        const sw = parseFloat(p.getAttribute('stroke-width') || '1.8');
        ctx.save();
        ctx.globalAlpha = isNaN(strokeOp) ? 1 : strokeOp;
        ctx.strokeStyle = (!strokeAttr || strokeAttr === 'currentColor') ? strokeColor : strokeAttr;
        ctx.lineWidth = sw;
        ctx.stroke(path2d);
        ctx.restore();
      }
    } catch (_) {}
  });
  ctx.restore();
}

function drawWrappedText(ctx, text, x, y, maxW, lineH) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

/**
 * Pure Canvas 2D fallback renderer when html2canvas fails under mobile Safari constraints.
 */
function renderPosterNativeCanvas(targetElem, canvasBg, isDark, scale = 1.5) {
  const w = Math.max(320, targetElem.offsetWidth || 720);
  const h = Math.max(320, targetElem.offsetHeight || 1500);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const rootRect = targetElem.getBoundingClientRect();
  ctx.scale(scale, scale);

  // Outer background & dot grid (full-bleed edge-to-edge wallpaper without outer border)
  ctx.fillStyle = canvasBg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = isDark ? 'rgba(63, 63, 70, 0.65)' : 'rgba(203, 213, 225, 0.6)';
  for (let gx = 3; gx < w; gx += 20) {
    for (let gy = 3; gy < h; gy += 20) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Top coral tape
  const topTape = targetElem.querySelector('.washi-tape');
  if (topTape) {
    const tr = topTape.getBoundingClientRect();
    ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.fillRect(tr.left - rootRect.left, Math.max(0, tr.top - rootRect.top), tr.width, tr.height);
  }

  const fontStack = getComputedStyle(targetElem).fontFamily || "'Mali', sans-serif";
  const textPrimary = isDark ? '#f5f5f4' : '#1c1917';
  const textMuted = isDark ? '#a1a1aa' : '#57534e';

  targetElem.querySelectorAll('.poster-day-card').forEach(card => {
    const cr = card.getBoundingClientRect();
    const cx = cr.left - rootRect.left;
    const cy = cr.top - rootRect.top;

    ctx.fillStyle = isDark ? '#1e1e24' : '#ffffff';
    drawRoundedRectPath(ctx, cx, cy, cr.width, cr.height, 14);
    ctx.fill();
    ctx.strokeStyle = isDark ? '#3f3f46' : '#292524';
    ctx.lineWidth = 2;
    ctx.stroke();

    const miniTape = card.querySelector('.poster-mini-tape');
    if (miniTape) {
      const mtR = miniTape.getBoundingClientRect();
      ctx.fillStyle = getComputedStyle(miniTape).backgroundColor || '#f472b6';
      drawRoundedRectPath(ctx, mtR.left - rootRect.left, mtR.top - rootRect.top, mtR.width, mtR.height, 2);
      ctx.fill();
    }

    const headerEl = card.querySelector('.poster-day-header');
    if (headerEl) {
      const hr = headerEl.getBoundingClientRect();
      ctx.save();
      ctx.strokeStyle = isDark ? '#3f3f46' : '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(hr.left - rootRect.left, hr.bottom - rootRect.top);
      ctx.lineTo(hr.right - rootRect.left, hr.bottom - rootRect.top);
      ctx.stroke();
      ctx.restore();
    }

    const dotEl = card.querySelector('.poster-day-title span');
    if (dotEl) {
      const dr = dotEl.getBoundingClientRect();
      ctx.fillStyle = getComputedStyle(dotEl).backgroundColor || '#f472b6';
      ctx.beginPath();
      ctx.arc(dr.left - rootRect.left + dr.width / 2, dr.top - rootRect.top + dr.height / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const titleEl = card.querySelector('.poster-day-title-text');
    if (titleEl) {
      const tr = titleEl.getBoundingClientRect();
      ctx.fillStyle = textPrimary;
      ctx.font = `800 12.5px ${fontStack}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(titleEl.textContent.trim(), tr.left - rootRect.left, tr.top - rootRect.top + 6);
    }

    drawInlineSvgIntoCanvas(ctx, card.querySelector('.poster-day-icon svg'), rootRect, textPrimary);

    const countEl = card.querySelector('.poster-day-count');
    if (countEl) {
      const cntR = countEl.getBoundingClientRect();
      const bx = cntR.left - rootRect.left;
      const by = cntR.top - rootRect.top;
      ctx.fillStyle = isDark ? '#27272a' : '#f5f5f4';
      drawRoundedRectPath(ctx, bx, by, cntR.width, cntR.height, cntR.height / 2);
      ctx.fill();
      ctx.strokeStyle = isDark ? '#52525b' : '#d6d3d1';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = isDark ? '#e4e4e7' : '#292524';
      ctx.font = `800 10.4px ${fontStack}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillText(countEl.textContent.trim(), bx + cntR.width / 2, by + cntR.height / 2 + 0.5);
      ctx.textAlign = 'left';
    }

    const emptyEl = card.querySelector('.poster-empty-text');
    if (emptyEl) {
      drawInlineSvgIntoCanvas(ctx, emptyEl.querySelector('svg'), rootRect, textMuted);
      const span = emptyEl.querySelector('span');
      if (span) {
        const sr = span.getBoundingClientRect();
        ctx.fillStyle = isDark ? '#71717a' : '#a8a29e';
        ctx.font = `600 10.8px ${fontStack}`;
        ctx.textBaseline = 'middle';
        ctx.fillText(span.textContent.trim(), sr.left - rootRect.left, sr.top - rootRect.top + sr.height / 2);
      }
    }

    card.querySelectorAll('.poster-task-item').forEach(item => {
      const ir = item.getBoundingClientRect();
      const ix = ir.left - rootRect.left;
      const iy = ir.top - rootRect.top;
      ctx.fillStyle = isDark ? '#141416' : '#fafaf9';
      drawRoundedRectPath(ctx, ix, iy, ir.width, ir.height, 9);
      ctx.fill();
      ctx.strokeStyle = isDark ? '#27272a' : '#e7e5e4';
      ctx.lineWidth = 1;
      ctx.stroke();

      const accentColor = item.style.borderLeftColor || '#fbbf24';
      ctx.fillStyle = accentColor;
      ctx.fillRect(ix, iy + 3, 3, Math.max(6, ir.height - 6));

      const timeEl = item.querySelector('.poster-task-time');
      if (timeEl) {
        const tmR = timeEl.getBoundingClientRect();
        const tx = tmR.left - rootRect.left;
        const ty = tmR.top - rootRect.top;
        ctx.fillStyle = isDark ? '#854d0e' : '#fef08a';
        drawRoundedRectPath(ctx, tx, ty, tmR.width, tmR.height, 5);
        ctx.fill();
        ctx.strokeStyle = isDark ? '#ca8a04' : '#eab308';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = isDark ? '#fef08a' : '#292524';
        ctx.font = `800 10px ${fontStack}`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText(timeEl.textContent.trim(), tx + tmR.width / 2, ty + tmR.height / 2 + 0.5);
        ctx.textAlign = 'left';
      }

      drawInlineSvgIntoCanvas(ctx, item.querySelector('.poster-task-sketchy svg'), rootRect, textPrimary);

      const tTitleEl = item.querySelector('.poster-task-title');
      if (tTitleEl) {
        const ttR = tTitleEl.getBoundingClientRect();
        ctx.fillStyle = textPrimary;
        ctx.font = `800 11.2px ${fontStack}`;
        ctx.textBaseline = 'top';
        drawWrappedText(ctx, tTitleEl.textContent.trim(), ttR.left - rootRect.left, ttR.top - rootRect.top + 1, ttR.width, 14.5);
      }

      const catEl = item.querySelector('.poster-task-category');
      if (catEl) {
        const ctR = catEl.getBoundingClientRect();
        ctx.fillStyle = textMuted;
        ctx.font = `500 9.9px ${fontStack}`;
        ctx.textBaseline = 'top';
        ctx.fillText(catEl.textContent.trim(), ctR.left - rootRect.left, ctR.top - rootRect.top + 1);
      }
    });
  });

  return canvas;
}

async function downloadPosterImage() {
  const btn = document.getElementById('btn-download-poster');
  const btnText = document.getElementById('btn-download-poster-text');
  const captureWrapper = document.getElementById('poster-capture-wrapper');

  if (btn) btn.disabled = true;
  if (btnText) btnText.textContent = 'Đang xử lý ảnh chất lượng cao...';

  try {
    captureWrapper.innerHTML = generatePosterHTML(true);
    const targetElem = captureWrapper.firstElementChild;
    if (!targetElem) throw new Error('Poster target missing');

    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    } catch (_) {}
    preparePosterCaptureDOM(captureWrapper);
    await new Promise(r => setTimeout(r, 120));

    const isDark = posterConfig.theme === 'dark' || posterConfig.bg === '#18181b';
    const canvasBg = isDark ? '#121214' : (posterConfig.bg || '#fffdf7');
    const isTouchOrMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '')
      || Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
      || isMobileViewport();
    const w = targetElem.offsetWidth;
    const h = targetElem.offsetHeight;

    let exportedBlob = null;
    if (typeof html2canvas !== 'undefined') {
      const scales = isTouchOrMobile ? [1.5, 1] : [2, 1];
      for (const attemptScale of scales) {
        try {
          const canvas = await html2canvas(targetElem, {
            scale: attemptScale,
            useCORS: true,
            allowTaint: false,
            scrollX: 0,
            scrollY: 0,
            x: 0,
            y: 0,
            windowWidth: w,
            windowHeight: h,
            imageTimeout: 8000,
            backgroundColor: canvasBg,
            width: w,
            height: h,
            logging: false,
            onclone: (clonedDoc) => {
              const cw = clonedDoc.getElementById('poster-capture-wrapper');
              if (cw) {
                cw.style.position = 'static';
                cw.style.left = '0px';
                cw.style.top = '0px';
                cw.style.margin = '0px';
              }
            }
          });
          exportedBlob = await canvasToPngBlob(canvas);
          if (exportedBlob) break;
        } catch (errAttempt) {
          console.warn('html2canvas attempt failed at scale', attemptScale, errAttempt);
        }
      }
    }

    if (!exportedBlob) {
      const nativeCanvas = renderPosterNativeCanvas(targetElem, canvasBg, isDark, isTouchOrMobile ? 1.5 : 2);
      exportedBlob = await canvasToPngBlob(nativeCanvas);
    }

    const formatName = posterConfig.format === 'mobile' ? 'dien-thoai-9-19' : (posterConfig.format === 'desktop' ? 'may-tinh-16-9' : 'so-tay-tuan');
    const dateStr = getWeekStartStr(state.cursorDate);
    const filename = `thoi-gian-bieu-${formatName}-${dateStr}.png`;

    if (lastExportedPoster?.url && lastExportedPoster.url.startsWith('blob:')) {
      try { URL.revokeObjectURL(lastExportedPoster.url); } catch (_) {}
    }
    const blobUrl = URL.createObjectURL(exportedBlob);
    lastExportedPoster = { blob: exportedBlob, url: blobUrl, filename };

    const resultBox = document.getElementById('poster-export-result');
    const resultImg = document.getElementById('poster-exported-img');
    const linkSave = document.getElementById('link-save-poster');
    if (resultImg) resultImg.src = blobUrl;
    if (linkSave) {
      linkSave.href = blobUrl;
      linkSave.download = filename;
    }
    if (resultBox && isTouchOrMobile) {
      resultBox.classList.remove('hidden');
      resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();

    captureWrapper.innerHTML = '';
    showToast(isTouchOrMobile ? 'Đã tạo ảnh! Nhấn giữ ảnh hoặc bấm Chia sẻ để Lưu vào Ảnh.' : 'Đã tải ảnh thành công!');
  } catch (error) {
    console.error('Lỗi khi xuất ảnh:', error);
    showToast('Không thể tạo ảnh trên trình duyệt này, hãy thử lại!', 4000);
  } finally {
    if (btn) btn.disabled = false;
    if (btnText) btnText.textContent = 'Tải Ảnh PNG Về Máy (Nét Cao)';
  }
}

// --- Cute Stickers, Sketchy Vectors & Dashboard Icons System ---
function openIconsModal() {
  const modal = document.getElementById('modal-icons');
  if (!modal) return;
  resetModalDragPositions(modal);
  activeIconCategory = 'all';
  iconSearchQuery = '';
  const searchInput = document.getElementById('input-search-icons');
  if (searchInput) searchInput.value = '';

  // Update 3 source tabs state
  const tabConfigs = [
    { id: 'tab-source-irasutoya', source: 'irasutoya', activeClass: 'bg-pink-300' },
    { id: 'tab-source-sketchy', source: 'sketchy', activeClass: 'bg-amber-300' },
    { id: 'tab-source-dashboard', source: 'dashboard', activeClass: 'bg-teal-300' }
  ];
  tabConfigs.forEach(({ id, source, activeClass }) => {
    const tab = document.getElementById(id);
    if (!tab) return;
    tab.classList.remove('bg-pink-300', 'bg-amber-300', 'bg-teal-300', 'text-stone-900', 'shadow-[2px_2px_0px_#292524]', 'active-source');
    tab.classList.remove('bg-stone-100', 'dark:bg-stone-800', 'text-stone-600', 'dark:text-stone-300');
    if (activeIconSource === source) {
      tab.classList.add(activeClass, 'text-stone-900', 'shadow-[2px_2px_0px_#292524]', 'active-source');
    } else {
      tab.classList.add('bg-stone-100', 'dark:bg-stone-800', 'text-stone-600', 'dark:text-stone-300');
    }
  });

  // Reset category chips
  document.querySelectorAll('.btn-icon-cat').forEach(b => {
    if (b.getAttribute('data-cat') === 'all') {
      b.classList.add('bg-teal-200', 'text-stone-900', 'border-stone-800');
      b.classList.remove('bg-stone-100', 'dark:bg-stone-800', 'text-stone-600');
    } else {
      b.classList.remove('bg-teal-200', 'text-stone-900', 'border-stone-800');
      b.classList.add('bg-stone-100', 'dark:bg-stone-800', 'text-stone-600', 'dark:text-stone-300');
    }
  });

  renderIconsGrid('all', '');
  modal.classList.remove('hidden');
  hydrateSketchy(modal);
}

function renderIconsGrid(cat = 'all', query = '') {
  const container = document.getElementById('icons-grid-display');
  if (!container) return;

  const isSketchy = activeIconSource === 'sketchy';
  const isIrasutoya = activeIconSource === 'irasutoya';
  let icons = isSketchy
    ? (window.Sketchy ? window.Sketchy.CATALOG : [])
    : (isIrasutoya ? IRASUTOYA_ICONS : DASHBOARD_ICONS);

  if (cat !== 'all') {
    icons = icons.filter(i => i.cat === cat);
  }
  if (query) {
    icons = icons.filter(i => 
      i.name.toLowerCase().includes(query) || 
      i.desc.toLowerCase().includes(query) ||
      i.id.toLowerCase().includes(query) ||
      (i.key && i.key.toLowerCase().includes(query))
    );
  }

  if (icons.length === 0) {
    const emptyLabel = isSketchy ? 'icon Sketchy' : (isIrasutoya ? 'sticker いらすとや' : 'icon');
    container.innerHTML = `
      <div class="col-span-full py-8 text-center text-stone-400">
        <div class="flex justify-center mb-1">${sketchyHtml('search', { size: 26, accent: '#bae6fd' })}</div>
        <p class="text-xs font-bold mt-1">Không tìm thấy ${emptyLabel} nào phù hợp</p>
      </div>
    `;
    return;
  }

  container.innerHTML = icons.map(icon => {
    if (isSketchy) {
      return `
        <div 
          onclick="selectIcon('${icon.id}')"
          class="p-2.5 rounded-xl border-2 border-stone-800 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-amber-50 dark:hover:bg-amber-950/30 hover:border-amber-500 cursor-pointer shadow-sm hover:shadow transition flex items-center gap-2.5 group"
          title="Bấm để chọn icon Sketchy ${escapeHtml(icon.name)}"
        >
          <div class="w-10 h-10 rounded-xl bg-amber-50 dark:bg-stone-700 border border-stone-300 dark:border-stone-600 flex items-center justify-center p-1 flex-shrink-0 text-stone-800 dark:text-stone-100 group-hover:scale-110 transition">
            ${sketchyHtml(icon.key, { size: 26, accent: '#fef08a' })}
          </div>
          <div class="flex-1 min-w-0">
            <div class="font-black text-xs text-stone-800 dark:text-stone-100 truncate">${escapeHtml(icon.name)}</div>
            <div class="text-[10px] text-stone-400 truncate">${escapeHtml(icon.desc)}</div>
          </div>
        </div>
      `;
    } else if (isIrasutoya) {
      return `
        <div 
          onclick="selectIcon('${icon.id}')"
          class="p-2.5 rounded-xl border-2 border-stone-800 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-pink-50 dark:hover:bg-pink-950/40 hover:border-pink-500 cursor-pointer shadow-sm hover:shadow transition flex items-center gap-2.5 group"
          title="Bấm để dán sticker ${escapeHtml(icon.name)}"
        >
          <div class="w-10 h-10 rounded-xl bg-pink-50 dark:bg-stone-700 border border-stone-200 dark:border-stone-600 flex items-center justify-center p-1 flex-shrink-0 group-hover:scale-115 transition">
            <img src="${icon.url}" alt="${icon.name}" class="w-8 h-8 object-contain">
          </div>
          <div class="flex-1 min-w-0">
            <div class="font-black text-xs text-stone-800 dark:text-stone-100 truncate">${escapeHtml(icon.name)}</div>
            <div class="text-[10px] text-stone-400 truncate">${escapeHtml(icon.desc)}</div>
          </div>
          <span class="opacity-70">${sketchyHtml('sparkles', { size: 13, accent: '#fef08a' })}</span>
        </div>
      `;
    } else {
      return `
        <div 
          onclick="selectIcon('${icon.id}')"
          class="p-2.5 rounded-xl border-2 border-stone-800 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-teal-50 dark:hover:bg-teal-950/40 hover:border-teal-500 cursor-pointer shadow-sm hover:shadow transition flex items-center gap-2.5 group"
          title="Bấm để chèn icon ${escapeHtml(icon.name)}"
        >
          <div class="w-8 h-8 rounded-lg bg-stone-100 dark:bg-stone-700 flex items-center justify-center p-1 flex-shrink-0 group-hover:scale-110 transition text-stone-700 dark:text-stone-200">
            <img src="${icon.url}" alt="${icon.name}" class="w-6 h-6 object-contain" onerror="this.outerHTML='<span class=\'inline-flex\'>★</span>'">
          </div>
          <div class="flex-1 min-w-0">
            <div class="font-bold text-xs text-stone-800 dark:text-stone-100 truncate">${escapeHtml(icon.name)}</div>
            <div class="text-[10px] text-stone-400 truncate">${escapeHtml(icon.desc)}</div>
          </div>
        </div>
      `;
    }
  }).join('');
}

function selectIcon(iconId) {
  const sketchyCatalog = window.Sketchy ? window.Sketchy.CATALOG : [];
  const skIcon = sketchyCatalog.find(i => i.id === iconId);
  const icon = skIcon || IRASUTOYA_ICONS.find(i => i.id === iconId) || DASHBOARD_ICONS.find(i => i.id === iconId);
  if (!icon) return;

  const taskTitleInput = document.getElementById('task-title');
  const taskModal = document.getElementById('modal-task');

  // If task modal is open, set sticker or Sketchy icon on the task
  if (taskModal && !taskModal.classList.contains('hidden')) {
    const iconUrlInput = document.getElementById('task-icon-url');
    const sketchyInput = document.getElementById('task-sketchy-key');
    const badge = document.getElementById('task-selected-icon-badge');
    const badgeImg = document.getElementById('task-selected-icon-img');
    const badgeSketchy = document.getElementById('task-selected-sketchy-preview');
    const badgeName = document.getElementById('task-selected-icon-name');

    if (skIcon) {
      if (sketchyInput) sketchyInput.value = skIcon.key;
      if (iconUrlInput) iconUrlInput.value = '';
      if (badgeImg) badgeImg.classList.add('hidden');
      if (badgeSketchy) {
        badgeSketchy.innerHTML = sketchyHtml(skIcon.key, { size: 18, accent: '#fef08a', animate: false });
        badgeSketchy.classList.remove('hidden');
        badgeSketchy.classList.add('inline-flex');
      }
    } else {
      if (sketchyInput) sketchyInput.value = '';
      if (iconUrlInput) iconUrlInput.value = icon.url;
      if (badgeSketchy) {
        badgeSketchy.innerHTML = '';
        badgeSketchy.classList.add('hidden');
        badgeSketchy.classList.remove('inline-flex');
      }
      if (badgeImg) {
        badgeImg.src = icon.url;
        badgeImg.classList.remove('hidden');
      }
    }

    if (badgeName) badgeName.textContent = icon.name;
    if (badge) {
      badge.classList.remove('hidden');
      badge.classList.add('flex');
    }

    if (taskTitleInput && !taskTitleInput.value.trim()) {
      taskTitleInput.value = icon.name;
    }
    showToast(`Đã chọn icon "${icon.name}"`);
  } else {
    navigator.clipboard?.writeText(icon.name);
    showToast(`Đã sao chép tên "${icon.name}"`);
  }

  // Close icons modal
  const iconsModal = document.getElementById('modal-icons');
  if (iconsModal) {
    iconsModal.classList.add('hidden');
    resetModalDragPositions(iconsModal);
  }
}

// --- Studio Bridge Functions (YouTube, Pomodoro, AI Assistant API) ---
function openTaskYouTube(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task || !task.youtubeUrl) return;
  if (window.StudioModules && typeof window.StudioModules.playYouTubeUrl === 'function') {
    window.StudioModules.playYouTubeUrl(task.youtubeUrl, task.title);
  } else {
    window.open(task.youtubeUrl, '_blank', 'noopener,noreferrer');
  }
}

function startPomodoroForTask(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;
  if (window.StudioModules && typeof window.StudioModules.startPomodoro === 'function') {
    window.StudioModules.startPomodoro(25, task.title);
  }
}

function resolveBoardIdForQuery(boardQuery) {
  if (!state.boards || state.boards.length === 0) return null;
  if (!boardQuery) {
    const todayBoard = state.boards.find(b => isBoardMatchingDay(b.title));
    return (todayBoard || state.boards[0]).id;
  }
  const q = String(boardQuery).toLowerCase().trim();
  if (q.includes('hôm nay') || q === 'today') {
    const todayBoard = state.boards.find(b => isBoardMatchingDay(b.title));
    if (todayBoard) return todayBoard.id;
  }
  if (q.includes('hôm qua') || q === 'yesterday') {
    const yestIdx = (new Date().getDay() + 6) % 7;
    const yestBoard = state.boards.find(b => isBoardMatchingDay(b.title, yestIdx));
    if (yestBoard) return yestBoard.id;
  }
  if (q.includes('ngày mai') || q.includes('mai') || q === 'tomorrow') {
    const tomorrowIdx = (new Date().getDay() + 1) % 7;
    const tmrBoard = state.boards.find(b => isBoardMatchingDay(b.title, tomorrowIdx));
    if (tmrBoard) return tmrBoard.id;
  }
  const exact = state.boards.find(b => b.id === boardQuery || b.title.toLowerCase() === q);
  if (exact) return exact.id;

  const partial = state.boards.find(b => b.title.toLowerCase().includes(q));
  if (partial) return partial.id;

  // Match day abbreviations (t2..t7, cn)
  for (let d = 0; d < DAY_ALIASES.length; d++) {
    if (DAY_ALIASES[d].some(a => q.includes(a))) {
      const matched = state.boards.find(b => isBoardMatchingDay(b.title, d));
      if (matched) return matched.id;
    }
  }
  return state.boards[0].id;
}

function resolveDateForQuery(params = {}) {
  if (isValidDateStr(params.date)) return params.date;
  const todayStr = getLocalDateStr();
  const q = String(params.board || params.boardId || '').toLowerCase().trim();
  if (q.includes('hôm qua') || q === 'yesterday') return addDays(todayStr, -1);
  if (q.includes('ngày mai') || q.includes('mai') || q === 'tomorrow') return addDays(todayStr, 1);
  if (q.includes('hôm nay') || q === 'today' || !q) return todayStr;
  const boardId = resolveBoardIdForQuery(params.board || params.boardId);
  const board = state.boards.find(b => b.id === boardId);
  const weekDates = getWeekDates(getWeekStartStr(state.cursorDate || todayStr));
  return getDateForBoardInWeek(board, weekDates) || state.cursorDate || todayStr;
}

function suggestSketchyKeyForText(text = '', category = '') {
  const s = `${text} ${category}`.toLowerCase();
  if (/calis|gym|tạ|thể hình|workout|tập ngực|tập chân|tập lưng|toàn thân/.test(s)) return 'dumbbell';
  if (/đá banh|bóng đá|soccer|football|futsal/.test(s)) return 'soccer';
  if (/chạy|thể dục|yoga|bơi|thể thao/.test(s)) return 'runner';
  if (/xử lý ảnh|nhiếp ảnh|chụp ảnh/.test(s)) return 'image';
  if (/nckh|nghiên cứu|thí nghiệm|lab/.test(s)) return 'flask';
  if (/học máy|code|lập trình|web|python|ai|algorithm|đồ họa|thiết kế|máy tính|laptop/.test(s)) return 'code';
  if (/họp|đi làm|công việc|dự án|báo cáo/.test(s)) return 'briefcase';
  if (/vẽ|sketch|mỹ thuật|tranh/.test(s)) return 'palette';
  if (/nhạc|podcast|piano|chill|nghe/.test(s)) return 'headphones';
  if (/cà phê|cafe/.test(s)) return 'coffee';
  if (/cơm|ăn|trưa|tối|trà|nấu/.test(s)) return 'food';
  if (/game|chơi/.test(s)) return 'gamepad';
  if (/báo thức|dậy|buổi sáng/.test(s)) return 'sun';
  if (/mèo/.test(s)) return 'cat';
  if (/tiếng anh|anh văn|sách|truyện|đọc|ôn bài|ôn thi|học/.test(s)) return 'book';
  return 'rabbit';
}

function normalizeSketchyKey(rawKey, title = '', category = '') {
  const k = typeof rawKey === 'string' ? rawKey.trim() : '';
  const validNames = window.Sketchy && Array.isArray(window.Sketchy.names) ? window.Sketchy.names : null;
  if (k && (!validNames || validNames.includes(k))) return k;
  return suggestSketchyKeyForText(title, category);
}

function assignMissingSketchyIconsToAllTasks() {
  const currentWeekStart = getWeekStartStr(state.cursorDate || getLocalDateStr());
  let assignedCount = 0;
  let activeCount = 0;

  state.tasks.forEach(task => {
    if (!task || typeof task !== 'object') return;
    const isEnded = isValidDateStr(task.endedBefore) && task.endedBefore <= currentWeekStart;
    if (isEnded) return;
    activeCount++;

    let taskUpdated = false;
    if (task.stickerRemoved) {
      delete task.stickerRemoved;
      taskUpdated = true;
    }
    if (!task.iconUrl && !task.sketchyKey) {
      task.sketchyKey = suggestSketchyKeyForText(task.title, task.category || '');
      taskUpdated = true;
    }
    if (Array.isArray(task.revisions)) {
      task.revisions.forEach(rev => {
        if (!rev || typeof rev !== 'object') return;
        if (!isValidDateStr(rev.untilDate) || rev.untilDate >= currentWeekStart) {
          if (!rev.iconUrl && !rev.sketchyKey) {
            rev.sketchyKey = suggestSketchyKeyForText(rev.title || task.title, rev.category || task.category || '');
            taskUpdated = true;
          }
        }
      });
    }
    if (taskUpdated) assignedCount++;
  });

  return { assignedCount, totalActive: activeCount };
}

function suggestStickerForText(text = '', category = '') {
  return suggestSketchyKeyForText(text, category);
}

function getTasksForWeekItems(anchorDateStr = state.cursorDate || getLocalDateStr()) {
  const weekDates = getWeekDates(getWeekStartStr(isValidDateStr(anchorDateStr) ? anchorDateStr : getLocalDateStr()));
  const seen = new Set();
  const out = [];

  for (const d of weekDates) {
    for (const item of getTasksForDate(d)) {
      const key = `${item.task.id}__${item.dateStr}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(item);
      }
    }
  }

  for (const board of state.boards) {
    if (getBoardDayIndex(board) === null) {
      for (const item of getTasksForBoardInWeek(board, weekDates)) {
        const key = `${item.task.id}__${item.dateStr}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push(item);
        }
      }
    }
  }
  return out;
}

function scoreTaskTextMatch(viewTask, qLower) {
  if (!qLower) return 1;
  const title = String(viewTask?.title || '').toLowerCase().trim();
  const notes = String(viewTask?.notes || '').toLowerCase().trim();
  const category = String(viewTask?.category || '').toLowerCase().trim();

  if (title === qLower) return 100;
  if (title.startsWith(qLower)) return 85;
  if (title.includes(qLower)) return 70;
  if (notes.includes(qLower)) return 45;
  if (category.includes(qLower)) return 35;

  const words = qLower.split(/\s+/).filter(w => w.length >= 2);
  if (words.length > 0) {
    const haystack = `${title} ${notes} ${category}`;
    const hits = words.filter(w => haystack.includes(w)).length;
    if (hits === words.length) return 60;
    if (hits >= Math.ceil(words.length / 2)) return 20 + hits * 5;
  }
  return 0;
}

function resolveAITaskCandidates(params = {}) {
  const directId = String(params.taskId || params.id || '').trim();
  const todayStr = getLocalDateStr();
  const cursorOrToday = state.cursorDate || todayStr;
  const weekDates = getWeekDates(getWeekStartStr(cursorOrToday));

  if (directId) {
    const task = state.tasks.find(t => t.id === directId);
    if (!task) return [];
    const board = state.boards.find(b => b.id === task.boardId) || null;
    const resolvedDate = isValidDateStr(params.date)
      ? params.date
      : (isValidDateStr(task.date)
        ? task.date
        : (board ? (getDateForBoardInWeek(board, weekDates) || cursorOrToday) : cursorOrToday));
    const resolved = resolveTaskForDate(task, resolvedDate);
    return [{
      task,
      viewTask: resolved ? resolved.viewTask : task,
      board,
      dateStr: resolvedDate,
      completed: resolved ? resolved.completed : Boolean(task.completed),
      score: 200
    }];
  }

  const wantedBoardQuery = params.board || params.boardId || '';
  const wantedBoardId = wantedBoardQuery ? resolveBoardIdForQuery(wantedBoardQuery) : null;
  let candidateItems = [];

  if (isValidDateStr(params.date)) {
    candidateItems = getTasksForDate(params.date);
  } else if (wantedBoardQuery) {
    const board = state.boards.find(b => b.id === wantedBoardId) || null;
    const boardDate = board ? getDateForBoardInWeek(board, weekDates) : null;
    if (boardDate) {
      candidateItems = getTasksForDate(boardDate);
    } else if (board) {
      candidateItems = getTasksForBoardInWeek(board, weekDates);
    }
  } else {
    candidateItems = getTasksForWeekItems(cursorOrToday);
  }

  if (wantedBoardId) {
    const onBoard = candidateItems.filter(it => (it.viewTask.boardId || it.task.boardId) === wantedBoardId);
    if (onBoard.length > 0) candidateItems = onBoard;
  }

  const qLower = String(params.query || params.title || '').toLowerCase().trim();
  const scored = candidateItems
    .map(it => ({ ...it, score: scoreTaskTextMatch(it.viewTask, qLower) }))
    .filter(it => it.score > 0);

  // Fallback across all stored tasks if a single-date task sits outside the current week
  if (scored.length === 0 && qLower) {
    for (const task of state.tasks) {
      if (wantedBoardId && task.boardId !== wantedBoardId) continue;
      const sc = scoreTaskTextMatch(task, qLower);
      if (sc > 0) {
        const board = state.boards.find(b => b.id === task.boardId) || null;
        const fallbackDate = isValidDateStr(task.date) ? task.date : cursorOrToday;
        scored.push({
          task,
          viewTask: task,
          board,
          dateStr: fallbackDate,
          completed: Boolean(task.completed),
          score: sc
        });
      }
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (params.preferLatest) return (b.task.createdAt || 0) - (a.task.createdAt || 0);
    return (a.task.createdAt || 0) - (b.task.createdAt || 0);
  });

  return scored;
}

function maybeSnapshotRecurringRevision(task, contextDateStr) {
  if (!task || isValidDateStr(task.date)) return;
  const contextWeekStart = getWeekStartStr(contextDateStr || getLocalDateStr());
  const hasEarlierCompletions = task.completedDates
    && Object.keys(task.completedDates).some(d => task.completedDates[d] && d < contextWeekStart);
  if (!hasEarlierCompletions) return;

  if (!Array.isArray(task.revisions)) task.revisions = [];
  const untilDate = addDays(contextWeekStart, -1);
  if (!task.revisions.some(r => r.untilDate === untilDate)) {
    task.revisions.push({
      untilDate,
      boardId: task.boardId,
      title: task.title,
      startTime: task.startTime,
      endTime: task.endTime,
      category: task.category,
      priority: task.priority,
      notes: task.notes,
      iconUrl: task.iconUrl,
      sketchyKey: task.sketchyKey
    });
  }
}

window.ScheduleAPI = {
  getState: () => ({ boards: state.boards, tasks: state.tasks, history: state.history }),
  getViewContext: () => ({
    viewMode: state.viewMode,
    cursorDate: state.cursorDate,
    weekStart: getWeekStartStr(state.cursorDate),
    today: getLocalDateStr()
  }),
  getTasksForDate: (dateStr = getLocalDateStr(), opts = {}) => getTasksForDate(dateStr, opts),
  getTasksForWeek: (anchorDate = state.cursorDate || getLocalDateStr()) => getTasksForWeekItems(anchorDate),
  findTasks: (params = {}) => resolveAITaskCandidates(params),
  setViewMode,
  jumpToDate,
  getStickersHidden: () => Boolean(state.hideStickers),
  setStickersHidden: (hidden, silent = false) => {
    state.hideStickers = Boolean(hidden);
    localStorage.setItem(LS_KEYS.HIDE_STICKERS, state.hideStickers ? '1' : '0');
    if (!silent) {
      saveData();
      renderAll();
    }
    return state.hideStickers;
  },
  getExportPayload: () => ({
    boards: state.boards,
    tasks: state.tasks,
    history: state.history,
    deviceMode: isMobileViewport() ? 'mobile' : 'desktop',
    layout: state.layout,
    hideStickers: Boolean(state.hideStickers),
    theme: localStorage.getItem(LS_KEYS.THEME) || 'light',
    streak: (() => {
      try { return JSON.parse(localStorage.getItem(LS_KEYS.STREAK) || 'null'); } catch (_) { return null; }
    })(),
    preferences: window.StudioModules?.getPreferences
      ? window.StudioModules.getPreferences(Boolean(window.TanasAuth?.isLoggedIn?.()))
      : {},
    updatedAt: Number(localStorage.getItem('schedule_last_saved_at') || Date.now())
  }),
  applyRemoteSchedule: (data, ownerId = null) => {
    if (!data || !Array.isArray(data.boards) || !Array.isArray(data.tasks)) return false;
    state.boards = data.boards;
    state.tasks = data.tasks;
    state.history = data.history && typeof data.history === 'object' ? data.history : { version: 1 };
    applyLayoutUI(data.layout || 'columns');
    if (data.theme) {
      localStorage.setItem(LS_KEYS.THEME, data.theme);
      applySavedTheme();
    }
    if (data.streak) {
      localStorage.setItem(LS_KEYS.STREAK, JSON.stringify(data.streak));
    } else {
      localStorage.removeItem(LS_KEYS.STREAK);
    }
    if (typeof data.hideStickers === 'boolean') {
      state.hideStickers = data.hideStickers;
      localStorage.setItem(LS_KEYS.HIDE_STICKERS, state.hideStickers ? '1' : '0');
    }
    if (data.preferences && window.StudioModules?.applyPreferences) {
      window.StudioModules.applyPreferences(data.preferences);
    }
    const remoteNormalizedDirty = normalizeScheduleData(data.updatedAt || Date.now());
    localStorage.setItem(LS_KEYS.BOARDS, JSON.stringify(state.boards));
    localStorage.setItem(LS_KEYS.TASKS, JSON.stringify(state.tasks));
    localStorage.setItem(LS_KEYS.HISTORY, JSON.stringify(state.history));
    localStorage.setItem(LS_KEYS.MODE, isMobileViewport() ? 'mobile' : 'desktop');
    if (ownerId) {
      localStorage.setItem(LS_KEYS.DATA_OWNER, String(ownerId));
    }
    localStorage.setItem('schedule_last_saved_at', String(data.updatedAt || Date.now()));
    localStorage.setItem('schedule_sync_banner_dismissed', '1');
    if (state.boards.length > 0 && !state.boards.some(b => b.id === state.activeMobileBoardId)) {
      state.activeMobileBoardId = findTodayBoardId(state.cursorDate);
    }
    renderAll();
    setupMigrationBanner();
    if (remoteNormalizedDirty && window.TanasAuth?.getCurrentUser?.()) {
      window.TanasAuth.queueRemoteSave();
    }
    return true;
  },
  isGuestDataEligibleForUpload: (targetUserId) => {
    const owner = localStorage.getItem(LS_KEYS.DATA_OWNER);
    return !owner || owner === 'guest' || (targetUserId && owner === String(targetUserId));
  },
  setDataOwner: (ownerId) => {
    if (ownerId) localStorage.setItem(LS_KEYS.DATA_OWNER, String(ownerId));
    else localStorage.removeItem(LS_KEYS.DATA_OWNER);
  },
  resetToDefaultView: (ownerId = 'guest') => {
    state.boards = JSON.parse(JSON.stringify(DEFAULT_BOARDS));
    state.tasks = JSON.parse(JSON.stringify(DEFAULT_TASKS));
    state.history = { version: 1 };
    state.viewMode = 'week';
    state.cursorDate = getLocalDateStr();
    state.filterStatus = 'all';
    state.searchQuery = '';
    state.hideStickers = false;
    normalizeScheduleData(Date.now());
    state.activeMobileBoardId = findTodayBoardId(state.cursorDate);
    localStorage.removeItem(LS_KEYS.HIDE_STICKERS);
    localStorage.removeItem(LS_KEYS.BOARDS);
    localStorage.removeItem(LS_KEYS.TASKS);
    localStorage.removeItem(LS_KEYS.HISTORY);
    localStorage.removeItem(LS_KEYS.MODE);
    localStorage.removeItem(LS_KEYS.STREAK);
    localStorage.removeItem(LS_KEYS.LAYOUT);
    localStorage.removeItem('schedule_last_saved_at');
    if (ownerId) localStorage.setItem(LS_KEYS.DATA_OWNER, String(ownerId));
    else localStorage.removeItem(LS_KEYS.DATA_OWNER);
    applyLayoutUI('columns');
    if (window.StudioModules?.applyPreferences) {
      window.StudioModules.applyPreferences({
        notificationsEnabled: false,
        ambientPreset: 'lofi',
        musicVolume: 45,
        pomoMinutes: 25,
        aiProvider: 'gemini',
        aiEndpoint: 'https://api.openai.com/v1/chat/completions',
        aiModel: 'gemini-3.8-flash',
        aiApiKey: '',
        resetAiKey: true
      });
    }
    renderAll();
    setupMigrationBanner();
  },
  getCurrentTimeInfo: () => {
    const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    const now = new Date();
    return {
      date: getLocalDateStr(now),
      weekday: days[now.getDay()],
      time: getCurrentHHMM()
    };
  },
  isBoardMatchingDay,
  isTaskLiveNow,
  showToast,
  refreshUI: () => {
    renderBoards();
    renderStats();
    hydrateSketchy(document);
  },
  createTask: (params = {}) => {
    const targetDate = resolveDateForQuery(params);
    let boardId = isValidDateStr(params.date) && hasAnyDayNamedBoard()
      ? (findBoardForDate(targetDate)?.id || resolveBoardIdForQuery(params.board || params.boardId || 'hôm nay'))
      : resolveBoardIdForQuery(params.board || params.boardId || 'hôm nay');
    const board = state.boards.find(b => b.id === boardId);
    const title = (params.title || 'Ghi chú mới').trim();
    const startTime = params.startTime || getCurrentHHMM();
    let endTime = params.endTime || '';
    if (!endTime) {
      const [hh, mm] = startTime.split(':').map(Number);
      const nextH = ((isNaN(hh) ? 9 : hh) + 1) % 24;
      endTime = `${String(nextH).padStart(2, '0')}:${String(isNaN(mm) ? 0 : mm).padStart(2, '0')}`;
    }
    const subtasks = Array.isArray(params.subtasks)
      ? params.subtasks.filter(Boolean).map((st, idx) => ({
          id: `st_${Date.now()}_${idx}`,
          title: typeof st === 'string' ? st : (st.title || ''),
          done: false
        }))
      : [];

    const repeatWeekly = Boolean(params.repeatWeekly);
    const newTask = {
      id: 't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      boardId,
      title,
      startTime,
      endTime,
      category: params.category || 'Việc cá nhân',
      priority: ['high', 'medium', 'low'].includes(params.priority) ? params.priority : 'medium',
      notes: params.notes || '',
      iconUrl: null,
      sketchyKey: (state.hideStickers || params.noSticker) ? null : (params.sketchyKey || suggestSketchyKeyForText(title, params.category || '')),
      youtubeUrl: params.youtubeUrl || '',
      remindMinutes: Number(params.remindMinutes) || 0,
      subtasks,
      isHabit: Boolean(params.isHabit) || repeatWeekly,
      date: repeatWeekly ? null : targetDate,
      repeatWeekly,
      ...(repeatWeekly ? { effectiveFrom: getWeekStartStr(targetDate), completedDates: {}, subtasksDoneByDate: {} } : {}),
      completed: false,
      createdAt: Date.now()
    };

    state.tasks.push(newTask);
    saveData();
    renderAll();
    return { task: newTask, boardTitle: board ? board.title : '', date: targetDate };
  },
  updateTask: (params = {}) => {
    const candidates = resolveAITaskCandidates(params);
    if (!candidates.length) {
      return { ok: false, error: `Không tìm thấy công việc phù hợp với "${params.query || params.taskId || ''}" để sửa.` };
    }
    const target = candidates[0];
    const task = target.task;
    const contextDate = target.dateStr || state.cursorDate || getLocalDateStr();
    maybeSnapshotRecurringRevision(task, contextDate);

    const updatedFields = [];

    if (typeof params.title === 'string' && params.title.trim()) {
      task.title = params.title.trim();
      updatedFields.push('title');
    }
    if (typeof params.appendNotes === 'string' && params.appendNotes.trim()) {
      const extra = params.appendNotes.trim();
      task.notes = task.notes ? `${task.notes}\n${extra}` : extra;
      updatedFields.push('notes');
    } else if (params.notes !== undefined) {
      task.notes = String(params.notes || '').trim();
      updatedFields.push('notes');
    }
    if (typeof params.startTime === 'string' && /^\d{1,2}:\d{2}$/.test(params.startTime.trim())) {
      task.startTime = params.startTime.trim().padStart(5, '0');
      updatedFields.push('startTime');
    }
    if (typeof params.endTime === 'string' && /^\d{1,2}:\d{2}$/.test(params.endTime.trim())) {
      task.endTime = params.endTime.trim().padStart(5, '0');
      updatedFields.push('endTime');
    }
    if (typeof params.category === 'string' && params.category.trim()) {
      task.category = sanitizeCategoryLabel(params.category) || params.category.trim();
      updatedFields.push('category');
    }
    if (['high', 'medium', 'low'].includes(params.priority)) {
      task.priority = params.priority;
      updatedFields.push('priority');
    }
    if (typeof params.youtubeUrl === 'string') {
      task.youtubeUrl = params.youtubeUrl.trim();
      updatedFields.push('youtubeUrl');
    }
    if (params.removeSticker === true) {
      task.iconUrl = null;
      task.sketchyKey = null;
      task.stickerRemoved = true;
      updatedFields.push('sticker');
    } else if (typeof params.sketchyKey === 'string' && params.sketchyKey.trim()) {
      task.iconUrl = null;
      task.sketchyKey = normalizeSketchyKey(params.sketchyKey, task.title, task.category || '');
      delete task.stickerRemoved;
      updatedFields.push('sticker');
    } else if (params.autoSticker === true) {
      task.iconUrl = null;
      task.sketchyKey = suggestSketchyKeyForText(task.title, task.category || '');
      delete task.stickerRemoved;
      updatedFields.push('sticker');
    }
    if (Array.isArray(params.subtasks)) {
      task.subtasks = params.subtasks.filter(Boolean).map((st, idx) => ({
        id: `st_${Date.now()}_${idx}`,
        title: typeof st === 'string' ? st : (st.title || ''),
        done: Boolean(typeof st === 'object' && st.done)
      }));
      updatedFields.push('subtasks');
    }
    if (params.newDate || params.newBoard) {
      const nextDate = isValidDateStr(params.newDate) ? params.newDate : null;
      let nextBoardId = task.boardId;
      if (params.newBoard) {
        nextBoardId = resolveBoardIdForQuery(params.newBoard);
      } else if (nextDate && hasAnyDayNamedBoard()) {
        nextBoardId = findBoardForDate(nextDate)?.id || task.boardId;
      }
      if (nextBoardId && nextBoardId !== task.boardId) {
        task.boardId = nextBoardId;
        updatedFields.push('board');
      }
      if (nextDate && isValidDateStr(task.date)) {
        task.date = nextDate;
        updatedFields.push('date');
      } else if (params.newBoard && !nextDate && isValidDateStr(task.date)) {
        const weekDates = getWeekDates(getWeekStartStr(contextDate));
        const destBoard = state.boards.find(b => b.id === nextBoardId);
        const alignedDate = destBoard ? getDateForBoardInWeek(destBoard, weekDates) : null;
        if (alignedDate) {
          task.date = alignedDate;
          updatedFields.push('date');
        }
      }
    }
    if (typeof params.repeatWeekly === 'boolean') {
      if (params.repeatWeekly && isValidDateStr(task.date)) {
        task.completedDates = task.completed ? { [task.date]: true } : {};
        task.subtasksDoneByDate = task.subtasksDoneByDate || {};
        task.effectiveFrom = getWeekStartStr(task.date);
        task.date = null;
        task.repeatWeekly = true;
        task.isHabit = true;
        updatedFields.push('repeatWeekly');
      } else if (!params.repeatWeekly && !isValidDateStr(task.date)) {
        task.completed = Boolean(task.completedDates && task.completedDates[contextDate]);
        task.date = isValidDateStr(params.newDate) ? params.newDate : contextDate;
        task.repeatWeekly = false;
        updatedFields.push('repeatWeekly');
      }
    }

    const finalDate = isValidDateStr(task.date) ? task.date : contextDate;
    if (typeof params.completed === 'boolean') {
      if (isValidDateStr(task.date)) {
        task.completed = params.completed;
      } else {
        if (!task.completedDates || typeof task.completedDates !== 'object') task.completedDates = {};
        if (params.completed) task.completedDates[finalDate] = true;
        else delete task.completedDates[finalDate];
      }
      updatedFields.push('completed');
    }

    const finalBoard = state.boards.find(b => b.id === task.boardId) || null;
    syncStreakForDate(finalDate);
    saveData();
    renderAll();

    return {
      ok: true,
      task,
      boardTitle: finalBoard ? finalBoard.title : '',
      date: finalDate,
      updatedFields
    };
  },
  deleteTask: (params = {}) => {
    const candidates = resolveAITaskCandidates({ ...params, preferLatest: true });
    if (!candidates.length) {
      return { ok: false, error: `Không tìm thấy công việc phù hợp với "${params.query || params.taskId || ''}" để xóa.` };
    }
    const target = candidates[0];
    const task = target.task;
    const targetDate = target.dateStr || state.cursorDate || getLocalDateStr();
    const isRecurring = !isValidDateStr(task.date);
    const scope = params.scope || 'auto';
    const pastCompletionDates = isRecurring && task.completedDates
      ? Object.keys(task.completedDates).filter(d => task.completedDates[d] && d < targetDate)
      : [];

    let mode = 'deleted';
    if (scope === 'single_occurrence') {
      if (!Array.isArray(task.excludedDates)) task.excludedDates = [];
      if (!task.excludedDates.includes(targetDate)) task.excludedDates.push(targetDate);
      if (task.completedDates) delete task.completedDates[targetDate];
      if (task.subtasksDoneByDate) delete task.subtasksDoneByDate[targetDate];
      mode = 'skipped_single';
    } else if (isRecurring && pastCompletionDates.length > 0 && scope !== 'all') {
      if (!isValidDateStr(task.endedBefore) || targetDate < task.endedBefore) {
        task.endedBefore = targetDate;
      }
      if (task.completedDates) delete task.completedDates[targetDate];
      mode = 'ended_recurring';
    } else {
      state.tasks = state.tasks.filter(t => t.id !== task.id);
      mode = 'deleted';
    }

    const affectedDate = isValidDateStr(task.date) ? task.date : targetDate;
    syncStreakForDate(affectedDate);
    saveData();
    renderAll();

    return {
      ok: true,
      mode,
      deletedTask: {
        id: task.id,
        title: target.viewTask.title,
        startTime: target.viewTask.startTime,
        endTime: target.viewTask.endTime
      },
      boardTitle: target.board ? target.board.title : '',
      date: targetDate
    };
  },
  skipTaskForWeek: (params = {}) => {
    const candidates = resolveAITaskCandidates({ ...params, preferLatest: true });
    if (!candidates.length) {
      return { ok: false, error: `Không tìm thấy công việc phù hợp với "${params.query || params.taskId || ''}" để tạm hủy.` };
    }
    const target = candidates[0];
    const res = setTaskWeekSkipped(target.task.id, target.dateStr, true);
    return {
      ok: Boolean(res),
      task: res?.task,
      boardTitle: target.board ? target.board.title : '',
      date: res?.targetDate || target.dateStr
    };
  },
  restoreSkippedTask: (params = {}) => {
    const id = String(params.taskId || params.id || '').trim();
    const targetDate = isValidDateStr(params.date) ? params.date : (state.cursorDate || getLocalDateStr());
    let task = id ? state.tasks.find(t => t.id === id) : null;
    let resolvedDate = targetDate;
    if (!task && params.query) {
      const q = String(params.query).toLowerCase().trim();
      for (const candidate of state.tasks) {
        if (!Array.isArray(candidate.excludedDates) || !candidate.excludedDates.length) continue;
        if ((candidate.title || '').toLowerCase().includes(q)) {
          task = candidate;
          resolvedDate = candidate.excludedDates.includes(targetDate) ? targetDate : candidate.excludedDates[0];
          break;
        }
      }
    }
    if (!task) return { ok: false, error: 'Không tìm thấy việc đang tạm hủy để khôi phục.' };
    const res = setTaskWeekSkipped(task.id, resolvedDate, false);
    const board = state.boards.find(b => b.id === task.boardId) || null;
    return { ok: Boolean(res), task: res?.task, boardTitle: board ? board.title : '', date: res?.targetDate };
  },
  manageStickers: (params = {}) => {
    const action = params.action || 'disable_all';
    if (action === 'disable_all') {
      state.hideStickers = true;
      localStorage.setItem(LS_KEYS.HIDE_STICKERS, '1');
      saveData();
      renderAll();
      return { ok: true, action: 'disable_all', hidden: true };
    }
    if (action === 'enable_all' || action === 'assign_all') {
      state.hideStickers = false;
      localStorage.setItem(LS_KEYS.HIDE_STICKERS, '0');
      const { assignedCount, totalActive } = assignMissingSketchyIconsToAllTasks();
      saveData();
      renderAll();
      return { ok: true, action, hidden: false, assignedCount, totalActive };
    }
    if (action === 'add_to_task') {
      const candidates = resolveAITaskCandidates(params);
      if (!candidates.length) {
        return { ok: false, error: `Không tìm thấy công việc phù hợp với "${params.query || params.taskId || ''}" để gắn icon.` };
      }
      const target = candidates[0];
      const task = target.task;
      const contextDate = target.dateStr || state.cursorDate || getLocalDateStr();
      maybeSnapshotRecurringRevision(task, contextDate);
      if (state.hideStickers) {
        state.hideStickers = false;
        localStorage.setItem(LS_KEYS.HIDE_STICKERS, '0');
      }
      task.iconUrl = null;
      delete task.stickerRemoved;
      task.sketchyKey = normalizeSketchyKey(params.sketchyKey, target.viewTask.title, target.viewTask.category || '');
      saveData();
      renderAll();
      return {
        ok: true,
        action: 'add_to_task',
        taskId: task.id,
        sketchyKey: task.sketchyKey,
        title: target.viewTask.title,
        boardTitle: target.board ? target.board.title : ''
      };
    }
    if (action === 'remove_from_task') {
      const candidates = resolveAITaskCandidates(params);
      if (!candidates.length) {
        return { ok: false, error: `Không tìm thấy công việc phù hợp với "${params.query || params.taskId || ''}" để bỏ sticker.` };
      }
      const target = candidates[0];
      const task = target.task;
      const contextDate = target.dateStr || state.cursorDate || getLocalDateStr();
      maybeSnapshotRecurringRevision(task, contextDate);
      task.iconUrl = null;
      task.sketchyKey = null;
      task.stickerRemoved = true;
      saveData();
      renderAll();
      return {
        ok: true,
        action: 'remove_from_task',
        taskId: task.id,
        title: target.viewTask.title,
        boardTitle: target.board ? target.board.title : ''
      };
    }
    return { ok: false, error: `Thao tác sticker không hợp lệ: ${action}` };
  },
  completeTask: (queryOrParams, dateStr = null) => {
    const params = (queryOrParams && typeof queryOrParams === 'object')
      ? queryOrParams
      : { query: queryOrParams, date: dateStr };
    if (!params.query && !params.taskId) return null;

    const wantCompleted = typeof params.completed === 'boolean' ? params.completed : true;
    const candidates = resolveAITaskCandidates(params);
    const matchItem = candidates.find(it => Boolean(it.completed) !== wantCompleted) || candidates[0];
    if (!matchItem) return null;

    if (Boolean(matchItem.completed) !== wantCompleted) {
      toggleTaskComplete(matchItem.task.id, matchItem.dateStr);
    }
    return matchItem.viewTask;
  },
  createBoard: (title, color = '#c084fc') => {
    if (!title) return null;
    const b = {
      id: 'b_' + Date.now(),
      title: String(title).trim(),
      color,
      tape: TAPE_CLASSES[state.boards.length % TAPE_CLASSES.length]
    };
    state.boards.push(b);
    saveData();
    renderAll();
    return b;
  },
  getTasksForCallPicker: () => {
    const baseDate = state.cursorDate || getLocalDateStr();
    const boardMap = new Map((state.boards || []).map(b => [b.id, b]));
    return getTasksForWeekItems(baseDate).map(item => {
      const board = boardMap.get(item.task.boardId);
      const vt = item.viewTask || item.task;
      return {
        taskId: item.task.id,
        dateStr: item.dateStr,
        eventKey: `task:${item.task.id}:${item.dateStr}`,
        title: vt.title || item.task.title,
        boardTitle: board ? board.title : '',
        timeRange: `${vt.startTime || ''}${vt.endTime ? '–' + vt.endTime : ''}`,
        callServerMode: item.task.callServerMode === 'fallback' ? 'fallback' : (item.task.callServerMode === 'self' ? 'self' : ''),
        callRoomCode: item.task.callRoomCode || ''
      };
    });
  },
  syncTaskCallServer: (eventKey, serverMode, roomCode = '') => {
    const raw = String(eventKey || '');
    const m = /^task:([^:]+)(?::(\d{4}-\d{2}-\d{2}))?$/.exec(raw);
    if (!m) return false;
    const task = (state.tasks || []).find(t => t.id === m[1]);
    if (!task) return false;
    const nextMode = serverMode === 'fallback' ? 'fallback' : (serverMode === 'self' ? 'self' : '');
    let changed = false;
    if (nextMode && task.callServerMode !== nextMode) {
      task.callServerMode = nextMode;
      changed = true;
    }
    if (roomCode && task.callRoomCode !== roomCode) {
      task.callRoomCode = String(roomCode).slice(0, 64);
      changed = true;
    }
    if (changed) {
      saveData();
      renderBoards();
    }
    return changed;
  }
};

window.openCallForTask = function openCallForTask(taskId, dateStr = '') {
  const task = (state.tasks || []).find(t => t.id === taskId);
  if (!task) return;
  const effDate = isValidDateStr(dateStr) ? dateStr : (isValidDateStr(task.date) ? task.date : (state.cursorDate || getLocalDateStr()));
  const resolved = resolveTaskForDate(task, effDate, { includeExcluded: true });
  const viewTask = resolved ? resolved.viewTask : task;
  const eventKey = `task:${task.id}:${effDate}`;
  if (window.CallModule && typeof window.CallModule.openForEvent === 'function') {
    window.CallModule.openForEvent({
      eventKey,
      eventTitle: `${viewTask.title || task.title} (${effDate})`,
      title: viewTask.title || task.title,
      preferredServerMode: task.callServerMode || 'self',
      roomCode: task.callRoomCode || ''
    });
  } else {
    showToast('Module Call đang khởi tạo, vui lòng thử lại sau 1 giây.');
  }
};

// --- Utilities ---
function escapeHtml(text) {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
