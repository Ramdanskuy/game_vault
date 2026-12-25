#!/bin/sh
# Dijalankan Vercel saat deploy: menyalin situs ke dist/ dan membuat config.js
# dari Environment Variable RAWG_API_KEY, karena config.js tidak ikut Git.
set -eu

case "${RAWG_API_KEY:-}" in
    '') echo "RAWG_API_KEY belum diisi di Vercel (Settings > Environment Variables)." >&2; exit 1 ;;
    *[!A-Za-z0-9]*) echo "RAWG_API_KEY hanya boleh berisi huruf dan angka, tanpa spasi atau tanda kutip." >&2; exit 1 ;;
esac

rm -rf dist
mkdir dist
cp -R ./*.html assets dist/
printf "export const RAWG_API_KEY = '%s';\n" "$RAWG_API_KEY" > dist/assets/js/config.js
