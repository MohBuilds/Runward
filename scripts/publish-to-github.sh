#!/usr/bin/env bash
# Creates a private repo under your personal GitHub account, pushes main,
# and invites a collaborator with write access.
# Usage: COLLABORATOR=<github-username> ./scripts/publish-to-github.sh <repo-name>
set -euo pipefail

REPO="${1:-running-app}"
: "${COLLABORATOR:?Set COLLABORATOR to the GitHub username to invite (double-check the spelling).}"

command -v gh >/dev/null || { echo "Install the GitHub CLI first: https://cli.github.com"; exit 1; }
gh auth status >/dev/null 2>&1 || gh auth login

OWNER="$(gh api user --jq .login)"
echo "Creating private repo $OWNER/$REPO ..."
gh repo create "$REPO" --private --source=. --remote=origin --push

echo "Inviting $COLLABORATOR with write access ..."
gh api -X PUT "repos/$OWNER/$REPO/collaborators/$COLLABORATOR" -f permission=push >/dev/null

git fetch origin main --quiet
echo "Working tree (empty means clean):"; git status --short
echo "Local  main: $(git rev-parse HEAD)"
echo "Remote main: $(git rev-parse origin/main)"
echo "Repo URL:   https://github.com/$OWNER/$REPO"
echo "$COLLABORATOR must accept the invite at https://github.com/$OWNER/$REPO/invitations"
