# Architecture

## Runtime request flow

```mermaid
flowchart LR
    U[Client] --> S[Kubernetes Service]
    S --> P[Ready application Pod]
    P --> A[Express application]
    A --> H["/health"]
    A --> R["/ready"]
    A --> V["/version"]
```

The application listens on TCP port `3000`. The Kubernetes Service exposes the configured service port and forwards traffic to the container port.

## Request observability

Each request receives a server-generated UUID in the `X-Request-ID` response header. On response completion, the application emits a JSON log record containing the request ID, method, URL path, HTTP status code, and elapsed time in milliseconds. Query strings are not logged to avoid accidental disclosure of tokens or other sensitive parameters.

The request ID can be used to correlate a client-reported response with the corresponding application log entry. A production log collector can parse the JSON records without relying on an unstructured message format.

## Build and validation flow

```mermaid
flowchart TD
    C[Push or pull request to main] --> T[Install dependencies and run tests]
    T --> B[Build Docker image with GIT_COMMIT]
    B --> M[Smoke-test health, readiness and version]
    C --> H[Lint and render Helm chart]
```

The CI workflow validates the application and chart independently. The image build embeds the source commit in `GIT_COMMIT`; `GET /version` exposes that revision for deployment traceability.

## Health semantics

| Check | Intended use | Expected behavior |
| --- | --- | --- |
| `/health` | Docker health check and Kubernetes startup/liveness probes | Return success while the process can serve HTTP requests. |
| `/ready` | Kubernetes readiness probe | Return success while the process can receive Service traffic; return `503` after shutdown begins. |
| `/version` | Release and incident diagnosis | Return the package version and build commit. |

When the process receives `SIGTERM` or `SIGINT`, it marks readiness as false before closing the HTTP listener. Kubernetes can then remove the Pod from ready Service endpoints while existing requests complete. The Deployment's termination grace period bounds the drain window.

These endpoints are deliberately lightweight. They do not currently probe external dependencies such as a database or queue.

## Deployment options

The repository provides two deployment representations:

- `k8s/` contains raw Kubernetes manifests.
- `helm/nodejs-app/` contains the Helm chart.

Use one release owner at a time. Do not apply raw manifests and install the Helm chart into the same namespace with the same resource names, because both would attempt to manage the same Kubernetes objects.

## Security boundaries

The image runs as the non-root `node` user. The Kubernetes workload configures a non-root UID, drops Linux capabilities, disables privilege escalation, uses a read-only root filesystem, and applies the RuntimeDefault seccomp profile.

The sample does not contain AWS credentials or kubeconfig material. AWS authentication and cluster access must be configured in the deployment environment, not committed to this repository.
