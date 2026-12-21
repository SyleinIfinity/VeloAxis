# Git Workflow

## 1. Branch

Đề xuất trunk-based đơn giản cho nhóm 7 người. Chưa cần nhánh develop riêng.

| Nhánh | Mục đích |
|---|---|
| main | Bản ổn định, luôn có thể build |
| feature/<scope>-<task> | Chức năng mới |
| fix/<scope>-<task> | Sửa lỗi |
| docs/<topic> | Tài liệu |
| chore/<task> | Tooling, cấu hình |

Không push trực tiếp main trừ bootstrap được nhóm trưởng kiểm soát. Merge qua PR, ít nhất một người review ngoài tác giả, CI đạt. Thay đổi schema/contracts/hạ tầng cần nhóm trưởng hoặc người sở hữu review.

## 2. Quy trình

```bash
git switch main
git pull --ff-only
git switch -c feature/catalog-product-variants
# Sửa phạm vi được giao, test trước commit.
git add <files>
git commit -m "feat(catalog): add product variants"
git push -u origin feature/catalog-product-variants
```

Tạo PR; cập nhật theo main khi cần, giải quyết conflict trên nhánh riêng. Không force-push nhánh chung. Sau merge, cập nhật main và xóa nhánh đã hoàn thành. Ưu tiên merge commit hoặc squash theo thống nhất nhóm; giữ tác giả và lịch sử đóng góp thật, không tạo commit giả chỉ lấy điểm.

## 3. Commit và PR

Dùng Conventional Commits: feat, fix, refactor, test, docs, chore, ci, build. Một commit có một mục đích, không commit WIP chứa secrets.

PR cần có:

- Mục tiêu và FR/BR/AT liên quan.
- Những thay đổi chính, test đã chạy và kết quả thật.
- Migration, contract, env mới hoặc yêu cầu deploy nếu có.
- Nếu cần minh chứng, che dữ liệu nhạy cảm và đính kèm ảnh trực tiếp vào PR, không commit ảnh bàn giao.
- Các vấn đề chưa xử lý.

Khi bàn giao nhiệm vụ, viết báo cáo theo [mẫu chung](../team/report/README.md) tại `docs/team/report/STT-ho-ten-rp.md` (STT lấy từ tên file nhiệm vụ đang làm) và gắn liên kết vào PR. Trước khi commit hoặc bàn giao, xóa kế hoạch tạm khỏi `docs/` và kiểm tra không còn bản sao trong repo.

## 4. CI theo phạm vi

| Path | Kiểm tra |
|---|---|
| backend/** | Ruff, typecheck nếu đã cấu hình, pytest, migration, OpenAPI |
| frontend/** | ESLint, typecheck, Vitest, build |
| functions/** | Unit/contract test từng deployment |
| contracts/** | Producer/consumer, generated client drift |
| infrastructure/** | fmt/validate/plan |
| tests/e2e/** | Playwright trên môi trường test |
| docs/**, knowledge/** | Kiểm tra tài liệu nếu có, không deploy |

PR thay đổi DB/contract phải chạy check các consumer liên quan. CI test cô lập; không tự migrate shared/dev hoặc apply Terraform từ PR. Merge không tự đưa thay đổi lên demo nếu chưa có release được duyệt; quy trình deploy tại deployment-guide.md.

## 5. Phối hợp

- Nhóm trưởng quản lý CODEOWNERS/branch protection và bootstrap.
- Làm theo nhiệm vụ đã thống nhất; báo sớm khi cần đổi schema, API, file shared hoặc có dependency từ thành viên khác.
- Không ghi đè migration/contract do người khác đang làm. Review khi thay đổi nhiều module.
