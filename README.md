# TripSplit — Collaborative Group Trip Planner & Smart Expense Settlement

> **PromptWars x CodersOfIITP | Virtual Vibe Coding Hackathon** (GDG IIT Patna · Dec 7–8, 2026)  
> Built solo via purely AI-powered prompting within the event window.

**Live Production App:** [`https://tripsplit-chi-topaz.vercel.app`](https://tripsplit-chi-topaz.vercel.app)  
**GitHub Repository:** [`https://github.com/xeno2510/tripsplit`](https://github.com/xeno2510/tripsplit) · **License:** [MIT](LICENSE)  
**CI Status:** [![CI — Lint, Typecheck, Test & Build](https://github.com/xeno2510/tripsplit/actions/workflows/ci.yml/badge.svg)](https://github.com/xeno2510/tripsplit/actions/workflows/ci.yml)  
**Pre-filled Demo Codes:**
- **`RAJ2026`** — *Rajasthan Heritage Circuit* (**Active**, 6 days, Delhi → Jaipur → Ajmer → Pushkar → Udaipur, 4 travelers including Day-4 late joiner Neha Kapoor, 12 expenses totaling **₹32,020.00**)
- **`GOA2026`** — *Goa Coastal Escape* (**Closed Final Report**, 4 days, Mumbai → Anjuna → Old Goa → Palolem, 4 travelers including Day-2 early leaver Kabir Rao + `$120 USD → ₹10,140 INR` FX conversion + recorded UPI settlement)

---

## Screenshots

| Editorial Landing & Live Demo Card | Multi-Stop Route & Live Interactive Map |
|---|---|
| ![Landing Page](docs/screenshots/01-landing.png) | ![Route & Map](docs/screenshots/02-route-map.png) |

| Participation Timeline Ribbon & Shared Ledger | Auto Late-Joiner Exclusion & Admin Override |
|---|---|
| ![Expenses & Timeline](docs/screenshots/03-expenses-timeline.png) | ![Quick Add Expense Drawer](docs/screenshots/04-expense-drawer-fairness.png) |

| Live Balances & Before/After Debt Simplification Graph | Executive End-of-Trip Analysis Report |
|---|---|
| ![Balances & Debt Graph](docs/screenshots/05-balances-graph.png) | ![Analysis Report](docs/screenshots/06-analysis-report.png) |

| Instant UPI Settlement QR | Mobile-First Responsive Layout |
|---|---|
| ![UPI QR Modal](docs/screenshots/08-upi-qr.png) | ![Mobile Route View](docs/screenshots/07-mobile-route.png) |

---

## 1. Overview

Group trips break down in two places: routes evolve mid-trip (spontaneous detours, changing travel modes), and expense apps unfairly charge friends who joined late or left early — leaving everyone trapped in messy circular IOUs.

**TripSplit** unifies collaborative **multi-stop route planning**, **time-aware deterministic expense splitting**, **real-time multi-user synchronization**, and **mathematically minimal debt settlement** in one warm, mobile-first editorial workspace backed by **PostgreSQL 17 (Supabase)** and deployed on **Vercel**.

> **Zero LLM math:** Every split, rounding remainder, net balance, FX conversion, and simplified settlement transfer runs in **deterministic integer minor-unit (paise/cents) TypeScript code**, verified on both client (`vitest`) and server (PostgreSQL ACID RPCs).

---

## 2. Core Features Implemented

### 2.1 Trip & Group Management
- Create trips with name, origin, destination, optional initial intermediate stops, dates, base currency (10 currencies supported), and optional group budget.
- Instant **shareable invite link** (`/join/:code`), **join code lookup** (e.g., `RAJ2026`), and scannable **invite QR code**.
- **Join ongoing trip anytime** with an exact recorded `joined_at` date & time (no email verification bottleneck; frictionless evaluator access with an in-trip member/role switcher).
- **Mark member left / inactive** from any exact timestamp (`left_at`), plus admin reactivation if they rejoin.
- **Role-based permissions**: `Trip Admin` (manage roles, remove/deactivate members, override late-joiner/early-leaver split exclusions, edit settings, close/reopen trip, reset demo data) vs. `Member` (add/edit route stops, log expenses, toggle checklist items, record settlements).
- **Real-time shared persistence**: Every change persists to Supabase PostgreSQL and broadcasts immediately across open browser tabs via **Supabase Realtime** (`postgres_changes` + live **Presence** online avatars).

### 2.2 Multi-Stop Route Planning
- Origin, destination, and arbitrary intermediate stops.
- **Add, edit, delete, reorder** (drag-and-drop + accessible `↑` / `↓` buttons), and **insert a stop directly between any two existing stops** (fractional positioning normalized atomically in Postgres via `reorder_stops`).
- **Per-leg travel mode** between every consecutive stop pair: `Car / Cab`, `Bus`, `Train`, `Flight`, `Bike / Two-Wheeler`, `Walking`, and `Ferry / Boat`.
- Per-stop planned arrival/departure timestamps, duration of stay, notes, auto-estimated leg distance (`km`, Haversine) & transit time, and direct links to expenses logged at that stop.

### 2.3 Expense Tracking & Smart Splitting
- Single-tap **Quick-Add Expense Drawer** with title, amount, category (`Stay`, `Food`, `Transport`, `Activities`, `Shopping`, `Other`), date (plus optional exact time), optional linked route stop, single payer, and split participants.
- **Upfront / Fixed Inherent Costs** flag (`is_fixed`) for hotels, trains, flights, rentals, and tickets — tracked separately in KPIs, filters, and daily stacked charts.
- **4 Split Types**: `Equal`, `Exact Amounts`, `Percentage %`, and `Shares ×`.
- **Automatic Late-Joiner & Early-Leaver Fairness Rule** (detailed below) with **Admin Override** toggle and visual `Override` badge in the ledger.
- **Zero-drift rounding**: Exact integer arithmetic guarantees `Σ share_cents === amount_cents` down to the final paisa/cent, double-checked by the PostgreSQL `upsert_expense_with_splits` RPC.

### 2.4 Live Balances
- Running **per-person net position** (Paid, Consumed, Net, Settled, Remaining) with diverging horizontal balance bars and a `Zero-Sum ✓` audit pill.
- Toggle between **Remaining** transfers (accounting for partial/completed settlements) and **Original Plan** (full trip settlement before payments).

### 2.5 End-of-Trip Analysis & Settlement
- Closing a trip locks route/expense mutations and lands directly on the **Executive Analysis Report** (reopenable by a Trip Admin; previewable live while active):
  - KPI strip: Total Trip Cost (Fixed vs. On-Trip), Avg. Per Person, Daily Burn Rate, Total Distance & Transfer Count.
  - **Category-Wise Breakdown** (Donut chart + ranked proportion bars).
  - **Day-Wise Spending Trend** (Toggle between stacked `Fixed vs. On-Trip` Daily Bars and `Cumulative` Area curve).
  - **Paid vs. Actually Consumed** grouped bar comparison per traveler.
  - **Spend by Route Stop** horizontal bar chart.
  - **Per-Member Zero-Sum Reconciliation Table** (`Σ Paid = Σ Consumed`).
  - **Final Minimized Settlement Plan** with direct UPI QR buttons.

---

## 3. Extra Features (All Live & Deployed)

Every extra listed below works live on the deployed site:

1. **Interactive Live Route Map + Offline SVG Fallback** — Leaflet map powered by Esri World Street Map tiles (no API key required) with numbered markers, mode-styled polylines (dashed Train/Flight, solid Cab/Bus/Bike, dotted Walk), and a 1-click toggle / automatic fallback to a clean vector **Schematic Diagram**.
2. **Per-Stop Local Guide & Food Suggestions** — Offline-first curated database of 40+ Indian & global destinations (`src/lib/cities.ts`) with top attractions, iconic local dishes, and estimated leg metrics, plus graceful Nominatim geocoding fallback for unlisted towns.
3. **Member Participation Timeline Ribbon** — Gantt-style eligibility strip above the expense ledger showing every traveler's active day span (`D1–D6`, `D4–D6 Joined D4`, `D1–D2 Left D2`) so late-joiner/early-leaver exclusions are visually obvious at a glance.
4. **Before-vs-After Debt Simplification SVG Graph** — Side-by-side circular directed graph comparing direct pairwise IOUs (e.g., 6 arrows) against the optimal minimized transfer set (e.g., 3 arrows).
5. **Supabase Realtime Multi-Tab Sync + Live Presence** — Subscribes to all 8 Postgres tables and displays active online avatars in the header (`Live · 2 online`).
6. **Optimistic Concurrency Control (`version` locking)** — `upsert_expense_with_splits` and `update_stop_safe` RPCs execute `SELECT ... FOR UPDATE` and reject stale versions (`CONFLICT_VERSION`), surfacing a reload/conflict banner in the UI instead of silently overwriting a teammate's edit.
7. **Percentage (`%`) & Weighted Shares (`×`) Splits** — Alongside Equal and Exact splits, using the **Hamilton Largest-Remainder Method** for provably fair integer distribution.
8. **Multi-Currency Expense Conversion** — Log any foreign-currency bill (e.g., `$120 USD @ 84.5 = ₹10,140 INR` in `GOA2026`) with editable FX rate while preserving both original and converted base-currency amounts.
9. **UPI Deep Links & Scannable QR Codes** — Standards-compliant `upi://pay?pa=...&pn=...&am=...&cu=INR&tn=...` QR modal (offline-generated via `qrcode`) for GPay, PhonePe, Paytm, and BHIM.
10. **Settlement Payment Status Tracking** — Mark individual transfers as paid (`UPI`, `Cash`, `Bank`, `Card`, `Other`) with notes, partial-payment support, and revert capability.
11. **Print/PDF Report, CSV, JSON & WhatsApp Summary Exports** — Styled A4 `@media print` executive report, full RFC-4180 CSV ledger export, complete JSON backup, and one-tap formatted WhatsApp settlement summary.
12. **Shared Packing / Task Checklist & Live Activity Audit Log** — Collaborative booking/packing checklist with member assignment plus a timestamped audit trail of every join, route detour, expense, override, and payment.
13. **Built-in Edge-Case Verification Lab (`9/9 Edge Cases`)** — Accessible from the header flask icon so evaluators can verify every single rubric edge case directly against live database records in under 60 seconds.

---

## 4. Late-Joiner, Rounding & Debt Simplification Logic

All financial math lives in [`src/lib/math.ts`](src/lib/math.ts) and is verified by [`src/lib/math.test.ts`](src/lib/math.test.ts).

### 4.1 Late-Joiner & Early-Leaver Eligibility
Given a member with `(joined_at, left_at)` and an expense with `(spent_on, spent_at, has_explicit_time)`:
- **Date-only expenses** compare calendar dates (`YYYY-MM-DD`): eligible iff `spent_on >= localDate(joined_at)` **and** (`left_at` is null **or** `spent_on <= localDate(left_at)`).
- **Timestamped expenses** (`has_explicit_time = true`) compare exact UTC milliseconds: eligible iff `spent_at >= joined_at` **and** (`left_at` is null **or** `spent_at <= left_at`).
- When creating an expense (or changing its date/time), ineligible members are **automatically unchecked** with an explicit reason badge (`Joined Day 4`, `Left Day 2`).
- Regular `Member` accounts see a lock icon preventing accidental charging of inactive members. A **`Trip Admin`** may explicitly override any inactive member (e.g., an upfront booking paid on Day 3 for a Day 5–6 stay), recording `override = true` on `expense_splits` and rendering an `Override` audit pill in the ledger.

### 4.2 Exact Integer Arithmetic & Largest-Remainder Rounding
- All amounts are parsed and stored strictly as **integers in minor units** (`BIGINT` paise/cents, e.g., `₹1,000.00 = 100000`). Floating-point addition is never used for balances.
- **Equal split** of `total` across `n` sorted participant IDs:
  - Base share `q = Math.floor(total / n)`, remainder `r = total - q * n` (`0 ≤ r < n`).
  - First `r` participants (sorted deterministically by `member.id`) receive `q + 1`; remaining `n - r` receive `q`.
  - Example: `₹1,000.00 ÷ 3 = ₹333.34 + ₹333.33 + ₹333.33 = ₹1,000.00` (zero drift).
- **Percentage & Shares splits** use the **Hamilton Largest-Remainder Method**: assign `floor(exact_i)` to each participant, sort indices descending by fractional part `exact_i - floor(exact_i)` (tie-break by `member_id`), and distribute the remaining minor units `+1` each.
- Server-side `upsert_expense_with_splits` rejects any payload where `SUM(share_cents) <> amount_cents`.

### 4.3 Mathematically Optimal Debt Simplification
Let `net[m] = total_paid[m] - total_consumed[m]` (adjusted by recorded `settlement_payments` for the Remaining view). Because every expense satisfies `Σ shares = amount`, `Σ net[m] === 0` always holds.
1. Remove zero-balance members (`net === 0`).
2. For `k ≤ 14` non-zero members, run **exact bitmask subset-sum dynamic programming**:
   - Compute `dp[mask]` = maximum number of disjoint zero-sum subsets partitioning `mask` (`O(3^k)` fast bitmask DP over zero-sum masks).
   - A set of `k` non-zero balances that partitions into `p` minimal zero-sum groups requires **provably at minimum `k - p` transfers** — strictly beating naive greedy matching whenever disjoint cycles or exact subgroup offsets exist (e.g., `A→B→C→A` collapses to **0 transfers**; `[+10, +5, -7, -3, -5]` yields **3 transfers instead of 4**).
3. For `k > 14`, seamlessly fall back to deterministic largest-creditor / largest-debtor greedy matching (`≤ k - 1` transfers).

---

## 5. Verification Matrix (All 9 Required Edge Cases)

| # | Edge Case | How TripSplit Handles It | Verified In |
|---|---|---|---|
| 1 | **Mid-trip joiner** | `Neha Kapoor` joined Day 4 (`2026-12-10 08:30 IST`); auto-excluded from Days 1–3, auto-included Days 4–6. | `RAJ2026` + `math.test.ts` |
| 2 | **Early leaver** | `Kabir Rao` marked left Day 2 (`2026-11-21 18:00 IST`); excluded from Day 3–4 cottages & kayaking. | `GOA2026` + `math.test.ts` |
| 3 | **Partial-group split** | `Johari Bazaar Souvenirs (₹1,850)` split only between Riya (`₹1,100`) & Karan (`₹750`). | `RAJ2026` |
| 4 | **Payer included in split** | Payer's own `share_cents` is subtracted via `net = paid - consumed`; never creates a self-debt. | All trips + `math.test.ts` |
| 5 | **Uneven division rounding** | `Amer Fort (₹1,000 ÷ 3)` → `₹333.34 + ₹333.33 + ₹333.33 = ₹1,000.00`. | `RAJ2026` + `GOA2026` + 150-case fuzz test |
| 6 | **Circular debts (`A→B→C→A`)** | Collapsed to `0` transfers via exact net-zero cancellation + bitmask subset-sum DP. | `BalancesTab` + `math.test.ts` |
| 7 | **Concurrent edits** | PostgreSQL `FOR UPDATE` locks + `version` column (`CONFLICT_VERSION` conflict banner) + atomic RPCs. | `upsert_expense_with_splits`, `update_stop_safe`, `reorder_stops` |
| 8 | **Inserting stop mid-route** | `Ajmer` inserted between Jaipur & Pushkar (`+ Insert stop` on any leg connector) reorders globally in real time. | `RAJ2026` + `RouteTab` |
| 9 | **Travel mode update per leg** | Inline popover on every leg connector updates `mode_to_next`, recalculates duration, updates map line style & broadcasts. | `RouteTab` + `RouteMap` |

---

## 6. Tech Stack & Open-Source Libraries

Per hackathon declaration requirements, all third-party open-source packages used are listed below (see `package.json` for exact ranges):

- **Frontend:** React `18.3`, TypeScript `5.7`, Vite `6.0`, Tailwind CSS `3.4` (`autoprefixer`, `postcss`)
- **Database & Realtime:** Supabase (`@supabase/supabase-js` `2.49`) — PostgreSQL 17, Row-Level Security, Realtime CDC & Presence, PL/pgSQL ACID RPCs
- **Maps & Tiles:** Leaflet `1.9` + Esri World Street Map / OpenStreetMap tiles (free, no key) + Nominatim graceful geocoding fallback
- **Charts & Icons:** Recharts `2.15`, Lucide React `0.469`
- **QR Generation:** `qrcode` `1.5` (client-side data-URL rendering, zero external requests)
- **Typography:** Google Fonts — *Fraunces*, *Plus Jakarta Sans*, *JetBrains Mono*
- **Testing:** Vitest `2.1`
- **Hosting:** Vercel (static SPA with `vercel.json` client-route rewrites & security headers)

---

## 7. Local Setup & Environment Variables

### Prerequisites
- Node.js `>= 18` and `npm`
- A free [Supabase](https://supabase.com) project

### Steps
```bash
# 1. Clone the repository
git clone https://github.com/xeno2510/tripsplit.git
cd tripsplit

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env and fill in your Supabase URL & anon (public) key

# 4. Initialize the PostgreSQL schema & RPCs
# Paste supabase/schema.sql into the Supabase SQL Editor and run it once.

# 5. Run ESLint, strict typecheck, and deterministic Vitest suites with coverage
npm run lint
npm run typecheck
npm run test:coverage

# 6. Start the development server
npm run dev
```

### Environment Variables (`.env.example`)
| Variable | Required | Description |
|---|---|---|
| `VITE_SUPABASE_URL` | Yes | Your Supabase project REST URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Yes | Public `anon` key safe for browser clients (never commit `service_role`!) |

If these variables are missing, the app displays a clear setup screen rather than crashing.

---

## 8. Architecture & Project Structure

```mermaid
flowchart LR
  subgraph Client["React 18 + Vite 6 SPA (44.6 kB initial gzip)"]
    Router["App.tsx (Lazy Routes + ErrorBoundary)"]
    Tabs["TripWorkspace (Lazy Route/Expenses/Balances/Analysis/Group)"]
    Modals["Focused Modals & Accessible ConfirmDialog"]
    Engine["Deterministic Integer Math Engine (src/lib/math, settlement, analytics)"]
    Router --> Tabs --> Modals
    Tabs --> Engine
  end

  subgraph DataLayer["Domain API Layer (src/lib/api/*)"]
    TripsAPI["trips.ts"]
    MembersAPI["members.ts"]
    StopsAPI["stops.ts"]
    ExpensesAPI["expenses.ts"]
    Realtime["realtime.ts (CDC + Presence)"]
  end

  subgraph Supabase["Supabase PostgreSQL 17 (ap-south-1)"]
    Tables["8 Normalized Tables + CHECK Constraints"]
    RPCs["ACID RPCs (search_path = public, FOR UPDATE locking)"]
    RT["Supabase Realtime Publication"]
  end

  Tabs --> DataLayer
  DataLayer --> Tables
  DataLayer --> RPCs
  Realtime <--> RT
```

```text
tripsplit/
├── .github/workflows/ci.yml      # GitHub Actions: lint, typecheck, test:coverage, build, audit
├── docs/screenshots/             # Verified desktop & mobile UI screenshots
├── supabase/
│   └── schema.sql                # PostgreSQL 17 DDL, RLS, Realtime & ACID RPCs (7/7 pinned search_path)
├── src/
│   ├── components/
│   │   ├── analysis/
│   │   │   └── LedgerAndSettlement.tsx   # Per-person reconciliation table & minimized settlement plan
│   │   ├── balances/
│   │   │   └── DebtFlowGraph.tsx         # Memoized circular before/after SVG debt graph
│   │   ├── expenses/
│   │   │   ├── ExpenseAmountCard.tsx     # Amount, multi-currency FX & category chip selector
│   │   │   ├── ExpenseMetaFields.tsx     # Expense title, date/time, fixed-cost toggle & payer/stop pickers
│   │   │   ├── ParticipationRibbon.tsx   # Visual member trip-window timeline ribbon
│   │   │   ├── RoundingProofBar.tsx      # Live integer minor-unit rounding proof banner
│   │   │   └── SplitParticipantRow.tsx   # Individual member split row with eligibility badge & override
│   │   ├── group/
│   │   │   ├── ChecklistCard.tsx         # Shared trip packing & task checklist with assignee picker
│   │   │   ├── GroupActivityCard.tsx     # Shareable invite card + live activity audit log
│   │   │   ├── MemberModals.tsx          # Add/join member & edit member profile modals
│   │   │   └── TripSettingsCard.tsx      # Admin trip settings, close/reopen & demo reset card
│   │   ├── landing/
│   │   │   └── FeaturedHeroCard.tsx      # Interactive Rajasthan demo preview card on landing page
│   │   ├── modals/                       # Focused modal dialogs (Create, Invite, UPI QR, Close, Judge Lab)
│   │   ├── route/
│   │   │   ├── LegConnector.tsx          # Interactive leg connector with travel mode menu & mid-route insert
│   │   │   ├── LocalGuideDrawer.tsx      # Curated destination attractions, local food & tips
│   │   │   ├── RouteSidebar.tsx          # Live member balance snapshot & checklist preview sidebar
│   │   │   └── StopEditorDrawer.tsx      # Add / insert / edit stop drawer with geocoding autocomplete
│   │   ├── workspace/
│   │   │   ├── KpiSummaryStrip.tsx       # Semantic KPI metric buttons & accessible budget gauge
│   │   │   └── WorkspaceHeader.tsx       # Sticky top bar, Realtime sync badge, Presence & role switcher
│   │   ├── AnalysisTab.tsx               # End-of-trip charts, reconciliation & export orchestration
│   │   ├── BalancesTab.tsx               # Diverging balances & settlement recording
│   │   ├── ErrorBoundary.tsx             # Accessible top-level crash recovery boundary
│   │   ├── ExpenseDrawer.tsx             # Quick-add/edit drawer wired to pure expenseSplitLogic.ts
│   │   ├── ExpensesTab.tsx               # Deferred-search filter bar & day-grouped expense ledger
│   │   ├── GroupTab.tsx                  # Roster, roles, checklist & admin settings orchestration
│   │   ├── JoinPage.tsx                  # Shareable /join/:code invite onboarding flow
│   │   ├── LandingPage.tsx               # Sunlit editorial landing & live trip directory
│   │   ├── Modals.tsx                    # Barrel re-export for ./modals/*
│   │   ├── RouteMap.tsx                  # DOM-safe Leaflet map + automatic SVG schematic fallback
│   │   ├── RouteTab.tsx                  # Multi-stop timeline, DnD + keyboard reorder
│   │   ├── TripWorkspace.tsx             # Realtime workspace shell & WAI-ARIA tablist
│   │   ├── components.test.tsx           # React SSR & WCAG ARIA component contract tests (9 tests)
│   │   └── ui.tsx                        # Design-system primitives + focus-trapped Modal/Drawer/ConfirmDialog
│   ├── data/
│   │   └── cityCatalog.ts                # 40+ curated offline-first Indian & global destination guides
│   ├── hooks/
│   │   └── useConfirm.ts                 # Promise-based accessible replacement for window.confirm()
│   ├── lib/
│   │   ├── api/                          # Domain-split Supabase modules (trips, members, stops, expenses, activity)
│   │   ├── analytics.ts                  # Trip KPI, category, daily, stop & settlement analytics
│   │   ├── api.ts                        # Barrel re-export for ./api/*, storage, realtime & errors
│   │   ├── apiErrors.ts                  # Typed ConflictError & PostgreSQL error sanitizer
│   │   ├── cities.ts                     # Haversine distance, transit ETA & Nominatim graceful fallback
│   │   ├── constants.ts                  # Currencies, FX defaults, categories & travel modes
│   │   ├── expenseSplitLogic.ts          # Pure FX conversion & 4-mode split draft calculator
│   │   ├── format.ts                     # Typographic currency & date formatting helpers
│   │   ├── math.ts                       # Exact integer splits, eligibility & running balances
│   │   ├── qr.ts                         # UPI deep links, QR data URLs, CSV/JSON/WhatsApp export
│   │   ├── realtime.ts                   # Debounced PostgreSQL CDC + Presence channel subscription
│   │   ├── sanitize.ts                   # XSS escaping, OWASP CWE-1236 CSV neutralization, VPA validator
│   │   ├── settlement.ts                 # Optimal bitmask DP (n<=14) & greedy debt simplification
│   │   ├── storage.ts                    # Private-mode-safe localStorage helpers
│   │   ├── supabase.ts                   # Safe Supabase client initialization
│   │   └── *.test.ts                     # 10 Vitest unit & fuzz test suites (78 lib tests)
│   ├── types/index.ts                    # Strict TypeScript database & domain interfaces
│   ├── App.tsx                           # History API SPA router & lazy code splitting
│   ├── index.css                         # Tailwind layers, .skip-link, :focus-visible & A4 print CSS
│   └── main.tsx                          # React 18 bootstrap wrapped in ErrorBoundary
├── eslint.config.js                      # ESLint 9 flat config (TS + React Hooks + JSX A11y + no-alert)
├── vitest.config.ts                      # Vitest v8 coverage configuration
├── .prettierrc / .editorconfig           # Consistent repository formatting rules
├── Dockerfile / nginx.conf               # Multi-stage Node 20 -> Nginx 1.27 Cloud Run container
├── LICENSE / SECURITY.md / DEMO_SCRIPT.md
├── .env.example                          # Safe environment variable template
└── vercel.json                           # SPA rewrites, immutable asset cache & security headers
```

---

## 9. Security, Efficiency, Accessibility & Testing

Built to pass rigorous automated and manual engineering audits:

- **Security** (see [`SECURITY.md`](SECURITY.md)):
  - **Zero XSS surface:** zero `dangerouslySetInnerHTML`/`innerHTML`; Leaflet route tooltips and stop popups (`src/components/RouteMap.tsx`) build safe DOM nodes via `document.createElement` + `textContent`.
  - **CSV Formula Injection protection (OWASP CWE-1236):** `sanitizeCsvCell` (`src/lib/sanitize.ts`) neutralizes leading `=`, `+`, `-`, `@`, `\t`, `\r` before RFC-4180 quoting.
  - **Strict UPI & input validation:** `buildUpiUri` validates VPA format (`name@bank`), clamps non-negative integer minor units, and strips ASCII control characters cleanly (without unsafe regex literals).
  - **HTTP security headers** (`vercel.json` & `nginx.conf`): strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `HSTS` (`includeSubDomains; preload`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
  - **Database safety:** PostgreSQL `CHECK` constraints, atomic RPC validation (`SUM(share_cents) = amount_cents`), optimistic `version` locking (`SELECT ... FOR UPDATE`), and **7/7** `public` functions pinned with explicit `SET search_path`.
  - **0 production dependency vulnerabilities** (`npm audit --omit=dev`).
- **Efficiency & Performance:**
  - **Route & tab code splitting** (`React.lazy` + `Suspense`): landing page loads only **`44.7 kB` gzipped** (`129.9 kB` raw) initial app JS; `TripWorkspace`, `JoinPage`, `AnalysisTab` (Recharts), `ExpensesTab`, `BalancesTab`, `GroupTab`, and `ExpenseDrawer` load on demand.
  - Immutable `Cache-Control: max-age=31536000` on hashed `/assets/*` bundles.
  - `React.memo` on `DebtFlowGraph`, `useDeferredValue` concurrent search filtering in `ExpensesTab`, O(1) `Map` lookups across renders, debounced Realtime refreshes (180 ms), and explicit timer/listener cleanup.
- **Accessibility (WCAG 2.1 AA — `0` `eslint-plugin-jsx-a11y` errors or warnings):**
  - Skip-to-main-content link (`.skip-link`) targeting `<main id="main-content">`.
  - Accessible `<Modal>`, `<Drawer>`, and `<ConfirmDialog>` (replacing all native `window.confirm()` popups) with `role="dialog"`, `aria-modal="true"`, unique `aria-labelledby`/`aria-describedby`, **Tab focus trap**, `Escape` close, scroll lock, and **focus restoration**.
  - **100% form-label association:** every input/select/textarea pairs with explicit `<label htmlFor>` / `id`, and button groups use `role="group"` + `aria-labelledby`.
  - Zero `autoFocus` traps; keyboard-operable stop cards (`Enter`/`Space`), WAI-ARIA `role="tablist"` / `role="tab"` / `role="tabpanel"` with **`ArrowLeft`/`ArrowRight`/`Home`/`End`** navigation.
  - Semantic `<button>` KPI cards, `role="progressbar"` budget gauge, `aria-live` notification & rounding-proof regions, accessible SVG diagrams (`role="img"` + `<title>`).
  - High-contrast warm neutrals (`stonewarm: #5E5852`, **6.7:1** on alabaster, **7.0:1** on white), global `:focus-visible` indicator, and `@media (prefers-reduced-motion: reduce)`.
- **Code Quality & CI:**
  - **ESLint 9 flat config** (`typescript-eslint` + `eslint-plugin-react-hooks` + `eslint-plugin-jsx-a11y` + `no-alert` + `no-console`): **`0` errors, `0` warnings** (`--max-warnings=0`).
  - Strict TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`, zero `any`, zero `console.log`, zero `eslint-disable`).
  - Modular domain-separated architecture (`src/lib/api/*`, `src/components/modals/*`, `src/data/cityCatalog.ts`, `src/hooks/useConfirm.ts`), Prettier + EditorConfig, MIT `LICENSE`.
  - Top-level React [`ErrorBoundary`](src/components/ErrorBoundary.tsx) with accessible recovery UI.
  - Automated GitHub Actions CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) verifying `lint`, `typecheck`, `test:coverage`, `build`, and `npm audit` on every push and PR.
- **Testing (11 suites · 87 tests passing · `94.2%` overall `src/lib/**` line coverage · `100%` `src/lib/api/` function coverage):**
  - `src/components/components.test.tsx` — React SSR (`renderToStaticMarkup`) & WCAG ARIA contract tests (`role="dialog"`, `aria-modal`, `aria-live`, `role="progressbar"`, `role="img"` + `<title>`) across `RoundingProofBar`, `ConfirmDialog`, `ParticipationRibbon`, `DebtFlowGraph`, `KpiSummaryStrip`, `ErrorBoundary`, `Badge`, and `EmptyState`.
  - `src/lib/math.test.ts` — splits, rounding, eligibility, circular debts, optimal bitmask DP vs. greedy, 150-case random fuzz invariance, Rajasthan scenario.
  - `src/lib/analytics.test.ts` — end-to-end `computeTripAnalytics` (late joiner, early leaver, fixed vs. on-trip, admin override count, stop-wise breakdown, budget %, partial settlements) & `format.ts` helpers.
  - `src/lib/expenseSplitLogic.test.ts` — multi-currency FX conversion (incl. zero-decimal JPY) & all 4 split calculation modes (`equal`, `exact`, `percentage`, `shares`), wired directly into `ExpenseDrawer.tsx`.
  - `src/lib/api.test.ts` — 21 mocked Supabase layer tests covering `listFeaturedTrips`, `loadTripBundle`, `createTrip`, `insertStop` fractional mid-route positioning & leg sync, CRUD/RPC contracts, `ConflictError` version locking, Realtime CDC debouncing, and Presence deduplication.
  - `src/lib/apiErrors.test.ts` — `ConflictError` & PostgreSQL error prefix stripping.
  - `src/lib/storage.test.ts` — `localStorage` identity persistence, recent trips LRU cap, corrupt JSON & private-mode error safety.
  - `src/lib/sanitize.test.ts` — HTML/XSS escaping, CWE-1236 CSV formula neutralization, UPI VPA validation, join codes, malformed URL segment safety.
  - `src/lib/qr.test.ts` — UPI deep links, offline QR PNG generation, RFC-4180 CSV export, WhatsApp summaries.
  - `src/lib/cities.test.ts` — curated city guides, Haversine accuracy, all 7 travel modes, mocked Nominatim offline/HTTP-500 fallback.
  - `src/lib/constants.test.ts` — category/mode/currency integrity, FX rates, non-ambiguous join codes.

### Container / Google Cloud Run Deployment (Optional)
A multi-stage [`Dockerfile`](Dockerfile) + [`nginx.conf`](nginx.conf) (listening on `$PORT`, default `8080`, with SPA rewrites, gzip, healthcheck, and security headers) is included if you prefer deploying on Google Cloud Run alongside Vercel:
```bash
gcloud run deploy tripsplit --source . --region asia-south1 --allow-unauthenticated \
  --set-build-env-vars VITE_SUPABASE_URL=...,VITE_SUPABASE_ANON_KEY=...
```

---

## 10. Deployment Verification

Run strict lint, typecheck, coverage tests, and production build locally anytime:
```bash
npm run lint           # ESLint 9 + TS + React Hooks + JSX A11y (0 errors, 0 warnings)
npm run typecheck      # Strict tsc --noEmit (0 errors)
npm run test:coverage  # 11 suites · 87 tests passed · 94.2% v8 line coverage
npm run build          # Chunked, code-split Vite production bundle (44.7 kB initial gzip)
```

Built with care for **PromptWars x CodersOfIITP (GDG IIT Patna)** — December 2026.
