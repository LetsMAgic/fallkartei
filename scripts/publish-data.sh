#!/usr/bin/env bash
# Run only in a production GitHub Actions publisher. Every attempt starts
# with the latest main, and validates/recomputes data instead of rebasing
# a stale generated file. Never force-push.
set -euo pipefail
case "${1:-}" in
  release) data=release-catalog.json; generator=(node --experimental-default-type=module scripts/update-release-catalog.mjs); message="Update automatic episode catalog" ;;
  rocky) data=rocky-rankings.json; generator=(node update-rocky-rankings.mjs); message="Update Rocky-Beach rankings" ;;
  *) echo "Unknown publisher" >&2; exit 2 ;;
esac
test "${GITHUB_REF:-}" = refs/heads/main
test -n "${GITHUB_OUTPUT:-}"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
for attempt in 1 2 3; do
  git fetch --no-tags --depth=1 origin main
  git checkout --detach FETCH_HEAD
  "${generator[@]}"
  if git diff --quiet -- "$data"; then
    echo "changed=false" >> "$GITHUB_OUTPUT"
    exit 0
  fi
  git add -- "$data"
  git commit -m "$message"
  if git push origin HEAD:main; then
    echo "changed=true" >> "$GITHUB_OUTPUT"
    exit 0
  fi
  echo "Publication attempt $attempt failed; refresh main and recompute." >&2
  if [ "$attempt" -lt 3 ]; then sleep "$attempt"; fi
done
echo "Unable to publish after three non-forced attempts." >&2
exit 1
