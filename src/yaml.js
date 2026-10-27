/**
 * 极简 YAML 解析器
 * 支持扁平的 `key: value` 和 `key:` + `- item` 列表
 * 支持：整行注释、行尾注释、单/双引号字符串、整数、true/false、`[]`
 */

/**
 * 去掉行尾注释
 * @param {string} line
 * @returns {string}
 */
function stripComment(line) {
    let quote = null

    for (let i = 0; i < line.length; i += 1) {
        const ch = line[i]

        if (quote) {
            if (ch === quote) {
                quote = null
            }
            continue
        }

        // 只有值开头的引号才算引号 否则 Bob's 会把后面的注释吞掉
        if ((ch === '"' || ch === "'") && (i === 0 || /[\s:]/.test(line[i - 1]))) {
            quote = ch
            continue
        }

        if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
            return line.slice(0, i)
        }
    }

    return line
}

/**
 * 解析单个值
 * @param {string} raw
 * @returns {{ value?: unknown, error?: string }}
 */
function parseScalar(raw) {
    if (raw === '') {
        return { value: '' }
    }

    if (raw === '[]') {
        return { value: [] }
    }

    const first = raw[0]
    if (first === '"' || first === "'") {
        if (raw.length < 2 || raw[raw.length - 1] !== first) {
            return { error: '引号没有闭合' }
        }
        return { value: raw.slice(1, -1) }
    }

    // 纯数字转 number 但前导 0 和超过 15 位的保持字符串
    // 否则 password: 012345 会被读成 12345 长数字还会丢精度
    if (/^-?(?:0|[1-9]\d*)$/.test(raw) && raw.replace(/^-/, '').length <= 15) {
        return { value: Number.parseInt(raw, 10) }
    }
    if (raw === 'true') {
        return { value: true }
    }
    if (raw === 'false') {
        return { value: false }
    }

    return { value: raw }
}

/**
 * 解析 YAML（扁平键值 + 列表）
 * @param {string} text
 * @returns {{ values: Record<string, unknown>, errors: string[] }}
 */
export function parseFlatYaml(text) {
    const values = {}
    const errors = []
    const lines = String(text ?? '').split(/\r?\n/)

    let listKey = null

    lines.forEach((rawLine, index) => {
        const lineNo = index + 1
        const content = stripComment(rawLine)
        const trimmed = content.trim()

        if (trimmed === '') {
            return
        }

        // 列表项
        if (trimmed === '-' || trimmed.startsWith('- ')) {
            if (!listKey) {
                errors.push(`第 ${lineNo} 行：列表项前面缺少 "键:"`)
                return
            }

            const parsed = parseScalar(trimmed.slice(1).trim())
            if (parsed.error) {
                errors.push(`第 ${lineNo} 行：${parsed.error}`)
                return
            }

            values[listKey].push(parsed.value)
            return
        }

        listKey = null

        const indent = (content.match(/^\s*/) || [''])[0].length
        if (indent > 0) {
            errors.push(`第 ${lineNo} 行：暂不支持嵌套，键名要写在最左边`)
            return
        }

        const colon = content.indexOf(':')
        if (colon <= 0) {
            errors.push(`第 ${lineNo} 行：缺少冒号，格式应为 "键: 值"`)
            return
        }

        const key = content.slice(0, colon).trim()
        if (!/^[A-Za-z_][\w-]*$/.test(key)) {
            errors.push(`第 ${lineNo} 行：键名不合法 "${key}"`)
            return
        }

        const rawValue = content.slice(colon + 1).trim()

        if (rawValue === '') {
            values[key] = []
            listKey = key
            return
        }

        const parsed = parseScalar(rawValue)
        if (parsed.error) {
            errors.push(`第 ${lineNo} 行：${parsed.error}`)
            return
        }

        values[key] = parsed.value
    })

    return { values, errors }
}
