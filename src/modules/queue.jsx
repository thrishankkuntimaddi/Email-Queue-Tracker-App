import { useState, useMemo } from 'react'
import { X, Search, Upload, Pencil, Check, Mail, AlertTriangle } from 'lucide-react'
import { getEnrichedSorted, getPriorityGroup } from '../lib/helpers.js'
import { parseTimeInput, formatRemaining, formatDateTime } from '../lib/time.js'
import { useToast } from '../context/toast.jsx'
import CurrentlyUsingBar from '../components/CurrentlyUsingBar.jsx'
import ImportPanel from '../components/ImportPanel.jsx'

// ── Small presentational pieces ───────────────────────────────────────────────
function StatusBadge({ row, now, small }) {
  const size = small ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
  if (row.status === 'live') {
    return <span className={`inline-flex items-center rounded-full font-bold bg-indigo-500/10 border border-indigo-900/50 text-indigo-300 ${size}`}>LIVE</span>
  }
  if (row.status === 'invalid') {
    return (
      <span title={`Unreadable time: "${row.invalidRaw}" — click the pencil to fix`}
        className={`inline-flex items-center gap-1 rounded-full font-bold bg-red-950/50 border border-red-900/60 text-red-400 ${size}`}>
        <AlertTriangle className="w-2.5 h-2.5" /> FIX TIME
      </span>
    )
  }
  return <span className={`font-mono font-semibold text-violet-400 ${small ? 'text-[10px]' : 'text-xs'}`}>{formatRemaining(row.cooldownUntil, now)}</span>
}

function PriorityBadge({ group, small }) {
  const p = getPriorityGroup(group)
  return (
    <span className={`inline-flex items-center rounded-full font-semibold whitespace-nowrap ${small ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'} ${p.tw}`}>
      {p.label}
    </span>
  )
}

// ── QueueModule ────────────────────────────────────────────────────────────────
// Desktop → table layout   Mobile → card layout
export default function QueueModule({
  emails,
  currentUsing,
  now,
  importEmails,
  selectEmail,
  setCooldown,
  deleteEmail,
  confirmUse,
  clearCurrentUsing,
  showImport,
  setShowImport,
}) {
  const toast = useToast()
  const [searchQuery,  setSearchQuery]  = useState('')
  const [editingRowId, setEditingRowId] = useState(null)
  const [editingTime,  setEditingTime]  = useState('')

  const sorted = useMemo(() => getEnrichedSorted(emails, now), [emails, now])

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return sorted
    return sorted.filter(r => r.email.toLowerCase().includes(q))
  }, [sorted, searchQuery])

  // A row "just unlocked" if its cooldown ended in the last 2.5s → flash it
  const justUnlocked = row => row.status === 'live' && row.cooldownUntil != null && now - row.cooldownUntil < 2500

  // ── Inline edit ───────────────────────────────────────────────────────────────
  const startEdit = row => {
    setEditingRowId(row.id)
    setEditingTime(
      row.status === 'invalid' ? row.invalidRaw
        : row.cooldownUntil != null && row.status === 'cooldown' ? formatDateTime(row.cooldownUntil)
        : '',
    )
  }
  const cancelEdit = () => { setEditingRowId(null); setEditingTime('') }
  const saveEdit = id => {
    const res = parseTimeInput(editingTime)
    if (!res.ok) { toast.error(res.error); return }
    setCooldown(id, res.until)
    cancelEdit()
  }

  const editPreview = editingRowId && editingTime.trim() ? parseTimeInput(editingTime, now) : null

  const EditInput = ({ row, compact }) => (
    <input
      autoFocus
      type="text"
      value={editingTime}
      onChange={e => setEditingTime(e.target.value)}
      onKeyDown={e => {
        if (e.key === 'Enter') saveEdit(row.id)
        if (e.key === 'Escape') cancelEdit()
      }}
      placeholder='"2h", "10:35 PM", "3/17/2026, 10:35 PM" or empty = LIVE'
      className={`flex-1 min-w-0 bg-zinc-950 border rounded-lg text-zinc-100 placeholder:text-zinc-600 outline-none ring-2 font-mono ${
        editPreview && !editPreview.ok ? 'border-red-800 ring-red-500/30' : 'border-zinc-700 ring-violet-500/40'
      } ${compact ? 'text-xs px-2 py-1' : 'text-xs px-2.5 py-1.5'}`}
    />
  )

  const EditButtons = ({ row }) => (
    <>
      <button onClick={() => saveEdit(row.id)} disabled={editPreview && !editPreview.ok}
        className="p-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-40 transition" aria-label="Save">
        <Check className="w-3 h-3" />
      </button>
      <button onClick={cancelEdit} className="p-1.5 rounded-lg hover:bg-zinc-700 text-zinc-500 hover:text-zinc-300 transition" aria-label="Cancel">
        <X className="w-3 h-3" />
      </button>
    </>
  )

  // ── Render ─────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">

      <CurrentlyUsingBar
        emails={emails}
        currentUsing={currentUsing}
        now={now}
        confirmUse={confirmUse}
        clearCurrentUsing={clearCurrentUsing}
        hideWhenIdle
      />

      {showImport && (
        <ImportPanel importEmails={importEmails} hasEmails={emails.length > 0} onDone={() => setShowImport(false)} />
      )}

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-zinc-200">Email Queue</h2>
            <span className="text-xs text-zinc-600">
              {filteredRows.length === sorted.length ? `${sorted.length} total` : `${filteredRows.length} / ${sorted.length}`}
            </span>
          </div>
          {!showImport && (
            <button onClick={() => setShowImport(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-700 text-zinc-400 hover:text-zinc-200 hover:border-zinc-600 text-xs font-medium transition">
              <Upload className="w-3.5 h-3.5" /> Import
            </button>
          )}
        </div>

        {/* Search */}
        {sorted.length > 0 && (
          <div className="relative px-5 py-3 border-b border-zinc-800">
            <Search className="absolute left-8 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-600 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search emails…"
              className="w-full pl-8 pr-8 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-200 placeholder:text-zinc-700 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 transition"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} aria-label="Clear search"
                className="absolute right-8 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400 transition">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {sorted.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-zinc-700">
            <Mail className="w-10 h-10 opacity-30" />
            <p className="text-sm">No emails yet.</p>
            {!showImport && (
              <button onClick={() => setShowImport(true)} className="text-xs text-indigo-400 hover:underline">Import emails</button>
            )}
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2 text-zinc-700">
            <Search className="w-8 h-8 opacity-30" />
            <p className="text-sm">No emails match "{searchQuery}"</p>
            <button onClick={() => setSearchQuery('')} className="text-xs text-indigo-400 hover:underline">Clear search</button>
          </div>
        ) : (
          <>
            {/* ── DESKTOP TABLE ───────────────────────────────────────────── */}
            <div className="hidden md:block">
              <div className="grid grid-cols-12 text-[10px] font-semibold uppercase tracking-wider text-zinc-600 px-5 py-2.5 border-b border-zinc-800 bg-zinc-950/50">
                <div className="col-span-1">#</div>
                <div className="col-span-4">Email</div>
                <div className="col-span-2">Priority</div>
                <div className="col-span-2">Unlocks at</div>
                <div className="col-span-2">Countdown</div>
                <div className="col-span-1 text-right">Actions</div>
              </div>

              <div className="divide-y divide-zinc-800/60">
                {filteredRows.map(row => {
                  const isEditing = editingRowId === row.id
                  const isUsing   = currentUsing === row.id
                  const fullIndex = sorted.indexOf(row)
                  return (
                    <div key={row.id} className={[
                      'grid grid-cols-12 gap-2 px-5 py-3 items-center transition-all duration-200',
                      isUsing ? 'bg-indigo-950/20' : '',
                      isEditing ? 'bg-violet-950/20' : '',
                      !isUsing && !isEditing ? 'hover:bg-zinc-800/30' : '',
                      justUnlocked(row) ? 'flash-row' : '',
                    ].filter(Boolean).join(' ')}>
                      <div className="col-span-1 text-xs font-bold text-zinc-600">{fullIndex + 1}</div>
                      <div className="col-span-4 truncate text-sm font-medium text-zinc-200" title={row.email}>
                        {row.email}
                        {row.useCount > 0 && <span className="ml-2 text-[10px] text-zinc-600 font-normal">used {row.useCount}×</span>}
                      </div>
                      <div className="col-span-2"><PriorityBadge group={row.group} /></div>

                      {isEditing ? (
                        <div className="col-span-5 flex items-center gap-1.5">
                          {EditInput({ row, compact: true })}
                          {EditButtons({ row })}
                        </div>
                      ) : (
                        <>
                          <div className="col-span-2 text-xs text-zinc-500 leading-tight truncate">
                            {row.status === 'cooldown' ? formatDateTime(row.cooldownUntil)
                              : row.status === 'invalid' ? <span className="text-red-400/80 font-mono">{row.invalidRaw}</span>
                              : '—'}
                          </div>
                          <div className="col-span-2"><StatusBadge row={row} now={now} /></div>
                          <div className="col-span-1 flex items-center gap-1 justify-end">
                            {row.status === 'live' && !isUsing && (
                              <button onClick={() => selectEmail(row.id)} className="h-6 px-2 text-[10px] rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition">
                                Use
                              </button>
                            )}
                            <button onClick={() => startEdit(row)} className="p-1 rounded text-zinc-600 hover:text-violet-400 hover:bg-violet-900/30 transition" title="Edit cooldown">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => deleteEmail(row.id)} className="p-1 rounded text-zinc-600 hover:text-red-400 hover:bg-red-950/30 transition" title="Delete">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* ── MOBILE CARDS ────────────────────────────────────────────── */}
            <div className="md:hidden divide-y divide-zinc-800/60">
              {filteredRows.map(row => {
                const isEditing = editingRowId === row.id
                const isUsing   = currentUsing === row.id
                return (
                  <div key={row.id} className={[
                    'px-4 py-3.5 transition-colors',
                    isUsing ? 'bg-indigo-950/20' : '',
                    isEditing ? 'bg-violet-950/20' : '',
                    justUnlocked(row) ? 'flash-row' : '',
                  ].filter(Boolean).join(' ')}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-zinc-100 truncate">{row.email}</p>
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          <PriorityBadge group={row.group} small />
                          <StatusBadge row={row} now={now} small />
                        </div>
                      </div>
                      {!isEditing && (
                        <div className="flex items-center gap-1 shrink-0">
                          {row.status === 'live' && !isUsing && (
                            <button onClick={() => selectEmail(row.id)} className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition">
                              Use
                            </button>
                          )}
                          <button onClick={() => startEdit(row)} className="p-1.5 rounded-lg text-zinc-600 hover:text-violet-400 hover:bg-violet-900/30 transition" aria-label="Edit cooldown">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => deleteEmail(row.id)} className="p-1.5 rounded-lg text-zinc-600 hover:text-red-400 hover:bg-red-950/30 transition" aria-label="Delete">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    {isEditing && (
                      <div className="mt-2.5 flex items-center gap-2">
                        {EditInput({ row, compact: false })}
                        {EditButtons({ row })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </>
        )}

        {editPreview && (
          <div className={`px-5 py-2 border-t border-zinc-800 text-xs ${editPreview.ok ? 'text-zinc-500' : 'text-red-400'}`}>
            {!editPreview.ok ? editPreview.error
              : editPreview.until == null ? 'Will be marked LIVE'
              : `Unlocks ${formatDateTime(editPreview.until)} · ${formatRemaining(editPreview.until, now)}`}
          </div>
        )}
      </div>
    </div>
  )
}
