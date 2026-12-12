const ALLOWED_ACTIONS = new Set(['/api/visit', '/api/activate', '/api/stats'])

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
  })
}

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers)
  headers.set('X-Content-Type-Options', 'nosniff')
  headers.set('X-Frame-Options', 'DENY')
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  headers.set('Strict-Transport-Security', 'max-age=31536000')
  return new Response(response.body, { status: response.status, headers })
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

async function bump(env, metric) {
  if (!env.DB) return
  await env.DB.prepare(
    `INSERT INTO daily_stats (day, metric, count)
     VALUES (?, ?, 1)
     ON CONFLICT(day, metric) DO UPDATE SET count = count + 1`
  ).bind(today(), metric).run()
}

function clean(value, limit = 40) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, limit)
}

function authorized(request, env) {
  const header = request.headers.get('authorization') || ''
  return Boolean(env.STATS_TOKEN) && header === `Bearer ${env.STATS_TOKEN}`
}

async function handleVisit(request, env, ctx) {
  if (request.method !== 'POST') return json({ ok: false }, 405)
  const origin = request.headers.get('origin')
  if (origin) {
    try {
      if (new URL(origin).hostname !== new URL(request.url).hostname) {
        return json({ ok: false }, 403)
      }
    } catch {
      return json({ ok: false }, 400)
    }
  }
  ctx.waitUntil(bump(env, 'visits').catch(() => {}))
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
}

async function handleActivate(request, env) {
  if (request.method !== 'POST') return json({ ok: false }, 405)
  if (!env.DB) return json({ ok: false, error: 'stats unavailable' }, 503)

  let body
  try {
    body = await request.json()
  } catch {
    return json({ ok: false, error: 'invalid json' }, 400)
  }

  const installID = clean(body.installId, 36).toLowerCase()
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(installID)) {
    return json({ ok: false, error: 'invalid install id' }, 400)
  }

  const now = new Date().toISOString()
  const result = await env.DB.prepare(
    `INSERT INTO installs (install_id, first_seen, day, version, build, platform, os_version)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(install_id) DO NOTHING`
  ).bind(
    installID,
    now,
    today(),
    clean(body.version, 24),
    clean(body.build, 16),
    clean(body.platform, 24),
    clean(body.osVersion, 32)
  ).run()

  return json({ ok: true, new: Boolean(result.meta && result.meta.changes) })
}

async function handleStats(request, env) {
  if (request.method !== 'GET') return json({ ok: false }, 405)
  if (!env.DB) return json({ ok: false, error: 'stats unavailable' }, 503)
  if (!authorized(request, env)) return json({ ok: false, error: 'unauthorized' }, 401)

  const totals = { visits: 0, downloads: 0, activations: 0 }
  const totalsRows = await env.DB.prepare(
    `SELECT metric, SUM(count) AS total FROM daily_stats GROUP BY metric`
  ).all()
  for (const row of totalsRows.results || []) {
    if (row.metric in totals) totals[row.metric] = Number(row.total) || 0
  }

  const installTotal = await env.DB.prepare('SELECT COUNT(*) AS total FROM installs').first('total')
  totals.activations = Number(installTotal) || 0

  const dayMap = new Map()
  const makeDay = (day) => {
    if (!dayMap.has(day)) dayMap.set(day, { day, visits: 0, downloads: 0, activations: 0 })
    return dayMap.get(day)
  }

  const statRows = await env.DB.prepare(
    `SELECT day, metric, SUM(count) AS count
     FROM daily_stats
     WHERE day >= date('now', '-29 days')
     GROUP BY day, metric`
  ).all()
  for (const row of statRows.results || []) {
    if (row.metric === 'visits' || row.metric === 'downloads') {
      makeDay(row.day)[row.metric] = Number(row.count) || 0
    }
  }

  const installRows = await env.DB.prepare(
    `SELECT day, COUNT(*) AS count
     FROM installs
     WHERE day >= date('now', '-29 days')
     GROUP BY day`
  ).all()
  for (const row of installRows.results || []) {
    makeDay(row.day).activations = Number(row.count) || 0
  }

  const days = []
  for (let offset = 29; offset >= 0; offset -= 1) {
    const date = new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10)
    days.push(dayMap.get(date) || { day: date, visits: 0, downloads: 0, activations: 0 })
  }

  return json({ ok: true, generatedAt: new Date().toISOString(), totals, days })
}

async function handleDownload(request, env, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json({ ok: false }, 405)
  }

  const assetURL = new URL('/downloads/SpeakFun.dmg', new URL(request.url))
  const assetRequest = new Request(assetURL, {
    method: request.method,
    headers: request.headers,
  })
  const asset = await env.ASSETS.fetch(assetRequest)
  if (!asset.ok) return asset

  if (request.method === 'GET' && !request.headers.get('range')) {
    ctx.waitUntil(bump(env, 'downloads').catch(() => {}))
  }

  const headers = new Headers(asset.headers)
  headers.set('Content-Disposition', 'attachment; filename="SpeakFun-2.0.0.dmg"')
  headers.set('Content-Type', 'application/x-apple-diskimage')
  headers.set('Cache-Control', 'no-store')
  headers.set('X-Robots-Tag', 'noindex')
  headers.set('Strict-Transport-Security', 'max-age=31536000')
  return new Response(asset.body, { status: asset.status, headers })
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)

    if (url.protocol === 'http:') {
      return Response.redirect(`https://${url.host}${url.pathname}${url.search}`, 301)
    }

    if (url.pathname === '/api/visit') return handleVisit(request, env, ctx)
    if (url.pathname === '/api/activate') return handleActivate(request, env)
    if (url.pathname === '/api/stats') return handleStats(request, env)
    if (url.pathname === '/download/SpeakFun.dmg' || url.pathname === '/download/SpeakFun-2.0.0.dmg') {
      return handleDownload(request, env, ctx)
    }
    if (url.pathname === '/download/SpeakFun.dmg.sha256') {
      const checksum = new Request(new URL('/downloads/SpeakFun.dmg.sha256', url), request)
      return env.ASSETS.fetch(checksum)
    }

    if (ALLOWED_ACTIONS.has(url.pathname)) return json({ ok: false, error: 'method not allowed' }, 405)

    return withSecurityHeaders(await env.ASSETS.fetch(request))
  },
}
