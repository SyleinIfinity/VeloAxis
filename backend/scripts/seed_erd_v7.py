"""Idempotent local seed for VeloAxis ERD v7 (42 tables, separated Customer & Internal accounts)."""

from __future__ import annotations

import argparse
from datetime import UTC, datetime, timedelta
from typing import Any

from pydantic import SecretStr
from sqlalchemy import select
from sqlalchemy.orm import Session

import app.db.registry  # noqa: F401
from app.core.codes import (
    next_brand_code,
    next_category_code,
    next_customer_code,
    next_employee_code,
    next_product_code,
    next_program_code,
    next_release_code,
)
from app.core.config import Settings
from app.core.security import hash_password
from app.db.session import database_engine
from app.modules.catalog.models import (
    Brand,
    Category,
    Product,
    ProductImage,
    ProductVariant,
)
from app.modules.inventory.models import Inventory, StockMovement
from app.modules.media.models import MediaAsset
from app.modules.notifications import service as notif_service
from app.modules.users.models import Customer, CustomerAddress, InternalAccount
from app.modules.vouchers import service as voucher_service
from app.modules.vouchers.models import (
    CustomerVoucher,
    VoucherProgram,
    VoucherRecipient,
    VoucherRelease,
)
from scripts.isolated_db import isolated_dsn, local_dsn

CATEGORY_COVERS: dict[str, tuple[str, str]] = {
    "road": ("public/storefront/categories/road.jpg", "image/jpeg"),
    "mtb": ("public/storefront/categories/mtb.jpg", "image/jpeg"),
    "city": ("public/storefront/categories/city.jpg", "image/jpeg"),
    "gravel": ("public/catalog/photos/urban.png", "image/png"),
    "folding": ("public/catalog/photos/escape.png", "image/png"),
    "helmet": ("public/storefront/categories/helmet.jpg", "image/jpeg"),
    "light": ("public/catalog/photos/helmet-closeup.png", "image/png"),
    "lock": ("public/catalog/photos/r1-closeup.png", "image/png"),
    "pump": ("public/storefront/categories/gear.jpg", "image/jpeg"),
    "bottle": ("public/catalog/photos/bottle.png", "image/png"),
    "bag": ("public/catalog/photos/sprint.png", "image/png"),
    "gloves": ("public/catalog/photos/helmet.png", "image/png"),
}

CATEGORIES: list[tuple[str, str, str, int]] = [
    ("road", "BIKE", "Xe đạp đường trường (Road Bike)", 1),
    ("mtb", "BIKE", "Xe đạp địa hình (MTB)", 2),
    ("city", "BIKE", "Xe đạp đường phố (Touring / City)", 3),
    ("gravel", "BIKE", "Xe đạp Gravel", 4),
    ("folding", "BIKE", "Xe đạp gấp (Folding Bike)", 5),
    ("helmet", "ACCESSORY", "Mũ bảo hiểm", 6),
    ("light", "ACCESSORY", "Đèn xe đạp", 7),
    ("lock", "ACCESSORY", "Khóa xe đạp", 8),
    ("pump", "ACCESSORY", "Bơm & Dụng cụ sửa chữa", 9),
    ("bottle", "ACCESSORY", "Bình nước & Gọng bình", 10),
    ("bag", "ACCESSORY", "Túi xe đạp", 11),
    ("gloves", "ACCESSORY", "Găng tay & Kính đạp xe", 12),
]

BRANDS: list[tuple[str, str, str]] = [
    ("giant", "Giant", "Đài Loan"),
    ("trek", "Trek", "Hoa Kỳ"),
    ("merida", "Merida", "Đài Loan"),
    ("liv", "Liv", "Đài Loan"),
    ("dahon", "Dahon", "Hoa Kỳ"),
    ("trinx", "TrinX", "Trung Quốc"),
    ("giro", "Giro", "Hoa Kỳ"),
    ("cateye", "CatEye", "Nhật Bản"),
    ("abus", "ABUS", "Đức"),
    ("topeak", "Topeak", "Đài Loan"),
    ("zefal", "Zéfal", "Pháp"),
    ("shimano", "Shimano", "Nhật Bản"),
]

PRODUCTS: list[dict[str, Any]] = [
    {
        "id": "giant-contend-3",
        "kind": "BIKE",
        "category_id": "road",
        "brand_id": "giant",
        "name": "Giant Contend 3",
        "model_name": "Contend 3",
        "model_year": 2025,
        "warranty_months": 60,
        "short_description": "Xe đạp đường trường khung nhôm ALUXX bền nhẹ, bộ truyền động Shimano Claris 16 tốc độ.",
        "description": "Giant Contend 3 được thiết kế cho người mới bước vào bộ môn Road Bike và các chặng đường dài cuối tuần. Khung nhôm ALUXX-Grade giúp truyền lực mượt mà, kết hợp phuộc nhôm và lốp 700x28c ổn định.",
        "specs": {
            "bicycle_type": "Road Bike",
            "frame_material": "Nhôm ALUXX-Grade",
            "fork_type": "Phuộc nhôm OverDrive",
            "brake_type": "Phanh vành Tektro TK-B177",
            "drivetrain": "Shimano Claris 2x8",
            "speeds": 16,
            "wheel_diameter": "700c",
            "tire_spec": "Giant S-R3 AC 700x28c",
            "weight_kg": 9.8,
        },
        "photo": "public/catalog/photos/contend.png",
        "variants": [
            {
                "sku": "GNT-CTD3-BLK-S",
                "color": "Đen",
                "size": "S",
                "list_price": 15990000,
                "stock": 8,
                "barcode": "4712878100011",
            },
            {
                "sku": "GNT-CTD3-BLK-M",
                "color": "Đen",
                "size": "M",
                "list_price": 15990000,
                "stock": 10,
                "barcode": "4712878100028",
            },
            {
                "sku": "GNT-CTD3-BLU-M",
                "color": "Xanh dương",
                "size": "M",
                "list_price": 16290000,
                "stock": 6,
            },
        ],
    },
    {
        "id": "trek-domane-al-2-gen-4",
        "kind": "BIKE",
        "category_id": "road",
        "brand_id": "trek",
        "name": "Trek Domane AL 2 Gen 4",
        "model_name": "Domane AL 2 Gen 4",
        "model_year": 2025,
        "warranty_months": 60,
        "short_description": "Road endurance khung 100 Series Alpha Aluminum, phuộc carbon toàn phần, phanh đĩa cơ.",
        "description": "Trek Domane AL 2 Gen 4 mang lại tư thế ngồi thoải mái cho các chuyến đi dài, hỗ trợ lốp lên tới 38mm và đi dây âm sườn gọn gàng.",
        "specs": {
            "bicycle_type": "Road Endurance",
            "frame_material": "100 Series Alpha Aluminum",
            "fork_type": "Domane AL Carbon",
            "brake_type": "Phanh đĩa cơ Tektro C550",
            "drivetrain": "Shimano Claris R2000 2x8",
            "speeds": 16,
            "wheel_diameter": "700c",
            "tire_spec": "Bontrager R1 700x32c",
            "weight_kg": 10.5,
        },
        "photo": "public/catalog/photos/sprint.png",
        "variants": [
            {
                "sku": "TRK-DAL2-BLK-52",
                "color": "Đen nhám",
                "size": "52",
                "list_price": 24900000,
                "stock": 5,
            },
            {
                "sku": "TRK-DAL2-RED-54",
                "color": "Đỏ Crimson",
                "size": "54",
                "list_price": 24900000,
                "stock": 4,
            },
        ],
    },
    {
        "id": "merida-scultura-100",
        "kind": "BIKE",
        "category_id": "road",
        "brand_id": "merida",
        "name": "Merida Scultura 100",
        "model_name": "Scultura 100",
        "model_year": 2025,
        "warranty_months": 60,
        "short_description": "Road khung nhôm Scultura Lite kết hợp phuộc full carbon siêu nhẹ.",
        "description": "Merida Scultura 100 hướng đến tốc độ linh hoạt trên đường bằng và leo dốc nhờ trọng lượng nhẹ và bộ số Shimano Claris chính xác.",
        "specs": {
            "bicycle_type": "Road Bike",
            "frame_material": "Scultura Lite 6066 Aluminum",
            "fork_type": "Scultura CF2 Full Carbon",
            "brake_type": "Phanh vành Lee Chi",
            "drivetrain": "Shimano Claris 2x8",
            "speeds": 16,
            "wheel_diameter": "700c",
            "tire_spec": "Maxxis Pursuer 700x25c",
            "weight_kg": 9.4,
        },
        "photo": "public/catalog/photos/r1-black.png",
        "variants": [
            {
                "sku": "MRD-SC100-WHT-S",
                "color": "Trắng ngọc",
                "size": "S",
                "list_price": 18500000,
                "stock": 7,
            },
            {
                "sku": "MRD-SC100-BLK-M",
                "color": "Đen bạc",
                "size": "M",
                "list_price": 18500000,
                "stock": 9,
            },
        ],
    },
    {
        "id": "giant-talon-2",
        "kind": "BIKE",
        "category_id": "mtb",
        "brand_id": "giant",
        "name": "Giant Talon 2",
        "model_name": "Talon 2",
        "model_year": 2025,
        "warranty_months": 60,
        "short_description": "Xe đạp địa hình MTB khung nhôm ALUXX, phanh đĩa thủy lực Tektro, phuộc nhún khóa hành trình.",
        "description": "Giant Talon 2 chinh phục đường đất đá và đường phố êm ái nhờ phuộc SR Suntour 100mm và phanh đĩa thủy lực mạnh mẽ.",
        "specs": {
            "bicycle_type": "MTB Hardtail",
            "frame_material": "Nhôm ALUXX-Grade",
            "fork_type": "SR Suntour XCM30 100mm",
            "brake_type": "Phanh đĩa thủy lực Tektro HDC M275",
            "drivetrain": "Shimano Altus / MicroSHIFT 2x9",
            "speeds": 18,
            "wheel_diameter": "29 inch",
            "tire_spec": "Kenda Booster 29x2.2",
            "weight_kg": 13.6,
        },
        "photo": "public/catalog/photos/trail.png",
        "variants": [
            {
                "sku": "GNT-TLN2-GRY-M",
                "color": "Xám xi măng",
                "size": "M",
                "list_price": 13990000,
                "stock": 12,
            },
            {
                "sku": "GNT-TLN2-BLU-L",
                "color": "Xanh rêu",
                "size": "L",
                "list_price": 13990000,
                "stock": 8,
            },
        ],
    },
    {
        "id": "trek-marlin-6-gen-3",
        "kind": "BIKE",
        "category_id": "mtb",
        "brand_id": "trek",
        "name": "Trek Marlin 6 Gen 3",
        "model_name": "Marlin 6 Gen 3",
        "model_year": 2025,
        "warranty_months": 60,
        "short_description": "MTB địa hình khung Alpha Silver Aluminum, Shimano CUES 1x10, phuộc RockShox Judy.",
        "description": "Trek Marlin 6 Gen 3 sở hữu hình học hiện đại giúp đổ dốc tự tin, đi kèm bộ số 1 đĩa 10 líp Shimano CUES bền bỉ.",
        "specs": {
            "bicycle_type": "MTB Trail",
            "frame_material": "Alpha Silver Aluminum",
            "fork_type": "RockShox Judy 100mm",
            "brake_type": "Phanh đĩa thủy lực Tektro HD-M275",
            "drivetrain": "Shimano CUES U6000 1x10",
            "speeds": 10,
            "wheel_diameter": "29 inch",
            "tire_spec": "Maxxis Ikon 29x2.35",
            "weight_kg": 14.1,
        },
        "photo": "public/catalog/photos/summit.png",
        "variants": [
            {
                "sku": "TRK-MR6-BLK-M",
                "color": "Đen Matte",
                "size": "M",
                "list_price": 19500000,
                "stock": 6,
            },
            {
                "sku": "TRK-MR6-GRN-L",
                "color": "Xanh lá rừng",
                "size": "L",
                "list_price": 19500000,
                "stock": 5,
            },
        ],
    },
    {
        "id": "trinx-m1000-pro",
        "kind": "BIKE",
        "category_id": "mtb",
        "brand_id": "trinx",
        "name": 'TrinX M1000 Pro 29"',
        "model_name": "M1000 Pro",
        "model_year": 2025,
        "warranty_months": 36,
        "short_description": "MTB tầm giá dễ tiếp cận, khung nhôm đi dây âm sườn, phanh đĩa dầu Shimano MT200.",
        "description": "TrinX M1000 Pro là lựa chọn hàng đầu cho sinh viên và người mới tập đạp xe địa hình với 30 tốc độ L-TWOO A7.",
        "specs": {
            "bicycle_type": "MTB Hardtail",
            "frame_material": "Nhôm 6061 đi dây âm",
            "fork_type": "Phuộc dầu có khóa hành trình",
            "brake_type": "Phanh đĩa dầu Shimano MT200",
            "drivetrain": "L-TWOO A7 3x10",
            "speeds": 30,
            "wheel_diameter": "29 inch",
            "tire_spec": "CST Jack Rabbit 29x2.1",
            "weight_kg": 14.2,
        },
        "photo": "public/catalog/photos/r1-green.png",
        "variants": [
            {
                "sku": "TNX-M1000-BLK-M",
                "color": "Đen đỏ",
                "size": "M",
                "list_price": 8490000,
                "stock": 15,
            },
            {
                "sku": "TNX-M1000-GRY-L",
                "color": "Xám đen",
                "size": "L",
                "list_price": 8490000,
                "stock": 10,
            },
        ],
    },
    {
        "id": "giant-escape-2-disc",
        "kind": "BIKE",
        "category_id": "city",
        "brand_id": "giant",
        "name": "Giant Escape 2 Disc",
        "model_name": "Escape 2 Disc",
        "model_year": 2025,
        "warranty_months": 60,
        "short_description": "Xe đạp đường phố đi làm & thể thao đa dụng, phanh đĩa thủy lực an toàn dưới mưa.",
        "description": "Giant Escape 2 Disc tối ưu cho di chuyển hằng ngày trong đô thị nhờ khung nhôm nhẹ, tư thế ngồi thẳng lưng và lốp chống thủng 700x38c.",
        "specs": {
            "bicycle_type": "City / Hybrid",
            "frame_material": "Nhôm ALUXX-Grade",
            "fork_type": "Phuộc nhôm cứng",
            "brake_type": "Phanh đĩa thủy lực Tektro HD-R280",
            "drivetrain": "Shimano Altus 2x8",
            "speeds": 16,
            "wheel_diameter": "700c",
            "tire_spec": "Giant S-X2 Puncture Protect 700x38c",
            "weight_kg": 11.4,
        },
        "photo": "public/catalog/photos/escape.png",
        "variants": [
            {
                "sku": "GNT-ESC2-BLK-S",
                "color": "Đen bóng",
                "size": "S",
                "list_price": 12490000,
                "stock": 14,
            },
            {
                "sku": "GNT-ESC2-BLU-M",
                "color": "Xanh Navy",
                "size": "M",
                "list_price": 12490000,
                "stock": 11,
            },
        ],
    },
    {
        "id": "liv-alight-2-dd-disc",
        "kind": "BIKE",
        "category_id": "city",
        "brand_id": "liv",
        "name": "Liv Alight 2 DD Disc",
        "model_name": "Alight 2 DD Disc",
        "model_year": 2025,
        "warranty_months": 60,
        "short_description": "Xe đạp đường phố thiết kế riêng cho nữ với khung hạ thấp dễ lên xuống, phanh đĩa thủy lực.",
        "description": "Liv Alight 2 DD Disc mang lại sự thanh lịch và nhẹ nhàng khi đi làm, dạo phố hay tập thể dục cuối tuần.",
        "specs": {
            "bicycle_type": "City Women",
            "frame_material": "Nhôm ALUXX-Grade Step-Through",
            "fork_type": "Phuộc nhôm cứng",
            "brake_type": "Phanh đĩa thủy lực Tektro",
            "drivetrain": "Shimano Altus 2x8",
            "speeds": 16,
            "wheel_diameter": "700c",
            "tire_spec": "Giant S-X2 700x38c",
            "weight_kg": 11.2,
        },
        "photo": "public/catalog/photos/city.png",
        "variants": [
            {
                "sku": "LIV-ALG2-MNT-XS",
                "color": "Xanh bạc hà",
                "size": "XS",
                "list_price": 12890000,
                "stock": 9,
            },
            {
                "sku": "LIV-ALG2-WHT-S",
                "color": "Trắng kem",
                "size": "S",
                "list_price": 12890000,
                "stock": 8,
            },
        ],
    },
    {
        "id": "giant-revolt-2",
        "kind": "BIKE",
        "category_id": "gravel",
        "brand_id": "giant",
        "name": "Giant Revolt 2",
        "model_name": "Revolt 2",
        "model_year": 2025,
        "warranty_months": 60,
        "short_description": "Xe đạp Gravel đa địa hình, phuộc Composite, bộ truyền động Shimano Sora 2x9.",
        "description": "Giant Revolt 2 sẵn sàng băng qua cả đường nhựa lẫn đường sỏi nhờ flip-chip điều chỉnh chiều dài trục sau và lốp không săm 700x38c.",
        "specs": {
            "bicycle_type": "Gravel Bike",
            "frame_material": "Nhôm ALUXX-Grade Flip-Chip",
            "fork_type": "Advanced-Grade Composite",
            "brake_type": "Phanh đĩa cơ Tektro MD-C550",
            "drivetrain": "Shimano Sora 2x9",
            "speeds": 18,
            "wheel_diameter": "700c",
            "tire_spec": "Giant CrossCut AT 2 700x38c",
            "weight_kg": 10.6,
        },
        "photo": "public/catalog/photos/urban.png",
        "variants": [
            {
                "sku": "GNT-RVT2-KHK-M",
                "color": "Xanh Khaki",
                "size": "M",
                "list_price": 28900000,
                "stock": 4,
            },
            {
                "sku": "GNT-RVT2-BLK-L",
                "color": "Đen Carbon",
                "size": "L",
                "list_price": 28900000,
                "stock": 3,
            },
        ],
    },
    {
        "id": "dahon-mariner-d8",
        "kind": "BIKE",
        "category_id": "folding",
        "brand_id": "dahon",
        "name": "Dahon Mariner D8",
        "model_name": "Mariner D8",
        "model_year": 2025,
        "warranty_months": 36,
        "short_description": "Xe đạp gấp bánh 20 inch chống gỉ sét vượt trội, gấp gọn trong 15 giây để mang lên ô tô/tàu điện.",
        "description": "Dahon Mariner D8 là mẫu xe gấp bán chạy hàng đầu thế giới với khung nhôm Dalloy nhẹ, 8 tốc độ và baga chắn bùn sẵn có.",
        "specs": {
            "bicycle_type": "Folding Bike",
            "frame_material": "Nhôm Dalloy Sonus",
            "fork_type": "Thép Hi-Ten chống gỉ",
            "brake_type": "Phanh V hợp kim nhôm",
            "drivetrain": "Shimano Altus 8 tốc độ",
            "speeds": 8,
            "wheel_diameter": "20 inch",
            "tire_spec": "Dahon Custom 20x1.75",
            "weight_kg": 12.4,
        },
        "photo": "public/catalog/photos/urban.png",
        "variants": [
            {
                "sku": "DHN-MRD8-SLV-20",
                "color": "Bạc brushed",
                "size": "20 inch",
                "list_price": 15990000,
                "stock": 7,
            },
            {
                "sku": "DHN-MRD8-BLK-20",
                "color": "Đen nhám",
                "size": "20 inch",
                "list_price": 15990000,
                "stock": 6,
            },
        ],
    },
    {
        "id": "giro-agilis-mips",
        "kind": "ACCESSORY",
        "category_id": "helmet",
        "brand_id": "giro",
        "name": "Giro Agilis MIPS",
        "model_name": "Agilis MIPS",
        "model_year": 2025,
        "warranty_months": 12,
        "short_description": "Mũ bảo hiểm Road/Gravel tích hợp công nghệ chống chấn động xoay MIPS, 32 khe thoáng gió.",
        "description": "Giro Agilis MIPS mang đến độ an toàn cao với vỏ In-Mold Polycarbonate và hệ thống chỉnh vòng đầu Roc Loc 5.5 MIPS.",
        "specs": {
            "accessory_type": "Helmet",
            "material": "Polycarbonate In-Mold + EPS + MIPS",
            "weight_g": 280,
        },
        "photo": "public/catalog/photos/helmet.png",
        "variants": [
            {
                "sku": "GIR-AGLM-BLK-M",
                "color": "Đen nhám",
                "size": "M (55-59cm)",
                "option_values": {"head_cm": "55-59"},
                "list_price": 2450000,
                "stock": 18,
            },
            {
                "sku": "GIR-AGLM-ORG-M",
                "color": "Cam thể thao",
                "size": "M (55-59cm)",
                "option_values": {"head_cm": "55-59"},
                "list_price": 2450000,
                "stock": 12,
            },
            {
                "sku": "GIR-AGLM-WHT-L",
                "color": "Trắng bóng",
                "size": "L (59-63cm)",
                "option_values": {"head_cm": "59-63"},
                "list_price": 2450000,
                "stock": 10,
            },
        ],
    },
    {
        "id": "cateye-ampp-400",
        "kind": "ACCESSORY",
        "category_id": "light",
        "brand_id": "cateye",
        "name": "CatEye AMPP 400 (HL-EL084RC)",
        "model_name": "AMPP 400",
        "model_year": 2025,
        "warranty_months": 12,
        "short_description": "Đèn pha trước 400 lumen sạc USB, công nghệ thấu kính OptiCube chống chói, chuẩn chống nước IPX4.",
        "description": "CatEye AMPP 400 chiếu sáng rộng hai bên đường, đi kèm ngàm FlexTight tháo lắp nhanh không cần dụng cụ.",
        "specs": {
            "accessory_type": "Front Light",
            "material": "Nhựa ABS + thấu kính OptiCube",
            "weight_g": 117,
        },
        "photo": "public/catalog/photos/helmet-closeup.png",
        "variants": [
            {
                "sku": "CTE-A400-BLK-400",
                "color": "Đen",
                "size": None,
                "option_values": {"lumen": "400lm"},
                "list_price": 890000,
                "stock": 25,
            },
        ],
    },
    {
        "id": "abus-ultra-410",
        "kind": "ACCESSORY",
        "category_id": "lock",
        "brand_id": "abus",
        "name": "ABUS Ultra 410 (Khóa chữ U)",
        "model_name": "Ultra 410",
        "model_year": 2025,
        "warranty_months": 24,
        "short_description": "Khóa chữ U thép tôi cứng 12mm chuẩn bảo mật ABUS cấp 8/15, kèm giá gắn khung SH34.",
        "description": "ABUS Ultra 410 bảo vệ xe đạp an toàn ở khu vực đô thị nhờ chốt khóa kép hai đầu và ổ khóa chống dò bi.",
        "specs": {
            "accessory_type": "U-Lock",
            "material": "Thép tôi cứng 12mm",
            "weight_g": 1050,
        },
        "photo": "public/catalog/photos/r1-closeup.png",
        "variants": [
            {
                "sku": "ABS-U410-GRN-180",
                "color": "Xanh đen",
                "size": "180mm",
                "option_values": {"length_mm": "180"},
                "list_price": 1450000,
                "stock": 15,
            },
        ],
    },
    {
        "id": "topeak-joeblow-sport-3",
        "kind": "ACCESSORY",
        "category_id": "pump",
        "brand_id": "topeak",
        "name": "Topeak JoeBlow Sport III",
        "model_name": "JoeBlow Sport III",
        "model_year": 2025,
        "warranty_months": 12,
        "short_description": "Bơm đứng thân thép áp suất 160 PSI có đồng hồ lớn 3 inch, đầu bơm TwinHead tương thích van Pháp & Mỹ.",
        "description": "Topeak JoeBlow Sport III là mẫu bơm sàn huyền thoại với độ bền vượt trội cho cả xe Road lẫn MTB.",
        "specs": {
            "accessory_type": "Floor Pump",
            "material": "Thép sơn tĩnh điện",
            "weight_g": 1680,
        },
        "photo": "public/catalog/photos/r1-closeup.png",
        "variants": [
            {
                "sku": "TPK-JBS3-YLW-STD",
                "color": "Vàng đen",
                "size": None,
                "option_values": {"max_psi": "160psi"},
                "list_price": 1350000,
                "stock": 14,
            },
        ],
    },
    {
        "id": "zefal-sense-pro-65",
        "kind": "ACCESSORY",
        "category_id": "bottle",
        "brand_id": "zefal",
        "name": "Zéfal Sense Pro (BPA-Free)",
        "model_name": "Sense Pro",
        "model_year": 2025,
        "warranty_months": 6,
        "short_description": "Bình nước thể thao sản xuất tại Pháp không mùi nhựa, van khóa chống rò Pro-Cap.",
        "description": "Zéfal Sense Pro dùng nhựa Polypropylene mềm dễ bóp khi đạp xe, có 2 dung tích 650ml và 800ml trên cùng màu đen.",
        "specs": {
            "accessory_type": "Water Bottle",
            "material": "Polypropylene BPA-Free",
            "weight_g": 79,
        },
        "photo": "public/catalog/photos/bottle.png",
        "variants": [
            {
                "sku": "ZFL-SP-BLK-650",
                "color": "Đen khói",
                "size": None,
                "option_values": {"capacity_ml": "650ml"},
                "list_price": 220000,
                "stock": 40,
            },
            {
                "sku": "ZFL-SP-BLK-800",
                "color": "Đen khói",
                "size": None,
                "option_values": {"capacity_ml": "800ml"},
                "list_price": 260000,
                "stock": 30,
            },
        ],
    },
    {
        "id": "topeak-aero-wedge-pack",
        "kind": "ACCESSORY",
        "category_id": "bag",
        "brand_id": "topeak",
        "name": "Topeak Aero Wedge Pack",
        "model_name": "Aero Wedge Pack",
        "model_year": 2025,
        "warranty_months": 12,
        "short_description": "Túi treo yên khí động học vải 1200D chống thấm nhẹ, gắn dây đeo chắc chắn, có móc đèn hậu.",
        "description": "Topeak Aero Wedge Pack đựng gọn ruột dự phòng, bộ vá, cây nạy lốp và chìa khóa trong mọi hành trình.",
        "specs": {
            "accessory_type": "Saddle Bag",
            "material": "1200 Denier Polyester",
            "weight_g": 130,
        },
        "photo": "public/catalog/photos/bottle.png",
        "variants": [
            {
                "sku": "TPK-AWP-BLK-M",
                "color": "Đen",
                "size": "M (0.98L)",
                "option_values": {"volume": "0.98L"},
                "list_price": 650000,
                "stock": 20,
            },
        ],
    },
    {
        "id": "shimano-classic-gloves",
        "kind": "ACCESSORY",
        "category_id": "gloves",
        "brand_id": "shimano",
        "name": "Shimano Classic Half-Finger Gloves",
        "model_name": "Classic Gloves",
        "model_year": 2025,
        "warranty_months": 6,
        "short_description": "Găng tay hở ngón đệm gel PORON giảm tê tay khi đạp đường dài, mặt lưng lưới thoáng khí.",
        "description": "Shimano Classic Gloves bảo vệ lòng bàn tay êm ái với khóa dán cổ tay chắc chắn và dải tháo nhanh.",
        "specs": {
            "accessory_type": "Gloves",
            "material": "Lưới thoáng khí + đệm PORON XRD",
            "weight_g": 55,
        },
        "photo": "public/catalog/photos/helmet.png",
        "variants": [
            {
                "sku": "SHM-CLG-BLK-M",
                "color": "Đen",
                "size": "M",
                "list_price": 490000,
                "stock": 22,
            },
            {
                "sku": "SHM-CLG-BLK-L",
                "color": "Đen",
                "size": "L",
                "list_price": 490000,
                "stock": 18,
            },
        ],
    },
]


def _opt_key(color: str | None, size: str | None, opts: dict[str, Any]) -> str:
    parts: list[str] = []
    if color:
        parts.append(f"color={color.strip().lower()}")
    if size:
        parts.append(f"size={size.strip().lower()}")
    for k in sorted(opts.keys()):
        parts.append(f"{k.lower()}={str(opts[k]).strip().lower()}")
    return "|".join(parts) if parts else "DEFAULT"


def seed_all(db: Session, settings: Settings) -> dict[str, int]:
    now = datetime.now(UTC)

    # 1. Seed separated G02 internal_accounts (ADMIN, STAFF) and A01 customers (khanh)
    def ensure_internal(
        username: str,
        email: str,
        password: str,
        full_name: str,
        phone: str,
        role_code: str,
        created_by: Any = None,
    ) -> InternalAccount:
        acc = db.scalars(
            select(InternalAccount).where(InternalAccount.username == username)
        ).first()
        if acc is not None:
            return acc
        acc = InternalAccount(
            employee_code=next_employee_code(db, role_code),
            role_code=role_code,
            created_by=created_by,
            username=username,
            email=email,
            password_hash=hash_password(password),
            full_name=full_name,
            phone=phone,
            status="ACTIVE",
            email_verified_at=now,
            created_at=now,
            updated_at=now,
        )
        db.add(acc)
        db.flush()
        return acc

    def ensure_customer(
        username: str,
        email: str,
        password: str,
        full_name: str,
        phone: str,
    ) -> Customer:
        c = db.scalars(select(Customer).where(Customer.username == username)).first()
        if c is not None:
            return c
        c = Customer(
            customer_code=next_customer_code(db),
            username=username,
            email=email,
            password_hash=hash_password(password),
            full_name=full_name,
            phone=phone,
            status="ACTIVE",
            email_verified_at=now,
            created_at=now,
            updated_at=now,
        )
        db.add(c)
        db.flush()
        return c

    admin = ensure_internal(
        "admin",
        "admin@veloaxis.local",
        "Admin@123456",
        "Quản trị VeloAxis",
        "0905000001",
        "ADMIN",
        created_by=None,
    )
    staff = ensure_internal(
        "staff",
        "staff@veloaxis.local",
        "Staff@123456",
        "Nhân viên Vận hành",
        "0905000002",
        "STAFF",
        created_by=admin.id,
    )
    customer = ensure_customer(
        "khanh",
        "khanh@veloaxis.local",
        "Customer@123456",
        "Phan Văn Khánh",
        "0905123456",
    )

    if not db.scalars(
        select(CustomerAddress).where(CustomerAddress.customer_id == customer.id)
    ).first():
        db.add(
            CustomerAddress(
                customer_id=customer.id,
                recipient_name="Phan Văn Khánh",
                recipient_phone="0905123456",
                province_code="48",
                province_name="Thành phố Đà Nẵng",
                ward_code="20227",
                ward_name="Phường Hải Châu",
                address_line="48 Cao Thắng",
                is_default=True,
            )
        )

    # 2. Seed Categories (with real cover_asset_id in F01, dedicated bucket per purpose) & Brands
    def ensure_static_asset(
        obj_key: str, content_type: str, purpose: str
    ) -> MediaAsset:
        bucket = "veloaxis-static-cat" if purpose == "CATEGORY" else "veloaxis-static"
        existing_asset = db.scalars(
            select(MediaAsset).where(
                MediaAsset.bucket == bucket,
                MediaAsset.object_key == obj_key,
            )
        ).first()
        if existing_asset is not None:
            return existing_asset
        asset = MediaAsset(
            bucket=bucket,
            object_key=obj_key,
            original_filename=obj_key.split("/")[-1],
            content_type=content_type,
            purpose=purpose,
            visibility="PUBLIC_CATALOG",
            status="READY",
            customer_id=None,
            internal_account_id=admin.id,
        )
        db.add(asset)
        db.flush()
        return asset

    for cid, kind, name, order in CATEGORIES:
        cover_info = CATEGORY_COVERS.get(cid)
        cover_asset = (
            ensure_static_asset(cover_info[0], cover_info[1], "CATEGORY")
            if cover_info
            else None
        )
        existing_cat = db.get(Category, cid)
        if existing_cat is None:
            db.add(
                Category(
                    id=cid,
                    category_code=next_category_code(db),
                    kind=kind,
                    name=name,
                    slug=cid,
                    cover_asset_id=cover_asset.id if cover_asset else None,
                    sort_order=order,
                    is_active=True,
                )
            )
        elif existing_cat.cover_asset_id is None and cover_asset is not None:
            existing_cat.cover_asset_id = cover_asset.id
    for bid, name, country in BRANDS:
        if db.get(Brand, bid) is None:
            logo = ensure_static_asset(
                f"public/brands/{bid}.svg", "image/svg+xml", "BRAND"
            )
            db.add(
                Brand(
                    logo_asset_id=logo.id,
                    id=bid,
                    brand_code=next_brand_code(db),
                    name=name,
                    slug=bid,
                    country=country,
                    is_active=True,
                )
            )
    db.flush()

    # 3. Seed Media Assets + Products + Variants + Inventories
    photo_assets: dict[str, MediaAsset] = {}
    for pdata in PRODUCTS:
        obj_key = pdata["photo"]
        if obj_key not in photo_assets:
            existing_asset = db.scalars(
                select(MediaAsset).where(
                    MediaAsset.bucket == "veloaxis-static",
                    MediaAsset.object_key == obj_key,
                )
            ).first()
            if existing_asset is None:
                existing_asset = MediaAsset(
                    bucket="veloaxis-static",
                    object_key=obj_key,
                    original_filename=obj_key.split("/")[-1],
                    content_type="image/png",
                    purpose="PRODUCT",
                    visibility="PUBLIC_CATALOG",
                    status="READY",
                    customer_id=None,
                    internal_account_id=admin.id,
                )
                db.add(existing_asset)
                db.flush()
            photo_assets[obj_key] = existing_asset

        if db.get(Product, pdata["id"]) is None:
            prod = Product(
                id=pdata["id"],
                product_code=next_product_code(db),
                category_id=pdata["category_id"],
                brand_id=pdata["brand_id"],
                kind=pdata["kind"],
                name=pdata["name"],
                slug=pdata["id"],
                model_name=pdata["model_name"],
                model_year=pdata["model_year"],
                short_description=pdata["short_description"],
                description=pdata["description"],
                specifications=pdata["specs"],
                warranty_months=pdata["warranty_months"],
                status="ACTIVE",
                created_by=admin.id,
                updated_by=admin.id,
            )
            db.add(prod)
            db.flush()
            db.add(
                ProductImage(
                    product_id=prod.id,
                    variant_id=None,
                    asset_id=photo_assets[obj_key].id,
                    sort_order=0,
                    alt_text=prod.name,
                    is_primary=True,
                )
            )
        for vdata in pdata["variants"]:
            sku = vdata["sku"]
            if db.get(ProductVariant, sku) is None:
                opts = vdata.get("option_values") or {}
                v = ProductVariant(
                    id=sku,
                    product_id=pdata["id"],
                    sku=sku,
                    barcode=vdata.get("barcode"),
                    color=vdata.get("color"),
                    size=vdata.get("size"),
                    option_values=opts,
                    option_key=_opt_key(vdata.get("color"), vdata.get("size"), opts),
                    specifications={},
                    list_price=vdata["list_price"],
                    status="ACTIVE",
                )
                db.add(v)
                db.flush()
                db.add(Inventory(variant_id=sku, on_hand=vdata["stock"], reserved=0))
                db.add(
                    StockMovement(
                        variant_id=sku,
                        order_id=None,
                        internal_account_id=admin.id,
                        kind="IMPORT",
                        delta_on_hand=vdata["stock"],
                        delta_reserved=0,
                        reason="Nhập kho ban đầu dữ liệu mẫu VeloAxis",
                        request_key=f"seed-init:{sku}",
                    )
                )

    # 4. Seed Voucher Programs & Releases (3 PUBLIC + 1 TARGETED)
    existing_progs = list(db.scalars(select(VoucherProgram)))
    if not existing_progs:
        specs_vouchers = [
            {
                "prog_name": "Ưu đãi toàn cửa hàng 10%",
                "prog_desc": "Giảm 10% tối đa 500.000 ₫ cho đơn hàng từ 2.000.000 ₫ trên toàn bộ xe đạp & phụ kiện.",
                "discount_type": "PERCENT",
                "discount_value": 10,
                "max_discount_amount": 500000,
                "min_spend_amount": 2000000,
                "scope_type": "ALL",
                "scope_ids": [],
                "rel_title": "Mừng năm mới · Giảm 10% toàn cửa hàng",
                "channel": "PUBLIC",
                "promo_code": "VELO10",
                "quota": 100,
            },
            {
                "prog_name": "Trợ giá xe đạp Road / MTB / Gravel",
                "prog_desc": "Giảm trực tiếp 1.000.000 ₫ khi mua xe đạp Road, MTB hoặc Gravel từ 10.000.000 ₫.",
                "discount_type": "FIXED",
                "discount_value": 1000000,
                "max_discount_amount": None,
                "min_spend_amount": 10000000,
                "scope_type": "CATEGORY",
                "scope_ids": ["road", "mtb", "gravel"],
                "rel_title": "Trợ giá 1 triệu cho dòng xe thể thao",
                "channel": "PUBLIC",
                "promo_code": "XE1TRIEU",
                "quota": 50,
            },
            {
                "prog_name": "Combo phụ kiện an toàn 15%",
                "prog_desc": "Giảm 15% tối đa 300.000 ₫ cho mọi phụ kiện xe đạp với đơn từ 500.000 ₫.",
                "discount_type": "PERCENT",
                "discount_value": 15,
                "max_discount_amount": 300000,
                "min_spend_amount": 500000,
                "scope_type": "CATEGORY",
                "scope_ids": [
                    "helmet",
                    "light",
                    "lock",
                    "pump",
                    "bottle",
                    "bag",
                    "gloves",
                ],
                "rel_title": "Ưu đãi phụ kiện đạp xe an toàn 15%",
                "channel": "PUBLIC",
                "promo_code": "PHUKIEN15",
                "quota": 80,
            },
            {
                "prog_name": "Tri ân khách hàng thân thiết",
                "prog_desc": "Tặng riêng 500.000 ₫ cho khách hàng thân thiết VeloAxis với đơn từ 3.000.000 ₫.",
                "discount_type": "FIXED",
                "discount_value": 500000,
                "max_discount_amount": None,
                "min_spend_amount": 3000000,
                "scope_type": "ALL",
                "scope_ids": [],
                "rel_title": "Quà tri ân khách hàng thân thiết 500K",
                "channel": "TARGETED",
                "promo_code": None,
                "quota": 20,
            },
        ]
        for sv in specs_vouchers:
            prog = VoucherProgram(
                program_code=next_program_code(db),
                name=sv["prog_name"],
                description=sv["prog_desc"],
                discount_type=sv["discount_type"],
                discount_value=sv["discount_value"],
                max_discount_amount=sv["max_discount_amount"],
                min_spend_amount=sv["min_spend_amount"],
                scope_type=sv["scope_type"],
                scope_ids=sv["scope_ids"],
                created_by=admin.id,
            )
            db.add(prog)
            db.flush()
            rule_snap, scope_snap = voucher_service.snapshots(db, prog)
            rel = VoucherRelease(
                program_id=prog.id,
                code=next_release_code(db),
                promo_code=sv["promo_code"],
                title=sv["rel_title"],
                rule_snapshot=rule_snap,
                scope_snapshot=scope_snap,
                channel=sv["channel"],
                starts_at=now - timedelta(days=1),
                ends_at=now + timedelta(days=45),
                quota=sv["quota"],
                issued_count=0,
                status="ACTIVE",
                assigned_staff_id=staff.id,
                published_by=admin.id,
                published_at=now,
            )
            db.add(rel)
            db.flush()
            if sv["channel"] == "TARGETED":
                uv = CustomerVoucher(
                    voucher_code=voucher_service.allocate_unique_voucher_code(db),
                    release_id=rel.id,
                    customer_id=customer.id,
                    issued_at=now,
                    expires_at=rel.ends_at,
                    status="AVAILABLE",
                )
                db.add(uv)
                db.flush()
                rel.issued_count = 1
                db.add(
                    VoucherRecipient(
                        release_id=rel.id,
                        customer_id=customer.id,
                        selected_by=admin.id,
                        status="GRANTED",
                    )
                )
                notif_service.enqueue_email(
                    db,
                    settings=settings,
                    event_type="VOUCHER_GRANTED",
                    dedup_key=f"seed-voucher-grant:{uv.id}",
                    recipient=customer.email or "khanh@veloaxis.local",
                    payload={
                        "voucher_code": uv.voucher_code,
                        "release_title": rel.title,
                    },
                    voucher_id=uv.id,
                )

    db.commit()
    return {
        "categories": len(CATEGORIES),
        "brands": len(BRANDS),
        "products": len(PRODUCTS),
        "variants": sum(len(p["variants"]) for p in PRODUCTS),
        "voucher_releases": 4,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--test", action="store_true", help="Only use TEST_DATABASE_URL"
    )
    if parser.parse_args().test:
        dsn = isolated_dsn()
        settings = Settings(_env_file=None, app_env="test", database_url=SecretStr(dsn))
    else:
        settings = Settings()
        if not settings.database_url or settings.app_env != "dev":
            raise RuntimeError("Use a local dev database or --test")
        dsn = local_dsn(settings.database_url.get_secret_value(), "veloaxis_v5")
    engine = database_engine(dsn)
    try:
        with Session(engine) as db:
            summary = seed_all(db, settings)
            print("SEED_OK:", summary)
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
