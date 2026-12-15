import { useState } from 'react'
import { Download, HardDriveDownload } from 'lucide-react'
import { parseBulkText, parseBackupJSON } from '../lib/helpers.js'
import { useToast } from '../context/toast.jsx'

// ── ImportPanel ───────────────────────────────────────────────────────────────
// Paste text or upload a JSON backup. "Append" keeps the current queue and
// skips addresses already in it; "Replace" swaps the whole queue.
export default function ImportPanel({ importEmails, hasEmails, onDone }) {
  const toast = useToast()
  const [source, setSource] = useState('paste') // 'paste' | 'upload'
  const [mode,   setMode]   = useState(hasEmails ? 'append' : 'replace')
  const [text,   setText]   = useState('')
  const [busy,   setBusy]   = useState(false)

  const run = async rows => {
    if (!rows.length) { toast.error('No email addresses found to import.'); return }
    setBusy(true)
    try {
      const { added, skipped } = await importEmails(rows, mode)
      const invalid = rows.filter(r => r.invalidRaw).length
      toast.success(
        `Imported ${added} email${added === 1 ? '' : 's'}` +
        (skipped ? ` · ${skipped} already in queue` : '') +
        (invalid ? ` · ${invalid} with unreadable times (marked for fixing)` : ''),
      )
      setText('')
      onDone?.()
    } catch {
      // useAppData already surfaced a toast for the failed write
    } finally {
      setBusy(false)
    }
  }

  const handleFile = file => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = e => {
      let rows
      try {
        rows = parseBackupJSON(JSON.parse(e.target.result))
      } catch (err) {
        toast.error(`Invalid backup file: ${err.message}`)
        return
      }
      run(rows)
    }
    reader.readAsText(file)
  }

  const tab = (active) => `flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
    active ? 'bg-zinc-800 text-zinc-100 border border-zinc-700' : 'text-zinc-500 hover:text-zinc-300'
  }`

  return (
    <div className="bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden">
      <div className="flex gap-1 p-3 border-b border-zinc-800">
        <button className={tab(source === 'paste')}  onClick={() => setSource('paste')}>Paste Text</button>
        <button className={tab(source === 'upload')} onClick={() => setSource('upload')}>Upload JSON</button>
      </div>

      <div className="p-3 space-y-3">
        {hasEmails && (
          <div className="flex gap-1">
            <button className={tab(mode === 'append')}  onClick={() => setMode('append')}>Add to queue</button>
            <button className={tab(mode === 'replace')} onClick={() => setMode('replace')}>Replace queue</button>
          </div>
        )}

        {source === 'paste' ? (
          <>
            <p className="text-[10px] text-zinc-600 leading-relaxed">
              One email per line: <code className="bg-zinc-800 px-1 rounded">01 - email@gmail.com - 3/12/2026, 1:28:16 PM</code><br />
              Times can also be <code className="bg-zinc-800 px-1 rounded">LIVE</code>, <code className="bg-zinc-800 px-1 rounded">2h 30m</code> or omitted.
              Separate priority groups with <code className="bg-zinc-800 px-1 rounded">——————</code>
            </p>
            <textarea
              rows={6}
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder={'01 - email@gmail.com - 3/12/2026, 1:28:16 PM\n02 - other@gmail.com - LIVE\n——————\n03 - backup@gmail.com - 3/14/2026, 6:25:18 PM'}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-300 placeholder:text-zinc-700 outline-none focus:border-indigo-500 resize-none"
            />
            <div className="flex gap-2">
              <button
                onClick={() => run(parseBulkText(text))}
                disabled={!text.trim() || busy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" /> {busy ? 'Importing…' : 'Load'}
              </button>
              <button onClick={onDone} className="px-3 py-1.5 rounded-lg border border-zinc-700 text-zinc-400 text-xs transition hover:text-zinc-200">
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-zinc-800 hover:border-indigo-700 rounded-xl py-8 cursor-pointer transition-colors group">
              <HardDriveDownload className="w-7 h-7 text-zinc-700 group-hover:text-indigo-500 transition-colors" />
              <span className="text-xs font-medium text-zinc-500">{busy ? 'Importing…' : 'Click to choose file'}</span>
              <span className="text-[10px] text-zinc-700">email-cooldown-backup.json (old or new format)</span>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                disabled={busy}
                onChange={e => { handleFile(e.target.files?.[0]); e.target.value = '' }}
              />
            </label>
            <button onClick={onDone} className="px-3 py-1.5 rounded-lg border border-zinc-700 text-zinc-400 text-xs transition hover:text-zinc-200">
              Cancel
            </button>
          </>
        )}
      </div>
    </div>
  )
}
