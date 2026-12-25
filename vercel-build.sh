#!/bin/sh
# Dijalankan Vercel saat deploy: menyalin situs ke dist/, memberi versi pada sw.js, dan membuat config.js
# dari Environment Variable RAWG_API_KEY, karena config.js tidak ikut Git.
set -eu

case "${RAWG_API_KEY:-}" in
    '') echo "RAWG_API_KEY belum diisi di Vercel (Settings > Environment Variables)." >&2; exit 1 ;;
    *[!A-Za-z0-9]*) echo "RAWG_API_KEY hanya boleh berisi huruf dan angka, tanpa spasi atau tanda kutip." >&2; exit 1 ;;
esac

# File yang tidak terdaftar di sw.js tidak akan terbuka saat offline
for file in *.html assets/css/*.css assets/js/*.js assets/js/*/*.js; do
    case "$file" in assets/js/config*.js) continue ;; esac
    grep -qF "'$file'" sw.js || { echo "$file belum ada di daftar FILES pada sw.js." >&2; exit 1; }
done

rm -rf dist
mkdir dist
cp -R ./*.html manifest.json assets dist/
sed "s/VERSION = 'dev'/VERSION = '$(date +%s)'/" sw.js > dist/sw.js
printf "export const RAWG_API_KEY = '%s';\n" "$RAWG_API_KEY" > dist/assets/js/config.js
