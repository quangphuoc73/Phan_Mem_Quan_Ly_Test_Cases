// YC15 – BM14, QĐ15: AI phân tích ảnh hưởng khi requirement đổi.
// YC16 – BM15, QĐ16: QA Lead rà soát và áp dụng đề xuất AI.
const { getDb } = require('../db');
const stories = require('./storyService');
const testCases = require('./testCaseService');
const regression = require('./regressionService');
const ai = require('./ai/aiService');
const { maskPII } = require('./ai/piiMasker');
const ac = require('../utils/ac');
const { AppError, badRequest, conflict, notFound } = require('../utils/errors');

function storyTests(storyId) {
  return getDb()
    .prepare('SELECT * FROM test_cases WHERE story_id = ? ORDER BY code')
    .all(storyId)
    .map((t) => ({ ...t, steps: JSON.parse(t.steps), acs: getDb().prepare('SELECT ac_text FROM test_case_acs WHERE test_case_id = ?').all(t.id).map((r) => r.ac_text) }));
}

// QĐ15 [A5]: mốc so = phiên bản cũ nhất mà các test đã liên kết; requirement chưa có test thì so phiên bản liền trước.
// Mốc được nâng lên khi test được xem lại hoặc sửa xong (QĐ3 [R5])
function baseline(story, tests) {
  const linked = tests.map((t) => t.req_version).filter((v) => v < story.current_version);
  if (linked.length) return Math.min(...linked);
  return tests.length ? story.current_version : story.current_version - 1;
}

// Đề xuất còn Chờ xử lý của requirement ở phiên bản hiện tại (từ các lần phân tích trước).
// scope_test: test của lần phân tích riêng (NULL = đề xuất từ lần phân tích cả requirement)
// Test đã chấp nhận một đề xuất ở phiên bản hiện tại (đã có bản sửa/ghi nhận): không phân tích lại cho test đó
function acceptedNow(storyId, version) {
  return new Set(getDb().prepare("SELECT test_case_id FROM ai_proposals WHERE story_id = ? AND status = 'ACCEPTED' AND req_version = ? AND test_case_id IS NOT NULL")
    .all(storyId, version).map((r) => r.test_case_id));
}

function pendingNow(storyId, version) {
  return getDb().prepare(`SELECT p.id, p.analysis_id, p.test_case_id, a.test_case_id scope_test FROM ai_proposals p
    JOIN impact_analyses a ON a.id = p.analysis_id WHERE p.story_id = ? AND p.status = 'PENDING' AND p.req_version = ?`).all(storyId, version);
}

// Dữ liệu gửi AI: hai phiên bản requirement và từng test kèm thay đổi kể từ phiên bản test đó liên kết (QĐ15)
function prepare(story) {
  if (story.archived) throw conflict('Yêu cầu đã lưu trữ, không phân tích được');
  if (story.current_version < 2) throw conflict('Yêu cầu cần có ít nhất 2 phiên bản mới phân tích được (QĐ15)');
  const tests = storyTests(story.id);
  const from = baseline(story, tests);
  if (from >= story.current_version) throw conflict('Mọi ca kiểm thử đã được xem lại theo phiên bản hiện tại, không còn thay đổi để phân tích (QĐ15)');
  const before = stories.version(story.id, from);
  const after = stories.version(story.id, story.current_version);
  const input = tests.map((t) => {
    const base = stories.version(story.id, Math.max(t.req_version, from));
    const d = ac.diff(base.acceptance_criteria, after.acceptance_criteria);
    return {
      code: t.code, title: t.title, steps: t.steps, expected_result: t.expected_result, priority: t.priority, type: t.type,
      req_version: t.req_version, acs: t.acs,
      since: { removed: d.removed, added: d.added, content: !ac.sameText(base.title, after.title) || !ac.sameText(base.description, after.description) },
    };
  });
  const block = (v) => ({ version: v.version, title: v.title, description: v.description, acs: v.acs });
  return { tests, input, from, before, after, ai: { story, before: block(before), after: block(after), tests: input } };
}

// Đổi kết quả AI thành dòng đề xuất (chưa lưu): gắn test, AC nguồn nguyên văn
function toRows(story, prep, proposals) {
  // AC trong kết quả AI có thể là bản đã che dữ liệu: đổi lại nguyên văn AC thật
  const realAcs = [...new Set([...prep.after.acs, ...prep.before.acs])];
  const realAc = (text) => (text ? realAcs.find((a) => a === text || maskPII(a).masked === text) || ac.normalize(text) : null);
  const byCode = new Map(prep.tests.map((t) => [t.code, t]));
  const rows = [];
  const dropped = [];
  for (const p of proposals) {
    const tc = p.test_code ? byCode.get(p.test_code) : null;
    if (p.test_code && !tc) {
      dropped.push({ ...p, why: 'Ca kiểm thử không thuộc yêu cầu' });
      continue;
    }
    // AI để trống AC nguồn (thường khi AC đã bị bỏ): lấy AC của chính test đó đã bị bỏ/sửa
    const tcInput = tc && prep.input.find((x) => x.code === tc.code);
    const sourceAc = p.source_part !== 'AC' ? null
      : realAc(p.source_ac) || (tcInput && (tcInput.acs.find((a) => tcInput.since.removed.includes(a)) || tcInput.acs[0])) || null;
    rows.push({ type: p.type, tc, source_part: p.source_part, source_ac: sourceAc, content: p.test_case ? JSON.stringify(p.test_case) : null, reason: p.reason });
  }
  return { rows, dropped };
}

function saveAnalysis(story, from, userId, aiLogId, rows, redoOf = null, scopeTest = null) {
  const db = getDb();
  const id = Number(
    db.prepare('INSERT INTO impact_analyses (story_id, from_version, to_version, user_id, ai_log_id, test_case_id) VALUES (?, ?, ?, ?, ?, ?)')
      .run(story.id, from, story.current_version, userId, aiLogId, scopeTest).lastInsertRowid
  );
  const ins = db.prepare(
    `INSERT INTO ai_proposals (analysis_id, story_id, type, test_case_id, source_part, source_ac, content, reason, req_version, tc_version, redo_of)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const r of rows) {
    ins.run(id, story.id, r.type, r.tc?.id ?? null, r.source_part, r.source_ac, r.content, r.reason, story.current_version, r.tc?.version ?? null, redoOf);
  }
  return id;
}

// Phân tích cả requirement: test liên quan nên chạy lại, test còn thiếu cho AC mới, và các test bị ảnh hưởng
// CHƯA được phân tích riêng. Test gắn cờ đã có đề xuất chờ từ lần phân tích riêng thì bỏ qua (không đề xuất trùng).
// replace = true: QA Lead chủ động phân tích lại – đề xuất chờ cũ của lần phân tích cả requirement chuyển Lỗi thời.
// Không có replace mà còn đề xuất chờ đó thì từ chối, tránh bấm hai lần tạo đề xuất trùng.
async function analyze(storyId, userId, { replace = false } = {}) {
  const story = stories.get(storyId);
  const prep = prepare(story);
  const guard = () => {
    const all = pendingNow(storyId, story.current_version);
    const pending = all.filter((p) => !p.scope_test);
    if (pending.length && !replace) {
      const ids = [...new Set(pending.map((p) => p.analysis_id))];
      throw conflict(`${story.code} còn ${pending.length} đề xuất AI chờ xử lý từ lần phân tích #${ids.join(', #')} ở phiên bản v${story.current_version}. `
        + 'Xử lý các đề xuất đó, hoặc chọn Phân tích lại để thay bằng kết quả mới.', { code: 'PENDING_PROPOSALS', pending: pending.length, analysis_ids: ids });
    }
    return { pending, handled: new Set([...all.filter((p) => p.scope_test).map((p) => p.test_case_id), ...acceptedNow(storyId, story.current_version)]) };
  };
  const { handled: skip } = guard(); // kiểm tra trước khi gọi AI, để không tốn lượt gọi
  const r = await ai.analyzeImpact({ ...prep.ai, skip: prep.tests.filter((t) => skip.has(t.id)).map((t) => t.code) }, userId);
  const { rows: all, dropped } = toRows(story, prep, r.proposals);
  const db = getDb();
  let skipped = [];
  const analysisId = db.transaction(() => {
    const { pending: old, handled } = guard(); // kiểm tra lại: hai yêu cầu gần như cùng lúc thì chỉ một lần được lưu
    const rows = all.filter((x) => !(x.tc && handled.has(x.tc.id)));
    skipped = all.filter((x) => x.tc && handled.has(x.tc.id)).map((x) => x.tc.code);
    const id = saveAnalysis(story, prep.from, userId, r.aiLogId, rows);
    if (old.length) outdate(old.map((p) => p.id), userId, `Thay bằng lần phân tích lại #${id}`);
    return id;
  })();
  return { analysis: getAnalysis(analysisId), dropped, skipped: [...new Set(skipped)], piiFound: r.piiFound, injectionWarning: r.injection };
}

// AI phân tích riêng MỘT test gắn cờ ⚑ (AC của test bị sửa/bỏ): chỉ đề xuất cho test đó (Cần sửa hoặc Cần làm rõ).
// Test đã có đề xuất chờ (từ phân tích cả requirement hoặc phân tích riêng) thì không phân tích nữa: dùng Đề xuất lại.
async function analyzeTest(tcId, userId) {
  const tc = testCases.get(tcId);
  const story = stories.get(tc.story_id);
  if (!tc.needs_review) throw conflict(`${tc.code} không bị gắn cờ Cần xem lại, không cần AI phân tích riêng`);
  const has = () => pendingNow(story.id, story.current_version).filter((p) => p.test_case_id === tc.id);
  const guard = () => {
    if (acceptedNow(story.id, story.current_version).has(tc.id)) {
      throw conflict(`${tc.code} đã chấp nhận đề xuất AI ở phiên bản v${story.current_version}. Duyệt bản sửa để gỡ cờ, không cần phân tích lại.`, { code: 'TEST_ACCEPTED' });
    }
    const p = has();
    if (p.length) {
      throw conflict(`${tc.code} đã có ${p.length} đề xuất AI chờ xử lý (#${p.map((x) => x.id).join(', #')}). Xử lý đề xuất đó, hoặc bấm Đề xuất lại để AI đưa phương án khác.`,
        { code: 'TEST_PENDING', proposal_ids: p.map((x) => x.id) });
    }
  };
  guard();
  const prep = prepare(story);
  const r = await ai.analyzeImpact({ ...prep.ai, focus: { test_code: tc.code, source_ac: null, previous: null } }, userId);
  const { rows } = toRows(story, prep, r.proposals);
  const keep = rows.filter((x) => x.tc?.id === tc.id);
  if (!keep.length) throw new AppError(422, `AI không thấy ${tc.code} cần sửa. Nếu ca kiểm thử vẫn đúng, bấm Đã xem lại.`, { aiLogId: r.aiLogId });
  const analysisId = getDb().transaction(() => (guard(), saveAnalysis(story, prep.from, userId, r.aiLogId, keep, null, tc.id)))();
  return { analysis: getAnalysis(analysisId), piiFound: r.piiFound, injectionWarning: r.injection };
}

function outdate(ids, userId, note) {
  if (!ids.length) return;
  getDb().prepare(`UPDATE ai_proposals SET status = 'OUTDATED', decided_by = ?, decided_at = datetime('now','localtime'), note = ?
    WHERE status = 'PENDING' AND id IN (${ids.map(() => '?').join(',')})`).run(userId, note, ...ids);
}

// Nhóm đề xuất lại: đề xuất gốc và mọi bản đề xuất lại của nó
const groupRoot = (p) => p.redo_of || p.id;
const groupPending = (root) => getDb().prepare("SELECT id FROM ai_proposals WHERE status = 'PENDING' AND (id = ? OR redo_of = ?)").all(root, root).map((r) => r.id);

// Đề xuất lại MỘT đề xuất chưa ưng ý: AI xem lại riêng test (hoặc riêng AC còn thiếu) của đề xuất đó, biết đề xuất cũ
// để đưa ra phương án khác. Đề xuất cũ vẫn Chờ xử lý để QA Lead so sánh; chấp nhận bản nào thì các bản còn lại thành Lỗi thời.
async function redo(id, userId) {
  const p = getProposal(id);
  if (p.status !== 'PENDING') throw conflict('Chỉ đề xuất lại được đề xuất đang chờ xử lý');
  const story = stories.get(p.story_id);
  if (story.current_version !== p.req_version) {
    outdate([p.id], userId, 'Yêu cầu đã đổi sau lúc phân tích');
    throw conflict('Yêu cầu đã đổi so với lúc phân tích; đề xuất chuyển sang Lỗi thời, hãy phân tích lại cả yêu cầu (QĐ16)');
  }
  const prep = prepare(story);
  const focus = {
    test_code: p.tc_code || null,
    source_ac: p.test_case_id ? null : p.source_ac,
    previous: { type: p.type, reason: p.reason, test_case: p.content },
  };
  const r = await ai.analyzeImpact({ ...prep.ai, focus }, userId);
  // Chỉ giữ đề xuất đúng phạm vi đang xem lại: cùng test, hoặc test còn thiếu cho cùng AC
  const { rows } = toRows(story, prep, r.proposals);
  const keep = rows.filter((x) => (p.test_case_id ? x.tc?.id === p.test_case_id
    : !x.tc && x.type === 'MISSING' && (!p.source_ac || x.source_ac === p.source_ac || !x.source_ac)));
  keep.forEach((x) => { if (!p.test_case_id && !x.source_ac) x.source_ac = p.source_ac; });
  if (!keep.length) {
    throw new AppError(422, 'AI không đưa ra đề xuất khác cho mục này. Giữ đề xuất hiện tại hoặc từ chối nó.', { aiLogId: r.aiLogId });
  }
  const scope = getDb().prepare('SELECT test_case_id FROM impact_analyses WHERE id = ?').get(p.analysis_id).test_case_id;
  const analysisId = getDb().transaction(() => saveAnalysis(story, prep.from, userId, r.aiLogId, keep, groupRoot(p), scope))();
  return { original: getProposal(p.id), proposals: list({ analysis_id: analysisId }) };
}

function getAnalysis(id) {
  const a = getDb()
    .prepare(
      `SELECT a.*, u.full_name user_name, s.code story_code FROM impact_analyses a JOIN users u ON u.id = a.user_id
       JOIN user_stories s ON s.id = a.story_id WHERE a.id = ?`
    )
    .get(id);
  if (!a) throw notFound('Không tìm thấy lần phân tích');
  return { ...a, proposals: list({ analysis_id: id }) };
}

function list({ story_id, status, analysis_id, project_id, test_case_id } = {}) {
  const where = [];
  const args = [];
  if (test_case_id) (where.push('p.test_case_id = ?'), args.push(Number(test_case_id)));
  if (story_id) (where.push('p.story_id = ?'), args.push(story_id));
  if (status) (where.push('p.status = ?'), args.push(status));
  if (analysis_id) (where.push('p.analysis_id = ?'), args.push(analysis_id));
  if (project_id) (where.push('s.project_id = ?'), args.push(project_id));
  return getDb()
    .prepare(
      `SELECT p.*, t.code tc_code, t.title tc_title, t.steps tc_steps, t.expected_result tc_expected, t.precondition tc_precondition,
        t.priority tc_priority, t.type tc_type, s.code story_code, an.test_case_id scope_test, u.full_name decided_by_name, rt.code result_tc_code
       FROM ai_proposals p JOIN user_stories s ON s.id = p.story_id JOIN impact_analyses an ON an.id = p.analysis_id LEFT JOIN test_cases t ON t.id = p.test_case_id
       LEFT JOIN users u ON u.id = p.decided_by LEFT JOIN test_cases rt ON rt.id = p.result_test_case_id
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY COALESCE(p.redo_of, p.id) DESC, p.id`
    )
    .all(...args)
    .map((p) => ({
      ...p,
      content: p.content ? JSON.parse(p.content) : null,
      // BM15: nội dung trước (test hiện tại) và sau (đề xuất)
      before: p.tc_code ? { title: p.tc_title, precondition: p.tc_precondition, steps: JSON.parse(p.tc_steps), expected_result: p.tc_expected, priority: p.tc_priority, type: p.tc_type } : null,
    }));
}

function getProposal(id) {
  const p = list({}).find((x) => x.id === Number(id));
  if (!p) throw notFound('Không tìm thấy đề xuất');
  return p;
}

// YC16 – QĐ16: chỉ QA Lead (middleware). Từ chối bắt buộc ghi chú. Trước khi áp dụng kiểm tra phiên bản requirement
// và test; đã đổi so với lúc phân tích thì đề xuất chuyển Lỗi thời và không áp dụng được.
async function decide(id, { decision, note } = {}, userId) {
  const p = getProposal(id);
  if (p.status !== 'PENDING') throw conflict('Đề xuất đã được xử lý');
  const db = getDb();
  const done = (status, resultTc) =>
    db.prepare("UPDATE ai_proposals SET status = ?, decided_by = ?, decided_at = datetime('now','localtime'), note = ?, result_test_case_id = ? WHERE id = ?")
      .run(status, userId, note || null, resultTc ?? null, id);

  if (decision === 'REJECT') {
    if (!String(note || '').trim()) throw badRequest('Từ chối đề xuất bắt buộc có ghi chú (QĐ16)');
    done('REJECTED');
    return getProposal(id);
  }
  if (decision !== 'ACCEPT') throw badRequest('Quyết định phải là ACCEPT hoặc REJECT');

  const story = stories.get(p.story_id);
  const tc = p.test_case_id ? db.prepare('SELECT * FROM test_cases WHERE id = ?').get(p.test_case_id) : null;
  if (story.current_version !== p.req_version || (p.tc_version != null && (!tc || tc.version !== p.tc_version))) {
    done('OUTDATED');
    throw conflict('Yêu cầu hoặc ca kiểm thử đã đổi so với lúc phân tích; đề xuất chuyển sang Lỗi thời (QĐ16)');
  }

  let resultTc = null;
  if (p.type === 'UPDATE') {
    // Cần sửa: sửa test theo đề xuất, test quay về Nháp như khi sửa thủ công (QĐ3) [R4]
    // AC cũ của test đã bị sửa nội dung (hoặc AC nguồn ghi bản cũ) thì nối sang AC mới thay thế nó,
    // để test vẫn bám theo AC đó ở các lần requirement đổi sau (không mất cờ Cần xem lại)
    const fresh = story.acs.filter((a) => !testCases.get(tc.id).acs.includes(a));
    const current = (a) => (story.acs.includes(a) ? a : ac.closest(a, fresh));
    const acs = [...new Set([...testCases.get(tc.id).acs, ...(p.source_ac ? [p.source_ac] : [])].map(current).filter(Boolean))];
    resultTc = testCases.update(tc.id, { ...p.content, acs, change_note: `Sửa theo đề xuất AI #${p.id}` }, userId, { proposalId: p.id }).id;
  } else if (p.type === 'MISSING') {
    // Còn thiếu: tạo test nháp mới nguồn AI trong giới hạn QĐ2, liên kết AC nguồn
    const acs = p.source_ac && story.acs.includes(p.source_ac) ? [p.source_ac] : [];
    resultTc = testCases.create({ ...p.content, story_id: story.id, acs }, story, userId,
      { source: 'AI', proposalId: p.id, note: `Tạo từ đề xuất AI #${p.id}` }).id;
  } else if (p.type === 'RERUN') {
    await regression.addFromProposal(p, userId);
  }
  // CLARIFY: chỉ ghi nhận để trao đổi với PO/BA trên Jira
  done('ACCEPTED', resultTc);
  // Đã chọn một phương án trong nhóm đề xuất lại: các phương án khác còn chờ thành Lỗi thời
  outdate(groupPending(groupRoot(p)).filter((x) => x !== p.id), userId, `Đã chọn đề xuất #${p.id}`);
  return getProposal(id);
}

// Chấp nhận hoặc từ chối nhiều đề xuất một lần (VD cả nhóm Nên chạy lại). Từng đề xuất vẫn qua đúng kiểm tra của decide;
// đề xuất nào lỗi (đã xử lý, Lỗi thời...) thì báo riêng, không chặn các đề xuất khác
async function decideMany(ids, { decision, note } = {}, userId) {
  const list = [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter(Boolean))];
  if (!list.length) throw badRequest('Chưa chọn đề xuất nào');
  if (decision === 'REJECT' && !String(note || '').trim()) throw badRequest('Từ chối đề xuất bắt buộc có ghi chú (QĐ16)');
  const done = [];
  const failed = [];
  for (const id of list) {
    try {
      done.push(await decide(id, { decision, note }, userId));
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      failed.push({ id, error: e.message });
    }
  }
  return { done, failed };
}

module.exports = { analyze, analyzeTest, decideMany, redo, getAnalysis, list, getProposal, decide };
