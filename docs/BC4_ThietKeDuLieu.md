# Chương 4: Thiết kế dữ liệu

> Thiết kế dữ liệu theo 3 bước của môn học (đúng đắn → tiến hóa → hiệu quả), kết quả là sơ đồ logic hoàn chỉnh, danh sách bảng và mô tả từng bảng. Toàn bộ mục 4.2, 4.3 và sơ đồ ERD được **sinh tự động từ lược đồ thật** `app/src/db/schema.sql`, nên luôn khớp với mã nguồn.

## 4.1. Sơ đồ logic hoàn chỉnh

Thiết kế theo 3 bước của môn học. Lược đồ được dựng lại theo đặc tả bản chốt và bổ sung theo bản cài đặt hiện tại (28 bảng, trong đó 2 bảng thuộc phần mở rộng). Các cột, bảng thêm sau (`content_reviews`, `user_stories.content_review/content_from`, `impact_analyses.test_case_id`, `ai_proposals.redo_of`, `automation_scripts.tc_version`) được **nâng cấp tại chỗ** khi khởi động (`db/index.js → upgrade`: `ALTER TABLE ADD COLUMN`), không mất dữ liệu cũ. Khi khởi động gặp CSDL theo lược đồ cũ, hệ thống tự **sao lưu** file cũ thành `app.db.bak-<thời điểm>` (gồm cả file `-wal`, `-shm`) rồi tạo CSDL mới, không xóa dữ liệu cũ.

### Bước 1 – Đúng đắn (đáp ứng yêu cầu)

Xét lần lượt từng yêu cầu, xác định thuộc tính cần lưu:

| Yêu cầu | Bảng phát sinh | Thuộc tính chính |
|---|---|---|
| YC1 | `user_stories`, `requirement_versions` | jira_issue_id (UNIQUE), code, issue_type, title, description, acceptance_criteria, priority, jira_status, jira_updated_at, current_version; mỗi phiên bản: version, nội dung, changes, source |
| YC2 | `test_cases`, `ai_logs` | title, precondition, steps, expected_result, priority, type, source; task, prompt_masked, raw_output, status, attempts |
| YC3 | `test_case_acs`, `test_case_versions`, `recheck_logs`, `content_reviews` | AC liên kết (theo nội dung dòng), req_version, needs_review, review_reason; snapshot mỗi phiên bản (kèm phiên bản requirement lúc viết); người, lý do, phiên bản khi Đã xem lại; lần xét cờ cấp requirement: from/to_version, decision (NO_IMPACT, FLAG), test_ids, note |
| YC4 | `reviews` | decision, note, reviewer |
| YC5 | `test_executions` | run_id, item_id, tc_version, result, note, defect_code, evidence_url, retest_of |
| YC6, YC7, YC9 | (tính từ bảng khác) | Không lưu dư thừa |
| YC8 | `user_stories`, `sync_logs` | archived, check_reason, check_kept_by/at, content_review, content_from; mỗi lần đồng bộ: source, status, attempts, summary, error |
| YC10 | `parameters` | key, value, data_type, updated_by |
| YC11 | `users` | username, password_hash, full_name, email, role, active |
| YC12 | `projects`, `modules`, `project_members` | code, name, jira_key, synced_at; module (component); thành viên (jira_account_id) |
| YC13 | `test_suites`, `test_suite_items` | name, description; quan hệ n–n suite – test |
| YC14 | `test_runs`, `test_run_items` | name, run_type (NORMAL, RETEST, REGRESSION), build, environment, due_date, status; mỗi dòng: tc_version, assignee |
| YC15 | `impact_analyses`, `ai_proposals` | from_version, to_version, test_case_id (phân tích riêng một test); type, source_part, source_ac, content, reason, req_version, tc_version, status |
| YC16 | `ai_proposals`, `test_cases.proposal_id` | decided_by, note, result_test_case_id, redo_of (nhóm đề xuất lại); mã đề xuất trên bản nháp |
| YC17 | `regression_sets`, `regression_items` | from/to_version, status, run_id; priority, reason, origin (LINKED, AI), mandatory, removed, remove_reason |
| YC18 | `fix_reports` | execution_id (UNIQUE), build, note, status (WAITING, CLOSED, REOPENED), last_execution_id |
| Mở rộng YC19, YC20 | `automation_scripts`, `sprints` | code, tc_version (phiên bản test đã duyệt dùng để sinh kịch bản); sprint – chỉ dùng khi bật cờ |
| Bảo mật | `audit_logs` | action, entity, detail, ip |

### Bước 2 – Tiến hóa

Các quy định có thể thay đổi (số test tối đa, số AC tối thiểu, tham số AI) **không viết cứng trong mã nguồn** mà lưu trong bảng `parameters` kèm miền giá trị. Nhà cung cấp LLM chọn bằng `AI_PROVIDER`; loại issue đồng bộ chọn bằng `JIRA_ISSUE_TYPES`; phần mở rộng bật bằng `SCRIPT_ENABLED`, `SPRINT_ENABLED`. Trạng thái, loại, vai trò dùng ràng buộc `CHECK`.

### Bước 3 – Hiệu quả

- Chỉ mục trên các khóa tra cứu nhiều: `user_stories(project_id)`, `requirement_versions(story_id)`, `test_cases(story_id)`, `test_cases(status)`, `test_runs(project_id)`, `test_run_items(run_id)`, `test_executions(run_id)`, `test_executions(test_case_id)`, `ai_proposals(story_id)`, `test_suite_items(test_case_id)`; các `UNIQUE` (`jira_issue_id`, `(story_id, version)`, `fix_reports.execution_id`) vừa ràng buộc vừa là chỉ mục.
- "Lần chạy gần nhất" tính bằng `MAX(id)` theo test (và theo đợt khi lọc Test Run), không lưu dư thừa.
- `steps`, `snapshot`, `changes`, `content` lưu JSON (TEXT; chuyển `JSONB` khi dùng PostgreSQL).
- Requirement không bao giờ bị xóa (chỉ lưu trữ); `ON DELETE CASCADE` chỉ dùng cho bảng con thuần túy (dòng của suite, của đợt, của bộ regression) và khi xóa test Nháp chưa có lần chạy.

### Sơ đồ ERD

Sơ đồ được vẽ bằng **draw.io** theo ký hiệu chân chim (crow's foot), sinh **tự động từ lược đồ thật** `app/src/db/schema.sql` bằng lệnh `python3 docs/erd/generate_erd.py` (xuất SVG bằng draw.io Desktop): khóa, NOT NULL và bản số đều đọc từ CSDL nên sơ đồ luôn khớp với code. Để in trên trang A4 dọc vẫn đọc rõ, mỗi bảng chỉ hiện **khóa (PK, FK, UK) và vài thuộc tính tiêu biểu**, chia 4 nhóm: dự án và người dùng; requirement và AI; test case; thực thi. Toàn bộ cột nằm ở *Lược đồ quan hệ* ngay sau và trong bản đầy đủ `docs/erd/ERD_CSDL_DayDu.drawio` (.svg). Có thể mở trực tiếp `app.db` bằng **DB Browser for SQLite** để xem dữ liệu thật.

![Sơ đồ ERD – CSDL AI TestCase Manager](erd/ERD_CSDL.svg)

**Đọc sơ đồ:**

| Ký hiệu | Ý nghĩa |
|---|---|
| PK / FK / UK | Khóa chính / khóa ngoại / duy nhất |
| `\|\|` (hai vạch) ở phía bảng cha | Mỗi dòng con **bắt buộc** thuộc đúng 1 dòng cha (FK `NOT NULL`) |
| `\|o` (vạch + vòng) ở phía bảng cha | Dòng con có thể không thuộc dòng cha nào (FK cho phép `NULL`) |
| `o{` (chân chim + vòng) ở phía bảng con | Một dòng cha có **0 hoặc nhiều** dòng con |
| `o\|` ở phía bảng con | Một dòng cha có **0 hoặc 1** dòng con (FK có `UNIQUE`) |
| Viền nét đứt | Bảng thuộc phần mở rộng ngoài MVP |

**Các quan hệ chính:**

| Bảng cha | Bảng con (khóa ngoại) | Bản số | Ghi chú |
|---|---|---|---|
| projects | modules, user_stories, test_suites, test_runs, sync_logs | 1 – 0..n | Dữ liệu theo dự án |
| user_stories | content_reviews (`story_id`) | 1 – 0..n | Mỗi lần xét cờ cấp requirement (tiêu đề/mô tả đổi) |
| user_stories | requirement_versions (`story_id`) | 1 – 1..n | Phiên bản 1 tạo khi đồng bộ lần đầu; `UNIQUE(story_id, version)` |
| user_stories | test_cases (`story_id`) | 1 – 0..n | Tối đa `MAX_TC_PER_STORY` (QĐ2, kiểm tra ở tầng xử lý) |
| test_cases | test_case_acs | 1 – 0..n | AC liên kết, xác định theo nội dung dòng (QĐ3) |
| test_cases | test_case_versions, reviews, recheck_logs | 1 – 0..n | Lịch sử phiên bản, phiếu duyệt, nhật ký Đã xem lại |
| test_suites ↔ test_cases | test_suite_items | n – n | Một test thuộc nhiều suite cùng dự án |
| test_runs | test_run_items (`run_id`) | 1 – 0..n | Mỗi dòng cố định `tc_version` và người được giao |
| test_run_items | test_executions (`item_id`) | 1 – 0..n | Kết quả chạy trong đợt |
| test_executions | test_executions (`retest_of`) | 0..1 – 0..n | Lần chạy lại trỏ về lần Fail gốc (QĐ18) |
| test_executions | fix_reports (`execution_id`, `UNIQUE`) | 1 – 0..1 | Mỗi lần Fail báo sửa một lần |
| user_stories | impact_analyses → ai_proposals | 1 – 0..n – 0..n | Mỗi lần phân tích sinh nhiều đề xuất |
| user_stories | regression_sets → regression_items | 1 – 0..n – 0..n | Bộ regression; xác nhận xong liên kết `test_runs.regression_set_id` |
| ai_logs | test_cases, impact_analyses, regression_sets (`ai_log_id`) | 0..1 – 0..n | Truy vết lần gọi AI |

Để sơ đồ dễ đọc, các khóa ngoại chỉ ghi nhận **người thao tác** (người tạo, sửa, duyệt, chạy, quyết định…, đều tham chiếu `users`) không vẽ đường nối; danh sách nằm ở chú thích dưới sơ đồ. Cột `ai_logs.test_case_id`, `test_cases.proposal_id`, `regression_sets.run_id` là tham chiếu logic, không khai báo khóa ngoại để tránh vòng tham chiếu và để nhật ký được giữ lại khi test bị xóa.

### Lược đồ quan hệ (28 bảng, 66 khóa ngoại)

Sinh tự động từ `app/src/db/schema.sql`. Khóa chính in đậm, khóa ngoại in nghiêng; cột vừa là khóa chính vừa là khóa ngoại in đậm nghiêng. Bảng đánh dấu (mở rộng) thuộc phần ngoài MVP.

- `projects` (**id**, code, name, description, base_url, jira_key, synced_at, *created_by*, created_at)
- `modules` (**id**, *project_id*, name, description)
- `project_members` (***project_id***, ***user_id***, jira_account_id)
- `users` (**id**, username, password_hash, full_name, email, role, active, created_at)
- `sync_logs` (**id**, *project_id*, source, status, attempts, summary, error, *user_id*, started_at, finished_at)
- `parameters` (**key**, value, data_type, description, *updated_by*, updated_at)
- `audit_logs` (**id**, *user_id*, action, entity, entity_id, detail, ip, created_at)
- `sprints` (mở rộng) (**id**, *project_id*, name, goal, start_date, end_date, jira_id, state, created_at)
- `user_stories` (**id**, jira_issue_id, code, *project_id*, *module_id*, *sprint_id*, issue_type, title, description, acceptance_criteria, priority, story_points, jira_status, jira_updated_at, current_version, archived, check_reason, *check_kept_by*, check_kept_at, content_review, content_from, synced_at, *created_by*, created_at, updated_at)
- `requirement_versions` (**id**, *story_id*, version, title, description, acceptance_criteria, jira_updated_at, changes, source, created_at)
- `content_reviews` (**id**, *story_id*, from_version, to_version, decision, test_ids, note, *user_id*, created_at)
- `impact_analyses` (**id**, *story_id*, from_version, to_version, *user_id*, *ai_log_id*, *test_case_id*, created_at)
- `ai_proposals` (**id**, *analysis_id*, *story_id*, type, *test_case_id*, source_part, source_ac, content, reason, req_version, tc_version, status, *decided_by*, decided_at, note, *result_test_case_id*, redo_of, created_at)
- `ai_logs` (**id**, *story_id*, test_case_id, *user_id*, task, provider, model, prompt_masked, pii_found, injection_flag, raw_output, status, attempts, duration_ms, error, created_at)
- `test_cases` (**id**, code, *story_id*, title, precondition, steps, expected_result, priority, type, status, source, *ai_log_id*, proposal_id, version, req_version, needs_review, review_reason, *created_by*, created_at, updated_at)
- `test_case_acs` (***test_case_id***, **ac_text**)
- `test_case_versions` (**id**, *test_case_id*, version, snapshot, change_note, *changed_by*, created_at)
- `recheck_logs` (**id**, *test_case_id*, *user_id*, req_version, reason, batch_id, created_at)
- `reviews` (**id**, *test_case_id*, *reviewer_id*, decision, note, created_at)
- `test_suites` (**id**, *project_id*, name, description, *created_by*, created_at)
- `test_suite_items` (***suite_id***, ***test_case_id***)
- `automation_scripts` (mở rộng) (**id**, *test_case_id*, framework, code, tc_version, *ai_log_id*, *created_by*, created_at, updated_at)
- `test_runs` (**id**, *project_id*, name, run_type, build, environment, due_date, status, *regression_set_id*, *created_by*, created_at, *closed_by*, closed_at)
- `test_run_items` (**id**, *run_id*, *test_case_id*, tc_version, *assignee_id*)
- `test_executions` (**id**, *run_id*, *item_id*, *test_case_id*, tc_version, result, note, defect_code, evidence_url, *retest_of*, run_type, log, screenshot, duration_ms, *executed_by*, executed_at)
- `fix_reports` (**id**, *execution_id*, build, note, *reported_by*, reported_at, status, *last_execution_id*)
- `regression_sets` (**id**, *story_id*, from_version, to_version, status, *ai_log_id*, *created_by*, created_at, *confirmed_by*, confirmed_at, run_id)
- `regression_items` (***set_id***, ***test_case_id***, priority, reason, origin, mandatory, removed, remove_reason)


<!-- BANG:BEGIN (sinh tự động bởi docs/erd/generate_erd.py, đừng sửa tay) -->
## 4.2. Danh sách các bảng dữ liệu

Cơ sở dữ liệu gồm **28 bảng**, chia 4 nhóm như sơ đồ logic. Danh sách sinh tự động từ `app/src/db/schema.sql` bằng lệnh `python3 docs/erd/generate_erd.py`. Bảng đánh dấu (mở rộng) thuộc phần ngoài MVP.

| STT | Tên bảng | Nhóm | Ý nghĩa | Số thuộc tính |
|---|---|---|---|---|
| 1 | `projects` | Requirement, dự án, người dùng | BM11: dự án đồng bộ từ Jira (QĐ12) | 9 |
| 2 | `modules` | Requirement, dự án, người dùng | BM11: module = component của Jira | 4 |
| 3 | `project_members` | Requirement, dự án, người dùng | BM11: thành viên dự án lấy từ Jira, chỉ để hiển thị và phân công (QĐ12) | 3 |
| 4 | `users` | Requirement, dự án, người dùng | BM10: người dùng, 5 vai trò toàn cục (QĐ11) | 8 |
| 5 | `sync_logs` | Requirement, dự án, người dùng | BM7 [1.3]: kết quả từng lần đồng bộ | 10 |
| 6 | `parameters` | Requirement, dự án, người dùng | BM9: bảng THAM SỐ (YC10, QĐ10) | 6 |
| 7 | `audit_logs` | Requirement, dự án, người dùng | Nhật ký hoạt động | 8 |
| 8 | `sprints` (mở rộng) | Requirement, dự án, người dùng | YC20 (ngoài MVP, bật bằng SPRINT_ENABLED): sprint đồng bộ từ Jira | 9 |
| 9 | `user_stories` | Requirement và AI | BM1: requirement hiện tại (QĐ1, QĐ8). Nội dung từng phiên bản ở requirement_versions | 25 |
| 10 | `requirement_versions` | Requirement và AI | QĐ1, QĐ8: mỗi lần tiêu đề, mô tả hoặc AC đổi tạo một phiên bản, không xóa phiên bản cũ | 10 |
| 11 | `content_reviews` | Requirement và AI | Cờ cấp requirement: QA Lead xét lần đổi tiêu đề/mô tả – không ảnh hưởng test, hoặc gắn cờ một số test | 9 |
| 12 | `impact_analyses` | Requirement và AI | BM14: một lần chạy phân tích ảnh hưởng (QĐ15) | 8 |
| 13 | `ai_proposals` | Requirement và AI | BM14, BM15: đề xuất AI và quyết định của QA Lead (QĐ15, QĐ16) | 18 |
| 14 | `ai_logs` | Requirement và AI | Nhật ký gọi AI (QĐ2, QĐ15, QĐ17) | 16 |
| 15 | `test_cases` | Test case | BM2: test case (QĐ2, QĐ3) | 20 |
| 16 | `test_case_acs` | Test case | QĐ3: liên kết test ↔ AC, AC nhận diện theo nội dung dòng đã chuẩn hóa | 2 |
| 17 | `test_case_versions` | Test case | Lịch sử nội dung test case (mỗi lần sửa một phiên bản) | 7 |
| 18 | `recheck_logs` | Test case | QĐ3 [2.2]: nhật ký Đã xem lại; batch_id gom các test xác nhận hàng loạt [D1] | 7 |
| 19 | `reviews` | Test case | BM3: phiếu duyệt test case (QĐ4) | 6 |
| 20 | `test_suites` | Test case | BM12: Test Suite phẳng (QĐ13) | 6 |
| 21 | `test_suite_items` | Test case |  | 2 |
| 22 | `automation_scripts` (mở rộng) | Test case | YC19 (ngoài MVP, bật bằng SCRIPT_ENABLED): script Playwright do AI sinh | 9 |
| 23 | `test_runs` | Test Run, regression, kiểm thử lại | BM13: Test Run = đợt kiểm thử (QĐ14) | 13 |
| 24 | `test_run_items` | Test Run, regression, kiểm thử lại | BM13: test trong đợt, phiên bản cố định khi đưa vào đợt (QĐ14) | 5 |
| 25 | `test_executions` | Test Run, regression, kiểm thử lại | BM4: từng lần ghi kết quả (QĐ5) | 16 |
| 26 | `fix_reports` | Test Run, regression, kiểm thử lại | BM17: phiếu báo đã sửa lỗi và trạng thái kiểm thử lại (QĐ18, [3.3]) | 8 |
| 27 | `regression_sets` | Test Run, regression, kiểm thử lại | BM16: bộ regression đề xuất cho một thay đổi requirement (QĐ17) | 11 |
| 28 | `regression_items` | Test Run, regression, kiểm thử lại |  | 8 |

## 4.3. Mô tả từng bảng dữ liệu

Kiểu dữ liệu: INTEGER, TEXT (ngày giờ lưu dạng TEXT ISO, danh sách lưu JSON). PK: khóa chính; FK: khóa ngoại; CASCADE / SET NULL: hành vi khi xóa dòng cha; ∈ {…}: miền giá trị ràng buộc bằng CHECK.

### 4.3.1. Bảng projects

*Ý nghĩa:* BM11: dự án đồng bộ từ Jira (QĐ12)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | code | TEXT | UNIQUE; NOT NULL |  |
| 3 | name | TEXT | NOT NULL |  |
| 4 | description | TEXT |  |  |
| 5 | base_url | TEXT |  | URL ứng dụng cần test (YC19, ngoài MVP) |
| 6 | jira_key | TEXT |  | mã dự án trên Jira (NULL với dữ liệu mẫu) |
| 7 | synced_at | TEXT |  | lần đồng bộ thành công gần nhất |
| 8 | created_by | INTEGER | FK → users |  |
| 9 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.2. Bảng modules

*Ý nghĩa:* BM11: module = component của Jira

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | project_id | INTEGER | FK → projects (CASCADE); NOT NULL |  |
| 3 | name | TEXT | NOT NULL |  |
| 4 | description | TEXT |  |  |

### 4.3.3. Bảng project_members

*Ý nghĩa:* BM11: thành viên dự án lấy từ Jira, chỉ để hiển thị và phân công (QĐ12)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | project_id | INTEGER | PK; FK → projects (CASCADE) |  |
| 2 | user_id | INTEGER | PK; FK → users (CASCADE) |  |
| 3 | jira_account_id | TEXT |  |  |

### 4.3.4. Bảng users

*Ý nghĩa:* BM10: người dùng, 5 vai trò toàn cục (QĐ11)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | username | TEXT | UNIQUE; NOT NULL |  |
| 3 | password_hash | TEXT | NOT NULL |  |
| 4 | full_name | TEXT | NOT NULL |  |
| 5 | email | TEXT |  |  |
| 6 | role | TEXT | NOT NULL; ∈ {ADMIN,QA_LEAD,PO_BA,TESTER,DEVELOPER} |  |
| 7 | active | INTEGER | NOT NULL; mặc định 1 |  |
| 8 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.5. Bảng sync_logs

*Ý nghĩa:* BM7 [1.3]: kết quả từng lần đồng bộ

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | project_id | INTEGER | FK → projects (CASCADE); NOT NULL |  |
| 3 | source | TEXT | NOT NULL; ∈ {IMPORT,WEBHOOK,SCHEDULE,MANUAL} |  |
| 4 | status | TEXT | NOT NULL; ∈ {SUCCESS,FAILED} |  |
| 5 | attempts | INTEGER | NOT NULL; mặc định 1 |  |
| 6 | summary | TEXT |  | JSON số requirement thêm, đổi, cần kiểm tra |
| 7 | error | TEXT |  |  |
| 8 | user_id | INTEGER | FK → users |  |
| 9 | started_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |
| 10 | finished_at | TEXT |  |  |

### 4.3.6. Bảng parameters

*Ý nghĩa:* BM9: bảng THAM SỐ (YC10, QĐ10)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | key | TEXT | PK |  |
| 2 | value | TEXT | NOT NULL |  |
| 3 | data_type | TEXT | NOT NULL; mặc định 'int' |  |
| 4 | description | TEXT | NOT NULL |  |
| 5 | updated_by | INTEGER | FK → users |  |
| 6 | updated_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.7. Bảng audit_logs

*Ý nghĩa:* Nhật ký hoạt động

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | user_id | INTEGER | FK → users |  |
| 3 | action | TEXT | NOT NULL |  |
| 4 | entity | TEXT |  |  |
| 5 | entity_id | INTEGER |  |  |
| 6 | detail | TEXT |  |  |
| 7 | ip | TEXT |  |  |
| 8 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.8. Bảng sprints (mở rộng)

*Ý nghĩa:* YC20 (ngoài MVP, bật bằng SPRINT_ENABLED): sprint đồng bộ từ Jira

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | project_id | INTEGER | FK → projects (CASCADE); NOT NULL |  |
| 3 | name | TEXT | NOT NULL |  |
| 4 | goal | TEXT |  |  |
| 5 | start_date | TEXT | NOT NULL |  |
| 6 | end_date | TEXT | NOT NULL |  |
| 7 | jira_id | INTEGER |  |  |
| 8 | state | TEXT |  |  |
| 9 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.9. Bảng user_stories

*Ý nghĩa:* BM1: requirement hiện tại (QĐ1, QĐ8). Nội dung từng phiên bản ở requirement_versions

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | jira_issue_id | TEXT | UNIQUE | [1.1] định danh không đổi; NULL với dữ liệu mẫu |
| 3 | code | TEXT | UNIQUE; NOT NULL | mã hiển thị (VD SHOP-5), cập nhật khi Jira đổi mã |
| 4 | project_id | INTEGER | FK → projects (CASCADE); NOT NULL |  |
| 5 | module_id | INTEGER | FK → modules (SET NULL) |  |
| 6 | sprint_id | INTEGER | FK → sprints (SET NULL) |  |
| 7 | issue_type | TEXT | NOT NULL; mặc định 'Story' | [B2] |
| 8 | title | TEXT | NOT NULL |  |
| 9 | description | TEXT | NOT NULL |  |
| 10 | acceptance_criteria | TEXT | NOT NULL | mỗi dòng 1 AC; có thể rỗng (Thiếu AC) |
| 11 | priority | TEXT | NOT NULL; mặc định 'Medium'; ∈ {High,Medium,Low} |  |
| 12 | story_points | INTEGER |  | YC20, ngoài MVP |
| 13 | jira_status | TEXT |  |  |
| 14 | jira_updated_at | TEXT |  | [1.2] chỉ ghi khi Jira có bản mới hơn |
| 15 | current_version | INTEGER | NOT NULL; mặc định 1 |  |
| 16 | archived | INTEGER | NOT NULL; mặc định 0 | [1.4] chỉ lưu trữ khi QA Lead/Admin chọn |
| 17 | check_reason | TEXT | ∈ {NOT_FOUND,TYPE_EXCLUDED} | khác NULL = Cần kiểm tra |
| 18 | check_kept_by | INTEGER | FK → users | [D2] đã chọn Giữ lại, cờ vẫn còn |
| 19 | check_kept_at | TEXT |  |  |
| 20 | content_review | INTEGER | NOT NULL; mặc định 0 | cờ cấp requirement: tiêu đề/mô tả đổi, chưa xét ảnh hưởng tới test |
| 21 | content_from | INTEGER |  | phiên bản trước lần đổi tiêu đề/mô tả đầu tiên chưa xét |
| 22 | synced_at | TEXT |  |  |
| 23 | created_by | INTEGER | FK → users |  |
| 24 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |
| 25 | updated_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.10. Bảng requirement_versions

*Ý nghĩa:* QĐ1, QĐ8: mỗi lần tiêu đề, mô tả hoặc AC đổi tạo một phiên bản, không xóa phiên bản cũ

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | story_id | INTEGER | FK → user_stories (CASCADE); NOT NULL |  |
| 3 | version | INTEGER | NOT NULL |  |
| 4 | title | TEXT | NOT NULL |  |
| 5 | description | TEXT | NOT NULL |  |
| 6 | acceptance_criteria | TEXT | NOT NULL |  |
| 7 | jira_updated_at | TEXT |  |  |
| 8 | changes | TEXT |  | JSON: {title, description, ac_added[], ac_removed[]} |
| 9 | source | TEXT | NOT NULL; mặc định 'IMPORT'; ∈ {IMPORT,WEBHOOK,SCHEDULE,MANUAL,SEED} |  |
| 10 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.11. Bảng content_reviews

*Ý nghĩa:* Cờ cấp requirement: QA Lead xét lần đổi tiêu đề/mô tả – không ảnh hưởng test, hoặc gắn cờ một số test

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | story_id | INTEGER | FK → user_stories (CASCADE); NOT NULL |  |
| 3 | from_version | INTEGER | NOT NULL |  |
| 4 | to_version | INTEGER | NOT NULL |  |
| 5 | decision | TEXT | NOT NULL; ∈ {NO_IMPACT,FLAG} |  |
| 6 | test_ids | TEXT | NOT NULL; mặc định '[]' | JSON: test được gắn cờ (FLAG) |
| 7 | note | TEXT |  |  |
| 8 | user_id | INTEGER | FK → users; NOT NULL |  |
| 9 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.12. Bảng impact_analyses

*Ý nghĩa:* BM14: một lần chạy phân tích ảnh hưởng (QĐ15)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | story_id | INTEGER | FK → user_stories (CASCADE); NOT NULL |  |
| 3 | from_version | INTEGER | NOT NULL |  |
| 4 | to_version | INTEGER | NOT NULL |  |
| 5 | user_id | INTEGER | FK → users; NOT NULL |  |
| 6 | ai_log_id | INTEGER | FK → ai_logs |  |
| 7 | test_case_id | INTEGER | FK → test_cases (CASCADE) | NULL: phân tích cả requirement; có giá trị: phân tích riêng một test gắn cờ |
| 8 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.13. Bảng ai_proposals

*Ý nghĩa:* BM14, BM15: đề xuất AI và quyết định của QA Lead (QĐ15, QĐ16)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | analysis_id | INTEGER | FK → impact_analyses (CASCADE); NOT NULL |  |
| 3 | story_id | INTEGER | FK → user_stories (CASCADE); NOT NULL |  |
| 4 | type | TEXT | NOT NULL; ∈ {UPDATE,MISSING,RERUN,CLARIFY} |  |
| 5 | test_case_id | INTEGER | FK → test_cases (SET NULL) |  |
| 6 | source_part | TEXT | NOT NULL; ∈ {AC,TITLE,DESCRIPTION} | [R2] |
| 7 | source_ac | TEXT |  |  |
| 8 | content | TEXT |  | JSON test đề xuất (UPDATE, MISSING) |
| 9 | reason | TEXT | NOT NULL |  |
| 10 | req_version | INTEGER | NOT NULL | phiên bản lúc phân tích, để phát hiện Lỗi thời |
| 11 | tc_version | INTEGER |  |  |
| 12 | status | TEXT | NOT NULL; mặc định 'PENDING'; ∈ {PENDING,ACCEPTED,REJECTED,OUTDATED} |  |
| 13 | decided_by | INTEGER | FK → users |  |
| 14 | decided_at | TEXT |  |  |
| 15 | note | TEXT |  |  |
| 16 | result_test_case_id | INTEGER | FK → test_cases (SET NULL) |  |
| 17 | redo_of | INTEGER |  | đề xuất lại của đề xuất gốc này (cùng nhóm, chọn một) |
| 18 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.14. Bảng ai_logs

*Ý nghĩa:* Nhật ký gọi AI (QĐ2, QĐ15, QĐ17)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | story_id | INTEGER | FK → user_stories (SET NULL) |  |
| 3 | test_case_id | INTEGER |  |  |
| 4 | user_id | INTEGER | FK → users |  |
| 5 | task | TEXT | NOT NULL | GENERATE_TESTCASE | ANALYZE_IMPACT | RANK_REGRESSION | GENERATE_SCRIPT |
| 6 | provider | TEXT | NOT NULL |  |
| 7 | model | TEXT | NOT NULL |  |
| 8 | prompt_masked | TEXT | NOT NULL | prompt ĐÃ che dữ liệu nhạy cảm |
| 9 | pii_found | TEXT |  |  |
| 10 | injection_flag | INTEGER | NOT NULL; mặc định 0 |  |
| 11 | raw_output | TEXT |  |  |
| 12 | status | TEXT | NOT NULL | SUCCESS | FAILED |
| 13 | attempts | INTEGER | NOT NULL; mặc định 1 |  |
| 14 | duration_ms | INTEGER |  |  |
| 15 | error | TEXT |  |  |
| 16 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.15. Bảng test_cases

*Ý nghĩa:* BM2: test case (QĐ2, QĐ3)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | code | TEXT | UNIQUE; NOT NULL |  |
| 3 | story_id | INTEGER | FK → user_stories (RESTRICT); NOT NULL |  |
| 4 | title | TEXT | NOT NULL |  |
| 5 | precondition | TEXT |  |  |
| 6 | steps | TEXT | NOT NULL | JSON array chuỗi, 1–15 bước |
| 7 | expected_result | TEXT | NOT NULL |  |
| 8 | priority | TEXT | NOT NULL; ∈ {High,Medium,Low} |  |
| 9 | type | TEXT | NOT NULL; ∈ {Positive,Negative,Edge} |  |
| 10 | status | TEXT | NOT NULL; mặc định 'DRAFT'; ∈ {DRAFT,PENDING_REVIEW,APPROVED,RETURNED} |  |
| 11 | source | TEXT | NOT NULL; mặc định 'MANUAL'; ∈ {AI,MANUAL} |  |
| 12 | ai_log_id | INTEGER | FK → ai_logs |  |
| 13 | proposal_id | INTEGER |  | tạo/sửa từ đề xuất AI (QĐ16), FK logic tới ai_proposals |
| 14 | version | INTEGER | NOT NULL; mặc định 1 |  |
| 15 | req_version | INTEGER | NOT NULL; mặc định 1 | phiên bản requirement đã liên kết (QĐ3, [R5]) |
| 16 | needs_review | INTEGER | NOT NULL; mặc định 0 | cờ Cần xem lại (QĐ3, [A1], [D1]) |
| 17 | review_reason | TEXT | ∈ {AC_CHANGED,AC_REMOVED,CONTENT_CHANGED} |  |
| 18 | created_by | INTEGER | FK → users |  |
| 19 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |
| 20 | updated_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.16. Bảng test_case_acs

*Ý nghĩa:* QĐ3: liên kết test ↔ AC, AC nhận diện theo nội dung dòng đã chuẩn hóa

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | test_case_id | INTEGER | PK; FK → test_cases (CASCADE) |  |
| 2 | ac_text | TEXT | PK |  |

### 4.3.17. Bảng test_case_versions

*Ý nghĩa:* Lịch sử nội dung test case (mỗi lần sửa một phiên bản)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | test_case_id | INTEGER | FK → test_cases (CASCADE); NOT NULL |  |
| 3 | version | INTEGER | NOT NULL |  |
| 4 | snapshot | TEXT | NOT NULL | JSON toàn bộ nội dung |
| 5 | change_note | TEXT |  |  |
| 6 | changed_by | INTEGER | FK → users |  |
| 7 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.18. Bảng recheck_logs

*Ý nghĩa:* QĐ3 [2.2]: nhật ký Đã xem lại; batch_id gom các test xác nhận hàng loạt [D1]

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | test_case_id | INTEGER | FK → test_cases (CASCADE); NOT NULL |  |
| 3 | user_id | INTEGER | FK → users; NOT NULL |  |
| 4 | req_version | INTEGER | NOT NULL |  |
| 5 | reason | TEXT | NOT NULL |  |
| 6 | batch_id | TEXT |  |  |
| 7 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.19. Bảng reviews

*Ý nghĩa:* BM3: phiếu duyệt test case (QĐ4)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | test_case_id | INTEGER | FK → test_cases (CASCADE); NOT NULL |  |
| 3 | reviewer_id | INTEGER | FK → users; NOT NULL |  |
| 4 | decision | TEXT | NOT NULL; ∈ {APPROVED,RETURNED} |  |
| 5 | note | TEXT |  |  |
| 6 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.20. Bảng test_suites

*Ý nghĩa:* BM12: Test Suite phẳng (QĐ13)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | project_id | INTEGER | FK → projects (CASCADE); NOT NULL |  |
| 3 | name | TEXT | NOT NULL |  |
| 4 | description | TEXT |  |  |
| 5 | created_by | INTEGER | FK → users |  |
| 6 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.21. Bảng test_suite_items

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | suite_id | INTEGER | PK; FK → test_suites (CASCADE) |  |
| 2 | test_case_id | INTEGER | PK; FK → test_cases (CASCADE) |  |

### 4.3.22. Bảng automation_scripts (mở rộng)

*Ý nghĩa:* YC19 (ngoài MVP, bật bằng SCRIPT_ENABLED): script Playwright do AI sinh

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | test_case_id | INTEGER | FK → test_cases (CASCADE); UNIQUE; NOT NULL |  |
| 3 | framework | TEXT | NOT NULL; mặc định 'playwright' |  |
| 4 | code | TEXT | NOT NULL |  |
| 5 | tc_version | INTEGER |  | phiên bản test case ĐÃ DUYỆT mà script được sinh từ đó |
| 6 | ai_log_id | INTEGER | FK → ai_logs |  |
| 7 | created_by | INTEGER | FK → users |  |
| 8 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |
| 9 | updated_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.23. Bảng test_runs

*Ý nghĩa:* BM13: Test Run = đợt kiểm thử (QĐ14)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | project_id | INTEGER | FK → projects (CASCADE); NOT NULL |  |
| 3 | name | TEXT | NOT NULL |  |
| 4 | run_type | TEXT | NOT NULL; mặc định 'NORMAL'; ∈ {NORMAL,RETEST,REGRESSION} |  |
| 5 | build | TEXT | NOT NULL | [3.2]; khóa khi đã có kết quả [D3] |
| 6 | environment | TEXT | NOT NULL |  |
| 7 | due_date | TEXT |  |  |
| 8 | status | TEXT | NOT NULL; mặc định 'OPEN'; ∈ {OPEN,CLOSED} |  |
| 9 | regression_set_id | INTEGER | FK → regression_sets |  |
| 10 | created_by | INTEGER | FK → users; NOT NULL |  |
| 11 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |
| 12 | closed_by | INTEGER | FK → users |  |
| 13 | closed_at | TEXT |  |  |

### 4.3.24. Bảng test_run_items

*Ý nghĩa:* BM13: test trong đợt, phiên bản cố định khi đưa vào đợt (QĐ14)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | run_id | INTEGER | FK → test_runs (CASCADE); NOT NULL |  |
| 3 | test_case_id | INTEGER | FK → test_cases; NOT NULL |  |
| 4 | tc_version | INTEGER | NOT NULL |  |
| 5 | assignee_id | INTEGER | FK → users |  |

### 4.3.25. Bảng test_executions

*Ý nghĩa:* BM4: từng lần ghi kết quả (QĐ5)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | run_id | INTEGER | FK → test_runs (CASCADE); NOT NULL |  |
| 3 | item_id | INTEGER | FK → test_run_items (CASCADE); NOT NULL |  |
| 4 | test_case_id | INTEGER | FK → test_cases; NOT NULL |  |
| 5 | tc_version | INTEGER | NOT NULL |  |
| 6 | result | TEXT | NOT NULL; ∈ {PASS,FAIL,BLOCKED} |  |
| 7 | note | TEXT |  |  |
| 8 | defect_code | TEXT |  |  |
| 9 | evidence_url | TEXT |  |  |
| 10 | retest_of | INTEGER | FK → test_executions | [3.1] lần Fail gốc |
| 11 | run_type | TEXT | NOT NULL; mặc định 'MANUAL'; ∈ {MANUAL,AUTO} |  |
| 12 | log | TEXT |  |  |
| 13 | screenshot | TEXT |  |  |
| 14 | duration_ms | INTEGER |  |  |
| 15 | executed_by | INTEGER | FK → users; NOT NULL |  |
| 16 | executed_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |

### 4.3.26. Bảng fix_reports

*Ý nghĩa:* BM17: phiếu báo đã sửa lỗi và trạng thái kiểm thử lại (QĐ18, [3.3])

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | execution_id | INTEGER | FK → test_executions (CASCADE); UNIQUE; NOT NULL |  |
| 3 | build | TEXT | NOT NULL |  |
| 4 | note | TEXT |  |  |
| 5 | reported_by | INTEGER | FK → users; NOT NULL |  |
| 6 | reported_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |
| 7 | status | TEXT | NOT NULL; mặc định 'WAITING'; ∈ {WAITING,CLOSED,REOPENED} |  |
| 8 | last_execution_id | INTEGER | FK → test_executions |  |

### 4.3.27. Bảng regression_sets

*Ý nghĩa:* BM16: bộ regression đề xuất cho một thay đổi requirement (QĐ17)

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | id | INTEGER | PK |  |
| 2 | story_id | INTEGER | FK → user_stories (CASCADE); NOT NULL |  |
| 3 | from_version | INTEGER | NOT NULL |  |
| 4 | to_version | INTEGER | NOT NULL |  |
| 5 | status | TEXT | NOT NULL; mặc định 'DRAFT'; ∈ {DRAFT,CONFIRMED} |  |
| 6 | ai_log_id | INTEGER | FK → ai_logs |  |
| 7 | created_by | INTEGER | FK → users; NOT NULL |  |
| 8 | created_at | TEXT | NOT NULL; mặc định datetime('now','localtime') |  |
| 9 | confirmed_by | INTEGER | FK → users |  |
| 10 | confirmed_at | TEXT |  |  |
| 11 | run_id | INTEGER |  | Test Run tạo khi xác nhận |

### 4.3.28. Bảng regression_items

| STT | Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|---|
| 1 | set_id | INTEGER | PK; FK → regression_sets (CASCADE) |  |
| 2 | test_case_id | INTEGER | PK; FK → test_cases (CASCADE) |  |
| 3 | priority | TEXT | NOT NULL; mặc định 'MEDIUM'; ∈ {HIGH,MEDIUM,LOW} |  |
| 4 | reason | TEXT |  |  |
| 5 | origin | TEXT | NOT NULL; ∈ {LINKED,AI,PROPOSAL,MANUAL} |  |
| 6 | mandatory | INTEGER | NOT NULL; mặc định 0 | liên kết với phần đã đổi, bỏ phải ghi lý do |
| 7 | removed | INTEGER | NOT NULL; mặc định 0 |  |
| 8 | remove_reason | TEXT |  |  |

<!-- BANG:END -->
