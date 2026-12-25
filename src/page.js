import fs from 'node:fs/promises'
import path from 'node:path'
import { config } from './config.js'
import { scanLibrary, encodeId } from './library.js'
import { getEnabledChannels } from './notify.js'
import { escapeHtml, isLocalRequest, safeJsonForScript, sendText } from './common.js'

const TEMPLATE = path.join(config.publicDir, 'index.html')

/**
 * GET /
 * 扫描所有图片目录 把清单注入模板后返回
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
export async function servePage(req, res) {
    const files = await scanLibrary(config.roots, config.sort)
    const urls = files.map((file) => '/media/' + encodeId(file.id))

    // 绝对路径只有真正的本机浏览器能看 反代进来的公网请求不会泄露
    const isLocal = isLocalRequest(req)

    // 统计每个目录（含各级子目录）下的图片数量 供前端做目录筛选
    const folderCounts = new Map()
    for (const file of files) {
        const parts = file.id.split('/')
        parts.pop() // 去掉文件名 只留目录层级

        let prefix = ''
        for (const part of parts) {
            prefix = prefix ? `${prefix}/${part}` : part
            folderCounts.set(prefix, (folderCounts.get(prefix) || 0) + 1)
        }
    }

    const folders = [...folderCounts.entries()]
        .map(([path, count]) => ({ path, count }))
        .sort((a, b) => a.path.localeCompare(b.path, 'zh-CN', { numeric: true }))

    const pageData = {
        title: config.title,
        count: files.length,
        urls,
        // 与 urls 一一对应的文件大小 预览时显示用
        sizes: files.map((file) => file.size),
        dirs: isLocal ? config.dirs : [],
        folders,
        logo: config.logo,
        publicUrl: config.publicUrl,
        emailEnabled: config.email.enabled,
        emailMaxBytes: config.email.maxBytes,
        pushEnabled: config.notify.pushEnabled,
        pushChannels: getEnabledChannels()
    }

    let template
    try {
        template = await fs.readFile(TEMPLATE, 'utf8')
    } catch (err) {
        console.error('[kura] 读取页面模板失败:', err.message)
        sendText(res, 500, '页面模板缺失 请检查 public/index.html')
        return
    }

    // 用函数形式的替换 避免数据里的 $' $& 被当成替换模式
    const versions = {
        index: await assetVersion('index.js'),
        i18n: await assetVersion('i18n.js'),
        qrcode: await assetVersion('qrcode.js'),
        css: await assetVersion('index.css'),
        fonts: await assetVersion('fonts.css')
    }

    const html = template
        .replace('__PAGE_TITLE__', () => escapeHtml(config.title))
        .replace('__PAGE_DATA__', () => safeJsonForScript(pageData))
        // 静态资源带修改时间 避免缓存旧文件
        .replace('/static/index.js', () => `/static/index.js?v=${versions.index}`)
        .replace('/static/i18n.js', () => `/static/i18n.js?v=${versions.i18n}`)
        .replace('/static/qrcode.js', () => `/static/qrcode.js?v=${versions.qrcode}`)
        .replace('/static/index.css', () => `/static/index.css?v=${versions.css}`)
        .replace('/static/fonts.css', () => `/static/fonts.css?v=${versions.fonts}`)

    res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store'
    })
    res.end(html)
}

/**
 * 取静态文件的修改时间当作版本号
 * @param {string} file
 * @returns {Promise<string>}
 */
async function assetVersion(file) {
    try {
        const stat = await fs.stat(path.join(config.publicDir, file))
        return Math.floor(stat.mtimeMs).toString(36)
    } catch {
        return '0'
    }
}
