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
  <strong>Turn a folder of images on your disk into a browsable gallery you can preview, download and send in bulk</strong>
  <br><br>
  Zero dependencies · Requires Node.js 18 or newer
</p>

---

## Tech stack

JavaScript ES Modules

| Part | Implementation |
|---|---|
| Backend | `node:http` no framework |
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
- The preview shows the image path, format, dimensions, and file size.
- Supports `png` `jpg` `jpeg` `gif` `webp` `bmp` `avif`

**Organize**

- Scans one or more folders including subfolders
- A filter bar appears when there are several folders and drills down level by level
- Shows an empty state when a folder has no images local access also shows the folder path

**Export**

- Single download keeps the original format
- Multi-select packages into a ZIP keeping the subfolder structure
- Send to email: 1–5 images are attached individually, more than 5 are packed

**Look**

- Light and dark themes
- Adjustable accent color or extracted from the wallpaper
- Wallpaper from a URL or a local file with an optional global color tint
- UI in Chinese English and Japanese

**Runtime**

- Zero dependencies no `npm install`
- No database reads the file system directly
- No build step edit and refresh
- Runs fully offline

## Configuration

`config.yaml` is generated on first start. Restart after editing.

| Field | Default | Description |
|---|---|---|
| `dirs` | `[]` | Extra folders `stickers` is always scanned |
| `host` | `0.0.0.0` | Listen address use `127.0.0.1` for local only |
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
| `password` | empty | Send password required when email is enabled |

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

## Deployment notes

- The default `0.0.0.0` lets every device on your LAN open the site
- Browsing has no password; anyone with the link can view, download, and package images.
- Sending needs the password but it travels over plain HTTP which is not safe on the public internet
- For local use only set `host` to `127.0.0.1`
- For internet access harden the deployment yourself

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
│   ├── email.js           # Builds and sends the mail
│   ├── mailer.js          # SMTP client
│   ├── mime.js            # Extension to Content-Type
│   └── common.js          # Request body reading JSON escaping
├── public/                # Front end plain HTML/CSS/JS
│   ├── index.html
│   ├── index.css
│   ├── index.js
│   ├── i18n.js            # UI translations
│   ├── logo.png           # Site icon and favicon
│   ├── fonts.css          # Inter @font-face rules
│   └── fonts/             # Inter font files
├── assets/                # UI screenshots
└── stickers/              # Default image folder created on first start
```

## License

GPL-3.0 see [LICENSE](LICENSE)

The Inter font is under the SIL Open Font License 1.1 see [public/fonts/LICENSE.txt](public/fonts/LICENSE.txt)
