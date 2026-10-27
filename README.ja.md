<p align="center">
  <img src="public/logo.png" width="110" alt="Kura">
</p>

<h1 align="center">Kura</h1>

<p align="center">
  <a href="README.md">简体中文</a> | <a href="README.en.md">English</a> | 日本語
</p>

<p align="center">
  <a href="assets/preview.jpg"><img src="assets/preview.jpg" width="220"></a>&nbsp;
  <a href="assets/preview-dark.jpg"><img src="assets/preview-dark.jpg" width="220"></a>&nbsp;
  <a href="assets/preview-detail.jpg"><img src="assets/preview-detail.jpg" width="220"></a>&nbsp;
  <a href="assets/preview-wallpaper.jpg"><img src="assets/preview-wallpaper.jpg" width="220"></a>
</p>

<p align="center">
  <strong>ローカルフォルダの画像を 閲覧・プレビュー・一括ダウンロード・メール送信できる Web ギャラリーに変換します</strong>
  <br><br>
  依存関係ゼロ · Node.js 18 以上が必要
</p>

---

## 技術スタック

JavaScript ES Modules

| パート | 実装 |
|---|---|
| バックエンド | `node:http` フレームワークなし |
| フロントエンド | 素の HTML/CSS/JS フレームワークなし ビルド不要 |
| データ | データベースなし ファイルシステムを直接読み取り |
| 依存関係 | なし |

## クイックスタート

```bash
git clone https://github.com/sunhongyu060704-del/kura.git
cd kura
node server.js
```

<http://localhost:7788> を開く

## 機能

**閲覧**

- グリッドレイアウト サムネイルを更新日時またはファイル名でソート
- クリックで拡大表示 FLIP アニメーション付き マウスとタッチ操作に対応
- プレビュー時に画像のパス 形式 サイズ ファイル容量を表示
- `png` `jpg` `jpeg` `gif` `webp` `bmp` `avif` に対応

**整理**

- 1つまたは複数のディレクトリをスキャン サブフォルダも再帰的に走査
- 複数のディレクトリやサブフォルダがある場合 上部にフィルタバーが表示され 階層ごとに絞り込み可能
- 画像がない場合は空の状態を表示 ローカルアクセス時はフォルダパスも表示

**エクスポート**

- 単体ダウンロード 元の形式を維持
- 複数選択して ZIP に一括圧縮 サブフォルダ構造を維持
- メール送信 1〜5 枚は個別添付 6 枚以上は自動で ZIP に圧縮

**外観**

- ライト / ダークテーマ
- アクセントカラーの調整 壁紙からの自動抽出にも対応
- 壁紙は Web URL またはローカル画像に対応 画面全体を壁紙の色に染めるモードもあり
- UI は中国語 English 日本語に対応

**動作環境**

- 依存関係ゼロ `npm install` 不要
- データベースなし ファイルシステムを直接読み取り
- ビルド手順なし 編集してリロードするだけで反映
- 完全オフラインで動作可能

## 設定

`config.yaml` は初回起動時に自動生成されます 変更後は再起動で反映

| フィールド | デフォルト | 説明 |
|---|---|---|
| `dirs` | `[]` | 追加スキャンするディレクトリ `stickers` は常にスキャン |
| `host` | `0.0.0.0` | リッスンアドレス ローカルのみ許可する場合は `127.0.0.1` |
| `port` | `7788` | リッスンポート |
| `title` | `Kura` | ページタイトル |
| `logo` | 空 | カスタムロゴ URL 空欄時は内蔵のロゴを使用 |
| `sort` | `mtime-desc` | `mtime-desc` `mtime-asc` `name-asc` `name-desc` |
| `mediaCacheSeconds` | `3600` | 画像キャッシュ秒数 0 でキャッシュ無効 |
| `maxZipItems` | `100` | 1 回の ZIP 圧縮の上限枚数 |
| `smtpHost` | 空 | SMTP サーバー 空欄時はメール機能を無効化 |
| `smtpPort` | `465` | SMTP ポート |
| `smtpEncryption` | `ssl` | `ssl` `starttls` `none` |
| `smtpUser` | 空 | ログインアカウント |
| `smtpPass` | 空 | アプリパスワード / 認証コード |
| `smtpFrom` | 空 | 送信元アドレス デフォルトは `smtpUser` と同じ |
| `maxEmailMB` | `25` | メール添付サイズ上限 (MB) |
| `password` | 空 | 送信パスワード メール機能有効時は必須 |

優先順位 コマンドライン > 環境変数 > `config.yaml` > デフォルト値

| コマンドライン | 環境変数 |
|---|---|
| `--dir` | `KURA_DIR` |
| `--port` | `KURA_PORT` |
| `--host` | `KURA_HOST` |
| `--title` | `KURA_TITLE` |
| `--logo` | `KURA_LOGO` |
| `--sort` | `KURA_SORT` |
| `--cache` | `KURA_CACHE` |
| `--max-zip` | `KURA_MAX_ZIP` |
| `--max-email` | `KURA_MAX_EMAIL` |
| `--smtp-host` | `KURA_SMTP_HOST` |
| `--smtp-port` | `KURA_SMTP_PORT` |
| `--smtp-encryption` | `KURA_SMTP_ENCRYPTION` |
| `--smtp-user` | `KURA_SMTP_USER` |
| `--smtp-pass` | `KURA_SMTP_PASS` |
| `--smtp-from` | `KURA_SMTP_FROM` |
| `--password` | `KURA_PASSWORD` |

## デプロイ時の注意

- デフォルトの `0.0.0.0` では 同一 LAN 内のすべての端末からアクセス可能
- 閲覧にパスワードはなく リンクを知っている人は誰でも画像の閲覧・ダウンロード・ZIP 圧縮が可能
- メール送信にはパスワードが必要ですが 平文の HTTP で送信されるため インターネット上での直接公開は危険
- 自分の PC でのみ使う場合は `host` を `127.0.0.1` に変更してください
- 外部に公開する場合は 自身でセキュリティ対策を行ってください

## メール送信

設定例

| プロバイダ | host | port | 暗号化 |
|---|---|---|---|
| QQ メール | `smtp.qq.com` | 465 | `ssl` |
| 163 メール | `smtp.163.com` | 465 | `ssl` |
| Gmail | `smtp.gmail.com` | 465 | `ssl` |
| Outlook | `smtp-mail.outlook.com` | 587 | `starttls` |

`smtpHost` `smtpUser` `smtpPass` `password` を設定すると 複数選択バーに「メールで送信」が表示されます

- 1〜5 枚は個別ファイルとして添付 6 枚以上は自動で ZIP に圧縮
- `maxEmailMB` を超える場合はエラーを表示し 送信をブロック

## ディレクトリと URL

各ディレクトリ名が URL のプレフィックスになります

```
/media/stickers/猫.png
/media/stickers/サブフォルダ/猫.png
/media/写真/2026/猫.png
```

異なるディレクトリにある同名ファイルは競合しません ZIP 圧縮時はサブフォルダ構造を維持します

サブフォルダは最大 8 階層までスキャンされ それより深い階層はスキップされます

## API

| メソッド | パス | 説明 |
|---|---|---|
| GET | `/` | ページ本体（サーバー側で画像リストを注入） `/index.html` も同様に応答 |
| GET | `/media/<フォルダ名>/<相対パス>` | 元画像 `Last-Modified` と 304 に対応 |
| GET | `/api/download?id=&filename=` | 単体ダウンロード |
| POST | `/api/zip` | ZIP 圧縮 `{ ids, filename }` |
| POST | `/api/email` | メール送信 `{ ids, to, password }` |
| GET | `/static/*` | フロントエンド静的アセット |

## ディレクトリ構造

```
Kura/
├── server.js              # エントリポイント 引数を解析しサーバーを起動
├── config.example.yaml    # デフォルト設定テンプレート
├── package.json
├── LICENSE                # GPL-3.0
├── src/
│   ├── config.js          # 設定・環境変数・コマンドライン引数の読み取り
│   ├── yaml.js            # 最小限の YAML パーサー
│   ├── library.js         # フォルダ走査・ID生成・パストラバーサル防止
│   ├── routes.js          # ルーティング定義
│   ├── page.js            # ページ描画・画像リストの注入
│   ├── media.js           # 元画像のストリーミング配信
│   ├── download.js        # 単体ダウンロード
│   ├── zip.js             # ZIP パッケージング
│   ├── zipWriter.js       # node:zlib のみを使用した ZIP エンコーダ
│   ├── email.js           # メール組み立て・送信
│   ├── mailer.js          # SMTP クライアント
│   ├── mime.js            # 拡張子から Content-Type への変換
│   └── common.js          # リクエストボディ読み取り・JSON エスケープ
├── public/                # フロントエンド 素の HTML/CSS/JS
│   ├── index.html
│   ├── index.css
│   ├── index.js
│   ├── i18n.js            # UI 多言語対応
│   ├── logo.png           # サイトアイコンと favicon
│   ├── fonts.css          # Inter フォント定義
│   └── fonts/             # Inter フォントファイル
├── assets/                # UI スクリーンショット
└── stickers/              # デフォルト画像フォルダ 初回起動時に自動作成
```

## ライセンス

GPL-3.0 [LICENSE](LICENSE) を参照

フォント Inter は SIL Open Font License 1.1 の下で提供されています [public/fonts/LICENSE.txt](public/fonts/LICENSE.txt) を参照
