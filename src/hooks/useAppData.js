import { useCallback, useEffect, useRef, useState } from 'react'
import * as store from '../lib/db.js'
import { useToast } from '../context/toast.jsx'

// ── useAppData — React façade over the Firestore data layer ──────────────────
//
// State comes straight from Firestore listeners. Local writes are reflected
// by the listeners instantly (Firestore latency compensation), and if the
// server rejects a write Firestore rolls it back and we surface a toast.
//
// Writes are fired without blocking the UI: offline, a write promise stays
// pending until connectivity returns, and the UI must stay usable meanwhile.

export function useAppData(uid) {
  const toast = useToast()
  const [emails, setEmails]           = useState([])
  const [state, setState]             = useState({ currentUsing: null, currentUsingAt: null })
  const [events, setEvents]           = useState([])
  const [loaded, setLoaded]           = useState({ emails: false, state: false })
  const [sync, setSync]               = useState({ pending: false, fromCache: true })
  const migrating = useRef(false)

  // ── Listeners ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return

    const unsubEmails = store.listenEmails(
      uid,
      (rows, meta) => {
        setEmails(rows)
        setSync({ pending: meta.hasPendingWrites, fromCache: meta.fromCache })
        setLoaded(l => (l.emails ? l : { ...l, emails: true }))
      },
      err => toast.error(`Sync error: ${err.code ?? err.message}`),
    )

    const unsubState = store.listenState(uid, (data, meta) => {
      setState({ currentUsing: data?.currentUsing ?? null, currentUsingAt: data?.currentUsingAt ?? null })
      setLoaded(l => (l.state ? l : { ...l, state: true }))

      // One-time v1 → v2 migration, only against confirmed server data
      if (data && Array.isArray(data.emails) && data.schemaVersion !== 2 && !meta.fromCache && !migrating.current) {
        migrating.current = true
        store.migrateLegacyIfNeeded(uid)
          .then(n => { if (n) toast.success(`Upgraded ${n} emails to the new sync format.`) })
          .catch(e => toast.error(`Could not upgrade your data: ${e.message}`))
          .finally(() => { migrating.current = false })
      }
    })

    const unsubEvents = store.listenEvents(uid, setEvents)

    return () => { unsubEmails(); unsubState(); unsubEvents() }
  }, [uid, toast])

  // ── Write helper ────────────────────────────────────────────────────────────
  const fire = useCallback((promise, label) => {
    promise.catch(e => {
      console.error(`[EmailCooldown] ${label}:`, e)
      toast.error(`${label} failed — ${e.code ?? e.message}. Your change was not saved.`)
    })
    return promise
  }, [toast])

  // ── Actions ─────────────────────────────────────────────────────────────────
  const useEmail          = id => fire(store.setCurrentUsing(uid, id), 'Select email')
  const clearCurrentUsing = ()  => fire(store.setCurrentUsing(uid, null), 'Clear selection')

  const confirmUse = (id, until) => {
    const row = emails.find(e => e.id === id)
    if (!row) return Promise.resolve()
    return fire(store.confirmUse(uid, row, until), 'Log cooldown')
  }

  const setCooldown = (id, until) => fire(store.setCooldown(uid, id, until), 'Update cooldown')
  const renameEmail = (id, email) => fire(store.renameEmail(uid, id, email), 'Rename')

  const deleteEmail = id => {
    const row = emails.find(e => e.id === id)
    if (!row) return
    const wasUsing = state.currentUsing === id
    fire(store.removeEmail(uid, id, wasUsing), 'Delete')
    toast.info(`Removed ${row.email}`, {
      action: { label: 'Undo', onClick: () => fire(store.putEmails(uid, [row]), 'Undo') },
      duration: 6000,
    })
  }

  const addEmails = rows => fire(store.putEmails(uid, rows), 'Add emails')

  /** mode: 'replace' wipes the queue first; 'append' skips addresses already present. */
  const importEmails = async (rows, mode = 'replace') => {
    if (mode === 'append') {
      const have = new Set(emails.map(e => e.email.toLowerCase()))
      const maxOrder = emails.reduce((m, e) => Math.max(m, e.order ?? 0), -1)
      const fresh = rows
        .filter(r => !have.has(r.email.toLowerCase()))
        .map((r, i) => ({ ...r, order: maxOrder + 1 + i }))
      await fire(store.putEmails(uid, fresh), 'Import')
      return { added: fresh.length, skipped: rows.length - fresh.length }
    }
    await fire(store.replaceEmails(uid, rows), 'Import')
    return { added: rows.length, skipped: 0 }
  }

  const clearAll = () => fire(store.clearAllEmails(uid), 'Clear all')
  const syncNow  = () => store.syncWithServer(uid)

  return {
    emails,
    events,
    currentUsing:   state.currentUsing,
    currentUsingAt: state.currentUsingAt,
    loading:        !(loaded.emails && loaded.state),
    sync,
    useEmail,
    clearCurrentUsing,
    confirmUse,
    setCooldown,
    renameEmail,
    deleteEmail,
    addEmails,
    importEmails,
    clearAll,
    syncNow,
  }
}
