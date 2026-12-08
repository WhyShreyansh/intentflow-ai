# IntentFlow AI — WebIntentOS

**"Tell us what you want. We'll handle how."**

IntentFlow AI is a full-stack intent-based operational web platform built for the WebIntentOS hackathon problem statement. Instead of manually navigating multiple menus, filters, and export screens, users describe their operational goals in natural language and IntentFlow AI plans, permission-checks, executes, verifies, and audits structured backend workflows against PostgreSQL.

---

## Key Features

- **Intent Command Center**: Natural-language command bar (with optional browser voice input), AI intent explanation, confidence scoring, clarification handling, and interactive **React Flow** workflow graph visualization.
- **Allowlisted Action Execution Engine**: 16 strongly-typed, Zod-validated backend actions (`fetch_sales`, `fetch_failed_payments`, `find_pending_orders`, `calculate_revenue`, `find_inactive_customers`, `generate_report`, `export_csv`, `update_order_status`, etc.). Never executes arbitrary SQL, JS, or shell commands.
- **Backend-Enforced RBAC & Approval Gates**: 4 roles (`Admin`, `Manager`, `Analyst`, `Viewer`) with granular permissions verified on the server. Sensitive/destructive operations pause at an approval gate before mutating state.
- **Real-Time Workflow Execution Monitor**: Live step-by-step logs, Server-Sent Events (SSE) updates, bounded retries for idempotent steps, safe cancellation, and result verification.
- **Verified PDF & CSV Reporting**: Real PDF (`pdfkit`) and CSV files generated strictly from live PostgreSQL query results.
- **Immutable Audit History**: Full record of prompts, interpreted intents, workflow snapshots, permission decisions, and execution outcomes.
- **Self-Contained E-Commerce Dataset**: 112 products across 8 categories, 160 customers, 320 orders, and payment transactions with realistic failure reasons.

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Recharts, React Flow (`@xyflow/react`), Lucide Icons, Axios
- **Backend**: Node.js, Express, TypeScript, Zod, JWT (`jsonwebtoken`), `bcryptjs`, `pdfkit`
- **Database**: PostgreSQL + Prisma ORM
- **Testing**: Vitest + Supertest

---

## Demo Login Credentials

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@intentflow.ai` | `Admin@123` | Full access, user/role management, integrations, all workflows |
| **Manager** | `manager@intentflow.ai` | `Manager@123` | Execute operational workflows, manage orders, generate reports |
| **Analyst** | `analyst@intentflow.ai` | `Analyst@123` | Read analytics, execute read workflows, export PDF/CSV reports |
| **Viewer** | `viewer@intentflow.ai` | `Viewer@123` | Read-only dashboard & analytics (execution blocked by RBAC) |

---

## Local Setup Instructions

1. **Configure Environment**
   ```bash
   cp .env.example .env
   ```
   Update `DATABASE_URL` in `.env` to point to your PostgreSQL instance. (Optional: add `OPENAI_API_KEY` or `GEMINI_API_KEY`; without a key, IntentFlow AI runs in clearly labeled **Demo Mode** using its deterministic structured intent engine.)

2. **Start PostgreSQL** (optional via Docker):
   ```bash
   docker compose up -d
   ```

3. **Install Dependencies & Initialize Database**
   ```bash
   npm install
   npm run db:setup
   ```

4. **Run Development Servers**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5001`

5. **Run Automated Tests**
   ```bash
   npm test
   ```

---

## Production Deployment

1. Build both workspaces:
   ```bash
   npm run build
   ```
2. Set `NODE_ENV=production`, a strong `JWT_SECRET`, and production `DATABASE_URL` & `CORS_ORIGIN`.
3. Run `npx prisma migrate deploy --schema=prisma/schema.prisma` and start the API with `npm --workspace=server run start`. Serve `client/dist` via Nginx, Vercel, or Cloudflare Pages.
