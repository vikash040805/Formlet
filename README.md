# Formlet

A Typeform-style conversational form builder in Next.js, TypeScript, FastAPI and SQLite. Build a survey, preview it at desktop or phone width, share a published version, then inspect individual submissions and export CSV. Public respondents never need a password.

## Run locally

Use Python 3.12, Node.js 20.20+ or 22, npm and curl. From the project root on macOS or Linux, run the following command.

```bash
./start.sh
```

The launcher creates a Python virtual environment, installs pinned dependencies on first run and starts both services on loopback. Open [Formlet](http://127.0.0.1:3000). Use Ctrl+C to stop. If your Python 3.12 binary is named python3, use `PYTHON_BIN=python3 ./start.sh`.

The first local startup creates **Customer Feedback Survey** (128 submissions), **Employee Satisfaction Survey** (64 submissions) and **Event Registration** (draft). All sample answers are synthetic. To start empty, set `SEED_DATA=false` before first launch with a fresh database. Changing that flag never resets an existing database.

### Manual startup

In terminal one, start FastAPI.

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8037
```

In terminal two, start Next.js.

```bash
cd frontend
npm ci
npm run dev
```

The development command polls for file changes to avoid macOS Watchpack file descriptor limits. For a production build, stop the development server and run `npm run build` followed by `npm start -- --hostname 127.0.0.1`. The frontend uses a same-origin rewrite for /api. Set API_ORIGIN before the build. The default is http://127.0.0.1:8037.

## Try it

1. Open a recent form or click **Create form**. Edit the name in the top bar. Add a question, then type directly in the canvas. Use **Question** for required status, choices and rating scale. You can also edit multiple-choice labels directly on the canvas. Press Enter to insert the next option. Drag a handle or focus it and use Space, arrows, Space.
2. Select the welcome screen or ending in the outline to edit it directly. Use **Design** to configure colors, typography and screen text. Switch between desktop and phone layouts below the canvas. Low contrast primary colors fall back to the foreground color for legibility.
3. **Preview** uses the respondent component and never writes a submission. **Publish** creates the public version. Further edits autosave to a draft. **Publish edits** updates the existing link. The arrow next to Published lets you unpublish it.
4. Open the link in another tab. Enter advances. Left and Right navigate between questions at text boundaries. Up and Down select an option. Choose a letter or click a choice to advance automatically. Rate with number keys (0 means 10). Search a dropdown by typing, then press Enter. The last question always requires explicit submission. In long text, Enter adds a newline and Ctrl or Command + Enter advances. Previous answers stay in memory until the page is closed or reloaded.
5. In **Results**, inspect the summary, open a response or download CSV. Only completed submissions are collected. No tracking records are created for abandoned visits.
6. Use the three-dot menu for renaming, starring, duplication, publishing and deletion. The display name and stars are local to this browser. Settings also links to the design editor for each form.

## Architecture and data

- **frontend/src/app** contains the Next.js App Router routes and Tailwind styles. **components** contains the dashboard, three-panel builder, shared question registry, respondent, results and dialogs. **lib/useDraft.ts** serializes debounced saves, and **lib/api.ts** wraps fetch. DM Sans is bundled locally. The cover illustrations are original SVGs.
- **backend/app** uses FastAPI routers, Pydantic schemas, service functions and SQLAlchemy models. Each question stores its ordered option labels as JSON. The question array order in the API maps to the position column. Configurable limits are enforced in schemas, including 100 questions, 50 options and 2–10 rating stars.
- Startup uses SQLAlchemy metadata.create_all on SQLite. This creates missing tables only. For future schema changes, back up the database, write and test a migration against a copy, then apply it before starting updated code. The default database lives at backend/formlet.db. SQLite uses WAL, foreign keys, indexed lookups and a single writer. Use SQLite's online backup API or the sqlite3 .backup command for a consistent snapshot.
- Form edits require the current revision. Conflicts return HTTP 409. Public reads use a frozen definition. Removing a draft question archives the row so live references remain valid. Every answer stores a definition snapshot and a stable question ID. Summaries and CSV separate changed definitions. Deleting a form permanently cascades to its responses.
- A response is checked against the live revision. Answer types, option membership, rating limits, required fields and email format are validated server-side. One transaction writes the entire response. A client UUID makes retries idempotent. Spreadsheet formula prefixes are escaped on export.

## SQLite schema

| Table | Keys and relationships | Stored data |
| --- | --- | --- |
| forms | UUID primary key, unique public_id | Title, cover, draft revision, timestamps, frozen published JSON |
| form_settings | UUID primary key, unique form_id → forms | Theme, welcome and ending JSON |
| questions | UUID primary key, form_id → forms, indexed by form, archive flag and position | Type, label, help text, required flag, options JSON, scale and order |
| responses | UUID primary key, form_id → forms, unique (form_id, token) | Live revision, submission time and completion flag |
| answers | UUID primary key, response_id → responses, question_id → questions, unique (response_id, question_id) | Definition at submission, position and typed JSON value. A skipped answer has a null value |
| workspaces | SHA-256 digest primary key | Demo workspace creation time |
| form_owners | form_id → forms as primary key, workspace_id → workspaces | Associates demo forms with exactly one browser workspace |

In the default shared workspace, forms have no form_owners row. A demo workspace only sees forms linked to its cookie digest. The creator API checks ownership for individual questions and responses as well as form lists. Public lookups use the random public_id and only return the published snapshot.

## API

See the local [interactive OpenAPI docs](http://127.0.0.1:8037/docs) for request schemas. When ADMIN_PASSWORD is configured, creator requests use an Authorization header with the Bearer scheme. Demo mode uses a browser cookie for creator routes. Public form routes and health checks are always open.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/health | Check API readiness through Next.js |
| GET, POST | /api/forms | List or create |
| GET, PATCH, DELETE | /api/forms/{id} | Read, save draft or delete |
| POST | /api/forms/{id}/duplicate | Copy the draft with new identifiers |
| POST | /api/forms/{id}/publish or /unpublish | Change public availability |
| GET, POST | /api/forms/{id}/questions | Read or append questions |
| PATCH, DELETE | /api/questions/{id} | Update or remove one question |
| PUT | /api/forms/{id}/questions/reorder | Supply every active ID in order |
| GET, PATCH | /api/forms/{id}/settings | Read or replace preferences |
| GET | /api/public/forms/{public_id} | Fetch the published definition |
| POST | /api/public/forms/{public_id}/responses | Submit revision, UUID token and answers keyed by question ID |
| GET | /api/forms/{id}/responses, /analytics, /export | Review submissions, summaries and CSV |
| GET | /api/responses/{id} | Inspect one submission |

Pass revision as a query parameter for DELETE, appending a question and replacing settings. For publish, unpublish, reorder and other PATCH operations include revision in JSON. The editor sends all ordered questions and settings in one PATCH to avoid intermediate states.

## Verification

Run `python -m pytest -q` inside backend with its virtual environment active. Tests create a disposable SQLite database. Run `npm run check && npm run build` inside frontend. For a release smoke test, publish a disposable form, submit it anonymously, verify the CSV, then edit and republish a question and inspect the original submission again.

## Hosted demo and deployment

For a reviewer demo, set `DEMO_MODE=true` and leave `ADMIN_PASSWORD` unset. A browser opening the dashboard receives an HTTP-only cookie lasting 90 days. On first visit, the API creates two published surveys with 12 and 6 synthetic responses, plus a draft. Set `SEED_DATA=false` to disable examples. Published links work in another browser without the cookie.

Demo mode is for synthetic data. Clearing the cookie loses creator access, and there is no account recovery or automatic data pruning. Anyone can create a workspace. Limit requests and storage at the host, especially on the form list and public submission routes. For a single private workspace, turn off demo mode and configure an admin password. Use separate databases for demo and private deployments.

### One container on Railway or another Docker host

The root Dockerfile builds a standalone Next.js server and packages FastAPI in the same container. Only the Next.js port is exposed. The API listens on loopback at port 8037. The entry point runs the services as an unprivileged user and stops both if one exits.

1. Deploy the repository root as one Docker service. The included railway.json sets one replica and checks `/api/health`.
2. Attach a persistent volume at `/data` before opening the app. The default database is `/data/formlet.db`. Keep exactly one replica. Review the host's service and volume costs before provisioning.
3. Set `DEMO_MODE=true` and `SEED_DATA=true` for evaluation. Alternatively, set only `ADMIN_PASSWORD` to a random ASCII secret of at least 16 characters for private use. Production startup requires one of these access modes.
4. Generate an HTTPS domain pointing at the service port. HTTPS is required for the Secure demo cookie. Open the dashboard, publish a form and use its Share link in a separate browser. Restart the service and verify the results are retained.

To run the same image locally with Docker, bind it to loopback. The local override permits the demo cookie over HTTP.

```bash
docker build -t formlet .
docker run --rm -p 127.0.0.1:3000:3000 -v formlet-data:/data \
  -e DEMO_MODE=true -e ENVIRONMENT=development formlet
```

### Separate services on Render and Vercel

The repository includes a [Render Blueprint](https://render.com/docs/blueprint-spec) and frontend/vercel.json. The Blueprint requests a **paid web service and 1 GB persistent disk**. Review the cost before provisioning. SQLite needs [persistent storage](https://render.com/docs/disks) to survive service replacements.

1. Push the contents of this folder, with render.yaml at the repository root, to your own repository. Keep .env files, database files and credentials out of Git.
2. Create the Render Blueprint. Set ADMIN_PASSWORD to a long, random ASCII secret of at least 16 characters. Set FRONTEND_ORIGINS to your exact HTTPS frontend origin, with no trailing slash. You can update it when your Vercel URL is assigned. The production configuration disables sample data, uses one worker and stores SQLite at /var/data/formlet.db. Check /health on the Render URL.
3. Import the repository in [Vercel](https://vercel.com/docs/monorepos) with **frontend** as the root directory. Set API_ORIGIN to the HTTPS Render origin without a trailing slash. Deploy, then confirm the final origin in Render. Rebuild the frontend when API_ORIGIN changes. The browser uses [rewrites](https://vercel.com/docs/rewrites) for /api.
4. Verify an unauthenticated creator request returns 401. Enter the workspace password on the dashboard. Publish a test survey and open its public link in a private browser. Confirm responses survive a backend restart.

### Scope and operations

In shared-workspace mode, one password protects all creator operations when configured. The password is retained for the browser tab in session storage. The local default allows creator access without a password and should stay on loopback. Outside demo mode, production and Render startup refuse a missing or short secret. Use HTTPS, add public submission rate limits at the hosting edge, configure backups and check retention requirements before collecting sensitive data. Analytics and CSV read the full response set for one form into memory. Large deployments should paginate submissions and move aggregation and export to bounded batches.
