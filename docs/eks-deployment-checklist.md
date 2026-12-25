# Amazon EKS Deployment Checklist

Use this checklist before publishing the container or applying Kubernetes resources. The example manifests contain placeholder ECR image references; replace them with the image built for your AWS account and region.

## 1. Verify the target environment

Check the AWS identity and region before creating or changing resources:

```bash
aws sts get-caller-identity
aws configure get region
kubectl config current-context
kubectl get nodes
```

Confirm that the AWS account, region, EKS cluster, and Kubernetes context are the intended targets. Do not continue against an unfamiliar context.

## 2. Build and publish the image to ECR

Set the values for your environment. The ECR repository must already exist, and your identity must have permission to push images.

```bash
export AWS_REGION="ap-south-1"
export AWS_ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
export ECR_REPOSITORY="nodejs-eks-app"
export IMAGE_TAG="1.1"

export ECR_REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

aws ecr get-login-password --region "$AWS_REGION" \
  | docker login --username AWS --password-stdin "$ECR_REGISTRY"

docker build -t "${ECR_REPOSITORY}:${IMAGE_TAG}" .
docker tag "${ECR_REPOSITORY}:${IMAGE_TAG}" \
  "${ECR_REGISTRY}/${ECR_REPOSITORY}:${IMAGE_TAG}"
docker push "${ECR_REGISTRY}/${ECR_REPOSITORY}:${IMAGE_TAG}"
```

Update the image reference in `k8s/deployment.yaml` or set `image.repository` and `image.tag` in the Helm values. Prefer an immutable image tag for each release.

## 3. Deploy with Kubernetes manifests

Review the manifest diff before applying it:

```bash
kubectl diff -f k8s/
kubectl apply -f k8s/
kubectl rollout status deployment/nodejs-app --timeout=180s
kubectl get pods -l app=nodejs-app
kubectl get service nodejs-service
```

The readiness probe calls `/ready`; Kubernetes sends Service traffic only to ready pods. The liveness probe calls `/health`; repeated failures cause Kubernetes to restart the container.

## 4. Deploy with Helm instead

Use either the raw manifests or Helm for a given release, not both as competing owners of the same resources.

```bash
helm lint ./helm/nodejs-app
helm template nodejs-app ./helm/nodejs-app
helm upgrade --install nodejs-app ./helm/nodejs-app \
  --set image.repository="$ECR_REGISTRY/$ECR_REPOSITORY" \
  --set image.tag="$IMAGE_TAG"
helm status nodejs-app
```

Review the rendered manifests before installation, particularly the image reference, namespace, resource requests, and security contexts.

## 5. Verify and troubleshoot

```bash
kubectl get deployment nodejs-app
kubectl describe deployment nodejs-app
kubectl get pods -l app=nodejs-app
kubectl logs deployment/nodejs-app
kubectl get events --sort-by=.metadata.creationTimestamp
```

Check that pods become Ready and that the Service receives endpoints. Do not expose application or cluster diagnostic output publicly if it contains internal addresses or sensitive information.

## 6. Roll back and clean up

For a Kubernetes rollout:

```bash
kubectl rollout history deployment/nodejs-app
kubectl rollout undo deployment/nodejs-app
kubectl rollout status deployment/nodejs-app
```

For a Helm release:

```bash
helm history nodejs-app
helm rollback nodejs-app <REVISION>
```

A Service of type `LoadBalancer` can provision billable cloud resources. Review the target environment and any dependent workloads before removing a Service, release, or cluster. Delete only resources that belong to this project and are no longer required.
