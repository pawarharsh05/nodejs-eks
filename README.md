# Node.js on Amazon EKS

A small Express application packaged with Docker and prepared for deployment to Amazon EKS using Kubernetes manifests and a Helm chart.

## Application

The service listens on port `3000`.

| Endpoint | Purpose |
| --- | --- |
| `/` | Returns a basic application status message. |
| `/health` | Returns a health-check response. |

## Run locally

Requires Node.js 20+ and npm.

```bash
npm ci
npm test
npm start
```

Open [http://localhost:3000/health](http://localhost:3000/health).

The test suite uses Node's built-in test runner and starts the Express app on an ephemeral local port. It does not require an AWS account or Kubernetes cluster.

## Build and run with Docker

```bash
docker build -t nodejs-eks-app .
docker run --rm -p 3000:3000 nodejs-eks-app
```

## Deploy to Kubernetes

The repository contains raw manifests in `k8s/` and a Helm chart in `helm/nodejs-app/`.

Review the image reference, namespace, resource settings, and cluster context before applying. Example:

```bash
kubectl config current-context
kubectl apply -f k8s/
```

To use Helm instead:

```bash
helm upgrade --install nodejs-app ./helm/nodejs-app
```

Use the chart's `values.yaml` to configure the image and deployment settings for the target cluster.

## Repository structure

```text
.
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

Do not commit kubeconfig files, AWS credentials, access keys, or environment secrets. EKS clusters, worker capacity, load balancers, and related AWS resources can incur charges; verify the AWS account and region before deploying and remove resources when finished.
