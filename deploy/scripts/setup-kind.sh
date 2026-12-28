#!/usr/bin/env sh
set -eu

kind create cluster --name job-tracker --config deploy/kind/kind-config.yaml
kubectl apply -f deploy/kubernetes/namespace.yaml
kubectl apply -f deploy/kubernetes/postgres.yaml
kubectl apply -f deploy/kubernetes/backend.yaml
kubectl apply -f deploy/kubernetes/frontend.yaml
kubectl rollout status statefulset/postgres -n job-tracker --timeout=180s
kubectl rollout status deployment/backend -n job-tracker --timeout=180s
kubectl rollout status deployment/frontend -n job-tracker --timeout=180s
