import fs from 'node:fs/promises'
import path from 'node:path'

/** 允许出现在图库里的扩展名 */
export const IMAGE_EXTS = new Set([
    '.png',
    '.jpg',
    '.jpeg',
    '.gif',
    '.webp',
    '.bmp',
    '.avif'
])

/** 递归扫描的最大层级 */
const MAX_DEPTH = 8

/**
 * 是否是受支持的图片文件名
 * @param {string} name
 * @returns {boolean}
 */
export function isImageName(name) {
    return IMAGE_EXTS.has(path.extname(name).toLowerCase())
}

/**
 * 把 id 编码成 URL 路径（逐段编码 保留 / 分隔符）
 * @param {string} id 形如 stickers/2026/猫.png
 * @returns {string}
 */
export function encodeId(id) {
    return id.split('/').map((part) => encodeURIComponent(part)).join('/')
}

/**
 * 拆分 id
 * @param {string} raw
 * @returns {{ rootName: string, rel: string } | null}
 */
export function splitId(raw) {
    const normalized = String(raw ?? '').replace(/\\/g, '/').replace(/^\/+/, '')
    const slash = normalized.indexOf('/')

    if (slash <= 0 || slash === normalized.length - 1) {
        return null
    }

    return {
        rootName: normalized.slice(0, slash),
        rel: normalized.slice(slash + 1)
    }
}

/**
 * 把 id 解析成磁盘路径 并挡住路径穿越
 * @param {Array<{ name: string, path: string }>} roots
 * @param {string} id
 * @returns {string | null}
 */
export function resolveById(roots, id) {
    const parts = splitId(id)
    if (!parts) {
        return null
    }

    const root = roots.find((item) => item.name === parts.rootName)
    if (!root) {
        return null
    }

    if (!isImageName(parts.rel)) {
        return null
    }

    // 逐段检查 拦截 ../ 和空段
    const segments = parts.rel.split('/')
    if (segments.some((seg) => seg === '' || seg === '.' || seg === '..')) {
        return null
    }

    const abs = path.resolve(root.path, parts.rel)
    const within = path.relative(root.path, abs)
    if (!within || within.startsWith('..') || path.isAbsolute(within)) {
        return null
    }

    return abs
}

/**
 * 递归遍历一个目录
 * @param {{ name: string, path: string }} root
 * @param {string} relBase 相对该根目录的路径 顶层为空串
 * @param {Array<object>} out
 * @param {number} depth
 */
async function walk(root, relBase, out, depth) {
    if (depth > MAX_DEPTH) {
        return
    }

    let entries
    try {
        entries = await fs.readdir(path.join(root.path, relBase), { withFileTypes: true })
    } catch {
        // 目录不存在或没权限 跳过
        return
    }

    for (const entry of entries) {
        // 跳过隐藏项和符号链接
        if (entry.name.startsWith('.') || entry.isSymbolicLink()) {
            continue
        }

        const rel = relBase ? `${relBase}/${entry.name}` : entry.name

        if (entry.isDirectory()) {
            await walk(root, rel, out, depth + 1)
            continue
        }

        if (!entry.isFile() || !isImageName(entry.name)) {
            continue
        }

        try {
            const stat = await fs.stat(path.join(root.path, rel))
            out.push({
                id: `${root.name}/${rel}`,
                rootName: root.name,
                rel,
                name: entry.name,
                size: stat.size,
                mtime: stat.mtimeMs
            })
        } catch {
            // 单个文件读不到就跳过 不影响整页
        }
    }
}

/**
 * 扫描所有目录 返回按指定方式排序的图片清单
 * @param {Array<{ name: string, path: string }>} roots
 * @param {string} [sort]
 * @returns {Promise<Array<{ id: string, rootName: string, rel: string, name: string, size: number, mtime: number }>>}
 */
export async function scanLibrary(roots, sort = 'mtime-desc') {
    const files = []

    for (const root of roots) {
        await walk(root, '', files, 0)
    }

    files.sort(SORT_COMPARATORS[sort] || SORT_COMPARATORS['mtime-desc'])
    return files
}

/** 文件名自然排序（img2 排在 img10 前面） */
function byName(a, b) {
    return a.rel.localeCompare(b.rel, 'zh-CN', { numeric: true })
}

const SORT_COMPARATORS = {
    'mtime-desc': (a, b) => b.mtime - a.mtime || byName(a, b),
    'mtime-asc': (a, b) => a.mtime - b.mtime || byName(a, b),
    'name-asc': (a, b) => byName(a, b),
    'name-desc': (a, b) => byName(b, a)
}
