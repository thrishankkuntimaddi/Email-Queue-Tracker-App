import { describe, it, expect } from 'vitest'
import {
  parseTimeInput, parseAbsolute, emailStatus,
  formatRemaining, formatDuration, formatRelativeDay, formatAgo,
} from './time.js'

// Fixed reference point: 2026-03-12 13:00:00 local time
const NOW = new Date(2026, 2, 12, 13, 0, 0).getTime()
const H = 3_600_000
const M = 60_000

describe('parseTimeInput', () => {
  it('treats empty and LIVE as live', () => {
    expect(parseTimeInput('', NOW)).toEqual({ ok: true, until: null })
    expect(parseTimeInput('  live ', NOW)).toEqual({ ok: true, until: null })
    expect(parseTimeInput(null, NOW)).toEqual({ ok: true, until: null })
  })

  it('parses durations', () => {
    expect(parseTimeInput('2h', NOW).until).toBe(NOW + 2 * H)
    expect(parseTimeInput('+2h 30m', NOW).until).toBe(NOW + 2.5 * H)
    expect(parseTimeInput('in 90 minutes', NOW).until).toBe(NOW + 90 * M)
    expect(parseTimeInput('1d', NOW).until).toBe(NOW + 24 * H)
    expect(parseTimeInput('1.5h', NOW).until).toBe(NOW + 1.5 * H)
  })

  it('parses US-locale absolute times (the Safari-breaking format)', () => {
    expect(parseTimeInput('3/12/2026, 1:28:16 PM', NOW).until).toBe(new Date(2026, 2, 12, 13, 28, 16).getTime())
    expect(parseTimeInput('3/17/2026 10:35 PM', NOW).until).toBe(new Date(2026, 2, 17, 22, 35, 0).getTime())
    expect(parseTimeInput('3/12/2026, 12:05 AM', NOW).until).toBe(new Date(2026, 2, 12, 0, 5, 0).getTime())
    expect(parseTimeInput('3/12/2026 13:28', NOW).until).toBe(new Date(2026, 2, 12, 13, 28, 0).getTime())
  })

  it('parses ISO forms', () => {
    expect(parseTimeInput('2026-03-12T13:28', NOW).until).toBe(new Date(2026, 2, 12, 13, 28).getTime())
    expect(parseTimeInput('2026-03-12T13:28:00Z', NOW).until).toBe(Date.UTC(2026, 2, 12, 13, 28))
  })

  it('parses a bare clock time as its next occurrence', () => {
    expect(parseTimeInput('10:35 PM', NOW).until).toBe(new Date(2026, 2, 12, 22, 35).getTime())
    // 9:00 AM already passed today → tomorrow
    expect(parseTimeInput('9:00 AM', NOW).until).toBe(new Date(2026, 2, 13, 9, 0).getTime())
    expect(parseTimeInput('22:35', NOW).until).toBe(new Date(2026, 2, 12, 22, 35).getTime())
  })

  it('rejects garbage and impossible dates', () => {
    for (const bad of ['tomorrow-ish', '2h banana', '13:00 PM', '2/31/2026 1:00 PM', '3/12/2026 25:00', 'abc@x.com']) {
      const r = parseTimeInput(bad, NOW)
      expect(r.ok, bad).toBe(false)
      expect(r.error).toMatch(/Unrecognised/)
    }
  })
})

describe('parseAbsolute', () => {
  it('returns midnight for a date-only value', () => {
    expect(parseAbsolute('3/12/2026')).toBe(new Date(2026, 2, 12).getTime())
  })
  it('returns null for unparseable input', () => {
    expect(parseAbsolute('LIVE')).toBeNull()
  })
})

describe('emailStatus', () => {
  it('classifies rows', () => {
    expect(emailStatus({ cooldownUntil: null }, NOW)).toBe('live')
    expect(emailStatus({ cooldownUntil: NOW - 1 }, NOW)).toBe('live')
    expect(emailStatus({ cooldownUntil: NOW }, NOW)).toBe('live')
    expect(emailStatus({ cooldownUntil: NOW + 1 }, NOW)).toBe('cooldown')
    expect(emailStatus({ cooldownUntil: null, invalidRaw: '??' }, NOW)).toBe('invalid')
  })
})

describe('formatting', () => {
  it('formatRemaining', () => {
    expect(formatRemaining(null, NOW)).toBe('')
    expect(formatRemaining(NOW - 5, NOW)).toBe('READY')
    expect(formatRemaining(NOW + 90_000, NOW)).toBe('1m 30s')
    expect(formatRemaining(NOW + 2 * H + 5 * M + 7_000, NOW)).toBe('2h 5m 7s')
    expect(formatRemaining(NOW + 5 * 24 * H + 7 * H + 32 * M, NOW)).toBe('5d 7h 32m')
  })

  it('formatDuration', () => {
    expect(formatDuration(30_000)).toBe('30s')
    expect(formatDuration(45 * M)).toBe('45m')
    expect(formatDuration(2 * H)).toBe('2h')
    expect(formatDuration(2 * H + 5 * M)).toBe('2h 5m')
    expect(formatDuration(24 * H)).toBe('1d')
    expect(formatDuration(-1)).toBe('')
  })

  it('formatRelativeDay', () => {
    expect(formatRelativeDay(new Date(2026, 2, 12, 22, 35).getTime(), NOW)).toMatch(/^Today 10:35\sPM$/)
    expect(formatRelativeDay(new Date(2026, 2, 13, 9, 0).getTime(), NOW)).toMatch(/^Tomorrow 9:00\sAM$/)
    expect(formatRelativeDay(new Date(2026, 2, 17, 9, 0).getTime(), NOW)).toMatch(/^Mar 17, 9:00\sAM$/)
  })

  it('formatAgo', () => {
    expect(formatAgo(NOW - 10_000, NOW)).toBe('just now')
    expect(formatAgo(NOW - 3 * H, NOW)).toBe('3h ago')
  })
})
