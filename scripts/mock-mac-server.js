import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const DIST = join(ROOT, 'frontend', 'dist')
const BASE_PORT = Number(process.env.MOCK_PORT || 8765)
const CODE = String(process.env.MOCK_CODE || '123456')
const PLATFORM = String(process.env.MOCK_PLATFORM || 'macOS')
const startedAt = Date.now()
let PORT = BASE_PORT

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
}

const stats = { connections: 0, moves: 0, scrolls: 0, messages: 0 }
const events = []
let nextClientId = 0
let textFocused = false
const clients = new Map()

function record(event) {
  events.push({ ...event, at: Date.now() })
  if (events.length > 300) events.shift()
}

function logEvent(client, message) {
  if (message.type === 'move') {
    stats.moves += 1
    return
  }
  if (message.type === 'scroll') {
    stats.scrolls += 1
    return
  }
  record({ device: client.name, message })
  const preview =
    message.type === 'text'
      ? `${message.type} ${JSON.stringify(message.text.slice(0, 40))}`
      : message.type === 'key'
        ? `${message.type} ${message.name} [${message.mods?.join(',') || ''}]`
        : message.type
  console.log(`[input] ${client.name || '未配对'} · ${preview}`)
}

function send(ws, payload) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload))
  }
}

function broadcastStatus() {
  for (const ws of clients.keys()) {
    send(ws, { type: 'status', deviceCount: clients.size })
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`)

  if (url.pathname === '/__log') {
    response.writeHead(200, { 'Content-Type': 'application/json' })
    response.end(
      JSON.stringify({
        port: PORT,
        code: CODE,
        uptimeMs: Date.now() - startedAt,
        textFocused,
        stats,
        devices: [...clients.values()].map((client) => ({ id: client.id, name: client.name })),
        events,
      }),
    )
    return
  }

  if (url.pathname === '/__focus') {
    textFocused = ['1', 'true', 'on'].includes(url.searchParams.get('on') || '')
    for (const ws of clients.keys()) {
      send(ws, { type: 'textFocus', focused: textFocused })
    }
    record({ device: 'mock', message: { type: 'textFocus', focused: textFocused } })
    response.writeHead(200, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ ok: true, focused: textFocused }))
    return
  }

  if (url.pathname === '/__reset') {
    events.length = 0
    stats.moves = 0
    stats.scrolls = 0
    stats.messages = 0
    response.writeHead(200, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ ok: true }))
    return
  }

  if (!existsSync(DIST)) {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    response.end(
      '<!doctype html><meta name="viewport" content="width=device-width"><body style="font-family:system-ui;padding:40px;background:#F7F0E4;color:#2B2622"><h1>前端还没构建</h1><p>先运行 <code>npm run web:build</code>，或者用 <code>npm run dev</code> 配合 Vite 预览。</p></body>',
    )
    return
  }

  let pathname = decodeURIComponent(url.pathname)
  if (pathname === '/') pathname = '/index.html'
  const target = normalize(join(DIST, pathname))
  if (!target.startsWith(DIST)) {
    response.writeHead(403)
    response.end('Forbidden')
    return
  }

  let filePath = target
  try {
    const info = await stat(filePath)
    if (info.isDirectory()) filePath = join(filePath, 'index.html')
    const data = await readFile(filePath)
    response.writeHead(200, {
      'Content-Type': MIME[extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    })
    response.end(data)
  } catch {
    if (extname(pathname)) {
      response.writeHead(404)
      response.end('Not found')
      return
    }
    try {
      const data = await readFile(join(DIST, 'index.html'))
      response.writeHead(200, { 'Content-Type': MIME['.html'] })
      response.end(data)
    } catch {
      response.writeHead(404)
      response.end('Not found')
    }
  }
})

const wss = new WebSocketServer({ server })

wss.on('connection', (ws) => {
  const client = { id: ++nextClientId, name: '', paired: false }
  stats.connections += 1

  ws.on('message', (raw) => {
    stats.messages += 1
    let message
    try {
      message = JSON.parse(raw.toString())
    } catch {
      send(ws, { type: 'error', message: '消息不是合法 JSON', code: 'invalidMessage' })
      return
    }

    if (message.type === 'hello') {
      if (String(message.code) !== CODE) {
        send(ws, { type: 'error', message: `配对码不正确，Mock 配对码是 ${CODE}`, code: 'invalidCode' })
        send(ws, { type: 'hello', ok: false, error: '配对码不正确', errorCode: 'invalidCode', platform: 'macOS' })
        ws.close(4001, 'invalid code')
        return
      }
      client.name = String(message.name || '手机').slice(0, 40)
      client.paired = true
      clients.set(ws, client)
      send(ws, {
        type: 'hello',
        ok: true,
        serverName: 'MacBook Pro (Mock)',
        deviceCount: clients.size,
        platform: PLATFORM,
      })
      send(ws, { type: 'textFocus', focused: textFocused })
      broadcastStatus()
      record({ device: client.name, message: { type: 'hello', code: '***' } })
      console.log(`[pair] ${client.name} 已连接（共 ${clients.size} 台）`)
      return
    }

    if (!client.paired) {
      send(ws, { type: 'error', message: '请先发送 hello 配对', code: 'notPaired' })
      return
    }

    if (message.type === 'ping') {
      send(ws, { type: 'pong', t: message.t })
      return
    }

    logEvent(client, message)
    send(ws, { type: 'ack', input: message.type })
  })

  ws.on('close', () => {
    if (clients.has(ws)) {
      console.log(`[pair] ${client.name} 已断开（剩余 ${clients.size - 1} 台）`)
      clients.delete(ws)
      broadcastStatus()
    }
  })
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE' && PORT < BASE_PORT + 9) {
    PORT += 1
    console.log(`端口被占用，尝试 ${PORT}…`)
    server.listen(PORT, '0.0.0.0')
    return
  }
  console.error(error)
  process.exit(1)
})

server.listen(PORT, '0.0.0.0', () => {
  console.log('SpeakFun Mock Mac 服务已启动')
  console.log(`  配对码: ${CODE}`)
  console.log(`  页面:   http://localhost:${PORT}`)
  console.log(`  WS:     ws://localhost:${PORT}/ws`)
  if (!existsSync(DIST)) {
    console.log('  提示: frontend/dist 不存在，先运行 npm run web:build；开发时可用 npm run dev')
  }
})
