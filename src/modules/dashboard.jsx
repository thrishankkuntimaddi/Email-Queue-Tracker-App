import { useMemo } from 'react'
import { Zap, Clock, Mail, History } from 'lucide-react'
import { getEnrichedSorted, liveForecast } from '../lib/helpers.js'
import { formatRemaining, formatDuration, formatAgo, formatRelativeDay } from '../lib/time.js'
import CurrentlyUsingBar from '../components/CurrentlyUsingBar.jsx'

// ── Stat card ──────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, iconBg, iconColor, value, label }) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 flex items-center gap-4">
      <div className={`w-11 h-11 rounded-xl ${iconBg} flex items-center justify-center shrink-0`}>
        <Icon className={`w-5 h-5 ${iconColor}`} />
      </div>
      <div>
        <div className="text-2xl font-bold text-zinc-100 leading-none">{value}</div>
        <div className="text-xs text-zinc-500 mt-1">{label}</div>
      </div>
    </div>
  )
}

// ── DashboardModule ────────────────────────────────────────────────────────────
export default function DashboardModule({ emails, events = [], currentUsing, now, confirmUse, clearCurrentUsing }) {
  const sorted        = useMemo(() => getEnrichedSorted(emails, now), [emails, now])
  const liveCount     = sorted.filter(r => r.status === 'live').length
  const cooldownCount = sorted.filter(r => r.status === 'cooldown').length
  const invalidCount  = sorted.filter(r => r.status === 'invalid').length
  const nextUpcoming  = sorted.find(r => r.status === 'cooldown')

  // Forecast only needs minute resolution
  const minute   = Math.floor(now / 60_000)
  const forecast = useMemo(() => liveForecast(emails, minute * 60_000).slice(1), [emails, minute])

  return (
    <div className="space-y-4">
      {/* ── Stats cards ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={Zap}   iconBg="bg-indigo-500/10" iconColor="text-indigo-400" value={liveCount}     label="LIVE Emails" />
        <StatCard icon={Clock} iconBg="bg-violet-500/10" iconColor="text-violet-400" value={cooldownCount}
          label={invalidCount ? `On Cooldown · ${invalidCount} need a fix` : 'On Cooldown'} />
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-indigo-500/10 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-zinc-500 mb-1">Next Unlocking</div>
            {nextUpcoming ? (
              <>
                <div className="text-sm font-semibold text-zinc-100 truncate">{nextUpcoming.email}</div>
                <div className="text-xs text-violet-400 font-medium font-mono">
                  {formatRemaining(nextUpcoming.cooldownUntil, now)}
                </div>
              </>
            ) : (
              <div className="text-sm text-zinc-600">{emails.length ? 'All emails live!' : 'No emails yet'}</div>
            )}
          </div>
        </div>
      </div>

      {/* ── Currently Using bar ──────────────────────────────────────────── */}
      <CurrentlyUsingBar
        emails={emails}
        currentUsing={currentUsing}
        now={now}
        confirmUse={confirmUse}
        clearCurrentUsing={clearCurrentUsing}
      />

      {/* ── Forecast + recent activity ───────────────────────────────────── */}
      {emails.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">Live forecast</h3>
            <div className="grid grid-cols-5 gap-2">
              {forecast.map(f => (
                <div key={f.offset} className="text-center bg-zinc-950/60 border border-zinc-800 rounded-lg py-2">
                  <div className="text-lg font-bold text-zinc-100 leading-none">{f.count}</div>
                  <div className="text-[10px] text-zinc-600 mt-1">in {formatDuration(f.offset)}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3 flex items-center gap-2">
              <History className="w-3.5 h-3.5" /> Recent activity
            </h3>
            {events.length === 0 ? (
              <p className="text-sm text-zinc-700">Nothing logged yet. Press Done on a used email to log it.</p>
            ) : (
              <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                {events.slice(0, 8).map(ev => (
                  <li key={ev.id} className="flex items-center justify-between gap-3 text-xs">
                    <span className="truncate text-zinc-300">{ev.email}</span>
                    <span className="shrink-0 text-zinc-600">
                      {formatAgo(ev.at, now)}
                      {ev.cooldownUntil ? ` · until ${formatRelativeDay(ev.cooldownUntil, now)}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
