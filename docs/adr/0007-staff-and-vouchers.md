# ADR-0007 — Vai trò Staff và voucher theo đợt

**Status:** Accepted · Phần một SPA được [ADR-0008](0008-storefront-and-backoffice.md) thay thế.

## Bối cảnh

Nhân viên cần xử lý công việc mà không cần toàn quyền quản trị. Cửa hàng muốn chuẩn bị chương trình trước, công bố nhiều lần và tặng ưu đãi cho khách thân quen. Hạ giá trực tiếp trên SKU làm mất khả năng phân biệt người nhận và điều kiện sử dụng.

## Quyết định

- Staff và Admin dùng Backoffice, khách hàng dùng Storefront theo [ADR-0008](0008-storefront-and-backoffice.md). [ERD v7](../architecture/erd-v7/ERD-v7.md) tách tài khoản và phiên của hai nhóm. Admin tạo tài khoản làm việc và gửi lời mời qua Gmail. FastAPI quyết định quyền theo vai trò, trạng thái và phân công.
- Chỉ Admin được khóa hoặc mở khóa tài khoản khách. Xem [phạm vi quyền đã triển khai và dự kiến](../architecture/api-permissions.md).
- Admin quản lý giá niêm yết. Mọi ưu đãi đi qua voucher. Tách chương trình tái sử dụng, từng đợt phát hành và lượt thuộc về khách. Admin phát hành công khai hoặc tặng riêng qua Gmail. Staff vận hành theo phân công.
- FastAPI sở hữu báo giá, đơn, tồn và lượt voucher. Giữ [ADR-0005](0005-serverless-integrations.md) cho Stripe và gửi thư.

## Lựa chọn đã cân nhắc và hệ quả

Dùng chung tài khoản Admin gây khó truy trách nhiệm. Sửa giá SKU theo chiến dịch khiến khách chưa thu thập cũng thấy giá đã giảm. Tách vai trò và đợt phát hành cần quản lý lời mời, ví voucher, phân công, nhật ký và xử lý đồng thời khi giữ lượt.

Quyết định này ghi nhận hướng nghiệp vụ. Quy tắc hạn mức, phạm vi thao tác cụ thể và chi tiết kỹ thuật xem [phương án triển khai](../requirements/roles-and-vouchers.md). Việc áp dụng cần migration và cập nhật hợp đồng riêng.
