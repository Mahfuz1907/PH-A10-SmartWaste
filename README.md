# Smart Waste Collection & Recycling Platform

Single-folder, Vercel-ready scaffold. Frontend: Next.js (App Router) + TypeScript +
Tailwind CSS + ShadCN UI setup. Backend: Express (CommonJS) + Mongoose in `api/`,
exported as a Vercel serverless function (`vercel.json` rewrites `/api/*` to `api/server.js`).

> Scaffold only — controllers/pages are placeholders (501 / stub UI). No business logic yet.

## Local development

```bash
cd smart-waste-platform
cp .env.example .env.local   # frontend (Next.js); also copy to .env for the Express server if needed
cp .env.example .env         # backend (Express / dotenv)
npm install

npm run dev                  # frontend -> http://localhost:3000
npm run server               # backend  -> http://localhost:5000  (GET /api/health -> { "status": "ok" })
# or both together (server auto-reloads):
npm run dev:all
```

Production frontend build: `npm run build && npm start`
Backend only (local): `npm run server` — `app.listen()` runs only when `api/server.js`
is executed directly; on Vercel the exported Express `app` is the serverless handler.

## Structure

- `api/server.js` — Express app (CORS, JSON, DB connect, routes, error handler), exports `app`
- `api/config/` — `db.js`, `cloudinary.js`, `sslcommerz.js`
- `api/middleware/` — `auth.js` (JWT + role guard), `ownership.js`, `errorHandler.js`
- `api/models/` — User, Category, Area, RecyclingCenter, CollectionRequest, Payment, Notification
- `api/controllers/` — category, area, request, operator, payment, analytics, notification, ai
- `api/routes/` — `index.js` (mounts all, incl. `/health`), auth, category, request, payment, ai, admin, notification
- `api/utils/` — `pricing.js`, `stateMachine.js`
- `src/app/` — `(public)/`, `dashboard/`, `operator/`, `admin/` placeholder pages
- `src/components/` — `ui/` (ShadCN Button), `layout/` (Navbar, Footer, Sidebar), `chat/`
- `src/lib/` — `api.ts` (sends `Authorization: Bearer <token>`), `auth-client.ts`, `utils.ts` (`cn`)

## Environment

See `.env.example` (MongoDB, Better Auth, JWT, SSLCommerz, Cloudinary, Gemini).
On Vercel, set the same keys as Environment Variables.
