#!/bin/bash
set -euo pipefail

cd "$(dirname "$0")"
files=(manifest.json index.html options.html options.js favicon.ico icon-16.png icon-48.png icon-128.png app/app.js app/snow.js css/style.css css/snow.css app/i18n.js _locales/en/messages.json _locales/uk/messages.json)
fonts=()
while IFS= read -r font; do
  fonts+=("$font")
done < <(sed -nE "s#.*url\('\.\./(fonts/ubuntu-v[0-9]+-cyrillic_latin-(300|regular|500|700)\.woff2)'\).*#\1#p" css/style.css)

if [ "${#fonts[@]}" -ne 4 ]; then
  echo 'Expected four Ubuntu fonts in css/style.css.' >&2
  exit 1
fi
files+=("${fonts[@]}")
for file in "${files[@]}"; do
  if [ ! -f "$file" ]; then
    echo "Missing required file: $file" >&2
    exit 1
  fi
done

temp=$(mktemp -d "${TMPDIR:-/tmp}/motivation-build.XXXXXX")
trap 'rm -rf "$temp"' EXIT
zip -q "$temp/extension.zip" "${files[@]}"
mv "$temp/extension.zip" extension.zip
echo 'Built extension.zip'
