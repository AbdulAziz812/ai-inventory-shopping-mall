from fastapi import Header, HTTPException
import jwt

from .db import supabase
from .config import  N8N_INTERNAL_TOKEN


CurrentUser = dict[str, str | None]


def current_user(
    authorization: str | None = Header(default=None),
) -> CurrentUser:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Authentication required")

    token = authorization.split(" ", 1)[1]

    try:
        auth_user = supabase.auth.get_user(token)
        user_id = auth_user.user.id if auth_user.user else None
    except Exception as exc:
        raise HTTPException(401, "Invalid or expired token") from exc

    if not user_id:
        raise HTTPException(401, "Invalid token subject")

    profile = (
        supabase.table("profiles")
        .select("id,role,full_name,is_active")
        .eq("id", user_id)
        .single()
        .execute()
        .data
    )

    if not profile or not profile.get("is_active"):
        raise HTTPException(403, "User is inactive")

    return {
        "id": user_id,
        "role": profile["role"],
        "full_name": profile.get("full_name"),
    }


def require_role(user: CurrentUser, *roles: str) -> CurrentUser:
    if user["role"] not in roles:
        raise HTTPException(403, "Insufficient permissions")
    return user


def require_n8n(
    x_n8n_token: str | None = Header(default=None),
) -> None:
    if x_n8n_token != N8N_INTERNAL_TOKEN:
        raise HTTPException(401, "Invalid n8n credential")