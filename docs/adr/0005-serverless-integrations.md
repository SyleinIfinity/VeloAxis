# ADR-0005 — Serverless Integrations

**Status:** Accepted

## Context

Stripe và Mailtrap là yêu cầu môn học. Các tích hợp có secret, lỗi mạng và chu kỳ retry khác biệt với nghiệp vụ cửa hàng.

## Decision

- Triển khai Stripe Checkout, Stripe Webhook và Mailtrap thành các Cloud Run functions/HTTP services độc lập.
- Checkout và Mail private; Webhook public HTTPS, xác thực chữ ký Stripe và chuyển event qua internal API đã xác thực.
- Functions không truy cập PostgreSQL. Backend sở hữu đối soát, đơn hàng, tồn kho và email outbox; giao tiếp qua contracts versioned.
- Dùng Stripe Test Mode và Mailtrap Sandbox cho đồ án.

## Alternatives

- Gọi provider trực tiếp trong Backend: ít network hop nhưng gom secret, callback và lỗi tích hợp vào API.
- Để Functions tự cập nhật DB: giảm một lần gọi nhưng phá ranh giới transaction và quyền sở hữu dữ liệu.

## Consequences

- Deploy, cấp quyền và cô lập lỗi độc lập; phát sinh độ trễ mạng và nhu cầu idempotency.
- Không xác nhận đơn từ redirect; email thất bại không đảo giao dịch. Retry và đối soát theo thiết kế, không gửi lặp mù.
- Hạn phiên Stripe và chính sách giữ tồn phải kiểm chứng, thống nhất trước implementation.

**Thiết kế:** [Integration Design](../architecture/integration-design.md).
