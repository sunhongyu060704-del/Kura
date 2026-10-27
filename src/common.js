/** 请求体上限 单位字节 */
const MAX_BODY = 64 * 1024

/**
 * 读取 HTTP 请求体
 * @param {import('node:http').IncomingMessage} req
 * @returns {Promise<string>}
 */
export function readRequestBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = []
        let size = 0
        let settled = false

        const onData = (chunk) => {
            if (settled) {
                return
            }
            size += chunk.length
            if (size > MAX_BODY) {
                settled = true
                req.removeListener('data', onData)
                req.resume()
                const err = new Error('请求体过大')
                err.statusCode = 413
                reject(err)
                return
            }
            chunks.push(chunk)
        }

        req.on('data', onData)
        req.on('end', () => {
            if (settled) {
                return
            }
            settled = true
            // 一次性解码 避免多字节字符被分包切断
            resolve(Buffer.concat(chunks).toString('utf8'))
        })
        req.on('error', (err) => {
            if (settled) {
                return
            }
            settled = true
            reject(err)
        })
    })
}

/**
 * 序列化为可安全内嵌到 <script> 里的 JSON
 * @param {unknown} value
 * @returns {string}
 */
export function safeJsonForScript(value) {
    return JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029')
}

/**
 * 转义 HTML 文本节点
 * @param {string} text
 * @returns {string}
 */
export function escapeHtml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

/**
 * 统一的纯文本响应
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {string} text
 */
export function sendText(res, status, text) {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end(text)
}

/**
 * 统一的 JSON 响应
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {unknown} payload
 * @param {Record<string, string>} [headers]
 */
export function sendJson(res, status, payload, headers = {}) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers })
    res.end(JSON.stringify(payload))
}
