#!/bin/bash
# Push to GitHub - Auto-setup script
# Usage: ./push.sh YOUR_USERNAME

if [ -z "$1" ]; then
  echo "Usage: ./push.sh YOUR_GITHUB_USERNAME"
  echo "Example: ./push.sh soumik"
  exit 1
fi

USERNAME=$1
REPO="minors-fintech"
REMOTE_URL="https://github.com/${USERNAME}/${REPO}.git"

echo "Pushing to: $REMOTE_URL"
echo ""

# Add remote
git remote add origin "$REMOTE_URL" 2>/dev/null || git remote set-url origin "$REMOTE_URL"

# Ensure we're on main branch
git branch -M main

# Push all commits
git push -u origin main

echo ""
echo "✓ Successfully pushed to GitHub!"
echo "Repository: https://github.com/${USERNAME}/${REPO}"
