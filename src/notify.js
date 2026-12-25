import path from 'node:path'
import crypto from 'node:crypto'
import { config } from './config.js'
import { resolveById } from './library.js'
import { createShareToken, resolveBaseUrl } from './share.js'
import {
    AUTH_FAIL_WINDOW_MS,
    clearAuthFailures,
    getClientIp,
    isAuthLocked,
    readRequestBody,
    recordAuthFailure,
    sameSecret,
    sendJson
} from './common.js'

/** 单次 HTTP 推送超时时间 单位毫秒 */
const TIMEOUT_MS = 8000

/** 单次主动推送的最大图片数 */
const MAX_PUSH_ITEMS = Math.min(config.maxZipItems, 30)

/** 签名令牌最大长度 避免超长 URL 被 LINE 或接收端拒绝 */
const MAX_TOKEN_LENGTH = 2200

/** 主动推送生成的分享链接有效期 单位分钟 */
const DEFAULT_PUSH_TTL_MINUTES = 24 * 60

/** LINE 支持的图片消息与 Flex 封面扩展名 */
const LINE_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg'])

/**
 * 获取当前已启用的推送渠道列表
 * @returns {string[]}
 */
export function getEnabledChannels() {
    const channels = []
    if (config.notify.lineEnabled) {
        channels.push('line')
    }
    if (config.notify.webhookEnabled) {
        channels.push('webhook')
    }
    return channels
}

/**
 * 是否启用了至少一种推送渠道
 * @returns {boolean}
 */
export function isNotifyEnabled() {
    return getEnabledChannels().length > 0
}

/**
 * 判断是否是可用于 LINE 接口的合法 HTTPS URL
 * @param {string} url
 * @returns {boolean}
 */
function isHttpsUrl(url) {
    return typeof url === 'string' && /^https:\/\//i.test(url) && url.length <= 2000
}

/**
 * 拼装 LINE 消息体
 * 单张 PNG/JPG 公网 HTTPS 且无备注时直发图片消息 其余情况发 Flex 卡片或纯文本
 * @param {{ title: string, text: string, linkUrl?: string, note?: string,
 *           images?: Array<{ name: string, url: string, ext?: string }> }} payload
 * @returns {object}
 */
function buildLineMessage(payload) {
    const title = String(payload.title || 'Kura').slice(0, 60)
    const text = String(payload.text || '').slice(0, 800)
    const images = Array.isArray(payload.images) ? payload.images : []
    const cover = images[0] || null
    const coverExt = cover ? String(cover.ext || path.extname(cover.name || '')).toLowerCase() : ''
    const canShowImage = Boolean(cover && isHttpsUrl(cover.url) && LINE_IMAGE_EXTS.has(coverExt))
    const hasLink = isHttpsUrl(payload.linkUrl || '')

    if (images.length === 1 && canShowImage && !payload.note) {
        return {
            type: 'image',
            originalContentUrl: cover.url,
            previewImageUrl: cover.url
        }
    }

    if (!hasLink && !canShowImage) {
        return {
            type: 'text',
            text: `${title}\n${text}`.slice(0, 4500)
        }
    }

    const bubble = {
        type: 'bubble',
        size: 'kilo',
        body: {
            type: 'box',
            layout: 'vertical',
            spacing: 'sm',
            contents: [
                {
                    type: 'text',
                    text: title,
                    weight: 'bold',
                    size: 'md',
                    wrap: true
                },
                {
                    type: 'text',
                    text: text || '-',
                    size: 'sm',
                    color: '#64748b',
                    wrap: true
                }
            ]
        }
    }

    if (canShowImage) {
        bubble.hero = {
            type: 'image',
            url: cover.url,
            size: 'full',
            aspectRatio: '16:9',
            aspectMode: 'cover'
        }
        if (hasLink) {
            bubble.hero.action = {
                type: 'uri',
                uri: payload.linkUrl
            }
        }
    }

    if (hasLink) {
        bubble.footer = {
            type: 'box',
            layout: 'vertical',
            contents: [
                {
                    type: 'button',
                    style: 'primary',
                    height: 'sm',
                    action: {
                        type: 'uri',
                        label: '打开查看',
                        uri: payload.linkUrl
                    }
                }
            ]
        }
    }

    return {
        type: 'flex',
        altText: `${title} ${text}`.replace(/\s+/g, ' ').trim().slice(0, 380),
        contents: bubble
    }
}

/**
 * 带单次重试的 JSON POST 请求 只在网络错误或 5xx 时重试
 * @param {string} url
 * @param {Record<string, string>} headers
 * @param {string} body
 * @returns {Promise<Response>}
 */
async function postWithRetry(url, headers, body) {
    let lastErr
    for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers,
                body,
                signal: AbortSignal.timeout(TIMEOUT_MS)
            })
            if (res.status >= 500 && attempt === 0) {
                await new Promise((r) => setTimeout(r, 800))
                continue
            }
            return res
        } catch (err) {
            lastErr = err
            if (attempt === 0) {
                await new Promise((r) => setTimeout(r, 800))
                continue
            }
        }
    }
    throw lastErr
}

/**
 * 发送 LINE Messaging API Push 消息
 * @param {object} payload
 * @returns {Promise<{ ok: boolean, status?: number, error?: string }>}
 */
async function sendLine(payload) {
    if (!config.notify.lineEnabled) {
        return { ok: false, error: 'LINE 未配置' }
    }

    const message = buildLineMessage(payload)
    const body = JSON.stringify({
        to: config.notify.lineTargetId,
        messages: [message]
    })

    const res = await postWithRetry(
        'https://api.line.me/v2/bot/message/push',
        {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${config.notify.lineChannelToken}`
        },
        body
    )

    if (res.status === 429) {
        console.warn('[kura] LINE 推送已达当月免费额度上限 429')
        return { ok: false, status: 429, error: 'LINE 当月额度已用完' }
    }

    if (!res.ok) {
        const errText = await res.text().catch(() => '')
        console.warn(`[kura] LINE 推送失败 HTTP ${res.status}: ${errText.slice(0, 200)}`)
        return { ok: false, status: res.status, error: `HTTP ${res.status}` }
    }

    return { ok: true, status: res.status }
}

/**
 * 发送通用 JSON Webhook 若配置了 webhookSecret 则附带 HMAC-SHA256 签名头
 * @param {object} payload
 * @returns {Promise<{ ok: boolean, status?: number, error?: string }>}
 */
async function sendWebhook(payload) {
    if (!config.notify.webhookEnabled) {
        return { ok: false, error: 'Webhook 未配置' }
    }

    const url = config.notify.webhookUrl
    if (!/^https?:\/\//i.test(url)) {
        console.warn('[kura] webhookUrl 必须以 http:// 或 https:// 开头 已跳过')
        return { ok: false, error: 'webhookUrl 无效' }
    }

    const timestamp = String(Math.floor(Date.now() / 1000))
    const images = Array.isArray(payload.images)
        ? payload.images.map((item) => ({ name: item.name, url: item.url }))
        : []

    const body = JSON.stringify({
        source: 'kura',
        event: 'push.images',
        timestamp: Number(timestamp),
        actorIp: payload.actorIp || '',
        title: payload.title,
        text: payload.text,
        note: payload.note || '',
        linkUrl: payload.linkUrl || '',
        images
    })

    const headers = {
        'Content-Type': 'application/json',
        'User-Agent': 'Kura-Webhook/1.0',
        'X-Kura-Event': 'push.images',
        'X-Kura-Timestamp': timestamp
    }

    if (config.notify.webhookSecret) {
        const sig = crypto
            .createHmac('sha256', config.notify.webhookSecret)
            .update(`${timestamp}.${body}`)
            .digest('hex')
        headers['X-Kura-Signature'] = `sha256=${sig}`
    }

    const res = await postWithRetry(url, headers, body)
    if (!res.ok) {
        console.warn(`[kura] Webhook 推送失败 HTTP ${res.status}`)
        return { ok: false, status: res.status, error: `HTTP ${res.status}` }
    }

    return { ok: true, status: res.status }
}

/**
 * 向指定渠道分发消息
 * @param {object} payload
 * @param {string[]} channels
 * @returns {Promise<Record<string, { ok: boolean, status?: number, error?: string }>>}
 */
async function deliver(payload, channels) {
    const tasks = []
    const names = []

    for (const channel of channels) {
        if (channel === 'line' && config.notify.lineEnabled) {
            names.push('line')
            tasks.push(sendLine(payload))
        } else if (channel === 'webhook' && config.notify.webhookEnabled) {
            names.push('webhook')
            tasks.push(sendWebhook(payload))
        }
    }

    const settled = await Promise.allSettled(tasks)
    const results = {}

    settled.forEach((item, index) => {
        const name = names[index]
        if (item.status === 'fulfilled') {
            results[name] = item.value
        } else {
            const msg = item.reason?.message || String(item.reason)
            console.warn(`[kura] ${name} 推送异常:`, msg)
            results[name] = { ok: false, error: msg }
        }
    })

    return results
}

/**
 * POST /api/push
 * body: { ids: string[], password: string, channels?: string[], note?: string }
 * 主动推送选中的图片到 LINE / 通用 Webhook
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
export async function postPush(req, res) {
    if (!config.notify.pushEnabled) {
        sendJson(res, 400, { ok: false, code: 'not_configured', message: '还没有配置推送渠道或操作密码' })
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

    const ip = getClientIp(req, config.trustProxy)
    if (isAuthLocked(ip)) {
        sendJson(
            res,
            429,
            { ok: false, code: 'locked', message: '密码错误次数过多 请稍后再试' },
            { 'Retry-After': String(Math.ceil(AUTH_FAIL_WINDOW_MS / 1000)) }
        )
        return
    }

    const password = String(payload.password || '')
    if (!sameSecret(password, config.password)) {
        recordAuthFailure(ip)
        sendJson(res, 401, { ok: false, code: 'bad_password', message: '密码错误' })
        return
    }

    const rawIds = Array.isArray(payload.ids) ? payload.ids : []
    if (rawIds.length === 0) {
        sendJson(res, 400, { ok: false, code: 'empty', message: '请先选择图片' })
        return
    }

    const uniqueIds = []
    const seen = new Set()
    for (const raw of rawIds) {
        const id = String(raw)
        if (seen.has(id)) {
            continue
        }
        if (resolveById(config.roots, id)) {
            seen.add(id)
            uniqueIds.push(id)
        }
    }

    if (uniqueIds.length === 0) {
        sendJson(res, 404, { ok: false, code: 'no_files', message: '文件不存在' })
        return
    }

    if (uniqueIds.length > MAX_PUSH_ITEMS) {
        sendJson(res, 400, {
            ok: false,
            code: 'too_many',
            message: `单次推送最多支持 ${MAX_PUSH_ITEMS} 张`
        })
        return
    }

    const enabled = getEnabledChannels()
    const requested = Array.isArray(payload.channels) && payload.channels.length > 0
        ? payload.channels.map(String)
        : enabled
    const selected = [...new Set(requested.filter((ch) => enabled.includes(ch)))]

    if (selected.length === 0) {
        sendJson(res, 400, { ok: false, code: 'no_channels', message: '请至少选择一个推送渠道' })
        return
    }

    const { token } = createShareToken(uniqueIds, DEFAULT_PUSH_TTL_MINUTES)
    if (token.length > MAX_TOKEN_LENGTH) {
        sendJson(res, 400, {
            ok: false,
            code: 'too_long',
            message: '选中文件路径过长 请减少图片数量后重试'
        })
        return
    }

    const baseUrl = resolveBaseUrl(req)
    const encodedToken = encodeURIComponent(token)
    const linkUrl = `${baseUrl}/s?t=${encodedToken}`
    const images = uniqueIds.map((id, i) => ({
        name: path.basename(id),
        url: `${baseUrl}/api/share/media?t=${encodedToken}&i=${i}`,
        ext: path.extname(id).toLowerCase()
    }))

    const note = String(payload.note || '').trim().slice(0, 200)
    const lines = [
        uniqueIds.length === 1 ? images[0].name : `共 ${uniqueIds.length} 张图片`
    ]
    if (note) {
        lines.push(`备注 ${note}`)
    }
    lines.push('链接 24 小时内有效')

    const results = await deliver({
        title: `${config.title} · 推送图片`,
        text: lines.join('\n'),
        note,
        actorIp: ip,
        linkUrl,
        images
    }, selected)

    const entries = Object.entries(results)
    const okList = entries.filter(([, item]) => item.ok).map(([name]) => name)
    const failList = entries.filter(([, item]) => !item.ok).map(([name]) => name)

    if (okList.length === 0) {
        sendJson(res, 502, {
            ok: false,
            code: 'push_failed',
            message: '推送失败 请检查配置或网络',
            results
        })
        return
    }

    clearAuthFailures(ip)
    sendJson(res, 200, {
        ok: true,
        linkUrl,
        results,
        okChannels: okList,
        failedChannels: failList
    })
}
