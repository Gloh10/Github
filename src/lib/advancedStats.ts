import type { Trade } from '../types'

function parseMinutesOfDay(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null
  return hours * 60 + minutes
}

/** Minutes spent in the trade (entry → exit), assuming same-day unless exit is earlier (crossed midnight). */
function tradeDurationMinutes(trade: Trade): number | null {
  if (!trade.exitTime) return null
  const entry = parseMinutesOfDay(trade.time)
  const exit = parseMinutesOfDay(trade.exitTime)
  if (entry === null || exit === null) return null
  const diff = exit - entry
  return diff >= 0 ? diff : diff + 24 * 60
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

export interface HourStat {
  hour: number // 0-23
  trades: number
  wins: number
  losses: number
}

/** Win/loss counts bucketed by entry hour, for hours with at least one decided (win/loss) trade. */
export function getHourOfDayStats(trades: Trade[]): HourStat[] {
  const buckets = new Map<number, { wins: number; losses: number }>()
  for (const t of trades) {
    if (t.outcome !== 'win' && t.outcome !== 'loss') continue
    const minutes = parseMinutesOfDay(t.time)
    if (minutes === null) continue
    const hour = Math.floor(minutes / 60)
    const entry = buckets.get(hour) ?? { wins: 0, losses: 0 }
    if (t.outcome === 'win') entry.wins += 1
    else entry.losses += 1
    buckets.set(hour, entry)
  }
  return [...buckets.entries()]
    .map(([hour, { wins, losses }]) => ({ hour, trades: wins + losses, wins, losses }))
    .sort((a, b) => a.hour - b.hour)
}

export function formatHour(hour: number): string {
  const period = hour < 12 ? 'AM' : 'PM'
  const display = hour % 12 === 0 ? 12 : hour % 12
  return `${display}:00 ${period}`
}

export interface AdvancedStats {
  avgWinDurationMin: number | null
  avgLossDurationMin: number | null
  hourStats: HourStat[]
  bestWinHourLabel: string | null
  worstLossHourLabel: string | null
  avgRR: number | null
  avgRRWin: number | null
  avgRRLoss: number | null
  avgWinPnl: number | null
  avgLossPnl: number | null
  profitFactor: number | null
  expectancy: number | null
  longestWinStreak: number
  longestLossStreak: number
}

export function getAdvancedStats(trades: Trade[]): AdvancedStats {
  const wins = trades.filter((t) => t.outcome === 'win')
  const losses = trades.filter((t) => t.outcome === 'loss')

  const winDurations = wins.map(tradeDurationMinutes).filter((d): d is number => d !== null)
  const lossDurations = losses.map(tradeDurationMinutes).filter((d): d is number => d !== null)

  const hourStats = getHourOfDayStats(trades)
  const bestWinHour = hourStats.filter((h) => h.wins > 0).sort((a, b) => b.wins - a.wins)[0]
  const worstLossHour = hourStats.filter((h) => h.losses > 0).sort((a, b) => b.losses - a.losses)[0]

  const rrValues = trades.map((t) => t.riskReward).filter((rr): rr is number => rr !== null)
  const rrWinValues = wins.map((t) => t.riskReward).filter((rr): rr is number => rr !== null)
  const rrLossValues = losses.map((t) => t.riskReward).filter((rr): rr is number => rr !== null)

  const winPnls = wins.map((t) => t.pnl).filter((p): p is number => p !== null)
  const lossPnls = losses.map((t) => t.pnl).filter((p): p is number => p !== null)

  const grossProfit = winPnls.reduce((sum, p) => sum + p, 0)
  const grossLoss = Math.abs(lossPnls.reduce((sum, p) => sum + p, 0))
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : null

  const decided = wins.length + losses.length
  const winRate = decided > 0 ? wins.length / decided : 0
  const lossRate = decided > 0 ? losses.length / decided : 0
  const avgWinPnl = average(winPnls)
  const avgLossPnl = average(lossPnls)
  const expectancy =
    avgWinPnl !== null && avgLossPnl !== null ? winRate * avgWinPnl - lossRate * Math.abs(avgLossPnl) : null

  let longestWinStreak = 0
  let longestLossStreak = 0
  let currentWin = 0
  let currentLoss = 0
  const chronological = [...trades].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))
  for (const t of chronological) {
    if (t.outcome === 'win') {
      currentWin += 1
      currentLoss = 0
    } else if (t.outcome === 'loss') {
      currentLoss += 1
      currentWin = 0
    } else {
      currentWin = 0
      currentLoss = 0
    }
    longestWinStreak = Math.max(longestWinStreak, currentWin)
    longestLossStreak = Math.max(longestLossStreak, currentLoss)
  }

  return {
    avgWinDurationMin: average(winDurations),
    avgLossDurationMin: average(lossDurations),
    hourStats,
    bestWinHourLabel: bestWinHour ? formatHour(bestWinHour.hour) : null,
    worstLossHourLabel: worstLossHour ? formatHour(worstLossHour.hour) : null,
    avgRR: average(rrValues),
    avgRRWin: average(rrWinValues),
    avgRRLoss: average(rrLossValues),
    avgWinPnl,
    avgLossPnl,
    profitFactor,
    expectancy,
    longestWinStreak,
    longestLossStreak,
  }
}

export function formatDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60)
  const mins = Math.round(minutes % 60)
  if (hrs === 0) return `${mins}m`
  return `${hrs}h ${mins}m`
}
