# Security Policy

## Scope

This is an educational Node.js and Amazon EKS deployment project. The repository demonstrates containerization, Kubernetes health checks, and deployment configuration. It is not a production security certification.

## Reporting a vulnerability

Please do not publish credentials, exploit details, or an unpatched vulnerability in a public issue.

If private vulnerability reporting is enabled, use the repository's **Security** tab and the **Report a vulnerability** option. Include the affected file or component, impact, reproduction steps, and a suggested mitigation.

If private reporting is unavailable, open a short issue asking for a private disclosure channel. Do not include sensitive details in that public issue.

## Secrets and infrastructure

- Never commit AWS access keys, session tokens, kubeconfig files, private keys, or production environment files.
- Use IAM roles and short-lived credentials where possible.
- Keep ECR, EKS, and Kubernetes permissions scoped to the minimum actions required.
- Review the active AWS account, region, and Kubernetes context before applying manifests.
- Treat Terraform state, deployment logs, and diagnostic output as potentially sensitive.
- Rotate any credential that may have been exposed; deleting it from the latest commit does not remove it from Git history.

## Supported versions

The default branch is the maintained demonstration version. Please include the commit SHA and relevant workflow run when reporting a CI or deployment issue.
