import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const children = []
let shuttingDown = false

function isPortFree(port) {
  return new Promise((resolve) => {
    const tester = createServer()
    tester.once('error', () => resolve(false))
    tester.once('listening', () => {
      tester.close(() => resolve(true))
    })
    tester.listen(port, '0.0.0.0')
  })
}

async function pickPort(start) {
  for (let port = start; port < start + 20; port += 1) {
    if (await isPortFree(port)) return port
  }
  return start
}

function run(command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...options.env },
    shell: process.platform === 'win32',
  })
  children.push(child)
  child.on('exit', (code) => {
    if (!shuttingDown && code !== 0) {
      shutdown(code)
    }
  })
  return child
}

function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    try {
      child.kill('SIGINT')
    } catch {
      continue
    }
  }
  setTimeout(() => process.exit(code), 200)
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

const port = await pickPort(Number(process.env.MOCK_PORT || 8765))

console.log('启动 Mock Mac 服务 + Vite 开发服务器')
console.log(`Mock 端口: ${port}   配对码: ${process.env.MOCK_CODE || '123456'}`)
console.log('手机页面: http://localhost:3000')

run(process.execPath, [join(root, 'scripts', 'mock-mac-server.js')], {
  env: { MOCK_PORT: String(port) },
})
run('npm', ['--prefix', 'frontend', 'run', 'dev'], {
  env: { SPEAKFUN_WS_PORT: String(port) },
})
