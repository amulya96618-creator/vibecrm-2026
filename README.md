# VibeCRM — Customer & Sales Management (CRM)

Built for **Vibeathon E2E 2026 | Student Project Brief — Customer & Sales Management (CRM)**.

VibeCRM is a responsive full-stack web application that centralises sales enquiries, customer records, pipeline stages, follow-up tasks, tax-ready printable quotations, executive dashboards, and an AI sales assistant.

---

## Key Features & Module Coverage

| Module | Implementation |
| --- | --- |
| **Lead Management** | Create, search, filter by stage/source, assign owner (RBAC-enforced), update status, delete with confirmation, and convert Won leads to customers without duplicates. |
| **Customer Records** | Contact details, address, notes, linked leads & quotations, and full interaction history timeline. |
| **Sales Pipeline** | Interactive 6-stage Kanban board (`New`, `Contacted`, `Qualified`, `Quotation`, `Won`, `Lost`) with drag-and-drop, stage dropdown moves, stage totals, and automatic Won → Customer conversion. |
| **Follow-ups & Tasks** | Tasks with due dates, priority levels (`Low`, `Medium`, `High`, `Urgent`), reminders, completion toggles, and accurate `Overdue` / `Today` / `Upcoming` / `Completed` counters. |
| **Quotations** | Itemized line items with product catalog quick-fill, quantity, unit price, discount %, tax/GST %, **server-verified total calculation**, and clean `@media print` printable PDF layout. |
| **Dashboard** | KPI cards (total leads, conversion rate, pending & overdue follow-ups, won revenue, active pipeline), Recharts bar charts (pipeline by stage, sales by owner), overdue task list, and recent activity feed. |
| **AI Helper** | Summarise any lead or draft a follow-up Email / WhatsApp message for human review. Uses **Gemini API** when `GEMINI_API_KEY` is configured on the backend, and automatically falls back to a clearly labelled **Rule-Based Demo Assistant**. |

---

## Architecture & Tech Stack

```
Browser / Mobile Web UI
        │
        ▼
React 18 + Vite + Tailwind CSS + Recharts + Lucide Icons
        │  REST API (JWT Bearer Auth)
        ▼
Node.js + Express.js REST API (server-side validation + RBAC)
        │
        ├──▶ SQLite (sql.js, parameterized queries, FK constraints)
        └──▶ Gemini API (or labelled Rule-Based Demo Assistant)
```

- **Database entities:** `roles`, `users`, `products`, `customers`, `leads`, `activities`, `tasks`, `quotations`, `quotation_items`.
- **Zero native compilation:** Uses pure JS/WASM `sql.js` with persistent storage at `server/data/crm.sqlite`. Can be swapped for PostgreSQL/MySQL in production deployments.

---

## Demo Accounts (Fictional Synthetic Data Only)

The database auto-seeds on first startup with 10 leads across all 6 stages, 2 customers, 4 catalog products, 10 activities, 8 follow-up tasks (including overdue/today/upcoming/completed), and 3 quotations.

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| **Business Owner** (`owner`) | `owner@democrm.local` | `Owner@123` | Full access to all records, reassignment, deletions, and team reports |
| **Sales Manager** (`manager`) | `manager@democrm.local` | `Manager@123` | View all team leads, reassign owners, manage pipeline & customers |
| **Salesperson** (`salesperson`) | `priya@democrm.local` | `Sales@123` | Manage own & unassigned leads, follow-ups, customers, and quotations |
| **Salesperson** (`salesperson`) | `arjun@democrm.local` | `Sales@123` | Manage own & unassigned leads, follow-ups, customers, and quotations |

---

## Local Setup & Run Instructions

### Prerequisites
- **Node.js 18+** and **npm**

### 1. Configure environment variables
Copy `.env.example` to `.env` (never commit real secrets or API keys):
```bash
cp .env.example .env
```
Optionally add `GEMINI_API_KEY` in `.env` to enable live Gemini responses; otherwise the clearly labelled Rule-Based Demo Assistant runs automatically.

### 2. Install dependencies
```bash
npm run install:all
```

### 3. Start the backend API (port 5000)
```bash
npm run dev:server
```
On first boot, the server creates `server/data/crm.sqlite` and seeds demo data automatically.

### 4. Start the frontend dev server (port 5173)
In a second terminal:
```bash
npm run dev:client
```
Open **http://localhost:5173** in your browser.

---

## REST API Overview

| Group | Endpoints |
| --- | --- |
| Health | `GET /api/health` |
| Auth | `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `GET /api/auth/users` |
| Leads | `GET /api/leads`, `GET /api/leads/:id`, `POST /api/leads`, `PUT /api/leads/:id`, `POST /api/leads/:id/convert`, `DELETE /api/leads/:id` |
| Customers | `GET /api/customers`, `GET /api/customers/:id`, `POST /api/customers`, `PUT /api/customers/:id`, `DELETE /api/customers/:id` |
| Activities | `GET /api/activities`, `POST /api/activities` |
| Tasks | `GET /api/tasks?filter=all\|overdue\|today\|upcoming\|completed`, `POST /api/tasks`, `PUT /api/tasks/:id`, `DELETE /api/tasks/:id` |
| Products | `GET /api/products`, `POST /api/products` |
| Quotations | `GET /api/quotations`, `GET /api/quotations/:id`, `POST /api/quotations`, `PUT /api/quotations/:id`, `DELETE /api/quotations/:id` |
| Dashboard | `GET /api/dashboard` |
| AI Helper | `GET /api/ai/status`, `POST /api/ai/summarize-lead`, `POST /api/ai/draft-followup` |

---

## Security Checklist

- Passwords hashed with `bcryptjs` (never stored or returned in plain text).
- JWT authentication required on all CRM endpoints.
- Role-based access control (`owner`, `manager`, `salesperson`) enforced on the server.
- All SQL queries use parameterized `?` bindings (no string concatenation).
- Server-side input validation and authoritative quotation total calculation.
- API keys (`GEMINI_API_KEY`) and `JWT_SECRET` read from backend environment variables only.
- Destructive actions (delete lead/customer/task/quotation) require confirmation.

---

## Acceptance Test Checklist (Brief Page 3)

1. **Lead can be assigned and its status updated** — Implemented via `PUT /api/leads/:id` (Leads page, Lead Detail modal, and Kanban Pipeline); owner reassignment restricted to `owner` and `manager` roles.
2. **Activity history and follow-up dates are retained** — Stage changes, owner changes, notes, calls, emails, and WhatsApp interactions are persisted in `activities` and displayed chronologically.
3. **Quotation totals calculate correctly and can be printed** — Totals (`subtotal`, `discount_amount`, `tax_amount`, `total`) are computed deterministically on the backend in `server/src/utils/validation.js`; `QuotationPrintModal` provides `@media print` PDF export.
4. **Won lead converts to a customer without duplicate records** — `POST /api/leads/:id/convert` checks `lead.customer_id`, `customers.source_lead_id` (`UNIQUE`), and matching customer email before inserting.
5. **Overdue follow-ups and dashboard counts are correct** — Both `/api/tasks` and `/api/dashboard` compute `overdue` dynamically as `status = 'Pending' AND due_date < today` within the user's RBAC scope.

---

## Known Limitations & Disclosure

- **Database persistence:** Uses local SQLite (`sql.js`) for zero-setup demo portability. For high-concurrency multi-instance cloud hosting, migrate the query layer to PostgreSQL/MySQL.
- **AI Demo Fallback:** When `GEMINI_API_KEY` is not set, the AI Helper explicitly displays **"Rule-Based Demo Assistant"** and requires human review before sending any drafted message.
- **AI Tool Disclosure:** Application scaffolding and initial code were generated with AI assistance (Antigravity); all code is open for team review and customisation prior to final Vibeathon submission.
- **Test Status:** Automated runtime verification was not executed during generation because Node.js was not available in the build environment. Run `npm run install:all`, `npm run dev:server`, and `npm run dev:client` locally to verify and capture demo screenshots.
