import net from 'node:net'
import tls from 'node:tls'

const TIMEOUT_MS = 30000

/**
 * 按行读取 SMTP 响应
 * @param {net.Socket} socket
 * @returns {() => Promise<{ code: number, text: string }>}
 */
function createReader(socket) {
    let buffer = ''
    let pending = null

    const flush = () => {
        if (!pending) {
            return
        }

        const lines = buffer.split('\r\n')
        // 最后一个元素可能是不完整的行 留到下一次
        for (let i = 0; i < lines.length - 1; i += 1) {
            // 有的服务器只回 "250" 不带空格和说明
            if (/^\d{3}(?: |$)/.test(lines[i])) {
                const end = i + 1
                const text = lines.slice(0, end).join('\n')
                buffer = lines.slice(end).join('\r\n')

                const resolve = pending.resolve
                pending = null
                resolve({ code: Number(lines[i].slice(0, 3)), text })
                return
            }
        }
    }

    socket.on('data', (chunk) => {
        buffer += chunk.toString('utf8')
        flush()
    })

    socket.on('error', (err) => {
        if (pending) {
            const reject = pending.reject
            pending = null
            reject(err)
        }
    })

    // 服务器正常断开只触发 close 不处理会一直挂起
    socket.on('close', () => {
        if (pending) {
            const reject = pending.reject
            pending = null
            reject(new Error('与邮件服务器的连接已断开'))
        }
    })

    return () => new Promise((resolve, reject) => {
        pending = { resolve, reject }
        flush()
    })
}

/**
 * 建立连接
 * @param {{ host: string, port: number, encryption: string }} options
 * @returns {Promise<{ socket: net.Socket, read: () => Promise<{ code: number, text: string }> }>}
 */
function open(options) {
    return new Promise((resolve, reject) => {
        const { host, port, encryption } = options
        const useTls = encryption === 'ssl'
        const socket = useTls
            ? tls.connect({ host, port, servername: host })
            : net.connect({ host, port })

        // 先挂监听再等连接
        const read = createReader(socket)

        const fail = (err) => {
            socket.destroy()
            reject(err)
        }

        socket.setTimeout(TIMEOUT_MS, () => {
            socket.destroy(new Error('邮件服务器响应超时'))
        })
        socket.once('error', fail)
        socket.once(useTls ? 'secureConnect' : 'connect', () => {
            socket.removeListener('error', fail)
            resolve({ socket, read })
        })
    })
}

/**
 * 把明文连接升级成 TLS
 * @param {net.Socket} socket
 * @param {string} host
 * @returns {Promise<net.Socket>}
 */
function upgrade(socket, host) {
    return new Promise((resolve, reject) => {
        // 旧连接上的监听器要摘掉 否则密文会继续往旧 buffer 里堆
        socket.removeAllListeners('data')
        socket.removeAllListeners('error')
        // 必须保留一个空监听 否则底层 socket 销毁时未捕获的 error 会退出进程
        socket.on('error', () => {})

        const secured = tls.connect({ socket, servername: host }, () => resolve(secured))
        secured.once('error', reject)
    })
}

/**
 * 逐行发送命令并等待响应
 */
class SmtpClient {
    constructor(socket, read) {
        this.socket = socket
        this.read = read
    }

    write(line) {
        this.socket.write(line + '\r\n')
    }

    /**
     * @param {string | null} line 传 null 表示只等响应
     * @param {number[]} [okCodes]
     */
    async cmd(line, okCodes) {
        if (line !== null) {
            this.write(line)
        }

        const res = await this.read()

        if (okCodes && !okCodes.includes(res.code)) {
            const err = new Error(res.text)
            err.smtpCode = res.code
            throw err
        }
        return res
    }
}

/**
 * 按能力选择 AUTH LOGIN 或 AUTH PLAIN
 * @param {SmtpClient} client
 * @param {string} capabilities
 * @param {string} user
 * @param {string} pass
 */
async function authenticate(client, capabilities, user, pass) {
    const b64 = (text) => Buffer.from(text).toString('base64')

    if (/AUTH[^\n]*\bLOGIN\b/i.test(capabilities)) {
        await client.cmd('AUTH LOGIN', [334])
        await client.cmd(b64(user), [334])
        await client.cmd(b64(pass), [235])
        return
    }

    await client.cmd(`AUTH PLAIN ${b64(`\0${user}\0${pass}`)}`, [235])
}

/**
 * 行首的 . 需要转义成 ..
 * @param {string} message
 * @returns {string}
 */
function dotStuff(message) {
    return message.replace(/^\./gm, '..')
}

/**
 * 发送一封邮件
 * @param {{ host: string, port: number, encryption: string, user?: string, pass?: string,
 *           from: string, to: string, message: string }} options
 */
export async function sendMail(options) {
    const { host, port, encryption, user, pass, from, to, message } = options

    let { socket, read } = await open({ host, port, encryption })
    let client = new SmtpClient(socket, read)

    try {
        await client.cmd(null, [220])

        let greeting = await client.cmd('EHLO kura', [250])

        if (encryption === 'starttls') {
            if (!/STARTTLS/i.test(greeting.text)) {
                throw new Error('服务器不支持 STARTTLS 把 smtpEncryption 改成 ssl 或 none 试试')
            }
            await client.cmd('STARTTLS', [220])
            socket = await upgrade(socket, host)
            client = new SmtpClient(socket, createReader(socket))
            greeting = await client.cmd('EHLO kura', [250])
        }

        if (user && pass) {
            await authenticate(client, greeting.text, user, pass)
        }

        await client.cmd(`MAIL FROM:<${from}>`, [250])
        await client.cmd(`RCPT TO:<${to}>`, [250, 251])
        await client.cmd('DATA', [354])

        client.write(dotStuff(message))
        await client.cmd('.', [250])

        await client.cmd('QUIT', [221])
    } finally {
        socket.destroy()
    }
}
