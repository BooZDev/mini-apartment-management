# 09 – Truy vết yêu cầu (mức phân tích)

> Tương ứng Bước 5.2 *Requirement Traceability Review* của template WB-4, **ở mức phân tích** vì chưa có Design Context. **v0.2 – 27/10/2026**, **cập nhật 11/12/2026**: mọi câu hỏi để sau đã chốt (Q-48…Q-63); 34 story trong phạm vi đã cài đặt và kiểm thử; AC chi tiết và test case từng story ở `report/us/`.
> Chuỗi truy vết: **Quyết định của nhóm [QĐ] → BR → US → FR → UC → Thành phần (C) → Thực thể (E) → AC → Rủi ro (RK)**.
> Mã thành phần C1…C15 ở `04-ConceptualArchitecture.md`; mã thực thể E01…E20 ở `05-DataAnalysis.md`; rủi ro RK-01…RK-19 ở `07-SecurityAndRisk.md`.

**Trạng thái**:
- **Đã chốt**: mọi câu hỏi liên quan đã trả lời.
- **Mặc định tạm (Q-xx)**: còn câu hỏi để sau, đang dùng mặc định tạm.
- **Chờ D-xx**: cần quyết định trước khi làm.
- **Won't**: để phiên bản sau.

---

## 1. Ma trận truy vết theo User Story

### 1.1. Story Must (MVP)

| US | Nguồn | BR | FR | UC | Thành phần | Thực thể | AC | Rủi ro | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|
| US-01 | [GT][C9]; Q-01 | BR-01, 02, 05 | FR-01…03 | UC-01 | C1, C2, C3 | E01, E02 | AC-01-01…10 | RK-03 | Đã chốt |
| US-02 | [GT] | – | FR-04 | UC-03 | C3 | E01 | AC-02-01…08 | RK-03 | Đã chốt |
| US-04 | Q-01, Q-06 | BR-02, 03 | FR-06 | UC-02 | C4 | E01, E02 | AC-04-01…03 | RK-03 | Đã chốt |
| US-06 | Q-09 | BR-10 | FR-10, 11 | UC-04 | C5 | E04 | AC-06-01…06 | – | Đã chốt |
| US-07 | Q-06, Q-09, Q-11 | BR-03, 11, 12, 13 | FR-07, 17, 18 | UC-05 | C6, C4 | E01, E06, E07, E10 | AC-07-01…08 | RK-01 | Đã chốt |
| US-08 | Q-11, Q-31, Q-45 | BR-08, 09, 14, 21 | FR-12, 13 | UC-07 | C5 | E05, E07 | AC-08-01…05 | RK-02 | Đã chốt |
| US-13 | Q-12, Q-13, Q-16 | BR-17, 18, 19, 24 | FR-21 | UC-09 | C7 | E08, E09 | AC-13-01…06 | RK-07 | Đã chốt |
| US-14 | Q-12, Q-51, Q-61 | BR-17 | FR-22 | UC-10 | C7 | E11 | AC-14-01…06 | RK-07 | Đã chốt |
| US-15 | Q-08, Q-14, Q-15, Q-17, Q-18, Q-49, Q-50 | BR-19…23 | FR-23…25, 28 | UC-11 | C8 | E12, E13, E14 | AC-15-01…13 | RK-07, RK-14 | Mặc định tạm (Q-60) |
| US-18 | Q-21…Q-23, Q-25 | BR-27…30, 33 | FR-28…30, 46 | UC-13 | C9, C14 | E16, E20 | AC-18-01…11 | RK-08 | Mặc định tạm (Q-57) |
| US-22 | Q-26 | BR-27, 32, 35 | FR-34 | UC-15 | C11 | E13, E15, E16 | AC-22-01…06 | RK-08 | Đã chốt |
| US-23 | Q-37 | BR-35 | FR-35 | UC-16 | C11 | E16 | AC-23-01…02 | – | Mặc định tạm (Q-59) |
| US-29 | Q-02, Q-45 | BR-07, 27 | FR-41 | UC-18 | C2, C3, C8, C9 | E13, E14, E16 | AC-29-01…06 | RK-01 | Đã chốt |

### 1.2. Story Should, Could, Won't

| US | Nguồn | BR | FR | UC | Thành phần | Thực thể | AC | Rủi ro | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|
| US-03 | [GT] | – | FR-05 | UC-03 | C4 | E01 | – | – | Đã chốt |
| US-05 | Q-07 | BR-06 | FR-09 | UC-03 | C4 | E01 | – | RK-03 | Đã chốt |
| US-09 | Q-06, Q-48, Q-53 | BR-04, 11, 12, 38 | FR-08, 19 | UC-06 | C6, C4, C8, C9 | E01, E06, E13, E16 | AC-09-01…08 | – | Thanh lý đã chốt 18/11/2026 |
| US-10 | Q-32 | BR-07, 15 | FR-14 | UC-08 | C10, C5 | E05, E07, E17 | AC-10-01…07 | RK-01 | Đã chốt |
| US-11 | Q-33 | BR-16 | FR-15 | UC-07 | C5 | E05 | AC-11-01…04 | – | Đã chốt |
| US-12 | Q-34 | BR-09, 36 | FR-16 | UC-07 | C5, C14 | E05, E20 | – | RK-02 | Đã chốt |
| US-16 | Q-12 | BR-17 | FR-26 | UC-11 | C8 | E14 | – | – | Mặc định tạm (Q-55) |
| US-17 | Q-19, Q-24, Q-61, Q-62 | BR-25, 36, 39 | FR-27, 46 | UC-12 | C10, C8, C14 | E15, E17, E20 | – | RK-05, RK-09 | Đã chốt |
| US-19 | Q-23 | BR-29 | FR-31 | UC-13 | C9 | E16 | – | – | Mặc định tạm (Q-58) |
| US-20 | Q-24, Q-61 | BR-31, 36 | FR-32, 46 | UC-14 | C10, C9, C14 | E16, E17, E20 | – | RK-05, RK-09 | Đã chốt |
| US-21 | Q-14, Q-56 | BR-26 | FR-33 | UC-13 | C9 | E16 | – | – | Đã chốt 01/12/2026 (Q-56) |
| US-24 | Q-37 | BR-35 | FR-36 | UC-17 | C11 | E18 | – | – | Mặc định tạm (Q-54) |
| US-25 | Q-37 | BR-35 | FR-37 | UC-16 | C11 | E16, E18 | – | – | Mặc định tạm (Q-54) |
| US-26 | Q-35 | BR-35 | FR-38 | UC-16 | C11 | E04, E06 | – | – | Đã chốt |
| US-27 | Q-38 | – | FR-39 | UC-22 | C11 | E04, E05, E13 | – | RK-02 | Đã chốt |
| US-28 | Q-37 | – | FR-40 | UC-22 | C11, C14 | E20 | – | RK-02 | Đã chốt |
| US-30 | Q-02 | BR-07, 12 | FR-20 | UC-18 | C2, C6 | E06 | – | RK-01 | Đã chốt |
| US-31 | Q-01, Q-02 | BR-07 | FR-42, 43 | UC-19 | C2, C10 | E17 | – | RK-01 | Mặc định tạm (Q-55) |
| US-32 | Q-26, Q-30, Q-63 | BR-32, 34 | FR-44 | UC-20 | C12, C13 | E19 | – | RK-11 | Đã chốt |
| US-33 | Q-24, Q-45 | BR-36 | FR-46, 47 | UC-21 | C14 | E20 | – | RK-09 | Đã chốt |
| US-34 | Q-07, Q-30 | BR-34 | FR-45 | UC-20 | C12 | E19 | – | – | Đã chốt |
| US-35 | Q-02, Q-23 | – | FR-48 | – | – | – | – | – | Won't |
| US-36 | Q-25 | – | FR-49 | – | – | – | – | – | Won't |
| US-37 | Q-30 | – | FR-50 | – | – | – | – | – | Won't |

---

## 2. Truy vết yêu cầu phi chức năng tới thành phần

| Nhóm NFR | NFR | Thành phần chịu trách nhiệm |
|---|---|---|
| Hiệu năng | NFR-01…NFR-03 | C1, C2, C7, C8 |
| Mở rộng | NFR-04…NFR-06 | C7 (bảng giá cấu hình được); kiến trúc tổng thể (D-01) |
| Tin cậy, toàn vẹn | NFR-07…NFR-10 | C8, C9, C10, C14, C15 |
| Sẵn sàng, phục hồi | NFR-11…NFR-13 | C15; hạ tầng triển khai |
| Bảo mật | NFR-14…NFR-21 | C3, C4; hạ tầng (HTTPS, biến môi trường) |
| Quyền riêng tư | NFR-22…NFR-25 | C3, C5, C13, C14 |
| Sử dụng, trợ năng, tương thích | NFR-26…NFR-32 | C1, C2 |
| Triển khai, bảo trì, kiểm thử | NFR-33…NFR-39 | Quy trình dự án, CI |

---

## 3. Kiểm tra ngược

| Kiểm tra | Kết quả | Hành động |
|---|---|---|
| Mọi BR (BR-01…BR-37) có ít nhất một US? | **Gần đủ**: BR-37 (ẩn dữ liệu cá nhân sau 1 năm) không có US, chỉ có NFR-24 và C13 | Giữ ở mức NFR; nếu kịp thì thêm một story kỹ thuật ở Sprint 4. Với demo, chưa có dữ liệu đủ 1 năm |
| Mọi FR có ít nhất một US? | **Có** (FR-01…FR-50) | – |
| Mọi US Must có AC? | **Có**: 13/13. US-15, 18, 22 chi tiết trong `AcceptanceCriteria.md`; US-01, 02, 06, 07, 08, 13, 14, 29 chi tiết trong `report/us/detailed/`; US-04, 23 rút gọn | Viết chi tiết US-04, US-23 |
| Mọi AC truy về BR hoặc quyết định? | **Có**. AC-15-04 (phòng thiếu chỉ số) là giả định | Xác nhận ở Sprint 3 (R-07) |
| Thành phần nào chưa có story Must? | **C10** Yêu cầu, **C12** Thông báo, **C13** Tác vụ định kỳ: chỉ có story Should | Thiết kế ranh giới module từ đầu nhưng làm sau; nếu cắt thì không ảnh hưởng luồng lõi |
| Thực thể nào chưa có story Must? | **E15** Phiếu điều chỉnh, **E17** Yêu cầu, **E18** Khoản chi, **E19** Thông báo | Như trên. Riêng **E20** Nhật ký phải có ngay từ Sprint 2 (FR-46 Must) |
| Story Must phụ thuộc câu hỏi để sau? | US-14 (Q-51), US-15 (Q-60), US-18 (Q-57), US-23 (Q-59) | Chốt ở Planning của sprint làm story; nếu không, giữ mặc định tạm |
| Bốn luồng của học phần được phủ? | **Có**: Đăng nhập (US-01), Tạo khoản thu (US-13, US-15), Thu phí (US-18), Thống kê (US-22, US-23) | Test case Chương 9 giữ lại; "mã trùng" đổi thành "tên trùng" (R-08) |

---

## 4. Danh sách tóm tắt theo yêu cầu của template

| Mục | Nội dung |
|---|---|
| **Missing Requirements** | Story cho BR-37; cách "ẩn" dữ liệu cá nhân (`05` mục 7) |
| **Missing Acceptance Criteria** | AC cho các story Should khi đưa vào sprint; AC chi tiết cho 10 story Must đang ở dạng rút gọn |
| **Missing Business Rules** | Mặc định tạm Q-48…Q-60 (`BusinessRules.md` mục 2) |
| **Unused Components** | Không có. C10, C12, C13 chưa có story Must (xem mục 3) |
| **Open Questions** | 9 câu để sau (Q-48…Q-60, trừ Q-49, Q-50, Q-52, Q-53) |
| **Improvement Suggestions** | Viết AC chi tiết cho US-07, US-13 (luồng tạo khoản thu của học phần); thêm test case quyền theo phòng cho mọi màn hình của người thuê |
