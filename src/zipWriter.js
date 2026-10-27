import { deflateRawSync } from 'node:zlib'

/**
 * ZIP 打包器
 * 依赖 Node 内置 zlib
 */

const CRC_TABLE = (() => {
    const table = new Uint32Array(256)
    for (let n = 0; n < 256; n += 1) {
        let c = n
        for (let k = 0; k < 8; k += 1) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
        }
        table[n] = c >>> 0
    }
    return table
})()

/**
 * CRC-32（ZIP 使用的多项式）
 * @param {Buffer} buffer
 * @returns {number}
 */
export function crc32(buffer) {
    let c = 0xffffffff
    for (let i = 0; i < buffer.length; i += 1) {
        c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8)
    }
    return (c ^ 0xffffffff) >>> 0
}

/**
 * 转成 DOS 日期时间格式
 * @param {Date} date
 */
function toDosDateTime(date) {
    // DOS 时间只能表示 1980 - 2107 超出范围会写坏 16 位字段
    const year = Math.min(2107, Math.max(1980, date.getFullYear()))
    const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2)
    const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
    return { dosTime, dosDate }
}

/** 这些格式已压缩 再 deflate 无收益且阻塞主线程 */
const COMPRESSED_EXT = /\.(png|jpe?g|gif|webp|avif)$/i

/**
 * 生成 ZIP 文件内容
 * @param {Array<{ name: string, data: Buffer, mtime?: Date }>} entries
 * @returns {Buffer}
 */
export function buildZip(entries) {
    const localParts = []
    const centralParts = []
    let offset = 0

    for (const entry of entries) {
        const nameBuf = Buffer.from(entry.name, 'utf8')
        const data = entry.data

        let payload = data
        let method = 0

        if (!COMPRESSED_EXT.test(entry.name)) {
            const deflated = deflateRawSync(data)
            if (deflated.length < data.length) {
                payload = deflated
                method = 8
            }
        }

        const crc = crc32(data)
        const { dosTime, dosDate } = toDosDateTime(entry.mtime || new Date())

        const local = Buffer.alloc(30)
        local.writeUInt32LE(0x04034b50, 0)
        local.writeUInt16LE(20, 4)
        local.writeUInt16LE(0x0800, 6) // 文件名按 UTF-8 处理
        local.writeUInt16LE(method, 8)
        local.writeUInt16LE(dosTime, 10)
        local.writeUInt16LE(dosDate, 12)
        local.writeUInt32LE(crc, 14)
        local.writeUInt32LE(payload.length, 18)
        local.writeUInt32LE(data.length, 22)
        local.writeUInt16LE(nameBuf.length, 26)
        local.writeUInt16LE(0, 28)

        localParts.push(local, nameBuf, payload)

        const central = Buffer.alloc(46)
        central.writeUInt32LE(0x02014b50, 0)
        central.writeUInt16LE(20, 4)
        central.writeUInt16LE(20, 6)
        central.writeUInt16LE(0x0800, 8)
        central.writeUInt16LE(method, 10)
        central.writeUInt16LE(dosTime, 12)
        central.writeUInt16LE(dosDate, 14)
        central.writeUInt32LE(crc, 16)
        central.writeUInt32LE(payload.length, 20)
        central.writeUInt32LE(data.length, 24)
        central.writeUInt16LE(nameBuf.length, 28)
        central.writeUInt16LE(0, 30)
        central.writeUInt16LE(0, 32)
        central.writeUInt16LE(0, 34)
        central.writeUInt16LE(0, 36)
        central.writeUInt32LE(0, 38)
        central.writeUInt32LE(offset, 42)

        centralParts.push(central, nameBuf)
        offset += local.length + nameBuf.length + payload.length
    }

    const centralDir = Buffer.concat(centralParts)
    const end = Buffer.alloc(22)
    end.writeUInt32LE(0x06054b50, 0)
    end.writeUInt16LE(0, 4)
    end.writeUInt16LE(0, 6)
    end.writeUInt16LE(entries.length, 8)
    end.writeUInt16LE(entries.length, 10)
    end.writeUInt32LE(centralDir.length, 12)
    end.writeUInt32LE(offset, 16)
    end.writeUInt16LE(0, 20)

    return Buffer.concat([...localParts, centralDir, end])
}
