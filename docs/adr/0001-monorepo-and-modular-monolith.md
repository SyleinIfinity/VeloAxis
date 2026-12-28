# ADR-0001 — Monorepo + Modular Monolith

**Status:** Accepted · Phần một SPA được [ADR-0008](0008-storefront-and-backoffice.md) thay thế.

## Context

Nhóm nhỏ, thời gian phát triển ngắn. Các chức năng dùng chung dữ liệu và hợp đồng API nhưng có nhiều đơn vị triển khai.

## Decision

- Một repository chứa FastAPI, hai ứng dụng React (Storefront và Backoffice), serverless functions, contracts và hạ tầng. Hai ứng dụng dùng chung [ERD v7](../architecture/erd-v7/ERD-v7.md) thông qua API.
- FastAPI tổ chức theo module nghiệp vụ, sở hữu dữ liệu và transaction PostgreSQL.
- Các deployable có dependency, test và pipeline riêng; giao tiếp qua contract, không import source lẫn nhau.

## Alternatives

- Multirepo: tách quyền và release tốt hơn, nhưng tăng chi phí đồng bộ schema, API và PR.
- Microservices theo nghiệp vụ: tăng độ phức tạp giao dịch phân tán và vận hành, chưa phù hợp quy mô nhóm.

## Consequences

- Thay đổi liên thành phần có thể review trong một PR.
- Cần giữ ranh giới module và CI theo phạm vi; monorepo không đồng nghĩa mọi thành phần deploy cùng lúc.

**Thiết kế:** [System Architecture](../architecture/system-architecture.md).

**Lịch sử** — Ban đầu Customer và Admin dùng chung một SPA, sau đó [ADR-0007](0007-staff-and-vouchers.md) bổ sung Staff. [ADR-0008](0008-storefront-and-backoffice.md) tách hai ứng dụng và giữ nguyên monorepo cùng modular monolith.
