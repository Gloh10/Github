import { useState } from 'react'
import type { Trade } from '../types'
import { ScreenshotThumb } from './ScreenshotThumb'

export function NotesLog({ trades, onSelect }: { trades: Trade[]; onSelect: (trade: Trade) => void }) {
  const [lightbox, setLightbox] = useState<string | null>(null)

  const withNotes = [...trades]
    .filter((t) => t.personalNotes?.trim())
    .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`))

  if (withNotes.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 py-16 text-center text-sm text-slate-500">
        No personal notes yet. Add one from a trade's form to see it here.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {withNotes.map((trade) => (
        <div
          key={trade.id}
          role="button"
          tabIndex={0}
          onClick={() => onSelect(trade)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onSelect(trade)
          }}
          className="w-full cursor-pointer rounded-xl border border-slate-800 bg-slate-900 p-4 text-left transition hover:border-slate-600"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-300">{trade.date}</span>
              <span>·</span>
              <span>{trade.time}</span>
              <span>·</span>
              <span className="font-semibold text-slate-400">{trade.symbol}</span>
            </div>
            {trade.screenshotIds.length > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  setLightbox(trade.screenshotIds[0])
                }}
                className="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-slate-100"
              >
                View chart
              </button>
            )}
          </div>
          <p className="whitespace-pre-wrap text-sm text-slate-300">{trade.personalNotes}</p>
        </div>
      ))}

      {lightbox && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-6"
          onClick={() => setLightbox(null)}
        >
          <ScreenshotThumb id={lightbox} className="max-h-full max-w-full rounded-lg object-contain" />
        </div>
      )}
    </div>
  )
}
