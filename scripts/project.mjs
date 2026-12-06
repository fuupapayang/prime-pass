// scripts/ の接続先を決める。PP_TENANT=<名前> を付けて実行すると、tenants/<名前>/tenant.env の接続先（FB_PROJECT など）を使い、
// 秘密の置き場は .local/<名前>/ になる。付けなければ、テスト環境（smipocket-stg、.local/）。
//   例）PP_TENANT=freadia node scripts/seed.mjs
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TENANT = process.env.PP_TENANT || '';
export const readEnvFile = (file) => Object.fromEntries(readFileSync(file, 'utf8').split('\n').map((l) => l.match(/^([A-Z_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].replace(/^"(.*)"$/, '$1')]));
let env = {};
if (TENANT) {
  const f = join(ROOT, 'tenants', TENANT, 'tenant.env');
  if (!existsSync(f)) throw new Error(`tenants/${TENANT}/tenant.env がありません`);
  env = readEnvFile(f);
  for (const k of ['FB_PROJECT', 'FB_API_KEY', 'FB_BUCKET']) if (!env[k]) throw new Error(`tenants/${TENANT}/tenant.env に ${k} がありません`);
}
export const P = TENANT ? env.FB_PROJECT : 'smipocket-stg';
export const WEBKEY = TENANT ? env.FB_API_KEY : 'AIzaSyC8f-gfj7rVvrkXwErw1bdC5HMixpI9kfA';
export const BUCKET = TENANT ? env.FB_BUCKET : 'smipocket-stg.firebasestorage.app';
export const REGION = 'asia-northeast1';
export const FN = `https://${REGION}-${P}.cloudfunctions.net`;
export const LOCAL = TENANT ? `.local/${TENANT}` : '.local';
export const SITE_URL = TENANT ? (env.APP_URL || '') : 'https://fuupapayang.github.io/prime-pass/';
console.error(`[接続先] ${P}${TENANT ? `（${TENANT}）` : '（テスト環境）'}`);
