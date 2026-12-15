# Chương 2: Xác định và mô hình hóa yêu cầu phần mềm

> Sản phẩm của giai đoạn: **danh sách các yêu cầu phần mềm** kèm biểu mẫu (BM) và quy định (QĐ), cùng bảng trách nhiệm. **Yêu cầu phần mềm** là các công việc, các nghiệp vụ được hỗ trợ thực hiện trên máy tính với phần mềm. Nội dung chương này theo **đặc tả yêu cầu nghiệp vụ bản chốt ngày 16/11/2026** (`docs/DacTa_YeuCauNghiepVu_1011.docx`), được cả nhóm thống nhất làm căn cứ triển khai.

Theo môn học, yêu cầu phần mềm được lập theo thứ tự **nghiệp vụ → chất lượng → hệ thống**:

| Nhóm | Gồm | Đảm bảo | Mục trong chương |
|---|---|---|---|
| **Yêu cầu nghiệp vụ** | Lưu trữ, tra cứu, tính toán, kết xuất | Tính **đúng đắn** | 2.1.2 – 2.1.3, 2.2.1 |
| **Yêu cầu chất lượng** | Tính tiến hóa, tiện dụng, hiệu quả, tương thích | | 2.1.4, 2.2.2 |
| **Yêu cầu hệ thống** | Tính an toàn, bảo mật | | 2.1.5, 2.2.3 |
| Yêu cầu khác | Yêu cầu công nghệ (dễ sửa lỗi, bảo trì, tái sử dụng, mang chuyển) | | 2.1.6, 2.2.4 |

**Bối cảnh và phạm vi.** Phần mềm là ứng dụng web quản lý kiểm thử gồm Test Suite, Test Case, phê duyệt, Test Run và báo cáo. **Điểm mới trọng tâm:** AI giúp QA xác định test nào cần sửa và test nào cần chạy lại sau khi requirement thay đổi trên Jira. **Phân chia trách nhiệm:** Jira quản lý requirement gốc; ứng dụng quản lý nghiệp vụ kiểm thử và bản sao requirement được đồng bộ.

**Giả định:**
- Đồng bộ Jira **một chiều**: ứng dụng chỉ đọc requirement, không ghi ngược lên Jira.
- Nội dung nghiệp vụ của requirement là tiêu đề, mô tả và AC (acceptance criteria).
- MVP gồm **18 yêu cầu**. YC19 (kịch bản tự động) và YC20 (sprint) nằm ngoài MVP, mô tả ở mục 2.1.7.
- Phân quyền theo **5 vai trò toàn cục** (Admin, QA Lead, PO/BA, Tester, Developer), không phân quyền theo dự án.
- AI chỉ phân tích khi người dùng bấm, không tự chạy khi đồng bộ. AI không tự đổi test; mọi thay đổi phải qua duyệt.
- Các con số (giới hạn, số lần thử lại, độ dài tên) là tham số, thay đổi được (YC10).

## 2.1. Giới thiệu bài toán

Bài toán: xây dựng phần mềm quản lý toàn bộ vòng đời kiểm thử của một đội QA làm việc với Jira, trong đó requirement được đồng bộ một chiều từ Jira, có phiên bản; test case liên kết với từng tiêu chí chấp nhận (AC); khi requirement đổi, phần mềm chỉ ra đúng test bị ảnh hưởng và AI đề xuất cách xử lý, còn con người quyết định. Các mục dưới đây mô hình hóa bài toán thành tác nhân, danh sách yêu cầu phần mềm, biểu mẫu (BM) và quy định (QĐ).

**Thuật ngữ trên giao diện.** Từ bản cài đặt tháng 12/2026, giao diện dùng thuật ngữ tiếng Việt; báo cáo vẫn giữ một số thuật ngữ gốc cho ngắn gọn:

| Trong báo cáo | Trên giao diện |
|---|---|
| Requirement (user story) | Yêu cầu |
| AC (acceptance criteria) | Tiêu chí chấp nhận / tiêu chí |
| Test case | Ca kiểm thử |
| Test Suite | Bộ kiểm thử |
| Test Run | Đợt kiểm thử |
| Regression | Hồi quy |
| Build | Bản dựng |
| Script | Kịch bản |
| Pass / Fail / Blocked | Đạt / Không đạt / Bị chặn |
| Admin / QA Lead / Tester / Developer | Quản trị viên / Trưởng nhóm QA / Kiểm thử viên / Lập trình viên |

### 2.1.1. Tác nhân

| Tác nhân | Mô tả |
|---|---|
| Admin | Quản trị hệ thống: tài khoản, quy định; kiểm tra kết nối Jira, thêm dự án và đồng bộ từ Jira; xử lý requirement Cần kiểm tra |
| QA Lead | Trưởng nhóm kiểm thử: duyệt test case, lập Test Run và phân công, chấp nhận hoặc từ chối đề xuất AI, xác nhận bộ regression, thay đổi quy định, đồng bộ Jira; có toàn bộ quyền của Tester |
| PO / BA | Product Owner / Business Analyst: viết requirement kèm AC **trên Jira**; trong hệ thống chỉ xem requirement, test case, Test Run và báo cáo để nghiệm thu |
| Tester | Dùng AI sinh test case, soạn và gửi duyệt test, gắn AC, xác nhận Đã xem lại khi requirement đổi, quản lý Test Suite, ghi kết quả chạy test, chạy phân tích ảnh hưởng và xem đề xuất AI |
| Developer | Xem test case, kết quả chạy và báo cáo để tái hiện lỗi; báo đã sửa lỗi kèm bản build để kiểm thử lại |
| Dịch vụ LLM (hệ thống ngoài) | Gemini / Claude / OpenAI: nhận prompt đã che dữ liệu nhạy cảm, trả JSON |
| Jira (hệ thống ngoài) | Jira Cloud: **nơi duy nhất** tạo và sửa requirement; cung cấp dự án, component (module), thành viên, issue qua REST API và gọi webhook khi issue thay đổi |

#### Sơ đồ use case tổng quát

Sơ đồ được vẽ bằng **draw.io** theo ký hiệu UML (file gốc: `docs/usecase/UseCaseTongQuat.drawio`, sinh bằng `python3 docs/usecase/generate_usecase.py`). Quyền của từng tác nhân khớp với bảng 3.2 và ma trận phân quyền ở mục 2.6.2 (code: `app/src/middleware/auth.js`). Sơ đồ chỉ vẽ phạm vi MVP; YC19, YC20 ở mục 3.4.20.

![Sơ đồ use case tổng quát – AI TestCase Manager](usecase/UseCaseTongQuat.svg)

| Ký hiệu | Ý nghĩa |
|---|---|
| Hình người | Tác nhân (người dùng theo vai trò) |
| Hình elip | Use case (chức năng của hệ thống) |
| Hình chữ nhật «hệ thống ngoài» | Hệ thống bên ngoài mà use case gọi tới |
| Đường thẳng | Tác nhân thực hiện use case |
| Mũi tên tam giác rỗng | **Tổng quát hóa**: tác nhân con có mọi use case của tác nhân cha |

- **Người dùng** là tác nhân chung: mọi vai trò đều đăng nhập, xem requirement, tra cứu test case, xuất Excel, xem báo cáo và Test Run. Admin, PO/BA, Developer, Tester tổng quát hóa thành Người dùng.
- **Requirement đồng bộ một chiều từ Jira** (UC10): hệ thống không có chức năng lập, sửa, xóa hay nhập requirement.
- **PO / BA** viết requirement kèm AC **trên Jira**; trong hệ thống chỉ có các use case của Người dùng.
- **Developer** báo đã sửa lỗi kèm bản build (UC07) cho một lần chạy Fail để Tester kiểm thử lại.
- **Tester** sinh test bằng AI, soạn, gửi duyệt, xác nhận Đã xem lại, quản lý Test Suite, ghi kết quả, chạy phân tích ảnh hưởng và xem đề xuất AI.
- **QA Lead** tổng quát hóa thành **Tester**, thêm quyền duyệt test, lập Test Run, quyết định đề xuất AI, xác nhận bộ regression, đồng bộ Jira, xử lý requirement Cần kiểm tra, thay đổi quy định, xem nhật ký hoạt động.
- **Admin** quản lý người dùng, kiểm tra kết nối Jira (chỉ Admin), đồng bộ Jira, xử lý requirement Cần kiểm tra, thay đổi quy định, xem nhật ký.

> Mọi use case (trừ UC01) đều yêu cầu đã đăng nhập (`<<include>> UC01`).

| Mã | Tên use case | Tác nhân | Yêu cầu |
|---|---|---|---|
| UC01 | Đăng nhập, đăng xuất, đổi mật khẩu | Tất cả | Bảo mật |
| UC02 | Xem requirement, các phiên bản, so sánh phiên bản | Tất cả | YC1 |
| UC03 | Tra cứu test case | Tất cả | YC7 |
| UC04 | Xuất test case ra Excel | Tất cả | YC9 |
| UC05 | Xem báo cáo kiểm thử (dự án hoặc Test Run) | Tất cả | YC6 |
| UC06 | Xem Test Run, kết quả chạy | Tất cả | YC14, YC5 |
| UC07 | Báo đã sửa lỗi kèm bản build | Developer | YC18 |
| UC08 | Quản lý người dùng | Admin | YC11 |
| UC09 | Kiểm tra kết nối Jira | Admin | YC12 |
| UC10 | Đồng bộ từ Jira: thêm dự án, Đồng bộ ngay; nhận webhook, đồng bộ định kỳ | Admin, QA Lead; Jira | YC1, YC8, YC12 |
| UC11 | Xử lý requirement Cần kiểm tra: Lưu trữ hoặc Giữ lại | Admin, QA Lead | YC8 |
| UC12 | Thay đổi quy định | Admin, QA Lead | YC10 |
| UC13 | Xem nhật ký hoạt động | Admin, QA Lead | Bảo mật |
| UC14 | Xem nhật ký AI | Admin, QA Lead, Tester | Truy vết |
| UC15 | Sinh test case bằng AI | Tester, QA Lead; LLM | YC2 |
| UC16 | Soạn thảo test case: thêm, sửa, xóa, gán AC, xem lịch sử | Tester, QA Lead | YC3 |
| UC17 | Gửi duyệt test case (đơn lẻ, hàng loạt) | Tester, QA Lead | YC3 |
| UC18 | Đã xem lại test có cờ Cần xem lại (đơn lẻ, hàng loạt) | Tester, QA Lead | YC3, YC8 |
| UC19 | Quản lý Test Suite | Tester, QA Lead | YC13 |
| UC20 | Ghi kết quả chạy test trong Test Run | Tester, QA Lead | YC5 |
| UC21 | Phân tích ảnh hưởng bằng AI | Tester, QA Lead; LLM | YC15 |
| UC22 | Xem đề xuất AI | Tester, QA Lead | YC16 |
| UC23 | Duyệt, trả lại test case | QA Lead | YC4 |
| UC24 | Lập Test Run, phân công, đóng đợt; tạo đợt kiểm thử lại | QA Lead | YC14, YC18 |
| UC25 | Chấp nhận, từ chối đề xuất AI | QA Lead | YC16 |
| UC26 | Lập và xác nhận bộ regression | QA Lead; LLM | YC17 |

### 2.1.2. Danh sách yêu cầu nghiệp vụ

| STT | Tên yêu cầu | Loại yêu cầu | Biểu mẫu | Quy định | Vai trò | Ghi chú |
|---|---|---|---|---|---|---|
| 1 | YC1 – Xem requirement từ Jira và lịch sử thay đổi | Lưu trữ, tra cứu | BM1 | QĐ1 | Mọi vai trò xem | Một chiều, chỉ đọc; nhận diện bằng issue ID; mỗi lần AC, tiêu đề, mô tả đổi tạo một phiên bản |
| 2 | YC2 – Sinh test case bằng AI | Lưu trữ, tính toán | BM2 | QĐ2 | QA Lead, Tester | Tối đa 20 test/requirement; kết quả AI là bản nháp, không thay thế bản nháp cũ; chỉ sinh khi đủ AC |
| 3 | YC3 – Soạn thảo và gửi duyệt test case | Lưu trữ | BM2 | QĐ3 | QA Lead, Tester | Liên kết AC và phiên bản nguồn; không xóa test đã có lần chạy; Đã xem lại phải ghi lý do |
| 4 | YC4 – Duyệt test case | Lưu trữ | BM3 | QĐ4 | QA Lead | Trả lại bắt buộc có ghi chú; bản nháp từ đề xuất AI cũng phải duyệt |
| 5 | YC5 – Ghi nhận kết quả chạy test | Lưu trữ | BM4 | QĐ5 | QA Lead, Tester | Ghi trong Test Run đang mở, theo phiên bản test cố định; Fail/Blocked bắt buộc ghi chú |
| 6 | YC6 – Lập báo cáo kiểm thử | Tính toán, kết xuất | BM5 | QĐ6 | Mọi vai trò xem | Theo dự án hoặc Test Run; độ bao phủ theo requirement và theo AC |
| 7 | YC7 – Tra cứu test case | Tra cứu | BM6 | QĐ7 | Mọi vai trò xem | Lọc theo requirement, Test Suite, Test Run, cờ cần xem lại |
| 8 | YC8 – Nhận thay đổi requirement từ Jira | Lưu trữ, tính toán | BM7 | QĐ8 | Hệ thống; Admin, QA Lead | Webhook, định kỳ, nút Đồng bộ ngay; chỉ ghi bản mới hơn; không tự lưu trữ |
| 9 | YC9 – Xuất dữ liệu test case | Kết xuất | BM8 | QĐ9 | Mọi vai trò | File .xlsx theo bộ lọc đang chọn |
| 10 | YC10 – Thay đổi quy định hệ thống | Lưu trữ | BM9 | QĐ10 | Admin, QA Lead | Chỉ tham số nghiệp vụ và AI; cấu hình Jira ở `.env` |
| 11 | YC11 – Quản lý người dùng | Lưu trữ | BM10 | QĐ11 | Admin | 5 vai trò toàn cục; băm bcrypt; không tự khóa, tự hạ quyền |
| 12 | YC12 – Đồng bộ dự án từ Jira | Lưu trữ, tính toán | BM11 | QĐ12 | Admin, QA Lead | Lấy dự án, module, thành viên qua Jira API; không tạo dự án tay |
| 13 | YC13 – Quản lý Test Suite | Lưu trữ, tra cứu | BM12 | QĐ13 | QA Lead, Tester | Suite dạng phẳng; một test thuộc được nhiều suite |
| 14 | YC14 – Lập Test Run và phân công | Lưu trữ, tính toán | BM13 | QĐ14 | QA Lead lập; Tester chạy | Chỉ test đủ điều kiện chạy; cố định phiên bản; ghi build và môi trường, khóa khi đã có kết quả |
| 15 | YC15 – AI phân tích ảnh hưởng | Tính toán, lưu trữ | BM14 | QĐ15 | QA Lead, Tester | So phiên bản test đã liên kết với phiên bản hiện tại; 4 loại đề xuất, luôn có lý do |
| 16 | YC16 – Rà soát và áp dụng đề xuất AI | Lưu trữ | BM15 | QĐ16 | Tester xem; QA Lead quyết định | Kiểm tra phiên bản nguồn; áp dụng tạo bản nháp, phải duyệt lại |
| 17 | YC17 – AI đề xuất bộ regression | Tính toán, lưu trữ | BM16 | QĐ17 | Tester xem; QA Lead xác nhận | Luôn gồm test liên kết với AC đã đổi; xác nhận mới tạo Test Run |
| 18 | YC18 – Báo đã sửa lỗi và kiểm thử lại | Lưu trữ, tra cứu | BM17 | QĐ18 | Developer báo; Tester chạy lại | Bắt buộc có build; lần chạy lại gắn với đúng lần Fail gốc |

Mã YC đánh liên tục YC1–YC18 cho MVP; hai yêu cầu ngoài MVP xếp cuối là YC19 (script tự động) và YC20 (sprint), xem mục 2.1.7. Quy định đánh cùng số với yêu cầu (QĐ1–QĐ18 cho MVP, QĐ19, QĐ20 ngoài MVP); biểu mẫu đánh liên tục BM1–BM17 cho MVP (YC2 và YC3 dùng chung BM2), BM18, BM19 ngoài MVP.

**Ý nghĩa loại yêu cầu:**
- **Lưu trữ:** ghi thông tin mới hoặc thay đổi xuống bộ nhớ phụ.
- **Tra cứu:** tìm và xem lại thông tin đã lưu.
- **Tính toán:** tạo ra thông tin mới từ thông tin đã có theo quy định, công thức (tỷ lệ pass, độ bao phủ, mốc phiên bản để so, đề xuất AI).
- **Kết xuất:** đưa thông tin ra màn hình, máy in hoặc file theo biểu mẫu.

### 2.1.3. Biểu mẫu và quy định

#### BM1 – Requirement (đồng bộ từ Jira)

| BM1 | **Requirement** – issue thuộc loại được đồng bộ trên Jira |
|---|---|
| Mã hiển thị: ............ (mã issue Jira, VD `SHOP-5`) | Dự án: ............ Module: ............ |
| Issue ID Jira: ............ (định danh nội bộ, không đổi) | Độ ưu tiên: ............ Trạng thái Jira: ............ |
| Loại issue: ............ | Thời điểm cập nhật trên Jira: ............ |
| Tiêu đề (Summary): ............ | Trạng thái đồng bộ: Bình thường / Thiếu AC / Cần kiểm tra (lý do) / Đã lưu trữ |
| Mô tả: *Là [vai trò], tôi muốn [chức năng], để [lợi ích].* | Phiên bản hiện tại: ............ Lịch sử: phiên bản, thời điểm, nội dung đổi |
| Acceptance criteria: 1. ............ 2. ............ | Liên kết Jira: ............ |

**QĐ1:** Requirement chỉ được tạo và sửa **trên Jira**; hệ thống không có chức năng lập, sửa, xóa hay nhập requirement từ file. Chỉ lấy issue thuộc các loại khai báo trong `JIRA_ISSUE_TYPES` (mặc định Story) của dự án đã thêm. Mỗi requirement được nhận diện bằng **issue ID** của Jira; mã hiển thị (VD SHOP-5) chỉ để xem và được cập nhật khi Jira đổi mã, nên test, lịch sử và liên kết được giữ nguyên. Trong Description, phần trước dòng nhãn tiêu chí là mô tả, mỗi dòng sau đó là một AC. Nhãn được nhận cả tiếng Anh và tiếng Việt: "Acceptance criteria", "Tiêu chí chấp nhận", "Tiêu chuẩn chấp nhận", "Tiêu chí nghiệm thu" (không phân biệt hoa thường, cho phép in đậm, dấu `#` của tiêu đề, phần "(AC)" và dấu `:`). Độ ưu tiên Jira đổi về High, Medium, Low. Requirement có ít hơn `MIN_AC_PER_STORY` AC (mặc định 1) vẫn được lấy về nhưng AI không sinh test; tham số này không chặn soạn test thủ công. Requirement không có AC nào được đánh dấu **Thiếu AC** và liệt kê riêng để PO/BA bổ sung trên Jira. Mỗi khi tiêu đề, mô tả hoặc AC đổi, hệ thống tạo **một phiên bản mới**, không xóa phiên bản cũ. Tiêu đề hoặc mô tả chỉ khác khoảng trắng, dấu câu, chữ hoa/thường (sửa lỗi chính tả nhỏ trên Jira) vẫn được lưu phiên bản nhưng **không tính là đổi nội dung**, nên không gắn cờ. Đổi độ ưu tiên hoặc trạng thái Jira chỉ cập nhật giá trị hiện tại.

#### BM2 – Test case

| BM2 | **Test case** |
|---|---|
| Mã test case: ............ (tự sinh: `<mã requirement>-TCnn`) | Thuộc requirement: ............ Phiên bản requirement đã liên kết: ............ |
| Tiêu đề: ............ | Loại: Positive / Negative / Edge · Độ ưu tiên: High / Medium / Low |
| Điều kiện tiên quyết: ............ | AC liên kết: ............ · Test Suite: ............ |
| Các bước: 1. ............ 2. ............ | Nguồn: AI / Thủ công · Tạo từ đề xuất: ............ |
| Kết quả mong đợi: ............ | Trạng thái · Phiên bản · Cờ: Cần xem lại |

**QĐ2:** Mỗi requirement có tối đa **20** test case (tham số). Giảm tham số xuống thấp hơn số test hiện có thì chỉ chặn tạo thêm, không xóa test cũ. AI chỉ được sinh trong giới hạn còn lại và chỉ khi requirement đủ `MIN_AC_PER_STORY` AC; khi sinh lại, **bản nháp cũ được giữ nguyên**, không bị thay thế. Mỗi test case có 1–15 bước. Kết quả AI phải đúng JSON schema; sai thì tự thử lại tối đa **2** lần. Mỗi lần gọi AI chờ tối đa **30** giây. Mỗi người dùng gọi AI tối đa **30** lần/giờ, dùng chung cho YC2 và YC15. Test do AI sinh phải **chỉ rõ AC liên quan**.

**QĐ3:** Chỉ test ở trạng thái *Nháp* hoặc *Bị trả lại* mới được gửi duyệt. Test *Chờ duyệt* không được sửa. Sửa test *Đã duyệt* thì quay về *Nháp* và phải duyệt lại; trong lúc đó test không được đưa vào đợt mới, các đợt đang mở vẫn chạy phiên bản đã cố định. Mỗi lần sửa tạo một phiên bản mới. Test phải **liên kết ít nhất 1 AC** mới được gửi duyệt, và lưu phiên bản requirement tại thời điểm liên kết. Chỉ xóa được test *Nháp* hoặc *Bị trả lại* **chưa có lần chạy nào**; test đã có lần chạy chỉ được bỏ khỏi suite hoặc khỏi đợt chưa ghi kết quả.

**QĐ3 – xử lý khi requirement đổi (bổ sung theo bản cài đặt):**

- **AC đổi hoặc bị bỏ:** test liên kết AC đó được gắn cờ *Cần xem lại* với lý do *Tiêu chí đã đổi* hoặc *Tiêu chí bị bỏ*. Test còn liên kết AC không thuộc phiên bản hiện tại thì **không gửi duyệt được** cho tới khi gán lại AC; xác nhận *Đã xem lại* cho test này phải làm **từng test và gán lại AC**, để ở lần đổi sau test vẫn được gắn cờ đúng.
- **Tiêu đề hoặc mô tả đổi:** hệ thống **không gắn cờ mọi test** như trước mà gắn **một cờ cấp requirement** (*Tiêu đề/mô tả đã đổi*). QA Lead hoặc Tester xét **một lần** cho cả requirement: *Không ảnh hưởng ca kiểm thử* (bắt buộc ghi lý do) hoặc *Chọn ca kiểm thử bị ảnh hưởng* (chỉ các test được chọn bị gắn cờ, lý do *Tiêu đề/mô tả đổi*). Test không bị ảnh hưởng được nâng mốc phiên bản lên phiên bản hiện tại, trừ test còn liên kết AC đã đổi hoặc bị bỏ. Nhiều lần đổi liên tiếp chưa xét được gộp thành một cờ, tính từ phiên bản đầu tiên chưa xét. Mỗi lần xét được lưu (người, khoảng phiên bản, quyết định, test được chọn, lý do).
- **Gỡ cờ khi duyệt:** bản sửa được duyệt chỉ gỡ cờ khi nội dung được viết **sau** lần requirement đổi; nếu requirement lại đổi trong lúc bản sửa đang chờ duyệt thì duyệt xong cờ vẫn giữ, phải *Đã xem lại* hoặc sửa tiếp.
- Các bước của test được tự bỏ số thứ tự gõ ở đầu (VD "1. ", "Bước 2:") vì giao diện tự đánh số.

AC được xác định theo **nội dung từng dòng**: AC không đổi giữa hai phiên bản thì giữ liên kết; AC đổi hoặc bị bỏ thì test liên kết với AC đó được gắn cờ **Cần xem lại**. Tiêu đề hoặc mô tả đổi thì **mọi test** của requirement được gắn cờ Cần xem lại. Đổi ưu tiên hoặc trạng thái Jira không gắn cờ. Test có cờ được xử lý theo một trong hai cách:

| Trường hợp | Xử lý |
|---|---|
| Test vẫn đúng (VD AC chỉ sửa chính tả) | Tester hoặc QA Lead bấm **Đã xem lại**, bắt buộc ghi lý do, gán lại AC nếu cần. Cờ phát sinh do đổi tiêu đề hoặc mô tả được xác nhận hàng loạt: chọn nhiều test, ghi một lý do chung. Hệ thống lưu người xác nhận, phiên bản requirement, lý do, thời điểm; cờ được gỡ và phiên bản requirement đã liên kết của test được nâng lên phiên bản hiện tại. |
| Test cần sửa (VD "≥ 6" → "≥ 8") | Sửa test → về *Nháp* → gửi duyệt → QA Lead duyệt; cờ được gỡ khi bản sửa được duyệt, đồng thời phiên bản requirement đã liên kết được nâng lên phiên bản hiện tại. |

#### BM3 – Phiếu duyệt test case

| BM3 | **Phiếu duyệt test case** |
|---|---|
| Mã test case: ............ | Người duyệt: ............ Ngày duyệt: ............ |
| Quyết định: Duyệt / Trả lại | Nguồn bản nháp: Thủ công / AI sinh · Tạo từ đề xuất: ............ |
| Ghi chú: ............ | |

**QĐ4:** Chỉ QA Lead được duyệt. Chỉ duyệt test ở trạng thái *Chờ duyệt*. Trả lại bắt buộc có ghi chú. Bản nháp tạo từ đề xuất AI cũng phải qua bước này.

#### BM4 – Kết quả chạy test

| BM4 | **Kết quả chạy test** |
|---|---|
| Mã test case: ............ Phiên bản được chạy: ............ | Người chạy: ............ Ngày chạy: ............ |
| Test Run: ............ (build, môi trường của đợt) | Mã defect: ............ Liên kết bằng chứng: ............ |
| Kết quả: Pass / Fail / Blocked · Ghi chú: ............ | Kiểm thử lại cho lần Fail: ............ (nếu có) |

**QĐ5:** Mọi kết quả được ghi trong **một Test Run đang mở**, theo đúng phiên bản đã cố định trong đợt. Điều kiện chạy được kiểm tra khi đưa test vào đợt (QĐ14); khi ghi kết quả chỉ kiểm tra đợt còn mở, kể cả khi test đã được sửa sau đó. Chỉ **người được giao hoặc QA Lead** được ghi. Fail hoặc Blocked bắt buộc có ghi chú. Mã defect không bắt buộc; nếu là mã issue Jira thì hiện thành liên kết. Bằng chứng là đường dẫn, không tải file lên hệ thống.

#### BM5 – Báo cáo kiểm thử

| BM5 | **Báo cáo kiểm thử** |
|---|---|
| Phạm vi: Dự án ............ Test Run ............ (không bắt buộc) | Độ bao phủ requirement = số requirement có ≥ 1 test Đã duyệt / số requirement có AC |
| Tỷ lệ pass = Pass / số test đã chạy | Độ bao phủ AC = số AC có ≥ 1 test Đã duyệt / tổng số AC |
| Tiến độ thực thi = số test đã chạy / số test trong phạm vi | Requirement chưa bao phủ, AC chưa có test, requirement Thiếu AC |
| Kết quả theo module · Xu hướng theo ngày | Số test cần xem lại, cần kiểm thử lại |
| Thống kê AI: số test AI sinh, tỷ lệ phải sửa | Đề xuất AI: chờ xử lý, chấp nhận, từ chối, lỗi thời |

**QĐ6:** Báo cáo được tính ngay khi mở, không lưu sẵn, trong phạm vi dự án hoặc Test Run đang chọn. Kết quả chỉ lấy từ **lần chạy gần nhất** của từng test; khi chọn Test Run thì lấy lần gần nhất trong đợt đó. Số test trong phạm vi là số test Đã duyệt của dự án, hoặc số test trong đợt. Blocked được tính là đã chạy, không tính là Pass. Chỉ tính requirement chưa lưu trữ. Mẫu số độ bao phủ requirement không gồm requirement Thiếu AC, để độ bao phủ có thể đạt 100%. Ở phạm vi dự án, chỉ tính lần chạy của **phiên bản hiện tại** của test Đã duyệt; test được sửa sau lần chạy cuối được coi là chưa chạy, nên tiến độ không vượt 100%. Thống kê AI chỉ tính test nguồn AI; test AI được tính là phải sửa khi đã đổi các bước hoặc kết quả mong đợi. Test tạo mới từ đề xuất Còn thiếu có nguồn AI; bản sửa theo đề xuất Cần sửa giữ nguồn của test gốc.

#### BM6 – Danh sách test case

| BM6 | **Tra cứu test case** |
|---|---|
| Điều kiện lọc: từ khóa (mã, tiêu đề), dự án, module, trạng thái, độ ưu tiên, loại, nguồn, cần kiểm thử lại, requirement, Test Suite, Test Run, cần xem lại | Kết quả: Mã · Tiêu đề · Requirement · Loại · Ưu tiên · Nguồn · Trạng thái · Kết quả gần nhất · Phiên bản · Cờ cần xem lại |

**QĐ7:** Từ khóa được tìm gần đúng trong mã và tiêu đề. Nhiều điều kiện lọc kết hợp theo **AND**. Kết quả sắp theo requirement mới nhất, trong mỗi requirement theo mã test. "Kết quả gần nhất" dùng cùng quy tắc với QĐ6: chỉ lấy lần chạy của phiên bản hiện tại; test vừa sửa hiện "Chưa chạy". Danh sách cập nhật ngay khi đổi điều kiện lọc.

#### BM7 – Phiếu thay đổi requirement

| BM7 | **Phiếu thay đổi requirement** |
|---|---|
| Mã requirement: ............ Phiên bản trước và sau: ............ | Nguồn: Webhook Jira / Đồng bộ định kỳ / Nút Đồng bộ ngay |
| Nội dung thay đổi: tiêu đề, mô tả, AC, ưu tiên, trạng thái | Thời điểm cập nhật trên Jira: ............ |
| Kết quả: Cập nhật / Cần xem lại test / Cần kiểm tra (lý do) / Đã lưu trữ / Giữ lại (vẫn Cần kiểm tra) | Người xử lý: ............ Ngày xử lý: ............ |
| Test bị ảnh hưởng: ............ | Lần đồng bộ gần nhất: thời điểm, kết quả, lỗi (nếu có) |

**QĐ8:** Hệ thống nhận thay đổi theo 3 cách: **webhook** (đúng mã bí mật `JIRA_WEBHOOK_SECRET` mới nhận), **đồng bộ định kỳ** mỗi `JIRA_SYNC_MINUTES` phút (mặc định 5) và nút **Đồng bộ ngay** (Admin, QA Lead). Hệ thống luôn lấy nội dung qua Jira API, không dùng dữ liệu trong webhook. **Chỉ ghi khi thời điểm cập nhật trên Jira mới hơn bản đã lưu**, nên hai lượt đồng bộ chạy chồng nhau không ghi bản cũ đè bản mới (ngoại lệ: cùng thời điểm cập nhật nhưng nội dung đọc ra khác bản đã lưu, VD hệ thống vừa nhận thêm nhãn tiêu chí tiếng Việt, thì vẫn ghi); nội dung không đổi thì không tạo phiên bản. Lỗi khi gọi Jira được thử lại tối đa 2 lần, sau đó chờ lần đồng bộ kế tiếp; trạng thái và lỗi của lần đồng bộ gần nhất được hiển thị. Khi AC đổi, test liên kết AC đó được gắn cờ Cần xem lại; khi tiêu đề hoặc mô tả đổi, requirement được gắn cờ cấp requirement để xét một lần (QĐ3).

**Hệ thống không tự lưu trữ requirement.** Requirement không còn trong kết quả đồng bộ được hỏi lại Jira theo từng issue ID rồi gắn cờ **Cần kiểm tra** kèm lý do: "Jira báo không tìm thấy" (bị xóa hoặc ứng dụng mất quyền đọc, Jira trả cùng mã 404) hoặc "Không còn thuộc loại được đồng bộ" (VD Story đổi sang Task). Lỗi kết nối hoặc danh sách rỗng không gắn cờ và không thay đổi dữ liệu. QA Lead hoặc Admin xem lý do rồi chọn **Lưu trữ** hoặc **Giữ lại**. Giữ lại chỉ ghi nhận quyết định chưa lưu trữ, **cờ Cần kiểm tra vẫn giữ**; hệ thống tự gỡ cờ khi một lần đồng bộ sau đó thành công và lấy lại được issue với loại còn được đồng bộ. Requirement lưu trữ thì ẩn khỏi danh sách, giữ test, lịch sử phiên bản và kết quả chạy, không sinh thêm test; xuất hiện lại trên Jira thì tự hiện lại.

#### BM8 – Xuất test case

| BM8 | **Xuất test case** |
|---|---|
| Điều kiện lọc: theo bộ lọc đang chọn của BM6 | Định dạng tệp: .xlsx |
| Cột xuất: các cột của BM2 + Kết quả gần nhất + requirement Jira, Test Suite, Test Run, phiên bản, cờ cần xem lại | Tên tệp: `testcases.xlsx` |

**QĐ9:** Xuất đúng danh sách đang hiển thị theo bộ lọc của BM6. Mỗi test một dòng; các bước xuống dòng trong ô; dòng tiêu đề tô màu. Mọi người dùng đã đăng nhập đều được xuất; mỗi lần xuất được ghi nhật ký hoạt động.

#### BM9 – Thay đổi quy định hệ thống

| BM9 | **Thay đổi quy định hệ thống** |
|---|---|
| Người cấu hình: ............ Ngày cập nhật: ............ | Tham số AI: số lần gọi AI tối đa/giờ (1–500); thời gian chờ AI (5–120 giây); số lần thử lại khi sai schema (0–5) |
| Tham số nghiệp vụ: số test tối đa/requirement (1–50); số AC tối thiểu để AI sinh test (1–10) | |

**QĐ10:** Admin hoặc QA Lead được thay đổi các tham số trên, trong miền giá trị đã ghi. Độ ưu tiên (High, Medium, Low) và nhãn mục "Acceptance criteria" cố định. Cấu hình Jira chỉ đặt ở `.env`, không có trên giao diện: địa chỉ, email, API token, mã bí mật webhook, chu kỳ đồng bộ và danh sách loại issue `JIRA_ISSUE_TYPES`.

#### BM10 – Quản lý người dùng

| BM10 | **Quản lý người dùng** |
|---|---|
| Tên đăng nhập: ............ Họ tên: ............ Email: ............ | Vai trò: Admin / QA Lead / PO-BA / Tester / Developer |
| Mật khẩu: ............ | Trạng thái: Hoạt động / Đã khóa · Thao tác: thêm mới, cập nhật, đổi vai trò, khóa, mở khóa |

**QĐ11:** Chỉ Admin được quản lý người dùng. Tên đăng nhập 3–30 ký tự a-z 0-9 _ ., không trùng. Mật khẩu tối thiểu 8 ký tự, băm bằng bcrypt trước khi lưu. Admin không được tự khóa hoặc tự hạ quyền chính mình. Vai trò áp dụng cho mọi dự án (mục 2.6.2).

#### BM11 – Đồng bộ dự án từ Jira

| BM11 | **Đồng bộ dự án từ Jira** |
|---|---|
| Mã dự án trên Jira: ............ | Tên dự án, mô tả: ............ |
| Module (component của Jira): ............ | Thành viên thuộc dự án: ............ |
| Thao tác: Kiểm tra kết nối · Thêm dự án từ Jira · Đồng bộ lại | Lần đồng bộ gần nhất: ............ |

**QĐ12:** Dự án, module và thành viên chỉ được lấy từ Jira qua REST API, không tạo bằng tay. Chỉ Admin được kiểm tra kết nối; Admin và QA Lead được thêm dự án và đồng bộ lại. Mã dự án 2–10 ký tự in hoa hoặc số, bắt đầu bằng chữ cái, chưa có trong hệ thống. Thành viên Jira được gán vào tài khoản có email trùng (Jira ẩn email thì so họ tên; nhiều tài khoản trùng họ tên thì không gán); thành viên chưa có tài khoản được liệt kê để Admin tạo sau. **Danh sách thành viên chỉ dùng để hiển thị và phân công, không cấp hay giới hạn quyền.** Thêm dự án xong hệ thống đồng bộ luôn requirement (YC1).

#### BM12 – Test Suite

| BM12 | **Test Suite** |
|---|---|
| Tên suite: ............ Mô tả: ............ | Dự án: ............ |
| Danh sách test case: mã, tiêu đề, trạng thái | Người tạo: ............ Ngày tạo: ............ |

**QĐ13:** QA Lead và Tester được quản lý suite. Tên 3–100 ký tự, không trùng trong dự án. Suite dạng phẳng, không lồng nhau. Một test thuộc được nhiều suite nhưng phải cùng dự án. Xóa suite không xóa test.

#### BM13 – Test Run

| BM13 | **Test Run** (đợt kiểm thử) |
|---|---|
| Tên đợt: ............ Dự án: ............ | Người lập: ............ Hạn hoàn thành: ............ |
| Build: ............ Môi trường: ............ (khóa khi đợt đã có kết quả) | Loại đợt: Thường / Kiểm thử lại / Regression |
| Test case: mã, phiên bản được chạy, người được giao, kết quả | Trạng thái: Đang mở / Đã đóng · Tiến độ: ............ |

**QĐ14:** Chỉ QA Lead được lập, phân công và đóng đợt. Người được giao là QA Lead hoặc Tester đang hoạt động; danh sách chọn lấy từ **thành viên dự án** (đồng bộ từ Jira), dự án chưa ghép được thành viên nào thì hiện mọi QA Lead, Tester đang hoạt động. **Điều kiện chạy**, dùng chung cho YC14 và YC17: test *Đã duyệt*, không có cờ *Cần xem lại*, requirement không bị lưu trữ hoặc *Cần kiểm tra*. Khi chọn cả suite, test không đủ điều kiện bị bỏ qua và được liệt kê kèm lý do. **Phiên bản test được cố định khi đưa vào đợt**; test sửa sau đó không làm đổi đợt, chỉ hiện cảnh báo có phiên bản mới. Requirement đổi, bị lưu trữ hoặc Cần kiểm tra khi đợt đang mở thì đợt vẫn chạy phiên bản đã cố định và hiện cảnh báo. Một test có thể nằm trong nhiều đợt đang mở; kết quả từng đợt tính riêng. Mỗi đợt ghi build và môi trường đang kiểm thử. **Build và môi trường được sửa khi đợt chưa có kết quả nào; từ lần ghi kết quả đầu tiên thì cố định.** Muốn chạy build hoặc môi trường khác thì lập đợt mới. Được đóng đợt khi còn test chưa chạy, nhưng phải xác nhận; hệ thống liệt kê số test chưa chạy và tính chúng là chưa chạy. Đợt đã đóng không ghi thêm kết quả. QA Lead được tạo đợt kiểm thử lại từ danh sách test cần kiểm thử lại (YC18).

#### BM14 – Kết quả phân tích ảnh hưởng

| BM14 | **Kết quả phân tích ảnh hưởng** |
|---|---|
| Requirement: ............ Phiên bản so sánh: ............ → ............ | Người chạy: ............ Thời điểm: ............ |
| Nội dung thay đổi: ............ | Mỗi đề xuất: loại (Cần sửa / Còn thiếu / Nên chạy lại / Cần làm rõ), test liên quan, nội dung đề xuất, lý do, phần thay đổi nguồn (AC / tiêu đề / mô tả) |
| Test liên quan: ............ | |

**QĐ15:** QA Lead và Tester được chạy khi requirement có ít nhất 2 phiên bản. Mặc định so **phiên bản mà các test đã liên kết** (QĐ3) với **phiên bản hiện tại**, để không bỏ sót các lần sửa ở giữa; mốc này được nâng lên khi test được xem lại hoặc sửa xong (QĐ3). Nếu các test liên kết với những phiên bản khác nhau thì lấy **phiên bản cũ nhất** làm mốc so; với từng test, AI chỉ xét các thay đổi xảy ra sau phiên bản mà test đó đã liên kết. Dùng chung giới hạn AI ở QĐ2 và các biện pháp che dữ liệu, chống prompt injection. Mỗi đề xuất bắt buộc có loại, lý do và phần thay đổi nguồn: AC cụ thể, tiêu đề hoặc mô tả. Loại Còn thiếu có thể không có test liên quan. **Phân tích không tự đổi test.** Mỗi lần chạy được ghi nhật ký AI.

**QĐ15 – bổ sung theo bản cài đặt:**

- **Không phân tích trùng:** còn đề xuất *Chờ xử lý* từ lần phân tích cả requirement ở cùng phiên bản thì hệ thống từ chối và chỉ ra lần phân tích đó; muốn thay bằng kết quả mới thì chọn **Phân tích lại**, các đề xuất chờ cũ chuyển *Lỗi thời*. Kiểm tra được làm cả trước khi gọi AI (không tốn lượt gọi) và trong transaction lúc lưu (hai yêu cầu gần như cùng lúc thì chỉ một lần được lưu).
- **Phân tích riêng một test:** test đang có cờ *Cần xem lại* được phân tích riêng, AI chỉ đề xuất cho test đó (*Cần sửa* hoặc *Cần làm rõ*). Không phân tích riêng khi test đã có đề xuất chờ (dùng *Đề xuất lại*) hoặc đã chấp nhận đề xuất ở phiên bản hiện tại. Lần phân tích cả requirement bỏ qua các test đã có đề xuất từ phân tích riêng hoặc đã chấp nhận.
- **Test có AC của chính nó bị bỏ/sửa bắt buộc có đề xuất:** *Cần sửa* nếu sửa test được cho khớp AC hiện tại; AC bị bỏ hẳn không có AC thay thế thì *Cần làm rõ*. Không dùng *Nên chạy lại* cho test bị ảnh hưởng; chỉ tiêu đề/mô tả đổi thì không đề xuất *Nên chạy lại* hàng loạt.
- **Nguồn chuẩn của kết quả mong đợi là AC trên Jira**, không phải trang web đang được kiểm thử (web có thể làm sai). AC có số liệu (phần trăm, làm tròn) thì test phải dùng dữ liệu cụ thể và ghi sẵn giá trị tính được.
- Kết quả AI phải viết **tiếng Việt có dấu**; kết quả bị mất dấu được coi như sai schema và gọi lại (QĐ2).

#### BM15 – Phiếu rà soát đề xuất

| BM15 | **Phiếu rà soát đề xuất AI** |
|---|---|
| Đề xuất: ............ Loại: ............ Lý do: ............ | Trạng thái: Chờ xử lý / Đã chấp nhận / Đã từ chối / Lỗi thời |
| Nội dung trước: ............ Nội dung sau: ............ | Người quyết định: ............ Ngày: ............ Ghi chú: ............ |

**QĐ16:** Tester và QA Lead được xem; chỉ QA Lead được chấp nhận hoặc từ chối. Từ chối bắt buộc có ghi chú. Trước khi áp dụng, hệ thống kiểm tra phiên bản requirement và test; nếu đã đổi so với lúc phân tích thì đề xuất chuyển sang **Lỗi thời** và không áp dụng được. *Cần sửa* đổi nội dung test theo đề xuất, test quay về Nháp như khi sửa thủ công (QĐ3); *Còn thiếu* tạo test nháp mới trong giới hạn QĐ2; *Nên chạy lại* thêm test vào bộ regression của cùng thay đổi (YC17); *Cần làm rõ* chỉ ghi nhận để trao đổi với PO/BA trên Jira. Bản nháp phải qua YC4 và ghi lại mã đề xuất đã tạo ra nó. Mọi quyết định đều được lưu.

**QĐ16 – bổ sung theo bản cài đặt:**

- **Đề xuất lại:** QA Lead chưa ưng một đề xuất *Chờ xử lý* thì yêu cầu AI xem lại riêng mục đó (cùng test, hoặc cùng AC còn thiếu), AI biết đề xuất cũ để đưa phương án khác. Đề xuất cũ vẫn chờ để so sánh; các bản thuộc cùng một **nhóm đề xuất lại**, chấp nhận bản nào thì các bản còn lại thành *Lỗi thời*. Requirement đã đổi sau lúc phân tích thì không đề xuất lại được (đề xuất thành *Lỗi thời*).
- **Chấp nhận / từ chối nhiều đề xuất một lần** (VD cả nhóm *Nên chạy lại*): từng đề xuất vẫn qua đủ kiểm tra như khi làm từng cái; từ chối dùng chung một ghi chú bắt buộc; đề xuất nào không xử lý được (đã xử lý, Lỗi thời) được báo riêng, không chặn các đề xuất khác.
- Chấp nhận *Cần sửa* khi AC cũ của test đã bị sửa nội dung: liên kết được nối sang **AC mới gần giống nhất** (tỷ lệ từ trùng ≥ 60%), để test vẫn bám AC đó ở các lần đổi sau.
- Chấp nhận *Nên chạy lại* khi chưa có bộ regression thì tạo bộ đầy đủ (gồm AI xếp ưu tiên) như khi bấm Tạo bộ hồi quy.

#### BM16 – Đề xuất bộ regression

| BM16 | **Đề xuất bộ regression** |
|---|---|
| Thay đổi nguồn (requirement, phiên bản): ............ | Người xác nhận: ............ Ngày: ............ |
| Mỗi dòng: test case, mức ưu tiên (Cao / Trung bình / Thấp), lý do, nguồn đề xuất (Liên kết / AI gợi ý) | Test bị bỏ khỏi bộ: mã, lý do |

**QĐ17:** Bộ đề xuất luôn gồm test liên kết với AC đã đổi; nếu tiêu đề hoặc mô tả đổi thì gồm các test đã được chọn khi xét cờ cấp requirement (QĐ3) – cờ này chưa xét thì bộ **chưa xác nhận được**; AI chỉ xếp ưu tiên và gợi ý thêm. Chỉ test đủ **điều kiện chạy** của QĐ14 được đưa vào bộ; test chưa đủ điều kiện (chưa duyệt, đang Cần xem lại) được liệt kê riêng kèm lý do, và QA Lead chỉ xác nhận được khi các test này đã được xử lý hoặc bỏ khỏi bộ. QA Lead được thêm, bớt và xác nhận; bỏ test thuộc phần bắt buộc phải ghi lý do. Xác nhận xong hệ thống tạo Test Run loại Regression theo YC14. Nếu không gọi được AI, hệ thống vẫn đưa ra danh sách test liên kết.

#### BM17 – Phiếu báo đã sửa lỗi

| BM17 | **Phiếu báo đã sửa lỗi** |
|---|---|
| Mã test case: ............ | Người báo (Developer): ............ Ngày báo: ............ |
| Lần chạy Fail (Test Run, ngày, ghi chú, mã defect): ............ | Ghi chú cho Tester: ............ |
| Bản build đã sửa: ............ | Trạng thái kiểm thử lại: Chờ kiểm thử lại / Đã đóng / Mở lại |

**QĐ18:** Chỉ Developer được báo đã sửa, cho **lần chạy Fail gần nhất của test trong cùng Test Run**; mỗi lần chạy chỉ báo một lần. Bắt buộc nhập build (1–50 ký tự). Sau khi báo, test có trạng thái *Chờ kiểm thử lại*. Tester chạy lại ngay trong đợt chứa lần Fail chỉ khi đợt còn mở và build của đợt trùng build Developer đã báo; ngược lại (đợt đã đóng hoặc khác build) QA Lead lập **đợt Kiểm thử lại** với build đã sửa (QĐ14). **Lần chạy lại lưu liên kết tới lần Fail gốc**, nên dù chạy ở đợt khác vẫn truy được lần Fail đang xử lý; lần Fail ở các đợt khác được theo dõi riêng. Nếu build của đợt khác build Developer đã báo, hệ thống cảnh báo nhưng không chặn ghi. Kết quả chạy lại cập nhật trạng thái như sau:

| Kết quả chạy lại | Ý nghĩa | Trạng thái kiểm thử lại |
|---|---|---|
| Pass | Đạt trong phạm vi các bước đã kiểm tra | Đã đóng |
| Fail | Lỗi vẫn còn | Mở lại; Developer báo sửa lần nữa |
| Blocked | Chưa xác minh được (VD máy chủ hỏng) | Vẫn Chờ kiểm thử lại |

### 2.1.4. Yêu cầu chất lượng

Theo môn học, yêu cầu chất lượng gồm tính tiến hóa, tiện dụng, hiệu quả và tương thích. Bảng chi tiết của từng tính chất (kèm phần việc của người dùng và của phần mềm) trình bày ở mục 2.2.2.

### 2.1.5. Yêu cầu hệ thống

Yêu cầu hệ thống gồm tính an toàn và tính bảo mật (phân quyền 5 vai trò, các biện pháp SE-01 – SE-14); bảng chi tiết ở mục 2.2.3.

### 2.1.6. Yêu cầu công nghệ

Yêu cầu dễ sửa lỗi, dễ bảo trì, tái sử dụng, dễ mang chuyển và kiểm thử tự động; bảng chi tiết ở mục 2.2.4.

### 2.1.7. Yêu cầu ngoài MVP

| Mã | Tên | BM, QĐ | Ghi chú |
|---|---|---|---|
| YC19 | Sinh và chạy kịch bản kiểm thử tự động (Playwright) | BM18, QĐ19 | Đã cài đặt đầy đủ, bật bằng cờ `SCRIPT_ENABLED`. Kịch bản sinh từ test đã duyệt; chạy thử không ghi kết quả; chạy chính thức (từng test hoặc cả đợt) ghi vào Test Run như YC5 |
| YC20 | Theo dõi sprint (Agile/Scrum) | BM19, QĐ20 | Code đã có; ẩn bằng cờ `SPRINT_ENABLED` (mặc định tắt): menu, ô chọn và dữ liệu sprint |

**QĐ19 (kịch bản tự động):** Kịch bản chỉ sinh từ test case **Đã duyệt** và lưu phiên bản test đã dùng (`tc_version`); test sửa sau đó (lên phiên bản mới, về Nháp) thì kịch bản bị coi là **lỗi thời**, phải duyệt lại test rồi sinh lại. AI phải viết đúng các bước đã duyệt, mỗi bước một đoạn code có chú thích "Bước n", không thêm hay bỏ bước. Kịch bản chỉ được `require` `@playwright/test` và file tài khoản test `test-data/accounts` (tài khoản đọc từ `automation/.env`, không nằm trong kịch bản và không gửi cho AI); kiểm tra tĩnh chặn module hệ thống, `process.env`, `eval`. **Chạy thử** kiểm tra kịch bản ngay sau khi sinh hoặc sửa, **không ghi kết quả**, không tính vào báo cáo. **Chạy chính thức** chỉ trong một Test Run đang mở, bởi người được giao hoặc QA Lead; quyền và test trong đợt được kiểm tra **trước** khi chạy. QA Lead/Tester được chạy kịch bản cho cả đợt (lần lượt các test có kịch bản mà mình được ghi). Đợt cố định phiên bản test cũ hơn kịch bản thì có cảnh báo.

**Hướng phát triển** (chi tiết ở Chương 7): hàng đợi sự kiện Jira bền vững; phân quyền theo thành viên dự án; bộ regression gộp nhiều requirement trong một bản phát hành; đọc trạng thái Bug từ Jira để tự gợi ý kiểm thử lại; bật lại YC19, YC20.

**Đã loại, không đưa lại:** nhập user story từ CSV/JSON, tạo và sửa requirement trong ứng dụng, mã US-XXX, vai trò Designer và Guest.

## 2.2. Bảng trách nhiệm cho từng loại yêu cầu

Mỗi loại yêu cầu có một bảng trách nhiệm chỉ rõ phần việc của **người dùng** và của **phần mềm**.

### 2.2.1. Yêu cầu nghiệp vụ

| STT | Nghiệp vụ | Người dùng | Phần mềm | Ghi chú |
|---|---|---|---|---|
| 1 | YC1 Xem requirement | Xem danh sách, mở chi tiết, xem các phiên bản; xem danh sách Thiếu AC và Cần kiểm tra | Đồng bộ từ Jira; tách mô tả và AC; lưu phiên bản; hiện liên kết Jira, loại issue, trạng thái đồng bộ | Một chiều Jira → hệ thống |
| 2 | YC2 Sinh test bằng AI | Chọn requirement, bấm Sinh test case, kiểm tra kết quả | Kiểm tra QĐ2; che dữ liệu nhạy cảm; gọi AI; kiểm tra schema; lưu bản nháp có liên kết AC; ghi nhật ký AI | Kết quả luôn cần người xem lại |
| 3 | YC3 Soạn thảo, xem lại | Thêm, sửa, xóa test; gán AC; gửi duyệt; xem lại test có cờ: bấm Đã xem lại kèm lý do (gán lại AC nếu AC đã đổi) hoặc sửa test; xét cờ cấp requirement: Không ảnh hưởng (ghi lý do) hoặc chọn test bị ảnh hưởng | Kiểm tra QĐ3; lưu phiên bản và phiên bản nguồn; chặn gửi duyệt khi AC liên kết đã đổi; đổi trạng thái; gắn cờ test được chọn, nâng mốc test không ảnh hưởng; ghi nhật ký xem lại | |
| 4 | YC4 Duyệt | Xem hàng đợi, duyệt hoặc trả lại kèm ghi chú | Kiểm tra QĐ4; đổi trạng thái; lưu phiếu duyệt; gỡ cờ Cần xem lại khi bản sửa được duyệt | |
| 5 | YC5 Ghi kết quả | Mở Test Run, chọn test được giao, nhập kết quả, ghi chú, mã defect, liên kết bằng chứng | Kiểm tra QĐ5; lưu kết quả với phiên bản test; cập nhật tiến độ đợt và yêu cầu kiểm thử lại | |
| 6 | YC6 Báo cáo | Chọn dự án hoặc Test Run | Tính theo QĐ6 khi mở; hiện bảng số liệu và biểu đồ | |
| 7 | YC7 Tra cứu | Nhập điều kiện lọc theo BM6 | Tìm theo QĐ7; hiện kết quả | |
| 8 | YC8 Nhận thay đổi | PO/BA sửa hoặc xóa issue trên Jira; Admin, QA Lead bấm Đồng bộ ngay, xử lý requirement Cần kiểm tra: Lưu trữ hoặc Giữ lại | Nhận sự kiện; lấy nội dung qua API; chỉ ghi bản mới hơn; so sánh; tạo phiên bản; gắn cờ test khi AC đổi, gắn cờ cấp requirement khi tiêu đề, mô tả đổi (bỏ qua thay đổi chỉ về khoảng trắng, dấu câu); gắn, gỡ cờ Cần kiểm tra; hiện trạng thái lần đồng bộ gần nhất | Không bỏ sót thay đổi yêu cầu |
| 9 | YC9 Xuất Excel | Bấm Xuất Excel ở màn hình tra cứu | Tạo file theo QĐ9; ghi nhật ký | |
| 10 | YC10 Thay đổi quy định | Nhập giá trị mới theo BM9 | Kiểm tra miền giá trị; lưu; áp dụng ngay | |
| 11 | YC11 Quản lý người dùng | Thêm, sửa, đổi vai trò, khóa, mở khóa tài khoản | Kiểm tra QĐ11; băm mật khẩu; ghi nhật ký | |
| 12 | YC12 Đồng bộ dự án | Kiểm tra kết nối; nhập mã dự án; bấm Thêm hoặc Đồng bộ lại | Gọi Jira API; kiểm tra QĐ12; lưu dự án, module, thành viên; đồng bộ requirement | |
| 13 | YC13 Test Suite | Tạo, sửa, xóa suite; thêm, bớt test | Kiểm tra QĐ13; lưu; ghi nhật ký | |
| 14 | YC14 Test Run | Chọn suite hoặc test, phân công, đặt hạn, nhập build và môi trường; mở, đóng đợt; tạo đợt kiểm thử lại | Kiểm tra QĐ14; liệt kê test bị chặn kèm lý do; lưu phiên bản được chạy; tính tiến độ; cảnh báo khi đóng đợt còn test chưa chạy | |
| 15 | YC15 Phân tích ảnh hưởng | Mở requirement đã đổi, bấm Phân tích (hoặc Phân tích lại để thay kết quả cũ); hoặc bấm AI phân tích trong cửa sổ test có cờ để phân tích riêng test đó; xem đề xuất | Kiểm tra QĐ15; chặn phân tích trùng; so hai phiên bản; che dữ liệu; gọi AI; kiểm tra schema và tiếng Việt có dấu; bỏ test đã được xử lý; lưu đề xuất; ghi nhật ký AI | Điểm mới của đề tài |
| 16 | YC16 Rà soát đề xuất | Xem nội dung trước và sau; chấp nhận hoặc từ chối kèm ghi chú; bấm Đề xuất lại khi chưa ưng; chọn nhiều đề xuất Nên chạy lại để chấp nhận/từ chối một lần | Kiểm tra QĐ16; gọi AI đề xuất lại theo nhóm; tạo bản nháp hoặc test mới; chuyển các bản khác cùng nhóm sang Lỗi thời; lưu quyết định | |
| 17 | YC17 Bộ regression | Xem đề xuất, thêm, bớt test (bớt phải ghi lý do), xác nhận | Lấy test liên kết với AC đã đổi và test được chọn khi xét cờ cấp requirement; AI xếp ưu tiên kèm lý do; kiểm tra điều kiện chạy; chặn xác nhận khi cờ cấp requirement chưa xét; tạo Test Run khi xác nhận | |
| 18 | YC18 Báo sửa lỗi | Developer chọn lần chạy Fail, nhập build; Tester lọc test cần kiểm thử lại rồi chạy lại | Kiểm tra QĐ18; lưu phiếu; gắn lần chạy lại với lần Fail gốc; cập nhật trạng thái kiểm thử lại theo kết quả | Khép kín vòng báo lỗi – sửa – kiểm thử lại |

### 2.2.2. Yêu cầu chất lượng

#### 2.2.2.1. Tính tiến hóa

| STT | Nghiệp vụ | Tham số cần thay đổi | Miền giá trị cần thay đổi |
|---|---|---|---|
| 1 | Đồng bộ requirement | Số AC tối thiểu để AI sinh test; loại issue được đồng bộ (`JIRA_ISSUE_TYPES`) | Chu kỳ đồng bộ; địa chỉ, tài khoản Jira (cấu hình `.env`); chưa cấu hình thì dùng Jira giả lập |
| 2 | Sinh test, phân tích ảnh hưởng, regression bằng AI | Số test tối đa/requirement, số lần thử lại, thời gian chờ, số lần gọi/giờ | **Nhà cung cấp LLM** (mock, Gemini, Claude, OpenAI) – đổi qua cấu hình, không sửa mã nguồn |
| 3 | Phần mở rộng | Bật, tắt YC19, YC20 bằng `SCRIPT_ENABLED`, `SPRINT_ENABLED`; chạy trình kiểm thử bằng `RUNNER_ENABLED` | Framework chạy script (thiết kế mở cho WebdriverIO, Cypress) |

#### 2.2.2.2. Tính tiện dụng

| STT | Nghiệp vụ | Mức độ dễ học | Mức độ dễ sử dụng |
|---|---|---|---|
| 1 | Sinh test, phân tích ảnh hưởng | 5 phút làm quen | 1 nút bấm; hiển thị số test, thời gian, dữ liệu đã che, mốc phiên bản so sánh |
| 2 | Xem lại test khi requirement đổi | Không cần hướng dẫn | So phiên bản trước/sau tô màu AC đổi; Đã xem lại hàng loạt với một lý do chung |
| 3 | Duyệt, Test Run | Không cần hướng dẫn | Hàng đợi duyệt, duyệt hàng loạt; danh sách test bị chặn kèm lý do khi lập đợt |
| 4 | Toàn hệ thống | Giao diện tiếng Việt | Thông báo lỗi bằng tiếng Việt, nêu rõ quy định bị vi phạm; menu chỉ hiện chức năng đúng quyền |

#### 2.2.2.3. Tính hiệu quả

| STT | Nghiệp vụ | Tốc độ xử lý | Dung lượng lưu trữ |
|---|---|---|---|
| 1 | Đăng nhập, tra cứu, lưu dữ liệu | < 1 giây với dữ liệu demo | |
| 2 | Sinh test, phân tích ảnh hưởng | ≤ 30 giây mỗi lần gọi AI (tham số), có hiển thị trạng thái chờ | Lưu prompt đã che và kết quả gốc |
| 3 | Lập báo cáo | Tính ngay khi mở, không lưu sẵn | |
| 4 | Đồng bộ Jira | Webhook gần như tức thời; định kỳ 5 phút | Mỗi phiên bản requirement một dòng |

#### 2.2.2.4. Tính tương thích

| STT | Nghiệp vụ | Đối tượng liên quan |
|---|---|---|
| 1 | Đồng bộ requirement | Jira Cloud REST API v3, webhook Jira |
| 2 | Xuất test case | Microsoft Excel, Google Sheets (.xlsx) |
| 3 | Trình duyệt | Chrome, Edge, Firefox, Safari bản mới |
| 4 | LLM | Gemini API, Claude API, OpenAI API (cùng interface `LLMProvider`) |

### 2.2.3. Yêu cầu hệ thống

#### 2.2.3.1. Tính an toàn

| STT | Nghiệp vụ | Đối tượng |
|---|---|---|
| 1 | Phục hồi | Mọi phiên bản requirement và test case được giữ lại; CSDL nằm trên volume Docker, sao lưu bằng cách sao chép file `app.db` |
| 2 | Không hủy thật sự | Hệ thống không tự lưu trữ requirement; requirement biến mất chỉ gắn cờ Cần kiểm tra; lưu trữ vẫn giữ test, lịch sử và kết quả chạy |
| 3 | Không cho phép xóa | Test case Chờ duyệt, Đã duyệt hoặc đã có lần chạy; test đã có kết quả trong đợt; tài khoản đang đăng nhập không tự khóa |

#### 2.2.3.2. Tính bảo mật

Giữ 5 vai trò toàn cục, không thêm vai trò. Mọi tài khoản xem được dữ liệu tất cả dự án và thao tác theo vai trò chung; ghi kết quả theo người được giao hoặc QA Lead (QĐ5). Danh sách thành viên từ Jira chỉ dùng để hiển thị và phân công.

| STT | Chức năng | Quyền | Admin | QA Lead | PO/BA | Tester | Developer |
|---|---|---|---|---|---|---|---|
| 1 | Quản lý người dùng | `user:manage` | ✔ | | | | |
| 2 | Kiểm tra kết nối Jira | `jira:connect` | ✔ | | | | |
| 3 | Thêm dự án, đồng bộ từ Jira; xử lý requirement Cần kiểm tra | `jira:import` | ✔ | ✔ | | | |
| 4 | Thay đổi quy định | `param:update` | ✔ | ✔ | | | |
| 5 | Xem nhật ký hoạt động | `audit:view` | ✔ | ✔ | | | |
| 6 | Soạn thảo test case; quản lý Test Suite; Đã xem lại | `testcase:write` | | ✔ | | ✔ | |
| 7 | Duyệt test case | `testcase:review` | | ✔ | | | |
| 8 | Lập Test Run, phân công, đóng đợt | `testrun:manage` | | ✔ | | | |
| 9 | Ghi kết quả chạy test | `run:write` | | ✔ | | ✔ | |
| 10 | Sinh test bằng AI, phân tích ảnh hưởng, xem đề xuất | `ai:use` | | ✔ | | ✔ | |
| 11 | Chấp nhận, từ chối đề xuất; xác nhận regression | `proposal:review` | | ✔ | | | |
| 12 | Xem nhật ký AI | `ailog:view` | ✔ | ✔ | | ✔ | |
| 13 | Báo đã sửa lỗi | `bug:fix` | | | | | ✔ |
| 14 | Xem requirement, báo cáo; tra cứu, xuất Excel | đã đăng nhập | ✔ | ✔ | ✔ | ✔ | ✔ |

Không vai trò nào được tạo, sửa, xóa requirement trong hệ thống: việc đó làm trên Jira.

**Yêu cầu bảo mật kỹ thuật:**

| Mã | Yêu cầu |
|---|---|
| SE-01 | Mật khẩu băm bằng bcrypt (cost 10), không bao giờ trả về qua API |
| SE-02 | Xác thực bằng JWT có hạn 8 giờ; kiểm tra tài khoản còn hoạt động ở mỗi request |
| SE-03 | Phân quyền theo vai trò (RBAC) kiểm tra ở **backend**, giao diện chỉ ẩn nút |
| SE-04 | Giới hạn đăng nhập **sai**: 10 lần/15 phút/IP (lần đăng nhập đúng không bị đếm) |
| SE-05 | Mọi truy vấn CSDL dùng prepared statement (chống SQL injection) |
| SE-06 | Kiểm tra dữ liệu đầu vào bằng schema (Zod); giới hạn kích thước request 1 MB |
| SE-07 | Chống XSS: escape mọi dữ liệu khi hiển thị + Content-Security-Policy `script-src 'self'` |
| SE-08 | API key LLM và API token Jira chỉ lưu ở biến môi trường backend, không commit (.gitignore), không gửi xuống trình duyệt |
| SE-09 | **Che dữ liệu nhạy cảm** (email, số điện thoại, CCCD, số thẻ) trước khi gửi LLM, ở cả ba tác vụ AI |
| SE-10 | **Chống prompt injection:** tách prompt hệ thống và dữ liệu, bọc dữ liệu trong thẻ, phát hiện và gắn cờ, kết quả bắt buộc qua schema |
| SE-11 | Giới hạn số lần gọi AI mỗi người/giờ (chống lạm dụng chi phí) |
| SE-12 | Nhật ký hoạt động (audit log) cho mọi thao tác ghi: ai, làm gì, đối tượng nào, lúc nào, IP |
| SE-13 | Ghi rõ chính sách dữ liệu của nhà cung cấp LLM (dùng gói API không dùng dữ liệu để huấn luyện) |
| SE-14 | Webhook Jira không dùng JWT nên bắt buộc có mã bí mật `JIRA_WEBHOOK_SECRET`, so sánh an toàn theo thời gian; thiếu mã thì tắt webhook. Nội dung luôn lấy lại qua Jira API, không tin dữ liệu trong webhook |

### 2.2.4. Yêu cầu công nghệ

| STT | Yêu cầu | Mô tả chi tiết |
|---|---|---|
| 1 | Dễ sửa lỗi | Kiến trúc nhiều lớp; mỗi YC nằm trong một service riêng |
| 2 | Dễ bảo trì | Thêm LLM mới chỉ cần thêm 1 lớp kế thừa `LLMProvider`; tài liệu API theo chuẩn OpenAPI (`docs/api/openapi.yaml`) |
| 3 | Tái sử dụng | AI Service dùng chung cho 3 tác vụ (sinh test, phân tích ảnh hưởng, xếp ưu tiên regression) |
| 4 | Dễ mang chuyển | Chạy bằng Docker; CSDL viết theo SQL chuẩn, chuyển SQLite → PostgreSQL |
| 5 | Kiểm thử tự động | Unit + API + E2E, chạy tự động trên GitHub Actions |

## 2.3. Sơ đồ luồng dữ liệu cho từng yêu cầu

Các sơ đồ được vẽ bằng phần mềm chuyên dụng **draw.io (diagrams.net)**. File gốc `.drawio` nằm trong thư mục `docs/dfd/` (mở bằng [app.diagrams.net](https://app.diagrams.net) hoặc draw.io Desktop để xem, sửa); hình trong báo cáo được sinh từ cùng một nguồn bằng lệnh `python3 docs/dfd/generate_dfd.py`.

### 2.3.1. Ký hiệu và quy ước

| Ký hiệu | Ý nghĩa |
|---|---|
| Hình chữ nhật | Người dùng (tác nhân) hoặc thiết bị nhập / xuất |
| Hình elip | Khối xử lý – một công việc của phần mềm |
| Mũi tên khối | Luồng dữ liệu, ghi tên D1–D6. Luồng **không có** được vẽ **màu trắng** và mô tả là "Không có" |
| Hai đường kẻ ngang | Bộ nhớ phụ (cơ sở dữ liệu) |

| Luồng | Ý nghĩa |
|---|---|
| **D1** | Thông tin **người dùng nhập** vào khối xử lý |
| **D2** | Thông tin từ **thiết bị nhập khác** (không phải bàn phím, chuột): file, dịch vụ bên ngoài… |
| **D3** | Dữ liệu **đọc** từ bộ nhớ phụ |
| **D4** | Dữ liệu **ghi** xuống bộ nhớ phụ (thông tin nhập cần lưu + kết quả mới tạo ra hoặc thay đổi) |
| **D5** | Thông tin đưa ra **thiết bị xuất khác** (không phải màn hình): máy in, file, dịch vụ bên ngoài… |
| **D6** | Thông tin **trả về người dùng**, luôn có thông báo thành công hoặc thất bại |

**Lưu ý khi vẽ:**
- Tên luồng D là **thông tin**, không phải hành động.
- Mỗi khối xử lý có ít nhất một luồng vào và một luồng ra.
- Không có luồng trực tiếp giữa tác nhân với tác nhân, hay giữa tác nhân với bộ nhớ phụ: mọi dữ liệu đều đi qua khối xử lý.
- Người dùng không nhập những thông tin đã lưu hoặc tính được (VD: người tạo, ngày tạo, phiên bản, tỷ lệ pass do hệ thống tự lấy / tự tính).

**Ba bước thực hiện cho mỗi yêu cầu:** (1) vẽ sơ đồ luồng dữ liệu; (2) mô tả các luồng D1–D6 (luồng không có ghi "Không có"); (3) viết thuật toán xử lý theo khuôn *Nhận D1 → Kết nối CSDL → Đọc D3 → kiểm tra quy định → Lưu D4 → Xuất D5 → Xuất D6 → Đóng kết nối → Kết thúc*. Ở mỗi bước kiểm tra, nếu không thỏa quy định thì ghi thông báo lỗi vào D6 và nhảy tới bước Xuất D6.
### 2.3.2. DFD YC1 – Xem requirement từ Jira và lịch sử thay đổi

![DFD YC1 – Xem requirement từ Jira và lịch sử thay đổi](dfd/YC01_DongBoRequirement.svg)

*Biểu mẫu:* BM1 · *Quy định:* QĐ1 · *File:* `docs/dfd/YC01_DongBoRequirement.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Dự án cần đồng bộ (thao tác Đồng bộ ngay); hoặc requirement cần xem, phiên bản cần so sánh. |
| D2 | Từ Jira: các issue thuộc loại JIRA_ISSUE_TYPES của dự án – issue ID, mã, Summary, Description (có mục "Acceptance criteria"), Priority, loại issue, component, trạng thái, thời điểm cập nhật (updated). |
| D3 | Mã Jira của dự án; requirement đã có (theo issue ID) cùng thời điểm cập nhật Jira đã lưu và phiên bản hiện tại; module của dự án. |
| D4 | Requirement mới (BM1, phiên bản 1) hoặc cập nhật; phiên bản mới khi tiêu đề, mô tả hoặc AC đổi; nhật ký đồng bộ; nhật ký hoạt động. |
| D5 | Yêu cầu tìm issue theo loại của dự án gửi Jira REST API, kèm thông tin xác thực đọc từ .env. |
| D6 | Danh sách requirement kèm trạng thái đồng bộ (Bình thường, Thiếu AC, Cần kiểm tra, Đã lưu trữ); chi tiết, lịch sử phiên bản và so sánh trước/sau; hoặc thông báo lỗi. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Đồng bộ: kiểm tra người dùng có vai trò Admin hoặc QA Lead và dự án đã liên kết Jira? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B5: Xuất D5 đến Jira, nhận D2 (lấy hết các trang); lỗi kết nối thì thử lại tối đa 2 lần.
- B6: Với từng issue: nhận diện requirement bằng issue ID; chỉ ghi khi thời điểm cập nhật trên Jira mới hơn bản đã lưu.
- B7: Tách Description: phần trước nhãn "Acceptance criteria" là mô tả, mỗi dòng sau là một AC; đổi Priority về High / Medium / Low.
- B8: Tiêu đề, mô tả hoặc AC đổi thì tạo phiên bản mới, không xóa phiên bản cũ; đổi ưu tiên, trạng thái Jira chỉ cập nhật giá trị hiện tại.
- B9: Requirement không có AC được đánh dấu Thiếu AC.
- B10: Lưu D4 xuống bộ nhớ phụ.
- B11: Xuất D6 cho người dùng.
- B12: Đóng kết nối cơ sở dữ liệu.
- B13: Kết thúc.

### 2.3.3. DFD YC2 – Sinh test case bằng AI

![DFD YC2 – Sinh test case bằng AI](dfd/YC02_SinhTestCaseBangAI.svg)

*Biểu mẫu:* BM2 · *Quy định:* QĐ2 · *File:* `docs/dfd/YC02_SinhTestCaseBangAI.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Requirement cần sinh test case. |
| D2 | Chuỗi JSON danh sách test case do LLM trả về, mỗi test có danh sách AC liên quan (ac_refs). |
| D3 | Nội dung requirement (tiêu đề, mô tả, AC đánh số); trạng thái lưu trữ, Cần kiểm tra; số test hiện có; tham số MAX_TC_PER_STORY, MIN_AC_PER_STORY, AI_MAX_RETRY, AI_TIMEOUT_SEC, AI_CALLS_PER_HOUR; số lần gọi AI của người dùng trong 1 giờ. |
| D4 | Test case mới (nguồn AI, Nháp, phiên bản 1, phiên bản requirement đã liên kết) cùng liên kết AC; nhật ký AI (prompt đã che dữ liệu, kết quả gốc, số lần thử, cờ injection). |
| D5 | Prompt gửi LLM: vai trò QA, quy định QĐ2, requirement ĐÃ CHE dữ liệu nhạy cảm, AC được đánh số. |
| D6 | Danh sách test case Nháp vừa sinh kèm AC liên quan, số test bị bỏ do vượt giới hạn, cảnh báo prompt injection; hoặc thông báo lỗi. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra số lần gọi AI trong 1 giờ < AI_CALLS_PER_HOUR (dùng chung cho YC2, YC15, YC17)? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B5: Kiểm tra requirement chưa lưu trữ, không Cần kiểm tra và có ít nhất MIN_AC_PER_STORY AC? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B6: Tính số test còn được sinh = MAX_TC_PER_STORY − số test hiện có. Kiểm tra số này > 0? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B7: Che dữ liệu nhạy cảm và đánh dấu nếu phát hiện prompt injection; ghép prompt, xuất D5 đến LLM, chờ tối đa AI_TIMEOUT_SEC giây.
- B8: Nhận D2. Nếu sai JSON schema (thiếu ac_refs, sai số bước…) thì gọi lại, tối đa AI_MAX_RETRY lần; quá số lần vẫn sai? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B9: Cắt danh sách theo số test còn được sinh; giữ nguyên bản nháp cũ (không thay thế); đổi ac_refs thành nội dung AC để liên kết.
- B10: Lưu D4 xuống bộ nhớ phụ.
- B11: Xuất D6 cho người dùng.
- B12: Đóng kết nối cơ sở dữ liệu.
- B13: Kết thúc.

### 2.3.4. DFD YC3 – Soạn thảo, gửi duyệt và xem lại test case

![DFD YC3 – Soạn thảo, gửi duyệt và xem lại test case](dfd/YC03_SoanThaoGuiDuyet.svg)

*Biểu mẫu:* BM2 · *Quy định:* QĐ3 · *File:* `docs/dfd/YC03_SoanThaoGuiDuyet.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Nội dung test case (BM2) và các AC liên kết; hoặc test cần gửi duyệt; hoặc test cần Đã xem lại kèm lý do (và AC gán lại); hoặc quyết định cho cờ cấp requirement: Không ảnh hưởng kèm lý do, hoặc danh sách test bị ảnh hưởng. |
| D2 | Không có |
| D3 | Requirement và AC của phiên bản hiện tại; trạng thái, phiên bản, AC đã liên kết, cờ Cần xem lại của test; số test của requirement; lần chạy của test; tham số MAX_TC_PER_STORY. |
| D4 | Test mới hoặc phiên bản mới (Nháp), liên kết AC, phiên bản requirement đã liên kết; trạng thái Chờ duyệt; nhật ký Đã xem lại (người, phiên bản requirement, lý do, thời điểm) và gỡ cờ; lần xét cờ cấp requirement (quyết định, test được chọn) và cờ của các test được chọn; nhật ký hoạt động. |
| D5 | Không có |
| D6 | Thông báo lưu, gửi duyệt, Đã xem lại thành công; hoặc thông báo lỗi vi phạm QĐ2, QĐ3. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Thêm: kiểm tra số test < MAX_TC_PER_STORY, có 1–15 bước và AC thuộc phiên bản hiện tại? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B10.
- B5: Sửa: kiểm tra test không ở trạng thái Chờ duyệt? Sửa test Đã duyệt thì đưa về Nháp; phiên bản test + 1.
- B6: Gửi duyệt: kiểm tra test ở trạng thái Nháp hoặc Bị trả lại, đã liên kết ít nhất 1 AC và mọi AC liên kết thuộc phiên bản hiện tại? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B10.
- B7: Xóa: kiểm tra test Nháp hoặc Bị trả lại và chưa có lần chạy nào? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B10.
- B8: Đã xem lại: kiểm tra test đang có cờ Cần xem lại và có lý do; test liên kết AC đã đổi thì phải gán lại AC từng test? Gỡ cờ, nâng phiên bản requirement đã liên kết lên phiên bản hiện tại. Xét cờ cấp requirement: Không ảnh hưởng (bắt buộc lý do) thì nâng mốc mọi test không còn AC đã đổi; chọn test bị ảnh hưởng thì gắn cờ các test đó; gỡ cờ cấp requirement.
- B9: Lưu D4 xuống bộ nhớ phụ.
- B10: Xuất D6 cho người dùng.
- B11: Đóng kết nối cơ sở dữ liệu.
- B12: Kết thúc.

### 2.3.5. DFD YC4 – Duyệt test case

![DFD YC4 – Duyệt test case](dfd/YC04_DuyetTestCase.svg)

*Biểu mẫu:* BM3 · *Quy định:* QĐ4 · *File:* `docs/dfd/YC04_DuyetTestCase.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Test case, quyết định Duyệt / Trả lại, ghi chú (BM3). |
| D2 | Không có |
| D3 | Trạng thái hiện tại của test; phiên bản hiện tại của requirement; vai trò người duyệt. |
| D4 | Trạng thái mới; khi duyệt: gỡ cờ Cần xem lại và nâng phiên bản requirement đã liên kết; phiếu duyệt; nhật ký hoạt động. |
| D5 | Không có |
| D6 | Thông báo duyệt thành công kèm trạng thái mới, hoặc thông báo lỗi vi phạm QĐ4. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra người duyệt có vai trò QA Lead? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B8.
- B5: Kiểm tra test đang ở trạng thái Chờ duyệt (kể cả bản nháp tạo từ đề xuất AI)? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B8.
- B6: Nếu quyết định là Trả lại: kiểm tra có ghi chú? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B8.
- B7: Lưu D4 xuống bộ nhớ phụ.
- B8: Xuất D6 cho người dùng.
- B9: Đóng kết nối cơ sở dữ liệu.
- B10: Kết thúc.

### 2.3.6. DFD YC5 – Ghi nhận kết quả chạy test

![DFD YC5 – Ghi nhận kết quả chạy test](dfd/YC05_GhiKetQuaChayTest.svg)

*Biểu mẫu:* BM4 · *Quy định:* QĐ5, QĐ18 · *File:* `docs/dfd/YC05_GhiKetQuaChayTest.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Test trong Test Run, kết quả Pass / Fail / Blocked, ghi chú, mã defect, liên kết bằng chứng (BM4). |
| D2 | Không có |
| D3 | Test Run (trạng thái, build, môi trường); test trong đợt (phiên bản cố định, người được giao); phiếu báo sửa đang chờ của test. |
| D4 | Lần chạy: kết quả, phiên bản test đã cố định, ghi chú, mã defect, bằng chứng, người chạy, thời điểm, lần Fail gốc (nếu là kiểm thử lại); trạng thái kiểm thử lại của phiếu báo sửa. |
| D5 | Không có |
| D6 | Thông báo ghi nhận thành công kèm cảnh báo (VD build khác build đã báo sửa), hoặc thông báo lỗi vi phạm QĐ5. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra Test Run đang mở? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B9.
- B5: Kiểm tra người ghi là người được giao hoặc QA Lead? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B9.
- B6: Nếu kết quả là Fail hoặc Blocked: kiểm tra có ghi chú? Bằng chứng (nếu có) là đường dẫn? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B9.
- B7: Nếu test đang chờ kiểm thử lại: gắn lần chạy với lần Fail gốc; Pass → Đã đóng, Fail → Mở lại, Blocked → vẫn chờ; build khác thì cảnh báo.
- B8: Lưu D4 xuống bộ nhớ phụ.
- B9: Xuất D6 cho người dùng.
- B10: Đóng kết nối cơ sở dữ liệu.
- B11: Kết thúc.

### 2.3.7. DFD YC6 – Lập báo cáo kiểm thử

![DFD YC6 – Lập báo cáo kiểm thử](dfd/YC06_LapBaoCao.svg)

*Biểu mẫu:* BM5 · *Quy định:* QĐ6 · *File:* `docs/dfd/YC06_LapBaoCao.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Dự án hoặc Test Run cần xem báo cáo. |
| D2 | Không có |
| D3 | Requirement chưa lưu trữ và AC của phiên bản hiện tại; test Đã duyệt và liên kết AC; các lần chạy; đề xuất AI; nhật ký AI. |
| D4 | Không có |
| D5 | Không có |
| D6 | Báo cáo BM5: tỷ lệ pass, tiến độ thực thi, bao phủ requirement và bao phủ AC, kết quả theo module, xu hướng theo ngày, requirement và AC chưa được bao phủ, requirement Thiếu AC, số test cần xem lại, chờ kiểm thử lại, đề xuất AI, thống kê AI. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Chọn Test Run: lấy lần chạy gần nhất của từng test trong đợt. Chọn dự án: chỉ tính lần chạy của phiên bản hiện tại của test Đã duyệt.
- B5: Tỷ lệ pass = Pass / số test đã chạy (Blocked tính là đã chạy, không tính Pass); tiến độ = số test đã chạy / số test trong phạm vi.
- B6: Bao phủ requirement = số requirement có test Đã duyệt / số requirement có AC (không gồm Thiếu AC); bao phủ AC tương tự theo từng AC.
- B7: Tỷ lệ AI phải sửa = số test nguồn AI có các bước hoặc kết quả mong đợi khác bản AI gốc / số test nguồn AI.
- B8: Xuất D6 cho người dùng.
- B9: Đóng kết nối cơ sở dữ liệu.
- B10: Kết thúc.

### 2.3.8. DFD YC7 – Tra cứu test case

![DFD YC7 – Tra cứu test case](dfd/YC07_TraCuuTestCase.svg)

*Biểu mẫu:* BM6 · *Quy định:* QĐ7 · *File:* `docs/dfd/YC07_TraCuuTestCase.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Điều kiện tra cứu: từ khóa (mã / tiêu đề), dự án, module, trạng thái, độ ưu tiên, loại, nguồn, requirement, Test Suite, Test Run, cần xem lại, cần kiểm thử lại. |
| D2 | Không có |
| D3 | Các test thỏa điều kiện kèm requirement, phiên bản, cờ, suite và lần chạy của phiên bản hiện tại. |
| D4 | Không có |
| D5 | Không có |
| D6 | Danh sách test (BM6) sắp theo requirement mới nhất rồi theo mã test; "Kết quả gần nhất" là Chưa chạy nếu test vừa sửa. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Ghép các điều kiện D1 theo AND thành câu truy vấn có tham số (không nối chuỗi SQL) trước khi đọc D3.
- B5: Kết quả gần nhất chỉ lấy lần chạy của phiên bản hiện tại của test (QĐ6, QĐ7).
- B6: Xuất D6 cho người dùng.
- B7: Đóng kết nối cơ sở dữ liệu.
- B8: Kết thúc.

### 2.3.9. DFD YC8 – Nhận thay đổi requirement từ Jira

![DFD YC8 – Nhận thay đổi requirement từ Jira](dfd/YC08_NhanThayDoiRequirement.svg)

*Biểu mẫu:* BM7 · *Quy định:* QĐ8 · *File:* `docs/dfd/YC08_NhanThayDoiRequirement.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Thao tác Đồng bộ ngay; hoặc quyết định Lưu trữ / Giữ lại cho requirement Cần kiểm tra. |
| D2 | Từ Jira: sự kiện webhook kèm mã bí mật, hoặc lượt đồng bộ định kỳ; nội dung issue lấy lại qua REST API; kết quả hỏi lại từng issue ID. |
| D3 | JIRA_WEBHOOK_SECRET, JIRA_SYNC_MINUTES, JIRA_ISSUE_TYPES; requirement đã lưu (issue ID, thời điểm cập nhật Jira, nội dung, phiên bản); test và AC liên kết của requirement. |
| D4 | Phiên bản requirement mới; cờ Cần xem lại của test (lý do AC đổi / AC bị bỏ); cờ cấp requirement khi tiêu đề, mô tả đổi (kèm phiên bản đầu tiên chưa xét); cờ Cần kiểm tra kèm lý do; quyết định Lưu trữ / Giữ lại; nhật ký đồng bộ (nguồn, thời điểm, kết quả, lỗi); nhật ký hoạt động. |
| D5 | Yêu cầu đọc issue qua Jira REST API (không dùng dữ liệu trong webhook); hỏi lại theo issue ID với requirement biến mất. |
| D6 | Kết quả đồng bộ (BM7): số requirement cập nhật, phiên bản mới, test bị gắn cờ, Cần kiểm tra; trạng thái và lỗi lần đồng bộ gần nhất; hoặc thông báo lỗi. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Nhận D2 từ thiết bị nhập.
- B3: Kết nối cơ sở dữ liệu.
- B4: Đọc D3 từ bộ nhớ phụ.
- B5: Webhook: kiểm tra đúng mã bí mật JIRA_WEBHOOK_SECRET và dự án đã được thêm vào hệ thống? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B13.
- B6: Xuất D5, nhận D2 qua Jira API; lỗi thì thử lại tối đa 2 lần, vẫn lỗi thì ghi nhật ký đồng bộ thất bại và không thay đổi dữ liệu.
- B7: Với từng issue: chỉ ghi khi bản Jira mới hơn (hoặc cùng thời điểm nhưng nội dung đọc ra khác); nội dung đổi thì tạo phiên bản mới (như YC1).
- B8: AC đổi hoặc bị bỏ: gắn cờ Cần xem lại cho test liên kết với AC đó. Tiêu đề hoặc mô tả đổi thật sự (không chỉ khác khoảng trắng, dấu câu, hoa/thường): gắn **một cờ cấp requirement** để QA Lead xét một lần (YC3), không gắn cờ từng test.
- B9: Requirement không còn trong kết quả (danh sách khác rỗng): hỏi Jira theo issue ID; 404 → "Jira báo không tìm thấy", khác loại → "Không còn thuộc loại được đồng bộ"; gắn cờ Cần kiểm tra, không tự lưu trữ.
- B10: Requirement Cần kiểm tra hoặc đã lưu trữ xuất hiện lại trên Jira thì tự gỡ cờ, tự hiện lại.
- B11: Quyết định: kiểm tra người dùng là Admin hoặc QA Lead và requirement đang Cần kiểm tra? Lưu trữ → ẩn requirement, giữ test; Giữ lại → chỉ ghi nhận, cờ vẫn giữ.
- B12: Lưu D4 xuống bộ nhớ phụ.
- B13: Xuất D6 cho người dùng.
- B14: Đóng kết nối cơ sở dữ liệu.
- B15: Kết thúc.

### 2.3.10. DFD YC9 – Xuất dữ liệu test case

![DFD YC9 – Xuất dữ liệu test case](dfd/YC09_XuatTestCase.svg)

*Biểu mẫu:* BM8 · *Quy định:* QĐ9 · *File:* `docs/dfd/YC09_XuatTestCase.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Điều kiện lọc đang chọn ở màn hình tra cứu (như YC7). |
| D2 | Không có |
| D3 | Các test thỏa điều kiện kèm AC liên kết, suite, Test Run, phiên bản, cờ, kết quả gần nhất. |
| D4 | Nhật ký hoạt động (lần xuất). |
| D5 | File testcases.xlsx: mỗi test một dòng theo các cột của BM2 cùng kết quả gần nhất, requirement Jira, Test Suite, Test Run, phiên bản, cờ cần xem lại (BM8); dòng tiêu đề tô màu. |
| D6 | Trình duyệt tải file về, hoặc thông báo lỗi. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Ghi từng test thành một dòng Excel; các bước và AC xuống dòng trong ô.
- B5: Lưu D4 xuống bộ nhớ phụ.
- B6: Xuất D5 ra thiết bị xuất.
- B7: Xuất D6 cho người dùng.
- B8: Đóng kết nối cơ sở dữ liệu.
- B9: Kết thúc.

### 2.3.11. DFD YC10 – Thay đổi quy định hệ thống

![DFD YC10 – Thay đổi quy định hệ thống](dfd/YC10_ThayDoiQuyDinh.svg)

*Biểu mẫu:* BM9 · *Quy định:* QĐ10 · *File:* `docs/dfd/YC10_ThayDoiQuyDinh.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Tham số cần thay đổi, giá trị mới. |
| D2 | Không có |
| D3 | Giá trị hiện tại và miền giá trị cho phép của tham số; vai trò người sửa. |
| D4 | Giá trị mới, người sửa, thời điểm sửa; nhật ký hoạt động. |
| D5 | Không có |
| D6 | Thông báo thay đổi thành công (giá trị cũ → mới), hoặc thông báo giá trị ngoài miền cho phép. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra người sửa có vai trò Admin hoặc QA Lead? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B8.
- B5: Kiểm tra tham số thuộc BM9 (độ ưu tiên, nhãn "Acceptance criteria" và cấu hình Jira không sửa được trên giao diện)? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B8.
- B6: Kiểm tra giá trị mới là số nguyên thuộc miền giá trị cho phép (QĐ10)? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B8.
- B7: Lưu D4 xuống bộ nhớ phụ.
- B8: Xuất D6 cho người dùng.
- B9: Đóng kết nối cơ sở dữ liệu.
- B10: Kết thúc.

### 2.3.12. DFD YC11 – Quản lý người dùng

![DFD YC11 – Quản lý người dùng](dfd/YC11_QuanLyNguoiDung.svg)

*Biểu mẫu:* BM10 · *Quy định:* QĐ11 · *File:* `docs/dfd/YC11_QuanLyNguoiDung.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Thông tin tài khoản (BM10): tên đăng nhập, họ tên, email, vai trò, mật khẩu; thao tác thêm, cập nhật, đổi vai trò, khóa / mở khóa. |
| D2 | Không có |
| D3 | Danh sách tên đăng nhập đã có; tài khoản đang đăng nhập. |
| D4 | Tài khoản (mật khẩu ĐÃ BĂM bcrypt); nhật ký hoạt động. |
| D5 | Không có |
| D6 | Thông báo lưu thành công (không chứa mật khẩu băm), hoặc thông báo lỗi vi phạm QĐ11. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra người thực hiện có vai trò Admin? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B9.
- B5: Kiểm tra tên đăng nhập 3–30 ký tự a-z 0-9 _ . và không trùng; mật khẩu ≥ 8 ký tự? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B9.
- B6: Kiểm tra Admin không tự khóa hoặc tự hạ quyền chính mình? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B9.
- B7: Băm mật khẩu bằng bcrypt.
- B8: Lưu D4 xuống bộ nhớ phụ.
- B9: Xuất D6 cho người dùng.
- B10: Đóng kết nối cơ sở dữ liệu.
- B11: Kết thúc.

### 2.3.13. DFD YC12 – Đồng bộ dự án từ Jira

![DFD YC12 – Đồng bộ dự án từ Jira](dfd/YC12_DongBoDuAnJira.svg)

*Biểu mẫu:* BM11 · *Quy định:* QĐ12 · *File:* `docs/dfd/YC12_DongBoDuAnJira.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Thao tác Kiểm tra kết nối, hoặc mã dự án trên Jira cần thêm, hoặc thao tác Đồng bộ lại (BM11). |
| D2 | Từ Jira: kết quả xác thực; tên, mô tả dự án; component (module); thành viên (tên, email). |
| D3 | Mã dự án đã có; tài khoản đang hoạt động (email, họ tên) để gán thành viên. |
| D4 | Dự án (mã, tên, mô tả, mã Jira, thời điểm đồng bộ), module, thành viên dự án; requirement của dự án (như YC1); nhật ký hoạt động. |
| D5 | Yêu cầu gửi Jira REST API kèm thông tin xác thực đọc từ .env. |
| D6 | Kết quả kiểm tra kết nối; hoặc dự án vừa thêm kèm số module, số thành viên, thành viên chưa có tài khoản; hoặc thông báo lỗi. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra quyền: kiểm tra kết nối chỉ Admin; thêm dự án, đồng bộ lại: Admin hoặc QA Lead? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B5: Kiểm tra kết nối: xuất D5, nhận D2; nếu chỉ kiểm tra kết nối thì chuyển tới bước Xuất D6.
- B6: Kiểm tra mã dự án 2–10 ký tự in hoa hoặc số, bắt đầu bằng chữ cái và chưa có trong hệ thống? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B7: Xuất D5 (lấy dự án, component, thành viên) đến Jira, nhận D2. Kiểm tra dự án có trên Jira? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B8: Gán thành viên theo email trùng; Jira ẩn email thì so họ tên, nhiều tài khoản trùng họ tên thì không gán. Thành viên chỉ để hiển thị và phân công, không cấp quyền.
- B9: Đồng bộ requirement của dự án vừa thêm (YC1).
- B10: Lưu D4 xuống bộ nhớ phụ.
- B11: Xuất D6 cho người dùng.
- B12: Đóng kết nối cơ sở dữ liệu.
- B13: Kết thúc.

### 2.3.14. DFD YC13 – Quản lý Test Suite

![DFD YC13 – Quản lý Test Suite](dfd/YC13_QuanLyTestSuite.svg)

*Biểu mẫu:* BM12 · *Quy định:* QĐ13 · *File:* `docs/dfd/YC13_QuanLyTestSuite.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Thông tin suite (dự án, tên, mô tả); thao tác tạo, sửa, xóa; test cần thêm hoặc bớt. |
| D2 | Không có |
| D3 | Tên các suite của dự án; dự án của các test cần thêm. |
| D4 | Suite (tên, mô tả, người tạo, ngày tạo); danh sách test của suite; nhật ký hoạt động. |
| D5 | Không có |
| D6 | Suite sau khi lưu kèm danh sách test; hoặc thông báo lỗi vi phạm QĐ13. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra người dùng có vai trò QA Lead hoặc Tester? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B9.
- B5: Kiểm tra tên suite 3–100 ký tự và không trùng tên suite khác trong dự án? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B9.
- B6: Thêm test: kiểm tra test cùng dự án với suite? (một test thuộc được nhiều suite)
- B7: Xóa suite: chỉ xóa suite và danh sách thuộc suite, không xóa test.
- B8: Lưu D4 xuống bộ nhớ phụ.
- B9: Xuất D6 cho người dùng.
- B10: Đóng kết nối cơ sở dữ liệu.
- B11: Kết thúc.

### 2.3.15. DFD YC14 – Lập Test Run và phân công

![DFD YC14 – Lập Test Run và phân công](dfd/YC14_LapTestRun.svg)

*Biểu mẫu:* BM13 · *Quy định:* QĐ14 · *File:* `docs/dfd/YC14_LapTestRun.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Thông tin đợt (BM13): dự án, tên, loại, build, môi trường, hạn; suite hoặc test được chọn; người được giao; hoặc thao tác sửa đợt, thêm/bỏ test, phân công lại, đóng đợt (kèm xác nhận). |
| D2 | Không có |
| D3 | Trạng thái, phiên bản, cờ của test; trạng thái lưu trữ, Cần kiểm tra của requirement; vai trò người được giao; các lần chạy đã có trong đợt. |
| D4 | Test Run; các test trong đợt với phiên bản cố định và người được giao; build, môi trường mới; trạng thái Đã đóng; nhật ký hoạt động. |
| D5 | Không có |
| D6 | Đợt vừa lập kèm danh sách test bị bỏ qua và lý do; tiến độ, cảnh báo (test có phiên bản mới, requirement đổi); hoặc thông báo lỗi vi phạm QĐ14. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra người dùng có vai trò QA Lead và đã nhập build, môi trường? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B12.
- B5: Kiểm tra người được giao là QA Lead hoặc Tester? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B12.
- B6: Với từng test: kiểm tra điều kiện chạy – Đã duyệt, không có cờ Cần xem lại, requirement không lưu trữ hoặc Cần kiểm tra. Test không đủ điều kiện bị bỏ qua kèm lý do. Kiểm tra còn ít nhất 1 test đủ điều kiện? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B12.
- B7: Cố định phiên bản hiện tại của từng test khi đưa vào đợt.
- B8: Sửa build hoặc môi trường: kiểm tra đợt chưa có kết quả nào? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B12.
- B9: Bỏ test khỏi đợt: kiểm tra test chưa có kết quả trong đợt? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B12.
- B10: Đóng đợt: còn test chưa chạy thì kiểm tra người dùng đã xác nhận? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B12.
- B11: Lưu D4 xuống bộ nhớ phụ.
- B12: Xuất D6 cho người dùng.
- B13: Đóng kết nối cơ sở dữ liệu.
- B14: Kết thúc.

### 2.3.16. DFD YC15 – AI phân tích ảnh hưởng

![DFD YC15 – AI phân tích ảnh hưởng](dfd/YC15_PhanTichAnhHuong.svg)

*Biểu mẫu:* BM14 · *Quy định:* QĐ15 · *File:* `docs/dfd/YC15_PhanTichAnhHuong.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Requirement đã đổi cần phân tích (có thể chọn Phân tích lại để thay kết quả cũ); hoặc một test đang có cờ cần phân tích riêng. |
| D2 | Chuỗi JSON danh sách đề xuất: loại, test liên quan, phần thay đổi nguồn (AC / tiêu đề / mô tả), lý do, nội dung test đề xuất. |
| D3 | Các phiên bản requirement; test của requirement kèm AC liên kết và phiên bản requirement đã liên kết; đề xuất đang chờ và đề xuất đã chấp nhận ở phiên bản hiện tại; tham số AI; số lần gọi AI của người dùng trong 1 giờ. |
| D4 | Lần phân tích (mốc so, phiên bản hiện tại, test được phân tích riêng nếu có); các đề xuất (trạng thái Chờ xử lý, phiên bản requirement và test lúc phân tích); nhật ký AI. |
| D5 | Prompt gửi LLM: hai phiên bản requirement và các test, ĐÃ CHE dữ liệu nhạy cảm; quy tắc chỉ xét thay đổi sau phiên bản test đã liên kết. |
| D6 | Danh sách đề xuất (BM14); hoặc thông báo lỗi (requirement chỉ có 1 phiên bản, mọi test đã được xem lại, còn đề xuất chờ xử lý, hết hạn mức AI, AI lỗi). |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra số lần gọi AI trong 1 giờ < AI_CALLS_PER_HOUR? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B5: Kiểm tra requirement chưa lưu trữ và có ít nhất 2 phiên bản? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B6: Xác định mốc so = phiên bản cũ nhất mà các test đã liên kết (chưa có test thì phiên bản liền trước). Kiểm tra mốc so cũ hơn phiên bản hiện tại? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B7: Phân tích cả requirement: kiểm tra không còn đề xuất chờ xử lý từ lần phân tích cả requirement ở phiên bản hiện tại (trừ khi chọn Phân tích lại)? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11. Phân tích riêng: kiểm tra test đang có cờ, chưa có đề xuất chờ và chưa chấp nhận đề xuất ở phiên bản hiện tại? Với từng test, tính các thay đổi xảy ra sau phiên bản mà test đó đã liên kết, kể cả AC của chính test đã bị bỏ/sửa.
- B8: Che dữ liệu, xuất D5 đến LLM, nhận D2; sai schema thì gọi lại tối đa AI_MAX_RETRY lần; quá số lần vẫn sai? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B9: Bỏ đề xuất trỏ tới test không thuộc requirement, đề xuất cho test đã được xử lý (phân tích riêng, đã chấp nhận) và – khi phân tích riêng – đề xuất cho test khác; mỗi đề xuất phải có loại, lý do và phần thay đổi nguồn (AC bị bỏ mà AI để trống thì lấy AC cũ của test). Phân tích lại thì chuyển đề xuất chờ cũ sang Lỗi thời. Phân tích không tự đổi test.
- B10: Lưu D4 xuống bộ nhớ phụ.
- B11: Xuất D6 cho người dùng.
- B12: Đóng kết nối cơ sở dữ liệu.
- B13: Kết thúc.

### 2.3.17. DFD YC16 – Rà soát và áp dụng đề xuất AI

![DFD YC16 – Rà soát và áp dụng đề xuất AI](dfd/YC16_RaSoatDeXuat.svg)

*Biểu mẫu:* BM15 · *Quy định:* QĐ16 · *File:* `docs/dfd/YC16_RaSoatDeXuat.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Một hoặc nhiều đề xuất được chọn, quyết định Chấp nhận / Từ chối, ghi chú (BM15); hoặc yêu cầu Đề xuất lại một đề xuất. |
| D2 | Khi Đề xuất lại: chuỗi JSON đề xuất mới của LLM cho đúng mục đang xem lại. |
| D3 | Đề xuất (loại, test liên quan, nội dung đề xuất, phiên bản requirement và test lúc phân tích); phiên bản hiện tại của requirement và test; số test của requirement; bộ regression đang lập của cùng thay đổi. |
| D4 | Trạng thái đề xuất (Đã chấp nhận / Đã từ chối / Lỗi thời), người quyết định, ngày, ghi chú; bản nháp test mới hoặc phiên bản Nháp mới ghi mã đề xuất; test thêm vào bộ regression; đề xuất lại (cùng nhóm với đề xuất gốc); các bản khác cùng nhóm chuyển Lỗi thời; nhật ký AI, nhật ký hoạt động. |
| D5 | Khi Đề xuất lại: prompt gửi LLM gồm hai phiên bản requirement, các test và đề xuất cũ, ĐÃ CHE dữ liệu nhạy cảm. |
| D6 | Đề xuất sau khi quyết định kèm test nháp vừa tạo (phải qua duyệt YC4); hoặc thông báo lỗi (Lỗi thời, thiếu ghi chú, vượt giới hạn test). |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra người quyết định có vai trò QA Lead và đề xuất đang Chờ xử lý? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B10.
- B5: Từ chối: kiểm tra có ghi chú? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B10.
- B6: Chấp nhận: kiểm tra phiên bản requirement và test chưa đổi so với lúc phân tích? Đã đổi thì chuyển đề xuất sang Lỗi thời.
- B7: Cần sửa: sửa test theo đề xuất, test về Nháp như khi sửa thủ công; AC cũ đã bị sửa thì nối liên kết sang AC mới gần giống nhất. Còn thiếu: kiểm tra số test < MAX_TC_PER_STORY? Tạo test nháp nguồn AI. Các bản đề xuất khác cùng nhóm đề xuất lại chuyển Lỗi thời.
- B8: Nên chạy lại: thêm test vào bộ regression của cùng thay đổi (chưa có bộ thì tạo bộ). Cần làm rõ: chỉ ghi nhận để trao đổi với PO/BA. Nhiều đề xuất: lặp B4–B8 cho từng đề xuất, đề xuất lỗi được báo riêng. Đề xuất lại: kiểm tra đề xuất đang chờ và requirement chưa đổi; gọi AI (che dữ liệu, schema) chỉ cho đúng test/AC của đề xuất; lưu đề xuất mới cùng nhóm.
- B9: Lưu D4 xuống bộ nhớ phụ.
- B10: Xuất D6 cho người dùng.
- B11: Đóng kết nối cơ sở dữ liệu.
- B12: Kết thúc.

### 2.3.18. DFD YC17 – AI đề xuất bộ regression

![DFD YC17 – AI đề xuất bộ regression](dfd/YC17_DeXuatRegression.svg)

*Biểu mẫu:* BM16 · *Quy định:* QĐ17 · *File:* `docs/dfd/YC17_DeXuatRegression.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Requirement đã đổi; test cần thêm, bỏ (kèm lý do); thao tác xác nhận kèm tên đợt, build, môi trường, người được giao. |
| D2 | Chuỗi JSON: mức ưu tiên và lý do cho từng test, các test gợi ý thêm. |
| D3 | Hai phiên bản requirement của thay đổi; test liên kết với AC đã đổi và test được chọn khi xét cờ cấp requirement; trạng thái cờ cấp requirement; test đã duyệt khác của dự án; điều kiện chạy của từng test. |
| D4 | Bộ regression (Nháp / Đã xác nhận) và từng test: ưu tiên, lý do, nguồn, bắt buộc, đã bỏ, lý do bỏ; Test Run loại Regression khi xác nhận; nhật ký AI. |
| D5 | Prompt gửi LLM: requirement hiện tại, các test bắt buộc và test ứng viên, ĐÃ CHE dữ liệu nhạy cảm. |
| D6 | Bộ regression (BM16) kèm danh sách test chưa đủ điều kiện chạy; Test Run vừa tạo; hoặc thông báo lỗi vi phạm QĐ17. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Lập bộ: kiểm tra số lần gọi AI trong 1 giờ < AI_CALLS_PER_HOUR và requirement có thay đổi chưa có bộ regression được xác nhận? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B5: Lấy phần bắt buộc: test liên kết với AC đã đổi; tiêu đề hoặc mô tả đổi thì các test đã được chọn khi xét cờ cấp requirement (hoặc đang có cờ do tiêu đề/mô tả đổi).
- B6: Xuất D5 đến LLM, nhận D2 (xếp ưu tiên, gợi ý thêm). Không gọi được AI thì vẫn đưa ra danh sách test liên kết.
- B7: Bỏ test thuộc phần bắt buộc: kiểm tra có lý do? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B8: Xác nhận: kiểm tra người dùng là QA Lead và không còn test chưa đủ điều kiện chạy trong bộ (QĐ14) và cờ cấp requirement đã được xét? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B11.
- B9: Tạo Test Run loại Regression theo YC14 với các test còn trong bộ.
- B10: Lưu D4 xuống bộ nhớ phụ.
- B11: Xuất D6 cho người dùng.
- B12: Đóng kết nối cơ sở dữ liệu.
- B13: Kết thúc.

### 2.3.19. DFD YC18 – Báo đã sửa lỗi và kiểm thử lại

![DFD YC18 – Báo đã sửa lỗi và kiểm thử lại](dfd/YC18_BaoSuaLoiKiemThuLai.svg)

*Biểu mẫu:* BM17 · *Quy định:* QĐ18 · *File:* `docs/dfd/YC18_BaoSuaLoiKiemThuLai.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Lần chạy Fail được chọn, bản build đã sửa, ghi chú cho Tester (BM17); hoặc các phiếu chờ kiểm thử lại cần lập đợt, môi trường. |
| D2 | Không có |
| D3 | Kết quả của lần chạy; lần chạy gần nhất của test trong cùng Test Run; phiếu báo sửa đã có; Test Run chứa lần Fail (trạng thái, build). |
| D4 | Phiếu báo sửa (build, ghi chú, người báo, thời điểm, trạng thái Chờ kiểm thử lại); đợt Kiểm thử lại (theo YC14); nhật ký hoạt động. |
| D5 | Không có |
| D6 | Thông báo đã báo sửa và cách kiểm thử lại (chạy ngay trong đợt cũ nếu đợt còn mở và trùng build, ngược lại lập đợt Kiểm thử lại); hoặc thông báo lỗi vi phạm QĐ18. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra người báo có vai trò Developer và đã nhập build (1–50 ký tự)? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B9.
- B5: Kiểm tra lần chạy có kết quả Fail và là lần chạy gần nhất của test trong cùng Test Run? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B9.
- B6: Kiểm tra lần chạy chưa được báo sửa? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B9.
- B7: Lập đợt Kiểm thử lại: kiểm tra người dùng là QA Lead; build của đợt là build đã sửa. Kết quả chạy lại cập nhật phiếu ở YC5.
- B8: Lưu D4 xuống bộ nhớ phụ.
- B9: Xuất D6 cho người dùng.
- B10: Đóng kết nối cơ sở dữ liệu.
- B11: Kết thúc.

### 2.3.20. DFD phần mở rộng ngoài MVP

YC19 (sinh và chạy kịch bản Playwright) và YC20 (theo dõi sprint) không thuộc 18 yêu cầu MVP, bật bằng cờ `SCRIPT_ENABLED`, `SPRINT_ENABLED`. YC19 đã được cài đặt đầy đủ trong bản hiện tại (chạy trong Test Run, chạy thử, chạy cả đợt).

#### 2.3.20.1. DFD YC19 – Sinh và chạy script kiểm thử tự động (mở rộng)

![DFD YC19 – Sinh và chạy script kiểm thử tự động (mở rộng)](dfd/YC19_SinhVaChayScript.svg)

*Biểu mẫu:* BM18 · *Quy định:* QĐ19 · *File:* `docs/dfd/YC19_SinhVaChayScript.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Test case; yêu cầu sinh, sửa, chạy thử kịch bản; hoặc test trong Test Run (một test hoặc cả đợt) để chạy chính thức và ghi kết quả. |
| D2 | Từ LLM: mã script Playwright. Từ Playwright Worker: báo cáo chạy (JSON), log, ảnh chụp lỗi. |
| D3 | Test Đã duyệt và phiên bản, URL ứng dụng của dự án, kịch bản đang lưu và phiên bản test đã dùng để sinh; dòng của test trong đợt, người được giao; tham số RUN_TIMEOUT_SEC, AI_MAX_RETRY. |
| D4 | Kịch bản kèm phiên bản test đã dùng; lần chạy hình thức Tự động trong Test Run (kết quả, thời gian, log, ảnh lỗi) – chạy thử không ghi; nhật ký AI. |
| D5 | Đến LLM: prompt đã che dữ liệu (không có mật khẩu tài khoản test). Đến Playwright Worker: kịch bản đã qua kiểm tra tĩnh, tài khoản test lấy từ automation/.env. |
| D6 | Mã script, kết quả Pass / Fail, log, ảnh chụp lỗi; hoặc thông báo lỗi vi phạm QĐ19. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra bật cờ SCRIPT_ENABLED và test ở trạng thái Đã duyệt? Chạy: kịch bản được sinh từ đúng phiên bản test hiện tại (không lỗi thời)? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B10.
- B5: Sinh script: xuất D5 (prompt) đến Dịch vụ LLM, nhận D2 (mã script).
- B6: Kiểm tra tĩnh kịch bản: chỉ require @playwright/test và file tài khoản test, không truy cập process.env, không eval? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B10.
- B7: Chạy thử: xuất D5 đến Playwright Worker, trả kết quả, không ghi. Chạy chính thức: kiểm tra đợt đang mở, test thuộc đợt, người chạy là người được giao hoặc QA Lead (trước khi chạy)? Xuất D5 đến Playwright Worker, chờ tối đa RUN_TIMEOUT_SEC giây.
- B8: Xác định kết quả Pass / Fail và ghi như YC5 (chỉ chạy chính thức); đợt cố định phiên bản test cũ hơn kịch bản thì thêm cảnh báo.
- B9: Lưu D4 xuống bộ nhớ phụ.
- B10: Xuất D6 cho người dùng.
- B11: Đóng kết nối cơ sở dữ liệu.
- B12: Kết thúc.

#### 2.3.20.2. DFD YC20 – Theo dõi sprint (mở rộng)

![DFD YC20 – Theo dõi sprint (mở rộng)](dfd/YC20_TheoDoiSprint.svg)

*Biểu mẫu:* BM19 · *Quy định:* QĐ20 · *File:* `docs/dfd/YC20_TheoDoiSprint.drawio`

| Luồng | Mô tả |
|---|---|
| D1 | Dự án và sprint cần xem. |
| D2 | Từ Jira (khi đồng bộ): các sprint của board dự án – tên, mục tiêu, ngày bắt đầu, ngày kết thúc, trạng thái. |
| D3 | Sprint đã đồng bộ; tham số SPRINT_MAX_DAYS; requirement của sprint, test Đã duyệt và kết quả chạy gần nhất. |
| D4 | Sprint mới hoặc cập nhật (BM19). |
| D5 | Không có |
| D6 | Bảng sprint theo trạng thái DoD, story point cam kết / hoàn thành (velocity), burndown; cảnh báo sprint chưa có ngày hoặc quá dài. |

**Thuật toán:**

- B1: Nhận D1 từ người dùng.
- B2: Kết nối cơ sở dữ liệu.
- B3: Đọc D3 từ bộ nhớ phụ.
- B4: Kiểm tra bật cờ SPRINT_ENABLED? Nếu không thỏa: ghi thông báo lỗi vào D6, chuyển tới B8.
- B5: Khi đồng bộ: bỏ qua sprint chưa có ngày (ghi cảnh báo); sprint dài hơn SPRINT_MAX_DAYS thì ghi cảnh báo.
- B6: Requirement đạt DoD: có ≥ 1 test Đã duyệt và mọi test Đã duyệt có lần chạy gần nhất là Pass; velocity = tổng story point đạt DoD.
- B7: Lưu D4 xuống bộ nhớ phụ.
- B8: Xuất D6 cho người dùng.
- B9: Đóng kết nối cơ sở dữ liệu.
- B10: Kết thúc.

### 2.3.21. Sơ đồ phối hợp giữa các công việc

![Sơ đồ phối hợp giữa các công việc](dfd/PhoiHop_CacCongViec.svg)

*File:* `docs/dfd/PhoiHop_CacCongViec.drawio`. Mỗi mũi tên là **thông tin** do công việc trước tạo ra (ghi xuống bộ nhớ phụ ở D4) và công việc sau sử dụng (đọc lên ở D3).

| Công việc trước | Thông tin chuyển giao | Công việc sau |
|---|---|---|
| YC1 – Đồng bộ requirement | requirement, AC | YC2 – Sinh test case bằng AI |
| YC8 – Nhận thay đổi requirement | test bị gắn cờ Cần xem lại | YC3 – Soạn thảo, xem lại test |
| YC8 – Nhận thay đổi requirement | phiên bản requirement mới | YC15 – Phân tích ảnh hưởng |
| YC15 – Phân tích ảnh hưởng | đề xuất AI | YC16 – Rà soát đề xuất AI |
| YC16 – Rà soát đề xuất AI | test nháp từ đề xuất | YC3 – Soạn thảo, xem lại test |
| YC16 – Rà soát đề xuất AI | test Nên chạy lại | YC17 – Bộ regression |
| YC2 – Sinh test case bằng AI | test case Nháp | YC3 – Soạn thảo, xem lại test |
| YC3 – Soạn thảo, xem lại test | test Chờ duyệt | YC4 – Duyệt test case |
| YC4 – Duyệt test case | test Bị trả lại + ghi chú | YC3 – Soạn thảo, xem lại test |
| YC4 – Duyệt test case | test Đã duyệt | YC14 – Lập Test Run |
| YC13 – Quản lý Test Suite | Test Suite | YC14 – Lập Test Run |
| YC17 – Bộ regression | bộ regression đã xác nhận | YC14 – Lập Test Run |
| YC14 – Lập Test Run | test trong đợt, người được giao | YC5 – Ghi nhận kết quả |
| YC5 – Ghi nhận kết quả | lần chạy Fail | YC18 – Báo sửa lỗi |
| YC18 – Báo sửa lỗi | phiếu chờ kiểm thử lại | YC5 – Ghi nhận kết quả |
| YC5 – Ghi nhận kết quả | kết quả chạy | YC6 – Lập báo cáo |
| YC5 – Ghi nhận kết quả | kết quả gần nhất | YC7 – Tra cứu test case |
| YC7 – Tra cứu test case | danh sách đang lọc | YC9 – Xuất test case |
| YC12 – Đồng bộ dự án từ Jira | dự án, module, thành viên | Mọi công việc |
| YC11 – Quản lý người dùng | tài khoản, vai trò | Mọi công việc |
| YC10 – Thay đổi quy định | tham số quy định | Mọi công việc |

<!-- DFD:END -->
