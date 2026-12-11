import type { ReviewSession } from '../types'
import { ScreenshotThumb } from './ScreenshotThumb'

export function ReviewSessionCard({ session, onClick }: { session: ReviewSession; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 text-left transition hover:border-slate-600"
    >
      <div className="aspect-video w-full bg-slate-950">
        {session.screenshotIds.length > 0 ? (
          <ScreenshotThumb
            id={session.screenshotIds[0]}
            className="h-full w-full object-cover transition group-hover:opacity-90"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-slate-600">
            No screenshot
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <span className="font-semibold text-slate-100">{session.date}</span>
        {session.personalNotes && (
          <p className="line-clamp-2 text-xs text-slate-500">{session.personalNotes}</p>
        )}
      </div>
    </button>
  )
}
