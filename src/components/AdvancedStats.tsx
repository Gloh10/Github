import type { Trade } from '../types'
import { formatDuration, getAdvancedStats, type RecurringTime } from '../lib/advancedStats'

function Tile({
  label,
  value,
  accent,
  hint,
}: {
  label: string
  value: string
  accent?: string
  hint?: string
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${accent ?? 'text-slate-100'}`}>{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-600">{hint}</div>}
    </div>
  )
}

function TimeList({ title, times, accent }: { title: string; times: RecurringTime[]; accent: string }) {
  return (
    <div>
      <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h4>
      {times.length === 0 ? (
        <p className="text-sm text-slate-600">No repeats yet</p>
      ) : (
        <ul className="space-y-1.5">
          {times.map((t) => (
            <li key={t.time} className="flex items-center justify-between text-sm">
              <span className="text-slate-300">{t.label}</span>
              <span className={`font-semibold ${accent}`}>{t.count}×</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function AdvancedStats({ trades }: { trades: Trade[] }) {
  const stats = getAdvancedStats(trades)
  const hasRecurringTimes =
    stats.recurringWinEntryTimes.length > 0 ||
    stats.recurringLossEntryTimes.length > 0 ||
    stats.recurringWinExitTimes.length > 0 ||
    stats.recurringLossExitTimes.length > 0

  return (
    <div className="mt-6">
      <h2 className="mb-3 text-sm font-semibold text-slate-200">Advanced stats</h2>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile
          label="Avg win duration"
          value={stats.avgWinDurationMin !== null ? formatDuration(stats.avgWinDurationMin) : '—'}
          hint="entry → exit"
        />
        <Tile
          label="Avg loss duration"
          value={stats.avgLossDurationMin !== null ? formatDuration(stats.avgLossDurationMin) : '—'}
          hint="entry → exit"
        />
        <Tile
          label="Profit factor"
          value={stats.profitFactor !== null ? stats.profitFactor.toFixed(2) : '—'}
          accent={stats.profitFactor !== null ? (stats.profitFactor >= 1 ? 'text-emerald-400' : 'text-rose-400') : undefined}
          hint="gross profit ÷ gross loss"
        />
        <Tile
          label="Expectancy / trade"
          value={stats.expectancy !== null ? `${stats.expectancy >= 0 ? '+' : ''}${stats.expectancy.toFixed(2)}` : '—'}
          accent={stats.expectancy !== null ? (stats.expectancy >= 0 ? 'text-emerald-400' : 'text-rose-400') : undefined}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Avg R:R (all)" value={stats.avgRR !== null ? stats.avgRR.toFixed(2) : '—'} />
        <Tile
          label="Avg R:R on wins"
          value={stats.avgRRWin !== null ? stats.avgRRWin.toFixed(2) : '—'}
          accent="text-emerald-400"
        />
        <Tile
          label="Avg R:R on losses"
          value={stats.avgRRLoss !== null ? stats.avgRRLoss.toFixed(2) : '—'}
          accent="text-rose-400"
        />
        <Tile label="Longest streaks" value={`${stats.longestWinStreak}W / ${stats.longestLossStreak}L`} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile
          label="Avg win $"
          value={stats.avgWinPnl !== null ? `+${stats.avgWinPnl.toFixed(2)}` : '—'}
          accent="text-emerald-400"
        />
        <Tile
          label="Avg loss $"
          value={stats.avgLossPnl !== null ? stats.avgLossPnl.toFixed(2) : '—'}
          accent="text-rose-400"
        />
      </div>

      {hasRecurringTimes ? (
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h3 className="mb-1 text-sm font-semibold text-slate-200">Recurring trade times</h3>
          <p className="mb-4 text-xs text-slate-600">Exact entry/exit times that show up on 2 or more trades.</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TimeList title="Winning entries" times={stats.recurringWinEntryTimes} accent="text-emerald-400" />
            <TimeList title="Losing entries" times={stats.recurringLossEntryTimes} accent="text-rose-400" />
            <TimeList title="Winning exits" times={stats.recurringWinExitTimes} accent="text-emerald-400" />
            <TimeList title="Losing exits" times={stats.recurringLossExitTimes} accent="text-rose-400" />
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-slate-600">
          Once you enter or exit at the exact same time on 2+ winning or losing trades, those recurring times show up
          here.
        </p>
      )}
    </div>
  )
}
