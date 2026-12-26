# VibeCRM — 5-Slide Presentation & 5-Minute Demo Script
**Vibeathon E2E 2026 | Customer & Sales Management (CRM)**

---

## Slide 1 — Problem & Target Users *(30 sec)*
- **Title:** VibeCRM — Stop Losing Sales Enquiries
- **Problem:** Enquiries slip through the cracks across spreadsheets, phone calls, and messaging apps → missed follow-ups, duplicate records, slow quotes, no pipeline visibility.
- **Target Users:** Business Owner, Sales Manager, Salesperson.
- **Speaker note:** *"Every day, small sales teams lose real deals simply because enquiries live in too many places. VibeCRM brings the entire journey from enquiry to won customer into one simple, mobile-friendly workspace."*

---

## Slide 2 — End-to-End Solution & Workflow *(3 min live demo)*
- **Workflow visual:** `Capture Lead → Assign Salesperson → Log Interaction → Schedule Follow-up → Create Quotation (PDF) → Mark Won (Auto-Convert) → Dashboard`
- **Live demo steps:**
  1. Sign in as **Business Owner** (`owner@democrm.local`) using quick-fill demo button.
  2. Create a new lead in **Leads** and assign it to a salesperson.
  3. Open Lead Details → log a call interaction → schedule a follow-up date.
  4. Move the lead across the **Pipeline** Kanban board (`New` → `Qualified` → `Quotation`).
  5. Open **Quotations** → add line items, discount %, 18% GST → click **Print / Save PDF** to show exact server-calculated totals.
  6. Move the lead to **Won** → show automatic customer creation (and click again to prove zero duplicates!).

---

## Slide 3 — AI Helper, Dashboard & Mobile Web *(45 sec)*
- **Dashboard:** Live KPIs (Total Leads, Conversion %, Pending/Overdue Follow-ups, Won Revenue) + Recharts charts (Pipeline by Stage, Sales by Owner).
- **AI Helper:** One-click lead summary & follow-up draft (Email/WhatsApp) with **human-in-the-loop review** — powered by Gemini API when configured, with a clearly labelled **Rule-Based Demo Assistant** fallback.
- **Mobile-first:** Responsive layout with slide-over drawer and bottom tab bar for sales reps on the go.

---

## Slide 4 — Architecture, Security & Data Integrity *(45 sec)*
- **Stack:** React 18 + Vite + Tailwind + Recharts → Node.js + Express REST API → SQLite (`sql.js`, parameterized queries, FK constraints).
- **Security:** `bcryptjs` password hashes, JWT auth, server-side RBAC (`owner` / `manager` / `salesperson`), server-side quotation math, secrets only in `.env`, synthetic demo data.
- **Verification:** All 5 acceptance criteria + RBAC checks passed live via automated API test suite + clean `vite build`.

---

## Slide 5 — Deployment & Next Steps *(15 sec wrap-up)*
- **Ready for cloud:** Separate `client/` (Vercel / Netlify) and `server/` (Render / Railway) deployable over HTTPS using `.env.example`.
- **Next steps:** PostgreSQL migration for multi-instance scale, email/WhatsApp webhook capture, scheduled overdue reminder notifications, and CSV export.
- **Thank you — Open for Q&A!**
