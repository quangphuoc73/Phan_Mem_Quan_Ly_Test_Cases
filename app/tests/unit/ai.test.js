// UT-13 → UT-23: MockProvider sinh test và script, prompt, schema kết quả AI (QĐ2)
process.env.NODE_ENV = 'test';
const test = require('node:test');
const assert = require('node:assert/strict');
const MockProvider = require('../../src/services/ai/providers/MockProvider');
const { parseCriteria } = MockProvider;
const { generateResultSchema, testCaseSchema } = require('../../src/services/ai/schemas');
const { buildTestCasePrompt } = require('../../src/services/ai/promptBuilder');
const { stripFences } = require('../../src/services/ai/providers/LLMProvider');

const story = {
  code: 'PETINS-9',
  title: 'Gửi yêu cầu bồi thường',
  description: 'Là chủ thú cưng...',
  acceptance_criteria: '- Tải lên hóa đơn tối đa 10 MB\n- Bắt buộc chọn thú cưng\n- Gửi thành công thì hiển thị mã',
};
story.acs = parseCriteria(story.acceptance_criteria);

async function gen(maxTestCases) {
  const raw = await new MockProvider().complete({ task: 'GENERATE_TESTCASE', context: { story, maxTestCases } });
  return generateResultSchema.parse(JSON.parse(raw)).test_cases;
}

test('UT-13 tách acceptance criteria theo dòng, bỏ ký hiệu đầu dòng', () => {
  assert.deepEqual(parseCriteria('- a\n* b\n1. c\n\n  '), ['a', 'b', 'c']);
});

test('UT-14 MockProvider trả kết quả đúng schema; mỗi test chỉ rõ AC liên quan (ac_refs)', async () => {
  const tcs = await gen(20);
  assert.ok(tcs.length >= 3);
  assert.ok(tcs.every((t) => t.ac_refs.length >= 1 && t.ac_refs.every((n) => n >= 1 && n <= story.acs.length)));
});

test('UT-15 mỗi acceptance criterion có ít nhất 1 case Positive', async () => {
  const tcs = await gen(20);
  parseCriteria(story.acceptance_criteria).forEach((ac) =>
    assert.ok(tcs.some((t) => t.type === 'Positive' && t.title.toLowerCase().includes(ac.toLowerCase().slice(0, 15)))));
});

test('UT-16 có sinh case Negative và Edge (giá trị biên 10 MB)', async () => {
  const tcs = await gen(20);
  assert.ok(tcs.some((t) => t.type === 'Negative'));
  assert.ok(tcs.some((t) => t.type === 'Edge' && t.title.includes('10 MB')));
});

test('UT-17 tuân thủ QĐ2: không vượt số test case tối đa', async () => {
  assert.equal((await gen(2)).length, 2);
});

test('UT-18 prompt chứa quy định số lượng, yêu cầu ac_refs, đánh số AC và bọc dữ liệu trong <user_story>', () => {
  const p = buildTestCasePrompt({ story, maxTestCases: 5 });
  assert.match(p.system, /TỐI ĐA 5 test case/);
  assert.match(p.system, /ac_refs/);
  assert.match(p.user, /^<user_story>[\s\S]*<\/user_story>$/);
  assert.match(p.user, /\n2\. Bắt buộc chọn thú cưng\n/);
});

test('UT-19 schema từ chối priority không hợp lệ và steps rỗng', () => {
  const base = { title: 'Kiểm tra abc', steps: ['a'], expected_result: 'ok', priority: 'High', type: 'Positive' };
  assert.equal(testCaseSchema.safeParse(base).success, true);
  assert.equal(testCaseSchema.safeParse({ ...base, priority: 'Urgent' }).success, false);
  assert.equal(testCaseSchema.safeParse({ ...base, steps: [] }).success, false);
});

test('UT-20 bỏ code fence ```json khi model bọc kết quả', () => {
  assert.equal(stripFences('```json\n{"a":1}\n```'), '{"a":1}');
  assert.equal(stripFences('{"a":1}'), '{"a":1}');
});

test('UT-21 sinh script Playwright có locator data-test từ các bước', async () => {
  const testCase = {
    code: 'TC1',
    title: 'Đăng nhập',
    steps: ['Mở trang đăng nhập', 'Nhập tên đăng nhập "standard_user"', 'Nhập mật khẩu "secret_sauce"', 'Nhấn nút Login'],
    expected_result: 'Chuyển tới trang Products',
  };
  const raw = await new MockProvider().complete({ task: 'GENERATE_SCRIPT', context: { testCase, baseUrl: 'https://www.saucedemo.com/' } });
  const { code } = JSON.parse(raw);
  assert.match(code, /require\('@playwright\/test'\)/);
  assert.match(code, /page\.goto\("https:\/\/www\.saucedemo\.com\/"\)/);
  assert.match(code, /\[data-test="username"\]'\)\.fill\("standard_user"\)/);
  assert.match(code, /toHaveURL\(\/inventory\/\)/);
});

const genScript = async (testCase, baseUrl) =>
  JSON.parse(await new MockProvider().complete({ task: 'GENERATE_SCRIPT', context: { testCase, baseUrl } })).code;

test('UT-22 script luôn mở URL cần test trước tiên dù bước test case viết chung chung', async () => {
  const code = await genScript({
    code: 'TC2', title: 'Xem báo cáo',
    steps: ['Đăng nhập hệ thống bằng tài khoản hợp lệ', 'Mở chức năng "Báo cáo"', 'Xác nhận thao tác'],
    expected_result: 'Hiển thị báo cáo',
  }, 'https://app.example.test/');
  const first = code.split('\n').find((l) => l.trim().startsWith('await'));
  assert.equal(first.trim(), 'await page.goto("https://app.example.test/");');
  assert.doesNotMatch(code, /TODO: bổ sung thao tác/);
});

test('UT-23 Sauce Demo: tiêu chí đăng xuất sinh thao tác menu Logout và kiểm tra về trang đăng nhập', async () => {
  const code = await genScript({
    code: 'TC3', title: 'Đăng xuất',
    steps: ['Đăng nhập hệ thống bằng tài khoản hợp lệ', 'Mở chức năng "Đăng xuất"',
      'Nhập dữ liệu hợp lệ theo tiêu chí: Mở menu bên trái và chọn Logout thì quay về trang đăng nhập', 'Xác nhận thao tác'],
    expected_result: 'Hệ thống xử lý thành công, đáp ứng tiêu chí: Mở menu bên trái và chọn Logout thì quay về trang đăng nhập',
  }, 'https://www.saucedemo.com/');
  assert.match(code, /\[data-test="login-button"\]'\)\.click\(\)/);
  assert.match(code, /#react-burger-menu-btn/);
  assert.match(code, /logout-sidebar-link/);
  assert.match(code, /login-button"\]'\)\)\.toBeVisible\(\)/);
  assert.doesNotMatch(code, /TODO/);
});

test('UT-34 điều kiện tiên quyết "đã đăng nhập": script đăng nhập trước bước 1 bằng tài khoản test, không viết cứng mật khẩu; prompt yêu cầu điều này', async () => {
  const { staticCheck } = require('../../src/services/scriptService');
  const { buildScriptPrompt } = require('../../src/services/ai/promptBuilder');
  const tc = {
    code: 'SHOP-9-TC01', title: 'Đăng xuất từ menu bên trái',
    precondition: 'Người dùng đã đăng nhập vào hệ thống và đang ở trang sản phẩm',
    steps: ['Nhấn vào biểu tượng menu ở góc trên bên trái', "Nhấn vào tùy chọn 'Logout'"],
    expected_result: 'Quay về trang đăng nhập',
  };
  const code = await genScript(tc, 'https://www.saucedemo.com/');
  const lines = code.split('\n');
  const loginAt = lines.findIndex((l) => /login-button"\]'\)\.click\(\)/.test(l));
  const step1At = lines.findIndex((l) => /Bước 1/.test(l));
  assert.ok(loginAt > 0 && loginAt < step1At, 'đăng nhập phải nằm trước bước 1');
  assert.match(code, /require\('\.\.\/\.\.\/test-data\/accounts'\)/);
  assert.match(code, /fill\(accounts\.standard\.password\)/);
  assert.doesNotMatch(code, /secret_sauce/);
  assert.deepEqual(staticCheck(code), []);
  const { system } = buildScriptPrompt({ testCase: tc, baseUrl: 'https://www.saucedemo.com/' });
  assert.match(system, /Điều kiện tiên quyết chỉ viết thành code \(sau page\.goto, trước bước 1\) phần mà các bước CHƯA làm/);
  // Script bám đúng các bước của test case đã duyệt: không thêm, không bỏ, không đổi dữ liệu
  assert.match(system, /Script dựa trên test case ĐÃ ĐƯỢC DUYỆT: làm đúng các bước/);
  assert.match(system, /không thêm bước, không bỏ bước, không đổi dữ liệu nhập/);
});

test('UT-36 bước test không bị đánh số hai lần ("1. 1."); prompt yêu cầu bước cụ thể, làm lại được', () => {
  const { cleanStep } = require('../../src/services/ai/schemas');
  const parsed = testCaseSchema.parse({
    title: 'Thêm sản phẩm vào giỏ', steps: ["1. Bấm nút 'Add to cart'", '2) Quan sát giỏ hàng', 'Bước 3: Bấm Remove', 'Nhập giá 2.99 USD'],
    expected_result: 'Giỏ hàng hiện số 1', priority: 'High', type: 'Positive',
  });
  assert.deepEqual(parsed.steps, ["Bấm nút 'Add to cart'", 'Quan sát giỏ hàng', 'Bấm Remove', 'Nhập giá 2.99 USD']);
  assert.equal(cleanStep('10 sản phẩm đầu tiên hiện ra'), '10 sản phẩm đầu tiên hiện ra');
  assert.throws(() => testCaseSchema.parse({ title: 'Bước rỗng sau khi bỏ số', steps: ['1. '], expected_result: 'x', priority: 'High', type: 'Positive' }));
  const { system } = buildTestCasePrompt({ story, maxTestCases: 5 });
  assert.match(system, /mỗi bước đúng MỘT thao tác/);
  // Bước đi trọn luồng từ đăng nhập, không bỏ qua bằng "đang ở trang X"; không ghi mật khẩu
  assert.match(system, /steps đi trọn luồng từ đầu đến cuối: mở trang web, đăng nhập/);
  assert.match(system, /KHÔNG ghi kiểu "đang ở trang X"/);
  assert.match(system, /KHÔNG ghi mật khẩu/);
  assert.match(system, /không giả định dữ liệu đã có sẵn trên giao diện/);
  assert.match(buildTestCasePrompt({ story: { ...story, base_url: 'https://shop.example.test/' }, maxTestCases: 5 }).user, /Trang web cần test: https:\/\/shop\.example\.test\//);
  assert.doesNotMatch(buildTestCasePrompt({ story: { ...story, base_url: null }, maxTestCases: 5 }).user, /Trang web cần test/);
  assert.match(system, /không viết "bất kỳ"/);
  assert.match(system, /không tự đánh số thứ tự/);
});

test('UT-38 test gắn AC phải kiểm chứng đúng AC đó; AC có số liệu thì kết quả mong đợi ghi giá trị đã tính sẵn', () => {
  const { buildImpactPrompt } = require('../../src/services/ai/promptBuilder');
  const { system } = buildTestCasePrompt({ story, maxTestCases: 5 });
  assert.match(system, /Test gắn AC nào trong ac_refs thì steps và expected_result phải KIỂM CHỨNG được đúng nội dung AC đó/);
  assert.match(system, /tự tính sẵn kết quả theo AC và ghi giá trị cụ thể/);
  const v = { version: 1, title: 't', description: 'd', acs: ['a'] };
  assert.match(buildImpactPrompt({ before: v, after: { ...v, version: 2 }, tests: [] }).system, /test_case của UPDATE\/MISSING phải KIỂM CHỨNG đúng AC nguồn/);
  const ac = require('../../src/utils/ac');
  const tax = (p) => `Trang Overview hiển thị Item total, Tax (${p}% của Item total, làm tròn 2 chữ số) và Total`;
  assert.equal(ac.closest(tax(10), ['Bấm Finish thì hiển thị "Thank you for your order!"', tax(8)]), tax(8));
  assert.equal(ac.closest(tax(10), ['Bấm Cancel ở bước nhập thông tin thì quay lại giỏ hàng']), null, 'AC khác hẳn thì không nối');
});

test('UT-39 kết quả AI tiếng Việt mất dấu bị coi là không hợp lệ (để gọi lại AI); chữ tiếng Anh trên giao diện không bị bắt nhầm', () => {
  const { unaccentedVi, impactResultSchema } = require('../../src/services/ai/schemas');
  const { buildImpactPrompt } = require('../../src/services/ai/promptBuilder');
  assert.equal(unaccentedVi('Test SHOP-7-TC06 khong bi anh huong truc tiep boi su thay doi AC, nen duoc chay lai.'), true);
  assert.equal(unaccentedVi('Test không bị ảnh hưởng bởi thay đổi AC, nên chạy lại.'), false);
  assert.equal(unaccentedVi('Thank you for your order!', 'Error: First Name is required'), false);
  const rerun = (reason) => ({ proposals: [{ type: 'RERUN', test_code: 'X-TC01', source_part: 'TITLE', reason }] });
  assert.equal(impactResultSchema.safeParse(rerun('Test khong bi anh huong, nen chay lai')).success, false);
  assert.equal(impactResultSchema.safeParse(rerun('Test không bị ảnh hưởng, nên chạy lại')).success, true);
  const v = { version: 1, title: 't', description: 'd', acs: ['a'] };
  assert.match(buildImpactPrompt({ before: v, after: { ...v, version: 2 }, tests: [] }).system, /tiếng Việt CÓ DẤU/);
  assert.match(buildTestCasePrompt({ story, maxTestCases: 5 }).system, /tiếng Việt CÓ DẤU/);
});

test('UT-40 kết quả mong đợi lấy theo yêu cầu trên Jira, không theo trang web (web có thể đang sai)', () => {
  const { buildImpactPrompt } = require('../../src/services/ai/promptBuilder');
  const { system } = buildTestCasePrompt({ story, maxTestCases: 5 });
  assert.match(system, /NGUỒN CHUẨN của expected_result là acceptance criteria/);
  assert.match(system, /thay bằng đúng tên trường như AC ghi/);
  assert.match(system, /KHÔNG sửa kết quả theo những gì bạn biết hoặc đoán về trang web/);
  const v = { version: 1, title: 't', description: 'd', acs: ['a'] };
  assert.match(buildImpactPrompt({ before: v, after: { ...v, version: 2 }, tests: [] }).system, /expected_result trong test_case lấy theo AC trên Jira/);
});
