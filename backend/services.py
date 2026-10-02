from datetime import datetime, timedelta, timezone
import hashlib
import secrets
from fastapi import HTTPException
from .db import supabase
from .models import MovementCreate, ProductCreate, ProposalCreate
from .security import CurrentUser

DECREASE = {"sale", "damage"}


def _audit(user_id: str, action: str, entity_type: str, entity_id: str, metadata: dict) -> None:
    supabase.table("audit_logs").insert({"actor_id": user_id, "action": action, "entity_type": entity_type, "entity_id": entity_id, "metadata": metadata}).execute()


def create_movement(user: CurrentUser, payload: MovementCreate, proposal_id: str | None = None) -> dict:
    try:
        result = supabase.rpc(
            "record_stock_movement",
            {
                "p_product_id": payload.product_id,
                "p_created_by": user["id"],
                "p_supplier_id": payload.supplier_id,
                "p_movement_type": payload.movement_type,
                "p_quantity": payload.quantity,
                "p_reason": payload.reason,
                "p_source": payload.source,
                "p_proposal_id": proposal_id,
            },
        ).execute().data
    except Exception as exc:
        detail = str(exc)
        if "Product not found" in detail:
            raise HTTPException(404, "Product not found") from exc
        if "Insufficient stock" in detail:
            raise HTTPException(422, detail) from exc
        raise HTTPException(400, "Movement could not be recorded") from exc

    return result


def create_product(user: CurrentUser, payload: ProductCreate) -> dict:
    try:
        result = supabase.rpc(
            "create_product_with_opening_stock",
            {
                "p_created_by": user["id"],
                "p_name": payload.name.strip(),
                "p_sku": payload.sku.strip(),
                "p_unit": payload.unit.strip(),
                "p_category_id": payload.category_id,
                "p_supplier_id": payload.supplier_id,
                "p_cost_price": payload.cost_price,
                "p_selling_price": payload.selling_price,
                "p_reorder_level": payload.reorder_level,
                "p_initial_quantity": payload.initial_quantity,
                "p_reason": payload.reason,
            },
        ).execute().data
    except Exception as exc:
        if "duplicate key" in str(exc).lower() and "sku" in str(exc).lower():
            raise HTTPException(409, "A product with this SKU already exists") from exc
        raise HTTPException(400, "Product could not be created") from exc

    return result


def create_proposal(user: CurrentUser, payload: ProposalCreate) -> dict:
    if payload.source != "ai":
        raise HTTPException(422, "Proposals must come from the AI workflow")
    product = supabase.table("products").select("id,name").eq("id", payload.product_id).single().execute().data
    current = supabase.table("inventory").select("quantity").eq("product_id", payload.product_id).single().execute().data
    if not product or not current:
        raise HTTPException(404, "Product or inventory not found")
    before = int(current["quantity"])
    expected = before + (-payload.quantity if payload.movement_type in DECREASE else payload.quantity)
    if expected < 0:
        raise HTTPException(422, "Proposal would make stock negative")
    token = secrets.token_urlsafe(32)
    supplier_id = payload.supplier_id if payload.supplier_id and payload.supplier_id.lower() not in {"null", "none"} else None
    proposal = supabase.table("stock_proposals").insert({"product_id": payload.product_id, "supplier_id": supplier_id, "requested_by": user["id"], "conversation_id": payload.conversation_id, "movement_type": payload.movement_type, "quantity": payload.quantity, "before_quantity": before, "expected_quantity": expected, "reason": payload.reason, "status": "pending", "confirmation_token_hash": hashlib.sha256(token.encode()).hexdigest(), "expires_at": (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()}).execute().data[0]
    return {"proposal": proposal, "confirmation_token": token}


def confirm_proposal(user: CurrentUser, proposal_id: str, token: str | None) -> dict:
    if user["role"] not in {"manager", "staff"}:
        raise HTTPException(403, "Only Manager or Staff can approve proposals")
    proposal = supabase.table("stock_proposals").select("*").eq("id", proposal_id).single().execute().data
    if not proposal or proposal["status"] != "pending":
        raise HTTPException(409, "Proposal is no longer pending")
    if datetime.fromisoformat(proposal["expires_at"].replace("Z", "+00:00")) <= datetime.now(timezone.utc):
        supabase.table("stock_proposals").update({"status": "expired"}).eq("id", proposal_id).execute()
        raise HTTPException(409, "Proposal expired")
    if token and hashlib.sha256(token.encode()).hexdigest() != proposal["confirmation_token_hash"]:
        raise HTTPException(403, "Invalid confirmation token")
    current = supabase.table("inventory").select("quantity").eq("product_id", proposal["product_id"]).single().execute().data
    if int(current["quantity"]) != proposal["before_quantity"]:
        supabase.table("stock_proposals").update({"status": "rejected"}).eq("id", proposal_id).execute()
        raise HTTPException(409, "Stock changed; create a new proposal")
    result = create_movement(
        user,
        MovementCreate(
            product_id=proposal["product_id"],
            movement_type=proposal["movement_type"],
            quantity=proposal["quantity"],
            reason=proposal["reason"],
            supplier_id=proposal.get("supplier_id"),
            source="ai",
        ),
        proposal_id=proposal_id,
    )
    supabase.table("stock_proposals").update({"status": "confirmed", "confirmed_at": datetime.now(timezone.utc).isoformat(), "confirmed_by": user["id"]}).eq("id", proposal_id).execute()
    return result


def reject_proposal(user: CurrentUser, proposal_id: str, reason: str) -> dict:
    if user["role"] not in {"manager", "staff"}:
        raise HTTPException(403, "Only Manager or Staff can reject proposals")
    proposal = supabase.table("stock_proposals").select("id,status").eq("id", proposal_id).single().execute().data
    if not proposal or proposal["status"] != "pending":
        raise HTTPException(409, "Proposal is no longer pending")
    supabase.table("stock_proposals").update({"status": "rejected"}).eq("id", proposal_id).execute()
    _audit(user["id"], "stock_proposal.rejected", "stock_proposals", proposal_id, {"reason": reason})
    return {"status": "rejected", "proposal_id": proposal_id}
