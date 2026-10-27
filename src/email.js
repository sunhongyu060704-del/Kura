import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { config } from './config.js'
import { resolveById } from './library.js'
import { contentTypeFor } from './mime.js'
import { readRequestBody, sendJson } from './common.js'
import { buildZip } from './zipWriter.js'
import { sendMail } from './mailer.js'

/** 发送的最多数量 */
const MAX_ITEMS = config.maxZipItems

/** 打包上限数量 超过即打包成zip发送 */
const DIRECT_LIMIT = 5

/** 密码连续错误的上限和冷却时间 只统计失败 正确的发信不受影响 */
const FAIL_LIMIT = 5
const FAIL_WINDOW_MS = 10 * 60 * 1000
const failures = new Map()

/**
 * 该来源是否已被锁定
 * @param {string} ip
 * @returns {boolean}
 */
function isLocked(ip) {
    const now = Date.now()
    const list = (failures.get(ip) || []).filter((time) => now - time < FAIL_WINDOW_MS)

    // 无失败记录时不写入空数组 避免正常请求占满 Map
    if (list.length === 0) {
        failures.delete(ip)
        return false
    }

    failures.set(ip, list)
    return list.length >= FAIL_LIMIT
}

/**
 * 记录一次密码错误
 * @param {string} ip
 */
function recordFailure(ip) {
    if (failures.size > 1000) {
        failures.clear()
    }
    const list = failures.get(ip) || []
    list.push(Date.now())
    failures.set(ip, list)
}

/**
 * base64 每 76 字符换行
 * @param {Buffer} buffer
 * @returns {string}
 */
function base64Lines(buffer) {
    return buffer.toString('base64').replace(/(.{76})/g, '$1\r\n')
}

/**
 * 非 ASCII 头部需要 RFC 2047 编码
 * @param {string} text
 * @returns {string}
 */
function encodeHeader(text) {
    return `=?UTF-8?B?${Buffer.from(text, 'utf8').toString('base64')}?=`
}

/**
 * 非 ASCII 字符替换成下划线 兼容老客户端
 * @param {string} name
 * @returns {string}
 */
function asciiFallback(name) {
    return name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
}

/**
 * 拼一封 multipart/mixed 邮件
 * @param {{ from: string, to: string, subject: string, text: string,
 *           attachments: Array<{ filename: string, content: Buffer, contentType: string }> }} mail
 * @returns {string}
 */
export function buildMime(mail) {
    const boundary = `kura-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    const lines = []

    lines.push(`From: ${mail.from}`)
    lines.push(`To: ${mail.to}`)
    lines.push(`Subject: ${encodeHeader(mail.subject)}`)
    lines.push(`Date: ${new Date().toUTCString()}`)
    // 缺 Message-ID 容易被判成垃圾邮件
    const domain = (mail.from.split('@')[1] || 'kura.local').replace(/[>\s]/g, '')
    lines.push(`Message-ID: <${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 10)}@${domain}>`)
    lines.push('MIME-Version: 1.0')
    lines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`)
    lines.push('')

    lines.push(`--${boundary}`)
    lines.push('Content-Type: text/plain; charset=UTF-8')
    lines.push('Content-Transfer-Encoding: base64')
    lines.push('')
    lines.push(base64Lines(Buffer.from(mail.text, 'utf8')))
    lines.push('')

    for (const file of mail.attachments) {
        lines.push(`--${boundary}`)
        lines.push(`Content-Type: ${file.contentType}; name="${asciiFallback(file.filename)}"`)
        lines.push('Content-Transfer-Encoding: base64')
        lines.push(
            `Content-Disposition: attachment; filename="${asciiFallback(file.filename)}"; ` +
            `filename*=UTF-8''${encodeURIComponent(file.filename)}`
        )
        lines.push('')
        lines.push(base64Lines(file.content))
        lines.push('')
    }

    lines.push(`--${boundary}--`)
    lines.push('')

    return lines.join('\r\n')
}

/**
 * 错误码提示
 * @param {Error & { smtpCode?: number, code?: string }} err
 * @returns {string}
 */
function translateError(err) {
    if (err.smtpCode === 535) {
        return '认证失败 检查邮箱和授权码'
    }
    if (err.smtpCode === 550 || err.smtpCode === 551 || err.smtpCode === 553) {
        return '收件地址被服务器拒绝'
    }
    if (err.smtpCode === 552 || err.smtpCode === 554) {
        return '附件超过邮件服务器的限制'
    }
    if (err.code === 'ETIMEDOUT' || /超时/.test(err.message)) {
        return '连接邮件服务器超时'
    }
    if (err.code === 'ECONNREFUSED') {
        return '连不上邮件服务器 检查 host 和 port'
    }
    return err.message
}

/**
 * 定长比较 避免时序泄漏
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function sameSecret(a, b) {
    const ha = crypto.createHash('sha256').update(String(a)).digest()
    const hb = crypto.createHash('sha256').update(String(b)).digest()
    return crypto.timingSafeEqual(ha, hb)
}

/**
 * POST /api/email
 * body: { ids: string[], to: string, password: string }
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
export async function postEmail(req, res) {
    if (!config.email.enabled) {
        sendJson(res, 400, { ok: false, code: 'not_configured', message: '还没有配置发件邮箱' })
        return
    }

    let payload
    try {
        payload = JSON.parse((await readRequestBody(req)) || '{}')
    } catch (err) {
        const status = err.statusCode || 400
        sendJson(res, status, {
            ok: false,
            code: status === 413 ? 'too_large' : 'bad_request',
            message: status === 413 ? err.message : '请求格式错误'
        })
        return
    }

    const to = String(payload.to || '').trim()
    const ids = Array.isArray(payload.ids) ? payload.ids : []
    const password = String(payload.password || '')
    const ip = req.socket?.remoteAddress || 'unknown'

    if (isLocked(ip)) {
        sendJson(
            res,
            429,
            { ok: false, code: 'locked', message: '密码错误次数过多 请稍后再试' },
            { 'Retry-After': String(Math.ceil(FAIL_WINDOW_MS / 1000)) }
        )
        return
    }

    if (!sameSecret(password, config.password)) {
        recordFailure(ip)
        sendJson(res, 401, { ok: false, code: 'bad_password', message: '密码错误' })
        return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        sendJson(res, 400, { ok: false, code: 'bad_email', message: '邮箱地址不正确' })
        return
    }
    if (ids.length === 0) {
        sendJson(res, 400, { ok: false, code: 'no_ids', message: '未选择图片' })
        return
    }
    if (ids.length > MAX_ITEMS) {
        sendJson(res, 400, { ok: false, code: 'too_many', message: `一次最多发送 ${MAX_ITEMS} 张` })
        return
    }

    const files = []
    for (const raw of ids) {
        const id = String(raw)
        const abs = resolveById(config.roots, id)
        if (!abs) {
            continue
        }
        try {
            const stat = await fs.stat(abs)
            files.push({ id, abs, name: path.basename(abs), mtime: stat.mtime })
        } catch {
            // 文件被删了 跳过
        }
    }
    if (files.length === 0) {
        sendJson(res, 404, { ok: false, code: 'no_files', message: '文件不存在' })
        return
    }

    let attachments
    let subject
    let text

    try {
        if (files.length <= DIRECT_LIMIT) {
            // 少量图片直接当附件发 每张一个
            const used = new Set()
            attachments = []

            for (const file of files) {
                const content = await fs.readFile(file.abs)

                let name = file.name
                let n = 2
                while (used.has(name)) {
                    name = file.name.replace(/(\.[^.]*)$/, ` (${n})$1`)
                    n += 1
                }
                used.add(name)

                attachments.push({
                    filename: name,
                    content,
                    contentType: contentTypeFor(file.abs)
                })
            }

            subject = `Kura 图片 ${files.length} 张`
            text = `来自 Kura 的图片\n\n共 ${files.length} 张`
        } else {
            const used = new Set()
            const entries = []

            for (const file of files) {
                const data = await fs.readFile(file.abs)

                let name = file.name
                let n = 2
                while (used.has(name)) {
                    name = file.name.replace(/(\.[^.]*)$/, ` (${n})$1`)
                    n += 1
                }
                used.add(name)

                entries.push({ name, data, mtime: file.mtime })
            }

            attachments = [{
                filename: 'kura.zip',
                content: buildZip(entries),
                contentType: 'application/zip'
            }]
            subject = `Kura 图片打包 ${files.length} 张`
            text = `来自 Kura 的图片打包\n\n共 ${files.length} 张`
        }
    } catch (err) {
        console.error('[kura] 读取图片失败:', err.message)
        sendJson(res, 500, { ok: false, code: 'read_failed', message: '读取图片失败' })
        return
    }

    // base64 后体积约为原始的 4/3
    const rawBytes = attachments.reduce((sum, item) => sum + item.content.length, 0)
    const estimated = Math.ceil(rawBytes * 4 / 3) + 4096

    if (estimated > config.email.maxBytes) {
        const limit = Math.round(config.email.maxBytes / 1024 / 1024)
        sendJson(res, 413, {
            ok: false,
            code: 'too_large',
            message: `附件太大 上限 ${limit} MB 可以少选几张`
        })
        return
    }

    const message = buildMime({
        from: config.email.from,
        to,
        subject,
        text,
        attachments
    })

    try {
        await sendMail({
            host: config.email.host,
            port: config.email.port,
            encryption: config.email.encryption,
            user: config.email.user,
            pass: config.email.pass,
            from: config.email.from,
            to,
            message
        })
    } catch (err) {
        console.error('[kura] 发送邮件失败:', err.smtpCode || err.code || '', err.message)
        sendJson(res, 502, { ok: false, code: 'send_failed', message: translateError(err) })
        return
    }

    // 发送成功后清空该来源的错误计数
    failures.delete(ip)
    sendJson(res, 200, { ok: true })
}
