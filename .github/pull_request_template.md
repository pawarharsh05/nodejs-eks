## What changed?

<!-- Describe the change and the problem it solves. -->

## Validation

- [ ] `npm ci` and `npm test` pass.
- [ ] Docker image builds successfully when application or container files change.
- [ ] `helm lint ./helm/nodejs-app` and `helm template nodejs-app ./helm/nodejs-app` pass when chart files change.
- [ ] Documentation is updated where needed.

## Deployment impact

- [ ] No deployment or infrastructure impact.
- [ ] Kubernetes or Helm resources changed (describe below).
- [ ] AWS resources or permissions changed (describe below).

## Security review

- [ ] No credentials, tokens, private keys, or local state files are included.
- [ ] Container and Kubernetes security settings remain intentional.
- [ ] Any new exposed endpoint or permission is documented.

## Additional notes

<!-- Add test output, screenshots, migration notes, or rollout considerations. -->
