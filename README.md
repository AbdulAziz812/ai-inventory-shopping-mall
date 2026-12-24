# StockSense: Inventory Management with an AI Assistant

An inventory system for a shopping mall, with manager and staff roles, live stock levels, low-stock alerts and reports. n8n AI agents can answer stock questions and suggest changes, but a person must approve every change before stock is updated.

![Dashboard](docs/screenshots/1-dashboard.png)

*Screenshots use invented sample data.*

## Features

- **Stock movements:** stock in, sales, damage, returns and adjustments, each with a reason
- **Role-based access:** managers see prices, reports, staff and alerts; staff see what they need for daily work
- **Low-stock alerts** with urgency and a suggested reorder amount
- **AI assistant:** separate n8n agents for managers and staff
- **Approvals:** AI suggestions wait as proposals until someone confirms or rejects them
- **Reports:** stock value, movement summary, most active products and items that need attention
- **Audit history** for stock changes

## How the AI is kept safe

```
User question → FastAPI → n8n agent → reads stock through role-limited endpoints
                                    → may create a pending proposal
Person approves → FastAPI → database function updates stock and records the movement
```

- The agents can read stock and create proposals. They cannot change stock, approve proposals or manage staff.
- The staff agent never receives prices.
- Calls between the backend and n8n require a shared secret token.
- Manual stock entry still works when the AI is unavailable.

## Screenshots

| Inventory | Approve AI suggestions | Reports |
|---|---|---|
| ![Inventory](docs/screenshots/2-inventory.png) | ![Approve suggestions](docs/screenshots/3-approve-changes.png) | ![Reports](docs/screenshots/4-reports.png) |

## Tech stack

- **Frontend:** React, Vite
- **Backend:** Python, FastAPI
- **Database and sign-in:** Supabase (PostgreSQL with row-level security)
- **Automation:** n8n with an OpenAI chat model

## Run locally

You need Python 3.10+, a current Node.js LTS release, a Supabase project and, for the AI features, n8n.

**1. Database**

In the Supabase SQL editor, run `supabase/schema.sql`, then the files in `supabase/migrations/` in filename order. Create your first user in Supabase Auth, then add a row for that user in `profiles` with the role `manager`.

**2. Backend** (from the project root)

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env    # then fill in every value
uvicorn backend.main:app --reload
```

**3. Frontend** (in a second terminal)

```bash
cd frontend
cp .env.example .env    # then fill in your Supabase URL and anon key
npm install
npm run dev
```

Open http://localhost:5173. The API runs at http://localhost:8000, with interactive docs at `/docs`.

**4. AI agents**

Follow [n8n/README.md](n8n/README.md) to import the manager, staff and reminder workflows. The reminder workflow checks for low stock every 15 minutes.

Keep `SUPABASE_SERVICE_ROLE_KEY` on the server only. Never put it in the frontend.

### Tests

```bash
cd backend
python -m pytest test_rules.py
```

## Project structure

```
backend/     FastAPI routes, permissions and stock rules
frontend/    React app for managers and staff
n8n/         Manager, staff and reminder workflows
supabase/    Database schema and migrations
docs/        Screenshots
```

## Author

**Abdul Aziz** · [LinkedIn](https://www.linkedin.com/in/abdul-aziz-aiengineer/)
