# Job Tracker Learning Platform

A local-first, monorepo learning project for a FastAPI + PostgreSQL job application
tracker with a small React/TypeScript UI and Kubernetes/GitOps operations.

## What is included

- FastAPI CRUD API for companies, roles, status, dates, links, notes and filtering
- PostgreSQL persistence and Alembic migrations
- React/TypeScript interface for synthetic application data
- Docker and Docker Compose
- Kind cluster manifests and local NodePort access
- Argo CD application manifest
- Argo Rollouts blue-green example and canary example
- HashiCorp Vault dev-mode manifest for learning only
- GitHub Actions CI, image publishing, secret scanning and dependency updates

## Local development

The Docker daemon must be running.

```sh
docker compose up --build
```

Open `http://localhost:8080`. The backend is available at `http://localhost:8000`.
Both services start with local-only demonstration configuration.

For backend tests:

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r backend/requirements-dev.txt
DATABASE_URL=sqlite:// pytest backend/tests
cd frontend && npm ci && npm run build
```

## Kubernetes with kind

Install kind, kubectl and the Argo CD and Argo Rollouts CLIs before running.
Allocate at least 8 GB of memory to Docker.

```sh
chmod +x deploy/scripts/*.sh
deploy/scripts/setup-kind.sh
```

Open `http://localhost:8080`.

Before applying the manifests, replace `OWNER` in image, Argo CD and workflow
references with the GitHub user or organization that owns this repository.

GHCR packages are private by default. For a private learning repository, either
publish the packages as public explicitly or create a Kubernetes pull secret and
add `imagePullSecrets` to the backend and frontend pod specs. Do not commit registry
credentials. The repository cannot perform package visibility or registry-secret
setup without an account and explicit approval.

## GitOps and image updates

GitHub Actions builds immutable image tags containing the commit SHA and publishes
them to GHCR. CI must not hold Kubernetes credentials. A reviewed Git change should
replace the manifest image digest/tag and Argo CD should reconcile that change.

The manifests are intentionally not wired to a real registry account. Publishing
requires GHCR access and repository settings you control. Argo CD installation and
remote cluster registration are explicit setup actions.

## Rollouts

`backend-rollout.yaml` demonstrates an Argo Rollouts blue-green deployment with
automatic promotion disabled. Preview and active services are separate.

```sh
kubectl apply -f deploy/rollouts/backend-services.yaml
kubectl apply -f deploy/rollouts/backend-rollout.yaml
deploy/scripts/promote-rollout.sh
deploy/scripts/rollback-rollout.sh
```

`backend-canary.yaml` demonstrates 10/30/60 percent steps. Real weighted traffic
requires a compatible ingress or service mesh (for example Gateway API or Istio),
because Kubernetes Services are not normally a weighted HTTP router. Meaningful
latency/error metrics plus a monitoring integration are required for automated
analysis and rollback. The included steps do not claim automated rollback.

## Vault

`deploy/vault/dev-vault.yaml` runs Vault in disposable dev mode for learning. It uses
a fixed local root token and is intentionally unsafe for real data. The application
does not yet read Vault because secret injection, identity, rotation and TLS policies
must be designed before that integration is appropriate.

For production, prefer an externally managed secret store or Vault with storage,
TLS, authentication, policy, rotation, audit logs and backups. Azure Key Vault can
be a simpler cloud-managed option on Azure; HashiCorp Vault is more portable and
requires more operational work.

## Security and data boundaries

The local PostgreSQL password and Vault root token are demonstration secrets only.
Do not commit real credentials or personal application data.

This project is not ready for sensitive real information. It has no authentication,
authorization, HTTPS, audit logging suitable for real users, or verified backups.
Before storing real data, add identity and authorization, TLS termination, encrypted
backups and restore tests, retention controls and security review.

Cloud registries and clusters may have cost or usage limits. No cloud account,
paid resource or public exposure is created by these files.