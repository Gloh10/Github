import type { Trade } from '../types'

function parseMinutesOfDay(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null
  return hours * 60 + minutes
}

/**
 * Minutes spent in the trade (entry → exit). If exit comes out earlier than entry, that's
 * almost always a mistyped time rather than a genuine overnight hold for a day-trading
 * journal, so the trade is excluded rather than guessing it wrapped past midnight.
 */
function tradeDurationMinutes(trade: Trade): number | null {
  if (!trade.exitTime) return null
  const entry = parseMinutesOfDay(trade.time)
  const exit = parseMinutesOfDay(trade.exitTime)
  if (entry === null || exit === null) return null
  const diff = exit - entry
  return diff >= 0 ? diff : null
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

export function formatTime(hhmm: string): string {
  const minutes = parseMinutesOfDay(hhmm)
  if (minutes === null) return hhmm
  const hour = Math.floor(minutes / 60) % 24
  const min = minutes % 60
  const period = hour < 12 ? 'AM' : 'PM'
  const display = hour % 12 === 0 ? 12 : hour % 12
  return `${display}:${String(min).padStart(2, '0')} ${period}`
}

export interface RecurringTime {
  time: string // HH:MM
  label: string // formatted, e.g. "9:35 AM"
  count: number
}

/** Exact entry/exit times (not hour buckets) that repeat across 2+ trades of the given outcome. */
function getRecurringTimes(trades: Trade[], field: 'time' | 'exitTime'): RecurringTime[] {
  const counts = new Map<string, number>()
  for (const t of trades) {
    const value = t[field]
    if (!value) continue
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([time, count]) => ({ time, label: formatTime(time), count }))
    .filter((t) => t.count >= 2)
    .sort((a, b) => b.count - a.count || a.time.localeCompare(b.time))
}

export interface AdvancedStats {
  avgWinDurationMin: number | null
  avgLossDurationMin: number | null
  recurringWinEntryTimes: RecurringTime[]
  recurringLossEntryTimes: RecurringTime[]
  recurringWinExitTimes: RecurringTime[]
  recurringLossExitTimes: RecurringTime[]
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
    recurringWinEntryTimes: getRecurringTimes(wins, 'time'),
    recurringLossEntryTimes: getRecurringTimes(losses, 'time'),
    recurringWinExitTimes: getRecurringTimes(wins, 'exitTime'),
    recurringLossExitTimes: getRecurringTimes(losses, 'exitTime'),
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
