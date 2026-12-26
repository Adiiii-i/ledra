# Ledra — Production Launch Checklist

This runbook lists what is already configured in the repo and the exact external actions required before public production launch.

## Already Implemented in Repo
- Supabase PostgreSQL + Drizzle ORM schema (15 tables)
- Better Auth (Email/Password + Google OAuth) + Access Code gate
- Rate limiting on `/api/access/verify` (`10` attempts / `15` min per IP)
- Security headers in `src/hooks.server.ts` (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`)
- Deterministic GST/TDS/Form 3CD math, PII masking/unmasking, verified statutory citations
- Mobile-responsive Workspace & Word Editor + `.docx` / Print-PDF / GSTN JSON / TRACES FVU exports
- CA disclaimer footer on every working draft

## Actions Required Before Public Launch (External / Manual)
1. **Rotate Credentials:**
   - Reset your Supabase database password and update `DATABASE_URL`.
   - Regenerate your Google OAuth Client Secret in Google Cloud Console.
   - Generate a fresh `BETTER_AUTH_SECRET` (`openssl rand -base64 32`).
   - Change `LEDRA_ACCESS_CODE` to a strong beta code (or comma-separated codes).
2. **Deploy to Hosting (e.g. Vercel or Railway):**
   - Connect the GitHub repo and install the matching SvelteKit adapter if needed (`@sveltejs/adapter-vercel` or `@sveltejs/adapter-node`).
   - Set every variable from `.env.example` in the host dashboard.
   - Set `ORIGIN` to your live HTTPS domain (no trailing slash).
3. **Update Google OAuth Redirect URI:**
   - In Google Cloud Console → Credentials → OAuth Client, add:
     `https://<your-domain>/api/auth/callback/google`
4. **Top Up OpenRouter Credits & Enable Fallback Models:**
   - Fund OpenRouter so `GPT-4o` / `Claude 3.5` succeed without `402` errors (currently only `GPT-4o Mini` is marked available in the editor).
5. **Real-World Portal & File Verification:**
   - Test exported **GSTN JSON** inside the official GST Offline Tool.
   - Test exported **TRACES FVU `.txt`** inside the official RPU/FVU utility.
   - Run 10+ real client notices, ledgers, and GSTR-2B files with a practicing CA.
6. **Optional Post-Launch Hardening:**
   - Add **Redis/Upstash** backing for `src/lib/server/rateLimit.ts` on multi-instance serverless deployments.
   - Add **OCR** (e.g., Google Vision / Azure Document Intelligence / Tesseract) for scanned mobile notice photos.
   - Connect **Sentry** (or similar) for production error tracking and alerts.
   - Enable automated **Supabase daily backups**.
