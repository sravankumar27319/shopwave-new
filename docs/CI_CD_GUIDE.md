# ShopWave GitHub Actions CI/CD Guide

## 1. Architecture Overview

ShopWave separates **Continuous Integration (CI)** from **Continuous Deployment (CD)**:

- `.github/workflows/ci.yml` — Runs on every `push` to `main`/`development` and every `pull_request` targeting `main`.
  - `frontend-ci`: Installs `frontend/` dependencies via `npm ci` (cached), runs optional lint/test scripts, builds the Vite bundle, and audits production dependencies.
  - `backend-ci`: Spins up an isolated `postgres:16-alpine` service container, installs `backend/` dependencies via `npm ci` (cached), generates Prisma Client, compiles TypeScript (`tsc`), runs unit tests (`razorpay-verification.test.ts`), applies Prisma migrations, runs `test:inventory`, and audits production dependencies.
  - `validate-docker-compose`: Waits for `frontend-ci` and `backend-ci` (`needs`), copies `backend/.env.example` to `backend/.env` as placeholders, and validates `docker-compose.yml` with `docker compose config --quiet`.
- `.github/workflows/docker-build.yml` — Builds multi-stage Docker images for `backend` and `frontend` in parallel using a `matrix` strategy, tagging every build with the Git commit SHA (`${{ github.sha }}`), and adding `:latest` only on pushes to `main`.

---

## 2. Trigger Conditions

| Workflow | Triggers |
| :--- | :--- |
| `ci.yml` | `push` → `main`, `development`; `pull_request` → `main` |
| `docker-build.yml` | `push` → `main`, `development`; `pull_request` → `main`; `workflow_dispatch` (manual) |

---

## 3. GitHub Secrets & Repository Configuration

No production secrets are needed for `ci.yml` or `docker-build.yml` (CI uses an ephemeral PostgreSQL service container and dummy test secrets).

When you add a future **CD workflow** (e.g., pushing Docker images to AWS ECR / GHCR or deploying to ECS/EC2/Render), store secrets under **GitHub Repository → Settings → Secrets and variables → Actions**:
- `DATABASE_URL`
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- *(For AWS CD)* `AWS_ROLE_TO_ASSUME` (OIDC) or `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`

### Recommended Branch Protection (`main`)
Under **Settings → Branches → Branch protection rules** for `main`:
1. Enable **Require a pull request before merging**.
2. Enable **Require status checks to pass before merging** and select:
   - `Frontend Lint, Build & Audit`
   - `Backend TypeCheck, Tests, Build & Audit`
   - `Validate Docker Compose Config`
   - `Build backend Docker Image`
   - `Build frontend Docker Image`

---

## 4. Monitoring & Troubleshooting

- **Monitor:** Open the **Actions** tab in GitHub to inspect live logs per job and step.
- **Common Failures:**
  - `npm ci` fails → Ensure `frontend/package-lock.json` and `backend/package-lock.json` are committed and up to date (`npm install`).
  - `prisma migrate deploy` fails → Check `backend/prisma/migrations/` for broken SQL or schema drift.
  - `npm audit` fails → Run `npm audit --omit=dev` locally in `frontend/` or `backend/` and upgrade the vulnerable package.
  - Docker build fails → Test locally with `docker build -t test-backend ./backend` or `docker build -t test-frontend ./frontend`.

---

## 5. Modifying Workflows Safely

- Keep third-party actions pinned to full 40-character commit SHAs (`uses: owner/action@<sha> # vX`).
- Keep `permissions: contents: read` at the workflow root and only grant `packages: write` or `id-token: write` inside a dedicated CD job if needed later.
- Never pass `.env` secrets via Docker `ARG` or `ENV` in Dockerfiles.
