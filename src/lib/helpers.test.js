import { describe, it, expect } from 'vitest'
import {
  getEnrichedSorted, pickNextEmail, liveForecast,
  parseBulkText, parseBackupJSON, migrateLegacyRow,
  toBackup, toPlainText, getPriorityGroup,
} from './helpers.js'

const NOW = new Date(2026, 2, 12, 13, 0, 0).getTime()
const H = 3_600_000

const row = (id, extra = {}) => ({
  id, email: `${id}@x.com`, cooldownUntil: null, order: 0, group: 1,
  useCount: 0, lastUsedAt: null, createdAt: NOW, updatedAt: NOW, ...extra,
})

describe('getEnrichedSorted', () => {
  it('orders live (by group, order) → invalid → cooldown (soonest first)', () => {
    const rows = [
      row('c2', { cooldownUntil: NOW + 5 * H }),
      row('l2', { group: 2, order: 0 }),
      row('bad', { invalidRaw: '??' }),
      row('c1', { cooldownUntil: NOW + 1 * H }),
      row('l1b', { group: 1, order: 3 }),
      row('l1a', { group: 1, order: 1 }),
      row('expired', { cooldownUntil: NOW - H, group: 3 }),
    ]
    const sorted = getEnrichedSorted(rows, NOW)
    expect(sorted.map(r => r.id)).toEqual(['l1a', 'l1b', 'l2', 'expired', 'bad', 'c1', 'c2'])
    expect(sorted.find(r => r.id === 'expired').status).toBe('live')
  })

  it('does not mutate its input', () => {
    const rows = [row('b', { order: 2 }), row('a', { order: 1 })]
    getEnrichedSorted(rows, NOW)
    expect(rows.map(r => r.id)).toEqual(['b', 'a'])
    expect(rows[0].status).toBeUndefined()
  })
})

describe('pickNextEmail', () => {
  it('prefers highest-priority group, then least recently used', () => {
    const rows = [
      row('g2', { group: 2 }),
      row('recent', { group: 1, lastUsedAt: NOW - H }),
      row('rested', { group: 1, lastUsedAt: NOW - 10 * H }),
      row('cooling', { group: 1, cooldownUntil: NOW + H }),
    ]
    expect(pickNextEmail(rows, NOW).id).toBe('rested')
    expect(pickNextEmail(rows, NOW, 'rested').id).toBe('recent')
  })
  it('returns null when nothing is live', () => {
    expect(pickNextEmail([row('a', { cooldownUntil: NOW + H })], NOW)).toBeNull()
  })
})

describe('liveForecast', () => {
  it('counts emails live at each horizon, ignoring invalid rows', () => {
    const rows = [
      row('a'),
      row('b', { cooldownUntil: NOW + 30 * 60_000 }),
      row('c', { cooldownUntil: NOW + 5 * H }),
      row('d', { invalidRaw: 'x' }),
    ]
    expect(liveForecast(rows, NOW, [0, H, 6 * H]).map(f => f.count)).toEqual([1, 2, 3])
  })
})

describe('parseBulkText', () => {
  it('parses lines, groups, LIVE and bad times', () => {
    const text = [
      'My queue',                                  // header, ignored
      '01 - a@x.com - 3/12/2026, 1:28:16 PM',
      '02 - b@x.com - LIVE',
      'c@x.com',
      '——————',
      '03 - d@x.com - sometime',
      '04 - e@x.com - 2h',
    ].join('\n')
    const rows = parseBulkText(text, NOW)
    expect(rows.map(r => r.email)).toEqual(['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com', 'e@x.com'])
    expect(rows.map(r => r.group)).toEqual([1, 1, 1, 2, 2])
    expect(rows.map(r => r.order)).toEqual([0, 1, 2, 3, 4])
    expect(rows[0].cooldownUntil).toBe(new Date(2026, 2, 12, 13, 28, 16).getTime())
    expect(rows[1].cooldownUntil).toBeNull()
    expect(rows[2].cooldownUntil).toBeNull()
    expect(rows[3].invalidRaw).toBe('sometime')
    expect(rows[3].cooldownUntil).toBeNull()
    expect(rows[4].cooldownUntil).toBe(NOW + 2 * H)
    expect(new Set(rows.map(r => r.id)).size).toBe(5)
  })
})

describe('parseBackupJSON', () => {
  it('reads the legacy v1 array format', () => {
    const rows = parseBackupJSON([
      { email: 'a@x.com', timestamp: '3/12/2026, 2:00 PM', order: 0, group: 2 },
      { email: 'b@x.com', timestamp: 'LIVE', order: 1 },
      { email: '' },
    ], NOW)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ email: 'a@x.com', group: 2, cooldownUntil: new Date(2026, 2, 12, 14).getTime() })
    expect(rows[1]).toMatchObject({ email: 'b@x.com', group: 1, cooldownUntil: null })
  })

  it('round-trips the v2 format produced by toBackup', () => {
    const original = [
      row('a', { cooldownUntil: NOW + H, useCount: 3, lastUsedAt: NOW - H, group: 2, order: 4 }),
      row('b', { invalidRaw: 'junk' }),
    ]
    const json = JSON.parse(JSON.stringify(toBackup(original, 'a', NOW)))
    expect(json.version).toBe(2)
    expect(json.currentUsing).toBe('a')
    const back = parseBackupJSON(json, NOW)
    expect(back[0]).toMatchObject({ email: 'a@x.com', cooldownUntil: NOW + H, useCount: 3, lastUsedAt: NOW - H, group: 2, order: 4 })
    expect(back[1]).toMatchObject({ email: 'b@x.com', invalidRaw: 'junk', cooldownUntil: null })
  })

  it('throws on a file with no email list', () => {
    expect(() => parseBackupJSON({ foo: 1 }, NOW)).toThrow(/no email list/)
  })
})

describe('migrateLegacyRow', () => {
  it('keeps the legacy id and converts the timestamp', () => {
    const r = migrateLegacyRow({ id: 'keep-me', email: 'a@x.com', timestamp: '3/12/2026, 2:00 PM', order: 7, group: 3 }, 0, NOW)
    expect(r).toMatchObject({ id: 'keep-me', email: 'a@x.com', order: 7, group: 3, cooldownUntil: new Date(2026, 2, 12, 14).getTime() })
  })
  it('handles legacy ISO timestamps', () => {
    const iso = new Date(2026, 2, 12, 15, 0).toISOString()
    expect(migrateLegacyRow({ email: 'a@x.com', timestamp: iso }, 2, NOW).cooldownUntil)
      .toBe(new Date(2026, 2, 12, 15, 0).getTime())
  })
})

describe('toPlainText', () => {
  it('re-imports to the same queue', () => {
    const rows = [
      row('a', { group: 1, order: 0 }),
      row('b', { group: 1, order: 1, cooldownUntil: new Date(2026, 2, 12, 15, 0, 0).getTime() }),
      row('c', { group: 2, order: 2 }),
    ]
    const text = toPlainText(rows, NOW)
    expect(text.split('\n')).toHaveLength(4) // 3 rows + one group divider
    const back = parseBulkText(text, NOW)
    expect(back.map(r => [r.email, r.group, r.cooldownUntil])).toEqual([
      ['a@x.com', 1, null],
      ['b@x.com', 1, new Date(2026, 2, 12, 15, 0, 0).getTime()],
      ['c@x.com', 2, null],
    ])
  })
})

describe('getPriorityGroup', () => {
  it('maps groups to labels with a Backup fallback', () => {
    expect(getPriorityGroup(1).label).toBe('High Priority')
    expect(getPriorityGroup(7).label).toBe('Testing')
    expect(getPriorityGroup(42).label).toBe('Backup')
    expect(getPriorityGroup(undefined).label).toBe('Backup')
  })
})
