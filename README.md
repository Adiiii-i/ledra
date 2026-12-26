# Ledra

**AI-powered compliance workspace for Indian Chartered Accountants.**

Ledra combines deterministic Indian tax computation, PII-masked AI drafting, verified statutory citations, and a unified MS Word-style editor so CAs can draft GST returns, Form 3CD tax audit reports, ITD/GST notice replies, TDS workings, and client MIS memos in minutes instead of hours.

> **Live Demo:** [ledra-two.vercel.app](https://ledra-two.vercel.app)  
> **Repository:** [github.com/Adiiii-i/ledra](https://github.com/Adiiii-i/ledra)

---

## Key Features

### 5 Compliance AI Workflows
| Workflow | Route | Capabilities |
| :--- | :--- | :--- |
| **GST Returns & 2B Recon** | `/draft-gst` | GSTR-3B / GSTR-1 drafting, 2-file GSTR-2B vs Purchase Register reconciliation, Section 17(5) blocked ITC & RCM flags, GSTN JSON export |
| **Form 3CD Tax Audit** | `/draft-audit` | Multi-part audit report (`PART A`, `PART B`, `PART C`), clause-wise checks (Clauses 16, 20(b), 21(b), 23, 26, 34, 44), Sec 32 / 36(1)(va) / 40(a)(ia) / 43B disallowances |
| **Notice Reply** | `/draft-reply` | Formal replies for ITD Sec 143(1), 148, 139(9), GST ASMT-10, Show-Cause Notices, and ITC reversal demands with verified statutory citations |
| **TDS Returns & Payroll** | `/draft-tds` | Form 24Q / 26Q / 27Q section-wise computation (192, 194C, 194J, 194H, 194I, 194Q), Challan #281 shortfall checks, Sec 206AA & 201(1A) flags, TRACES FVU `.txt` export |
| **Client MIS & Memos** | `/draft-mis` | Executive monthly P&L, gross margin, EBITDA/burn, AR/AP aging, cash runway, and statutory outflow advisory memos |

### Unified MS Word-Style Editor (`LedraWordEditor`)
- Editable rich-text paper canvas with ribbon toolbar (font, size, bold/italic/underline/strike, headings, lists, alignment) and ruler
- **Conductor AI Sidebar** with thought-step transparency, tracked line diffs, accept/revert controls, and model selector
- **Selection-Based AI Rewrite:** highlight any passage to trigger 1-click actions (*Formalize*, *Add Case Law*, *Shorten*, *Client Summary*)
- **Multi-Format Exports:** `.docx` (with Firm Letterhead & CA signature block), Print / Save PDF (`@media print`), GSTN JSON, and TRACES FVU `.txt`
- **Mobile-Responsive UI:** 2-tab switcher (`Document` / `Conductor AI`) on phone viewports with `100dvh` layout and horizontally scrollable formatting toolbar
- **Multi-Format File Upload:** `.pdf` (`pdfjs-dist`), `.xlsx`/`.xls`/`.ods` (`xlsx`), `.csv`/`.tsv`/`.txt`/`.json`/`.xml`

### CA Practice Management & Governance
- **Client Master (`/clients`):** Client profiles with PAN, GSTIN, and TAN format validation plus linked compliance folders
- **Firm Team & RBAC (`/team`):** Shared firm workspace with `partner`, `manager`, and `article` roles, Partner Sign-off enforcement for `filed` status, and Firm Letterhead settings
- **Activity & Audit Logs (`/activity`):** Daily AI quota tracking (`25/day` guest, `100/day` signed-in) and action history
- **Auth & Beta Access Gate:** Better Auth (Email/Password + Google OAuth) and HMAC-signed special access code cookie with guest-to-user workspace migration

### Security & Trust Layer
- **Deterministic CA Engine (`caEngine.ts`):** Pre-computes GST/GSTR-2B/TDS/Form 3CD figures before calling the LLM
- **PII Masking Vault (`piiMask.ts`):** Masks PAN, GSTIN, email, phone, and client identifiers before outbound OpenRouter requests and unmasks responses locally
- **Verified Statutory Knowledge Base (`taxKnowledge.ts`):** Grounds prompts and verifies cited sections against curated Indian tax provisions
- **HTTP Security & Rate Limiting:** `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` in `src/hooks.server.ts`, plus sliding-window IP rate limiting on `/api/access/verify`

---

## Architecture

```mermaid
flowchart TD
    User["CA / Team Member (Desktop & Mobile)"] --> Nav["SvelteKit UI & Unified Word Editor"]
    Nav --> Hooks["hooks.server.ts (Auth, Firm RBAC, Security Headers)"]
    Hooks --> Api["API Routes (/api/draft-*, /api/reconcile-gst, /api/clients, /api/documents)"]

    subgraph Core["Server Compliance Pipeline"]
        Api --> Quota["Quota & Audit Logger (quota.ts)"]
        Api --> Engine["Deterministic CA Engine (caEngine.ts)"]
        Api --> KB["Tax Knowledge Base & Citation Verifier (taxKnowledge.ts)"]
        Api --> PII["PII Mask / Unmask Vault (piiMask.ts)"]
    end

    PII --> LLM["OpenRouter API (GPT-4o Mini / Configured Models)"]
    LLM --> PII
    Api --> DB[("Supabase PostgreSQL via Drizzle ORM (15 Tables)")]
```

---

## Tech Stack

- **Framework:** SvelteKit (Svelte 5 runes), TypeScript, Vite
- **Styling:** Tailwind CSS v4
- **Database & ORM:** Supabase PostgreSQL + Drizzle ORM (`postgres` driver)
- **Authentication:** Better Auth (Email/Password + Google OAuth)
- **AI Layer:** OpenRouter API (`openai/gpt-4o-mini` default)
- **Document & File Tooling:** `docx`, `xlsx`, `pdfjs-dist`, `diff`
- **Testing:** Vitest

---

## Project Structure

```text
ledra/
├── src/
│   ├── hooks.server.ts                 # Session, access cookie, firm RBAC & security headers
│   ├── lib/
│   │   ├── components/
│   │   │   ├── Nav.svelte              # Responsive top & mobile navigation
│   │   │   ├── editor/
│   │   │   │   └── LedraWordEditor.svelte
│   │   │   └── agent/                  # Chat UI & PDF/Excel uploader
│   │   ├── server/
│   │   │   ├── ai.ts                   # OpenRouter client wrapper
│   │   │   ├── auth.ts                 # Better Auth config (Email + Google OAuth)
│   │   │   ├── access.ts               # Special access code cookie & guest migration
│   │   │   ├── caEngine.ts             # Deterministic GST / TDS / Form 3CD math
│   │   │   ├── piiMask.ts              # PII masking & unmasking vault
│   │   │   ├── taxKnowledge.ts         # Verified statutory provisions & citation checks
│   │   │   ├── rateLimit.ts            # Sliding-window IP rate limiter
│   │   │   ├── quota.ts                # Daily AI usage quota enforcement
│   │   │   ├── workspace.ts            # Document versioning & client context helpers
│   │   │   └── db/                     # Drizzle schema (15 tables) & pooler connection
│   │   └── validation/
│   │       └── taxIds.ts               # Indian PAN, GSTIN & TAN validators
│   └── routes/
│       ├── dashboard/                  # CA Workspace & Recent Docs sidebar
│       ├── clients/                    # Client Master & compliance folders
│       ├── team/                       # Firm RBAC & letterhead settings
│       ├── activity/                   # Quota usage & audit logs
│       ├── documents/[id]/             # Saved document editor view
│       ├── draft-gst/                  # GSTR-3B / GSTR-1 / 2B Recon
│       ├── draft-audit/                # Form 3CD Tax Audit
│       ├── draft-reply/                # ITD & GST Notice Reply
│       ├── draft-tds/                  # TDS Returns (24Q / 26Q / 27Q)
│       ├── draft-mis/                  # Client MIS & Advisory Memos
│       └── api/                        # Backend REST endpoints
├── .env.example                        # Required environment variables template
├── DEPLOYMENT.md                       # Production launch checklist
├── drizzle.config.ts                   # Drizzle Kit configuration
└── svelte.config.js                    # SvelteKit config
```

---

## API Routes

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Health check for DB, OpenRouter, and Google OAuth configuration |
| `/api/access/verify` | `POST` | Verifies special beta access code (rate-limited: `10` attempts / `15` min per IP) |
| `/api/draft-gst` | `POST` | Generates GSTR-3B / GSTR-1 / GSTR-2B recon working drafts |
| `/api/reconcile-gst` | `POST` | Invoice-level 2-file GSTR-2B vs Purchase Register reconciliation |
| `/api/draft-audit` | `POST` | Generates multi-part Form 3CD tax audit report |
| `/api/draft-reply` | `POST` | Drafts ITD / GST notice replies with citation verification |
| `/api/draft-reply/correct` | `POST` | Handles iterative corrections on notice reply drafts |
| `/api/draft-tds` | `POST` | Computes TDS deductions, challan shortfalls, and FVU `.txt` output |
| `/api/draft-mis` | `POST` | Generates client MIS & advisory memos |
| `/api/clients` & `/api/clients/[id]` | `GET` `POST` `PATCH` `DELETE` | Client Master CRUD |
| `/api/documents` & `/api/documents/[id]` | `GET` `POST` `PATCH` `DELETE` | Document & version CRUD |
| `/api/documents/[id]/refine` | `POST` | Iterative AI refinement inside the Word editor |
| `/api/waitlist` | `POST` | Public waitlist signup |

---

## Local Setup

### Prerequisites
- Node.js 22+ (recommended)
- A PostgreSQL database (e.g., Supabase Session Pooler URL)
- OpenRouter API key
- Optional: Google Cloud OAuth 2.0 credentials for Google Sign-In

### 1. Clone & Install
```bash
git clone git@github.com:Adiiii-i/ledra.git
cd ledra
npm install --engine-strict=false
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

| Variable | Purpose |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string (Supabase Session Pooler recommended) |
| `ORIGIN` | Public app URL with no trailing slash (e.g., `http://localhost:5173`) |
| `BETTER_AUTH_SECRET` | Random 32-byte secret (`openssl rand -base64 32`) |
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID (optional for local email/guest testing) |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Client Secret |
| `OPENROUTER_API_KEY` | OpenRouter API key for AI drafting |
| `LEDRA_ACCESS_CODE` | Beta access code (comma-separated for multiple codes) |

### 3. Push Database Schema
```bash
npx drizzle-kit push --force
```

### 4. Start Development Server
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Verification & Scripts

```bash
npm run check   # SvelteKit sync + svelte-check type checking
npm test        # Run Vitest unit tests (caEngine, taxIds, rateLimit)
npm run build   # Build production bundle
npm run preview # Preview production build locally
```

---

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the full production launch checklist (credential rotation, Vercel/Railway env setup, Google OAuth redirect URI configuration, OpenRouter credits, and official GSTN/TRACES portal validation).

---

## Disclaimer

Ledra produces **AI-assisted working drafts**. All tax computations, statutory citations, GSTN JSON files, and TRACES FVU exports must be reviewed and verified by a practicing Chartered Accountant before filing with any tax authority.
