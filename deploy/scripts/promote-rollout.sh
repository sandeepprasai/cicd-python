#!/usr/bin/env sh
set -eu

kubectl argo rollouts promote backend -n job-tracker
