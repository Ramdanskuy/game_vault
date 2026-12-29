#!/bin/sh
# Dijalankan Vercel saat deploy: menyalin situs ke dist/, memberi versi pada sw.js, dan membuat config.js
# dari Environment Variable FIREBASE_API_KEY, FIREBASE_PROJECT_ID, dan AI_USER_ID, karena config.js tidak ikut Git.
# RAWG_API_KEY, STEAM_API_KEY, dan GEMINI_API_KEY hanya diperiksa di sini. Ketiganya dibaca folder api/ di server dan tidak boleh masuk ke dist/.
set -eu

case "${RAWG_API_KEY:-}" in
    '') echo "RAWG_API_KEY belum diisi di Vercel (Settings > Environment Variables)." >&2; exit 1 ;;
    *[!A-Za-z0-9]*) echo "RAWG_API_KEY hanya boleh berisi huruf dan angka, tanpa spasi atau tanda kutip." >&2; exit 1 ;;
esac

# Akun online boleh tidak diatur; aplikasi lalu memakai akun lokal
case "${FIREBASE_API_KEY:-}${FIREBASE_PROJECT_ID:-}${AI_USER_ID:-}" in
    *[!A-Za-z0-9_-]*) echo "FIREBASE_API_KEY, FIREBASE_PROJECT_ID, dan AI_USER_ID tidak boleh berisi spasi atau tanda kutip." >&2; exit 1 ;;
esac
if [ "${FIREBASE_API_KEY:+ada}" != "${FIREBASE_PROJECT_ID:+ada}" ]; then
    echo "FIREBASE_API_KEY dan FIREBASE_PROJECT_ID harus diisi keduanya." >&2; exit 1
fi

# File yang tidak terdaftar di sw.js tidak akan terbuka saat offline
for file in *.html assets/css/*.css assets/js/*.js assets/js/*/*.js; do
    case "$file" in assets/js/config*.js) continue ;; esac
    grep -qF "'$file'" sw.js || { echo "$file belum ada di daftar FILES pada sw.js." >&2; exit 1; }
done

rm -rf dist
mkdir dist
cp -R ./*.html manifest.json assets dist/
sed "s/VERSION = 'dev'/VERSION = '$(date +%s)'/" sw.js > dist/sw.js
{
    printf "export const FIREBASE_API_KEY = '%s';\n" "${FIREBASE_API_KEY:-}"
    printf "export const FIREBASE_PROJECT_ID = '%s';\n" "${FIREBASE_PROJECT_ID:-}"
    printf "export const AI_USER_ID = '%s';\n" "${AI_USER_ID:-}"
} > dist/assets/js/config.js

for key in "$RAWG_API_KEY" "${STEAM_API_KEY:-}" "${GEMINI_API_KEY:-}"; do
    if [ -n "$key" ] && grep -rqF "$key" dist; then echo "Kunci RAWG, Steam, atau Gemini ikut tersalin ke dist/." >&2; exit 1; fi
done
