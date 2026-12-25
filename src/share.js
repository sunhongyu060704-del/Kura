import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { config } from './config.js'
import { resolveById, splitId } from './library.js'
import { contentTypeFor } from './mime.js'
import { buildZip } from './zipWriter.js'
import { escapeHtml, readRequestBody, safeJsonForScript, sendJson, sendText } from './common.js'

/** 单次分享的最大图片数 防止二维码过密扫不出来 */
const MAX_SHARE_ITEMS = Math.min(config.maxZipItems, 30)

/** 分享链接有效时长限制 单位分钟 */
const DEFAULT_TTL_MINUTES = 60
const MIN_TTL_MINUTES = 1
const MAX_TTL_MINUTES = 7 * 24 * 60

/** 签名令牌最大长度 避免超长 URL 导致二维码无法识别 */
const MAX_TOKEN_LENGTH = 2200

/** 分享页同时打包的并发上限 */
const MAX_CONCURRENT_SHARE_ZIPS = 2
let activeShareZips = 0

/**
 * 计算载荷的 HMAC-SHA256 签名
 * @param {string} payloadB64
 * @returns {string}
 */
function signPayload(payloadB64) {
    return crypto
        .createHmac('sha256', config.shareSecret)
        .update(payloadB64)
        .digest('base64url')
}

/**
 * 生成无状态限时分享令牌
 * @param {string[]} ids
 * @param {number} ttlMinutes
 * @returns {{ token: string, exp: number }}
 */
export function createShareToken(ids, ttlMinutes) {
    const exp = Math.floor(Date.now() / 1000) + ttlMinutes * 60
    const payloadB64 = Buffer.from(JSON.stringify({ ids, exp }), 'utf8').toString('base64url')
    const sig = signPayload(payloadB64)
    return { token: `${payloadB64}.${sig}`, exp }
}

/**
 * 校验并解析分享令牌
 * @param {string} token
 * @returns {{ ok: true, ids: string[], exp: number } | { ok: false, code: string, message: string }}
 */
export function verifyShareToken(token) {
    if (typeof token !== 'string' || !token || token.length > MAX_TOKEN_LENGTH) {
        return { ok: false, code: 'invalid', message: '分享链接无效' }
    }

    const parts = token.split('.')
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
        return { ok: false, code: 'invalid', message: '分享链接格式错误' }
    }

    const [payloadB64, sig] = parts
    const expected = signPayload(payloadB64)
    const sigBuf = Buffer.from(sig, 'utf8')
    const expectedBuf = Buffer.from(expected, 'utf8')

    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return { ok: false, code: 'invalid', message: '签名校验失败 链接可能已被篡改' }
    }

    let payload
    try {
        payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
    } catch {
        return { ok: false, code: 'invalid', message: '分享链接解析失败' }
    }

    if (!payload || !Array.isArray(payload.ids) || typeof payload.exp !== 'number') {
        return { ok: false, code: 'invalid', message: '分享链接数据异常' }
    }

    if (payload.exp <= Math.floor(Date.now() / 1000)) {
        return { ok: false, code: 'expired', message: '分享链接已过期' }
    }

    return { ok: true, ids: payload.ids.map(String), exp: payload.exp }
}

/**
 * 推导对外访问的基地址 优先使用 config.publicUrl
 * @param {import('node:http').IncomingMessage} req
 * @returns {string}
 */
export function resolveBaseUrl(req) {
    if (config.publicUrl) {
        return config.publicUrl
    }

    const rawProto = config.trustProxy
        ? String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim().toLowerCase()
        : 'http'
    const proto = rawProto === 'https' ? 'https' : 'http'
    const host = String(req.headers.host || 'localhost')
    return `${proto}://${host}`
}

/**
 * POST /api/share
 * body: { ids: string[], ttlMinutes?: number }
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
export async function postShare(req, res) {
    let payload
    try {
        payload = JSON.parse((await readRequestBody(req)) || '{}')
    } catch (err) {
        const status = err.statusCode || 400
        sendJson(res, status, {
            ok: false,
            message: status === 413 ? err.message : '请求格式错误'
        })
        return
    }

    const rawIds = Array.isArray(payload.ids) ? payload.ids : []
    if (rawIds.length === 0) {
        sendJson(res, 400, { ok: false, code: 'empty', message: '请先选择图片' })
        return
    }

    const uniqueIds = []
    const seen = new Set()
    for (const raw of rawIds) {
        const id = String(raw)
        if (seen.has(id)) {
            continue
        }
        if (resolveById(config.roots, id)) {
            seen.add(id)
            uniqueIds.push(id)
        }
    }

    if (uniqueIds.length === 0) {
        sendJson(res, 404, { ok: false, code: 'no_files', message: '没有可分享的图片' })
        return
    }

    if (uniqueIds.length > MAX_SHARE_ITEMS) {
        sendJson(res, 400, {
            ok: false,
            code: 'too_many',
            message: `单次二维码分享最多支持 ${MAX_SHARE_ITEMS} 张`
        })
        return
    }

    const parsedTtl = Number.parseInt(payload.ttlMinutes, 10)
    const ttlMinutes = Number.isInteger(parsedTtl)
        ? Math.min(MAX_TTL_MINUTES, Math.max(MIN_TTL_MINUTES, parsedTtl))
        : DEFAULT_TTL_MINUTES

    const { token, exp } = createShareToken(uniqueIds, ttlMinutes)
    if (token.length > MAX_TOKEN_LENGTH) {
        sendJson(res, 400, {
            ok: false,
            code: 'too_long',
            message: '选中文件路径过长 请减少图片数量后再生成二维码'
        })
        return
    }

    const url = `${resolveBaseUrl(req)}/s?t=${encodeURIComponent(token)}`

    sendJson(res, 200, {
        ok: true,
        token,
        url,
        exp,
        ttlMinutes,
        count: uniqueIds.length
    })
}

/**
 * GET /api/share/media?t=<token>&i=<index>[&dl=1]
 * 返回已签名分享中的单张图片 禁止公共缓存防止过期后仍被命中
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {URL} urlObj
 */
export async function serveShareMedia(req, res, urlObj) {
    const token = urlObj.searchParams.get('t') || ''
    const checked = verifyShareToken(token)
    if (!checked.ok) {
        sendText(res, checked.code === 'expired' ? 410 : 403, checked.message)
        return
    }

    const index = Number.parseInt(urlObj.searchParams.get('i') || '', 10)
    if (!Number.isInteger(index) || index < 0 || index >= checked.ids.length) {
        sendText(res, 404, 'Not Found')
        return
    }

    const id = checked.ids[index]
    const abs = resolveById(config.roots, id)
    if (!abs) {
        sendText(res, 404, 'Not Found')
        return
    }

    let buffer
    try {
        buffer = await fs.readFile(abs)
    } catch {
        sendText(res, 404, 'Not Found')
        return
    }

    const ext = path.extname(abs).toLowerCase()
    const headers = {
        'Content-Type': contentTypeFor(ext),
        'Content-Length': buffer.length,
        // 私有禁止缓存 避免 Cloudflare 边缘缓存导致链接过期后仍可访问
        'Cache-Control': 'private, no-store'
    }

    if (urlObj.searchParams.get('dl') === '1') {
        const safeName = encodeURIComponent(path.basename(abs))
        headers['Content-Disposition'] = `attachment; filename="${safeName}"; filename*=UTF-8''${safeName}`
    }

    res.writeHead(200, headers)
    if (req.method === 'HEAD') {
        res.end()
        return
    }
    res.end(buffer)
}

/**
 * GET /api/share/zip?t=<token>
 * 把分享链接里的所有图片打包下载
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {URL} urlObj
 */
export async function serveShareZip(req, res, urlObj) {
    const token = urlObj.searchParams.get('t') || ''
    const checked = verifyShareToken(token)
    if (!checked.ok) {
        sendText(res, checked.code === 'expired' ? 410 : 403, checked.message)
        return
    }

    if (activeShareZips >= MAX_CONCURRENT_SHARE_ZIPS) {
        sendText(res, 429, '打包任务繁忙 请稍后再试')
        return
    }

    activeShareZips += 1
    try {
        const used = new Set()
        const entries = []

        for (const id of checked.ids) {
            const abs = resolveById(config.roots, id)
            const parts = splitId(id)
            if (!abs || !parts) {
                continue
            }

            try {
                const [data, stat] = await Promise.all([
                    fs.readFile(abs),
                    fs.stat(abs)
                ])

                let name = parts.rel
                if (used.has(name)) {
                    name = `${parts.rootName}/${parts.rel}`
                }
                let n = 2
                const base = name
                while (used.has(name)) {
                    name = base.replace(/(\.[^./]+)$/, ` (${n})$1`)
                    n += 1
                }
                used.add(name)

                entries.push({ name, data, mtime: stat.mtime })
            } catch {
                // 个别文件被移除时跳过
            }
        }

        if (entries.length === 0) {
            sendText(res, 404, '没有可下载的图片')
            return
        }

        const zip = buildZip(entries)
        const safeName = encodeURIComponent('kura-share.zip')

        res.writeHead(200, {
            'Content-Type': 'application/zip',
            'Content-Length': zip.length,
            'Content-Disposition': `attachment; filename="${safeName}"; filename*=UTF-8''${safeName}`,
            'Cache-Control': 'private, no-store'
        })
        res.end(zip)
    } finally {
        activeShareZips -= 1
    }
}

/**
 * 渲染分享错误页 无效或已过期时返回
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {string} title
 * @param {string} desc
 */
function renderErrorPage(res, status, title, desc) {
    const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(config.title)}</title>
<link rel="icon" href="/static/logo.png">
<link rel="stylesheet" href="/static/fonts.css">
<style>
:root { --bg: #0b0f19; --card: #1e293b; --text: #f8fafc; --muted: #94a3b8; --border: rgba(255,255,255,0.08); --accent: hsl(210,80%,55%); }
html.light { --bg: #f1f5f9; --card: #ffffff; --text: #0f172a; --muted: #64748b; --border: rgba(15,23,42,0.08); }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: 'Inter', sans-serif; min-height: 100vh; display: grid; place-items: center; padding: 20px; background: var(--bg); color: var(--text); }
.card { width: 100%; max-width: 420px; padding: 28px 24px; border-radius: 22px; background: var(--card); border: 1px solid var(--border); text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,0.2); }
.icon { font-size: 38px; margin-bottom: 12px; }
h1 { font-size: 20px; font-weight: 800; margin-bottom: 8px; }
p { font-size: 14px; color: var(--muted); line-height: 1.6; }
</style>
<script>try{if(localStorage.getItem('kura_theme_mode')==='light')document.documentElement.classList.add('light')}catch(e){}</script>
</head>
<body>
<div class="card">
<div class="icon">${status === 410 ? '⏳' : '🔒'}</div>
<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(desc)}</p>
</div>
</body>
</html>`

    res.writeHead(status, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store'
    })
    res.end(html)
}

/**
 * GET /s?t=<token>
 * 渲染轻量分享查看页
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {URL} urlObj
 */
export async function serveSharePage(req, res, urlObj) {
    const token = urlObj.searchParams.get('t') || ''
    const checked = verifyShareToken(token)

    if (!checked.ok) {
        const status = checked.code === 'expired' ? 410 : 403
        const title = checked.code === 'expired' ? '链接已过期' : '链接无效'
        renderErrorPage(res, status, title, checked.message)
        return
    }

    const encodedToken = encodeURIComponent(token)
    const items = []
    for (let i = 0; i < checked.ids.length; i += 1) {
        const id = checked.ids[i]
        const abs = resolveById(config.roots, id)
        if (!abs) {
            continue
        }
        items.push({
            index: i,
            name: path.basename(abs),
            url: `/api/share/media?t=${encodedToken}&i=${i}`,
            dlUrl: `/api/share/media?t=${encodedToken}&i=${i}&dl=1`
        })
    }

    if (items.length === 0) {
        renderErrorPage(res, 404, '没有图片', '分享中的文件已不存在')
        return
    }

    const shareData = {
        title: config.title,
        exp: checked.exp,
        items,
        zipUrl: `/api/share/zip?t=${encodedToken}`
    }

    const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(config.title)} · 分享</title>
<link rel="icon" href="/static/logo.png">
<link rel="stylesheet" href="/static/fonts.css">
<script>try{if(localStorage.getItem('kura_theme_mode')==='light')document.documentElement.classList.add('light')}catch(e){}</script>
<style>
:root { --bg: #0b0f19; --surface: rgba(15,23,42,0.88); --card: #1e293b; --text: #f8fafc; --muted: #94a3b8; --border: rgba(255,255,255,0.08); --accent: hsl(210,80%,55%); }
html.light { --bg: #f1f5f9; --surface: rgba(255,255,255,0.88); --card: #ffffff; --text: #0f172a; --muted: #64748b; --border: rgba(15,23,42,0.08); }
* { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
body { font-family: 'Inter', sans-serif; background: var(--bg); color: var(--text); min-height: 100vh; padding-bottom: 40px; }
header { position: sticky; top: 0; z-index: 10; display: flex; justify-content: space-between; align-items: center; gap: 12px; margin: 14px; padding: 12px 16px; border-radius: 20px; background: var(--surface); border: 1px solid var(--border); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); }
.brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
.brand img { width: 34px; height: 34px; border-radius: 50%; border: 2px solid var(--accent); padding: 4px; background: var(--bg); }
.brand h1 { font-size: 15px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.brand p { font-size: 12px; font-weight: 600; color: var(--muted); }
.btn { padding: 9px 14px; border-radius: 100px; border: 1px solid var(--border); background: var(--card); color: var(--text); font-family: inherit; font-size: 13px; font-weight: 700; text-decoration: none; white-space: nowrap; cursor: pointer; }
.btn.primary { background: var(--accent); color: #fff; border: none; }
.grid { max-width: 1120px; margin: 0 auto; padding: 0 14px; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.card { position: relative; aspect-ratio: 1; border-radius: 16px; overflow: hidden; background: var(--card); border: 1px solid var(--border); cursor: pointer; }
.card img { width: 100%; height: 100%; object-fit: contain; padding: 10px; display: block; }
.card a { position: absolute; right: 8px; bottom: 8px; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: rgba(0,0,0,0.6); color: #fff; text-decoration: none; font-size: 14px; }
.modal { position: fixed; inset: 0; z-index: 99; display: none; align-items: center; justify-content: center; flex-direction: column; gap: 14px; padding: 20px; background: rgba(0,0,0,0.9); }
.modal.open { display: flex; }
.modal img { max-width: 92vw; max-height: 76vh; object-fit: contain; border-radius: 12px; }
.modal-name { color: #e2e8f0; font-size: 13px; font-weight: 600; max-width: 90vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.modal-actions { display: flex; gap: 10px; }
@media (max-width: 600px) {
    .grid { grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .card { border-radius: 12px; }
    .card img { padding: 6px; }
}
</style>
</head>
<body>
<header>
    <div class="brand">
        <img src="/static/logo.png" alt="">
        <div>
            <h1>${escapeHtml(config.title)} · 分享 (${items.length})</h1>
            <p id="countdown"></p>
        </div>
    </div>
    ${items.length > 1 ? `<a class="btn primary" href="/api/share/zip?t=${encodedToken}">打包 ZIP</a>` : `<a class="btn primary" href="${escapeHtml(items[0].dlUrl)}">下载原图</a>`}
</header>
<main class="grid" id="grid"></main>
<div class="modal" id="modal">
    <img id="modal-img" alt="">
    <div class="modal-name" id="modal-name"></div>
    <div class="modal-actions">
        <a class="btn primary" id="modal-dl" href="#">保存原图</a>
        <button class="btn" id="modal-close">关闭</button>
    </div>
</div>
<script type="application/json" id="__share_data__">${safeJsonForScript(shareData)}</script>
<script>
const data = JSON.parse(document.getElementById('__share_data__').textContent)
const grid = document.getElementById('grid')
const modal = document.getElementById('modal')
const modalImg = document.getElementById('modal-img')
const modalName = document.getElementById('modal-name')
const modalDl = document.getElementById('modal-dl')
const countdown = document.getElementById('countdown')

for (const item of data.items) {
    const card = document.createElement('div')
    card.className = 'card'
    card.onclick = () => {
        modalImg.src = item.url
        modalName.textContent = item.name
        modalDl.href = item.dlUrl
        modal.classList.add('open')
    }
    const img = document.createElement('img')
    img.src = item.url
    img.loading = 'lazy'
    img.alt = item.name
    const dl = document.createElement('a')
    dl.href = item.dlUrl
    dl.textContent = '↓'
    dl.title = '下载'
    dl.onclick = (e) => e.stopPropagation()
    card.append(img, dl)
    grid.appendChild(card)
}

function closeModal() {
    modal.classList.remove('open')
    modalImg.removeAttribute('src')
}
modal.onclick = (e) => { if (e.target === modal) closeModal() }
document.getElementById('modal-close').onclick = closeModal
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal() })

function tick() {
    const left = data.exp - Math.floor(Date.now() / 1000)
    if (left <= 0) {
        countdown.textContent = '已过期'
        return
    }
    const d = Math.floor(left / 86400)
    const h = Math.floor((left % 86400) / 3600)
    const m = Math.floor((left % 3600) / 60)
    const s = left % 60
    const parts = []
    if (d > 0) parts.push(d + '天')
    if (h > 0 || d > 0) parts.push(h + '小时')
    if (m > 0 || h > 0 || d > 0) parts.push(m + '分')
    parts.push(s + '秒')
    countdown.textContent = '剩余 ' + parts.join(' ')
}
tick()
setInterval(tick, 1000)
</script>
</body>
</html>`

    res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store'
    })
    res.end(html)
}
