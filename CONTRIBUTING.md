# Contributing

Thanks for helping improve this Amazon EKS sample application.

## Development prerequisites

- Node.js 24 or later and npm.
- Docker for building and smoke-testing the container.
- Helm 3 for validating the chart.
- AWS CLI and kubectl only when you intend to deploy to an AWS account and EKS cluster.

## Local validation

Run the application tests:

```bash
npm ci
npm test
```

Build the image with a source revision embedded:

```bash
docker build --build-arg GIT_COMMIT="$(git rev-parse HEAD)" -t nodejs-eks-app:local .
docker run --rm -p 3000:3000 nodejs-eks-app:local
```

Check `/health`, `/ready`, and `/version`. Docker reports the health-check state in `docker ps`.

Validate the Helm chart before changing deployment templates:

```bash
helm lint ./helm/nodejs-app
helm template nodejs-app ./helm/nodejs-app
```

## Pull request expectations

- Explain the problem and why the proposed change is appropriate.
- Add or update tests when application behavior changes.
- Update documentation when commands, configuration, or operational behavior changes.
- Do not commit AWS credentials, kubeconfig files, Terraform state, or populated local environment files.
- Do not run Terraform or Kubernetes deployment commands against an account or cluster unless you own that environment and have checked the active identity and context.

Use the pull request template to record validation and deployment impact.
