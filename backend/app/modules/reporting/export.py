"""Export only the validated dashboard response. No second set of financial queries."""

from __future__ import annotations

import csv
from io import StringIO

from app.modules.reporting.schemas import AdminSummaryDTO

_LABELS = {
    "from": "Từ ngày",
    "to": "Đến trước ngày",
    "group_by": "Đơn vị thời gian",
    "payment_mode": "Chế độ giao dịch",
    "threshold": "Ngưỡng sắp hết",
    "top_n": "Số dòng xếp hạng",
    "timezone": "Múi giờ",
    "as_of": "Thời điểm tra cứu",
    "total_orders": "Đơn tạo trong kỳ",
    "cancelled_orders": "Đơn đã hủy",
    "cancellation_rate_pct": "Tỷ lệ hủy (%)",
    "paid_orders": "Đơn đã thu",
    "paid_revenue_vnd": "Tổng thu (VND)",
    "subtotal_vnd": "Tiền hàng (VND)",
    "discount_vnd": "Giảm giá (VND)",
    "shipping_vnd": "Phí giao (VND)",
    "issued_vouchers": "Voucher đã cấp",
    "used_vouchers": "Voucher đã dùng",
    "paid_voucher_discount_vnd": "Giảm từ voucher trên đơn đã thu (VND)",
    "total_categories": "Danh mục",
    "total_brands": "Thương hiệu",
    "total_products": "Mẫu sản phẩm",
    "active_products": "Mẫu đang bán",
    "total_variants": "SKU",
    "total_on_hand": "Tồn thực",
    "total_reserved": "Đang giữ",
    "low_stock_skus": "SKU sắp hết",
    "out_of_stock_skus": "SKU hết hàng",
    "active_voucher_releases": "Đợt voucher đang mở",
    "staff_count": "Nhân viên",
    "customer_count": "Khách hàng",
    "open_issues": "Yêu cầu đang mở",
    "product_name": "Tên sản phẩm",
    "product_code": "Mã mẫu",
    "available": "Số lượng khả dụng",
    "units_sold": "Số lượng đã bán",
    "issued": "Đã cấp",
    "used": "Đã dùng",
    "paid_discount_vnd": "Giảm trên đơn đã thu (VND)",
    "completed": "Đơn hoàn tất",
    "cancelled": "Đơn đã hủy",
}

# A single rectangular table can be filtered and pivoted in spreadsheet readers.
_GROUPS = {
    "revenue_by_method": ("Phương thức", ("method",)),
    "revenue_series": ("Kỳ thu", ("period_start", "method")),
    "top_products": ("Bán chạy", ("product_code",)),
    "low_stock_items": ("SKU sắp hết", ("sku",)),
    "voucher_performance": ("Đợt voucher", ("release_code",)),
    "staff_performance": ("Nhân viên", ("employee_code",)),
}


def _cell(value: object) -> object:
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")):
        return "'" + value
    return value


def summary_csv(report: AdminSummaryDTO) -> str:
    out = StringIO(newline="")
    out.write("\ufeff")
    writer = csv.writer(out)
    writer.writerow(["Nhóm", "Đối tượng", "Chỉ số", "Giá trị"])
    for key, value in report.model_dump(mode="json", by_alias=True).items():
        if key == "filters":
            for field, setting in value.items():
                writer.writerow(["Bộ lọc", "", _LABELS[field], setting])
        elif key == "orders_by_status":
            for status, count in value.items():
                writer.writerow(["Trạng thái đơn", _cell(status), "Số đơn", count])
        elif key in _GROUPS:
            label, identifiers = _GROUPS[key]
            for row in value:
                reference = " / ".join(row[field] for field in identifiers)
                for field, number in row.items():
                    if field not in identifiers:
                        writer.writerow(
                            [label, _cell(reference), _LABELS[field], _cell(number)]
                        )
        else:
            writer.writerow(["Tổng quan", "", _LABELS[key], value])
    return out.getvalue()
