#!/usr/bin/env python3
"""新しいFirebaseプロジェクトの最初の公開のあとに、1回実行する（何度実行しても、同じ結果）。
  python3 scripts/fix-iam.py <プロジェクトID>
 1) 公開が必要な関数（dispatchScheduled 以外）に、呼び出し許可（allUsers）を付ける … 最初の公開で、一部に付かないことがあった
 2) 関数の実行用アカウントに、自分自身へのトークン署名権限を付ける … これがないと、ログインの鍵（カスタムトークン）が作れない
"""
import json, subprocess, sys, urllib.request, urllib.error
P = sys.argv[1]; L = 'asia-northeast1'
tok = subprocess.run(['gcloud', 'auth', 'print-access-token'], capture_output=True, text=True).stdout.strip()
def call(m, u, b=None):
    r = urllib.request.Request(u, method=m, data=json.dumps(b).encode() if b is not None else None, headers={'Authorization': 'Bearer ' + tok, 'X-Goog-User-Project': P, 'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(r))
num = call('GET', f'https://cloudresourcemanager.googleapis.com/v1/projects/{P}')['projectNumber']
SA = f'{num}-compute@developer.gserviceaccount.com'
base = f'https://iam.googleapis.com/v1/projects/{P}/serviceAccounts/{SA}'
pol = call('POST', base + ':getIamPolicy', {})
if not any(b['role'] == 'roles/iam.serviceAccountTokenCreator' and f'serviceAccount:{SA}' in b['members'] for b in pol.get('bindings', [])):
    pol.setdefault('bindings', []).append({'role': 'roles/iam.serviceAccountTokenCreator', 'members': [f'serviceAccount:{SA}']})
    call('POST', base + ':setIamPolicy', {'policy': pol}); print('署名権限を付与しました')
else: print('署名権限：付与済み')
for s in call('GET', f'https://run.googleapis.com/v2/projects/{P}/locations/{L}/services').get('services', []):
    name = s['name'].split('/')[-1]
    if name == 'dispatchscheduled': continue
    p = call('GET', f"https://run.googleapis.com/v2/{s['name']}:getIamPolicy")
    if any('allUsers' in b.get('members', []) and b['role'] == 'roles/run.invoker' for b in p.get('bindings', [])): continue
    p.setdefault('bindings', []).append({'role': 'roles/run.invoker', 'members': ['allUsers']})
    call('POST', f"https://run.googleapis.com/v2/{s['name']}:setIamPolicy", {'policy': p}); print('公開に設定：', name)
print('完了')
