from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from fastapi import Depends, FastAPI, HTTPException
import httpx
from .config import APP_TIMEZONE,N8N_INTERNAL_TOKEN,N8N_STAFF_WEBHOOK_URL,N8N_MANAGER_WEBHOOK_URL
from .db import supabase
from .models import AlertCreate, AlertUpdate, CategoryCreate, ChatRequest, MovementCreate, PasswordChange, ProductCreate, ProposalCreate, ProposalDecision, ProposalReject, StaffCreate, SupplierCreate
from .security import CurrentUser, current_user, require_n8n
from .services import confirm_proposal, create_movement, create_product, create_proposal, reject_proposal


app = FastAPI(title="StockSense API", version="0.1.0")

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {"status": "ok", "timezone": APP_TIMEZONE}


@app.get("/api/me")
def me(user: CurrentUser = Depends(current_user)):
    return user


@app.get("/api/staff")
def list_staff(user: CurrentUser = Depends(current_user)):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")
    return supabase.table("profiles").select("id,full_name,role,is_active,created_at").eq("role", "staff").order("created_at", desc=True).execute().data


@app.get("/api/staff/{staff_id}")
def staff_detail(staff_id: str, user: CurrentUser = Depends(current_user)):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")
    profile = supabase.table("profiles").select("id,full_name,role,is_active,created_at").eq("id", staff_id).eq("role", "staff").single().execute().data
    if not profile:
        raise HTTPException(404, "Staff member not found")
    movements = supabase.table("stock_movements").select("id,movement_type,quantity,reason,source,created_at,products(name,sku)").eq("created_by", staff_id).order("created_at", desc=True).limit(20).execute().data
    try:
        auth_user = supabase.auth.admin.get_user_by_id(staff_id)
        email = getattr(getattr(auth_user, "user", None), "email", None)
        last_login = getattr(getattr(auth_user, "user", None), "last_sign_in_at", None)
    except Exception:
        email, last_login = None, None
    return {"profile": profile, "email": email, "last_login": last_login, "recent_movements": movements}


@app.post("/api/staff")
def create_staff(payload: StaffCreate, user: CurrentUser = Depends(current_user)):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")
    try:
        created = supabase.auth.admin.create_user({"email": payload.email, "password": payload.initial_password, "email_confirm": True, "user_metadata": {"full_name": payload.full_name}})
        auth_user = getattr(created, "user", None)
        if not auth_user:
            raise HTTPException(502, "Could not create authentication account")
        profile = supabase.table("profiles").insert({"id": auth_user.id, "full_name": payload.full_name, "role": "staff", "is_active": True}).execute().data[0]
        return {"profile": profile, "message": "Staff account created. Share the initial password securely."}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(400, "Could not create staff account; email may already exist") from exc


@app.get("/api/categories")
def list_categories(user: CurrentUser = Depends(current_user)):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")
    return supabase.table("categories").select("id,name,description,is_active,created_at").eq("is_active", True).order("name").execute().data


@app.post("/api/categories")
def create_category(payload: CategoryCreate, user: CurrentUser = Depends(current_user)):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")
    try:
        return supabase.table("categories").insert({"name": payload.name.strip(), "description": payload.description.strip() if payload.description else None}).execute().data[0]
    except Exception as exc:
        if "duplicate key" in str(exc).lower():
            raise HTTPException(409, "A category with this name already exists") from exc
        raise HTTPException(400, "Category could not be created") from exc


@app.get("/api/suppliers")
def list_suppliers(user: CurrentUser = Depends(current_user)):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")
    return supabase.table("suppliers").select("id,name,phone,email,address,is_active,created_at").eq("is_active", True).order("name").execute().data


@app.post("/api/suppliers")
def create_supplier(payload: SupplierCreate, user: CurrentUser = Depends(current_user)):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")
    try:
        return supabase.table("suppliers").insert({
            "name": payload.name.strip(),
            "phone": payload.phone.strip() if payload.phone else None,
            "email": payload.email.strip() if payload.email else None,
            "address": payload.address.strip() if payload.address else None,
        }).execute().data[0]
    except Exception as exc:
        raise HTTPException(400, "Supplier could not be created") from exc


@app.post("/api/account/password")
def change_password(payload: PasswordChange, user: CurrentUser = Depends(current_user)):
    if payload.new_password != payload.confirm_password:
        raise HTTPException(422, "Passwords do not match")
    try:
        supabase.auth.admin.update_user_by_id(user["id"], {"password": payload.new_password})
        return {"message": "Password updated"}
    except Exception as exc:
        raise HTTPException(400, "Could not update password") from exc


@app.get("/api/inventory")
def inventory(user: CurrentUser = Depends(current_user)):
    fields = "id,name,sku,unit,reorder_level,inventory(quantity,updated_at)"
    if user["role"] == "manager":
        fields = "id,name,sku,unit,cost_price,selling_price,reorder_level,inventory(quantity,updated_at)"
    return supabase.table("products").select(fields).eq("is_active", True).execute().data


@app.get("/api/history")
def history(user: CurrentUser = Depends(current_user), date: str | None = None):
    try:
        tz = ZoneInfo(APP_TIMEZONE)
        selected = datetime.strptime(date, "%Y-%m-%d").date() if date else datetime.now(tz).date()
    except (ValueError, KeyError):
        raise HTTPException(422, "Date must use YYYY-MM-DD format")
    start = datetime.combine(selected, datetime.min.time(), tzinfo=tz).astimezone(ZoneInfo("UTC")).isoformat()
    end = (datetime.combine(selected, datetime.min.time(), tzinfo=tz) + timedelta(days=1)).astimezone(ZoneInfo("UTC")).isoformat()
    query = supabase.table("stock_movements").select("id,product_id,proposal_id,movement_type,quantity,reason,source,created_at,products(name,sku),profiles(full_name,role)").gte("created_at", start).lt("created_at", end).order("created_at", desc=True)
    if user["role"] == "staff":
        query = query.eq("created_by", user["id"])
    return {"date": selected.isoformat(), "role_scope": user["role"], "records": query.execute().data}


@app.get("/api/audit")
def audit_logs(user: CurrentUser = Depends(current_user), limit: int = 100):
    query = supabase.table("audit_logs").select("id,action,entity_type,entity_id,metadata,created_at,profiles(full_name,role)").order("created_at", desc=True).limit(min(limit, 200))
    if user["role"] != "manager":
        query = query.eq("actor_id", user["id"])
    return query.execute().data


@app.get("/api/reports/summary")
def report_summary(
    user: CurrentUser = Depends(current_user),
    date_from: str | None = None,
    date_to: str | None = None,
):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")

    try:
        tz = ZoneInfo(APP_TIMEZONE)
        end_date = datetime.strptime(date_to, "%Y-%m-%d").date() if date_to else datetime.now(tz).date()
        start_date = datetime.strptime(date_from, "%Y-%m-%d").date() if date_from else end_date - timedelta(days=6)
    except (ValueError, KeyError):
        raise HTTPException(422, "Report dates must use YYYY-MM-DD format")

    if start_date > end_date:
        raise HTTPException(422, "The report start date must be before the end date")

    start = datetime.combine(start_date, datetime.min.time(), tzinfo=tz).astimezone(ZoneInfo("UTC")).isoformat()
    end = (datetime.combine(end_date, datetime.min.time(), tzinfo=tz) + timedelta(days=1)).astimezone(ZoneInfo("UTC")).isoformat()

    products = supabase.table("products").select("id,name,sku,unit,cost_price,selling_price,reorder_level,inventory(quantity)").eq("is_active", True).execute().data
    movements = supabase.table("stock_movements").select("id,product_id,movement_type,quantity,created_at,products(name,sku)").gte("created_at", start).lt("created_at", end).execute().data

    def quantity(row: dict) -> int:
        relation = row.get("inventory")
        inventory = relation[0] if isinstance(relation, list) and relation else relation
        return int((inventory or {}).get("quantity", 0))

    def number(value) -> float:
        return float(value or 0)

    low_stock = []
    total_units = 0
    stock_value_cost = 0.0
    stock_value_retail = 0.0
    for product in products:
        current_quantity = quantity(product)
        total_units += current_quantity
        stock_value_cost += current_quantity * number(product.get("cost_price"))
        stock_value_retail += current_quantity * number(product.get("selling_price"))
        if current_quantity <= product["reorder_level"]:
            low_stock.append({
                "id": product["id"],
                "name": product["name"],
                "sku": product["sku"],
                "quantity": current_quantity,
                "reorder_level": product["reorder_level"],
            })

    by_type = {movement_type: 0 for movement_type in ["stock_in", "sale", "damage", "return", "adjustment"]}
    product_activity: dict[str, dict] = {}
    units_in = 0
    units_out = 0
    for movement in movements:
        movement_type = movement["movement_type"]
        quantity_value = int(movement["quantity"])
        by_type[movement_type] = by_type.get(movement_type, 0) + quantity_value
        if movement_type in {"sale", "damage"}:
            units_out += quantity_value
        else:
            units_in += quantity_value
        product_info = movement.get("products") or {}
        product_id = movement["product_id"]
        activity = product_activity.setdefault(product_id, {
            "product_id": product_id,
            "name": product_info.get("name", "Unknown product"),
            "sku": product_info.get("sku", ""),
            "movement_count": 0,
            "units": 0,
        })
        activity["movement_count"] += 1
        activity["units"] += quantity_value

    top_activity = sorted(product_activity.values(), key=lambda item: (item["units"], item["movement_count"]), reverse=True)[:10]
    return {
        "date_from": start_date.isoformat(),
        "date_to": end_date.isoformat(),
        "inventory": {
            "product_count": len(products),
            "total_units": total_units,
            "stock_value_cost": round(stock_value_cost, 2),
            "stock_value_retail": round(stock_value_retail, 2),
            "low_stock_count": len(low_stock),
            "out_of_stock_count": sum(1 for product in low_stock if product["quantity"] == 0),
        },
        "movements": {
            "total_count": len(movements),
            "units_in": units_in,
            "units_out": units_out,
            "net_units": units_in - units_out,
            "by_type": by_type,
        },
        "low_stock": sorted(low_stock, key=lambda item: (item["quantity"], item["name"].lower()))[:20],
        "top_activity": top_activity,
    }


@app.post("/api/movements")
def movement(payload: MovementCreate, user: CurrentUser = Depends(current_user)):
    return create_movement(user, payload)


@app.get("/api/alerts")
def alerts(user: CurrentUser = Depends(current_user), status: str = "open"):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")
    return supabase.table("low_stock_alerts").select("id,product_id,quantity_at_alert,threshold_at_alert,status,notification_channel,created_at,resolved_at,products(name,sku)").eq("status", status).order("created_at", desc=True).execute().data


@app.get("/api/alerts/history")
def alert_history(user: CurrentUser = Depends(current_user), limit: int = 20):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")
    return supabase.table("low_stock_alerts").select("id,product_id,quantity_at_alert,threshold_at_alert,status,created_at,resolved_at,products(name,sku)").in_("status", ["resolved", "ignored"]).order("created_at", desc=True).limit(min(limit, 100)).execute().data


@app.patch("/api/alerts/{alert_id}")
def update_alert(alert_id: str, payload: AlertUpdate, user: CurrentUser = Depends(current_user)):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")
    existing = supabase.table("low_stock_alerts").select("id,status,product_id").eq("id", alert_id).single().execute().data
    if not existing:
        raise HTTPException(404, "Alert not found")
    update = {"status": payload.status}
    if payload.status == "resolved":
        update["resolved_at"] = datetime.now(timezone.utc).isoformat()
    result = supabase.table("low_stock_alerts").update(update).eq("id", alert_id).execute().data[0]
    supabase.table("audit_logs").insert({"actor_id": user["id"], "action": f"alert.{payload.status}", "entity_type": "low_stock_alert", "entity_id": alert_id, "metadata": {"product_id": existing["product_id"]}}).execute()
    return result


@app.post("/api/products")
def product(payload: ProductCreate, user: CurrentUser = Depends(current_user)):
    if user["role"] != "manager":
        raise HTTPException(403, "Manager access required")
    return create_product(user, payload)


@app.post("/api/proposals")
def proposal(payload: ProposalCreate, user: CurrentUser = Depends(current_user)):
    return create_proposal(user, payload)


@app.post("/api/proposals/{proposal_id}/confirm")
def confirm(proposal_id: str, payload: ProposalDecision, user: CurrentUser = Depends(current_user)):
    return confirm_proposal(user, proposal_id, payload.confirmation_token)


@app.get("/api/proposals/pending")
def pending_proposals(user: CurrentUser = Depends(current_user)):
    return supabase.table("stock_proposals").select("id,product_id,supplier_id,movement_type,quantity,before_quantity,expected_quantity,reason,status,created_at,products(name,sku),suppliers(name)").eq("status", "pending").order("created_at", desc=True).execute().data


@app.post("/api/proposals/{proposal_id}/reject")
def reject(proposal_id: str, payload: ProposalReject, user: CurrentUser = Depends(current_user)):
    return reject_proposal(user, proposal_id, payload.reason)


@app.post("/api/ai/chat")
async def ai_chat(payload: ChatRequest, user: CurrentUser = Depends(current_user)):
    if user["role"] not in {"manager", "staff"} or not (N8N_MANAGER_WEBHOOK_URL if user["role"] == "manager" else N8N_STAFF_WEBHOOK_URL):
        raise HTTPException(503, "Assistant unavailable")
    webhook = N8N_MANAGER_WEBHOOK_URL if user["role"] == "manager" else N8N_STAFF_WEBHOOK_URL
    conversation_id = payload.conversation_id
    if conversation_id:
        conversation = supabase.table("ai_conversations").select("id,ended_at").eq("id", conversation_id).eq("user_id", user["id"]).eq("agent_type", user["role"]).single().execute().data
        if not conversation:
            raise HTTPException(404, "AI conversation not found")
        if conversation["ended_at"]:
            raise HTTPException(409, "AI conversation has ended")
    else:
        conversation = supabase.table("ai_conversations").insert({"user_id": user["id"], "agent_type": user["role"]}).execute().data[0]
        conversation_id = conversation["id"]
    supabase.table("ai_messages").insert({"conversation_id": conversation_id, "sender_type": "user", "content": payload.message}).execute()
    try:
        # n8n may need time for the AI model and tool calls; keep connection
        # setup bounded but allow the workflow to finish before reporting an error.
        timeout = httpx.Timeout(300.0, connect=10.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(webhook, json={"message": payload.message, "conversation_id": conversation_id, "user_id": user["id"], "user_role": user["role"]}, headers={"x-n8n-token": N8N_INTERNAL_TOKEN})
            response.raise_for_status()
            result = response.json()
            supabase.table("ai_messages").insert({"conversation_id": conversation_id, "sender_type": "assistant", "content": result.get("answer", "")}).execute()
            result["conversation_id"] = conversation_id
            return result
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(503, "Assistant unavailable") from exc


@app.get("/api/ai/history")
def ai_history(user: CurrentUser = Depends(current_user)):
    conversations = supabase.table("ai_conversations").select("id,agent_type,created_at,ended_at").eq("user_id", user["id"]).order("created_at", desc=True).limit(20).execute().data
    result = []
    for conversation in conversations:
        messages = supabase.table("ai_messages").select("id,sender_type,content,created_at").eq("conversation_id", conversation["id"]).order("created_at").execute().data
        result.append({**conversation, "messages": messages, "done_by": user["full_name"], "role": user["role"]})
    return result


@app.post("/api/ai/conversations/{conversation_id}/end")
def end_ai_conversation(conversation_id: str, user: CurrentUser = Depends(current_user)):
    conversation = supabase.table("ai_conversations").select("id,ended_at").eq("id", conversation_id).eq("user_id", user["id"]).eq("agent_type", user["role"]).single().execute().data
    if not conversation:
        raise HTTPException(404, "AI conversation not found")
    if conversation["ended_at"]:
        return {"id": conversation_id, "ended_at": conversation["ended_at"]}
    ended_at = datetime.now(timezone.utc).isoformat()
    return supabase.table("ai_conversations").update({"ended_at": ended_at}).eq("id", conversation_id).execute().data[0]


@app.get("/internal/n8n/inventory")
def n8n_inventory(user_role: str, _: None = Depends(require_n8n)):
    fields = "id,name,sku,unit,supplier_id,suppliers(name),reorder_level,inventory(quantity,updated_at)"
    if user_role == "manager":
        fields = "id,name,sku,unit,supplier_id,suppliers(name),cost_price,selling_price,reorder_level,inventory(quantity,updated_at)"
    if user_role not in {"manager", "staff"}:
        raise HTTPException(403, "Unsupported role")
    return supabase.table("products").select(fields).eq("is_active", True).execute().data


@app.get("/internal/n8n/movement-summary")
def n8n_movement_summary(
    user_role: str,
    date_from: str | None = None,
    date_to: str | None = None,
    _: None = Depends(require_n8n),
):
    if user_role not in {"manager", "staff"}:
        raise HTTPException(403, "Unsupported role")
    try:
        tz = ZoneInfo(APP_TIMEZONE)
        end_date = datetime.strptime(date_to, "%Y-%m-%d").date() if date_to else datetime.now(tz).date()
        start_date = datetime.strptime(date_from, "%Y-%m-%d").date() if date_from else end_date - timedelta(days=6)
    except (ValueError, KeyError):
        raise HTTPException(422, "Summary dates must use YYYY-MM-DD format")
    if start_date > end_date:
        raise HTTPException(422, "The summary start date must be before the end date")

    start = datetime.combine(start_date, datetime.min.time(), tzinfo=tz).astimezone(ZoneInfo("UTC")).isoformat()
    end = (datetime.combine(end_date, datetime.min.time(), tzinfo=tz) + timedelta(days=1)).astimezone(ZoneInfo("UTC")).isoformat()
    rows = supabase.table("stock_movements").select("product_id,movement_type,quantity,products(name,sku,unit)").gte("created_at", start).lt("created_at", end).execute().data
    sales = {}
    totals = {movement_type: 0 for movement_type in ["stock_in", "sale", "damage", "return", "adjustment"]}
    for row in rows:
        movement_type = row["movement_type"]
        quantity = int(row["quantity"])
        totals[movement_type] = totals.get(movement_type, 0) + quantity
        if movement_type != "sale":
            continue
        product = row.get("products") or {}
        item = sales.setdefault(row["product_id"], {
            "product_id": row["product_id"],
            "name": product.get("name", "Unknown product"),
            "sku": product.get("sku", ""),
            "unit": product.get("unit", "unit"),
            "sold_quantity": 0,
        })
        item["sold_quantity"] += quantity

    return {
        "date_from": start_date.isoformat(),
        "date_to": end_date.isoformat(),
        "movement_totals": totals,
        "sales_by_product": sorted(sales.values(), key=lambda item: item["sold_quantity"], reverse=True),
    }


@app.post("/internal/n8n/proposals")
def n8n_proposal(user_id: str, user_role: str, payload: ProposalCreate, _: None = Depends(require_n8n)):
    return create_proposal(
    {"id": user_id, "role": user_role, "full_name": None},
    payload,
)


@app.get("/internal/n8n/low-stock")
def n8n_low_stock(_: None = Depends(require_n8n)):
    rows = supabase.table("products").select("id,name,sku,reorder_level,inventory(quantity)").eq("is_active", True).execute().data
    low_stock = []
    for row in rows:
        relation = row.get("inventory")
        inventory = relation[0] if isinstance(relation, list) and relation else relation
        if inventory and inventory.get("quantity") is not None and inventory["quantity"] <= row["reorder_level"]:
            low_stock.append(row)
    return low_stock


@app.post("/internal/n8n/alerts")
def n8n_alert(payload: AlertCreate, _: None = Depends(require_n8n)):
    existing = supabase.table("low_stock_alerts").select("id").eq("product_id", payload.product_id).eq("status", "open").execute().data
    if existing:
        return {"created": False, "id": existing[0]["id"]}
    alert = supabase.table("low_stock_alerts").insert({"product_id": payload.product_id, "quantity_at_alert": payload.quantity_at_alert, "threshold_at_alert": payload.threshold_at_alert, "status": "open", "notification_channel": "dashboard"}).execute().data[0]
    return {"created": True, "alert": alert}
