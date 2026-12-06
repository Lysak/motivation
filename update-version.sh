#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")"
prefix=$(sed -nE 's/^[[:space:]]*"version": "([0-9]+\.[0-9]+)\.[0-9]+\.[0-9]+",?$/\1/p' manifest.json)
if [ -z "$prefix" ]; then
  echo 'Could not read the current version from manifest.json.' >&2
  exit 1
fi

year=$(date +%Y)
month_day=$(date +%m%d)
version="$prefix.$year.${month_day#0}"
temp=$(mktemp './.manifest.XXXXXX')
trap 'rm -f "$temp"' EXIT
cp -p manifest.json "$temp"
sed -E "s/(\"version\": \"[0-9]+\.[0-9]+\.)[0-9]+\.[0-9]+(\")/\1$year.${month_day#0}\2/" manifest.json > "$temp"
mv "$temp" manifest.json
echo "Version: $version"
