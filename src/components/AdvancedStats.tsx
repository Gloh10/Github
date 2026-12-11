import type { Trade } from '../types'
import { formatDuration, formatHour, getAdvancedStats } from '../lib/advancedStats'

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

export function AdvancedStats({ trades }: { trades: Trade[] }) {
  const stats = getAdvancedStats(trades)
  const maxHourTrades = Math.max(1, ...stats.hourStats.map((h) => h.trades))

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

      {stats.hourStats.length > 0 ? (
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-200">Performance by time of day</h3>

          {(stats.bestWinHourLabel || stats.worstLossHourLabel) && (
            <div className="mb-4 space-y-2">
              {stats.bestWinHourLabel && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
                  Most wins happen around <span className="font-semibold">{stats.bestWinHourLabel}</span>
                </div>
              )}
              {stats.worstLossHourLabel && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
                  Most losses happen around <span className="font-semibold">{stats.worstLossHourLabel}</span>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            {stats.hourStats.map((h) => (
              <div key={h.hour}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="text-slate-300">{formatHour(h.hour)}</span>
                  <span className="text-slate-500">
                    {h.wins}W {h.losses}L
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full ${h.wins >= h.losses ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    style={{ width: `${Math.max(6, (h.trades / maxHourTrades) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-slate-600">
          Log entry times with wins/losses to see your best and worst hours of day here.
        </p>
      )}
    </div>
  )
}
