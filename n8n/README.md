# StockSense n8n workflows

Import the three JSON exports into n8n, then configure the OpenAI credential on the two Chat Model nodes. Set these n8n environment variables:

- `OPENAI_MODEL`
- `STOCKSENSE_INTERNAL_TOKEN`
- `N8N_INTERNAL_TOKEN` (same value as `STOCKSENSE_INTERNAL_TOKEN`; used to reject direct webhook callers)

The workflow tool URLs target `http://localhost:8000`, matching the local FastAPI server started with `uvicorn backend.main:app --reload`. If n8n runs in Docker, replace `localhost` in the three exports with the host-accessible API address (usually `http://host.docker.internal:8000`).

FastAPI remains the authorization and transaction boundary. The AI Agents can read role-scoped inventory and create pending proposals only. They cannot execute movements, confirm/reject proposals, manage staff, or access secrets. The frontend remains responsible for explicit proposal approval/rejection.

The Staff Agent never receives prices. The Manager Agent may read prices from the manager-scoped inventory endpoint. The Reminder workflow is deterministic and runs every 15 minutes; the API's unique open-alert rule prevents duplicate dashboard alerts.
