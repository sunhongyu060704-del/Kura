import fs from 'node:fs'
import path from 'node:path'
import { config } from './config.js'
import { servePage } from './page.js'
import { serveMedia } from './media.js'
import { getDownload } from './download.js'
import { postZip } from './zip.js'
import { postEmail } from './email.js'
import { postPush } from './notify.js'
import { postShare, serveShareMedia, serveSharePage, serveShareZip } from './share.js'
import { sendText } from './common.js'
import { contentTypeFor } from './mime.js'

const FAVICON = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='88'>🗄️</text></svg>"

const table = {
    'GET /': servePage,
    'GET /index.html': servePage,
    'GET /api/download': getDownload,
    'POST /api/zip': postZip,
    'POST /api/email': postEmail,
    'POST /api/push': postPush,
    'POST /api/share': postShare,
    'GET /s': serveSharePage,
    'GET /api/share/media': serveShareMedia,
    'GET /api/share/zip': serveShareZip
}

/**
 * GET /favicon.ico
 */
function serveFavicon(req, res) {
    res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=86400'
    })
    res.end(FAVICON)
}

/**
 * GET /static/<文件>
 * 前端资源 限制在 public 目录内
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {URL} urlObj
 */
async function serveStatic(req, res, urlObj) {
    let rel
    try {
        rel = decodeURIComponent(urlObj.pathname.slice('/static/'.length))
    } catch {
        sendText(res, 400, '路径编码错误')
        return
    }

    const abs = path.resolve(config.publicDir, rel)
    const within = path.relative(config.publicDir, abs)
    if (within.startsWith('..') || path.isAbsolute(within)) {
        sendText(res, 403, 'Forbidden')
        return
    }

    fs.stat(abs, (err, stat) => {
        if (err || !stat.isFile()) {
            sendText(res, 404, 'Not Found')
            return
        }

        const lastModified = new Date(Math.floor(stat.mtimeMs / 1000) * 1000)
        const since = req.headers['if-modified-since']

        // 没变就回 304 省掉整包重传
        if (since && new Date(since).getTime() >= lastModified.getTime()) {
            res.writeHead(304, { 'Last-Modified': lastModified.toUTCString() })
            res.end()
            return
        }

        res.writeHead(200, {
            'Content-Type': contentTypeFor(abs),
            'Content-Length': stat.size,
            'Last-Modified': lastModified.toUTCString(),
            'Cache-Control': 'no-cache'
        })

        // HEAD 只要响应头 不必真的读文件
        if (req.method === 'HEAD') {
            res.end()
            return
        }

        const stream = fs.createReadStream(abs)
        stream.on('error', () => res.destroy())
        stream.pipe(res)
    })
}

/**
 * 路由分发
 * @param {string} pathname
 * @param {string} method
 * @returns {Function | null}
 */
export function getRoute(pathname, method) {
    // HEAD 走 GET 的处理器 Node 会自动丢弃响应体
    const effective = method === 'HEAD' ? 'GET' : method

    const exact = table[`${effective} ${pathname}`]
    if (exact) {
        return exact
    }

    if (effective === 'GET' && pathname === '/favicon.ico') {
        return serveFavicon
    }
    if (effective === 'GET' && pathname.startsWith('/media/')) {
        return serveMedia
    }
    if (effective === 'GET' && pathname.startsWith('/static/')) {
        return serveStatic
    }
    return null
}
