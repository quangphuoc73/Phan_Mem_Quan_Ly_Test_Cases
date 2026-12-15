// YC19: Sinh script Playwright bằng AI và chạy tự động.
// Bảo mật khi chạy mã do AI sinh:
//   1. Kiểm tra tĩnh: chặn các API nguy hiểm (child_process, fs, process.env, eval...).
//   2. Chạy trong tiến trình riêng, biến môi trường tối thiểu (không có API key, JWT secret).
//   3. Giới hạn thời gian (RUN_TIMEOUT_SEC), quá hạn thì kill.
//   4. Môi trường production: chạy trong container Docker cô lập (xem docker-compose.yml).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { getDb } = require('../db');
const config = require('../config');
const params = require('./parameterService');
const ai = require('./ai/aiService');
const testCases = require('./testCaseService');
const runs = require('./runService');
const { badRequest, conflict, notFound, AppError } = require('../utils/errors');

const FORBIDDEN = [
  { re: /require\(\s*['"](?:node:)?(child_process|fs|fs\/promises|net|http|https|os|cluster|worker_threads|vm)['"]\s*\)/, msg: 'không được dùng module hệ thống' },
  { re: /\bprocess\.(env|exit|kill|binding)/, msg: 'không được truy cập process' },
  { re: /\beval\s*\(|new\s+Function\s*\(/, msg: 'không được dùng eval/Function' },
  { re: /\bimport\s*\(/, msg: 'không được import động' },
];

// Script chỉ được nạp thư viện Playwright và file tài khoản test của worker (tài khoản đọc từ automation/.env,
// không nằm trong script và không gửi cho AI)
const ALLOWED_REQUIRES = ['@playwright/test', '../../test-data/accounts'];

function staticCheck(code) {
  const problems = FORBIDDEN.filter((f) => f.re.test(code)).map((f) => f.msg);
  const other = [...code.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]).filter((p) => !ALLOWED_REQUIRES.includes(p));
  if (other.length && !problems.includes('không được dùng module hệ thống')) problems.push(`chỉ được require ${ALLOWED_REQUIRES.join(', ')}`);
  if (!/require\(['"]@playwright\/test['"]\)/.test(code)) problems.push('phải dùng @playwright/test');
  if (!/\btest\s*\(/.test(code)) problems.push('phải có ít nhất 1 khối test()');
  return problems;
}

function getByTestCase(tcId) {
  return getDb().prepare('SELECT * FROM automation_scripts WHERE test_case_id = ?').get(tcId);
}

// Script phải dựa trên các bước của test case ĐÃ DUYỆT: test sửa sau khi sinh script (lên phiên bản mới,
// về Nháp) thì script cũ không còn khớp các bước, phải duyệt lại test rồi sinh lại script
function staleReason(tc, script) {
  if (tc.status !== 'APPROVED') return `${tc.code} đang ở trạng thái chưa duyệt: duyệt ca kiểm thử trước, rồi sinh lại kịch bản`;
  if (script.tc_version !== tc.version) {
    return `Kịch bản sinh từ ${tc.code} ${script.tc_version ? 'v' + script.tc_version : 'phiên bản cũ'}, ca kiểm thử đã duyệt hiện ở v${tc.version}: bấm Sinh lại kịch bản để AI viết theo các bước đã duyệt`;
  }
  return null;
}

// Script kèm trạng thái: cảnh báo kiểm tra tĩnh và script có còn khớp bản test đã duyệt không
function info(tcId) {
  const s = getByTestCase(tcId);
  if (!s) return null;
  const reason = staleReason(testCases.get(tcId), s);
  return { ...s, warnings: staticCheck(s.code), stale: Boolean(reason), stale_reason: reason };
}

async function generate(tcId, userId) {
  const tc = testCases.get(tcId);
  if (tc.status !== 'APPROVED') throw conflict('Chỉ sinh kịch bản cho ca kiểm thử đã được duyệt');
  const { code, aiLogId } = await ai.generateScript(tc, tc.base_url, userId);
  const existing = getByTestCase(tcId);
  if (existing) {
    getDb()
      .prepare("UPDATE automation_scripts SET code = ?, tc_version = ?, ai_log_id = ?, updated_at = datetime('now','localtime') WHERE id = ?")
      .run(code, tc.version, aiLogId, existing.id);
  } else {
    getDb()
      .prepare('INSERT INTO automation_scripts (test_case_id, code, tc_version, ai_log_id, created_by) VALUES (?, ?, ?, ?, ?)')
      .run(tcId, code, tc.version, aiLogId, userId);
  }
  return info(tcId);
}

function save(tcId, code) {
  const s = getByTestCase(tcId);
  if (!s) throw notFound('Ca kiểm thử chưa có kịch bản');
  if (typeof code !== 'string' || code.length > 50000) throw badRequest('Kịch bản không hợp lệ');
  // Sửa tay mã script không đổi phiên bản test mà script dựa vào
  getDb().prepare("UPDATE automation_scripts SET code = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(code, s.id);
  return info(tcId);
}

function runnerAvailable() {
  return config.runner.enabled && fs.existsSync(path.join(config.runner.dir, 'node_modules', '@playwright', 'test'));
}

function spawnPlaywright(specRelPath, timeoutMs) {
  return new Promise((resolve) => {
    const bin = path.join(config.runner.dir, 'node_modules', '.bin', 'playwright');
    // Biến môi trường tối thiểu: KHÔNG truyền API key, JWT secret... cho script
    const env = { PATH: process.env.PATH, HOME: process.env.HOME, CI: '1' };
    for (const k of ['PW_CHANNEL', 'PLAYWRIGHT_BROWSERS_PATH']) if (process.env[k]) env[k] = process.env[k];
    const child = spawn(bin, ['test', specRelPath, '--reporter=json'], { cwd: config.runner.dir, env });
    let out = '';
    let err = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('close', (codeExit, signal) => {
      clearTimeout(timer);
      resolve({ out, err, codeExit, killed: signal === 'SIGKILL' });
    });
  });
}

function parseReport(out) {
  try {
    const report = JSON.parse(out);
    const results = [];
    const walk = (suite) => {
      (suite.specs || []).forEach((sp) => sp.tests.forEach((t) => t.results.forEach((r) => results.push(r))));
      (suite.suites || []).forEach(walk);
    };
    (report.suites || []).forEach(walk);
    return results;
  } catch {
    return null;
  }
}

// Chạy script đã lưu của test case bằng worker Playwright; trả kết quả, log, ảnh lỗi. Không ghi vào CSDL.
async function execute(tc) {
  const script = getByTestCase(tc.id);
  if (!script) throw notFound('Ca kiểm thử chưa có kịch bản, hãy sinh kịch bản trước');
  const stale = staleReason(tc, script);
  if (stale) throw conflict(stale);
  const problems = staticCheck(script.code);
  if (problems.length) throw badRequest(`Kịch bản bị chặn vì lý do an toàn: ${problems.join('; ')}`);
  if (!runnerAvailable()) {
    throw new AppError(503, 'Trình chạy kiểm thử tự động chưa được cài. Chạy: cd automation && npm install');
  }

  const genDir = path.join(config.runner.dir, 'specs', 'generated');
  fs.mkdirSync(genDir, { recursive: true });
  const file = `${tc.code}-${crypto.randomBytes(4).toString('hex')}.spec.js`;
  fs.writeFileSync(path.join(genDir, file), script.code);

  const timeoutMs = params.get('RUN_TIMEOUT_SEC') * 1000;
  const started = Date.now();
  const r = await spawnPlaywright(`specs/generated/${file}`, timeoutMs);
  const duration = Date.now() - started;
  fs.rmSync(path.join(genDir, file), { force: true });

  const results = parseReport(r.out);
  let result = 'BLOCKED';
  let log = '';
  let screenshot = null;
  if (r.killed) {
    log = `Quá thời gian cho phép (${timeoutMs / 1000}s), tiến trình đã bị dừng`;
  } else if (!results || !results.length) {
    log = `Không chạy được kịch bản.\n${(r.err || r.out).slice(0, 3000)}`;
  } else {
    const failed = results.find((x) => x.status !== 'passed');
    result = failed ? 'FAIL' : 'PASS';
    log = failed
      ? (failed.error?.message || failed.errors?.[0]?.message || 'Thất bại').replace(/\u001b\[[0-9;]*m/g, '').slice(0, 3000)
      : `Tất cả bước đều đạt (${results[0].duration} ms)`;
    const shot = (failed?.attachments || []).find((a) => a.contentType === 'image/png' && a.path);
    if (shot && fs.existsSync(shot.path)) {
      const shotDir = path.join(__dirname, '..', '..', 'data', 'screenshots');
      fs.mkdirSync(shotDir, { recursive: true });
      const name = `${crypto.randomUUID()}.png`;
      fs.copyFileSync(shot.path, path.join(shotDir, name));
      screenshot = `/screenshots/${name}`;
    }
  }
  return { result, log, screenshot, duration_ms: duration };
}

// YC19 (ngoài MVP): kết quả chạy tự động được ghi vào một test trong Test Run đang mở (QĐ5), giống ghi thủ công
async function run(tcId, user, { run_id: runId, item_id: itemId } = {}) {
  if (!runId || !itemId) throw badRequest('Chọn đợt kiểm thử và ca kiểm thử trong đợt để ghi kết quả chạy tự động (QĐ5)');
  // Kiểm tra đợt, quyền và test trong đợt TRƯỚC khi chạy, để không chạy xong mới bị từ chối hoặc ghi nhầm test
  const { item } = runs.recordableItem(runId, itemId, user);
  if (item.test_case_id !== Number(tcId)) throw badRequest('Ca kiểm thử trong đợt không khớp với ca kiểm thử của kịch bản');
  const tc = testCases.get(tcId);
  if (tc.status !== 'APPROVED') throw conflict('Chỉ chạy ca kiểm thử đã được duyệt (QĐ5)');
  const { result, log, screenshot, duration_ms } = await execute(tc);
  const rec = runs.record(runId, itemId, { result, note: `Chạy tự động bằng Playwright` }, user, {
    run_type: 'AUTO',
    log,
    screenshot,
    duration_ms,
  });
  // Script gắn với test case, không gắn phiên bản: test đã sửa sau khi vào đợt thì script có thể theo phiên bản mới
  if (tc.version > item.tc_version) rec.warnings.push(`Đợt cố định ${tc.code} v${item.tc_version}, kịch bản có thể đã theo phiên bản mới v${tc.version}`);
  return rec;
}

// Chạy thử: kiểm tra script có chạy được không, ngay sau khi sinh hoặc sửa. KHÔNG ghi kết quả,
// không tính vào báo cáo; kết quả chính thức phải chạy trong Test Run (QĐ5)
async function tryRun(tcId) {
  const tc = testCases.get(tcId);
  return { ...(await execute(tc)), dry_run: true };
}

module.exports = { generate, save, run, tryRun, getByTestCase, info, staticCheck, runnerAvailable };
