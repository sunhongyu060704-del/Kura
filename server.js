import http from 'node:http'
import fs from 'node:fs'
import { config } from './src/config.js'
import { getRoute } from './src/routes.js'
import { sendText } from './src/common.js'

const server = http.createServer(async (req, res) => {
    // 自检标记
    res.setHeader('X-Kura', '1')
    // 基础安全响应头
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')

    let urlObj
    try {
        urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
    } catch {
        sendText(res, 400, 'Bad Request')
        return
    }

    try {
        const handler = getRoute(urlObj.pathname, req.method)
        if (!handler) {
            sendText(res, 404, 'Not Found')
            return
        }
        await handler(req, res, urlObj)
    } catch (err) {
        console.error('[kura] 请求处理异常:', err?.stack || err)
        if (!res.headersSent) {
            sendText(res, 500, 'Server Error')
        } else {
            res.destroy()
        }
    }
})

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`[kura] 端口 ${config.port} 已被占用。`)
        process.exit(1)
    }
    console.error('[kura] 服务启动失败:', err.message)
    process.exit(1)
})

/**
 * 启动后自检
 */
function probeSelf() {
    const req = http.get({
        host: '127.0.0.1',
        port: config.port,
        // 用 favicon 探测 不触发首页的目录扫描
        path: '/favicon.ico',
        timeout: 1500,
        headers: { 'User-Agent': 'kura-selfcheck' }
    }, (res) => {
        const isUs = res.headers['x-kura'] === '1'
        res.resume()

        if (!isUs) {
            console.warn('')
            console.warn(`    端口 ${config.port} 被占用。`)
            console.warn('')
        }
    })
    req.on('timeout', () => req.destroy())
    req.on('error', () => {})
}

server.listen(config.port, config.host, () => {
    const hostShown = config.host === '0.0.0.0' || config.host === '::' ? 'localhost' : config.host

    console.log('')
    console.log('  Kura 已启动')
    console.log(`  地址      http://${hostShown}:${config.port}`)
    console.log(`  监听      ${config.host}:${config.port}`)
    console.log(`  公网地址  ${config.publicUrl || '(未设置)'}`)
    console.log(`  信任反代  ${config.trustProxy ? '开启' : '关闭'}`)
    console.log(`  LINE推送  ${config.notify.lineEnabled ? '已启用' : '未配置'}`)
    console.log(`  Webhook   ${config.notify.webhookEnabled ? '已启用' : '未配置'}`)
    console.log('  图片目录')
    for (const dir of config.dirs) {
        const mark = fs.existsSync(dir) ? '' : '   (不存在)'
        console.log(`            ${dir}${mark}`)
    }
    console.log(`  排序      ${config.sort}`)
    console.log(`  配置文件  ${fs.existsSync(config.configPath) ? config.configPath : '(未使用)'}`)
    console.log('')
    probeSelf()
})
