# Chương 1: Giới thiệu bài toán

### 1.1. Thông tin đề tài

| Mục | Nội dung |
|---|---|
| Môn học | SE104 – Nhập môn Công nghệ phần mềm |
| Trường | Trường Đại học Công nghệ Thông tin – ĐHQG TP.HCM (UIT) |
| Tên đề tài | **Hệ thống quản lý kiểm thử có hỗ trợ trí tuệ nhân tạo (AI TestCase Manager)** |
| Căn cứ | Đặc tả yêu cầu nghiệp vụ MVP – bản chốt ngày 16/11/2026, cập nhật theo mã nguồn bản tháng 12/2026 |
| Hình thức | Nhóm 4 sinh viên (phân công ở mục *Bảng phân công* cuối báo cáo) |
| Mô hình phát triển | **Agile – Scrum** (5 sprint × 1 tuần); mỗi sprint đi qua đủ các hoạt động: xác định yêu cầu → phân tích → thiết kế → cài đặt → kiểm chứng → triển khai |
| Sản phẩm | Ứng dụng web chạy được, bộ kiểm thử tự động (unit, API, E2E), tài liệu và sơ đồ mô hình |

### 1.2. Bối cảnh và hiện trạng

Trong các đội kiểm thử phần mềm dùng **Jira**, yêu cầu (user story kèm *acceptance criteria* – tiêu chí chấp nhận, viết tắt AC) do PO/BA viết và sửa liên tục trong sprint, còn ca kiểm thử (test case) lại nằm ở Excel, Google Sheets hoặc một công cụ riêng. Khảo sát một đội QA (Tester, Trưởng nhóm QA, Developer, PO/BA) cho thấy các vấn đề chính:

| # | Vấn đề | Hệ quả |
|---|---|---|
| V1 | Viết test case thủ công mất 30–60 phút cho mỗi user story | Chậm tiến độ, Tester quá tải cuối sprint |
| V2 | Dễ bỏ sót trường hợp lỗi (negative) và trường hợp biên (edge) | Lỗi lọt ra môi trường thật |
| V3 | Duyệt test case qua chat, email, không lưu vết | Không biết ai duyệt, khi nào, góp ý gì |
| V4 | Nhiều bản file Excel khác nhau | Chạy nhầm test case cũ |
| V5 | Không biết user story nào chưa có test case | Không đo được độ bao phủ yêu cầu |
| V6 | Tổng hợp báo cáo bằng tay | Mất 1–2 giờ mỗi lần, số liệu dễ sai |
| V7 | Tester dùng AI tự phát, dán cả dữ liệu khách hàng, URL nội bộ, tài khoản test | **Nguy cơ lộ dữ liệu nhạy cảm**, kết quả không được kiểm soát |
| V8 | PO/BA sửa user story, AC trên Jira giữa sprint; Tester không được báo | **Test cũ vẫn được chạy và báo Pass sai** |
| V9 | Sau mỗi thay đổi không biết cần chạy lại những test nào | Hồi quy chạy hết (tốn thời gian) hoặc chọn theo cảm tính (sót) |
| V10 | Kết quả chạy không ghi bản dựng (build), môi trường; chạy lại sau khi sửa lỗi không gắn với lần Fail cũ | Không truy được lỗi đã thật sự được sửa ở bản nào |

### 1.3. Lý do chọn đề tài

- Khi requirement đổi, **không ai biết test case nào đã lỗi thời**; Tester phải đọc lại và dò bằng tay, dễ sót.
- Không biết sau thay đổi **cần chạy lại những test nào**.
- Viết test case thủ công chậm, dễ thiếu trường hợp lỗi và trường hợp biên.
- Duyệt test, ghi kết quả, báo cáo rời rạc, không gắn với bản dựng nào.

Các mô hình ngôn ngữ lớn (LLM) đọc được hai phiên bản requirement cùng các test liên quan để chỉ ra test cần sửa, test còn thiếu, test nên chạy lại. Tuy vậy AI có thể sai, nên cần **một quy trình có con người kiểm soát**: AI đề xuất kèm lý do, Trưởng nhóm QA quyết định, mọi thay đổi phải qua duyệt và có lưu vết.

**Điểm mới trọng tâm của đề tài:** AI giúp đội QA xác định **test nào cần sửa và test nào cần chạy lại sau khi requirement thay đổi trên Jira**. Jira quản lý requirement gốc; ứng dụng quản lý nghiệp vụ kiểm thử và bản sao requirement được đồng bộ một chiều.

### 1.4. Quy trình kiểm thử và vị trí của AI

Quy trình kiểm thử phần mềm thường gồm các bước: phân tích yêu cầu → lập kế hoạch → thiết kế test case → chuẩn bị môi trường, dữ liệu → thực thi → báo cáo, kết thúc; sau khi kết thúc còn có **vòng bảo trì test** khi yêu cầu thay đổi. Hệ thống đưa AI vào những bước tốn công nhất nhưng luôn để con người duyệt kết quả.

![Quy trình kiểm thử phần mềm và vị trí của AI ở từng bước](sodo/QuyTrinhKiemThu_AI.png)

*File gốc:* `docs/sodo/QuyTrinhKiemThu_AI.drawio`.

| Bước | Việc của hệ thống | Có AI hỗ trợ |
|---|---|---|
| Phân tích yêu cầu | Đồng bộ requirement từ Jira, tách mô tả và AC, lưu phiên bản; liệt kê requirement thiếu AC | – |
| Thiết kế test case | Soạn, liên kết AC, gửi duyệt, duyệt; Test Suite | **AI sinh test case** (mỗi test chỉ rõ AC); AI sinh kịch bản Playwright (mở rộng) |
| Chuẩn bị, thực thi | Lập đợt kiểm thử (Test Run) theo bản dựng, môi trường, phân công; ghi kết quả; chạy kịch bản tự động | – |
| Báo cáo | Tỷ lệ đạt, tiến độ, độ bao phủ requirement và AC, thống kê AI; xuất Excel | – |
| Sửa lỗi, kiểm thử lại | Developer báo đã sửa kèm bản dựng; lần chạy lại gắn với lần Fail gốc | – |
| **Bảo trì test khi requirement đổi** | Gắn cờ đúng test bị ảnh hưởng; so sánh phiên bản | **AI phân tích ảnh hưởng** (Cần sửa, Còn thiếu, Nên chạy lại, Cần làm rõ); **AI đề xuất bộ hồi quy** |

### 1.5. Mục tiêu

1. Xây dựng ứng dụng web quản lý kiểm thử: **Requirement (từ Jira) → Test case (AI sinh, Tester soạn, liên kết AC) → Trưởng nhóm QA duyệt → Test Suite, Test Run → Ghi kết quả → Báo sửa lỗi, kiểm thử lại → Báo cáo**.
2. Khi requirement đổi: lưu phiên bản, tự gắn cờ đúng test bị ảnh hưởng, AI phân tích ảnh hưởng và đề xuất bộ hồi quy; Trưởng nhóm QA quyết định.
3. Áp dụng quy trình công nghệ phần mềm theo **Agile/Scrum**.
4. Tích hợp AI đúng cách: AI Service là module riêng, kiểm soát chất lượng đầu ra (JSON Schema, thử lại), bảo vệ dữ liệu (che PII, chống prompt injection); AI không tự đổi dữ liệu.
5. Bảo đảm chất lượng bằng kiểm thử tự động nhiều tầng (unit, API, E2E) và CI.

### 1.6. Phạm vi

**Trong phạm vi (MVP – 18 yêu cầu):**

- Quản lý người dùng, phân quyền 5 vai trò toàn cục: Quản trị viên (Admin), Trưởng nhóm QA (QA Lead), PO/BA, Kiểm thử viên (Tester), Lập trình viên (Developer).
- Đồng bộ **một chiều từ Jira**: dự án, module, thành viên, requirement (tiêu đề, mô tả, AC) nhận diện bằng issue ID; webhook, đồng bộ định kỳ, nút Đồng bộ ngay; chỉ ghi bản mới hơn; mỗi lần nội dung đổi tạo một phiên bản; requirement biến mất được gắn cờ Cần kiểm tra, không tự lưu trữ.
- AI sinh test case từ requirement, mỗi test chỉ rõ AC liên quan.
- Soạn thảo, liên kết AC, lưu phiên bản, gửi duyệt, duyệt/trả lại; cờ *Cần xem lại* khi AC đổi; **cờ cấp requirement** khi tiêu đề/mô tả đổi để xét ảnh hưởng một lần; Đã xem lại kèm lý do.
- Test Suite; Test Run có bản dựng, môi trường, phân công, phiên bản test cố định; ghi kết quả Đạt/Không đạt/Bị chặn.
- AI phân tích ảnh hưởng (cả requirement hoặc riêng một test), đề xuất lại, Trưởng nhóm QA rà soát từng đề xuất hoặc cả nhóm; AI đề xuất bộ hồi quy, xác nhận thành Test Run.
- Developer báo đã sửa lỗi kèm bản dựng; kiểm thử lại gắn với lần Fail gốc.
- Báo cáo theo dự án hoặc Test Run; tra cứu, xuất Excel; thay đổi quy định không cần sửa mã nguồn; bảo mật: JWT, bcrypt, RBAC, nhật ký hoạt động, che dữ liệu nhạy cảm, chống prompt injection.

**Ngoài MVP (đã cài đặt, bật bằng cờ):** YC19 sinh và chạy kịch bản Playwright (chạy thử, chạy trong Test Run, chạy cả đợt); YC20 theo dõi sprint.

**Ngoài phạm vi (hướng phát triển):** ghi ngược lên Jira, hàng đợi sự kiện bền vững, phân quyền theo dự án, hồi quy theo bản phát hành, RAG (Chương 7).

### 1.7. Mô hình phát triển và công cụ

Đồ án thực hiện theo **Agile/Scrum** – 5 sprint, mỗi sprint 1 tuần, mỗi sprint giao một phần mềm chạy được – thay vì thác nước thuần, vì yêu cầu liên quan tới AI khó chốt từ đầu, cần demo sớm để lấy góp ý và chức năng rủi ro (AI) phải được làm, kiểm chứng sớm. Các hoạt động của môn học (xác định yêu cầu, phân tích, thiết kế, cài đặt, kiểm chứng, triển khai) lặp lại trong mỗi sprint; báo cáo vẫn tổ chức theo chương để dễ theo dõi.

| Việc | Công cụ |
|---|---|
| Quản lý backlog, sprint, requirement | Jira Cloud, Product Backlog (Excel) |
| Mã nguồn, CI | Git, GitHub, GitHub Actions |
| Sơ đồ (use case, DFD, ERD, hoạt động, trạng thái, tuần tự, màn hình) | draw.io (diagrams.net) – sinh từ script Python để luôn khớp mã nguồn |
| Xem cơ sở dữ liệu | DB Browser for SQLite |
| Đặc tả API | OpenAPI 3.1 (`docs/api/openapi.yaml`) |
| Kiểm thử | `node:test`, supertest, Playwright |
