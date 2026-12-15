set -euo pipefail

case "$1" in
  api) path=/health; attempts=20 ;;
  web) path=/login; attempts=6 ;;
  *) exit 2 ;;
esac

url="${APP_URL:?Missing deployment URL}"
body=$(mktemp)
trap 'rm -f "$body"' EXIT
for ((attempt = 1; attempt <= attempts; attempt++)); do
  if status=$(curl --silent --show-error --max-time 15 --output "$body" --write-out '%{http_code}' "${url%/}$path") && [[ "$status" == 200 ]]; then
    if [[ "$1" == api ]]; then
      if jq -e '.status == "ok" and .service == "briefkasten-api"' "$body" >/dev/null; then
        echo "API /health returned HTTP 200 and the expected service."
        exit 0
      fi
    elif grep -Fq 'Briefkasten' "$body"; then
      echo "Web /login returned HTTP 200 and the Briefkasten login page."
      exit 0
    fi
  fi
  echo "Attempt $attempt/$attempts: $path returned HTTP $status and did not pass verification."
  if ((attempt < attempts)); then sleep 10; fi
done
echo "::error::Production check failed for $path"
exit 1
