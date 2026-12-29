"""Quy tắc số điện thoại Việt Nam dùng chung cho hồ sơ, địa chỉ, nhân viên và checkout."""

import re

# Di động: 9 số sau đầu 0 (03, 05, 07, 08, 09). Cố định: 10 số, bắt đầu bằng 02.
_NATIONAL = re.compile(r"0(?:[35789][0-9]{8}|2[0-9]{9})")


def normalize_vn_phone(value: str) -> str:
    """Trả về dạng 0…; nhận `0…` hoặc `+84…`, cho phép khoảng trắng, dấu chấm, gạch nối."""
    compact = re.sub(r"[ .\-]", "", value.strip())
    if compact.startswith("+84"):
        compact = "0" + compact[3:]
    if not _NATIONAL.fullmatch(compact):
        raise ValueError("Số điện thoại Việt Nam không hợp lệ.")
    return compact
