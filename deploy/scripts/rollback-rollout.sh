#!/usr/bin/env sh
set -eu

kubectl argo rollouts undo backend -n job-tracker
