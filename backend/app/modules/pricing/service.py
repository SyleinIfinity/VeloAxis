from fastapi import HTTPException


def total_vnd(subtotal: int, discount: int, shipping: int) -> int:
    if not 0 <= discount <= subtotal or shipping < 0:
        raise HTTPException(409, "PRICE_CHANGED")
    return subtotal - discount + shipping
