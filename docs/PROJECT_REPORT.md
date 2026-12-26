# VibeCRM — Short Project Report
**Event:** Vibeathon E2E 2026 | Student Project Brief — Customer & Sales Management (CRM)

---

## 1. Business Problem
Small and growing sales teams often track customer enquiries across spreadsheets, phone calls, and messaging apps. This leads to lost leads, missed follow-ups, inconsistent quotations, duplicate customer records, and zero visibility into team performance.

## 2. Target Users & Roles
- **Business Owner (`owner`)**: Full visibility across leads, customers, quotations, revenue, and sales by owner; can reassign leads and delete records.
- **Sales Manager (`manager`)**: Views all team leads, reassigns owners, monitors pipeline stages and overdue follow-ups.
- **Salesperson (`salesperson`)**: Captures enquiries, logs interactions, schedules follow-ups, creates quotations, and manages assigned leads/customers.

## 3. Core Features Implemented
1. **Lead Management**: Create, search, filter by stage/source, assign salesperson, update stage, delete with confirmation, and convert Won leads to customers without duplicates.
2. **Customer Records**: Contact details, address, notes, linked leads & quotations, and full chronological interaction history.
3. **Sales Pipeline**: Interactive 6-stage Kanban board (`New`, `Contacted`, `Qualified`, `Quotation`, `Won`, `Lost`) with drag-and-drop and stage dropdown moves.
4. **Follow-ups & Tasks**: Due dates, priority tags (`Low`–`Urgent`), completion toggles, and accurate `Overdue` / `Today` / `Upcoming` / `Completed` lists.
5. **Quotations**: Line items with catalog quick-fill, quantities, unit price, discount %, tax/GST %, **server-verified totals**, and `@media print` printable PDF layout.
6. **Dashboard**: Real-time KPI cards (total leads, conversion rate, pending/overdue follow-ups, won revenue), Recharts visualizations (Pipeline by Stage, Sales by Owner), overdue alerts, and recent activity feed.
7. **AI Sales Helper**: Summarises a lead or drafts a follow-up Email / WhatsApp message for human review. Uses Gemini API when `GEMINI_API_KEY` is configured on the backend, with a clearly labelled **Rule-Based Demo Assistant** fallback.

## 4. Architecture & Data Model
- **Frontend**: React 18, Vite, Tailwind CSS, Recharts, Lucide Icons (responsive desktop sidebar + mobile drawer + mobile bottom nav).
- **Backend**: Node.js, Express.js REST API, JWT authentication, `bcryptjs` password hashing, server-side input validation, and role-based access control.
- **Database**: SQLite (`sql.js` — pure JS/WASM, parameterized `?` queries, foreign keys enabled) stored at `server/data/crm.sqlite`.
- **Entities**: `roles`, `users`, `products`, `customers`, `leads`, `activities`, `tasks`, `quotations`, `quotation_items`.

## 5. Acceptance Test Evidence (Live API Verification — 2026-12-26)
All 5 project-specific acceptance criteria and security checks passed against the running server (`http://localhost:5000`):

| # | Test | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Lead can be assigned and its status updated | **PASS** | Created lead, reassigned owner to `arjun@democrm.local`, updated stage `New → Qualified`. |
| 2 | Activity history and follow-up dates are retained | **PASS** | Logged call activity; confirmed 3+ timeline entries and `next_follow_up` date persisted. |
| 3 | Quotation totals calculate correctly and can be printed | **PASS** | Items `2×1000 + 1×500` (`subtotal=2500`), `10%` discount (`250`), `18%` tax (`405`), server total = **`2655`**. Print layout verified via `QuotationPrintModal` (`@media print`). |
| 4 | Won lead converts to customer without duplicate records | **PASS** | First call returned `201` (new customer); second call returned `200` with `alreadyExisted: true` linking the exact same customer ID. |
| 5 | Overdue follow-ups and dashboard counts are correct | **PASS** | `/api/dashboard` `overdue_followups` matched `/api/tasks?filter=overdue` length exactly (`2`). |
| + | Auth & RBAC Security | **PASS** | Unauthenticated `/api/leads` returned `401`; salesperson attempting `DELETE /api/customers/:id` returned `403`. |
| + | AI Helper | **PASS** | Both `summarize-lead` and `draft-followup` returned structured drafts with `requiresHumanReview: true`. |
| + | Frontend Production Build | **PASS** | `vite build` succeeded (`2192` modules transformed in `10.86s`). |

## 6. Known Limitations & AI Disclosure
- Local SQLite (`sql.js`) is used for portability; multi-instance cloud production should migrate to PostgreSQL/MySQL.
- Without a `GEMINI_API_KEY`, the AI Helper runs in **Rule-Based Demo Assistant** mode (explicitly badged in the UI) and requires human review before sending any message.
- All demo data, emails, and records are 100% fictional synthetic data.
- Initial project scaffolding and code were generated with AI assistance (Antigravity) and reviewed/verified live before submission.
