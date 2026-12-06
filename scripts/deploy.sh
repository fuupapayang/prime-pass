#!/usr/bin/env bash
# デベロッパーごとの公開。  scripts/deploy.sh escon [--dry-run]
#  1) docs/ を作業用フォルダにコピー  2) tenants/<名前>/overlay/ の中身で上書き（設定・ロゴ・文言の差し替え）
#  3) 公開用の .htaccess などを足す  4) Xserver へ rsync（SSH）
set -euo pipefail
cd "$(dirname "$0")/.."
T="${1:-}"; DRY="${2:-}"
[ -n "$T" ] && [ -f "tenants/$T/tenant.env" ] || { echo "使い方: scripts/deploy.sh <escon|freadia|leven|lejade> [--dry-run]"; exit 1; }
source .local/xserver.env
source "tenants/$T/tenant.env"
[ -f "$XSERVER_KEY" ] || { echo "秘密鍵がありません: $XSERVER_KEY"; exit 1; }

W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
cp -R docs/. "$W/"
[ -d "tenants/$T/overlay" ] && cp -R "tenants/$T/overlay/." "$W/"
for x in $EXCLUDE; do rm -rf "$W/$x"; done
# 接続先（Firebase）・アプリ名などを、tenant.env の値に書き換える
node scripts/build-config.mjs "$W" "tenants/$T"
if [ -n "${APP_URL:-}" ] && [ -d "$W/escon-form" ]; then
  find "$W/escon-form" -type f \( -name '*.js' -o -name '*.html' \) -exec sed -i '' "s#https://fuupapayang.github.io/prime-pass/#${APP_URL}#g" {} +
fi

# サーバー側の設定：更新がすぐ反映されるよう、Xserverの静的キャッシュを切り、ブラウザのキャッシュも短くする
cat > "$W/.htaccess" <<'HT'
SetEnvIf Request_URI ".*" Ngx_Cache_NoCacheMode=on
AddType application/manifest+json .webmanifest
<IfModule mod_headers.c>
  <FilesMatch "\.(html|js|webmanifest)$">
    Header set Cache-Control "no-cache, must-revalidate"
  </FilesMatch>
  Header set X-Content-Type-Options "nosniff"
  Header set Referrer-Policy "strict-origin-when-cross-origin"
HT
if [ "${NOINDEX:-1}" = "1" ]; then
  echo '  Header set X-Robots-Tag "noindex, nofollow"' >> "$W/.htaccess"
  printf 'User-agent: *\nDisallow: /\n' > "$W/robots.txt"
fi
echo '</IfModule>' >> "$W/.htaccess"

# 公開用の権限（作業用フォルダは本人のみになっているため、そろえる）
find "$W" -type d -exec chmod 755 {} +; find "$W" -type f -exec chmod 644 {} +
RS=(rsync -az --delete --exclude=.user.ini --itemize-changes -e "ssh -i $XSERVER_KEY -p $XSERVER_PORT -o IdentitiesOnly=yes -o BatchMode=yes")
[ "$DRY" = "--dry-run" ] && RS+=(--dry-run)
"${RS[@]}" "$W/" "$XSERVER_USER@$XSERVER_HOST:$XSERVER_ROOT/$HOST/"
echo "完了: https://$HOST/  ${DRY:+（--dry-run：実際には置いていません）}"
