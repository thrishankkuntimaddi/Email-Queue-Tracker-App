/**
 * db.js — Email Cooldown Firestore data layer (schema v2)
 * ========================================================
 * The ONLY file that imports firebase/firestore.
 *
 * LAYOUT
 *   users/{uid}/emails/{emailId}   one doc per email  (see helpers.js for shape)
 *   users/{uid}/cooldown/data      { currentUsing, currentUsingAt, schemaVersion: 2 }
 *   users/{uid}/events/{eventId}   activity log { type, emailId, email, at, cooldownUntil }
 *
 * WHY ONE DOC PER EMAIL
 *   v1 stored the whole queue as one array and every action rewrote it, so two
 *   devices editing different rows clobbered each other (last write wins).
 *   Now each action touches only the documents it changes.
 *
 * OPTIMISTIC UI
 *   Firestore applies local writes to active listeners immediately (with
 *   hasPendingWrites=true), so the listener *is* the optimistic state — no
 *   separate in-memory cache, and it works offline.
 *
 * Write functions return promises that reject on failure (permission denied,
 * quota, etc.). Offline they stay pending until the write reaches the server,
 * so callers should not block UI on them — see useAppData.
 */

import {
  collection,
  doc,
  getDocs,
  getDocsFromServer,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteField,
  waitForPendingWrites,
  writeBatch,
} from 'firebase/firestore'
import { db } from './firebase.js'
import { migrateLegacyRow } from './helpers.js'

const MAX_BATCH = 450 // Firestore limit is 500 ops per batch

const stateRef  = (uid)     => doc(db, 'users', uid, 'cooldown', 'data')
const emailsCol = (uid)     => collection(db, 'users', uid, 'emails')
const emailRef  = (uid, id) => doc(db, 'users', uid, 'emails', id)
const eventsCol = (uid)     => collection(db, 'users', uid, 'events')

function requireDb() {
  if (!db) throw new Error('Firestore is not configured')
}

/** Strip the client-only `id` (it is the doc id) and `status` (derived). */
function toDoc(row) {
  // eslint-disable-next-line no-unused-vars
  const { id, status, ...rest } = row
  return rest
}

async function commitInChunks(ops) {
  for (let i = 0; i < ops.length; i += MAX_BATCH) {
    const batch = writeBatch(db)
    ops.slice(i, i + MAX_BATCH).forEach(op => op(batch))
    await batch.commit()
  }
}

// ── Listeners ─────────────────────────────────────────────────────────────────

export function listenEmails(uid, onData, onError) {
  if (!uid || !db) return () => {}
  return onSnapshot(
    emailsCol(uid),
    snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() })), snap.metadata),
    err  => { console.error('[EmailCooldown] emails listener:', err.code); onError?.(err) },
  )
}

export function listenState(uid, onData, onError) {
  if (!uid || !db) return () => {}
  return onSnapshot(
    stateRef(uid),
    snap => onData(snap.exists() ? snap.data() : null, snap.metadata),
    err  => { console.error('[EmailCooldown] state listener:', err.code); onError?.(err) },
  )
}

export function listenEvents(uid, onData, max = 40) {
  if (!uid || !db) return () => {}
  return onSnapshot(
    query(eventsCol(uid), orderBy('at', 'desc'), limit(max)),
    snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
    err  => console.error('[EmailCooldown] events listener:', err.code),
  )
}

// ── Migration v1 → v2 ─────────────────────────────────────────────────────────
/**
 * If the state doc still holds the legacy `emails` array, move each row into
 * its own document (keeping its id, so concurrent migrations from two devices
 * are idempotent) and mark the state doc schemaVersion 2. Runs in a transaction.
 * Returns the number of rows migrated.
 */
export async function migrateLegacyIfNeeded(uid) {
  requireDb()
  return runTransaction(db, async tx => {
    const snap = await tx.get(stateRef(uid))
    if (!snap.exists()) return 0
    const data = snap.data()
    if (data.schemaVersion === 2 || !Array.isArray(data.emails)) return 0
    if (data.emails.length > MAX_BATCH) throw new Error('Queue too large for automatic migration')

    const now = Date.now()
    const rows = data.emails.map((r, i) => migrateLegacyRow(r, i, now)).filter(r => r.email)
    rows.forEach(r => tx.set(emailRef(uid, r.id), toDoc(r)))
    tx.set(stateRef(uid), {
      emails:        deleteField(),
      schemaVersion: 2,
      currentUsing:  rows.some(r => r.id === data.currentUsing) ? data.currentUsing : null,
      updatedAt:     serverTimestamp(),
    }, { merge: true })
    return rows.length
  })
}

// ── Email writes ──────────────────────────────────────────────────────────────

/** Add rows to the queue (append import, single add, undo-delete). */
export async function putEmails(uid, rows) {
  requireDb()
  await commitInChunks(rows.map(r => b => b.set(emailRef(uid, r.id), toDoc(r))))
}

/** Replace the whole queue with `rows`. */
export async function replaceEmails(uid, rows) {
  requireDb()
  const existing = await getDocs(emailsCol(uid))
  const keep = new Set(rows.map(r => r.id))
  await commitInChunks([
    ...existing.docs.filter(d => !keep.has(d.id)).map(d => b => b.delete(d.ref)),
    ...rows.map(r => b => b.set(emailRef(uid, r.id), toDoc(r))),
    b => b.set(stateRef(uid), { currentUsing: null, schemaVersion: 2, updatedAt: serverTimestamp() }, { merge: true }),
  ])
}

/** Set a new cooldown on one email (inline edit). `until` null = LIVE. */
export function setCooldown(uid, id, until) {
  requireDb()
  return updateDoc(emailRef(uid, id), { cooldownUntil: until, invalidRaw: deleteField(), updatedAt: Date.now() })
}

export function renameEmail(uid, id, email) {
  requireDb()
  return updateDoc(emailRef(uid, id), { email, updatedAt: Date.now() })
}

export function removeEmail(uid, id, clearUsing) {
  requireDb()
  const batch = writeBatch(db)
  batch.delete(emailRef(uid, id))
  if (clearUsing) batch.set(stateRef(uid), { currentUsing: null, currentUsingAt: null }, { merge: true })
  return batch.commit()
}

export async function clearAllEmails(uid) {
  requireDb()
  const existing = await getDocs(emailsCol(uid))
  await commitInChunks([
    ...existing.docs.map(d => b => b.delete(d.ref)),
    b => b.set(stateRef(uid), { currentUsing: null, currentUsingAt: null, schemaVersion: 2 }, { merge: true }),
  ])
}

// ── "Currently using" workflow ────────────────────────────────────────────────

export function setCurrentUsing(uid, id) {
  requireDb()
  return setDoc(stateRef(uid), {
    currentUsing:   id,
    currentUsingAt: id ? Date.now() : null,
    schemaVersion:  2,
    updatedAt:      serverTimestamp(),
  }, { merge: true })
}

/**
 * "Done": set the email's new cooldown, bump its usage stats, clear
 * currentUsing and append an activity event — atomically.
 */
export function confirmUse(uid, row, until) {
  requireDb()
  const now = Date.now()
  const batch = writeBatch(db)
  batch.update(emailRef(uid, row.id), {
    cooldownUntil: until,
    invalidRaw:    deleteField(),
    lastUsedAt:    now,
    useCount:      increment(1),
    updatedAt:     now,
  })
  batch.set(stateRef(uid), { currentUsing: null, currentUsingAt: null, updatedAt: serverTimestamp() }, { merge: true })
  batch.set(doc(eventsCol(uid)), {
    type: 'used', emailId: row.id, email: row.email, at: now, cooldownUntil: until,
  })
  return batch.commit()
}

// ── Sync / account ────────────────────────────────────────────────────────────

/** Flush pending writes and force a server round-trip. Rejects if offline. */
export async function syncWithServer(uid) {
  requireDb()
  await waitForPendingWrites(db)
  await getDocsFromServer(emailsCol(uid))
}

/** Delete every document belonging to the user. */
export async function deleteAllUserData(uid) {
  requireDb()
  const [emails, events] = await Promise.all([getDocs(emailsCol(uid)), getDocs(eventsCol(uid))])
  await commitInChunks([
    ...emails.docs.map(d => b => b.delete(d.ref)),
    ...events.docs.map(d => b => b.delete(d.ref)),
    b => b.delete(stateRef(uid)),
  ])
}
