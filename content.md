You are an elite principal full-stack engineer tasking yourself to build a completely unique, premium financial data utility platform (a modern Micro-SaaS equivalent to top-tier document conversion tools).

Your stack is strictly: Next.js (App Router, TailwindCSS, Shadcn UI), hosted via Netlify (utilizing Netlify Serverless Functions for all backend/API processes), and Supabase (handling PostgreSQL Database, secure short-retention Storage, and Go True Auth).

### YOUR CORE DESIGN GOAL (Unique UI/UX)

Do NOT clone the visual styling or layout of existing sites. Create an original, highly premium, responsive Dark/Light adaptive user interface inspired by modern tools like Linear or Vercel. 

- Use a cohesive color palette: Slate Dark bases, off-white text, and an vibrant Indigo or Violet accent color instead of typical financial greens.

- Include subtle animations, clean layout cards with micro-borders, and clear visual state changes.

---

### FEATURE SPECIFICATION MATRIX (Leave Nothing Behind)

#### 1. Premium UX/UI & File Uploading Workspace

- **The Input Matrix:** Build a sleek dropzone container that natively processes multi-file batch uploads. Accept `.pdf`, `.png`, and `.jpeg` (to account for mobile photo snapshots of paper statements).

- **Interactive Parsing Status Grid:** When files drop, render an elegant, data-dense progress grid. Each row must show: Filename, File Size, Page Count (dynamically parsed), Current Processing State `Uploading` -> `Scanning Layers` -> `Aligning Ledger Columns` -> `Reconciling Math` -> `Ready`), and individual error messages if parsing fails.

- **Unified Controls Toggle:** Include a macro control switch allowing global output preferences: Excel `.xlsx`), CSV `.csv`), JSON `.json`), or accounting-native formats like QuickBooks `.qbo`) and Xero `.ofx`).

- **The Inline Live Preview Component:** Before downloading, render a paginated, beautiful interactive data table directly inside the UI showing the first 15 rows of extracted transactions so users can verify accuracy immediately.

#### 2. Advanced Multi-Bank Parsing Engine (Netlify Serverless Function)

Implement a robust backend route `/api/extract-ledger` running within a Netlify function. It must process files entirely in-memory or stream them through secure, temporary buckets:

- **Text Layer Extraction:** Use deep programmatic reading for native PDFs to isolate lines, bounding coordinates, and plain text.

- **Fuzzy Core Financial Parsing:** Write a deterministic algorithm (complemented by regular expressions) that intelligently analyzes varied global banking table layouts. It must dynamically detect and extract five absolute keys: **Transaction Date**, **Description/Payee Reference**, **Withdrawal/Debit Amount**, **Deposit/Credit Amount**, and **Running Balance**.

- **The Wrapped-Line Merger:** If a transaction description wraps to 2 or 3 physical rows in the statement, the text must be intelligently concatenated into a single ledger transaction entry.

- **The Mathematical Balance Check (Crucial Feature):** Programmatically calculate the ledger matrix. For every row, ensure that:

  $$\text{Previous Balance} - \text{Debit} + \text{Credit} = \text{Current Balance}$$

  If a calculation fails or skips a row, flag the exact mismatch row visually in the UI preview with a clean, low-opacity warning indicator.

#### 3. Supabase Database Schema & Multi-Tier Throttling

Write execution-ready PostgreSQL DDL migrations for the Supabase SQL editor to create these tables with Row-Level Security (RLS) enabled:

- `user_profiles`: `id` (uuid, references `auth.users`), `email`, `tier` `guest`, `free_tier`, `premium`), `stripe_customer_id`.

- `credit_ledgers`: `id`, `user_id`, `allocated_pages`, `used_pages`, `renews_at`.

- `conversion_history`: `id`, `user_id` (nullable), `filename`, `pages_counted`, `format_exported`, `created_at`.

- `ip_ratelimit_logs`: `ip_hash` (text), `last_action_timestamp`, `daily_count` (int).

**Strict Multi-Tier Page Limits Architecture:**

- **Tier 1 (Anonymous Guest):** Max 1 single page conversion per 24 hours. Tracked securely via an IP address hash stored in `ip_ratelimit_logs`.

- **Tier 2 (Authenticated Free User):** Max 5 total page conversions per month. Verified against `credit_ledgers` before initiating function pipelines.

- **Tier 3 (Paid Premium User):** Grants access to multi-file batch uploads up to their monthly pool limit (e.g., 500 pages/month). Automatically deduct the exact page count from `credit_ledgers` only *after* a successful conversion completes.

#### 4. Automated Stripe Webhook Engine

- Create a serverless backend `/api/billing-event` endpoint to catch Stripe webhooks `invoice.paid`, `customer.subscription.deleted`).

- Automatically provision, scale, or suspend page credits in `credit_ledgers` in absolute real-time based on payment states.

---

### EXECUTION REQUIREMENTS

Generate this production-grade architecture step-by-step. Do not skip logic or use shorthand notes.

1. Provide the absolute, ready-to-run PostgreSQL DDL script for Supabase.

2. Provide the complete frontend page shell layout `/app/page.tsx`) showcasing the custom design system, upload queues, multi-format toggle controls, and tabular live preview.

3. Provide the full operational file processing function backend `/netlify/functions/extract-ledger.ts`) showcasing text reading mechanics, line merging rules, mathematical balance validation, and automated credit tier exhaustion guards.