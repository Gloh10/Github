export type Direction = 'long' | 'short'
export type Outcome = 'win' | 'loss' | 'breakeven' | 'did_not_take'

export interface AIAnalysisResult {
  text: string
  model: string
  generatedAt: number
}

export interface Trade {
  id: string
  date: string // YYYY-MM-DD
  time: string // HH:MM, 24h — entry time
  exitTime: string // HH:MM, 24h — optional, blank if not recorded
  symbol: string
  direction: Direction
  outcome: Outcome
  pnl: number | null
  riskReward: number | null
  confluences: string[]
  mistakes: string[]
  personalNotes: string
  questions: string
  screenshotIds: string[]
  aiAnalysis?: AIAnalysisResult | null
  createdAt: number
  updatedAt: number
}

export type TradeInput = Omit<Trade, 'id' | 'createdAt' | 'updatedAt' | 'screenshotIds'>

export interface ReviewSession {
  id: string
  date: string // YYYY-MM-DD
  personalNotes: string
  screenshotIds: string[]
  createdAt: number
  updatedAt: number
}

export interface Screenshot {
  id: string
  tradeId?: string
  reviewSessionId?: string
  blob: Blob
  name: string
  type: string
  hash?: string
  createdAt: number
}
