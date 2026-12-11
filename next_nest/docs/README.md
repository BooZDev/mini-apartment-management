# Hồ sơ phân tích hệ thống – Phần mềm quản lý chung cư mini cho thuê

| Mục | Nội dung |
|---|---|
| Giai đoạn | **Phân tích yêu cầu và phân tích hệ thống ở mức khái niệm.** Hệ thống đã được thiết kế, cài đặt và kiểm thử (Sprint 3, đến 11/12/2026); thiết kế chi tiết, cài đặt, kết quả kiểm thử ở `report/` |
| Phiên bản | **v0.3, 11/12/2026**: cập nhật theo hiện trạng: Q-48…Q-63 đã chốt, BR-38, BR-39, UC-23, rút lại phiếu chờ duyệt, hủy phiếu hoàn tiền, thông báo duyệt phiếu, kết quả các sprint. Bản v0.2 (27/10/2026) chốt Q-01…Q-47 và chủ đề (giảng viên đồng ý) |
| Bài toán | Phần mềm web quản lý **một tòa chung cư mini cho thuê** (chung cư ASHES): phòng, hợp đồng, người ở, hóa đơn tháng, thanh toán, công nợ, thu chi; có cổng cho người thuê |
| Khung trình bày | Template `template/WB-4.docx` (AI-Driven Requirement Engineering) và quy trình phân tích 10 bước do nhóm đặt ra |
| Phạm vi đọc | Toàn bộ `source/08. Bo Bai Tap.pdf` và các slide/tài liệu trong `../../Slide/` |

> **Chủ đề.** Nhóm chọn chủ đề **chung cư mini cho thuê ASHES**, gần với khuynh hướng việc làm, đáp ứng **bốn luồng** của học phần (đăng nhập, tạo khoản thu, thu phí, thống kê). Bản phân tích cũ được giữ ở [`99-archive/v0.1-bluemoon-ban-quan-tri/`](99-archive/v0.1-bluemoon-ban-quan-tri/) để tham khảo, không cập nhật.
>
> **Phân tích làm lại từ đầu.** Hồ sơ này **không** dựa trên mã nguồn, thiết kế CSDL hay API đang có trong `apis/`, `client/`, `supabase/`. Từ Sprint 2, các quyết định phát sinh khi phát triển được cập nhật ngược vào hồ sơ để hồ sơ khớp với hệ thống đã cài đặt.

---

## 1. Nguồn tài liệu và mã tham chiếu

Mọi thông tin trong hồ sơ đều ghi rõ nguồn bằng các mã dưới đây, để có thể truy vết ngược về tài liệu gốc.

| Mã | Tài liệu | Vị trí |
|---|---|---|
| **[QĐ Q-xx]** | **Quyết định của nhóm** khi trả lời câu hỏi Q-xx (nhóm đóng vai khách hàng với chủ đề tự chọn) | `01-requirement-context/RequirementClarification.md`, `ClarificationLog_TraLoi.xlsx` |
| **[GT]** | Bộ bài tập – *Giới thiệu bài toán* | `source/08. Bo Bai Tap.pdf`, tr. 6–8 (kèm Hình 1-1) |
| **[C2]** | Bộ bài tập – Chương 2 *Vòng đời phần mềm* | tr. 9–14 |
| **[C3]** | Bộ bài tập – Chương 3 *Phương pháp Agile* (Product/Sprint Backlog) | tr. 15–19 |
| **[C4]** | Bộ bài tập – Chương 4 *Quản lý dự án* (tuyên ngôn dự án, WBS, rủi ro) | tr. 20–27 |
| **[C5]** | Bộ bài tập – Chương 5 *Quản lý cấu hình* | tr. 28–38 |
| **[C6]** | Bộ bài tập – Chương 6 *Kỹ nghệ yêu cầu* (tác nhân, Hình 6-1…6-9, UC002) | tr. 39–48 |
| **[C7]** | Bộ bài tập – Chương 7 *Thiết kế* (lớp phân tích, ERD Hình 7-7/7-8, màn hình Hình 7-10…7-29) | tr. 49–79 |
| **[C8]** | Bộ bài tập – Chương 8 *Xây dựng phần mềm* | tr. 80–89 |
| **[C9]** | Bộ bài tập – Chương 9 *Đảm bảo chất lượng* (test case đăng nhập, tạo khoản thu, nộp tiền) | tr. 90–110 |
| **[PR01]** | Slide `IT3180-Pr01_Prj-C2_final.pdf` – Hướng dẫn bài tập: tài liệu trong quy trình | slide 5–16 |
| **[TLĐ]** | `03.-Tai-Lieu-Doc-IT3180.pdf` – mục 7.7.2 *Bối cảnh và yêu cầu sử dụng* (ví dụ chung cư, persona "Cô A") | tr. 233–236 |
| **[DCCT]** | `01. DCCT BLearning - IT3180 2025.pdf` – Đề cương học phần | mục 6, 7, 8 |
| **[SL]** | Các slide lý thuyết C1.x–C3.x (phần mềm, quy trình, Agile, Scrum) | Chỉ dùng làm cơ sở phương pháp, không chứa yêu cầu |

Với bài toán mới, nguồn chính của **yêu cầu nghiệp vụ** là [QĐ]. Bộ bài tập vẫn là nguồn cho **quy trình** (Agile, quản lý dự án, kiểm thử) và cho **bốn luồng** cùng các test case Chương 9 được giữ lại.

---

## 2. Quy ước nhãn

| Nhãn | Ý nghĩa |
|---|---|
| **[Nguồn: …]** / **[QĐ Q-xx]** | Thông tin có trong tài liệu hoặc đã được nhóm quyết định |
| **[Giả định]** | Điều nhóm phân tích tạm coi là đúng để tiếp tục; **phải** được xác nhận |
| **[Đề xuất]** | Ý kiến của người phân tích; chưa phải yêu cầu |
| **Mặc định tạm** | Câu trả lời tạm cho câu hỏi để sau (Q-48…Q-60), dùng đến khi nhóm quyết định trong sprint; Q-61 đến Q-63 phát sinh và chốt ngày 11/12/2026 |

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
doc/
├── README.md                          ← file này
├── 01-requirement-context/            ← Activity 1 của template WB-4 (Bước 1 → 6)
│   ├── BusinessProblem.md             Bước 1: Business Context + Business Problem Canvas
│   ├── RequirementClarification.md    Bước 2: Requirement Clarification Log (63 câu)
│   ├── ClarificationLog_TraLoi.xlsx   Bản Excel của Bước 2, có câu trả lời và ý kiến ban đầu của nhóm
│   ├── BusinessRules.md               Quy tắc nghiệp vụ BR-01…BR-39 và các câu để sau đã chốt
│   ├── UserStories.md                 Bước 3: User Story Backlog (US-01…US-37)
│   ├── AcceptanceCriteria.md          Bước 4: AC chi tiết cho US-15, US-18, US-22; AC rút gọn cho các story Must còn lại
│   ├── RequirementReview.md           Bước 5: Requirement Review + Top Risk Review
│   └── PrioritizedBacklog.md          Bước 6: MoSCoW + đầu vào cho Agile Project Plan
├── 02-system-analysis/                ← Quy trình phân tích 10 bước (mức khái niệm)
│   ├── 01-FunctionalRequirements.md   Mục 2: yêu cầu chức năng FR-01…FR-50
│   ├── 02-NonFunctionalRequirements.md Mục 2: yêu cầu phi chức năng NFR-01…NFR-39
│   ├── 03-UseCasesAndFlows.md         Mục 3: tác nhân, use case, luồng, trạng thái, phụ thuộc
│   ├── 04-ConceptualArchitecture.md   Mục 4: thành phần C1…C15, ranh giới module, lựa chọn kiến trúc
│   ├── 05-DataAnalysis.md             Mục 5: thực thể E01…E20, quan hệ, vòng đời, toàn vẹn, dữ liệu nhạy cảm
│   ├── 06-InterfaceAndIntegration.md  Mục 6: nhóm giao diện IF-01…IF-13, ma trận quyền, tích hợp
│   ├── 07-SecurityAndRisk.md          Mục 7: tài sản, ranh giới tin cậy, sổ rủi ro RK-01…RK-19
│   ├── 08-FeasibilityAndIssues.md     Mục 8: năng lực, điểm nghẽn, tranh chấp dữ liệu, đánh đổi
│   ├── 09-RequirementTraceability.md  Truy vết QĐ → BR → US → FR → UC → C → E → AC → RK
│   ├── 10-RecommendationsAndSummary.md Mục 9–10: khuyến nghị, quyết định, mức sẵn sàng
│   └── 11-ApiDesignNotes.md           Quyết định thiết kế API, ánh xạ AC và story → endpoint
├── 03-project-plan/                   ← Kế hoạch dự án theo template Agile của học phần
│   ├── SprintPlan.md                  Lịch sprint tuần 9 → 16, vai trò 8 thành viên, DoD, phương án cắt giảm
│   └── AgileProjectPlan.xlsx          Template `4 - Kế hoạch dự án theo nguyên tắc Agile.xlsx` đã điền (WBS, Gantt)
└── 99-archive/
    └── v0.1-bluemoon-ban-quan-tri/    Bản phân tích cũ, giữ để tham khảo, không cập nhật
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
| Bước 1 – Business Problem | v0.2 theo bài toán mới | Cần xác nhận quy trình as-is (A-01) |
| Bước 2 – Clarification Log | 63 câu: 58 Answered, 5 Không áp dụng; không còn câu mở | ☑ Chốt Q-01…Q-47 ngày 27/10, Q-48…Q-60 ngày 01/12, Q-61…Q-63 ngày 11/12/2026 |
| Bước 3 – User Stories | v0.2: 37 story (34 trong phạm vi, 3 để sau) | ☑ |
| Bước 4 – Acceptance Criteria | AC tóm tắt ở đây; AC chi tiết cho 34 story (307 AC) và 503 test case ở `report/us/` | ☑ |
| Bước 5 – Requirement Review | 19 vấn đề (3 High, 7 Medium, 9 Low) | ☑ D-16, D-17 đã chốt 09/11/2026 |
| Bước 6 – Prioritized Backlog | 13 Must (62 SP), 16 Should, 5 Could, 3 Won't | ☑ MVP đã chốt; Should, Could xác nhận ở Planning |
| Phân tích hệ thống (02) | v0.3: 11 file, cập nhật theo hiện trạng 11/12/2026 | ☑ |
| Agile Project Plan (03) | Sprint 1, 2 đã đóng; Sprint 3 đã cài đặt 19 story cam kết và 3 story Could, chờ Sprint Review ngày 13/12 | Cần điền người phụ trách các việc của Sprint 3 trong file Excel |

**Kết luận nhanh**: 34 story trong phạm vi đã được thiết kế, cài đặt và kiểm thử; 3 story Won't để phiên bản sau. Còn mở: CI tự động, sao lưu tự động ra ngoài Supabase. Chi tiết ở `02-system-analysis/10-RecommendationsAndSummary.md` (Phần C) và `report/project-report/report.md`.

---

## 6. Tóm tắt cho slide trình bày (theo mục *Deliverables* của WB-4)

| Nội dung slide | Lấy từ |
|---|---|
| 1. Business Problem: mục tiêu, 2 pain point chính, stakeholder chính | `BusinessProblem.md` mục 1, mục 3 |
| 2. Requirement Clarification: 3 quyết định quan trọng nhất, giả định còn lại | `RequirementClarification.md` mục 3; `BusinessProblem.md` mục 2 |
| 3. Requirement Package: 3 User Story ưu tiên, AC minh họa | `UserStories.md`, `AcceptanceCriteria.md` (US-15, ví dụ tính P101) |
| 4. Requirement Review: 3 vấn đề quan trọng nhất và cách xử lý | `RequirementReview.md` mục 2 |
| 5. Prioritized Backlog: danh sách Must Have cho MVP, luồng demo, quyết định Human | `PrioritizedBacklog.md` mục 3, mục 5 |
