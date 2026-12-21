# Hồ sơ phân tích hệ thống: Phần mềm quản lý chung cư mini cho thuê

| Mục | Nội dung |
|---|---|
| Giai đoạn | **Phân tích yêu cầu và phân tích hệ thống ở mức khái niệm.** Hệ thống đã được thiết kế, cài đặt và kiểm thử (Sprint 3, đến 11/12/2026); thiết kế chi tiết, cài đặt, kết quả kiểm thử ở `report/` |
| Phiên bản | **v0.3, 11/12/2026**: cập nhật theo hiện trạng: Q-48…Q-63 đã chốt, BR-38, BR-39, UC-23, rút lại phiếu chờ duyệt, hủy phiếu hoàn tiền, thông báo duyệt phiếu, kết quả các sprint. Bản v0.2 (27/10/2026) chốt Q-01…Q-47 và bài toán |
| Bài toán | Phần mềm web quản lý **một tòa chung cư mini cho thuê** (chung cư ASHES): phòng, hợp đồng, người ở, hóa đơn tháng, thanh toán, công nợ, thu chi; có cổng cho người thuê |
| Khung trình bày | Phân tích yêu cầu 6 bước (`01-requirement-context`) và phân tích hệ thống 10 bước (`02-system-analysis`) do nhóm đặt ra |

> **Bài toán.** Phần mềm quản lý nhà trọ, chung cư mini là sản phẩm có thật trên thị trường. Nhóm chọn bài toán **chung cư mini cho thuê ASHES** và đóng vai khách hàng khi làm rõ yêu cầu.
>
> **Phân tích làm lại từ đầu.** Hồ sơ này **không** dựa trên mã nguồn, thiết kế CSDL hay API đang có trong `apis/`, `client/`, `supabase/`. Từ Sprint 2, các quyết định phát sinh khi phát triển được cập nhật ngược vào hồ sơ để hồ sơ khớp với hệ thống đã cài đặt.

---

## 1. Nguồn thông tin

Thông tin nghiệp vụ trong hồ sơ ghi rõ nguồn để truy vết ngược.

| Mã | Nguồn | Vị trí |
|---|---|---|
| **[QĐ Q-xx]** | **Quyết định của nhóm** khi trả lời câu hỏi Q-xx (nhóm đóng vai khách hàng) | `01-requirement-context/RequirementClarification.md`, `ClarificationLog_TraLoi.xlsx` |

Nguồn chính của **yêu cầu nghiệp vụ** là [QĐ]; các nhãn khác ở mục 2.

---

## 2. Quy ước nhãn

| Nhãn | Ý nghĩa |
|---|---|
| **[QĐ Q-xx]** | Thông tin đã được nhóm quyết định |
| **[Giả định]** | Điều nhóm phân tích tạm coi là đúng để tiếp tục; **phải** được xác nhận |
| **[Đề xuất]** | Ý kiến của người phân tích; chưa phải yêu cầu |
| **Mặc định tạm** | Câu trả lời tạm cho câu hỏi để sau (Q-48…Q-60), dùng trong lúc chờ nhóm quyết định; đã chốt hết ngày 01/12/2026. Q-61 đến Q-63 phát sinh và chốt ngày 11/12/2026 |

Mã định danh dùng trong hồ sơ:

| Tiền tố | Loại | File |
|---|---|---|
| `A-` | Giả định | `01-requirement-context/BusinessProblem.md` |
| `Q-` | Câu hỏi cần làm rõ | `01-requirement-context/RequirementClarification.md` |
| `BR-` | Quy tắc nghiệp vụ | `01-requirement-context/BusinessRules.md` |
| `US-` | User Story | `01-requirement-context/UserStories.md` |
| `AC-` | Acceptance Criteria | `01-requirement-context/AcceptanceCriteria.md` |
| `R-`, `T-` | Vấn đề phát hiện khi review; rủi ro hàng đầu | `01-requirement-context/RequirementReview.md` |
| `FR-` / `NFR-` | Yêu cầu chức năng / phi chức năng | `02-system-analysis/01…`, `02…` |
| `UC-` | Use case | `02-system-analysis/03-UseCasesAndFlows.md` |
| `C` | Thành phần logic | `02-system-analysis/04-ConceptualArchitecture.md` |
| `E`, `I-` | Thực thể; quy tắc toàn vẹn | `02-system-analysis/05-DataAnalysis.md` |
| `IF-` | Nhóm giao diện chức năng | `02-system-analysis/06-InterfaceAndIntegration.md` |
| `RK-` | Rủi ro | `02-system-analysis/07-SecurityAndRisk.md` |
| `D-`, `K-` | Quyết định; khuyến nghị | `02-system-analysis/10-RecommendationsAndSummary.md` |

---

## 3. Cấu trúc hồ sơ

```
docs/
├── README.md                          File này
├── 01-requirement-context/            Phân tích yêu cầu, bước 1 đến 6
│   ├── BusinessProblem.md             Bước 1: Business Context + Business Problem Canvas
│   ├── RequirementClarification.md    Bước 2: Requirement Clarification Log (63 câu)
│   ├── ClarificationLog_TraLoi.xlsx   Bản Excel của Bước 2, có câu trả lời và ý kiến ban đầu của nhóm
│   ├── BusinessRules.md               Quy tắc nghiệp vụ BR-01…BR-39 và các câu để sau đã chốt
│   ├── UserStories.md                 Bước 3: User Story Backlog (US-01…US-37)
│   ├── AcceptanceCriteria.md          Bước 4: AC chi tiết cho US-15, US-18, US-22; AC rút gọn cho các story Must còn lại
│   ├── RequirementReview.md           Bước 5: Requirement Review + Top Risk Review
│   └── PrioritizedBacklog.md          Bước 6: MoSCoW + đầu vào cho Agile Project Plan
├── 02-system-analysis/                Phân tích hệ thống 10 bước (mức khái niệm)
│   ├── 01-FunctionalRequirements.md   Mục 2: yêu cầu chức năng FR-01…FR-50
│   ├── 02-NonFunctionalRequirements.md Mục 2: yêu cầu phi chức năng NFR-01…NFR-39
│   ├── 03-UseCasesAndFlows.md         Mục 3: tác nhân, use case, luồng, trạng thái, phụ thuộc
│   ├── 04-ConceptualArchitecture.md   Mục 4: thành phần C1…C15, ranh giới module, lựa chọn kiến trúc
│   ├── 05-DataAnalysis.md             Mục 5: thực thể E01…E20, quan hệ, vòng đời, toàn vẹn, dữ liệu nhạy cảm
│   ├── 06-InterfaceAndIntegration.md  Mục 6: nhóm giao diện IF-01…IF-13, ma trận quyền, tích hợp
│   ├── 07-SecurityAndRisk.md          Mục 7: tài sản, ranh giới tin cậy, sổ rủi ro RK-01…RK-19
│   ├── 08-FeasibilityAndIssues.md     Mục 8: năng lực, điểm nghẽn, tranh chấp dữ liệu, đánh đổi
│   ├── 09-RequirementTraceability.md  Truy vết QĐ, BR, US, FR, UC, C, E, AC, RK
│   ├── 10-RecommendationsAndSummary.md Mục 9-10: khuyến nghị, quyết định, mức sẵn sàng
│   └── 11-ApiDesignNotes.md           Quyết định thiết kế API, ánh xạ AC và story sang endpoint
└── 03-project-plan/                   Kế hoạch dự án theo Agile (Scrum)
    ├── SprintPlan.md                  Lịch sprint 26/10 đến 20/12/2026, vai trò 8 thành viên, DoD, phương án cắt giảm
    └── AgileProjectPlan.xlsx          Kế hoạch dạng bảng: WBS, trạng thái, người phụ trách, Gantt
```

Mục 1 của quy trình 10 bước (Tổng quan hệ thống) nằm trong `BusinessProblem.md`, để không viết lặp lại.

---

## 4. Thứ tự đọc gợi ý

1. `01-requirement-context/BusinessProblem.md`: hiểu bài toán.
2. `01-requirement-context/PrioritizedBacklog.md`: MVP và luồng demo.
3. `02-system-analysis/10-RecommendationsAndSummary.md`: quyết định đã có, mức sẵn sàng.
4. `03-project-plan/SprintPlan.md`: kế hoạch và kết quả các sprint.
5. Các file còn lại khi cần chi tiết.

---

## 5. Trạng thái

| Phần | Trạng thái | Human checkpoint |
|---|---|---|
| Bước 1: Business Problem | v0.2 theo bài toán mới | Cần xác nhận quy trình as-is (A-01) |
| Bước 2: Clarification Log | 63 câu: 58 Answered, 5 Không áp dụng; không còn câu mở | Xong: chốt Q-01…Q-47 ngày 27/10, Q-48…Q-60 ngày 01/12, Q-61…Q-63 ngày 11/12/2026 |
| Bước 3: User Stories | v0.2: 37 story (34 trong phạm vi, 3 để sau) | Xong |
| Bước 4: Acceptance Criteria | AC tóm tắt ở đây; AC chi tiết cho 34 story (307 AC) và 510 test case ở `report/us/` | Xong |
| Bước 5: Requirement Review | 19 vấn đề (3 High, 7 Medium, 9 Low) | Xong: D-16, D-17 đã chốt 09/11/2026 |
| Bước 6: Prioritized Backlog | 13 Must (62 SP), 16 Should, 5 Could, 3 Won't | Xong: MVP đã chốt; Should, Could xác nhận ở Planning |
| Phân tích hệ thống (02) | 11 file bản v0.2 (27/10/2026), cập nhật theo hiện trạng ngày 11/12/2026 | Xong |
| Agile Project Plan (03) | Sprint 1, 2 đã đóng; Sprint 3 đã cài đặt 19 story cam kết và 3 story Could, đóng sprint ngày 13/12 | Xong: đã điền người phụ trách các việc của Sprint 3 |

**Kết luận nhanh**: 34 story trong phạm vi đã được thiết kế, cài đặt và kiểm thử; 3 story Won't để phiên bản sau. Còn mở: sao lưu tự động ra ngoài Supabase; CI chạy cho mọi pull request nhưng chưa là điều kiện bắt buộc trước khi gộp. Chi tiết ở `02-system-analysis/10-RecommendationsAndSummary.md` (Phần C) và `report/project-report/report.md`.

---

## 6. Tóm tắt cho slide trình bày

| Nội dung slide | Lấy từ |
|---|---|
| 1. Business Problem: mục tiêu, 2 pain point chính, stakeholder chính | `BusinessProblem.md` mục 1, mục 3 |
| 2. Requirement Clarification: 3 quyết định quan trọng nhất, giả định còn lại | `RequirementClarification.md` mục 3; `BusinessProblem.md` mục 2 |
| 3. Requirement Package: 3 User Story ưu tiên, AC minh họa | `UserStories.md`, `AcceptanceCriteria.md` (US-15, ví dụ tính P101) |
| 4. Requirement Review: 3 vấn đề quan trọng nhất và cách xử lý | `RequirementReview.md` mục 2 |
| 5. Prioritized Backlog: danh sách Must Have cho MVP, luồng demo, quyết định Human | `PrioritizedBacklog.md` mục 3, mục 5 |
