import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SERVICE_ROLE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
SUPABASE_JWT_SECRET = os.environ["SUPABASE_JWT_SECRET"]
N8N_INTERNAL_TOKEN = os.environ["N8N_INTERNAL_TOKEN"]
APP_TIMEZONE = os.environ["App_TIMEZONE"]
N8N_STAFF_WEBHOOK_URL = os.environ["N8N_STAFF_WEBHOOK_URL"]
N8N_MANAGER_WEBHOOK_URL = os.environ["N8N_MANAGER_WEBHOOK_URL"]
