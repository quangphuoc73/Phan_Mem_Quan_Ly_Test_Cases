// Dọn sạch dữ liệu kiểm thử của MỘT requirement để tập demo lại từ đầu (Seminar).
//   npm run demo:donsach                  xem trước sẽ xóa gì ở SHOP-7 (chưa xóa)
//   npm run demo:donsach -- --xoa         xóa thật (phải TẮT app trước)
//   npm run demo:donsach -- SHOP-9 --xoa  dọn requirement khác
//   npm run demo:donsach -- --xoa --ca-story   xóa luôn requirement khỏi app;
//        lần Đồng bộ ngay kế tiếp (hoặc đồng bộ định kỳ) sẽ lấy lại từ Jira như mới, phiên bản v1
// Xóa: test case (kèm AC liên kết, lịch sử phiên bản, lượt duyệt, script), lần chạy và báo sửa,
//      đợt chạy chỉ gồm test của requirement này, phân tích ảnh hưởng, đề xuất AI, bộ regression, nhật ký AI.
// Giữ: requirement và lịch sử phiên bản requirement (trừ khi có --ca-story), dữ liệu của requirement khác, audit log.
// Trước khi xóa luôn sao lưu CSDL ra data/demo-truoc-khi-don-sach.db.
const fs = require('fs');
const path = require('path');
const http = require('http');
const Database = require('better-sqlite3');
const config = require('../src/config');

const DB = config.dbFile;
const BACKUP = path.join(path.dirname(DB), 'demo-truoc-khi-don-sach.db');

const fail = (msg) => {
  console.error(`\n✗ ${msg}\n`);
  process.exit(1);
};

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

const inList = (ids) => `(${ids.map(Number).join(',') || 'NULL'})`;

// Thu thập mọi bản ghi sẽ bị xóa
function plan(db, code) {
  const story = db.prepare('SELECT id, code, title, current_version FROM user_stories WHERE code = ?').get(code);
  if (!story) return null;
  const col = (sql, ...a) => db.prepare(sql).all(...a).map((r) => Object.values(r)[0]);
  const tests = db.prepare('SELECT id, code, status FROM test_cases WHERE story_id = ? ORDER BY code').all(story.id);
  const t = inList(tests.map((x) => x.id));
  const execs = col(`SELECT id FROM test_executions WHERE test_case_id IN ${t}`);
  const runsTouched = col(`SELECT DISTINCT run_id FROM test_run_items WHERE test_case_id IN ${t}`);
  // Chỉ xóa đợt chạy mà mọi test trong đợt đều thuộc requirement này
  const runs = runsTouched.filter((r) => !db.prepare(`SELECT 1 FROM test_run_items WHERE run_id = ? AND test_case_id NOT IN ${t} LIMIT 1`).get(r));
  const sets = col('SELECT id FROM regression_sets WHERE story_id = ?', story.id);
  const analyses = col('SELECT id FROM impact_analyses WHERE story_id = ?', story.id);
  const proposals = col('SELECT id FROM ai_proposals WHERE story_id = ?', story.id);
  const logs = col(`SELECT id FROM ai_logs WHERE story_id = ? OR test_case_id IN ${t}`, story.id);
  const scripts = col(`SELECT id FROM automation_scripts WHERE test_case_id IN ${t}`);
  const reviews = col(`SELECT id FROM reviews WHERE test_case_id IN ${t}`);
  return { story, tests, execs, runsTouched, runs, sets, analyses, proposals, logs, scripts, reviews };
}

function printPlan(p, withStory) {
  const { story: s } = p;
  console.log(`\n${s.code} · ${s.title} · ${withStory ? `XÓA LUÔN requirement (đang ở v${s.current_version}), đồng bộ lại sẽ lấy từ Jira` : `requirement giữ nguyên ở v${s.current_version}`}`);
  console.log(`  Test case          : ${p.tests.length}${p.tests.length ? '  (' + p.tests.map((x) => `${x.code.split('-').pop()} ${x.status}`).join(', ') + ')' : ''}`);
  console.log(`  Script Playwright  : ${p.scripts.length}`);
  console.log(`  Lượt duyệt         : ${p.reviews.length}`);
  console.log(`  Lần chạy (kết quả) : ${p.execs.length}`);
  console.log(`  Đợt chạy bị xóa    : ${p.runs.length}${p.runsTouched.length > p.runs.length ? `  (+${p.runsTouched.length - p.runs.length} đợt có cả test khác: chỉ bỏ test ${s.code} ra)` : ''}`);
  console.log(`  Phân tích ảnh hưởng: ${p.analyses.length}  · Đề xuất AI: ${p.proposals.length}`);
  console.log(`  Bộ regression      : ${p.sets.length}`);
  console.log(`  Nhật ký AI         : ${p.logs.length}`);
}

function clean(db, p, withStory) {
  const t = inList(p.tests.map((x) => x.id));
  const e = inList(p.execs);
  const runs = inList(p.runs);
  const sets = inList(p.sets);
  const logs = inList(p.logs);
  db.transaction(() => {
    // Lần chạy: gỡ tham chiếu từ bản ghi khác rồi xóa (báo sửa xóa theo)
    db.prepare(`UPDATE test_executions SET retest_of = NULL WHERE retest_of IN ${e}`).run();
    db.prepare(`UPDATE fix_reports SET last_execution_id = NULL WHERE last_execution_id IN ${e}`).run();
    db.prepare(`DELETE FROM test_executions WHERE id IN ${e}`).run();
    db.prepare(`DELETE FROM test_run_items WHERE test_case_id IN ${t}`).run();
    db.prepare(`DELETE FROM test_runs WHERE id IN ${runs}`).run();
    // Bộ regression (mục con xóa theo); đợt chạy khác còn trỏ tới thì gỡ
    db.prepare(`UPDATE test_runs SET regression_set_id = NULL WHERE regression_set_id IN ${sets}`).run();
    db.prepare(`DELETE FROM regression_sets WHERE id IN ${sets}`).run();
    // Phân tích ảnh hưởng (đề xuất xóa theo)
    db.prepare('DELETE FROM ai_proposals WHERE story_id = ?').run(p.story.id);
    db.prepare('DELETE FROM impact_analyses WHERE story_id = ?').run(p.story.id);
    // Test case: AC liên kết, phiên bản, duyệt, script, suite... xóa theo (ON DELETE CASCADE)
    db.prepare(`DELETE FROM test_cases WHERE id IN ${t}`).run();
    // Nhật ký AI: gỡ tham chiếu còn sót rồi xóa
    for (const tbl of ['test_cases', 'impact_analyses', 'regression_sets', 'automation_scripts']) {
      db.prepare(`UPDATE ${tbl} SET ai_log_id = NULL WHERE ai_log_id IN ${logs}`).run();
    }
    db.prepare(`DELETE FROM ai_logs WHERE id IN ${logs}`).run();
    // Requirement: lịch sử phiên bản xóa theo (ON DELETE CASCADE)
    if (withStory) db.prepare('DELETE FROM user_stories WHERE id = ?').run(p.story.id);
  })();
}

async function main() {
  const args = process.argv.slice(2);
  const doIt = args.includes('--xoa');
  const withStory = args.includes('--ca-story');
  const code = (args.find((a) => !a.startsWith('--')) || 'SHOP-7').toUpperCase();
  if (!fs.existsSync(DB)) fail(`Không tìm thấy CSDL ${DB}`);

  if (!doIt) {
    const db = new Database(DB, { readonly: true });
    const p = plan(db, code);
    db.close();
    if (!p) fail(`Không có requirement ${code} trong CSDL.`);
    console.log('\nXEM TRƯỚC (chưa xóa gì):');
    printPlan(p, withStory);
    console.log(`\nĐể xóa thật: tắt app rồi chạy  npm run demo:donsach -- ${code === 'SHOP-7' ? '' : code + ' '}--xoa${withStory ? ' --ca-story' : ''}\n`);
    return;
  }

  // Chỉ kiểm tra app khi dọn CSDL mặc định (DB_FILE đặt riêng = đang thử trên bản sao)
  if (!process.env.DB_FILE && (await appRunning())) fail(`App đang chạy ở cổng ${config.port}. Tắt app (Ctrl+C) rồi chạy lại lệnh này.`);

  const src = new Database(DB, { readonly: true });
  await src.backup(BACKUP);
  src.close();

  const db = new Database(DB);
  db.pragma('foreign_keys = ON');
  const p = plan(db, code);
  if (!p) {
    db.close();
    fail(`Không có requirement ${code} trong CSDL.`);
  }
  printPlan(p, withStory);
  clean(db, p, withStory);
  const left = db.prepare('SELECT COUNT(*) n FROM test_cases WHERE story_id = ?').get(p.story.id).n
    + (withStory ? db.prepare('SELECT COUNT(*) n FROM user_stories WHERE id = ?').get(p.story.id).n : 0);
  const fk = db.pragma('foreign_key_check');
  db.close();
  if (left || fk.length) fail(`Dọn chưa sạch (còn ${left} test, ${fk.length} lỗi khóa ngoại). Bản trước khi dọn: ${BACKUP}`);

  console.log(`\n✓ Đã dọn sạch ${code}: ${withStory ? 'đã xóa luôn requirement khỏi app' : 'không còn test case nào'}.`);
  console.log(`  Bản sao lưu trước khi dọn: ${BACKUP}`);
  console.log(withStory
    ? `\nTiếp theo: bật app → Requirement (Jira) → bấm Đồng bộ ngay (không cần chờ đồng bộ định kỳ) → ${code} hiện lại ở v1 → npm run demo:luu\n`
    : `\nTiếp theo: bật app → mở ${code} → Đồng bộ ngay → kiểm tra mô tả, AC → npm run demo:luu\n`);
}

main().catch((e) => fail(e.message));
