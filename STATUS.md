# PRIME PASS（テスト環境）進捗メモ

最終更新：2026-11-21。架空データのみのテスト環境です。本番ではありません。

## 公開先
- お客様のアプリ：https://fuupapayang.github.io/prime-pass/
- 管理画面：https://fuupapayang.github.io/prime-pass/admin/
- プライムサイトのまねフォーム：https://fuupapayang.github.io/prime-pass/escon-form/index.html
  - GTM経由：末尾に `?gtm=GTM-M2DV24C2`（テスト用コンテナ prime-pass-test、バージョン2を公開済み）
  - GTM手順：`.../escon-form/guide.html`、貼り付け用タグ：`docs/escon-form/gtm-paste-confirm.html` / `gtm-paste-thanks.html`
- リポジトリ：fuupapayang/prime-pass（GitHub Pages、/docs）／Firebase：smipocket-stg（Blaze、予算アラート月3,000円）

## できていること（実機・画面で確認済み）
1. 登録フォーム（まね）→ GTMのタグで氏名・電話・メールを読み取り → 受付窓口（intake）へ送信 → 使い捨て番号 → アプリへ移動
2. 「ご関心のあるプロジェクト」を物件に結びつけ、複数物件に登録。プライムサイトからの登録者は「エスコン プライム（prime）」にも必ず登録
3. QR（15分・1回）→ iPhone Safari → ホーム画面に追加 → ホーム画面アプリを開くと、同じWi-Fi・同じ画面サイズの登録者を、1人だけ見つけ、「○○ 様 PRIME PASSへようこそ。」→ ボタン1回でログイン（claimInstall）
4. 通知とメールの選択画面（プッシュ通知の許可、メール希望の保存）
5. プッシュ通知の受信（実機確認済み）
6. ホーム＝登録したサイト（プライム登録者はエスコン プライム、物件登録者はその物件のページ）
7. プライム画面：実サイトと同じトップ動画（YouTube epWL0sYdzBA）、画像の読み込みの再試行
8. 管理画面：6役割（ADEX、QLEA、ES CON本社、物件担当者1〜3）＋プライム担当（staff4＝エスコン プライムのみ）。二段階認証（認証アプリ）必須
9. 承認フロー（目黒は承認必須）、予約配信、物件画像、担当者からのご案内、コンテンツ管理

## デモ表示（登録なしで、お客様の画面を見る。クライアント確認用）
- プライムサイトから登録した場合の画面：https://fuupapayang.github.io/prime-pass/?demo=prime
- 物件の限定ページから登録した場合の画面：https://fuupapayang.github.io/prime-pass/?demo=property
- 共通のデモ会員（架空、「デモ 太郎」）にログイン。問い合わせ・来場予約・通知の登録・設定の保存は、何も保存しない。上部に「デモ表示」バーが出る
- 管理画面の登録者一覧には、「デモ 太郎」が出る（葉山・目黒・エスコン プライム）

## クライアント確認用の管理画面アカウント（二段階認証なし・一時的）
- ID・パスワードだけで入れる確認用アカウント4つ（ADEX／ES CON本社／物件担当者（葉山）／プライム担当）。ID・パスワードは `.local/client-review.txt`（Git管理外）
- 仕組み：確認用アカウントにだけ、権限 noMfa を付けた（既存の担当者の二段階認証は、そのまま）
- 元に戻す：`node scripts/client-review.mjs --remove`（4アカウントを削除）。コードの noMfa 判定は、該当アカウントがなければ働かない

## 本番サーバー（Xserver）への公開（2026-12-06）
- 方針：画面（HTML・JS）は Xserver、ログイン・DB・通知は、デベロッパーごとのFirebaseプロジェクト（契約者はQLEA）。デベロッパーごとにサブドメインを分け、会員情報も共有しない。管理画面も、デベロッパーごと（`<サブドメイン>/admin/`）
- サブドメイン：escon／freadia／leven／lejade（`*.passme.jp`）。XServer Business（サーバーID xb123456、ホスト sv994.xbiz.ne.jp、SSHポート10022）。公開フォルダ：`~/passme.jp/public_html/<サブドメイン>/`
- 接続情報：`.local/xserver.env`、秘密鍵 `.local/xserver.key`（Git管理外）。サーバーパネルのSSH設定に、公開鍵（ラベル prime-pass-deploy）を1つ登録済み
- 公開：`scripts/deploy.sh escon [--dry-run]`（docs/ ＋ `tenants/<名>/overlay/` の上書き → rsync）。設定は `tenants/<名>/tenant.env`（NOINDEX、EXCLUDE、APP_URL）
- 現状：escon.passme.jp は、練習用（テスト用Firebase smipocket-stg につないでいる。検索に載らない設定）。functions の許可先（CORS）に、4つのサブドメインを追加済み
- コードの切り替え対応（済）：`functions/.env.<プロジェクトID>`、`tenants/<名前>/tenant.env`（FB_*）、`PP_TENANT=<名前>` で scripts の接続先を切り替え。手順は `PRODUCTION-SETUP.md`
- 本番Firebase（escon）：プロジェクト `prime-pass-escon`（オーナーは fuu.papayang@gmail.com。QLEAのアカウントをオーナーに追加する予定）。**Blaze有効**（請求先アカウント 017CF9-4DB8AD-E33205。テスト環境の 015452-… とは別のアカウントで、新規に作られた。意図どおりか、要確認）。Auth（メール＋TOTP）・Firestore・Storage（東京）・ルール・Functions（全関数）・物件8件・素材43点・権限修正（scripts/fix-iam.py）まで完了。`PP_TENANT=escon node scripts/handoff-check.mjs` は、本番で全項目OK（テストデータは削除済み）。`tenants/escon/tenant.env` の接続先は本番に切替済みだが、**escon.passme.jp は、2026-12-06 に本番プロジェクトへ切替済み**（NOINDEX=1、escon-form も置いたまま＝練習中）。請求先は、テスト環境と同じ 015452-… に付け替え済み。最初のADEX（google@qlea.co.jp、初期パスワードは .local/escon/adex-initial.txt）作成済み。QLEAのオーナー追加は、Firebaseコンソールから招待（承諾待ち）。**未完了：管理画面の初回ログイン（認証アプリの設定）→ 実機で登録・ホーム画面追加・通知の確認 → 公開時に NOINDEX=0、EXCLUDE設定、GTMのURL差し替え。管理画面にパスワード変更・再設定の機能がない**
- 未対応：デベロッパーごとのFirebase本番プロジェクト作成（escon は上記のとおり途中）（QLEA契約）と設定ファイルの差し替え、freadia・leven・lejade の `tenants/` 作成、メールの迷惑メール対策（SPF・DKIM・DMARC）、GTM（QLEAのコンテナ）のURL差し替え、本番ではescon-form／formを置かない（EXCLUDE）

## テスト用アカウント・秘密情報（Gitには入っていません）
- `.local/test-accounts.txt`（共通パスワード、設定キー）、`.local/mfa-secrets.json`、`.local/mfa-qr.html`（認証アプリ用QR）
- 認証アプリを登録し直す必要がある場合は、`scripts/seed.mjs`（全データを作り直す。登録者のテストデータも消える）か、`scripts/add-staff4.mjs`（staff4のみ）

## 主なスクリプト
- `scripts/verify.mjs`：権限・配信・承認・MFAなどの自動確認（時間がかかる。MFAの回数制限に注意）
- `scripts/handoff-check.mjs`：QR・ホーム画面追加用の番号と、端末の引き継ぎの自動確認
- `scripts/send-test-notice.mjs 物件ID`：ADEXとして、テスト通知を配信
- `scripts/backfill-prime.mjs`：登録済みの人に、エスコン プライムの登録を追加

## 未確認・未対応
- 本物のフォーム（lmp1.net）の確認画面に、入力値が同じ項目名（input_model[…]）で残っているか → ES CON側に確認（`確認依頼文_フォーム連携.md`）。違う場合は、タグ①の読み取り部分だけ修正
- GA4へのイベント送信（個人情報は含めない形）
- メールでの案内の実送信（現在は希望の保存だけ）
- 期限切れ時の再ログイン（メールのリンク等）
- 引き継ぎ（端末の自動検出）の本番運用での安全性：同一回線・同一画面サイズの別人の混同を避けるため、本人確認の1タップを入れている。本番前に再検討
- 配信レポートのグラフ、承認者をADEX以外にする、バックアップコード、ADEX自身の認証リセット
- 本番のURL・コンテナ・Firebaseプロジェクトへの切り替え（タグ内のINTAKE・APPのURLを差し替え）
