// 本番プロジェクトの初期化（データを消さない。何度実行しても、同じ結果）
//   PP_TENANT=escon node scripts/init-tenant.mjs                     … 物件の登録だけ
//   PP_TENANT=escon ADEX_EMAIL=xxx@example.com node scripts/init-tenant.mjs … 最初の管理者（ADEX）も作る
// 管理者の初期パスワードは、.local/<名前>/adex-initial.txt に書く（Git管理外）。初回ログインで、認証アプリ（二段階認証）を設定する。
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { P, TENANT, LOCAL, SITE_URL, readEnvFile } from './project.mjs';

if (!TENANT) { console.error('PP_TENANT=<名前> を付けて実行してください（テスト環境には使いません）'); process.exit(1); }
const env = readEnvFile(`tenants/${TENANT}/tenant.env`);
const DOC = `projects/${P}/databases/(default)/documents`;
const TOKEN = execFileSync('gcloud', ['auth', 'print-access-token'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
const H = { Authorization: `Bearer ${TOKEN}`, 'X-Goog-User-Project': P, 'Content-Type': 'application/json' };
async function api(method, url, body) {
  const r = await fetch(url, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = { raw: t }; }
  if (!r.ok) { const e = new Error(`${method} ${url} -> ${r.status} ${t.slice(0, 300)}`); e.body = j; throw e; }
  return j;
}
const val = (x) => (typeof x === 'boolean' ? { booleanValue: x } : typeof x === 'number' ? { integerValue: String(x) } : Array.isArray(x) ? { arrayValue: { values: x.map(val) } } : { stringValue: String(x) });
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));

/* 1) 物件 */
let list;
if (existsSync(`tenants/${TENANT}/properties.json`)) list = JSON.parse(readFileSync(`tenants/${TENANT}/properties.json`, 'utf8'));
else list = (await import(pathToFileURL(resolve('docs/js/config.js')).href)).PROPERTIES;
const writes = [];
list.forEach((p, i) => writes.push({ update: { name: `${DOC}/properties/${p.id}`, fields: fields({ name: p.name, region: p.region || '', area: p.area || '', kind: p.kind || '新築', status: 'active', order: i + 1, url: '', approvalRequired: false }) } }));
if (env.HAS_PRIME === '1') writes.push({ update: { name: `${DOC}/properties/prime`, fields: fields({ name: env.PRIME_NAME || 'エスコン プライム（会員向けページ）', region: '共通', area: '', kind: 'プライム', status: 'active', order: 0, url: '', approvalRequired: false }) } });
await api('POST', `https://firestore.googleapis.com/v1/${DOC}:commit`, { writes });
console.log(`物件を登録しました：${writes.length}件`);

/* 2) 最初の管理者（ADEX） */
const email = process.env.ADEX_EMAIL;
if (email) {
  const AUTH = `https://identitytoolkit.googleapis.com/v1/projects/${P}`;
  const alpha = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const PASSWORD = Array.from(randomBytes(16), (x) => alpha[x % alpha.length]).join('');
  const name = process.env.ADEX_NAME || 'ADEX 管理者';
  let uid;
  try { uid = (await api('POST', `${AUTH}/accounts`, { email, password: PASSWORD, displayName: name, emailVerified: true })).localId; }
  catch (e) { if (!/EMAIL_EXISTS/.test(JSON.stringify(e.body))) throw e; console.error('このメールアドレスは、すでにあります。パスワードは変えません。'); uid = (await api('POST', `${AUTH}/accounts:lookup`, { email: [email] })).users[0].localId; }
  await api('POST', `${AUTH}/accounts:update`, { localId: uid, customAttributes: JSON.stringify({ role: 'adex' }) });
  await api('PATCH', `https://firestore.googleapis.com/v1/${DOC}/staff/${uid}`, { fields: fields({ email, displayName: name, role: 'adex', properties: [], disabled: false }) });
  mkdirSync(LOCAL, { recursive: true });
  if (!existsSync(`${LOCAL}/adex-initial.txt`) || /作成しました/.test('')) writeFileSync(`${LOCAL}/adex-initial.txt`, `ADEX管理者（初期）\nID: ${email}\n初期パスワード: ${PASSWORD}\n管理画面: ${SITE_URL}admin/\n初回ログインで、認証アプリ（二段階認証）を設定し、パスワードを変更してください。\n`);
  console.log(`管理者（ADEX）を作成しました：${email}（パスワードは ${LOCAL}/adex-initial.txt）`);
}
