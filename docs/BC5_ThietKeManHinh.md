# Chương 5: Thiết kế màn hình

> Giao diện là ứng dụng một trang (SPA) chạy trên trình duyệt, tiếng Việt, menu và nút thao tác hiện theo quyền của vai trò (backend vẫn kiểm tra lại). Ảnh trong chương được chụp tự động bằng Playwright trên bản hiện tại, dùng Jira giả lập và AI giả lập (MockProvider), tài khoản mẫu.

## 5.1. Sơ đồ liên kết màn hình

![Sơ đồ liên kết màn hình](sodo/LuongManHinh.svg)

*File gốc:* `docs/sodo/LuongManHinh.drawio` (mở bằng draw.io để sửa).

Sau khi đăng nhập (MH01), người dùng vào *Tổng quan & báo cáo* (MH02) và đi tới các màn hình nghiệp vụ qua menu bên trái; ô **Dự án** ở thanh trên lọc dữ liệu của mọi màn hình. Mọi đường đều dẫn tới *Chi tiết ca kiểm thử* (MH05, dạng hộp thoại). Luồng chính khi requirement đổi trên Jira:

**MH03 Yêu cầu → MH04 Chi tiết yêu cầu** (so sánh phiên bản, xét cờ cấp requirement, Phân tích ảnh hưởng) **→ MH11 Đề xuất AI** (chấp nhận, từ chối, đề xuất lại) **→ MH12 Bộ hồi quy** (xác nhận) **→ MH10 Chi tiết đợt kiểm thử** (ghi kết quả, chạy kịch bản) **→ MH13 Sửa lỗi & kiểm thử lại**.

Nhóm quản trị (MH14–MH18) chỉ hiện với vai trò có quyền. Màn hình Sprint và tab Kịch bản chỉ hiện khi bật cờ mở rộng `SPRINT_ENABLED`, `SCRIPT_ENABLED`.

## 5.2. Danh sách các màn hình

| STT | Mã | Tên màn hình (trên menu) | Vai trò dùng | Chức năng chính | Yêu cầu |
|---|---|---|---|---|---|
| 1 | MH01 | Đăng nhập | Tất cả | Đăng nhập, nút điền nhanh tài khoản mẫu | Bảo mật |
| 2 | MH02 | Tổng quan & báo cáo | Tất cả | Phạm vi dự án hoặc đợt; tỷ lệ đạt, tiến độ, bao phủ yêu cầu và tiêu chí; biểu đồ; thống kê AI | YC6 |
| 3 | MH03 | Yêu cầu (Jira) | Tất cả | Danh sách theo trạng thái (Đang hiệu lực, Bình thường, Thiếu tiêu chí, Cần kiểm tra, Đã lưu trữ); tìm kiếm; Đồng bộ ngay | YC1, YC8 |
| 4 | MH04 | Chi tiết yêu cầu | Tất cả | Mô tả, tiêu chí, lịch sử và so sánh phiên bản; cờ cấp requirement; Sinh ca kiểm thử bằng AI, Phân tích ảnh hưởng, Tạo bộ hồi quy; Đã xem lại; Lưu trữ / Giữ lại | YC1–YC3, YC8, YC15, YC17 |
| 5 | MH05 | Chi tiết ca kiểm thử (hộp thoại) | Tất cả | Nội dung, tiêu chí liên kết, sửa, gửi duyệt, duyệt; lịch sử phiên bản, phiếu duyệt, lần chạy; AI phân tích riêng; tab Kịch bản | YC3, YC4, YC15, YC19 |
| 6 | MH06 | Ca kiểm thử | Tất cả | Tra cứu theo bộ lọc BM6, xuất Excel | YC7, YC9 |
| 7 | MH07 | Duyệt ca kiểm thử | Trưởng nhóm QA | Hàng đợi chờ duyệt, nguồn (thủ công, AI, đề xuất AI), duyệt hàng loạt | YC4 |
| 8 | MH08 | Bộ kiểm thử | Kiểm thử viên, Trưởng nhóm QA | Tạo, sửa, xóa bộ; thêm, bớt ca kiểm thử | YC13 |
| 9 | MH09 | Đợt kiểm thử | Tất cả (lập: Trưởng nhóm QA) | Danh sách đợt, loại, tiến độ; Lập đợt kiểm thử từ bộ hoặc từng ca | YC14 |
| 10 | MH10 | Chi tiết đợt kiểm thử | Tất cả | Bản dựng, môi trường (khóa khi có kết quả), phiên bản chạy, người được giao, kết quả, cảnh báo; Ghi kết quả; Chạy kịch bản; Đóng đợt | YC5, YC14, YC19 |
| 11 | MH11 | Đề xuất AI | Kiểm thử viên xem, Trưởng nhóm QA quyết định | Tab theo trạng thái; nội dung trước/sau, lý do, phần thay đổi nguồn; Chấp nhận, Từ chối, Đề xuất lại; xử lý cả nhóm Nên chạy lại | YC15, YC16 |
| 12 | MH12 | Bộ hồi quy | Kiểm thử viên xem, Trưởng nhóm QA xác nhận | Phần bắt buộc, AI gợi ý, ưu tiên và lý do; ca chưa đủ điều kiện; thêm, bớt; xác nhận tạo đợt | YC17 |
| 13 | MH13 | Sửa lỗi & kiểm thử lại | Tất cả (báo sửa: Lập trình viên) | Lần Không đạt chưa báo, phiếu chờ kiểm thử lại; Báo đã sửa; lập đợt Kiểm thử lại | YC18 |
| 14 | MH14 | Thay đổi quy định | Quản trị viên, Trưởng nhóm QA | Sửa tham số trong miền giá trị | YC10 |
| 15 | MH15 | Nhật ký AI | Quản trị viên, Trưởng nhóm QA, Kiểm thử viên | Tác vụ, prompt đã gửi (đã che), kết quả gốc, PII đã che, cờ injection | Bảo mật AI |
| 16 | MH16 | Dự án & module | Quản trị viên, Trưởng nhóm QA | Kiểm tra kết nối, thêm dự án từ Jira, đồng bộ, nhật ký đồng bộ, URL ứng dụng cần kiểm thử | YC12 |
| 17 | MH17 | Người dùng | Quản trị viên | Thêm, sửa, khóa/mở khóa, ma trận phân quyền | YC11 |
| 18 | MH18 | Nhật ký hoạt động | Quản trị viên, Trưởng nhóm QA | Lịch sử thao tác (tên hành động tiếng Việt), lọc | Bảo mật |
| 19 | MH19 | Sprint (mở rộng) | Tất cả | Bảng sprint, backlog, burndown | YC20 |

**Nguyên tắc chung:** thông báo lỗi bằng tiếng Việt và nêu rõ quy định bị vi phạm (VD "Trả lại ca kiểm thử bắt buộc phải có ghi chú (QĐ4)"); thao tác AI có trạng thái chờ và kết quả rõ ràng; mã trạng thái trong CSDL (PASS, PENDING_REVIEW…) được hiển thị bằng nhãn tiếng Việt; bảng dài có ô chọn để thao tác hàng loạt.

## 5.3. Mô tả các màn hình

### 5.3.1. MH01 – Đăng nhập

![MH01 – Đăng nhập](images/manhinh/MH01_DangNhap.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Ô Tên đăng nhập, Mật khẩu | Bắt buộc; sai quá số lần cho phép thì bị chặn tạm thời |
| 2 | Nút Đăng nhập | Gọi `POST /api/auth/login`, nhận JWT; thành công chuyển tới MH02 |
| 3 | Danh sách tài khoản mẫu | Bấm để điền nhanh tài khoản của 5 vai trò (dùng khi demo) |

### 5.3.2. MH02 – Tổng quan & báo cáo

![MH02 – Tổng quan & báo cáo](images/manhinh/MH02_TongQuan.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Chọn phạm vi | Theo dự án (ô Dự án ở thanh trên) hoặc theo một đợt kiểm thử |
| 2 | Thẻ số liệu | Tỷ lệ Đạt, Tiến độ thực thi, Bao phủ yêu cầu, Bao phủ tiêu chí, Tổng ca kiểm thử, Ca cần xem lại, Chờ kiểm thử lại – tính ngay khi mở theo QĐ6 |
| 3 | Biểu đồ | Tỷ lệ Đạt/Không đạt/Bị chặn/Chưa chạy; xu hướng theo đợt |
| 4 | Danh sách | Yêu cầu chưa có ca được duyệt, tiêu chí chưa có ca, yêu cầu Thiếu tiêu chí; thống kê AI (số ca AI sinh, tỷ lệ phải sửa, đề xuất) |

### 5.3.3. MH03 – Yêu cầu (Jira)

![MH03 – Danh sách yêu cầu](images/manhinh/MH03_YeuCau.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Tab trạng thái | Đang hiệu lực, Bình thường, Thiếu tiêu chí, Cần kiểm tra, Đã lưu trữ |
| 2 | Ô tìm kiếm | Theo mã hoặc tiêu đề |
| 3 | Bảng yêu cầu | Mã Jira, tiêu đề, module, ưu tiên, phiên bản, số ca kiểm thử, số ca cần xem lại; bấm để mở MH04 |
| 4 | Nút Đồng bộ ngay | Trưởng nhóm QA, Quản trị viên: đồng bộ lại dự án từ Jira (YC8) |

Không có nút tạo, sửa, xóa yêu cầu: requirement chỉ được sửa trên Jira (QĐ1).

### 5.3.4. MH04 – Chi tiết yêu cầu

![MH04 – Chi tiết yêu cầu sau khi AI sinh ca kiểm thử](images/manhinh/MH04_ChiTietYeuCau.png)

Khi requirement đổi trên Jira, màn hình hiện thêm cờ cấp requirement và cờ *Cần xem lại* của từng ca kiểm thử:

![MH04 – Yêu cầu vừa đổi tiêu chí và mô tả: cờ cấp requirement, so sánh phiên bản, ca kiểm thử bị gắn cờ](images/manhinh/MH04b_YeuCauDaDoi.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Đầu trang | Mã (liên kết Jira), tiêu đề, dự án/module, ưu tiên, loại mục, phiên bản, trạng thái đồng bộ; nút *Mô phỏng sửa trên Jira* (chỉ ở Jira giả lập) |
| 2 | Khung **Tiêu đề/mô tả đã đổi** | Bảng trước/sau của tiêu đề, mô tả; nút *Không ảnh hưởng ca kiểm thử* (bắt buộc lý do) và *Chọn ca kiểm thử bị ảnh hưởng…* (QĐ3) |
| 3 | Khung cảnh báo cờ | Số ca cần xem lại; hướng dẫn Đã xem lại, sửa và gửi duyệt lại, hoặc Phân tích ảnh hưởng |
| 4 | Mô tả, Tiêu chí chấp nhận | Nội dung phiên bản hiện tại, tiêu chí đánh số |
| 5 | Lịch sử phiên bản | Chọn phiên bản để so với bản trước; tiêu chí bị bỏ tô đỏ gạch ngang, tiêu chí mới tô xanh, phần mô tả đổi có nhãn *đổi* |
| 6 | Nút AI | *Sinh ca kiểm thử bằng AI* (YC2), *Phân tích ảnh hưởng (AI)* (YC15, có *Phân tích lại* khi còn đề xuất chờ), *Tạo bộ hồi quy* (YC17) |
| 7 | Bảng ca kiểm thử | Mã, tiêu đề, tiêu chí liên kết (`#n`, `#?` khi tiêu chí đã đổi), loại, nguồn, trạng thái (kèm ⚑ Cần xem lại, Chờ kiểm thử lại), phiên bản yêu cầu liên kết, kết quả gần nhất; *Đã xem lại mục đã chọn*, *Gửi duyệt mục đã chọn*, *Thêm thủ công* |

### 5.3.5. MH05 – Chi tiết ca kiểm thử

![MH05 – Hộp thoại chi tiết ca kiểm thử](images/manhinh/MH05_ChiTietCaKiemThu.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Thông tin | Mã, trạng thái, nguồn, phiên bản; tiêu đề, điều kiện tiên quyết, các bước (tự đánh số), kết quả mong đợi, ưu tiên, loại; tiêu chí liên kết |
| 2 | Nút thao tác | Sửa (Đã duyệt → Nháp, phải duyệt lại), Gửi duyệt, Xóa (chỉ Nháp/Bị trả lại chưa chạy), Đã xem lại (khi có cờ; gán lại tiêu chí nếu tiêu chí đã đổi); Duyệt / Trả lại (Trưởng nhóm QA) |
| 3 | AI phân tích | Khi ca có cờ ⚑: AI phân tích riêng ca này, đề xuất hiện ở MH11 với nhãn *phân tích riêng* |
| 4 | Các tab | Lịch sử phiên bản, phiếu duyệt, nhật ký Đã xem lại, các lần chạy; tab **Kịch bản** (mở rộng): sinh, sửa, tải về, *Chạy thử*; báo kịch bản lỗi thời khi ca đã sửa sau lúc sinh |

### 5.3.6. MH06 – Ca kiểm thử (tra cứu)

![MH06 – Tra cứu ca kiểm thử](images/manhinh/MH06_TraCuuCaKiemThu.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Bộ lọc | Từ khóa (mã, tiêu đề), yêu cầu, bộ kiểm thử, đợt kiểm thử, trạng thái, nguồn, cờ cần xem lại, cần kiểm thử lại – kết hợp AND (QĐ7) |
| 2 | Bảng kết quả | Cập nhật ngay khi đổi bộ lọc; kết quả gần nhất chỉ tính phiên bản hiện tại; biểu tượng 🎭 khi ca có kịch bản |
| 3 | Nút Xuất Excel | Xuất đúng danh sách đang hiển thị, tiêu đề cột tiếng Việt (QĐ9) |

### 5.3.7. MH07 – Duyệt ca kiểm thử

![MH07 – Hàng đợi duyệt](images/manhinh/MH07_DuyetCaKiemThu.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Hàng đợi | Ca *Chờ duyệt*: số bước, số tiêu chí, trích kết quả mong đợi, nguồn (AI, thủ công, *Từ đề xuất AI #n*), cờ Cần xem lại |
| 2 | Mở một ca | Hộp thoại MH05; Duyệt hoặc Trả lại (bắt buộc ghi chú, QĐ4) |
| 3 | Duyệt hàng loạt | Chọn nhiều ca rồi *Duyệt tất cả mục đã chọn*; báo số ca vẫn giữ cờ vì yêu cầu đổi sau lúc viết |

### 5.3.8. MH08 – Bộ kiểm thử

![MH08 – Bộ kiểm thử](images/manhinh/MH08_BoKiemThu.png)

Tạo, sửa, xóa bộ (tên 3–100 ký tự, không trùng trong dự án); thêm, bớt ca kiểm thử cùng dự án. Xóa bộ không xóa ca kiểm thử (QĐ13).

### 5.3.9. MH09 – Đợt kiểm thử

![MH09 – Danh sách đợt kiểm thử](images/manhinh/MH09_DotKiemThu.png)

![MH09 – Hộp thoại Lập đợt kiểm thử](images/manhinh/MH09_LapDotKiemThu.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Danh sách đợt | Tên, loại (Thường, Kiểm thử lại, Hồi quy), bản dựng, môi trường, trạng thái, tiến độ |
| 2 | Lập đợt kiểm thử | Dự án, tên đợt, bản dựng, môi trường, hạn, người được giao (thành viên dự án là Trưởng nhóm QA/Kiểm thử viên), lấy ca từ bộ kiểm thử hoặc chọn từng ca đã duyệt |
| 3 | Ca không đủ điều kiện | Ca chưa duyệt, đang Cần xem lại, yêu cầu đã lưu trữ hoặc Cần kiểm tra bị bỏ qua và được liệt kê kèm lý do (QĐ14) |

### 5.3.10. MH10 – Chi tiết đợt kiểm thử

![MH10 – Chi tiết đợt kiểm thử](images/manhinh/MH10_ChiTietDotKiemThu.png)

![MH10 – Hộp thoại Ghi kết quả](images/manhinh/MH10b_GhiKetQua.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Đầu trang | Loại, trạng thái, bản dựng, môi trường (🔒 cố định khi đã có kết quả); Báo cáo đợt; Sửa thông tin, Thêm ca kiểm thử, Đóng đợt (Trưởng nhóm QA) |
| 2 | Thẻ tiến độ | Tiến độ %, số Đạt, Không đạt, Bị chặn |
| 3 | Bảng ca trong đợt | Phiên bản chạy (cố định), người được giao, kết quả gần nhất trong đợt, cột **Kịch bản** (🎭 Có / Chưa có, ✨ Sinh), cảnh báo (ca có phiên bản mới, yêu cầu đổi, chờ kiểm thử lại trên bản dựng khác) |
| 4 | Ghi kết quả | Kết quả, ghi chú (bắt buộc khi Không đạt, Bị chặn), mã lỗi, liên kết bằng chứng (QĐ5) |
| 5 | ▶ Chạy kịch bản / Chạy kịch bản cả đợt | Chạy Playwright và ghi kết quả *Tự động* vào đợt (YC19) |

### 5.3.11. MH11 – Đề xuất AI

![MH11 – Đề xuất AI: thẻ Cần sửa và nhóm Nên chạy lại](images/manhinh/MH11_DeXuatAI.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Tab trạng thái | Chờ xử lý, Đã chấp nhận, Đã từ chối, Lỗi thời, Tất cả |
| 2 | Thẻ đề xuất | Loại (Cần sửa, Còn thiếu, Nên chạy lại, Cần làm rõ), ca liên quan, lý do, phần thay đổi nguồn; bảng trước/sau tô màu; nhãn *đề xuất lại của #n*, *phân tích riêng* |
| 3 | Nút | Chấp nhận, Từ chối (bắt buộc ghi chú), **Đề xuất lại** (AI xem lại riêng mục này, bản cũ giữ để so sánh); dòng chú thích nêu hệ quả khi chấp nhận |
| 4 | Nhóm **Nên chạy lại** | Bảng có ô chọn; *Chấp nhận mục đã chọn* (thêm vào bộ hồi quy), *Từ chối mục đã chọn* (ghi chú chung) |

### 5.3.12. MH12 – Bộ hồi quy

![MH12 – Bộ hồi quy](images/manhinh/MH12_BoHoiQuy.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Đầu trang | Yêu cầu, khoảng phiên bản, trạng thái; cảnh báo khi cờ cấp requirement chưa xét hoặc có ca chưa đủ điều kiện |
| 2 | Bảng ca | Ưu tiên, lý do, nguồn (liên kết / AI gợi ý / thêm tay), nhãn *bắt buộc*, biểu tượng kịch bản |
| 3 | Thao tác | Thêm ca đã duyệt; Bỏ ca (ca bắt buộc phải ghi lý do, QĐ17); *Xác nhận và tạo đợt kiểm thử* (tên đợt, bản dựng, môi trường) |

### 5.3.13. MH13 – Sửa lỗi & kiểm thử lại

![MH13 – Sửa lỗi & kiểm thử lại](images/manhinh/MH13_SuaLoiKiemThuLai.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Lần Không đạt chưa báo sửa | Lập trình viên bấm *Báo đã sửa*: bản dựng đã sửa (bắt buộc, 1–50 ký tự), ghi chú cho Kiểm thử viên (QĐ18) |
| 2 | Chờ kiểm thử lại | Phiếu báo sửa, cách kiểm thử lại (chạy ngay trong đợt cũ nếu trùng bản dựng, ngược lại lập đợt Kiểm thử lại) |
| 3 | Lập đợt Kiểm thử lại | Trưởng nhóm QA chọn các phiếu, nhập môi trường; lần chạy lại gắn với lần Không đạt gốc |

### 5.3.14. MH14 – Thay đổi quy định

![MH14 – Thay đổi quy định](images/manhinh/MH14_ThayDoiQuyDinh.png)

Bảng tham số (MAX_TC_PER_STORY, MIN_AC_PER_STORY, AI_MAX_RETRY, AI_TIMEOUT_SEC, AI_CALLS_PER_HOUR, RUN_TIMEOUT_SEC…) kèm miền giá trị; mỗi dòng có ô nhập và nút Lưu, áp dụng ngay, ghi nhật ký (YC10).

### 5.3.15. MH15 – Nhật ký AI

![MH15 – Nhật ký AI](images/manhinh/MH15_NhatKyAI.png)

Mỗi lần gọi AI: tác vụ (sinh ca kiểm thử, phân tích ảnh hưởng, đề xuất lại, xếp ưu tiên hồi quy, sinh kịch bản), nhà cung cấp, model, số lần thử, thời gian, trạng thái; mở chi tiết để xem prompt đã che dữ liệu, kết quả gốc, loại PII đã che và cờ prompt injection.

### 5.3.16. MH16 – Dự án & module

![MH16 – Dự án & module](images/manhinh/MH16_DuAnJira.png)

| STT | Thành phần | Mô tả |
|---|---|---|
| 1 | Thông tin Jira | Chế độ Jira giả lập hoặc địa chỉ Jira thật; *Kiểm tra kết nối* (Quản trị viên) |
| 2 | Thêm dự án từ Jira | Nhập mã dự án; hệ thống lấy dự án, module, thành viên rồi đồng bộ requirement |
| 3 | Thẻ dự án | Module, thành viên (đã ghép tài khoản / chưa có tài khoản), nhật ký đồng bộ, *Đồng bộ ngay*; **URL ứng dụng cần kiểm thử** (dùng cho AI viết bước và cho kịch bản Playwright) |

### 5.3.17. MH17 – Người dùng

![MH17 – Người dùng và ma trận phân quyền](images/manhinh/MH17_NguoiDung.png)

Danh sách tài khoản (tên đăng nhập, họ tên, email, vai trò, trạng thái); thêm, sửa, đổi vai trò, khóa/mở khóa; ma trận quyền của 5 vai trò. Quản trị viên không tự khóa hay tự hạ quyền mình (QĐ11).

### 5.3.18. MH18 – Nhật ký hoạt động

![MH18 – Nhật ký hoạt động](images/manhinh/MH18_NhatKyHoatDong.png)

Thời điểm, người thao tác, hành động (hiển thị tên tiếng Việt như *Xét thay đổi tiêu đề/mô tả*, *AI đề xuất lại*, *Chạy thử kịch bản*), đối tượng, chi tiết, địa chỉ IP.
