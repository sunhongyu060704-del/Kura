import fs from 'node:fs/promises'
import path from 'node:path'
import { config } from './config.js'
import { resolveById, splitId } from './library.js'
import { readRequestBody, sendJson } from './common.js'
import { buildZip } from './zipWriter.js'

/** 单次打包上限 */
const MAX_BATCH = config.maxZipItems

/** 同时打包的并发上限 防止公网连点打满内存 */
const MAX_CONCURRENT_ZIPS = 2
let activeZips = 0

/**
 * POST /api/zip
 * body: { ids: string[], filename?: string }
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
export async function postZip(req, res) {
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
    const filename = String(payload.filename || 'kura').slice(0, 64) || 'kura'

    if (rawIds.length === 0) {
        sendJson(res, 400, { ok: false, message: '未选择图片' })
        return
    }
    if (rawIds.length > MAX_BATCH) {
        sendJson(res, 400, { ok: false, message: `一次最多打包 ${MAX_BATCH} 张` })
        return
    }

    if (activeZips >= MAX_CONCURRENT_ZIPS) {
        sendJson(res, 429, { ok: false, message: '打包任务繁忙 请稍后再试' })
        return
    }

    activeZips += 1
    try {
        const targets = []
        for (const raw of rawIds) {
            const id = String(raw)
            const abs = resolveById(config.roots, id)
            const parts = splitId(id)
            if (abs && parts) {
                targets.push({ id, abs, rel: parts.rel, rootName: parts.rootName })
            }
        }
        if (targets.length === 0) {
            sendJson(res, 400, { ok: false, message: '没有可打包的图片' })
            return
        }

        // 压缩包内保留子目录结构 跨目录重名时加上目录前缀
        const used = new Set()
        const entryName = (target) => {
            let name = target.rel

            if (used.has(name)) {
                name = `${target.rootName}/${target.rel}`
            }

            let n = 2
            const base = name
            while (used.has(name)) {
                name = base.replace(/(\.[^./]+)$/, ` (${n})$1`)
                n += 1
            }

            used.add(name)
            return name
        }

        const entries = []
        for (const target of targets) {
            try {
                const [data, stat] = await Promise.all([
                    fs.readFile(target.abs),
                    fs.stat(target.abs)
                ])
                entries.push({ name: entryName(target), data, mtime: stat.mtime })
            } catch (err) {
                console.error(`[kura] 打包读取失败 ${target.id}:`, err.message)
            }
        }

        if (entries.length === 0) {
            sendJson(res, 500, { ok: false, message: '读取图片失败' })
            return
        }

        const zip = buildZip(entries)
        const safeName = encodeURIComponent(filename + '.zip')

        res.writeHead(200, {
            'Content-Type': 'application/zip',
            'Content-Length': zip.length,
            'Content-Disposition': `attachment; filename="${safeName}"; filename*=UTF-8''${safeName}`,
            'Cache-Control': 'no-store'
        })
        res.end(zip)
    } finally {
        activeZips -= 1
    }
}
