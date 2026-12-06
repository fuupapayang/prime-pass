// クライアント確認用：ID・パスワードだけで入れる管理画面アカウントを作る／消す（二段階認証なし）
//   node scripts/client-review.mjs        … 作る（既にあれば、パスワードを作り直す）
//   node scripts/client-review.mjs --remove … 消す（元に戻る）
// パスワードは .local/client-review.txt に書く（Git管理外）。
import { execFileSync } from 'node:child_process';
import { writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { P, LOCAL, SITE_URL } from './project.mjs';
const AUTH = `https://identitytoolkit.googleapis.com/v1/projects/${P}`;
const DOC = `projects/${P}/databases/(default)/documents`;
const tok = execFileSync('gcloud', ['auth', 'print-access-token'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
const H = { Authorization: `Bearer ${tok}`, 'X-Goog-User-Project': P, 'Content-Type': 'application/json' };
const api = async (m, u, b) => { const r = await fetch(u, { method: m, headers: H, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = { raw: t }; } if (!r.ok) { const e = new Error(`${m} ${u} ${r.status} ${t.slice(0, 200)}`); e.body = j; throw e; } return j; };
const ACCOUNTS = [
  { email: 'review-adex@primepass.test', name: '確認用（ADEX）', claims: { role: 'adex', noMfa: true }, props: [] },
  { email: 'review-escon@primepass.test', name: '確認用（ES CON本社）', claims: { role: 'escon', noMfa: true }, props: [] },
  { email: 'review-staff@primepass.test', name: '確認用（物件担当者：葉山）', claims: { role: 'staff', properties: ['hayama24'], noMfa: true }, props: ['hayama24'] },
  { email: 'review-prime@primepass.test', name: '確認用（プライム担当）', claims: { role: 'staff', properties: ['prime'], noMfa: true }, props: ['prime'] },
];
const remove = process.argv.includes('--remove');
const PASSWORD = 'rv-' + randomBytes(9).toString('base64url');
const lines = [];
for (const a of ACCOUNTS) {
  let uid = null;
  try { uid = (await api('POST', `${AUTH}/accounts:lookup`, { email: [a.email] })).users?.[0]?.localId || null; } catch {}
  if (remove) {
    if (uid) { await api('POST', `${AUTH}/accounts:delete`, { localId: uid }); await api('DELETE', `https://firestore.googleapis.com/v1/${DOC}/staff/${uid}`).catch(() => {}); console.log('削除', a.email); }
    continue;
  }
  if (!uid) uid = (await api('POST', `${AUTH}/accounts`, { email: a.email, password: PASSWORD, displayName: a.name, emailVerified: true })).localId;
  await api('POST', `${AUTH}/accounts:update`, { localId: uid, password: PASSWORD, displayName: a.name, customAttributes: JSON.stringify(a.claims), emailVerified: true, disableUser: false });
  await api('PATCH', `https://firestore.googleapis.com/v1/${DOC}/staff/${uid}`, { fields: { email: { stringValue: a.email }, displayName: { stringValue: a.name }, role: { stringValue: a.claims.role }, properties: { arrayValue: { values: a.props.map((x) => ({ stringValue: x })) } }, disabled: { booleanValue: false } } });
  lines.push(`${a.name}　${a.email}`);
  console.log('作成', a.email);
}
if (remove) { if (existsSync(`${LOCAL}/client-review.txt`)) unlinkSync(`${LOCAL}/client-review.txt`); }
else writeFileSync(`${LOCAL}/client-review.txt`, `クライアント確認用（二段階認証なし）\nパスワード: ${PASSWORD}\n${lines.join('\n')}\n管理画面: ${SITE_URL}admin/\n`);
