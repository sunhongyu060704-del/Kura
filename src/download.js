import fs from 'node:fs/promises'
import path from 'node:path'
import { config } from './config.js'
import { resolveById } from './library.js'
import { contentTypeFor } from './mime.js'
import { sendText } from './common.js'

/**
 * GET /api/download?id=<目录名>/<相对路径>&filename=<下载名>
 * 以附件形式返回原图
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {URL} urlObj
 */
export async function getDownload(req, res, urlObj) {
    const id = urlObj.searchParams.get('id') || ''
    const base = (urlObj.searchParams.get('filename') || 'kura').slice(0, 64)

    const abs = resolveById(config.roots, id)
    if (!abs) {
        sendText(res, 404, '文件不存在')
        return
    }

    let buffer
    try {
        buffer = await fs.readFile(abs)
    } catch (err) {
        console.error(`[kura] 读取失败 ${id}:`, err.message)
        sendText(res, 500, '读取失败')
        return
    }

    const ext = path.extname(abs).toLowerCase()
    const safeName = encodeURIComponent(base + ext)

    res.writeHead(200, {
        'Content-Type': contentTypeFor(ext),
        'Content-Length': buffer.length,
        'Content-Disposition': `attachment; filename="${safeName}"; filename*=UTF-8''${safeName}`,
        'Cache-Control': 'no-store'
    })
    res.end(buffer)
}
