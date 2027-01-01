# Node.js on Amazon EKS

A small Express application packaged with Docker and prepared for deployment to Amazon EKS using Kubernetes manifests and a Helm chart.

## Application

The service listens on port `3000`.

| Endpoint | Purpose |
| --- | --- |
| `/` | Returns a basic application status message. |
| `/health` | Liveness check: confirms the Node.js process can serve HTTP requests. |
| `/ready` | Readiness check: returns `503` while the process is draining during shutdown. |
| `/version` | Returns the package version and immutable Git commit used to build the image. |

Kubernetes uses `/health` for the startup and liveness probes and `/ready` for the readiness probe. The Docker image also uses `/health` for its container health check. Keep these endpoints lightweight and independent of external services unless the deployment explicitly requires dependency-aware health checks.

When the process receives `SIGTERM` or `SIGINT`, it marks itself unready before closing the HTTP listener. This gives Kubernetes a signal to stop routing new Service traffic while existing connections finish within the pod's termination grace period.

Every HTTP response includes a server-generated `X-Request-ID`. The application writes one JSON access-log record per completed request with its method, path, status code, and duration. Query strings are deliberately excluded from logs because they can contain tokens or other sensitive values.

The `/version` endpoint returns `unknown` for the commit when the app is run locally without build metadata. Pass `GIT_COMMIT` as a Docker build argument to embed the source revision in the image.

## Run locally

Requires Node.js 24+ and npm.

```bash
npm ci
npm test
npm start
```

Open [http://localhost:3000/health](http://localhost:3000/health), [http://localhost:3000/ready](http://localhost:3000/ready), or [http://localhost:3000/version](http://localhost:3000/version).

## Build and run with Docker

```bash
docker build --build-arg GIT_COMMIT="$(git rev-parse HEAD)" -t nodejs-eks-app:local .
docker run --rm -p 3000:3000 nodejs-eks-app:local
```

Check the container health status with:

```bash
docker ps
docker inspect --format='{{.State.Health.Status}}' "$(docker ps -q --filter ancestor=nodejs-eks-app:local | head -n 1)"
```

The image runs as a non-root user and exposes a Docker health check against `/health`.

## Deploy to Kubernetes

The repository contains raw manifests in `k8s/` and a Helm chart in `helm/nodejs-app/`.

Review the image reference, namespace, resource settings, and cluster context before applying. Example:

```bash
kubectl config current-context
kubectl apply -f k8s/
kubectl rollout status deployment/nodejs-app
```

To use Helm instead:

```bash
helm upgrade --install nodejs-app ./helm/nodejs-app
```

Use the chart's `values.yaml` to configure the image and deployment settings for the target cluster.

For deeper operational details, see:
- [Architecture](docs/architecture.md)
- [EKS deployment checklist](docs/eks-deployment-checklist.md)
- [Troubleshooting runbook](docs/troubleshooting.md)
- [Contributing guide](CONTRIBUTING.md)

## Repository structure

```text
.
├── .github/
│   ├── dependabot.yml
│   ├── pull_request_template.md
│   └── workflows/ci.yml
├── docs/
│   ├── architecture.md
│   ├── eks-deployment-checklist.md
│   └── troubleshooting.md
├── server.js
├── package.json
├── package-lock.json
├── test/
│   └── server.test.js
├── Dockerfile
├── k8s/
│   ├── deployment.yaml
│   └── service.yaml
└── helm/nodejs-app/
```

## Security and cost notes

The container and Kubernetes deployment use a non-root runtime identity and a restricted security context. Do not commit kubeconfig files, AWS credentials, access keys, or environment secrets. EKS clusters, worker capacity, load balancers, and related AWS resources can incur charges; verify the AWS account and region before deploying and remove resources when finished.
