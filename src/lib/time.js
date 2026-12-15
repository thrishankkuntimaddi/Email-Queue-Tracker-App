// ── time.js — deterministic cooldown-time parsing & formatting ────────────────
//
// Cooldowns are stored as `cooldownUntil`: epoch milliseconds (number) or null
// (= LIVE). We never hand free-form strings to `new Date(string)` because its
// non-ISO parsing differs between browsers (Safari rejects "3/12/2026, 1:28 PM").
//
// parseTimeInput accepts:
//   ''  | 'LIVE'                          → live (null)
//   '+2h' | '2h 30m' | 'in 90m' | '1d'    → duration from now
//   '3/12/2026, 1:28:16 PM' (US locale)   → absolute local time
//   '3/12/2026 13:28'                     → absolute local time (24h)
//   '2026-03-12T13:28' / ISO w/ offset    → absolute
//   '10:35 PM' | '22:35'                  → next occurrence of that clock time
//
// Every function takes `now` so it is pure and testable.

const UNIT_MS = { d: 86_400_000, h: 3_600_000, m: 60_000, s: 1_000 }
const UNIT_ALIASES = {
  d: 'd', day: 'd', days: 'd',
  h: 'h', hr: 'h', hrs: 'h', hour: 'h', hours: 'h',
  m: 'm', min: 'm', mins: 'm', minute: 'm', minutes: 'm',
  s: 's', sec: 's', secs: 's', second: 's', seconds: 's',
}

function parseDuration(str) {
  let s = str.trim().toLowerCase()
  if (s.startsWith('+')) s = s.slice(1).trim()
  else if (s.startsWith('in ')) s = s.slice(3).trim()
  if (!s) return null
  const re = /(\d+(?:\.\d+)?)\s*([a-z]+)/g
  let total = 0
  let consumed = ''
  let m
  while ((m = re.exec(s)) !== null) {
    const unit = UNIT_ALIASES[m[2]]
    if (!unit) return null
    total += parseFloat(m[1]) * UNIT_MS[unit]
    consumed += m[0]
  }
  // Every non-space character must belong to a number+unit token
  if (consumed.replace(/\s/g, '') !== s.replace(/\s/g, '')) return null
  return total > 0 ? Math.round(total) : null
}

function to24h(hour, ampm) {
  if (!ampm) return hour
  const pm = ampm.toLowerCase() === 'pm'
  if (hour === 12) return pm ? 12 : 0
  return pm ? hour + 12 : hour
}

function validParts(y, mo, d, h, mi, s) {
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && h >= 0 && h <= 23 &&
         mi >= 0 && mi <= 59 && s >= 0 && s <= 59 && y >= 2000 && y <= 2200
}

function buildLocal(y, mo, d, h, mi, s) {
  if (!validParts(y, mo, d, h, mi, s)) return null
  const dt = new Date(y, mo - 1, d, h, mi, s, 0)
  // Reject overflow (e.g. 2/31 rolling into March)
  if (dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null
  return dt.getTime()
}

/** Parse an absolute date/time string. Returns epoch ms or null. */
export function parseAbsolute(str) {
  const s = str.trim()

  // US locale: M/D/YYYY[,] h:mm[:ss] [AM|PM]
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)?$/i)
  if (m) {
    const h = parseInt(m[4], 10)
    if (m[7] && (h < 1 || h > 12)) return null
    return buildLocal(+m[3], +m[1], +m[2], to24h(h, m[7]), +m[5], +(m[6] ?? 0))
  }

  // Date only: M/D/YYYY → midnight local
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) return buildLocal(+m[3], +m[1], +m[2], 0, 0, 0)

  // ISO local (datetime-local input): YYYY-MM-DD[T ]HH:mm[:ss]
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/)
  if (m) return buildLocal(+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] ?? 0))

  // Full ISO with offset / Z — this form is parsed identically everywhere
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
    const t = Date.parse(s)
    return Number.isNaN(t) ? null : t
  }

  return null
}

/** Clock time only → next occurrence (today, or tomorrow if already passed). */
function parseClock(str, now) {
  const m = str.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)?$/i)
  if (!m) return null
  const h = parseInt(m[1], 10)
  if (m[4] && (h < 1 || h > 12)) return null
  const base = new Date(now)
  const t = buildLocal(base.getFullYear(), base.getMonth() + 1, base.getDate(),
                       to24h(h, m[4]), +m[2], +(m[3] ?? 0))
  if (t === null) return null
  return t <= now ? t + UNIT_MS.d : t
}

/**
 * Parse user input for a cooldown.
 * @returns {{ ok: true, until: number|null } | { ok: false, error: string }}
 */
export function parseTimeInput(input, now = Date.now()) {
  const s = String(input ?? '').trim()
  if (!s || s.toUpperCase() === 'LIVE') return { ok: true, until: null }

  const dur = parseDuration(s)
  if (dur !== null) return { ok: true, until: now + dur }

  const abs = parseAbsolute(s)
  if (abs !== null) return { ok: true, until: abs }

  const clock = parseClock(s, now)
  if (clock !== null) return { ok: true, until: clock }

  return { ok: false, error: 'Unrecognised time. Try "2h 30m", "10:35 PM" or "3/17/2026, 10:35 PM".' }
}

// ── Status ────────────────────────────────────────────────────────────────────

/** 'live' | 'cooldown' | 'invalid' */
export function emailStatus(row, now = Date.now()) {
  if (row.invalidRaw) return 'invalid'
  if (row.cooldownUntil == null) return 'live'
  return now >= row.cooldownUntil ? 'live' : 'cooldown'
}

// ── Formatting ────────────────────────────────────────────────────────────────

export function formatRemaining(until, now = Date.now()) {
  if (until == null) return ''
  const diff = until - now
  if (diff <= 0) return 'READY'
  const total = Math.floor(diff / 1000)
  const days = Math.floor(total / 86400)
  const h    = Math.floor((total % 86400) / 3600)
  const m    = Math.floor((total % 3600) / 60)
  const sec  = total % 60
  if (days > 0) return `${days}d ${h}h ${m}m`
  if (h > 0)    return `${h}h ${m}m ${sec}s`
  return `${m}m ${sec}s`
}

/** Short duration label: "2h 5m", "45m", "30s" */
export function formatDuration(ms) {
  if (ms == null || ms < 0) return ''
  const total = Math.round(ms / 1000)
  const d = Math.floor(total / 86400)
  const h = Math.floor((total % 86400) / 3600)
  const m = Math.floor((total % 3600) / 60)
  if (d > 0) return h ? `${d}d ${h}h` : `${d}d`
  if (h > 0) return m ? `${h}h ${m}m` : `${h}h`
  if (m > 0) return `${m}m`
  return `${total}s`
}

export function formatDateTime(ms) {
  if (ms == null) return ''
  return new Date(ms).toLocaleString('en-US', {
    month: 'numeric', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit',
  })
}

/** "Today 10:35 PM" / "Tomorrow 9:00 AM" / "Mar 17, 10:35 PM" */
export function formatRelativeDay(ms, now = Date.now()) {
  if (ms == null) return ''
  const d = new Date(ms)
  const today = new Date(now); today.setHours(0, 0, 0, 0)
  const dayDiff = Math.round((new Date(d).setHours(0, 0, 0, 0) - today.getTime()) / UNIT_MS.d)
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  if (dayDiff === 0)  return `Today ${time}`
  if (dayDiff === 1)  return `Tomorrow ${time}`
  if (dayDiff === -1) return `Yesterday ${time}`
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`
}

export function formatAgo(ms, now = Date.now()) {
  const diff = now - ms
  if (diff < 60_000) return 'just now'
  return `${formatDuration(diff)} ago`
}
