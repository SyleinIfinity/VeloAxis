"""Quy tắc số điện thoại Việt Nam dùng chung cho hồ sơ, địa chỉ, nhân viên và checkout."""

import re

# Di động: 10 số với đầu số đang cấp. Cố định: 11 số, bắt đầu bằng 02.
_NATIONAL = re.compile(
    r"0(?:3[2-9]|5[25689]|7[06-9]|8[1-9]|9[0-46-9])[0-9]{7}|02[0-9]{9}"
)


def normalize_vn_phone(value: str) -> str:
    """Trả về dạng 0…; nhận `0…` hoặc `+84…`, cho phép khoảng trắng, dấu chấm, gạch nối."""
    compact = re.sub(r"[ .\-]", "", value.strip())
    if compact.startswith("+84"):
        compact = "0" + compact[3:]
    if not _NATIONAL.fullmatch(compact):
        raise ValueError("Số điện thoại Việt Nam không hợp lệ.")
    return compact
