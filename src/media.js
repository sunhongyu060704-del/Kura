import fs from 'node:fs'
import { config } from './config.js'
import { resolveById } from './library.js'
import { contentTypeFor } from './mime.js'
import { sendText } from './common.js'

/**
 * GET /media/<目录名>/<相对路径>
 * 原图流式返回 带 Last-Modified 与 304 协商
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {URL} urlObj
 */
export function serveMedia(req, res, urlObj) {
    let id
    try {
        id = decodeURIComponent(urlObj.pathname.slice('/media/'.length))
    } catch {
        sendText(res, 400, '文件名编码错误')
        return
    }

    const abs = resolveById(config.roots, id)
    if (!abs) {
        sendText(res, 403, 'Forbidden')
        return
    }

    fs.stat(abs, (err, stat) => {
        if (err || !stat.isFile()) {
            sendText(res, 404, 'Not Found')
            return
        }

        const lastModified = new Date(Math.floor(stat.mtimeMs / 1000) * 1000)
        const cacheControl = config.mediaCacheSeconds > 0
            ? `public, max-age=${config.mediaCacheSeconds}`
            : 'no-cache'

        const since = req.headers['if-modified-since']
        if (since && new Date(since).getTime() >= lastModified.getTime()) {
            res.writeHead(304, {
                'Last-Modified': lastModified.toUTCString(),
                'Cache-Control': cacheControl
            })
            res.end()
            return
        }

        res.writeHead(200, {
            'Content-Type': contentTypeFor(abs),
            'Content-Length': stat.size,
            'Last-Modified': lastModified.toUTCString(),
            'Cache-Control': cacheControl
        })

        // HEAD 只要响应头 不必真的读文件
        if (req.method === 'HEAD') {
            res.end()
            return
        }

        const stream = fs.createReadStream(abs)
        stream.on('error', (streamErr) => {
            console.error(`[kura] 读取图片失败 ${abs}:`, streamErr.message)
            res.destroy()
        })
        stream.pipe(res)
    })
}
