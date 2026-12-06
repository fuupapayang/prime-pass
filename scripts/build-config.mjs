// 公開用フォルダの config.js / firebase-messaging-sw.js を、デベロッパーごとの値に書き換える。deploy.sh から呼ぶ。
//   node scripts/build-config.mjs <公開用フォルダ> <tenants/<名前>>
// 値は tenant.env（FB_PROJECT・FB_API_KEY・FB_BUCKET・FB_SENDER_ID・FB_APP_ID・FB_AUTH_DOMAIN・APP_NAME・ENV_LABEL）。
// 物件の一覧を変えるときは、tenants/<名前>/properties.json（config.js の PROPERTIES と同じ形）を置く。
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readEnvFile } from './project.mjs';

const [W, T] = process.argv.slice(2);
const env = readEnvFile(join(T, 'tenant.env'));
if (!env.FB_PROJECT) { console.log('tenant.env に FB_PROJECT がないため、config.js は書き換えません'); process.exit(0); }
for (const k of ['FB_API_KEY', 'FB_BUCKET', 'FB_SENDER_ID', 'FB_APP_ID']) if (!env[k]) { console.error(`tenant.env に ${k} がありません`); process.exit(1); }
const fb = {
  apiKey: env.FB_API_KEY,
  authDomain: env.FB_AUTH_DOMAIN || `${env.FB_PROJECT}.firebaseapp.com`,
  projectId: env.FB_PROJECT,
  storageBucket: env.FB_BUCKET,
  messagingSenderId: env.FB_SENDER_ID,
  appId: env.FB_APP_ID,
};
const lit = (o, pad) => Object.entries(o).map(([k, v]) => `${pad}${k}: '${String(v).replace(/'/g, "\\'")}',`).join('\n');
const must = (cond, msg) => { if (!cond) { console.error('書き換えに失敗：' + msg); process.exit(1); } };

// config.js
const cp = join(W, 'js/config.js'); let c = readFileSync(cp, 'utf8');
const re = /export const FIREBASE_CONFIG = \{[\s\S]*?\n\};/;
must(re.test(c), 'FIREBASE_CONFIG'); c = c.replace(re, `export const FIREBASE_CONFIG = {\n${lit(fb, '  ')}\n};`);
if (env.APP_NAME) { const r = /export const APP_NAME = '.*';/; must(r.test(c), 'APP_NAME'); c = c.replace(r, `export const APP_NAME = '${env.APP_NAME}';`); }
if (env.ENV_LABEL !== undefined) { const r = /export const ENV_LABEL = '.*';/; must(r.test(c), 'ENV_LABEL'); c = c.replace(r, `export const ENV_LABEL = '${env.ENV_LABEL}';`); }
const pj = join(T, 'properties.json');
if (existsSync(pj)) {
  const list = JSON.parse(readFileSync(pj, 'utf8'));
  const r = /export const PROPERTIES = \[[\s\S]*?\n\];/; must(r.test(c), 'PROPERTIES');
  c = c.replace(r, `export const PROPERTIES = ${JSON.stringify(list, null, 2)};`);
}
writeFileSync(cp, c);

// firebase-messaging-sw.js
const sp = join(W, 'firebase-messaging-sw.js'); let s = readFileSync(sp, 'utf8');
const rs = /firebase\.initializeApp\(\{[\s\S]*?\}\);/;
must(rs.test(s), 'firebase-messaging-sw.js'); s = s.replace(rs, `firebase.initializeApp({\n${lit(fb, '  ')}\n});`);
writeFileSync(sp, s);
console.log(`接続設定を書き換えました：${fb.projectId}`);

// まねフォーム（escon-form）のタグが送る、受付窓口（intake）のURLも、接続先のプロジェクトに合わせる
import { readdirSync, statSync } from 'node:fs';
const walk = (d) => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : [f]; });
const ef = join(W, 'escon-form');
if (existsSync(ef)) {
  for (const f of walk(ef).filter((x) => /\.(js|html)$/.test(x))) {
    const t = readFileSync(f, 'utf8'); const u = t.replace(/https:\/\/asia-northeast1-[a-z0-9-]+\.cloudfunctions\.net\//g, `https://asia-northeast1-${env.FB_PROJECT}.cloudfunctions.net/`);
    if (u !== t) writeFileSync(f, u);
  }
}
