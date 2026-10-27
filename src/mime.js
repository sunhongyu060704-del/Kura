import path from 'node:path'

/** 扩展名 → Content-Type */
export const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.bmp': 'image/bmp',
    '.avif': 'image/avif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2'
}

/**
 * 根据文件名或扩展名取 Content-Type
 * @param {string} fileOrExt
 * @returns {string}
 */
export function contentTypeFor(fileOrExt) {
    const ext = fileOrExt.startsWith('.')
        ? fileOrExt.toLowerCase()
        : path.extname(fileOrExt).toLowerCase()
    return MIME[ext] || 'application/octet-stream'
}
