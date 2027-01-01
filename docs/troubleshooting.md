# EKS and Container Troubleshooting

Use the commands below from a terminal configured for the intended cluster. First verify the account and context:

```bash
aws sts get-caller-identity
kubectl config current-context
kubectl get nodes
```

Do not continue if the account or cluster is unfamiliar.

## Pod is stuck in ImagePullBackOff

Inspect the pod events and the configured image:

```bash
kubectl describe pod <pod-name>
kubectl get pod <pod-name> -o jsonpath='{.spec.containers[*].image}'
```

Check that the ECR registry, AWS account ID, region, repository name, and image tag are correct. Confirm that the node identity or configured image-pull mechanism can retrieve the private image. Do not paste registry credentials into manifests or command history.

## Pod is in CrashLoopBackOff

Inspect the current and previous container logs:

```bash
kubectl logs <pod-name> -c nodejs-app
kubectl logs <pod-name> -c nodejs-app --previous
kubectl describe pod <pod-name>
```

Look for application startup errors, invalid environment configuration, permission errors, and container exit codes. The application listens on port `3000` by default; check any custom `PORT` configuration against the Service and probe settings.

## Pod remains Pending

Check scheduling events and resource requests:

```bash
kubectl describe pod <pod-name>
kubectl get nodes
kubectl top nodes
```

Review available CPU and memory, node capacity, taints, tolerations, node selectors, and pending volume claims. A pod can remain Pending when no eligible node has enough allocatable resources.

## Readiness probe fails

A failed readiness probe removes the pod from Service endpoints but does not by itself restart the container.

```bash
kubectl describe pod <pod-name>
kubectl get endpoints nodejs-service
kubectl port-forward pod/<pod-name> 3000:3000
```

Then request `http://127.0.0.1:3000/ready` locally. Check that the container port, probe path, and application listener agree.

## Liveness or startup probe fails

Inspect events and logs before changing thresholds:

```bash
kubectl describe pod <pod-name>
kubectl logs <pod-name> -c nodejs-app --previous
```

The startup probe is intended to allow the application to start before liveness checks become active. Do not use a liveness probe for a dependency that may be temporarily unavailable unless restarting the process is the desired recovery behavior.

## Service has no endpoints

Check the Service selector against the pod labels and confirm that pods are Ready:

```bash
kubectl get service nodejs-service -o yaml
kubectl get pods --show-labels
kubectl get endpoints nodejs-service
```

A selector mismatch or readiness failure can leave the Service without usable endpoints.

## Rollout is not progressing

```bash
kubectl rollout status deployment/nodejs-app --timeout=180s
kubectl rollout history deployment/nodejs-app
kubectl get pods -l app=nodejs-app
kubectl get events --sort-by=.metadata.creationTimestamp
```

For a known bad Deployment revision, review the history and use the rollback procedure in the deployment checklist. For Helm-managed resources, inspect `helm history` and `helm status` before selecting a revision to roll back to.

## Container reports unhealthy in Docker

Inspect the health-check history and application logs:

```bash
docker ps
docker inspect --format='{{json .State.Health}}' <container-id>
docker logs <container-id>
```

The image health check calls `/health` on port `3000`. Confirm that the application is listening and that the container was started with the expected port configuration.
