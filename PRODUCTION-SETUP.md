# Firebase 本番プロジェクトの作り方（デベロッパー1社ぶん）

対象：escon／freadia／leven／lejade など。**デベロッパーごとに、Firebaseプロジェクトを1つ作る**（会員情報を分けるため）。
契約者（請求先）：QLEA。画面は Xserver（`<名前>.passme.jp`）、裏側は、このプロジェクト。

分担：【あなた】＝ブラウザで、ご自身の操作が必要（課金・アカウント）／【Claude】＝こちらで設定・公開

## 0. 決めること（最初に1回）
- プロジェクト名とID：例 `prime-pass-escon`（IDは、あとから変えられない。世界で1つだけの名前）
- リージョン：`asia-northeast1`（東京。テスト環境と同じ）
- Googleアカウント：QLEAの契約者アカウント（プロジェクトのオーナー）。作業用に、Claude側が使う `gcloud` のログインにも、オーナー権限が必要

## 1. プロジェクトを作る【あなた】
1. https://console.firebase.google.com/ で「プロジェクトを追加」→ 名前を入力
2. Googleアナリティクスは、**オフ**でよい（GAは、GTM側で使う）
3. 左下の「アップグレード」→ **Blazeプラン**に変更（請求先：QLEA）。Cloud Functionsに必須
4. Google Cloud コンソール →「お支払い」→「予算とアラート」で、**予算アラート**を作る（テスト環境は、月3,000円）。到達メールの宛先は、QLEA

## 2. 機能をオンにする【あなた】（Firebaseコンソール）
| 場所 | 操作 |
|---|---|
| 構築 → Authentication → 始める | 「ログイン方法」で、**メール／パスワード**を有効にする |
| Authentication → 設定 → ユーザーアカウントのリンク | 変更しない |
| Authentication → ログイン方法 → **多要素認証** | 有効にして、**TOTP（認証アプリ）**をオン。Identity Platformへのアップグレードを求められたら、承認（Blaze内。追加の月額は、ほぼ発生しない規模）|
| 構築 → Firestore Database → 作成 | **本番モード**、ロケーション `asia-northeast1` |
| 構築 → Storage → 始める | **本番モード**、ロケーション `asia-northeast1`。表示された**バケット名**（`<ID>.firebasestorage.app`）を、メモ |
| プロジェクトの設定 → 全般 → マイアプリ → ウェブ（`</>`） | アプリを登録。表示された**設定（apiKey など6項目）**を、メモ（秘密ではない） |
| プロジェクトの設定 → Cloud Messaging | ウェブプッシュ証明書は、自動で使われる（キーの追加は、不要） |

## 3. APIキーの制限【あなた】
Google Cloud コンソール → 「APIとサービス」→「認証情報」→ ブラウザキー：
- アプリケーションの制限：**HTTPリファラー** → `https://<名前>.passme.jp/*`（テスト用の `localhost` は、本番には入れない）
- APIの制限：Identity Toolkit、Token Service、Firebase Installations、Firebase Cloud Messaging Registration、Cloud Firestore、Cloud Storage 周辺のみ

## 4. 私に渡してほしい情報（チャットに貼ってよいもの）
- プロジェクトID／バケット名／ウェブアプリの設定6項目（apiKey、authDomain、projectId、storageBucket、messagingSenderId、appId）
- 公開するURL（例：`https://escon.passme.jp/`）

**渡さないもの**：パスワード、サービスアカウントのJSONキー、認証アプリの設定キー。
私が使うのは、あなたのMacの `gcloud` / `firebase` のログイン（オーナー）です。ログインは、ご自身で。

## 5. 私が行う設定【Claude】
**コードの切り替え対応は、済み**（2026-12-06）。プロジェクトができたら、次の流れで進める。

1. `tenants/<名前>/tenant.env` を作る（雛形：`tenants/TEMPLATE.env`）。コンソールで控えた値（プロジェクトID、APIキー、バケット名、送信者ID、アプリID）、アプリ名、`ENV_LABEL`（本番は空）を入れる。物件の一覧が、ES CONと違う場合は、`tenants/<名前>/properties.json` を置く
2. `functions/.env.<プロジェクトID>` を作る（雛形：`functions/.env.example`）。バケット名、アプリのURL、受付窓口を呼べるURL（本番のURLだけ）
3. `.firebaserc` に、別名を足す（例：`"escon": "prime-pass-escon"`）
4. ルール・関数を公開：`firebase deploy --only firestore:rules,storage,functions --project <ID>`（最初の公開は、途中で一部が失敗することがある。もう一度、実行すれば通る）。**そのあと、必ず `python3 scripts/fix-iam.py <ID>` を1回実行**（関数の公開設定と、ログインの鍵の署名権限。ないと、登録後にログインできない）
   - Cloud Scheduler（予約配信・毎分）と、カスタムトークンの権限は、初回の公開で、自動で作られる。権限のエラーが出たら、その場で対処する
5. 初期データを入れる：物件の一覧、「エスコン プライム」の枠、**初期の管理者（ADEX）アカウント**。パスワードは、作った人だけに渡す。テスト用の共通パスワードは、使わない
   - `PP_TENANT=<名前> node scripts/...` で、接続先と秘密の置き場（`.local/<名前>/`）が、そのプロジェクトに切り替わる
   - **`seed.mjs` は、全データを消して作り直す**ため、`PP_TENANT` を付けると、`PP_ALLOW_SEED=1` がない限り、実行を拒否する（本番での事故防止）
6. ADEX の二段階認証を、初回ログインで設定（認証アプリ）
7. `scripts/deploy.sh <名前>` で、画面を公開。公開時に、`config.js` と `firebase-messaging-sw.js` が、`tenant.env` の値で作り直される。本番では、`NOINDEX=0`、`EXCLUDE="escon-form form"`
8. 動作確認：登録 → 一時番号 → ホーム画面に追加 → 通知（実機）、権限（物件担当者が、他の物件を読めないこと）、`PP_TENANT=<名前> node scripts/verify.mjs`（テスト用アカウントが必要なため、本番ではなく、検証用のプロジェクトで）

**まだ、ES CON向けの内容が残っている箇所**（他のデベロッパーのとき、別途、対応が必要）
- 画面の文言・ロゴ・色・アイコン・`manifest.webmanifest`（「PRIME PASS」の名前）
- `functions/index.js` の、デモ表示用の会員（`demoLogin`：葉山・目黒の物件ID）と、プライム枠（`prime`）
- `scripts/seed.mjs` の、ES CONの物件・アカウント名

## 6. 本番で、テスト環境から変えること（チェックリスト）
- [ ] テスト用の共通パスワード・確認用アカウント（`review-*`）・デモ表示（`?demo=`）を、**本番に持ち込まない**（デモは、クライアント確認用に残すなら、別途判断）
- [ ] 架空データ（`seed.mjs` の登録者）を入れない。`seed.mjs` は、**全データを消して作り直す**ので、本番では、実行しない
- [ ] `ENV_LABEL`（「テスト環境（架空データのみ）」の表示）を、本番の文言に
- [ ] `APP_NAME`・アイコン・色・文言を、デベロッパーごとに差し替え（`overlay/`）
- [ ] ES CONの本物のフォーム（lmp1.net）のGTM（QLEAのコンテナ）：タグ内の `INTAKE`（受付窓口のURL）と `APP`（アプリのURL）を、本番のものに
- [ ] 受付窓口の許可先（CORS）に、本番のURLだけを入れる（テスト用の `github.io` は、外す）
- [ ] 個人情報の取り扱い（プライバシーポリシー・同意文言）の確認は、各デベロッパー／法務の判断

## 7. 費用の目安と運用
- Blaze：無料枠内で収まる小規模なら、ほぼ0円〜数百円/月（通知・登録の件数による）。予算アラートで、気づける
- バックアップ：Firestoreの自動バックアップ（PITR）は、有料の追加設定。必要なら、本番前に判断
- 削除：デベロッパーとの契約が終わったら、プロジェクトごと、削除（会員情報も消える）。エクスポートの要否を、事前に確認

## 8. メール（デベロッパーのアドレスで送る場合）
- そのデベロッパーのドメインのDNSに、SPF・DKIM・DMARCを設定する（送信に使うサービス：Xserverのメール、または、メール配信サービス）
- 設定を行える担当者の確認が、先に必要。送信の実装は、現在、希望の保存だけ（実送信は、未対応）
