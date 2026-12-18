#!/bin/sh
set -eu
cd "$(dirname "$0")"

ranges=$(curl -fsS --retry 3 https://ip-ranges.amazonaws.com/ip-ranges.json | python3 -c '
import json, sys
data = json.load(sys.stdin)
prefixes = [p["ip_prefix"] for p in data["prefixes"] if p["service"] == "CLOUDFRONT_ORIGIN_FACING"]
prefixes += [p["ipv6_prefix"] for p in data["ipv6_prefixes"] if p["service"] == "CLOUDFRONT_ORIGIN_FACING"]
print(" ".join(sorted(prefixes)))
') || ranges=""

if [ -n "$ranges" ]; then
  echo "trusted_proxies static $ranges" > trusted-proxies.caddy
elif [ ! -f trusted-proxies.caddy ]; then
  echo "No se pudieron obtener los rangos de CloudFront" >&2
  exit 1
fi

docker compose up -d --build --remove-orphans
docker compose exec -T proxy caddy reload --config /etc/caddy/Caddyfile
docker image prune -f
