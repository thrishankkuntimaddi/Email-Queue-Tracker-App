import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { CheckCircle, AlertTriangle, Info, BellRing, X } from 'lucide-react'

// ── Toasts — in-app notifications, write-failure reports, undo actions ───────

const ToastContext = createContext(null)

const STYLES = {
  success: { icon: CheckCircle,   cls: 'border-emerald-800/60 text-emerald-300' },
  error:   { icon: AlertTriangle, cls: 'border-red-800/60 text-red-300' },
  info:    { icon: Info,          cls: 'border-zinc-700 text-zinc-200' },
  alert:   { icon: BellRing,      cls: 'border-indigo-700/60 text-indigo-200' },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const seq = useRef(0)

  const dismiss = useCallback(id => setToasts(t => t.filter(x => x.id !== id)), [])

  const show = useCallback((message, { kind = 'info', action, duration = 4500 } = {}) => {
    const id = ++seq.current
    setToasts(t => [...t.slice(-3), { id, message, kind, action }])
    if (duration) setTimeout(() => dismiss(id), duration)
    return id
  }, [dismiss])

  const api = useMemo(() => ({
    show,
    dismiss,
    success: (m, o) => show(m, { ...o, kind: 'success' }),
    error:   (m, o) => show(m, { duration: 7000, ...o, kind: 'error' }),
    info:    (m, o) => show(m, { ...o, kind: 'info' }),
    alert:   (m, o) => show(m, { duration: 8000, ...o, kind: 'alert' }),
  }), [show, dismiss])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="fixed z-[60] left-1/2 -translate-x-1/2 bottom-24 md:bottom-6 w-[min(92vw,420px)] flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map(t => {
          const { icon: Icon, cls } = STYLES[t.kind] ?? STYLES.info
          return (
            <div
              key={t.id}
              className={`toast-in pointer-events-auto flex items-start gap-3 rounded-xl border bg-zinc-900/95 backdrop-blur-md px-4 py-3 shadow-xl shadow-black/40 ${cls}`}
            >
              <Icon className="w-4 h-4 mt-0.5 shrink-0" />
              <p className="flex-1 text-sm leading-snug">{t.message}</p>
              {t.action && (
                <button
                  onClick={() => { t.action.onClick(); dismiss(t.id) }}
                  className="shrink-0 text-xs font-semibold text-indigo-300 hover:text-indigo-200 px-1"
                >
                  {t.action.label}
                </button>
              )}
              <button onClick={() => dismiss(t.id)} className="shrink-0 text-zinc-500 hover:text-zinc-300" aria-label="Dismiss">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
