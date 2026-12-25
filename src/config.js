import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { parseFlatYaml } from './yaml.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CONFIG_PATH = path.join(ROOT, 'config.yaml')
const EXAMPLE_PATH = path.join(ROOT, 'config.example.yaml')

/**
 * 首次启动时按模板生成 config.yaml
 */
function ensureConfigFile() {
    if (fs.existsSync(CONFIG_PATH) || !fs.existsSync(EXAMPLE_PATH)) {
        return
    }
    try {
        fs.copyFileSync(EXAMPLE_PATH, CONFIG_PATH)
        console.log('[kura] 首次启动 已生成 config.yaml')
    } catch (err) {
        console.warn(`[kura] 生成 config.yaml 失败: ${err.message}`)
    }
}

ensureConfigFile()

const STICKERS_DIR = path.join(ROOT, 'stickers')

/**
 * 默认图片目录不存在时创建
 */
function ensureStickersDir() {
    try {
        fs.mkdirSync(STICKERS_DIR, { recursive: true })
    } catch (err) {
        console.warn(`[kura] 创建 stickers 目录失败: ${err.message}`)
    }
}

ensureStickersDir()

/** 内置默认值 */
const DEFAULTS = {
    dirs: [],
    port: 7788,
    host: '0.0.0.0',
    title: 'Kura',
    logo: '',
    sort: 'mtime-desc',
    mediaCacheSeconds: 3600,
    maxZipItems: 100,
    smtpHost: '',
    smtpPort: 465,
    smtpEncryption: 'ssl',
    smtpUser: '',
    smtpPass: '',
    smtpFrom: '',
    maxEmailMB: 25,
    password: '',
    trustProxy: false,
    publicUrl: '',
    shareSecret: '',
    lineChannelToken: '',
    lineTargetId: '',
    webhookUrl: '',
    webhookSecret: ''
}

const SORT_MODES = ['mtime-desc', 'mtime-asc', 'name-asc', 'name-desc']

/**
 * 解析 --key value / --key=value
 * @param {string[]} argv
 * @returns {Record<string, string | boolean>}
 */
function parseArgs(argv) {
    const out = {}
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i]
        if (!arg.startsWith('--')) {
            continue
        }

        const eq = arg.indexOf('=')
        if (eq !== -1) {
            out[arg.slice(2, eq)] = arg.slice(eq + 1)
            continue
        }

        const key = arg.slice(2)
        const next = argv[i + 1]
        if (next === undefined || next.startsWith('--')) {
            out[key] = true
        } else {
            out[key] = next
            i += 1
        }
    }
    return out
}

/**
 * 读取 config.yaml 出错时使用默认值
 * @returns {Record<string, unknown>}
 */
function readConfigFile() {
    if (!fs.existsSync(CONFIG_PATH)) {
        return {}
    }

    try {
        const { values, errors } = parseFlatYaml(fs.readFileSync(CONFIG_PATH, 'utf8'))
        for (const message of errors) {
            console.warn(`[kura] config.yaml ${message}`)
        }
        return values
    } catch (err) {
        console.warn(`[kura] config.yaml 读取失败 改用默认配置: ${err.message}`)
        return {}
    }
}

/** 只接受非空字符串 数字也当字符串 其余（含 true）视为未设置 */
function str(value) {
    // yaml 里不加引号的纯数字会被解析成 number
    if (typeof value === 'number' && Number.isFinite(value)) {
        return String(value)
    }
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

/**
 * 按优先级取第一个有效值
 * 跳过 undefined / null / 空串 / 布尔 避免空环境变量覆盖配置文件
 * @param {...unknown} values
 * @returns {unknown}
 */
function pick(...values) {
    for (const value of values) {
        if (value === undefined || value === null || value === '') {
            continue
        }
        if (typeof value === 'boolean') {
            continue
        }
        return value
    }
    return undefined
}

/** 解析端口 */
function toPort(value, fallback) {
    const n = Number.parseInt(value, 10)
    return Number.isInteger(n) && n > 0 && n < 65536 ? n : fallback
}

/** 解析正整数 */
function toPositiveInt(value, fallback) {
    const n = Number.parseInt(value, 10)
    return Number.isInteger(n) && n > 0 ? n : fallback
}

/** 解析非负整数 */
function toNonNegativeInt(value, fallback) {
    const n = Number.parseInt(value, 10)
    return Number.isInteger(n) && n >= 0 ? n : fallback
}

/** 解析布尔值 */
function toBool(value, fallback) {
    if (typeof value === 'boolean') {
        return value
    }
    if (typeof value === 'string') {
        const lower = value.trim().toLowerCase()
        if (lower === 'true' || lower === '1' || lower === 'yes') {
            return true
        }
        if (lower === 'false' || lower === '0' || lower === 'no') {
            return false
        }
    }
    return fallback
}

const file = readConfigFile()
const args = parseArgs(process.argv.slice(2))

// 提示未知的键名
const KNOWN_KEYS = new Set(Object.keys(DEFAULTS))
for (const key of Object.keys(file)) {
    if (!KNOWN_KEYS.has(key)) {
        console.warn(`[kura] config.yaml 里的 "${key}" 不是有效配置项 已忽略`)
    }
}

if (file.dirs !== undefined && !Array.isArray(file.dirs)) {
    console.warn('[kura] config.yaml 里的 dirs 应该写成列表 例如:')
    console.warn('         dirs:')
    console.warn('           - D:\\图片')
}

// 优先级：命令行 > 环境变量 > config.yaml > 默认值
const dirArg = str(args.dir)
const envDir = str(process.env.KURA_DIR)

/**
 * 把配置里的目录列表规范化 去掉空值 相对路径按项目根目录解析
 * @param {unknown} value
 * @returns {string[]}
 */
function toPathList(value) {
    if (!Array.isArray(value)) {
        return []
    }
    return value
        .filter((item) => typeof item === 'string' && item.trim() !== '')
        .map((item) => path.resolve(ROOT, item.trim()))
}

// stickers 固定扫描 dirs 作为额外目录
const extraDirs = []
if (dirArg) {
    // 命令行里的相对路径按当前工作目录解析
    extraDirs.push(path.resolve(dirArg))
} else if (envDir) {
    extraDirs.push(path.resolve(envDir))
} else {
    extraDirs.push(...toPathList(file.dirs))
}

// 去重 stickers 固定排第一
const CASE_INSENSITIVE = process.platform === 'win32'
const seenDirs = new Set()
const dirPaths = [STICKERS_DIR, ...extraDirs].filter((dirPath) => {
    const resolved = path.resolve(dirPath)
    // 只有 Windows 的路径才忽略大小写
    const key = CASE_INSENSITIVE ? resolved.toLowerCase() : resolved
    if (seenDirs.has(key)) {
        return false
    }
    seenDirs.add(key)
    return true
})

// 每个目录用文件夹名作为 URL 前缀 重名时追加序号
const usedNames = new Set()
const roots = dirPaths.map((dirPath) => {
    const base = path.basename(dirPath) || 'root'
    let name = base
    let n = 2
    while (usedNames.has(name)) {
        name = `${base}-${n}`
        n += 1
    }
    usedNames.add(name)
    return { name, path: dirPath }
})

const sort = str(args.sort) || str(process.env.KURA_SORT) || str(file.sort) || DEFAULTS.sort
if (!SORT_MODES.includes(sort)) {
    console.warn(`[kura] 未知的排序方式 "${sort}" 已改用 ${DEFAULTS.sort} 可选: ${SORT_MODES.join(' / ')}`)
}

// 发件邮箱 只填 host 和 from 就算启用
const smtpHost = str(args['smtp-host']) || str(process.env.KURA_SMTP_HOST) || str(file.smtpHost) || DEFAULTS.smtpHost
const smtpUser = str(args['smtp-user']) || str(process.env.KURA_SMTP_USER) || str(file.smtpUser) || ''
const smtpFrom = str(args['smtp-from']) || str(process.env.KURA_SMTP_FROM) || str(file.smtpFrom) || smtpUser

const ENCRYPTION_MODES = ['ssl', 'starttls', 'none']

const rawEncryption = (
    str(args['smtp-encryption']) ||
    str(process.env.KURA_SMTP_ENCRYPTION) ||
    str(file.smtpEncryption) ||
    ''
).toLowerCase()

if (rawEncryption && !ENCRYPTION_MODES.includes(rawEncryption)) {
    console.warn(`[kura] 未知的加密方式 "${rawEncryption}" 已改用 ${DEFAULTS.smtpEncryption}`)
}

const smtpEncryption = ENCRYPTION_MODES.includes(rawEncryption)
    ? rawEncryption
    : DEFAULTS.smtpEncryption

// 操作密码 启用邮箱或主动推送时必须设置
const password = str(args.password) || str(process.env.KURA_PASSWORD) || str(file.password) || DEFAULTS.password
const emailConfigured = Boolean(smtpHost && smtpFrom)

if (emailConfigured && !password) {
    console.warn('[kura] password 未设置邮箱发送已关闭')
}

if (emailConfigured && password && smtpEncryption === 'none') {
    console.warn('[kura] smtpEncryption 为 none 账号密码会以明文发送')
}

// 公网与反向代理配置
const trustProxy = toBool(
    args['trust-proxy'],
    toBool(process.env.KURA_TRUST_PROXY, toBool(file.trustProxy, DEFAULTS.trustProxy))
)

const rawPublicUrl = (
    str(args['public-url']) ||
    str(process.env.KURA_PUBLIC_URL) ||
    str(file.publicUrl) ||
    DEFAULTS.publicUrl
).replace(/\/+$/, '')

if (rawPublicUrl && !/^https?:\/\//i.test(rawPublicUrl)) {
    console.warn(`[kura] publicUrl "${rawPublicUrl}" 需要以 http:// 或 https:// 开头 已忽略`)
}
const publicUrl = /^https?:\/\//i.test(rawPublicUrl) ? rawPublicUrl : ''

// 分享签名密钥 留空则启动时随机生成
const configuredShareSecret =
    str(args['share-secret']) ||
    str(process.env.KURA_SHARE_SECRET) ||
    str(file.shareSecret) ||
    DEFAULTS.shareSecret
const shareSecret = configuredShareSecret || crypto.randomBytes(32).toString('hex')

// 主动推送配置
const lineChannelToken =
    str(args['line-token']) ||
    str(process.env.KURA_LINE_TOKEN) ||
    str(file.lineChannelToken) ||
    DEFAULTS.lineChannelToken
const lineTargetId =
    str(args['line-target']) ||
    str(process.env.KURA_LINE_TARGET) ||
    str(file.lineTargetId) ||
    DEFAULTS.lineTargetId
const webhookUrl =
    str(args['webhook-url']) ||
    str(process.env.KURA_WEBHOOK_URL) ||
    str(file.webhookUrl) ||
    DEFAULTS.webhookUrl
const webhookSecret =
    str(args['webhook-secret']) ||
    str(process.env.KURA_WEBHOOK_SECRET) ||
    str(file.webhookSecret) ||
    DEFAULTS.webhookSecret

const lineEnabled = Boolean(lineChannelToken && lineTargetId)
const webhookEnabled = Boolean(webhookUrl)
const hasNotifyChannel = lineEnabled || webhookEnabled

if (hasNotifyChannel && !password) {
    console.warn('[kura] password 未设置 主动推送已关闭')
}

export const config = {
    /** 图片目录列表 */
    dirs: roots.map((root) => root.path),
    /** 目录 → URL 前缀的映射 例如 stickers/ 或 图片/ */
    roots,
    /** 监听端口 */
    port: toPort(pick(args.port, process.env.KURA_PORT, file.port), DEFAULTS.port),
    /** 监听地址 */
    host: str(args.host) || str(process.env.KURA_HOST) || str(file.host) || DEFAULTS.host,
    /** 页面标题 */
    title: (str(args.title) || str(process.env.KURA_TITLE) || str(file.title) || DEFAULTS.title).slice(0, 60),
    /** 自定义 logo 图片地址 */
    logo: str(args.logo) || str(process.env.KURA_LOGO) || str(file.logo) || DEFAULTS.logo,
    /** 排序方式 */
    sort: SORT_MODES.includes(sort) ? sort : DEFAULTS.sort,
    /** /media 的浏览器缓存秒数 */
    mediaCacheSeconds: toNonNegativeInt(
        pick(args.cache, process.env.KURA_CACHE, file.mediaCacheSeconds),
        DEFAULTS.mediaCacheSeconds
    ),
    /** 单次打包上限 */
    maxZipItems: toPositiveInt(
        pick(args['max-zip'], process.env.KURA_MAX_ZIP, file.maxZipItems),
        DEFAULTS.maxZipItems
    ),
    /** 发件邮箱 */
    email: {
        host: smtpHost,
        port: toPort(pick(args['smtp-port'], process.env.KURA_SMTP_PORT, file.smtpPort), DEFAULTS.smtpPort),
        encryption: smtpEncryption,
        user: smtpUser,
        pass: str(args['smtp-pass']) || str(process.env.KURA_SMTP_PASS) || str(file.smtpPass) || '',
        from: smtpFrom,
        maxBytes: toPositiveInt(
            pick(args['max-email'], process.env.KURA_MAX_EMAIL, file.maxEmailMB),
            DEFAULTS.maxEmailMB
        ) * 1024 * 1024,
        enabled: emailConfigured && Boolean(password)
    },
    /** 操作密码 */
    password,
    /** 是否信任本机反代转发的 IP 头 */
    trustProxy,
    /** 公网访问基地址 无末尾斜杠 */
    publicUrl,
    /** HMAC 分享签名密钥 */
    shareSecret,
    /** 是否使用持久化的分享密钥 */
    shareSecretPersistent: Boolean(configuredShareSecret),
    /** 主动推送配置 */
    notify: {
        lineChannelToken,
        lineTargetId,
        lineEnabled,
        webhookUrl,
        webhookSecret,
        webhookEnabled,
        pushEnabled: hasNotifyChannel && Boolean(password)
    },
    /** 前端静态资源目录 */
    publicDir: path.join(ROOT, 'public'),
    /** 项目根目录 */
    root: ROOT,
    /** 配置文件路径 */
    configPath: CONFIG_PATH
}

export { SORT_MODES }
