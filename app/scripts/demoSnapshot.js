// Điểm khôi phục cho buổi tập demo (Seminar): lưu ở đâu thì khôi phục về đúng chỗ đó.
//   npm run demo:luu        lưu nguyên trạng CSDL lúc này (app đang mở cũng được)
//   npm run demo:khoiphuc   trả CSDL về đúng lúc đã lưu (phải TẮT app trước)
// Chỉ lưu/khôi phục CSDL của app. Jira không bị đụng tới: nếu lúc tập có sửa Jira thì tự sửa lại
// (lệnh khôi phục in sẵn AC gốc của SHOP-7 để dán).
const fs = require('fs');
const path = require('path');
const http = require('http');
const Database = require('better-sqlite3');
const config = require('../src/config');

const DB = config.dbFile;
const DIR = path.dirname(DB);
const SNAP = path.join(DIR, 'demo-diem-khoi-phuc.db');
const META = path.join(DIR, 'demo-diem-khoi-phuc.json');
const BEFORE = path.join(DIR, 'demo-truoc-khi-khoi-phuc.db');
const STORY = 'SHOP-7'; // chỉ để in tóm tắt và nhắc AC, không ảnh hưởng việc lưu/khôi phục

const fail = (msg) => {
  console.error(`\n✗ ${msg}\n`);
  process.exit(1);
};

// Sao lưu trực tuyến của SQLite (lấy cả dữ liệu còn trong file WAL), rồi đưa bản sao về một file độc lập
async function backupTo(src, dest) {
  const db = new Database(src, { readonly: true });
  await db.backup(dest);
  db.close();
  const out = new Database(dest);
  out.pragma('journal_mode = DELETE');
  out.close();
}

function appRunning() {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port: config.port, path: '/api/health', timeout: 1000 }, (res) => {
      res.resume();
      resolve(true);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => (req.destroy(), resolve(false)));
  });
}

// Tóm tắt SHOP-7 trong một file CSDL; null nếu chưa có trong app
function summary(file) {
  const db = new Database(file, { readonly: true });
  const s = db.prepare('SELECT id, current_version, acceptance_criteria FROM user_stories WHERE code = ?').get(STORY);
  const tests = s ? db.prepare('SELECT COUNT(*) n FROM test_cases WHERE story_id = ?').get(s.id).n : 0;
  db.close();
  return s ? { version: s.current_version, tests, ac: s.acceptance_criteria } : null;
}

const describe = (st) => (st ? `${STORY} có trong app · phiên bản v${st.version} · ${st.tests} test` : `${STORY} chưa có trong app`);

function readMeta() {
  try {
    return JSON.parse(fs.readFileSync(META, 'utf8'));
  } catch {
    return {};
  }
}

async function save() {
  if (!fs.existsSync(DB)) fail(`Không tìm thấy CSDL ${DB}`);
  await backupTo(DB, SNAP);
  const st = summary(SNAP);
  // Giữ AC gốc (từ lần lưu này, hoặc lần lưu trước nếu lúc này chưa có SHOP-7) để nhắc khi khôi phục
  const old = readMeta();
  const ac = st?.ac || old.ac || old.ac_goc || old.story?.acceptance_criteria || null;
  fs.writeFileSync(META, JSON.stringify({ saved_at: new Date().toISOString(), summary: st && { version: st.version, tests: st.tests }, ac }, null, 2));
  console.log('\n✓ Đã lưu điểm khôi phục');
  console.log(`  ${describe(st)}`);
  console.log('\nTập xong: tắt app, chạy  npm run demo:khoiphuc\n');
}

async function restore() {
  if (!fs.existsSync(SNAP)) fail('Chưa có điểm khôi phục. Chạy npm run demo:luu trước.');
  if (await appRunning()) fail(`App đang chạy ở cổng ${config.port}. Tắt app (Ctrl+C) rồi chạy lại lệnh này.`);
  const meta = readMeta();

  if (fs.existsSync(DB)) await backupTo(DB, BEFORE); // phòng khi khôi phục nhầm
  for (const ext of ['-wal', '-shm']) fs.rmSync(DB + ext, { force: true });
  fs.copyFileSync(SNAP, DB);

  const st = summary(DB);
  const when = meta.saved_at ? new Date(meta.saved_at).toLocaleString('vi-VN') : 'lần lưu gần nhất';
  console.log(`\n✓ Đã trả app về điểm lưu lúc ${when}`);
  console.log(`  ${describe(st)}`);
  console.log(`  (bản ngay trước khi khôi phục: ${BEFORE})`);
  if (meta.ac) {
    console.log(`\nNếu lúc tập có sửa ${STORY} trên Jira: đưa mục Acceptance criteria về như sau rồi lưu.`);
    console.log('─'.repeat(70));
    console.log(String(meta.ac).trim());
    console.log('─'.repeat(70));
  }
  console.log(st ? '\nSau đó bật app.\n' : `\nSau đó bật app → Requirement (Jira) → bấm Đồng bộ ngay để lấy ${STORY} về.\n`);
}

const cmd = process.argv[2];
if (cmd === 'luu') save().catch((e) => fail(e.message));
else if (cmd === 'khoiphuc') restore().catch((e) => fail(e.message));
else fail('Dùng: npm run demo:luu | npm run demo:khoiphuc');
