# ADR-0006 — Shared AI Inference

**Status:** Accepted

## Context

VeloAxis cần chatbot tư vấn sản phẩm và chatbot quản trị với dữ liệu, quyền truy cập khác nhau, trong ngân sách đồ án hạn chế.

## Decision

- Một dịch vụ Ollama + Qwen3 4B Q4_K_M trên Cloud Run dùng chung cho hai chatbot.
- FastAPI quản lý scope, hội thoại, tool whitelist và truy vấn dữ liệu qua service; inference không có quyền DB.
- P0 dùng truy vấn cấu trúc để lấy giá, tồn và số liệu thực; RAG chỉ bổ sung khi có nhu cầu được duyệt.

## Alternatives

- Hai inference service: cách ly tài nguyên tốt hơn nhưng tăng cấu hình, chi phí và vận hành.
- LLM API managed: ít quản trị hơn nhưng phụ thuộc giá, quota và nhà cung cấp.
- Cho model truy cập SQL trực tiếp: giảm code tool nhưng không đáp ứng kiểm soát quyền và tính đúng nghiệp vụ.

## Consequences

- Dùng chung model, không dùng chung quyền hoặc lịch sử. Admin chatbot chỉ đọc.
- Phải đo cold/warm latency, RAM, độ chính xác và chi phí; cấu hình thử nghiệm chưa phải cam kết hiệu năng.
- Catalog và checkout không phụ thuộc AI; xử lý lỗi inference tại Backend.

**Thiết kế:** [Chatbot Design](../architecture/chatbot-design.md).
