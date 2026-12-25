import crypto from 'node:crypto'

/** 请求体上限 单位字节 */
const MAX_BODY = 64 * 1024

/** 密码连续错误上限和锁定时间 单位毫秒 */
export const AUTH_FAIL_LIMIT = 5
export const AUTH_FAIL_WINDOW_MS = 10 * 60 * 1000
const authFailures = new Map()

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

/** 是否是本机回环地址 */
function isLoopback(addr) {
    return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(addr)
}

/**
 * 获取真实客户端 IP
 * 仅在开启 trustProxy 且直连来源是本机反代（如 cloudflared）时信任转发头
 * @param {import('node:http').IncomingMessage} req
 * @param {boolean} [trustProxy]
 * @returns {string}
 */
export function getClientIp(req, trustProxy = false) {
    const remote = req.socket?.remoteAddress || 'unknown'
    if (!trustProxy || !isLoopback(remote)) {
        return remote
    }

    const cfIp = req.headers['cf-connecting-ip']
    if (typeof cfIp === 'string' && cfIp.trim()) {
        return cfIp.trim()
    }

    const xff = req.headers['x-forwarded-for']
    if (typeof xff === 'string' && xff.trim()) {
        return xff.split(',')[0].trim()
    }

    return remote
}

/**
 * 是否为真正的本机浏览器访问
 * 防止挂上 cloudflared/Nginx 后把公网访客误判成本机 泄露磁盘绝对路径
 * @param {import('node:http').IncomingMessage} req
 * @returns {boolean}
 */
export function isLocalRequest(req) {
    const remote = req.socket?.remoteAddress || ''
    if (!isLoopback(remote)) {
        return false
    }
    return (
        !req.headers['cf-connecting-ip'] &&
        !req.headers['cf-ray'] &&
        !req.headers['x-forwarded-for']
    )
}

/**
 * 定长比较密钥 避免时序泄漏
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
export function sameSecret(a, b) {
    const ha = crypto.createHash('sha256').update(String(a)).digest()
    const hb = crypto.createHash('sha256').update(String(b)).digest()
    return crypto.timingSafeEqual(ha, hb)
}

/**
 * 清理过期的密码错误记录
 * @param {number} now
 */
function pruneAuthFailures(now) {
    for (const [key, list] of authFailures) {
        const active = list.filter((time) => now - time < AUTH_FAIL_WINDOW_MS)
        if (active.length === 0) {
            authFailures.delete(key)
        } else {
            authFailures.set(key, active)
        }
    }
}

/**
 * 该来源 IP 是否因密码错误过多而被锁定
 * @param {string} ip
 * @returns {boolean}
 */
export function isAuthLocked(ip) {
    const now = Date.now()
    const list = (authFailures.get(ip) || []).filter((time) => now - time < AUTH_FAIL_WINDOW_MS)
    if (list.length === 0) {
        authFailures.delete(ip)
        return false
    }
    authFailures.set(ip, list)
    return list.length >= AUTH_FAIL_LIMIT
}

/**
 * 记录一次密码错误 并返回当前窗口内的累计次数
 * @param {string} ip
 * @returns {number}
 */
export function recordAuthFailure(ip) {
    const now = Date.now()
    if (authFailures.size > 1000) {
        pruneAuthFailures(now)
    }
    // 清理过期项后仍超过上限时 只移除最早的一条 避免被刷爆清空全部锁定
    if (authFailures.size > 1000) {
        const oldest = authFailures.keys().next().value
        if (oldest !== undefined) {
            authFailures.delete(oldest)
        }
    }
    const list = (authFailures.get(ip) || []).filter((time) => now - time < AUTH_FAIL_WINDOW_MS)
    list.push(now)
    authFailures.set(ip, list)
    return list.length
}

/**
 * 验证成功后清空该来源的失败计数
 * @param {string} ip
 */
export function clearAuthFailures(ip) {
    authFailures.delete(ip)
}
