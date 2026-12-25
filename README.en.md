<p align="center">
  <img src="public/logo.png" width="110" alt="Kura">
</p>

<h1 align="center">Kura</h1>

<p align="center">
  <a href="README.md">简体中文</a> | English | <a href="README.ja.md">日本語</a>
</p>

<p align="center">
  <a href="assets/preview.jpg"><img src="assets/preview.jpg" width="220"></a>&nbsp;
  <a href="assets/preview-dark.jpg"><img src="assets/preview-dark.jpg" width="220"></a>&nbsp;
  <a href="assets/preview-detail.jpg"><img src="assets/preview-detail.jpg" width="220"></a>&nbsp;
  <a href="assets/preview-wallpaper.jpg"><img src="assets/preview-wallpaper.jpg" width="220"></a>
</p>

<p align="center">
  <strong>Turn a folder of images on your disk into a browsable gallery you can preview, share via QR, download and push in bulk</strong>
  <br><br>
  Zero backend dependencies · Requires Node.js 18 or newer
</p>

---

## Tech stack

JavaScript ES Modules

| Part | Implementation |
|---|---|
| Backend | `node:http` `node:crypto` `node:zlib` `node:tls` no framework |
| Front end | Plain HTML/CSS/JS no framework no build step |
| Data | No database reads the file system directly |
| Dependencies | None |

## Quick start

```bash
git clone https://github.com/sunhongyu060704-del/kura.git
cd kura
node server.js
```

Open <http://localhost:7788>

## Features

**Browse**

- Grid layout thumbnails sorted by modified time or file name
- Full-size preview with a FLIP transition works with mouse and touch
- The preview shows the image path, format, dimensions, and file size
- Supports `png` `jpg` `jpeg` `gif` `webp` `bmp` `avif`

**Organize**

- Scans one or more folders including subfolders
- A filter bar appears when there are several folders and drills down level by level
- Shows an empty state when a folder has no images only genuine local browser access shows the folder path

**Share, export & push**

- Single download keeps the original format
- Multi-select packages into a ZIP keeping the subfolder structure (with a concurrency cap)
- Temporary QR sharing generates stateless HMAC-SHA256 signed links and SVG QR codes (10 min / 1 hour / 1 day / 7 days)
- Manual push to LINE or generic Webhooks supports direct single image delivery, multi-image Flex cards, and HMAC-signed structured JSON
- Send to email: 1–5 images are attached individually, more than 5 are packed

**Look**

- Light and dark themes
- Adjustable accent color or extracted from the wallpaper
- Wallpaper from a URL or a local file with an optional global color tint
- UI in Chinese English and Japanese

**Runtime**

- Zero backend dependencies no `npm install`
- No database reads the file system directly
- No build step edit and refresh
- Runs fully offline (network is only needed when email or push is enabled)

## Configuration

`config.yaml` is generated on first start. Restart after editing.

| Field | Default | Description |
|---|---|---|
| `dirs` | `[]` | Extra folders `stickers` is always scanned |
| `host` | `0.0.0.0` | Listen address use `127.0.0.1` behind a local reverse proxy/Tunnel |
| `port` | `7788` | Listen port |
| `title` | `Kura` | Page title |
| `logo` | empty | Custom logo URL falls back to the built-in logo |
| `sort` | `mtime-desc` | `mtime-desc` `mtime-asc` `name-asc` `name-desc` |
| `mediaCacheSeconds` | `3600` | Image cache time in seconds 0 disables it |
| `maxZipItems` | `100` | Maximum images per ZIP |
| `smtpHost` | empty | SMTP server leave empty to disable email |
| `smtpPort` | `465` | SMTP port |
| `smtpEncryption` | `ssl` | `ssl` `starttls` `none` |
| `smtpUser` | empty | Login account |
| `smtpPass` | empty | App password |
| `smtpFrom` | empty | Sender address defaults to `smtpUser` |
| `maxEmailMB` | `25` | Attachment size limit in MB |
| `password` | empty | Shared password required for email and manual push |
| `trustProxy` | `false` | Trust `CF-Connecting-IP` / `X-Forwarded-For` from loopback proxies |
| `publicUrl` | empty | External base URL used in QR codes and push card links |
| `shareSecret` | empty | Secret for signing share tokens random per boot if empty |
| `webhookUrl` | empty | Generic JSON Webhook endpoint URL |
| `webhookSecret` | empty | Optional HMAC-SHA256 signing secret for Webhook requests |
| `lineChannelToken` | empty | LINE Messaging API long-lived channel access token |
| `lineTargetId` | empty | Target LINE `userId` or `groupId` |

Precedence command line > environment variables > `config.yaml` > defaults

| Flag | Environment variable |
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
| `--trust-proxy` | `KURA_TRUST_PROXY` |
| `--public-url` | `KURA_PUBLIC_URL` |
| `--share-secret` | `KURA_SHARE_SECRET` |
| `--webhook-url` | `KURA_WEBHOOK_URL` |
| `--webhook-secret` | `KURA_WEBHOOK_SECRET` |
| `--line-token` | `KURA_LINE_TOKEN` |
| `--line-target` | `KURA_LINE_TARGET` |

## Deployment & security notes

- The default `0.0.0.0` lets every device on your LAN open the site
- Browsing has no password; anyone with the link can view, download, and package images
- For public access **Cloudflare Tunnel** (`cloudflared`) is recommended Set `host: 127.0.0.1` `trustProxy: true` and `publicUrl` in `config.yaml`
- With `trustProxy` enabled forwarding headers are only trusted when the direct socket peer is loopback Local disk paths in the empty state are never exposed to proxied public visitors
- Share pages and share media respond with `Cache-Control: private, no-store` so expired links cannot linger in edge caches
- Email and manual push share the same `password` and IP lockout counter to prevent split brute-force attempts
- ZIP endpoints enforce a concurrency cap to prevent memory exhaustion from repeated public requests

## Temporary QR sharing

- Click Share from either the preview dock or multi-select bar (up to 30 images) to create a signed link and a crisp SVG QR code
- Token format is `<base64url(payload)>.<hmac-sha256>` with no database storage Tampered links return `403` and expired links return `410`
- QR codes can be generated completely offline

## Manual push (LINE / generic Webhook)

After configuring `password` and either `webhookUrl` or LINE credentials, a Push button appears in the preview dock and multi-select bar. It is only sent when clicked manually.

- **Generic Webhook**: POSTs structured JSON (`source` `event` `timestamp` `actorIp` `title` `text` `note` `linkUrl` `images[]`) with an `X-Kura-Signature: sha256=...` header when `webhookSecret` is set
- **LINE Messaging API**: Over public HTTPS, a single PNG/JPG without a note sends an Image message directly; multiple images, notes, or other formats send a Flex card with cover thumbnail and button (falls back to text otherwise)

## Send to email

Examples

| Provider | host | port | Encryption |
|---|---|---|---|
| QQ Mail | `smtp.qq.com` | 465 | `ssl` |
| 163 Mail | `smtp.163.com` | 465 | `ssl` |
| Gmail | `smtp.gmail.com` | 465 | `ssl` |
| Outlook | `smtp-mail.outlook.com` | 587 | `starttls` |

After filling in `smtpHost` `smtpUser` `smtpPass` and `password` a send button appears in the multi-select bar

- 1–5 images are attached individually, more than 5 are packed into a ZIP
- Anything above `maxEmailMB` is rejected before sending

## Folders and URLs

Each folder becomes the first segment of the URL

```
/media/stickers/cat.png
/media/stickers/sub/cat.png
/media/pictures/2026/cat.png
```

Two folders can contain files with the same name without conflicts ZIP downloads keep the subfolder structure

Subfolders are scanned up to 8 levels deep anything deeper is skipped

## API

| Method | Path | Description |
|---|---|---|
| GET | `/` | Page with the image list injected by the server also serves `/index.html` |
| GET | `/media/<folder>/<relative path>` | Original image with `Last-Modified` and 304 |
| GET | `/api/download?id=&filename=` | Download a single image |
| POST | `/api/zip` | Package `{ ids, filename }` |
| POST | `/api/email` | Send to email `{ ids, to, password }` |
| POST | `/api/push` | Manual push `{ ids, password, channels, note }` |
| POST | `/api/share` | Create signed share token `{ ids, ttlMinutes }` |
| GET | `/s?t=<token>` | Minimal share viewer page |
| GET | `/api/share/media?t=<token>&i=<index>` | Serve an image inside a valid share (`private, no-store`) |
| GET | `/api/share/zip?t=<token>` | Download all shared images as ZIP |
| GET | `/static/*` | Front-end assets |

## Project layout

```
Kura/
├── server.js              # Entry point starts the HTTP server
├── config.example.yaml    # Default config template
├── package.json
├── LICENSE                # GPL-3.0
├── src/
│   ├── config.js          # Reads config env vars and CLI flags
│   ├── yaml.js            # Minimal YAML parser
│   ├── library.js         # Scans folders builds ids blocks path traversal
│   ├── routes.js          # Route table
│   ├── page.js            # Renders the page and injects the image list
│   ├── media.js           # Streams original images
│   ├── download.js        # Single image download
│   ├── zip.js             # ZIP packaging
│   ├── zipWriter.js       # ZIP encoder using only node:zlib
│   ├── share.js           # Stateless HMAC sharing and share viewer page
│   ├── notify.js          # Manual push for LINE Messaging API and generic Webhook
│   ├── email.js           # Builds and sends the mail
│   ├── mailer.js          # SMTP client
│   ├── mime.js            # Extension to Content-Type
│   └── common.js          # Body reading JSON escaping proxy IP and shared lockout
├── public/                # Front end plain HTML/CSS/JS
│   ├── index.html
│   ├── index.css
│   ├── index.js
│   ├── i18n.js            # UI translations
│   ├── qrcode.js          # Standalone QR code generator
│   ├── qrcode.LICENSE.txt # qrcode-generator license (MIT)
│   ├── logo.png           # Site icon and favicon
│   ├── fonts.css          # Inter @font-face rules
│   └── fonts/             # Inter font files
├── assets/                # UI screenshots
└── stickers/              # Default image folder created on first start
```

## License

GPL-3.0 see [LICENSE](LICENSE)

The Inter font is under the SIL Open Font License 1.1 see [public/fonts/LICENSE.txt](public/fonts/LICENSE.txt)

The QR module `public/qrcode.js` (`qrcode-generator`) is under the MIT License see [public/qrcode.LICENSE.txt](public/qrcode.LICENSE.txt)
