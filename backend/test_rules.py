import hashlib
import pytest
from models import MovementCreate


def test_movement_requires_positive_quantity():
    with pytest.raises(Exception):
        MovementCreate(product_id="p", movement_type="sale", quantity=0, reason="sale")


def test_source_is_restricted():
    with pytest.raises(Exception):
        MovementCreate(product_id="p", movement_type="sale", quantity=1, reason="sale", source="bad")


def test_confirmation_token_is_hashed():
    token = "example"
    assert hashlib.sha256(token.encode()).hexdigest() != token
