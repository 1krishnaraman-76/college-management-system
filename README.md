# CampusCore — College Management System ERP

Full-stack single-college ERP built with **React 19, Vite, Tailwind CSS v4, Node.js, Express.js, and MySQL**.

## Architecture
- `client/` — React + Vite + Tailwind CSS + Recharts + Lucide Icons (includes `vercel.json` for SPA routing)
- `server/` — Express.js REST API, `mysql2/promise` pool, Zod validation, `bcryptjs`, JWT HTTP-only cookies, PDFKit, ExcelJS, Nodemailer

## Quick Start (Local Development)

### 1. Configure Environment
Update `server/.env` with your MySQL credentials (`DB_USER`, `DB_PASSWORD`, `DB_NAME=college_erp`) and a strong `JWT_SECRET`.

### 2. Migrate & Seed Database
```powershell
cd server
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run db:seed:demo
```

### 3. Start Backend & Frontend
Terminal 1 (`server/`):
```powershell
cd server
npm.cmd run dev
```
Terminal 2 (`client/`):
```powershell
cd client
npm.cmd run dev
```
Open `http://localhost:5173`.

## Testing
```powershell
cd server
npm.cmd test
```

## Production Deployment Options

### Option A: Separate Frontend (Vercel) + Backend (Render/Railway) + Cloud MySQL
1. Provision a Cloud MySQL database (Aiven, Railway, or AWS RDS) and run `npm.cmd run db:migrate` and `npm.cmd run db:seed` against it.
2. Deploy `server/` with:
   - `NODE_ENV=production`
   - `CLIENT_URL=https://your-app.vercel.app`
   - `AUTH_COOKIE_SAME_SITE=none` (required for cross-domain HTTPS cookies)
   - `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=false`
   - A 64+ character `JWT_SECRET`
3. Deploy `client/` to Vercel (`client/vercel.json` handles React Router fallback) with `VITE_API_BASE_URL=https://your-api.onrender.com/api/v1`.

### Option B: Single-Server Deployment (Express serves React `dist/`)
1. Build the frontend: `cd client && npm.cmd run build`
2. In `server/.env`, set `NODE_ENV=production`, `SERVE_CLIENT=true`, `AUTH_COOKIE_SAME_SITE=lax`, and `CLIENT_URL=https://your-domain.com`.
3. Start the Express server (`npm start`) behind HTTPS/Nginx.
