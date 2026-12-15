import { useState } from 'react'
import { Zap, X } from 'lucide-react'
import { parseTimeInput, formatRelativeDay, formatDuration } from '../lib/time.js'
import { useToast } from '../context/toast.jsx'

// ── CurrentlyUsingBar ─────────────────────────────────────────────────────────
// Shows the email flagged as "currently using" and takes the cooldown the
// platform reported. Input is parsed with parseTimeInput, so "2h 30m",
// "10:35 PM" and "3/17/2026, 10:35 PM" all work, and a preview is shown
// before confirming.
//
// Keyed on currentUsing so the typed input resets whenever the selection
// changes — including when another device finishes or clears it.
export default function CurrentlyUsingBar(props) {
  return <Bar key={props.currentUsing ?? 'idle'} {...props} />
}

function Bar({ emails, currentUsing, now, confirmUse, clearCurrentUsing, hideWhenIdle = false }) {
  const toast = useToast()
  const [input, setInput] = useState('')
  const row = emails.find(e => e.id === currentUsing) ?? null

  if (hideWhenIdle && !row) return null

  const trimmed = input.trim()
  const parsed  = trimmed ? parseTimeInput(trimmed, now) : null

  const handleConfirm = () => {
    if (!row || !trimmed) return
    const res = parseTimeInput(trimmed)
    if (!res.ok) { toast.error(res.error); return }
    confirmUse(row.id, res.until)
    toast.success(res.until == null
      ? `${row.email} marked LIVE`
      : `${row.email} cooling down until ${formatRelativeDay(res.until)}`)
    setInput('')
  }

  const handleClear = () => { clearCurrentUsing(); setInput('') }

  return (
    <div className={`rounded-xl border px-4 py-3 space-y-2 ${
      row ? 'bg-indigo-950/30 border-indigo-800/50' : 'bg-zinc-900 border-zinc-800'
    }`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-1.5 text-sm font-semibold shrink-0 text-indigo-400">
          <Zap className="w-4 h-4" /> Currently Using
        </span>

        <div className={`flex-1 min-w-[160px] text-sm px-3 py-1.5 rounded-lg border truncate font-medium ${
          row ? 'bg-zinc-900 border-zinc-700 text-zinc-100' : 'bg-zinc-900/50 border-zinc-800 text-zinc-600'
        }`}>
          {row ? row.email : 'Click Use on a ready email…'}
        </div>

        <input
          type="text"
          placeholder='Cooldown — "2h 30m", "10:35 PM" or "3/17/2026, 10:35 PM"'
          value={input}
          onChange={e => setInput(e.target.value)}
          disabled={!row}
          onKeyDown={e => { if (e.key === 'Enter') handleConfirm(); if (e.key === 'Escape') setInput('') }}
          className="flex-1 min-w-[220px] bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition"
        />

        <button
          onClick={handleConfirm}
          disabled={!row || !trimmed || (parsed && !parsed.ok)}
          className="shrink-0 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Done
        </button>

        <button
          onClick={handleClear}
          disabled={!row}
          aria-label="Clear current selection"
          className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg border border-zinc-700 text-zinc-500 hover:text-zinc-300 hover:border-zinc-600 transition disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {parsed && (
        <p className={`text-xs pl-1 ${parsed.ok ? 'text-zinc-500' : 'text-red-400'}`}>
          {!parsed.ok
            ? parsed.error
            : parsed.until == null
              ? 'Will be marked LIVE'
              : `Unlocks ${formatRelativeDay(parsed.until, now)} · in ${formatDuration(parsed.until - now)}`}
        </p>
      )}
    </div>
  )
}
