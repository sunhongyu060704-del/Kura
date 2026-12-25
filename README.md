<p align="center">
  <img src="public/logo.png" width="110" alt="Kura">
</p>

<h1 align="center">Kura</h1>

<p align="center">
  简体中文 | <a href="README.en.md">English</a> | <a href="README.ja.md">日本語</a>
</p>

<p align="center">
  <a href="assets/preview.jpg"><img src="assets/preview.jpg" width="220"></a>&nbsp;
  <a href="assets/preview-dark.jpg"><img src="assets/preview-dark.jpg" width="220"></a>&nbsp;
  <a href="assets/preview-detail.jpg"><img src="assets/preview-detail.jpg" width="220"></a>&nbsp;
  <a href="assets/preview-wallpaper.jpg"><img src="assets/preview-wallpaper.jpg" width="220"></a>
</p>

<p align="center">
  <strong>把本地文件夹里的图片变成一个可以浏览 预览 扫码分享 批量下载和推送的网站</strong>
  <br><br>
  后端零依赖 · 需要 Node.js 18 以上
</p>

---

## 技术栈

JavaScript ES Modules

| 部分 | 实现 |
|---|---|
| 后端 | `node:http` `node:crypto` `node:zlib` `node:tls` 没有框架 |
| 前端 | 原生 HTML/CSS/JS 没有框架和构建步骤 |
| 数据 | 无数据库 直接读文件系统 |
| 依赖 | 无 |

## 快速开始

```bash
git clone https://github.com/sunhongyu060704-del/kura.git
cd kura
node server.js
```

打开 <http://localhost:7788>

## 功能

**浏览**

- 网格布局 缩略图按修改时间或文件名排序
- 点开大图 带 FLIP 过渡动画 鼠标和触屏都能用
- 预览时显示图片路径 格式 尺寸 文件大小
- 支持 `png` `jpg` `jpeg` `gif` `webp` `bmp` `avif`

**组织**

- 扫描一个或多个目录 子文件夹递归
- 有多个目录或子目录时 顶部出现筛选栏 可以逐级下钻
- 目录里没有图片时显示空状态 仅真正的本机浏览器访问会显示目录路径

**分享 导出与推送**

- 单张下载 保持原格式
- 多选打包成 ZIP 保留子目录结构（带并发上限保护）
- 扫码限时分享 基于 HMAC-SHA256 无状态签名生成临时链接与 SVG 二维码 支持 10 分钟 / 1 小时 / 1 天 / 7 天
- 主动推送到 LINE 或通用 Webhook 支持单图直发 多图 Flex 卡片与带 HMAC 签名的结构化 JSON
- 发送到邮箱 1 到 5 张逐张附上 超过 5 张自动打包

**外观**

- 亮色/暗色主题
- 主色可调 也能从壁纸自动提取
- 壁纸支持网络图片或本地图片 可开启全局色彩沉浸
- 界面支持中文 English 日本語

**运行**

- 后端零依赖 不需要 `npm install`
- 无数据库 直接读文件系统
- 无构建步骤 改完刷新即可
- 可完全离线运行（启用邮件或推送功能时需联网）

## 配置

`config.yaml` 首次启动自动生成 改完重启生效

| 字段 | 默认 | 说明 |
|---|---|---|
| `dirs` | `[]` | 额外扫描的目录 `stickers` 始终扫描 |
| `host` | `0.0.0.0` | 监听地址 挂本机反代/Tunnel 时建议改成 `127.0.0.1` |
| `port` | `7788` | 监听端口 |
| `title` | `Kura` | 页面标题 |
| `logo` | 空 | 自定义 logo 地址 留空用内置 logo |
| `sort` | `mtime-desc` | `mtime-desc` `mtime-asc` `name-asc` `name-desc` |
| `mediaCacheSeconds` | `3600` | 图片缓存秒数 0 表示不缓存 |
| `maxZipItems` | `100` | 单次打包上限 |
| `smtpHost` | 空 | SMTP 服务器 留空则关闭邮箱功能 |
| `smtpPort` | `465` | SMTP 端口 |
| `smtpEncryption` | `ssl` | `ssl` `starttls` `none` |
| `smtpUser` | 空 | 登录账号 |
| `smtpPass` | 空 | 授权码 |
| `smtpFrom` | 空 | 发件地址 默认同 `smtpUser` |
| `maxEmailMB` | `25` | 邮件附件上限 单位 MB |
| `password` | 空 | 操作密码 启用邮箱或主动推送时必填 |
| `trustProxy` | `false` | 是否信任本机反代转发的 `CF-Connecting-IP` / `X-Forwarded-For` |
| `publicUrl` | 空 | 外部访问基地址 用于生成二维码和推送卡片链接 |
| `shareSecret` | 空 | 分享链接签名密钥 留空则每次启动随机生成（重启后旧链接失效） |
| `webhookUrl` | 空 | 通用 Webhook 接收地址（JSON POST） |
| `webhookSecret` | 空 | 可选 填写后请求附带 `X-Kura-Signature` 签名头 |
| `lineChannelToken` | 空 | LINE Messaging API 的 Channel access token |
| `lineTargetId` | 空 | 接收推送的 LINE `userId` 或 `groupId` |

优先级 命令行 > 环境变量 > `config.yaml` > 默认值

| 命令行 | 环境变量 |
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

## 部署与安全注意

- 默认监听 `0.0.0.0` 同一局域网内的设备都能打开
- 浏览没有密码 拿到链接的人可以看图 下载 打包
- 如需公网访问 推荐使用 **Cloudflare Tunnel**（`cloudflared`）并把 `config.yaml` 里的 `host` 改为 `127.0.0.1` 开启 `trustProxy: true` 并填写 `publicUrl`
- 开启 `trustProxy` 后仅当直连来源为本机回环地址时才信任 `CF-Connecting-IP` / `X-Forwarded-For` 空状态绝对路径不会泄露给经反代进入的公网访客
- 分享接口返回的图片与页面均带 `Cache-Control: private, no-store` 避免过期后仍被边缘缓存命中
- 邮箱发送与主动推送共用 `password` 和同一份 IP 错误锁定计数 防止公网分开暴力尝试
- 打包接口带并发上限 防止公网高频连点耗尽内存

## 扫码限时分享

- 单张预览或勾选多张图片（最多 30 张）后点击「分享」即可生成限时链接与矢量 SVG 二维码
- 令牌格式为 `<base64url(payload)>.<hmac-sha256>` 无数据库存储 篡改任意字符均返回 `403` 过期返回 `410`
- 可完全离线生成二维码

## 主动推送（LINE / 通用 Webhook）

配置好 `password` 以及 `webhookUrl` 或 LINE 凭据后 预览栏和多选操作栏会出现「推送」按钮 仅在手动点击后发送

- **通用 Webhook**：POST 结构化 JSON（含 `source` `event` `timestamp` `actorIp` `title` `text` `note` `linkUrl` `images[]`） 填写 `webhookSecret` 后附带 `X-Kura-Signature: sha256=...` 签名头
- **LINE Messaging API**：公网 HTTPS 下单张 PNG/JPG 且无备注时直接发送图片消息 多张/带备注/其他格式自动发送带封面和按钮的 Flex 卡片（否则降级为纯文本）

## 发送到邮箱

示例

| 服务商 | host | port | 加密 |
|---|---|---|---|
| QQ 邮箱 | `smtp.qq.com` | 465 | `ssl` |
| 163 邮箱 | `smtp.163.com` | 465 | `ssl` |
| Gmail | `smtp.gmail.com` | 465 | `ssl` |
| Outlook | `smtp-mail.outlook.com` | 587 | `starttls` |

填好 `smtpHost` `smtpUser` `smtpPass` 和 `password` 后 多选操作栏会出现「发送到邮箱」

- 1 到 5 张作为独立附件发送 超过 5 张自动打包成 ZIP
- 超过 `maxEmailMB` 会直接提示 不会发出

## 目录与 URL

每个目录用文件夹名作为 URL 前缀

```
/media/stickers/猫.png
/media/stickers/子目录/猫.png
/media/图片/2026/猫.png
```

两个目录里的同名文件不会冲突 打包时保留子目录结构

子文件夹最多递归 8 层 更深的目录不会被扫描

## 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/` | 页面 图片清单由服务端注入 也响应 `/index.html` |
| GET | `/media/<目录名>/<相对路径>` | 原图 支持 `Last-Modified` 和 304 |
| GET | `/api/download?id=&filename=` | 下载单张 |
| POST | `/api/zip` | 打包 `{ ids, filename }` |
| POST | `/api/email` | 发送到邮箱 `{ ids, to, password }` |
| POST | `/api/push` | 主动推送 `{ ids, password, channels, note }` |
| POST | `/api/share` | 生成限时分享令牌 `{ ids, ttlMinutes }` |
| GET | `/s?t=<token>` | 限时分享查看页 |
| GET | `/api/share/media?t=<token>&i=<index>` | 获取分享内的单张图片（`private, no-store`） |
| GET | `/api/share/zip?t=<token>` | 打包下载分享内的全部图片 |
| GET | `/static/*` | 前端静态资源 |

## 目录结构

```
Kura/
├── server.js              # 入口 解析参数并启动服务
├── config.example.yaml    # 默认配置模板
├── package.json
├── LICENSE                # GPL-3.0
├── src/
│   ├── config.js          # 读取配置 环境变量 命令行
│   ├── yaml.js            # 极简 YAML 解析
│   ├── library.js         # 扫描目录 生成 id 拦截路径穿越
│   ├── routes.js          # 路由表
│   ├── page.js            # 渲染页面并注入图片清单
│   ├── media.js           # 原图流式返回
│   ├── download.js        # 单张下载
│   ├── zip.js             # 打包下载
│   ├── zipWriter.js       # ZIP 编码器 只用 node:zlib
│   ├── share.js           # 无状态 HMAC 限时分享与分享页
│   ├── notify.js          # LINE Messaging API 与通用 Webhook 主动推送
│   ├── email.js           # 组装邮件并发送
│   ├── mailer.js          # SMTP 客户端
│   ├── mime.js            # 扩展名转 Content-Type
│   └── common.js          # 请求体读取 JSON 转义 反代 IP 与共享防爆破
├── public/                # 前端 原生 HTML/CSS/JS
│   ├── index.html
│   ├── index.css
│   ├── index.js
│   ├── i18n.js            # 界面多语言
│   ├── qrcode.js          # 单文件二维码生成器
│   ├── qrcode.LICENSE.txt # qrcode-generator 许可证（MIT）
│   ├── logo.png           # 站点图标和 favicon
│   ├── fonts.css          # Inter 字体声明
│   └── fonts/             # Inter 字体文件
├── assets/                # 界面预览图
└── stickers/              # 默认图片目录 首次启动自动创建
```

## 许可证

GPL-3.0 见 [LICENSE](LICENSE)

字体 Inter 使用 SIL Open Font License 1.1 见 [public/fonts/LICENSE.txt](public/fonts/LICENSE.txt)

二维码模块 `public/qrcode.js`（`qrcode-generator`）使用 MIT License 见 [public/qrcode.LICENSE.txt](public/qrcode.LICENSE.txt)
