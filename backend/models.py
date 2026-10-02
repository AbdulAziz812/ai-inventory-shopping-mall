from typing import Literal
from pydantic import BaseModel, Field

MovementType = Literal["stock_in", "sale", "damage", "return", "adjustment"]


class MovementCreate(BaseModel):
    product_id: str
    movement_type: MovementType
    quantity: int = Field(gt=0)
    reason: str = Field(min_length=1, max_length=500)
    supplier_id: str | None = None
    source: Literal["form", "ai"] = "form"


class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    sku: str = Field(min_length=1, max_length=80)
    unit: str = Field(min_length=1, max_length=40)
    category_id: str | None = None
    supplier_id: str | None = None
    cost_price: float = Field(ge=0)
    selling_price: float = Field(ge=0)
    reorder_level: int = Field(ge=0)
    initial_quantity: int = Field(ge=0)
    reason: str = Field(min_length=1, max_length=500)


class ProposalCreate(MovementCreate):
    conversation_id: str | None = None


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: str | None = None


class ProposalDecision(BaseModel):
    confirmation_token: str | None = None


class ProposalReject(BaseModel):
    reason: str = Field(default="Rejected by authorized user", max_length=500)


class StaffCreate(BaseModel):
    email: str
    full_name: str = Field(min_length=1, max_length=120)
    initial_password: str = Field(min_length=8, max_length=128)


class PasswordChange(BaseModel):
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)


class AlertUpdate(BaseModel):
    status: Literal["resolved", "ignored"]


class AlertCreate(BaseModel):
    product_id: str
    quantity_at_alert: int = Field(ge=0)
    threshold_at_alert: int = Field(ge=0)


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)


class SupplierCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    phone: str | None = Field(default=None, max_length=40)
    email: str | None = Field(default=None, max_length=160)
    address: str | None = Field(default=None, max_length=300)
