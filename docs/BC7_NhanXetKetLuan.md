# Chương 7: Nhận xét và kết luận

## 7.1. Nhận xét

**Kết quả đạt được:**

| Mục tiêu | Kết quả |
|---|---|
| Quy trình CNPM | Agile/Scrum, nhóm 4 người; đặc tả yêu cầu rà soát nhiều vòng, chốt ngày 16/11/2026, sau đó tiếp tục cải tiến theo góp ý khi dùng thử (cờ cấp requirement, phân tích riêng, đề xuất lại, kịch bản trong Test Run) |
| Phần mềm chạy được | 18 yêu cầu nghiệp vụ MVP + 2 yêu cầu mở rộng; 19 màn hình giao diện tiếng Việt; CSDL 28 bảng; API REST có đặc tả OpenAPI 3.1 |
| Điểm mới | Khi requirement đổi trên Jira, hệ thống tự gắn cờ đúng test bị ảnh hưởng theo từng AC; thay đổi tiêu đề/mô tả được xét **một lần cho cả requirement** thay vì gắn cờ mọi test; AI chỉ ra test cần sửa, còn thiếu, nên chạy lại kèm lý do, có thể phân tích riêng một test hoặc đề xuất lại; QA Lead quyết định từng đề xuất hoặc cả nhóm |
| Tích hợp AI đúng cách | AI Service tách riêng (Strategy pattern, 4 provider) dùng chung cho 4 tác vụ; che PII, chống prompt injection, JSON Schema (Gemini structured output) + Zod + thử lại, kiểm tra tiếng Việt có dấu, hạn mức, nhật ký AI; chống phân tích trùng; đề xuất lỗi thời không áp dụng được |
| Kiểm thử tự động | 41 unit, 98 API/tích hợp, 14 test phần mở rộng, 11 E2E Playwright – tất cả đạt |
| Mô hình bằng công cụ chuyên dụng | Use case, DFD, ERD (sinh từ lược đồ thật), hoạt động, trạng thái, tuần tự, liên kết màn hình vẽ bằng draw.io |
| Triển khai | Docker, docker-compose, GitHub Actions CI (4 job) |

**Hạn chế:**

- Chất lượng phân tích ảnh hưởng phụ thuộc LLM được cấu hình và chưa được đo trên bộ dữ liệu lớn; MockProvider chỉ dùng luật đơn giản.
- Sự kiện Jira chưa vào hàng đợi bền vững: máy chủ tắt giữa lúc nhận webhook thì phải chờ lần đồng bộ định kỳ.
- Phân quyền theo 5 vai trò toàn cục; danh sách thành viên dự án mới dùng để phân công, chưa giới hạn quyền theo dự án.
- Bộ hồi quy lập theo từng requirement, chưa gộp nhiều thay đổi của một bản phát hành.
- Tích hợp Jira một chiều: chưa đọc trạng thái Bug để tự gợi ý kiểm thử lại, chưa đẩy kết quả ngược lên Jira.
- Kịch bản Playwright do AI sinh vẫn có thể hỏng khi giao diện ứng dụng được kiểm thử đổi; mới phát hiện kịch bản lỗi thời theo phiên bản test, chưa tự sửa locator.
- Chưa kiểm thử hiệu năng với dữ liệu lớn.

## 7.2. Kết luận

Đồ án đã xây dựng được hệ thống **AI TestCase Manager** chạy được, đáp ứng đủ 18 yêu cầu nghiệp vụ của bản đặc tả và giải quyết đúng bài toán đặt ra ở Chương 1: khi requirement thay đổi trên Jira, đội QA biết ngay **test nào cần sửa, test nào cần chạy lại**, với AI đóng vai trò trợ lý đề xuất còn con người giữ quyền quyết định. Qua đồ án, nhóm đã áp dụng trọn vẹn quy trình công nghệ phần mềm – xác định và mô hình hóa yêu cầu (BM, QĐ, DFD), thiết kế hệ thống, dữ liệu, màn hình, cài đặt và kiểm thử nhiều tầng – trong khung Agile/Scrum, đồng thời rút ra kinh nghiệm tích hợp LLM an toàn vào một phần mềm nghiệp vụ: kiểm soát định dạng đầu ra, bảo vệ dữ liệu, ghi nhật ký, và thiết kế để AI không bao giờ tự đổi dữ liệu.

## 7.3. Hướng phát triển

**Cho phần mềm:**

1. **Hàng đợi sự kiện Jira bền vững** (BullMQ + Redis hoặc bảng outbox): không mất sự kiện webhook, xử lý tuần tự theo issue.
2. **Phân quyền theo thành viên dự án**: dùng danh sách thành viên đồng bộ từ Jira để giới hạn quyền ghi theo dự án.
3. **Hồi quy theo bản phát hành**: gộp thay đổi của nhiều requirement thành một bộ hồi quy.
4. **Đọc trạng thái Bug từ Jira**: Bug chuyển *Resolved* thì tự gợi ý báo đã sửa hoặc tạo phiếu kiểm thử lại; đẩy kết quả kiểm thử lên Jira.
5. **Kịch bản tự động bền hơn**: sinh theo Page Object, tự đề xuất sửa locator khi kịch bản hỏng, chạy song song nhiều trình duyệt.
6. Phát hiện test trùng lặp bằng embedding; RAG với pgvector để AI dùng tài liệu nghiệp vụ; quan sát LLM (Langfuse); chuyển sang PostgreSQL, đăng nhập SSO.

**Nâng cao chất lượng AI dựa trên dữ liệu đã lưu** (`ai_logs`, `test_case_versions`, `ai_proposals` kèm quyết định của QA Lead):

| Hướng | Nội dung | Đo bằng |
|---|---|---|
| Chọn model phù hợp | Chạy cùng bộ requirement tiếng Việt với nhiều LLM | Độ bao phủ AC, tỷ lệ test hợp lệ, tỷ lệ phải sửa |
| Độ chính xác phân tích ảnh hưởng | So đề xuất AI với quyết định của QA Lead | Tỷ lệ đề xuất được chấp nhận, số lần phải đề xuất lại, số test bị bỏ sót |
| Dùng tài liệu nghiệp vụ (RAG) | Đưa tài liệu nghiệp vụ của dự án vào prompt | So sánh có / không dùng tài liệu trên cùng bộ dữ liệu |
| Model nhỏ chạy nội bộ | Model mã nguồn mở chạy trên máy chủ công ty, không gửi dữ liệu ra ngoài | Chất lượng so với model lớn, chi phí, độ trễ |
