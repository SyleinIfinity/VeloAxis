# Course Notes — Ôn tập phục vụ đồ án

## 23/11/2026 — FastAPI và PostgreSQL

| Nội dung | Điều cần hiểu | Liên hệ VeloAxis |
|---|---|---|
| Python, venv, Uvicorn | Chạy đúng môi trường; đọc lỗi import | Local setup, backend deploy |
| APIRouter, Swagger | Route theo tài nguyên, HTTP method, schema | API catalog, account, order |
| SQLAlchemy | Engine, pool, session, vòng đời kết nối | Quản lý kết nối database |
| Transaction | Flush, commit, rollback, close khác nhau | Tạo đơn và giữ tồn nhất quán |
| Alembic | Revision, migration, URL đúng, kiểm tra schema | DB dev chung |
| Hiệu năng | Đo vị trí chậm trước khi tối ưu | API, ảnh, DB, dịch vụ ngoài |

Bài thực hành: tạo bảng users bằng Alembic và model User.

## 07/12/2026 — RAG và tổ chức truy vấn

| Nội dung | Điều cần hiểu | Liên hệ VeloAxis |
|---|---|---|
| Nạp tài liệu | File → chia đoạn → embedding → lưu metadata/vector | Phương án mở rộng kho tư vấn |
| Truy xuất | Từ khóa và ngữ nghĩa, ghép hạng, lấy nguồn | Tìm kiếm thông số, tài liệu khi cần |
| Model và ORM | Schema, model, service; SQLAlchemy ORM/Core | Phân tách nghiệp vụ và dữ liệu |
| Ngữ cảnh | Câu hỏi nối tiếp cần giữ đúng đối tượng tham chiếu | Hỏi tiếp về SKU đã tư vấn |
| Hạn chế RAG | Chỉ lấy vài đoạn không đảm bảo toàn bộ nội dung | Không lấy giá/tồn hiện hành từ vector |

Bài thực hành: chuyển truy vấn SQL trong database.py sang SQLAlchemy, giữ nguyên ý nghĩa và đầu ra.

## 14/12/2026 — Kiểm chứng AI và giao đồ án

- Phân biệt mô hình embedding và mô hình sinh văn bản; đổi embedding phải kiểm tra tính tương thích.
- Kiểm chứng nội dung đã nạp, số đoạn, nguồn và kết quả truy xuất trước khi chỉnh prompt.
- Đổi SQL sang ORM phải giữ kết quả, điều kiện lọc và xếp hạng.
- Bài thực hành hỏi đáp PDF khác với đồ án shop. Không mặc định bắt buộc RAG/pgvector, lưu tài liệu hoặc dùng một model cụ thể.
- Đề cuối kỳ, các mốc và tiêu chí đánh giá được tách sang [final-project-requirements.md](final-project-requirements.md) và [assessment-criteria.md](assessment-criteria.md).

## Nguyên tắc áp dụng

1. Hiểu luồng từ request đến dữ liệu và kết quả; không chỉ kiểm tra HTTP 200.
2. Dùng kiến thức đã học để giải thích quyết định kỹ thuật và tái hiện kết quả.
3. Không lấy ví dụ schema, model, thông số RAG hoặc lệnh bài thực hành làm yêu cầu cố định của VeloAxis.
