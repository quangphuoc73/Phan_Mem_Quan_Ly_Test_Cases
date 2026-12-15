// IT-65 → IT-77, IT-87 → IT-94: YC15 AI phân tích ảnh hưởng, YC16 rà soát và áp dụng đề xuất, YC17 AI đề xuất bộ regression (QĐ15, QĐ16, QĐ17)
const test = require('node:test');
const assert = require('node:assert/strict');
const { as, createStory, approvedTest, changeRequirement, getDb, UID } = require('../helpers');
const ai = require('../../src/services/ai/aiService');
const MockProvider = require('../../src/services/ai/providers/MockProvider');

const tcRow = (id) => getDb().prepare('SELECT * FROM test_cases WHERE id = ?').get(id);
const analyze = async (story) => (await as('qalead')).post(`/api/stories/${story.id}/analyze`);
const byTest = (proposals, id) => proposals.filter((p) => p.test_case_id === id);

// Kịch bản A: AC1 đổi 10 MB → 15 MB (có AC thay thế), thêm AC mới; test A2, A3 liên kết AC không đổi
const A = {};
test('IT-65 QĐ15: chỉ phân tích khi requirement có ít nhất 2 phiên bản; requirement đã lưu trữ thì không phân tích', async () => {
  A.story = createStory();
  const [ac1, ac2, ac3] = A.story.acs;
  A.t1 = approvedTest(A.story, { acs: [ac1], title: 'Tải hóa đơn 10 MB' });
  A.t2 = approvedTest(A.story, { acs: [ac2], title: 'Bắt buộc chọn thú cưng' });
  A.t3 = approvedTest(A.story, { acs: [ac3], title: 'Hiển thị mã yêu cầu' });
  const one = await analyze(A.story);
  assert.equal(one.status, 409);
  assert.match(one.body.error, /ít nhất 2 phiên bản/);
  const archived = createStory();
  changeRequirement(archived, { title: 'Đổi tiêu đề' });
  getDb().prepare('UPDATE user_stories SET archived = 1 WHERE id = ?').run(archived.id);
  assert.equal((await analyze(archived)).status, 409);
});

test('IT-66 YC15 – QĐ15: AI đề xuất Cần sửa cho test liên kết AC đã đổi và Còn thiếu cho AC mới; mỗi đề xuất có loại, lý do, phần thay đổi nguồn; không tự đổi test', async () => {
  A.ac1New = 'Tải lên hóa đơn tối đa 15 MB';
  A.ac4 = 'Hủy được yêu cầu khi chưa được duyệt';
  changeRequirement(A.story, {
    acceptance_criteria: `${A.story.acceptance_criteria.replace('Tải lên hóa đơn tối đa 10 MB', A.ac1New)}\n- ${A.ac4}`,
  });
  const res = await analyze(A.story);
  assert.equal(res.status, 200);
  const { analysis } = res.body;
  assert.equal(analysis.from_version, 1);
  assert.equal(analysis.to_version, 2);
  const ps = analysis.proposals;
  assert.ok(ps.every((p) => p.reason && p.source_part && p.status === 'PENDING'));
  const upd = byTest(ps, A.t1.id);
  assert.equal(upd.length, 1);
  assert.equal(upd[0].type, 'UPDATE');
  assert.equal(upd[0].source_ac, A.ac1New);
  assert.ok(upd[0].content.steps.length >= 1);
  const missing = ps.filter((p) => p.type === 'MISSING');
  assert.deepEqual(missing.map((p) => p.source_ac), [A.ac4]);
  assert.equal(byTest(ps, A.t2.id).length + byTest(ps, A.t3.id).length, 0, 'test không bị ảnh hưởng thì không có đề xuất');
  assert.equal(tcRow(A.t1.id).version, A.t1.version, 'phân tích không tự đổi test');
  assert.equal(tcRow(A.t1.id).status, 'APPROVED');
  assert.equal(getDb().prepare('SELECT task FROM ai_logs WHERE id = ?').get(analysis.ai_log_id).task, 'ANALYZE_IMPACT');
  A.update = upd[0];
  A.missing = missing[0];
});

test('IT-67 YC16 – QĐ16: Tester xem được đề xuất (trước/sau) nhưng không quyết định; từ chối bắt buộc ghi chú', async () => {
  const tester = await as('tester');
  const qa = await as('qalead');
  const list = (await tester.get(`/api/proposals?story_id=${A.story.id}`)).body;
  const upd = list.find((p) => p.id === A.update.id);
  assert.equal(upd.before.title, 'Tải hóa đơn 10 MB');
  assert.ok(upd.content.title);
  assert.equal((await tester.post(`/api/proposals/${A.missing.id}/decision`).send({ decision: 'REJECT', note: 'x' })).status, 403);
  assert.equal((await qa.post(`/api/proposals/${A.missing.id}/decision`).send({ decision: 'REJECT' })).status, 400);
  const rej = (await qa.post(`/api/proposals/${A.missing.id}/decision`).send({ decision: 'REJECT', note: 'Để sprint sau' })).body;
  assert.equal(rej.status, 'REJECTED');
  assert.equal(rej.decided_by, UID.qalead);
  assert.equal((await qa.post(`/api/proposals/${A.missing.id}/decision`).send({ decision: 'ACCEPT' })).status, 409);
});

test('IT-68 QĐ16 [R4] [R5]: chấp nhận Cần sửa → test về Nháp theo nội dung đề xuất, ghi mã đề xuất, phải duyệt lại (YC4) rồi mới gỡ cờ', async () => {
  const qa = await as('qalead');
  assert.equal(tcRow(A.t1.id).needs_review, 1);
  const acc = (await qa.post(`/api/proposals/${A.update.id}/decision`).send({ decision: 'ACCEPT' })).body;
  assert.equal(acc.status, 'ACCEPTED');
  assert.equal(acc.result_test_case_id, A.t1.id);
  const t = tcRow(A.t1.id);
  assert.equal(t.status, 'DRAFT');
  assert.equal(t.proposal_id, A.update.id);
  assert.equal(t.expected_result, A.update.content.expected_result);
  assert.equal(t.needs_review, 1);
  await (await as('tester')).post('/api/testcases/submit').send({ ids: [A.t1.id] });
  await qa.post(`/api/testcases/${A.t1.id}/review`).send({ decision: 'APPROVED' });
  assert.equal(tcRow(A.t1.id).needs_review, 0);
  assert.equal(tcRow(A.t1.id).req_version, 2);
  const linked = getDb().prepare('SELECT ac_text FROM test_case_acs WHERE test_case_id = ?').all(A.t1.id).map((r) => r.ac_text);
  assert.deepEqual(linked, [A.ac1New]);
});

test('IT-69 QĐ16 + QĐ2: chấp nhận Còn thiếu → test nháp mới nguồn AI liên kết AC nguồn, trong giới hạn số test tối đa', async () => {
  const qa = await as('qalead');
  const again = (await analyze(A.story)).body.analysis.proposals;
  const missing = again.find((p) => p.type === 'MISSING');
  assert.equal(missing.source_ac, A.ac4);
  assert.ok(!again.some((p) => p.type === 'MISSING' && p.source_ac === A.ac1New), 'AC đã có test liên kết thì không còn thiếu');
  const count = getDb().prepare('SELECT COUNT(*) n FROM test_cases WHERE story_id = ?').get(A.story.id).n;
  await qa.put('/api/parameters/MAX_TC_PER_STORY').send({ value: count });
  assert.equal((await qa.post(`/api/proposals/${missing.id}/decision`).send({ decision: 'ACCEPT' })).status, 409);
  await qa.put('/api/parameters/MAX_TC_PER_STORY').send({ value: 20 });
  const acc = (await qa.post(`/api/proposals/${missing.id}/decision`).send({ decision: 'ACCEPT' })).body;
  const created = tcRow(acc.result_test_case_id);
  assert.equal(created.status, 'DRAFT');
  assert.equal(created.source, 'AI');
  assert.equal(created.proposal_id, missing.id);
  assert.deepEqual(getDb().prepare('SELECT ac_text FROM test_case_acs WHERE test_case_id = ?').all(created.id).map((r) => r.ac_text), [A.ac4]);
});

// Kịch bản B: v1 → v2 (AC B1 sửa, AC B3 bị bỏ) → v3 (đổi tiêu đề); test B4 viết ở v2
const B = {};
test('IT-70 QĐ15 [A5]: mốc so là phiên bản cũ nhất mà các test đã liên kết; với từng test chỉ xét thay đổi sau phiên bản test đó liên kết', async () => {
  B.story = createStory({ acceptance_criteria: '- Hiển thị danh sách theo thời gian mới nhất\n- Mỗi yêu cầu có trạng thái rõ ràng\n- Bị từ chối thì hiển thị lý do' });
  const [b1, , b3] = B.story.acs;
  B.t1 = approvedTest(B.story, { acs: [b1], title: 'Danh sách mới nhất trước' });
  B.t3 = approvedTest(B.story, { acs: [b3], title: 'Hiển thị lý do từ chối' });
  B.b1New = 'Hiển thị danh sách theo thời gian mới nhất, mỗi trang 20 yêu cầu';
  changeRequirement(B.story, { acceptance_criteria: `- ${B.b1New}\n- Mỗi yêu cầu có trạng thái rõ ràng` });
  B.t4 = approvedTest(B.story, { acs: [B.b1New], title: 'Phân trang 20 yêu cầu' });
  assert.equal(B.t4.req_version, 2);
  changeRequirement(B.story, { title: 'Theo dõi trạng thái yêu cầu bồi thường' });
  const { analysis } = (await analyze(B.story)).body;
  assert.equal(analysis.from_version, 1);
  assert.equal(analysis.to_version, 3);
  const ps = analysis.proposals;
  assert.equal(byTest(ps, B.t1.id)[0].type, 'UPDATE'); // thay đổi v1 → v2 không bị bỏ sót
  assert.equal(byTest(ps, B.t3.id)[0].type, 'CLARIFY'); // AC bị bỏ, không có AC thay thế
  assert.equal(byTest(ps, B.t3.id)[0].source_ac, b3);
  const p4 = byTest(ps, B.t4.id);
  assert.deepEqual(p4.map((p) => [p.type, p.source_part]), [['RERUN', 'TITLE']]); // chỉ xét v2 → v3
  B.ps = ps;
});

test('IT-71 QĐ16: Cần làm rõ chỉ ghi nhận; Nên chạy lại thêm test vào bộ regression của cùng thay đổi (chưa có bộ thì tạo)', async () => {
  const qa = await as('qalead');
  const clarify = byTest(B.ps, B.t3.id)[0];
  const before = tcRow(B.t3.id);
  assert.equal((await qa.post(`/api/proposals/${clarify.id}/decision`).send({ decision: 'ACCEPT', note: 'Hỏi PO trên Jira' })).body.status, 'ACCEPTED');
  assert.deepEqual(tcRow(B.t3.id), before);
  const rerun = byTest(B.ps, B.t4.id)[0];
  assert.equal((await qa.post(`/api/proposals/${rerun.id}/decision`).send({ decision: 'ACCEPT' })).body.status, 'ACCEPTED');
  const set = getDb().prepare("SELECT * FROM regression_sets WHERE story_id = ? AND status = 'DRAFT'").get(B.story.id);
  assert.equal(set.to_version, 3);
  const items = getDb().prepare('SELECT * FROM regression_items WHERE set_id = ? AND test_case_id = ?').all(set.id, B.t4.id);
  assert.equal(items.length, 1, 'không thêm trùng test đã có trong bộ');
  assert.equal(items[0].removed, 0);
  // Tiêu đề đổi không còn kéo mọi test vào bộ (cờ cấp requirement): test được thêm từ đề xuất
  assert.equal(items[0].origin, 'PROPOSAL');
});

test('IT-72 QĐ16: requirement đổi sau khi phân tích thì đề xuất chuyển Lỗi thời và không áp dụng được', async () => {
  const qa = await as('qalead');
  changeRequirement(B.story, { description: 'Là chủ thú cưng, tôi muốn theo dõi yêu cầu bồi thường theo thời gian thực.' });
  const upd = byTest(B.ps, B.t1.id)[0];
  const res = await qa.post(`/api/proposals/${upd.id}/decision`).send({ decision: 'ACCEPT' });
  assert.equal(res.status, 409);
  assert.match(res.body.error, /Lỗi thời/);
  assert.equal(getDb().prepare('SELECT status FROM ai_proposals WHERE id = ?').get(upd.id).status, 'OUTDATED');
  assert.equal(tcRow(B.t1.id).version, B.t1.version);
});

test('IT-73 QĐ15 [R5]: mọi test đã được xem lại theo phiên bản hiện tại thì không còn thay đổi để phân tích', async () => {
  const tester = await as('tester');
  const c = createStory();
  const t = approvedTest(c);
  changeRequirement(c, { title: 'Gửi yêu cầu bồi thường có đính kèm' });
  assert.equal((await analyze(c)).status, 200);
  // Tiêu đề đổi chỉ gắn cờ cấp requirement; xét Không ảnh hưởng test thì test được nâng mốc lên phiên bản hiện tại
  assert.equal((await tester.post(`/api/stories/${c.id}/content-review`).send({ decision: 'NO_IMPACT', note: 'Đổi tiêu đề không ảnh hưởng' })).status, 200);
  assert.equal(getDb().prepare('SELECT req_version FROM test_cases WHERE id = ?').get(t.id).req_version, 2);
  const res = await analyze(c);
  assert.equal(res.status, 409);
  assert.match(res.body.error, /đã được xem lại/);
});

// Kịch bản R: AC R3 đổi (khóa sau 5 lần → 3 lần)
const R = {};
test('IT-74 YC17 – QĐ17: bộ regression luôn gồm test liên kết AC đã đổi; AI xếp ưu tiên kèm lý do, gợi ý thêm; test chưa đủ điều kiện liệt kê riêng và chặn xác nhận', async () => {
  const qa = await as('qalead');
  R.story = createStory({ acceptance_criteria: '- Đăng nhập đúng thì vào trang chủ\n- Sai mật khẩu thì báo lỗi\n- Khóa tài khoản sau 5 lần sai' });
  R.t1 = approvedTest(R.story, { acs: [R.story.acs[0]], title: 'Đăng nhập đúng' });
  R.t3 = approvedTest(R.story, { acs: [R.story.acs[2]], title: 'Khóa sau nhiều lần sai' });
  R.newAc = 'Khóa tài khoản sau 3 lần sai';
  changeRequirement(R.story, { acceptance_criteria: R.story.acceptance_criteria.replace('Khóa tài khoản sau 5 lần sai', R.newAc) });
  const res = await qa.post('/api/regressions').send({ story_id: R.story.id });
  assert.equal(res.status, 201);
  const set = res.body;
  R.set = set;
  assert.equal(set.aiAvailable, true);
  const linked = set.items.filter((i) => i.mandatory);
  assert.deepEqual(linked.map((i) => i.test_case_id), [R.t3.id]);
  assert.equal(linked[0].origin, 'LINKED');
  assert.equal(linked[0].priority, 'HIGH');
  assert.ok(linked[0].reason);
  assert.ok(!set.items.some((i) => i.test_case_id === R.t1.id), 'test liên kết AC không đổi không bắt buộc');
  assert.ok(set.items.some((i) => i.origin === 'AI' && i.reason), 'AI gợi ý thêm kèm lý do');
  assert.deepEqual(set.blocked.map((b) => b.test_case_id), [R.t3.id]);
  const c = await qa.post(`/api/regressions/${set.id}/confirm`).send({ build: '3.0.0', environment: 'Staging' });
  assert.equal(c.status, 409);
  assert.match(c.body.error, /chưa đủ điều kiện chạy/);
  assert.equal((await (await as('tester')).get(`/api/regressions/${set.id}`)).status, 200);
});

test('IT-75 QĐ17 [2.2]: bỏ test bắt buộc phải ghi lý do; QA Lead thêm, bớt; xác nhận xong tạo Test Run loại Regression', async () => {
  const qa = await as('qalead');
  await (await as('tester')).post('/api/testcases/recheck').send({ ids: [R.t3.id], reason: 'Test chỉ kiểm tra việc khóa, cập nhật AC mới', acs: [R.newAc] });
  const suggestion = R.set.items.find((i) => i.origin === 'AI');
  assert.equal((await qa.put(`/api/regressions/${R.set.id}/items`).send({ remove: [{ test_case_id: R.t3.id }] })).status, 400);
  const upd = (await qa.put(`/api/regressions/${R.set.id}/items`).send({ add: [R.t1.id], remove: [{ test_case_id: suggestion.test_case_id }] })).body;
  assert.ok(upd.items.some((i) => i.test_case_id === R.t1.id && i.origin === 'MANUAL'));
  assert.equal(upd.blocked.length, 0);
  const ok = await qa.post(`/api/regressions/${R.set.id}/confirm`).send({ build: '3.0.0', environment: 'Staging', assignee_id: UID.tester });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.set.status, 'CONFIRMED');
  assert.equal(ok.body.run.run_type, 'REGRESSION');
  assert.equal(ok.body.run.regression_set_id, R.set.id);
  const inRun = ok.body.run.items.map((i) => i.test_case_id);
  assert.ok(inRun.includes(R.t3.id) && inRun.includes(R.t1.id) && !inRun.includes(suggestion.test_case_id));
  assert.equal((await qa.post('/api/regressions').send({ story_id: R.story.id })).status, 409);
});

test('IT-76 QĐ17 [R3]: tiêu đề/mô tả đổi – chỉ test được gắn cờ khi xét cờ cấp requirement là bắt buộc; chưa xét thì chưa xác nhận được bộ', async () => {
  const qa = await as('qalead');
  const desc = 'Là chủ thú cưng, tôi muốn gửi yêu cầu bồi thường qua ứng dụng di động.';
  // Chưa xét cờ cấp requirement: bộ không có test bắt buộc nào và bị chặn xác nhận
  const p = createStory();
  approvedTest(p, { acs: [p.acs[0]] });
  changeRequirement(p, { description: desc });
  const pending = (await qa.post('/api/regressions').send({ story_id: p.id })).body;
  assert.match(pending.content_pending, /chưa được xét/);
  assert.equal(pending.items.filter((i) => i.mandatory).length, 0);
  const res = await qa.post(`/api/regressions/${pending.id}/confirm`).send({ build: '1.0', environment: 'Staging' });
  assert.equal(res.status, 409);

  // Xét xong: gắn cờ a → chỉ a bắt buộc
  const s = createStory();
  const a = approvedTest(s, { acs: [s.acs[0]] });
  approvedTest(s, { acs: [s.acs[1]], title: 'Bắt buộc chọn thú cưng' });
  changeRequirement(s, { description: desc });
  assert.equal((await qa.post(`/api/stories/${s.id}/content-review`).send({ decision: 'FLAG', test_ids: [a.id] })).status, 200);
  const set = (await qa.post('/api/regressions').send({ story_id: s.id })).body;
  assert.equal(set.content_pending, null);
  assert.deepEqual(set.items.filter((i) => i.mandatory).map((i) => i.test_case_id), [a.id]);
});

test('IT-77 QĐ17: không gọi được AI thì hệ thống vẫn đưa ra danh sách test liên kết', async () => {
  const qa = await as('qalead');
  const s = createStory();
  const a = approvedTest(s, { acs: [s.acs[1]] });
  changeRequirement(s, { acceptance_criteria: s.acceptance_criteria.replace('Bắt buộc chọn thú cưng', 'Bắt buộc chọn thú cưng và ngày khám') });
  ai.setProvider({ name: 'down', model: 'test', complete: async () => { throw new Error('Mất kết nối AI'); } });
  const res = await qa.post('/api/regressions').send({ story_id: s.id });
  ai.setProvider(new MockProvider());
  assert.equal(res.status, 201);
  assert.equal(res.body.aiAvailable, false);
  assert.deepEqual(res.body.items.map((i) => [i.test_case_id, i.origin]), [[a.id, 'LINKED']]);
  assert.match(res.body.items[0].reason, /tiêu chí đã đổi/);
});

test('IT-87 QĐ15: AI để trống AC nguồn khi AC của test đã bị bỏ thì hệ thống điền AC cũ của test đó, không báo lỗi định dạng', async () => {
  const s = createStory();
  const removed = s.acs[s.acs.length - 1];
  const t = approvedTest(s, { acs: [removed] });
  changeRequirement(s, { acceptance_criteria: s.acs.slice(0, -1).map((a) => `- ${a}`).join('\n') });
  let prompt;
  ai.setProvider({ name: 'fake', model: 'test', complete: async ({ user }) => {
    prompt = user;
    return JSON.stringify({ proposals: [{ type: 'CLARIFY', test_code: t.code, source_part: 'AC', source_ac: null, reason: 'AC này đã bị bỏ, hỏi PO có bỏ test không' }] });
  } });
  const res = await analyze(s);
  ai.setProvider(new MockProvider());
  assert.equal(res.status, 200);
  assert.ok(prompt.includes(`AC của test này đã bị bỏ/sửa: ${removed}`));
  const [p] = res.body.analysis.proposals;
  assert.deepEqual([p.type, p.test_case_id, p.source_ac], ['CLARIFY', t.id, removed]);
});

test('IT-88 QĐ15: bấm phân tích lần hai khi còn đề xuất chờ thì bị từ chối, không tạo đề xuất trùng; Phân tích lại thì đề xuất chờ cũ chuyển Lỗi thời', async () => {
  const qa = await as('qalead');
  const s = createStory();
  approvedTest(s, { acs: [s.acs[0]] });
  changeRequirement(s, { acceptance_criteria: s.acceptance_criteria.replace(s.acs[0], `${s.acs[0]} (sửa)`) });
  const first = (await analyze(s)).body.analysis;
  assert.ok(first.proposals.length > 0);
  const count = () => getDb().prepare("SELECT COUNT(*) n FROM ai_proposals WHERE story_id = ? AND status = 'PENDING'").get(s.id).n;
  const before = count();

  const again = await analyze(s);
  assert.equal(again.status, 409);
  assert.equal(again.body.details.code, 'PENDING_PROPOSALS');
  assert.deepEqual(again.body.details.analysis_ids, [first.id]);
  assert.equal(count(), before, 'không sinh thêm đề xuất trùng');

  const redo = await qa.post(`/api/stories/${s.id}/analyze`).send({ replace: true });
  assert.equal(redo.status, 200);
  const old = getDb().prepare('SELECT status, note FROM ai_proposals WHERE analysis_id = ?').all(first.id);
  assert.ok(old.every((p) => p.status === 'OUTDATED' && p.note === `Thay bằng lần phân tích lại #${redo.body.analysis.id}`));
  assert.equal(count(), redo.body.analysis.proposals.length, 'chỉ còn đề xuất của lần phân tích mới');
});

test('IT-89 QĐ16: Đề xuất lại một đề xuất – AI chỉ xem lại đúng test đó, biết đề xuất cũ; bản cũ giữ để so sánh; chọn một bản thì các bản còn lại thành Lỗi thời', async () => {
  const qa = await as('qalead');
  const s = createStory();
  const t1 = approvedTest(s, { acs: [s.acs[0]], title: 'Test AC1' });
  approvedTest(s, { acs: [s.acs[1]], title: 'Test AC2' });
  changeRequirement(s, { acceptance_criteria: s.acceptance_criteria.replace(s.acs[0], `${s.acs[0]} (sửa)`).replace(s.acs[1], `${s.acs[1]} (sửa)`) });
  const first = (await analyze(s)).body.analysis.proposals;
  const target = byTest(first, t1.id)[0];
  assert.ok(target, 'có đề xuất cho test AC1');

  let prompt;
  const real = new MockProvider();
  ai.setProvider({ name: 'spy', model: 'test', complete: async (req) => ((prompt = req), real.complete(req)) });
  const res = await qa.post(`/api/proposals/${target.id}/redo`);
  ai.setProvider(new MockProvider());
  assert.equal(res.status, 200);
  assert.match(prompt.system, new RegExp(`CHỈ đề xuất cho test ${t1.code}`));
  assert.match(prompt.user, /<previous>[\s\S]*Lý do:[\s\S]*<\/previous>/);
  assert.ok(res.body.proposals.length >= 1);
  assert.ok(res.body.proposals.every((p) => p.test_case_id === t1.id && p.redo_of === target.id), 'chỉ đề xuất cho đúng test, gắn nhóm');
  assert.equal(res.body.original.status, 'PENDING', 'bản cũ vẫn chờ để so sánh');
  assert.equal((await (await as('tester')).post(`/api/proposals/${target.id}/redo`)).status, 403); // chỉ QA Lead

  // Chọn bản mới → bản gốc (và bản khác cùng nhóm) thành Lỗi thời; đề xuất của test khác không bị ảnh hưởng
  const chosen = res.body.proposals[0];
  assert.equal((await qa.post(`/api/proposals/${chosen.id}/decision`).send({ decision: 'ACCEPT' })).body.status, 'ACCEPTED');
  const orig = getDb().prepare('SELECT status, note FROM ai_proposals WHERE id = ?').get(target.id);
  assert.deepEqual([orig.status, orig.note], ['OUTDATED', `Đã chọn đề xuất #${chosen.id}`]);
  const others = first.filter((p) => p.test_case_id !== t1.id).map((p) => getDb().prepare('SELECT status FROM ai_proposals WHERE id = ?').get(p.id).status);
  assert.ok(others.every((st) => st === 'PENDING'));
  assert.equal((await qa.post(`/api/proposals/${target.id}/redo`)).status, 409, 'đề xuất đã xử lý thì không đề xuất lại');
});

test('IT-90 QĐ15: AI phân tích riêng một test gắn cờ – chỉ đề xuất cho test đó; không phân tích trùng; phân tích cả requirement bỏ qua test đã phân tích riêng', async () => {
  const qa = await as('qalead');
  const s = createStory();
  const t1 = approvedTest(s, { acs: [s.acs[0]], title: 'Test AC1' });
  const t2 = approvedTest(s, { acs: [s.acs[1]], title: 'Test AC2' });
  changeRequirement(s, { acceptance_criteria: s.acceptance_criteria.replace(s.acs[0], `${s.acs[0]} (sửa)`).replace(s.acs[1], `${s.acs[1]} (sửa)`) });

  let prompt;
  const real = new MockProvider();
  ai.setProvider({ name: 'spy', model: 'test', complete: async (req) => ((prompt = req), real.complete(req)) });
  const one = await qa.post(`/api/testcases/${t1.id}/analyze`);
  assert.equal(one.status, 200);
  assert.match(prompt.system, new RegExp(`PHÂN TÍCH RIÊNG MỘT TEST: CHỈ đề xuất cho test ${t1.code}`));
  assert.doesNotMatch(prompt.system, /ĐỀ XUẤT LẠI/);
  const mine = one.body.analysis.proposals;
  assert.ok(mine.length >= 1 && mine.every((p) => p.test_case_id === t1.id && p.scope_test === t1.id), 'chỉ đề xuất cho đúng test');

  // Bấm lần hai: test đã có đề xuất chờ → từ chối, không gọi AI
  const again = await qa.post(`/api/testcases/${t1.id}/analyze`);
  assert.equal(again.status, 409);
  assert.equal(again.body.details.code, 'TEST_PENDING');

  // Phân tích cả requirement: không bị chặn bởi đề xuất phân tích riêng, bỏ qua t1, vẫn đề xuất cho t2
  const all = await qa.post(`/api/stories/${s.id}/analyze`);
  ai.setProvider(new MockProvider());
  assert.equal(all.status, 200);
  assert.match(prompt.system, new RegExp(`Các test ${t1.code} đã có đề xuất`));
  assert.ok(all.body.analysis.proposals.every((p) => p.test_case_id !== t1.id), 'không đề xuất trùng cho t1');
  assert.ok(all.body.analysis.proposals.some((p) => p.test_case_id === t2.id));
  assert.deepEqual(all.body.skipped, [t1.code], "AI vẫn trả đề xuất cho t1 thì app bỏ đi");
  const pendingT1 = getDb().prepare("SELECT COUNT(*) n FROM ai_proposals WHERE test_case_id = ? AND status = 'PENDING'").get(t1.id).n;
  assert.equal(pendingT1, mine.length);

  // Phân tích lại cả requirement: đề xuất phân tích riêng của t1 vẫn giữ
  assert.equal((await qa.post(`/api/stories/${s.id}/analyze`).send({ replace: true })).status, 200);
  assert.ok(mine.every((p) => getDb().prepare('SELECT status FROM ai_proposals WHERE id = ?').get(p.id).status === 'PENDING'));

  // t2 đã có đề xuất từ phân tích cả requirement → nút riêng bị chặn; lọc đề xuất theo test
  assert.equal((await qa.post(`/api/testcases/${t2.id}/analyze`)).status, 409);
  const list = (await qa.get(`/api/proposals?test_case_id=${t1.id}&status=PENDING`)).body;
  assert.deepEqual(list.map((p) => p.id).sort(), mine.map((p) => p.id).sort());

  // Test không gắn cờ thì không phân tích riêng
  const s2 = createStory();
  const t3 = approvedTest(s2, { acs: [s2.acs[0]] });
  changeRequirement(s2, { acceptance_criteria: s2.acceptance_criteria.replace(s2.acs[1], `${s2.acs[1]} (sửa)`) });
  assert.equal((await qa.post(`/api/testcases/${t3.id}/analyze`)).status, 409);
});

test('IT-91 QĐ3, QĐ16: chấp nhận Cần sửa khi AC bị sửa nội dung → test nối sang AC mới; lần đổi sau của AC đó vẫn gắn cờ test', async () => {
  const qa = await as('qalead');
  const tax = (p) => `Trang Overview hiển thị Item total, Tax (${p}% của Item total, làm tròn 2 chữ số) và Total`;
  const s = createStory({ acceptance_criteria: `Bắt buộc nhập First Name\n${tax(10)}\nBấm Finish thì hiển thị lời cảm ơn` });
  const t = approvedTest(s, { acs: [s.acs[0], tax(10), s.acs[2]], title: 'Thanh toán thành công' });
  changeRequirement(s, { acceptance_criteria: `Bắt buộc nhập First Name\n${tax(8)}\nBấm Finish thì hiển thị lời cảm ơn` });
  const p = byTest((await analyze(s)).body.analysis.proposals, t.id).find((x) => x.type === 'UPDATE');
  assert.ok(p, 'có đề xuất Cần sửa cho test');
  // AC nguồn AI ghi bản cũ (10%) – trường hợp đã gặp với Gemini
  getDb().prepare('UPDATE ai_proposals SET source_ac = ? WHERE id = ?').run(tax(10), p.id);
  assert.equal((await qa.post(`/api/proposals/${p.id}/decision`).send({ decision: 'ACCEPT' })).body.status, 'ACCEPTED');
  const linked = () => getDb().prepare('SELECT ac_text FROM test_case_acs WHERE test_case_id = ?').all(t.id).map((r) => r.ac_text);
  assert.ok(linked().includes(tax(8)), 'nối sang AC thuế mới');
  assert.ok(!linked().includes(tax(10)));
  // Duyệt bản sửa, rồi AC thuế đổi tiếp 8% → 10%: test phải bị gắn cờ
  await qa.post('/api/testcases/submit').send({ ids: [t.id] });
  await qa.post(`/api/testcases/${t.id}/review`).send({ decision: 'APPROVED' });
  changeRequirement(s, { acceptance_criteria: `Bắt buộc nhập First Name\n${tax(10)}\nBấm Finish thì hiển thị lời cảm ơn` });
  assert.equal(getDb().prepare('SELECT needs_review FROM test_cases WHERE id = ?').get(t.id).needs_review, 1);
});

test('IT-92 QĐ16: xử lý cả nhóm Nên chạy lại một lần – chấp nhận thêm vào bộ regression; từ chối bắt buộc ghi chú; đề xuất đã xử lý báo riêng', async () => {
  const qa = await as('qalead');
  const s = createStory({ title: 'Story để gom Nên chạy lại' });
  const tests = [0, 1, 2].map((i) => approvedTest(s, { acs: [s.acs[i % s.acs.length]], title: `Test ${i}` }));
  changeRequirement(s, { title: 'Story để gom Nên chạy lại (đổi tiêu đề)' });
  const reruns = (await analyze(s)).body.analysis.proposals.filter((p) => p.type === 'RERUN');
  assert.ok(reruns.length >= 2, 'mock đề xuất Nên chạy lại cho các test khi tiêu đề đổi');
  const [a, b, ...rest] = reruns.map((p) => p.id);

  assert.equal((await qa.post('/api/proposals/decisions').send({ ids: [a], decision: 'REJECT' })).status, 400, 'từ chối phải ghi chú');
  assert.equal((await (await as('tester')).post('/api/proposals/decisions').send({ ids: [a], decision: 'ACCEPT' })).status, 403);

  const ok = await qa.post('/api/proposals/decisions').send({ ids: [a, ...rest], decision: 'ACCEPT' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.done.length, 1 + rest.length);
  assert.ok(ok.body.done.every((p) => p.status === 'ACCEPTED'));
  const accepted = reruns.filter((p) => [a, ...rest].includes(p.id)).map((p) => p.test_case_id);
  const inSet = getDb().prepare('SELECT DISTINCT i.test_case_id FROM regression_items i JOIN regression_sets r ON r.id = i.set_id WHERE r.story_id = ? AND i.removed = 0').all(s.id).map((r) => r.test_case_id);
  assert.ok(accepted.every((t) => inSet.includes(t)), 'test được thêm vào bộ regression');

  // a đã chấp nhận: báo riêng trong failed, b vẫn được từ chối
  const rj = await qa.post('/api/proposals/decisions').send({ ids: [a, b], decision: 'REJECT', note: 'Không cần chạy lại' });
  assert.equal(rj.status, 200);
  assert.deepEqual(rj.body.done.map((p) => [p.id, p.status]), [[b, 'REJECTED']]);
  assert.deepEqual(rj.body.failed.map((f) => f.id), [a]);
  assert.ok(tests.length === 3);
});

test('IT-94 QĐ15–QĐ17: test đã chấp nhận đề xuất không bị phân tích lại (riêng hay cả requirement); chấp nhận Nên chạy lại khi chưa có bộ thì bộ mới có AI xếp ưu tiên', async () => {
  const qa = await as('qalead');
  const s = createStory();
  const t1 = approvedTest(s, { acs: [s.acs[0]], title: 'Test AC1' });
  const t2 = approvedTest(s, { acs: [s.acs[1]], title: 'Test AC2' });
  approvedTest(s, { acs: [s.acs[2]], title: 'Test AC3' });
  // Đổi cả tiêu đề để mock đề xuất Nên chạy lại cho test không gắn AC đổi
  changeRequirement(s, { title: `${s.title} – bản mới`, acceptance_criteria: s.acceptance_criteria.replace(s.acs[0], `${s.acs[0]} (sửa)`).replace(s.acs[1], `${s.acs[1]} (sửa)`) });

  const one = (await qa.post(`/api/testcases/${t1.id}/analyze`)).body.analysis.proposals[0];
  assert.equal((await qa.post(`/api/proposals/${one.id}/decision`).send({ decision: 'ACCEPT' })).body.status, 'ACCEPTED');
  const again = await qa.post(`/api/testcases/${t1.id}/analyze`);
  assert.deepEqual([again.status, again.body.details.code], [409, 'TEST_ACCEPTED']);

  const all = (await analyze(s)).body;
  assert.ok(all.skipped.every((c) => c === t1.code));
  assert.ok(all.analysis.proposals.every((p) => p.test_case_id !== t1.id));
  assert.ok(all.analysis.proposals.some((p) => p.test_case_id === t2.id));

  const rerun = all.analysis.proposals.find((p) => p.type === 'RERUN');
  assert.ok(rerun, 'mock đề xuất Nên chạy lại cho test AC3');
  assert.equal((await qa.post(`/api/proposals/${rerun.id}/decision`).send({ decision: 'ACCEPT' })).body.status, 'ACCEPTED');
  const set = getDb().prepare("SELECT * FROM regression_sets WHERE story_id = ? AND status = 'DRAFT'").get(s.id);
  assert.ok(set.ai_log_id, 'bộ tạo từ đề xuất cũng được AI xếp ưu tiên');
});
