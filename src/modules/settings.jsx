import { useState } from 'react'
import {
  RefreshCw, LogOut, Trash2, ShieldAlert, CheckCircle,
  Upload, Copy, HardDriveDownload, X, Check, Cloud, CloudOff,
} from 'lucide-react'
import { signOut, deleteAccount, reauthenticate } from '../lib/auth.js'
import { deleteAllUserData }                      from '../lib/db.js'
import { safeCopyToClipboard, toBackup, toPlainText } from '../lib/helpers.js'
import { useToast }  from '../context/toast.jsx'
import ImportPanel   from '../components/ImportPanel.jsx'

// ── Layout helpers (module scope so they don't remount on every render) ───────
function Section({ title, children, danger }) {
  return (
    <div className={`bg-zinc-900 rounded-xl border ${danger ? 'border-red-900/40' : 'border-zinc-800'} p-5`}>
      <h3 className={`text-xs font-semibold uppercase tracking-wider mb-4 ${danger ? 'text-red-500' : 'text-zinc-500'}`}>
        {title}
      </h3>
      {children}
    </div>
  )
}

function ActionBtn({ onClick, disabled, icon: Icon, children, variant = 'default' }) {
  const base = 'flex items-center gap-2.5 w-full px-4 py-2.5 rounded-lg text-sm font-medium transition disabled:opacity-40 disabled:cursor-not-allowed'
  const styles = {
    default: `${base} border border-zinc-700 bg-zinc-800/50 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100`,
    indigo:  `${base} border border-indigo-700/50 bg-indigo-950/40 text-indigo-300 hover:bg-indigo-900/50 hover:text-indigo-200`,
    red:     `${base} border border-red-900/50 bg-red-950/30 text-red-400 hover:bg-red-900/40 hover:text-red-300`,
  }
  return (
    <button onClick={onClick} disabled={disabled} className={styles[variant]}>
      <Icon className="w-4 h-4 shrink-0" />
      {children}
    </button>
  )
}

// ── SettingsModule ─────────────────────────────────────────────────────────────
export default function SettingsModule({ user, emails, currentUsing, sync, syncNow, importEmails, clearAll }) {
  const toast = useToast()

  const [syncing,  setSyncing]  = useState(false)
  const [syncDone, setSyncDone] = useState(false)
  const [showImportPanel, setShowImportPanel] = useState(false)
  const [copySuccess,  setCopySuccess]  = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [clearing,     setClearing]     = useState(false)
  const [loggingOut,   setLoggingOut]   = useState(false)
  const [confirmDel,   setConfirmDel]   = useState(false)
  const [password,     setPassword]     = useState('')
  const [deleting,     setDeleting]     = useState(false)
  const [error, setError] = useState('')

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleSync = async () => {
    setSyncing(true); setError('')
    try {
      await syncNow()
      setSyncDone(true)
      setTimeout(() => setSyncDone(false), 3000)
    } catch {
      toast.error('Sync failed — you appear to be offline. Changes are saved locally and will sync when you reconnect.')
    } finally { setSyncing(false) }
  }

  const handleExport = async () => {
    if (!emails.length) return
    const ok = await safeCopyToClipboard(toPlainText(emails))
    if (ok) { setCopySuccess(true); setTimeout(() => setCopySuccess(false), 2500) }
    else toast.error('Clipboard is not available in this browser. Use Download JSON Backup instead.')
  }

  const handleBackup = () => {
    if (!emails.length) return
    const blob = new Blob([JSON.stringify(toBackup(emails, currentUsing), null, 2)], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url
    a.download = `email-cooldown-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleClearAll = async () => {
    if (!confirmClear) { setConfirmClear(true); return }
    setClearing(true); setError('')
    try {
      await clearAll()
      setConfirmClear(false)
      toast.success('Queue cleared.')
    } catch { setError('Clear failed. Try again.') }
    finally { setClearing(false) }
  }

  const handleLogout = async () => {
    setLoggingOut(true); setError('')
    try { await signOut() }
    catch { setError('Logout failed.'); setLoggingOut(false) }
  }

  const handleDeleteAccount = async () => {
    if (!confirmDel) { setConfirmDel(true); return }
    if (!password) { setError('Enter your password to confirm.'); return }
    setDeleting(true); setError('')
    try {
      // Re-authenticate first so deleteUser can't fail after the data is gone
      await reauthenticate(user, password)
      await deleteAllUserData(user.uid)
      await deleteAccount(user)
    } catch (err) {
      const code = err?.code ?? ''
      setError(
        code === 'auth/wrong-password' || code === 'auth/invalid-credential' ? 'Incorrect password.'
          : code === 'auth/too-many-requests' ? 'Too many attempts. Try again later.'
          : code === 'auth/network-request-failed' ? 'You are offline. Connect and try again.'
          : 'Delete failed. Try again.',
      )
      setDeleting(false)
    }
  }

  const cancelDelete = () => { setConfirmDel(false); setPassword(''); setError('') }

  const syncLabel = sync?.pending
    ? { icon: CloudOff, text: 'Changes waiting to upload', cls: 'text-violet-400' }
    : sync?.fromCache
      ? { icon: CloudOff, text: 'Showing cached data (offline?)', cls: 'text-zinc-500' }
      : { icon: Cloud,    text: 'All changes synced', cls: 'text-indigo-400' }

  return (
    <div className="max-w-lg space-y-4 px-4 md:px-0">

      <Section title="Account">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold text-sm shrink-0">
            {(user?.email?.[0] ?? '?').toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-200 truncate">{user?.email}</p>
            <p className="text-xs text-zinc-600 mt-0.5">
              {user?.emailVerified
                ? <span className="text-indigo-400">✓ Verified</span>
                : <span className="text-violet-400">⚠ Not verified</span>}
            </p>
          </div>
        </div>
        <ActionBtn icon={LogOut} onClick={handleLogout} disabled={loggingOut}>
          {loggingOut ? 'Signing out…' : 'Sign Out'}
        </ActionBtn>
      </Section>

      <Section title="Email Queue">
        <div className="space-y-2.5">
          <ActionBtn icon={Upload} onClick={() => setShowImportPanel(v => !v)} variant="indigo">
            Import Emails
          </ActionBtn>
          {showImportPanel && (
            <ImportPanel importEmails={importEmails} hasEmails={emails.length > 0} onDone={() => setShowImportPanel(false)} />
          )}
          <ActionBtn icon={copySuccess ? Check : Copy} onClick={handleExport} disabled={!emails.length}>
            {copySuccess ? 'Copied to clipboard!' : 'Export (copy to clipboard)'}
          </ActionBtn>
          <ActionBtn icon={HardDriveDownload} onClick={handleBackup} disabled={!emails.length}>
            Download JSON Backup
          </ActionBtn>
        </div>
      </Section>

      <Section title="Sync">
        <p className={`text-xs mb-3 flex items-center gap-1.5 ${syncLabel.cls}`}>
          <syncLabel.icon className="w-3.5 h-3.5" /> {syncLabel.text}
        </p>
        <ActionBtn icon={syncDone ? CheckCircle : RefreshCw} onClick={handleSync} disabled={syncing}>
          <span className={syncing ? 'animate-pulse' : ''}>
            {syncing ? 'Syncing…' : syncDone ? 'Synced!' : 'Sync Now'}
          </span>
        </ActionBtn>
      </Section>

      <Section title="⚠ Danger Zone" danger>
        <div className="space-y-2.5">
          {error && (
            <div className="flex items-start gap-2 bg-red-950/30 border border-red-900/40 rounded-lg px-3 py-2.5 text-xs text-red-400 mb-3">
              <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          {confirmClear && (
            <div className="flex items-center gap-2 bg-red-950/30 border border-red-900/40 rounded-lg px-3 py-2.5 text-xs text-red-400 mb-2">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              This will permanently delete all {emails.length} emails from your queue.
            </div>
          )}
          <ActionBtn icon={X} onClick={handleClearAll} disabled={clearing || !emails.length} variant="red">
            {clearing ? 'Clearing…' : confirmClear ? `Yes, Clear All (${emails.length} emails)` : 'Clear All Emails'}
          </ActionBtn>
          {confirmClear && !clearing && (
            <button onClick={() => setConfirmClear(false)} className="text-xs text-zinc-600 hover:text-zinc-400 px-1 transition">
              Cancel
            </button>
          )}

          {confirmDel && (
            <div className="space-y-2 mt-1">
              <div className="flex items-start gap-2 bg-red-950/30 border border-red-900/40 rounded-lg px-3 py-2.5 text-xs text-red-400">
                <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                This permanently deletes your account and all data. There is no going back. Enter your password to confirm.
              </div>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleDeleteAccount() }}
                placeholder="Password"
                className="w-full bg-zinc-950 border border-red-900/50 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-red-600"
              />
            </div>
          )}
          <ActionBtn icon={Trash2} onClick={handleDeleteAccount} disabled={deleting || (confirmDel && !password)} variant="red">
            {deleting ? 'Deleting…' : confirmDel ? 'Yes, Delete My Account' : 'Delete Account'}
          </ActionBtn>
          {confirmDel && !deleting && (
            <button onClick={cancelDelete} className="text-xs text-zinc-600 hover:text-zinc-400 px-1 transition">
              Cancel
            </button>
          )}
        </div>
      </Section>

    </div>
  )
}
