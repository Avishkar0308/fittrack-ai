# Deployment outline

Phase 1 is prepared for deployment, but no external project has been created in this workspace.

## 1. Supabase

1. Create a Supabase project.
2. Open **SQL Editor**.
3. Run `supabase/migrations/202612200001_phase1_foundation.sql`.
4. In **Authentication → URL Configuration**, set:
   - Site URL: your production frontend URL
   - Redirect URLs: local `http://localhost:5173` and the production frontend URL
5. Copy the project URL and public anon key into the frontend environment.
6. Never copy the service-role key into frontend code or a public repository.

## 2. Frontend on Vercel

- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variables:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `VITE_API_BASE_URL` pointing to the deployed backend

After the first Vercel deployment, add the final production URL to Supabase Auth redirect URLs.

## 3. Backend on Render

- Root directory: `backend`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Environment variables:
  - `APP_ENV=production`
  - `CORS_ORIGINS=https://your-frontend-domain.example`

Add the production frontend origin to `CORS_ORIGINS`; do not use a wildcard with credentialed requests.

## 4. GitHub

Create a repository named `fittrack-ai`, then push this local project. Before pushing, confirm `.env`, `.env.local`, `node_modules`, `.venv` and build output are not tracked. The supplied `.gitignore` covers them.
