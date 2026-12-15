import { parseTimeInput, emailStatus, formatDateTime } from './time.js'

// ── Email row shape (v2) ──────────────────────────────────────────────────────
//   {
//     id:            string
//     email:         string
//     cooldownUntil: number | null    epoch ms; null = LIVE
//     invalidRaw?:   string           unparseable legacy/imported time (needs fixing)
//     order:         number
//     group:         number
//     useCount:      number
//     lastUsedAt:    number | null
//     createdAt:     number
//     updatedAt:     number
//   }

// ── Clipboard ─────────────────────────────────────────────────────────────────
export async function safeCopyToClipboard(text) {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch { /* fall through */ }
  return false
}

// ── Priority groups ───────────────────────────────────────────────────────────
// Groups are assigned during bulk import via separator lines (——————).
// group 1-2 = High Priority, 3-4 = Secondary, 5-6 = System, 7 = Testing, 8+ = Backup

const BACKUP = { label: 'Backup', tw: 'bg-zinc-800 text-zinc-400 border border-zinc-700' }

const GROUP_MAP = {
  1: { label: 'High Priority', tw: 'bg-red-950/70 text-red-400 border border-red-900/60' },
  2: { label: 'High Priority', tw: 'bg-red-950/70 text-red-400 border border-red-900/60' },
  3: { label: 'Secondary',     tw: 'bg-amber-950/70 text-amber-400 border border-amber-900/60' },
  4: { label: 'Secondary',     tw: 'bg-amber-950/70 text-amber-400 border border-amber-900/60' },
  5: { label: 'System',        tw: 'bg-violet-950/70 text-violet-400 border border-violet-900/60' },
  6: { label: 'System',        tw: 'bg-violet-950/70 text-violet-400 border border-violet-900/60' },
  7: { label: 'Testing',       tw: 'bg-blue-950/70 text-blue-400 border border-blue-900/60' },
}

export function getPriorityGroup(group) {
  return GROUP_MAP[group] ?? BACKUP
}

// ── Sorting & enrichment ──────────────────────────────────────────────────────

const STATUS_RANK = { live: 0, invalid: 1, cooldown: 2 }

/** Adds `status` and sorts: live (by group, order) → invalid → cooldown (soonest first). */
export function getEnrichedSorted(emails, now = Date.now()) {
  return emails
    .map(r => ({ ...r, status: emailStatus(r, now) }))
    .sort((a, b) => {
      const ra = STATUS_RANK[a.status], rb = STATUS_RANK[b.status]
      if (ra !== rb) return ra - rb
      if (a.status === 'cooldown') return a.cooldownUntil - b.cooldownUntil
      return (a.group ?? 99) - (b.group ?? 99) || (a.order ?? 0) - (b.order ?? 0)
    })
}

/**
 * The informer's "use next" pick: among live emails, prefer the highest-priority
 * group, then the one rested longest (least recently used), then queue order.
 */
export function pickNextEmail(emails, now = Date.now(), excludeId = null) {
  const live = emails.filter(e => e.id !== excludeId && emailStatus(e, now) === 'live')
  if (!live.length) return null
  return [...live].sort((a, b) =>
    (a.group ?? 99) - (b.group ?? 99) ||
    (a.lastUsedAt ?? 0) - (b.lastUsedAt ?? 0) ||
    (a.order ?? 0) - (b.order ?? 0)
  )[0]
}

/** How many emails will be live at each horizon (ms from now). */
export function liveForecast(emails, now = Date.now(), horizons = [0, 3_600_000, 3 * 3_600_000, 6 * 3_600_000, 12 * 3_600_000, 24 * 3_600_000]) {
  return horizons.map(h => ({
    offset: h,
    count: emails.filter(e => !e.invalidRaw && (e.cooldownUntil == null || e.cooldownUntil <= now + h)).length,
  }))
}

// ── Import parsers ────────────────────────────────────────────────────────────

function newRow({ email, time, order, group, now }) {
  const parsed = parseTimeInput(time, now)
  return {
    id:            crypto.randomUUID(),
    email,
    cooldownUntil: parsed.ok ? parsed.until : null,
    ...(parsed.ok ? {} : { invalidRaw: String(time) }),
    order,
    group,
    useCount:      0,
    lastUsedAt:    null,
    createdAt:     now,
    updatedAt:     now,
  }
}

const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/

/**
 * Parse pasted text, one email per line:
 *   01 - email@domain.com - 3/12/2026, 1:28 PM
 *   email@domain.com - LIVE
 *   email@domain.com
 * Lines of 4+ dashes start a new priority group.
 */
export function parseBulkText(text, now = Date.now()) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  const parsed = []
  let group = 1
  let order = 0

  for (const line of lines) {
    if (/^[–—-]{4,}/.test(line)) { group++; continue }
    const match = line.match(EMAIL_RE)
    if (!match) continue // header or junk line
    const email = match[0]
    const rest  = line.slice(match.index + email.length).replace(/^\s*[-–—]\s*/, '').trim()
    parsed.push(newRow({ email, time: rest || 'LIVE', order: order++, group, now }))
  }
  return parsed
}

/**
 * Parse a JSON backup. Accepts the v2 format ({ version: 2, emails: [...] })
 * and the legacy v1 format (a bare array with string `timestamp`).
 */
export function parseBackupJSON(data, now = Date.now()) {
  const rows = Array.isArray(data) ? data : data?.emails
  if (!Array.isArray(rows)) throw new Error('Backup file has no email list')

  return rows
    .map((row, idx) => {
      const email = String(row?.email ?? '').trim()
      if (!email) return null
      const order = Number.isFinite(row.order) ? row.order : idx
      const group = Number.isFinite(row.group) ? row.group : 1
      if ('cooldownUntil' in row) {
        return {
          ...newRow({ email, time: 'LIVE', order, group, now }),
          cooldownUntil: Number.isFinite(row.cooldownUntil) ? row.cooldownUntil : null,
          ...(row.invalidRaw ? { invalidRaw: String(row.invalidRaw) } : {}),
          useCount:   Number.isFinite(row.useCount) ? row.useCount : 0,
          lastUsedAt: Number.isFinite(row.lastUsedAt) ? row.lastUsedAt : null,
        }
      }
      return newRow({ email, time: row.timestamp ?? 'LIVE', order, group, now })
    })
    .filter(Boolean)
}

/** Convert a legacy v1 row (string timestamp, ISO dates) to v2, keeping its id. */
export function migrateLegacyRow(row, idx, now = Date.now()) {
  const v2 = newRow({
    email: String(row.email ?? ''),
    time:  row.timestamp ?? 'LIVE',
    order: Number.isFinite(row.order) ? row.order : idx,
    group: Number.isFinite(row.group) ? row.group : 1,
    now,
  })
  return { ...v2, id: row.id || v2.id }
}

// ── Export formats ────────────────────────────────────────────────────────────

export function toBackup(emails, currentUsing, now = Date.now()) {
  return {
    app:        'email-cooldown',
    version:    2,
    exportedAt: new Date(now).toISOString(),
    currentUsing,
    emails: emails.map(({ id, email, cooldownUntil, invalidRaw, order, group, useCount, lastUsedAt, createdAt }) => ({
      id, email, cooldownUntil, ...(invalidRaw ? { invalidRaw } : {}),
      order, group, useCount, lastUsedAt, createdAt,
    })),
  }
}

export function toPlainText(emails, now = Date.now()) {
  const sorted = [...emails].sort((a, b) => (a.group ?? 99) - (b.group ?? 99) || (a.order ?? 0) - (b.order ?? 0))
  const out = []
  let lastGroup = sorted[0]?.group
  sorted.forEach((r, i) => {
    if (r.group !== lastGroup) { out.push('——————'); lastGroup = r.group }
    const status = emailStatus(r, now)
    const time = status === 'invalid' ? r.invalidRaw : status === 'live' ? 'LIVE' : formatDateTime(r.cooldownUntil)
    out.push(`${String(i + 1).padStart(2, '0')} - ${r.email} - ${time}`)
  })
  return out.join('\n')
}
