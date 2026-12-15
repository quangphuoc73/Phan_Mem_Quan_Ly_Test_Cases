# Chương 6: Cài đặt và thử nghiệm

> Sản phẩm của giai đoạn: **phần mềm chạy được** theo đúng thiết kế ở Chương 3–5 và **bằng chứng kiểm thử**. Mã nguồn nằm ở thư mục `app/` (hệ thống chính) và `automation/` (trình chạy kịch bản Playwright).

### 6.1. Công nghệ sử dụng

| Thành phần | Công nghệ | Lý do chọn |
|---|---|---|
| Ngôn ngữ | JavaScript (Node.js ≥ 20) | Một ngôn ngữ cho cả frontend, backend và Playwright |
| Backend | Express 5 | Gọn nhẹ, phổ biến, tự bắt lỗi async |
| CSDL | SQLite (better-sqlite3) cho demo; thiết kế tương thích PostgreSQL | Không cần cài server CSDL khi demo; SQL chuẩn |
| Kiểm tra dữ liệu | Zod | Một schema dùng cho cả input API và output AI |
| Bảo mật | jsonwebtoken, bcryptjs, helmet, express-rate-limit | Thư viện chuẩn, được kiểm chứng |
| AI | Gemini / Claude / OpenAI qua REST API, MockProvider offline | Không phụ thuộc SDK; đổi model qua cấu hình |
| Frontend | HTML + CSS + JavaScript module (không framework), Chart.js | Không cần build; tuân thủ CSP chặt |
| Xuất Excel | ExcelJS | Tạo .xlsx có định dạng |
| Kiểm thử tự động | `node:test` + supertest (unit, API); **Playwright** (E2E; script do AI sinh ở phần mở rộng YC19) | Playwright: tự chờ phần tử, trace, ảnh chụp, chạy song song |
| Tài liệu, mô hình | draw.io (sơ đồ), DB Browser for SQLite (xem CSDL), OpenAPI 3.1 (API) | Công cụ chuyên dụng, file gốc mở và sửa được |
| Triển khai | Docker (image chính thức của Playwright), docker-compose | Môi trường đồng nhất, có sẵn trình duyệt |
| CI/CD | GitHub Actions | Tự động test và build mỗi lần push |

### 6.2. Cấu trúc thư mục

```text
NhapMonCongNghePhanMem/
├── app/                          # Hệ thống chính
│   ├── src/
│   │   ├── server.js             # Điểm khởi động
│   │   ├── app.js                # Khởi tạo Express, middleware, route
│   │   ├── config.js             # Đọc biến môi trường
│   │   ├── db/                   # schema.sql, kết nối, dữ liệu mẫu
│   │   ├── middleware/           # auth (JWT, RBAC), aiQuota, errorHandler
│   │   ├── routes/               # auth, admin, work (API REST)
│   │   ├── services/             # story, jira, testCase, suite, run, impact, regression, retest, report, parameter, audit
│   │   │                         # (sprint, script: phần mở rộng, bật bằng cờ)
│   │   │   └── ai/               # AI Service: piiMasker, injectionGuard, promptBuilder, schemas, aiService
│   │   │       └── providers/    # LLMProvider + Mock, Gemini, Claude, OpenAI
│   │   └── utils/                # ac.js (so sánh AC theo nội dung dòng), errors.js
│   ├── scripts/                  # demoSnapshot.js (lưu/khôi phục điểm demo), demoClean.js (dọn dữ liệu một requirement)
│   ├── public/                   # Giao diện web (index.html, css, js/core.js, main.js, js/pages/*)
│   ├── tests/                    # Unit test + API test (node:test + supertest)
│   ├── e2e/                      # E2E test bằng Playwright cho chính hệ thống
│   ├── samples/                  # Nội dung user story mẫu (chép sang Jira khi tạo story thử)
│   ├── .env.example
│   └── package.json
├── automation/                   # Playwright worker (YC19, phần mở rộng)
│   ├── playwright.config.js
│   ├── pages/                    # Page Object Model: LoginPage, InventoryPage
│   └── specs/
│       ├── samples/              # Bộ test viết tay mẫu cho Sauce Demo
│       └── generated/            # File tạm khi hệ thống chạy script do AI sinh
├── docs/                         # Tài liệu đồ án (chương 0–9), đặc tả bản chốt, thiết kế MVP,
│                                 # api/openapi.yaml, sơ đồ draw.io (usecase, dfd, erd, sodo), báo cáo, slide
├── .github/workflows/ci.yml      # CI/CD
├── Dockerfile, docker-compose.yml
└── README.md
```

### 6.3. Ánh xạ yêu cầu – mã nguồn

| Yêu cầu | Service / module | Route | Màn hình (`public/js/pages/`) |
|---|---|---|---|
| YC1 | `jiraService.syncProject/splitDescription/saveStories`, `storyService.list/get/versions` | `/api/stories`, `/api/stories/:id/versions` | `stories.js` |
| YC2 | `ai/aiService.generateTestCases`, `testCaseService.saveAiResult` | `/api/stories/:id/generate` | `stories.js` (chi tiết requirement) |
| YC3 | `testCaseService.create/update/remove/submit/recheck/reviewContent/history`, `utils/ac.js` | `/api/testcases`, `/api/testcases/submit`, `/api/testcases/recheck`, `/api/stories/:id/content-review` | `testcases.js` (hộp thoại ca kiểm thử), `stories.js` (cờ cấp requirement) |
| YC4 | `testCaseService.review` | `/api/testcases/:id/review` | `review.js` |
| YC5 | `runService.record` | `/api/runs/:id/items/:itemId/executions` | `runs.js` |
| YC6 | `reportService.summary` | `/api/reports/summary` | `dashboard.js` |
| YC7 | `testCaseService.list` | `/api/testcases?…` | `testcases.js` |
| YC8 | `jiraService.handleWebhook/syncProject`, `storyService.applyContentChange/checkDecision` | `/api/jira/webhook`, `/api/projects/:id/jira-sync`, `/api/stories/:id/check-decision` | `stories.js` (tab Cần kiểm tra, so sánh phiên bản) |
| YC9 | ExcelJS trong `routes/work.js` | `/api/export/testcases.xlsx` | `testcases.js` |
| YC10 | `parameterService.update` | `/api/parameters/:key` | `admin.js → renderParams` |
| YC11 | `routes/admin.js` | `/api/users` | `admin.js → renderUsers` |
| YC12 | `jiraService.testConnection/importProject/syncProject` (Jira REST API v3, giả lập khi chưa cấu hình) | `/api/jira/*`, `/api/projects` | `admin.js → renderProjects` |
| YC13 | `suiteService` | `/api/suites` | `suites.js` |
| YC14 | `runService.create/addTests/assign/update/close/eligibility` | `/api/runs` | `runs.js` |
| YC15 | `impactService.analyze/analyzeTest`, `ai/aiService.analyzeImpact` | `/api/stories/:id/analyze`, `/api/testcases/:id/analyze`, `/api/analyses/:id` | `stories.js`, `testcases.js`, `proposals.js` |
| YC16 | `impactService.decide/decideMany/redo` | `/api/proposals/:id/decision`, `/api/proposals/decisions`, `/api/proposals/:id/redo` | `proposals.js` |
| YC17 | `regressionService.create/updateItems/confirm`, `ai/aiService.rankRegression` | `/api/regressions` | `regression.js` |
| YC18 | `retestService.reportFix/overview/createRetestRun` | `/api/executions/:id/fix`, `/api/retests` | `retests.js` |
| YC19 (mở rộng) | `scriptService.generate/save/info/tryRun/run/staticCheck` | `/api/testcases/:id/script/*` | Tab Kịch bản trong hộp thoại ca kiểm thử; cột Kịch bản, nút Chạy kịch bản cả đợt trong `runs.js` |
| YC20 (mở rộng) | `jiraService.fetchSprints/saveSprints`, `sprintService` | `/api/projects/:id/sprints`, `/api/sprints/:id/burndown` | `sprints.js` (khi `SPRINT_ENABLED=true`) |

### 6.4. Một số điểm cài đặt đáng chú ý

**Strategy pattern cho LLM** – `src/services/ai/providers/`:

```js
class LLMProvider {
  async complete(req) { throw new Error('complete() chưa được hiện thực'); }
}
class GeminiProvider extends LLMProvider { /* gọi Gemini REST API */ }
// Đổi model: AI_PROVIDER=gemini | claude | openai | mock trong file .env
```

**Một quy trình AI dùng chung** – `aiService.run` che PII đệ quy (`maskDeep`), phát hiện injection, ghép prompt rồi gọi `callWithRetry`:

```js
while (attempts <= maxRetry) {
  attempts += 1;
  try {
    raw = await provider.complete({ ...prompt, timeoutMs });
    const parsed = zodSchema.parse(JSON.parse(raw));   // sai định dạng → ném lỗi → thử lại
    return { ok: true, data: refine ? refine(parsed) : parsed, attempts };
  } catch (err) { lastError = err.message; }           // thông báo kèm đường dẫn trường bị sai
}
```

**So sánh AC theo nội dung dòng** – `utils/ac.js`: `normalize` (bỏ dấu đầu dòng, số thứ tự, khoảng trắng), `parse`, `diff` trả `added`, `removed`, `same`. `storyService.applyContentChange` dùng kết quả để gắn cờ test trong **cùng transaction** với việc tạo phiên bản mới.

**Chỉ ghi bản Jira mới hơn** – `saveStories` so `fields.updated` với `jira_updated_at` đã lưu; bản cũ hơn hoặc bằng thì bỏ qua, nên hai lượt đồng bộ chồng nhau không ghi đè ngược.

**Cố định phiên bản trong Test Run** – `test_run_items.tc_version` lưu khi thêm test; `record` ghi `tc_version` của dòng đó vào `test_executions`, nên test sửa sau không làm đổi đợt; `get` so với phiên bản hiện tại để hiện cảnh báo.

**Lưu kết quả AI** – `saveAiResult` kiểm tra QĐ2 và thêm test mới trong **một transaction**, **không xóa bản nháp cũ**, trả về số test bị cắt khi vượt giới hạn.

**Sao lưu CSDL cũ** – `db/index.js` phát hiện lược đồ cũ, chạy `wal_checkpoint(TRUNCATE)` rồi đổi tên `app.db` (và `-wal`, `-shm`) thành `app.db.bak-<thời điểm>` trước khi tạo CSDL mới.

**MockProvider** – sinh test theo luật (mỗi AC một case Positive kèm `ac_refs`; AC có từ khóa "bắt buộc/tối đa/hết hạn…" thêm case Negative; AC có số + đơn vị thêm case biên); phân tích ảnh hưởng ghép AC cũ – mới theo vị trí để ra *Cần sửa*, AC mới chưa có test ra *Còn thiếu*; xếp ưu tiên regression theo AC đã đổi. Giúp demo chạy khi không có mạng hoặc API key và giúp test tự động ổn định.

**Chạy script do AI sinh an toàn (mở rộng)** – `scriptService.run`: kiểm tra tĩnh → ghi file tên ngẫu nhiên → `spawn('playwright test --reporter=json')` với `env` tối thiểu → `SIGKILL` khi quá `RUN_TIMEOUT_SEC` → xóa file tạm → ghi kết quả vào một test trong Test Run.

**Các điểm mới trong bản cài đặt tháng 12/2026:**

- **Nâng cấp CSDL tại chỗ** – `db/index.js → upgrade()` đọc `pragma_table_info` và `ALTER TABLE ADD COLUMN` cho cột thêm sau (`redo_of`, `content_review`, `content_from`, `impact_analyses.test_case_id`, `automation_scripts.tc_version`); test đang mang cờ kiểu cũ (tiêu đề/mô tả đổi gắn cờ từng test) được chuyển thành cờ cấp requirement để QA Lead xét một lần.
- **Cờ cấp requirement** – `storyService.applyContentChange` dùng `ac.sameText` để bỏ qua thay đổi nhỏ; `testCaseService.reviewContent` xử lý `NO_IMPACT` / `FLAG` trong một transaction, ghi `content_reviews` và `recheck_logs`.
- **Chống phân tích trùng** – `impactService.analyze` gọi `guard()` hai lần: trước khi gọi AI và trong transaction lúc lưu; lỗi `409` kèm mã `PENDING_PROPOSALS` để giao diện hỏi có *Phân tích lại* không.
- **Đề xuất lại theo nhóm** – `redo` lưu đề xuất mới với `redo_of` = đề xuất gốc; `decide` chuyển các bản còn chờ trong nhóm sang *Lỗi thời*; danh sách sắp theo `COALESCE(redo_of, id)` để các bản cùng nhóm đứng cạnh nhau.
- **Gemini structured output** – `GeminiProvider.complete` gửi `responseJsonSchema`; kết hợp Zod (`cleanStep`, `unaccentedVi`) để kết quả luôn đúng cấu trúc và có dấu.
- **Kịch bản chạy trong Test Run** – `runService.recordableItem` dùng chung cho ghi tay và chạy kịch bản; `scriptService.execute` tách phần chạy khỏi phần ghi để dùng cho cả *Chạy thử* và *Chạy trong đợt*.
- **Việt hóa giao diện** – `core.js` có bảng nhãn cho mã trạng thái, vai trò, loại, ưu tiên và tên hành động trong nhật ký; tiêu đề cột Excel và thông báo lỗi đều bằng tiếng Việt.
- **Script dữ liệu demo** – `npm run demo:luu`, `npm run demo:khoiphuc` lưu và khôi phục một điểm dữ liệu; `npm run demo:donsach -- SHOP-7 --xoa` dọn dữ liệu kiểm thử của một requirement để tập demo lại (bắt buộc tắt app, luôn sao lưu CSDL trước khi xóa).

### 6.5. Quy ước và quản lý mã nguồn

- Đặt tên: `camelCase` cho biến/hàm, `PascalCase` cho lớp, `snake_case` cho cột CSDL, `UPPER_CASE` cho tham số quy định.
- Comment tiếng Việt, ghi rõ YC/QĐ liên quan ngay tại chỗ hiện thực.
- Git flow: nhánh `main` luôn chạy được; mỗi mục của Product Backlog một nhánh `feature/pb-xx-...` (ví dụ `feature/pb-06-ai-sinh-test-case`); tạo Pull Request, CI phải xanh mới merge.
- Commit theo dạng: `feat(yc2): sinh test case bằng AI`, `fix(qd4): bắt buộc ghi chú khi trả lại`, `test(e2e): luồng duyệt`.
- Không commit `.env`, CSDL, báo cáo test (`.gitignore`).

### 6.6. Cài đặt và triển khai

**Yêu cầu môi trường:** Node.js ≥ 20 (cách 1) hoặc Docker Desktop (cách 2); trình duyệt Chrome, Edge, Firefox, Safari bản mới; Internet khi dùng AI thật hoặc Jira Cloud thật (chế độ `mock` và Jira giả lập chạy offline); Google Chrome và `cd automation && npm install` chỉ cần khi bật YC19.

**Cách 1 – chạy trực tiếp** (trên macOS có thể bấm đúp `ChayDemo.command`):

```bash
cd app
npm install
cp .env.example .env
npm run reset
npm start
```

Mở `http://localhost:3000`. Lần đầu chạy bản mới trên CSDL cũ, hệ thống tự nâng cấp lược đồ tại chỗ (hoặc sao lưu `app.db` nếu lược đồ quá cũ).

**Cách 2 – Docker:** `docker compose up --build`; dữ liệu lưu ở volume `app-data`; container chạy bằng user thường, giới hạn 2 CPU, 2 GB RAM, `no-new-privileges`. Khi đưa lên máy chủ thật: đặt `JWT_SECRET` ngẫu nhiên, reverse proxy có HTTPS, đổi mật khẩu tài khoản mẫu.

**Cấu hình chính trong `app/.env`:**

| Biến | Ý nghĩa |
|---|---|
| `AI_PROVIDER`, `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`, `GEMINI_MODEL` / `CLAUDE_MODEL` / `OPENAI_MODEL` | Chọn nhà cung cấp LLM (`mock` chạy offline) |
| `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, `JIRA_WEBHOOK_SECRET`, `JIRA_SYNC_MINUTES`, `JIRA_ISSUE_TYPES` | Kết nối Jira Cloud; để trống `JIRA_BASE_URL` thì dùng Jira giả lập |
| `SCRIPT_ENABLED`, `RUNNER_ENABLED`, `SPRINT_ENABLED` | Bật phần mở rộng YC19 (sinh kịch bản, trình chạy Playwright), YC20 |
| `JWT_SECRET`, `PORT`, `DB_FILE` | Bảo mật phiên, cổng, file CSDL |

**Tài khoản mẫu:**

| Vai trò | Tên đăng nhập | Mật khẩu |
|---|---|---|
| Quản trị viên | `admin` | `Admin@123` |
| Trưởng nhóm QA | `qalead` | `QaLead@123` |
| PO / BA | `poba` | `PoBa@1234` |
| Kiểm thử viên | `tester` | `Tester@123` |
| Lập trình viên | `dev` | `Dev@123456` |

Dữ liệu mẫu gồm dự án hư cấu **PETINS – App bảo hiểm thú cưng** và **SAUCE – Sauce Demo Shop** (web thật `https://www.saucedemo.com/`, dùng cho kịch bản Playwright). Để demo trọn vòng requirement đổi, thêm dự án `HRM` từ Jira giả lập ở MH16.

### 6.7. Thử nghiệm

**Chiến lược:** áp dụng **kim tự tháp kiểm thử** – nhiều test nhanh ở tầng dưới, ít test chậm ở tầng trên; kiểm thử là một phần *Definition of Done* của mỗi story (story chỉ xong khi có test tự động mới và CI xanh).

![Tháp kiểm thử](sodo/ThapKiemThu.svg)

| Loại | Công cụ | Phạm vi | Lệnh chạy |
|---|---|---|---|
| Unit test | `node:test` | Hàm thuần: che PII, chống injection, so sánh AC, tách Description, schema, prompt, MockProvider, kiểm tra tĩnh kịch bản | `cd app && npm run test:unit` |
| API / tích hợp | `node:test` + supertest, CSDL trong bộ nhớ, Jira và AI giả lập | Toàn bộ route + service + CSDL theo từng QĐ | `npm run test:api` |
| Phần mở rộng | `node:test` (bật `SCRIPT_ENABLED`, `SPRINT_ENABLED`) | YC19, YC20 | (nằm trong `npm test`) |
| E2E | **Playwright** trên Chrome, server riêng cổng 3100, CSDL riêng | Luồng người dùng chính từ thêm dự án tới hồi quy | `npm run test:e2e` |
| Thủ công | Bộ test case hệ thống | Giao diện, trải nghiệm, bảo mật | Trước buổi bảo vệ |

**Kết quả chạy ngày 15/12/2026 trên bản mã nguồn hiện tại:**

| Hạng mục | Số lượng | Đạt | Không đạt |
|---|---|---|---|
| Unit test (`tests/unit/`: ai, rules, security) | 41 | 41 | 0 |
| API / tích hợp MVP (`tests/api/`: auth_rbac, jira, workflow, run, impact, retest) | 98 | 98 | 0 |
| Phần mở rộng YC19, YC20 (`tests/api/extension.test.js`) | 14 | 14 | 0 |
| **Tổng `npm test`** | **153** | **153** | **0** |
| E2E Playwright (`e2e/specs/main-flow.spec.js`) | 11 | 11 | 0 |

**Các test mới cho phần code cập nhật** (mã ghi ngay trong tên test để truy vết quy định):

| Mã | Nội dung kiểm tra |
|---|---|
| IT-22, IT-93 | Đổi mô tả chỉ gắn **một cờ cấp requirement**; sửa chữ nhỏ không gắn cờ; *Không ảnh hưởng* / *Chọn ca bị ảnh hưởng* |
| IT-23b | Cùng bản Jira nhưng đọc ra tiêu chí khác (nhãn tiếng Việt) thì vẫn cập nhật |
| IT-40a, IT-40b, IT-40c | Đã xem lại ca có AC đã đổi phải gán lại AC; requirement đổi khi ca đang chờ duyệt thì duyệt không gỡ cờ; ca liên kết AC đã đổi không gửi duyệt được |
| IT-76 | Bộ hồi quy chỉ bắt buộc ca được chọn khi xét cờ cấp requirement; cờ chưa xét thì chưa xác nhận được |
| IT-86 | Danh sách người được giao theo thành viên dự án |
| IT-87, IT-88, IT-90, IT-94 | AC nguồn để trống được điền AC cũ; chặn phân tích trùng và *Phân tích lại*; phân tích riêng một ca; ca đã chấp nhận không bị phân tích lại |
| IT-89, IT-91, IT-92 | Đề xuất lại theo nhóm; chấp nhận *Cần sửa* nối sang AC mới; xử lý cả nhóm *Nên chạy lại* |
| UT-34 – UT-40 | Bước không bị đánh số hai lần; kết quả mất dấu bị coi là không hợp lệ; kết quả mong đợi theo AC trên Jira; nhận nhãn tiếng Việt; kịch bản chỉ `require` thư viện cho phép |
| EXT-12 – EXT-14 | Chạy kịch bản trong Test Run kiểm tra đợt, quyền trước khi chạy; *Chạy thử* không ghi kết quả; kịch bản lỗi thời khi ca đã sửa |

**Kiểm thử E2E (11/11 đạt):**

| Mã | Kịch bản |
|---|---|
| E2E-01 | Đăng nhập sai mật khẩu hiển thị lỗi |
| E2E-02 | Trưởng nhóm QA thêm dự án từ Jira, requirement được đồng bộ về (chỉ đọc) |
| E2E-03 | Kiểm thử viên sinh ca kiểm thử bằng AI (mỗi ca gắn tiêu chí) và gửi duyệt |
| E2E-04 | Trưởng nhóm QA trả lại 1 ca kèm ghi chú bắt buộc, duyệt phần còn lại |
| E2E-05 | Lập đợt kiểm thử: chọn ca đã duyệt, bản dựng, môi trường, giao cho Kiểm thử viên |
| E2E-06 | Ghi kết quả trong đợt – Không đạt bắt buộc ghi chú |
| E2E-07 | Lập trình viên báo đã sửa lỗi kèm bản dựng; ca chuyển Chờ kiểm thử lại |
| E2E-08 | Tiêu chí đổi trên Jira → ca bị gắn cờ → AI phân tích ảnh hưởng → chấp nhận đề xuất |
| E2E-09 | Tạo bộ hồi quy – ca chưa đủ điều kiện được liệt kê riêng, chưa xác nhận được |
| E2E-10 | Đổi quy định tối đa 2 ca và AI tuân thủ quy định mới |
| E2E-11 | PO/BA chỉ xem yêu cầu, báo cáo; không thấy duyệt, đề xuất AI, đồng bộ |

**Bộ test case hệ thống thủ công (trích, cập nhật theo bản mới):**

| Mã | Chức năng | Các bước | Kết quả mong đợi |
|---|---|---|---|
| ST-04 | YC1 | PO/BA tạo Story có mục *Tiêu chí chấp nhận* 3 dòng trên Jira; bấm Đồng bộ ngay | Yêu cầu hiện 3 tiêu chí, phiên bản 1, có liên kết mở Jira |
| ST-13 | YC8 | Sửa 1 tiêu chí trên Jira; Đồng bộ ngay | Phiên bản mới; so sánh tô màu; chỉ ca liên kết tiêu chí đó có cờ |
| ST-14 | YC8, QĐ3 | Sửa mô tả trên Jira; Đồng bộ ngay; bấm *Không ảnh hưởng ca kiểm thử*, nhập lý do | Chỉ hiện **một cờ cấp requirement** (không gắn cờ từng ca); xét xong cờ gỡ, các ca nâng mốc phiên bản |
| ST-32 | YC8 | Chỉ thêm dấu chấm, đổi hoa/thường ở mô tả trên Jira | Có phiên bản mới nhưng không có cờ |
| ST-33 | YC15 | Bấm Phân tích ảnh hưởng hai lần liên tiếp | Lần hai báo còn đề xuất chờ; chọn *Phân tích lại* thì đề xuất cũ thành Lỗi thời |
| ST-34 | YC16 | Bấm *Đề xuất lại* trên một thẻ Cần sửa, chấp nhận bản mới | Hai bản hiện cạnh nhau; chấp nhận bản mới thì bản cũ thành Lỗi thời |
| ST-35 | YC16 | Bỏ chọn 1 ca trong nhóm Nên chạy lại, *Chấp nhận mục đã chọn* | Chỉ các ca còn chọn được thêm vào bộ hồi quy |
| ST-36 | YC19 | Sinh kịch bản cho một ca đã duyệt của SAUCE-1, *Chạy thử*; sửa ca rồi xem lại tab Kịch bản | Chạy thử trả Đạt/Không đạt nhưng đợt không có kết quả mới; sau khi sửa ca, kịch bản báo lỗi thời |
| ST-23 | YC16 | Sửa yêu cầu trên Jira sau khi phân tích, rồi chấp nhận đề xuất | Đề xuất chuyển Lỗi thời, không áp dụng |
| ST-29 | Bảo mật XSS | Tiêu đề Jira là `<img src=x onerror=alert(1)>` rồi đồng bộ | Hiển thị nguyên văn, không chạy script |

**Tích hợp liên tục:** `.github/workflows/ci.yml` (Ubuntu 24.04) có 4 job chạy mỗi lần push lên `main` hoặc tạo Pull Request: *Unit & API test*, *E2E test (Playwright)*, *Playwright mẫu (Sauce Demo)* và *Build Docker image*; chỉ merge khi cả 4 job xanh.

![Quy trình CI trên GitHub Actions](sodo/CI_Pipeline.svg)

**Hạn chế đã biết của phần thử nghiệm:** MockProvider sinh câu chữ theo khuôn mẫu, chất lượng thấp hơn LLM thật; độ chính xác phân tích ảnh hưởng bằng LLM thật chưa được đo trên bộ dữ liệu lớn; chưa kiểm thử hiệu năng; webhook Jira mới được kiểm thử tự động bằng request giả lập.
