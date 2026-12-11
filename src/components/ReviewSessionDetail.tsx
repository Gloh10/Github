import { useEffect, useState } from 'react'
import type { ReviewSession, Screenshot } from '../types'
import { getScreenshotsForReviewSession } from '../lib/db'
import { ScreenshotThumb } from './ScreenshotThumb'

export function ReviewSessionDetail({
  session,
  onEdit,
  onDelete,
}: {
  session: ReviewSession
  onEdit: () => void
  onDelete: () => void
}) {
  const [screenshots, setScreenshots] = useState<Screenshot[]>([])
  const [lightbox, setLightbox] = useState<string | null>(null)

  useEffect(() => {
    getScreenshotsForReviewSession(session.id).then(setScreenshots)
  }, [session.id])

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <span className="text-xl font-bold text-slate-100">{session.date}</span>
      </div>

      {screenshots.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {screenshots.map((shot) => (
            <ScreenshotThumb
              key={shot.id}
              id={shot.id}
              className="aspect-video w-full rounded-lg border border-slate-800 object-cover"
              onClick={() => setLightbox(shot.id)}
            />
          ))}
        </div>
      )}

      {session.personalNotes && (
        <div>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Personal notes</h3>
          <p className="whitespace-pre-wrap text-sm text-slate-300">{session.personalNotes}</p>
        </div>
      )}

      <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
        <button
          onClick={onDelete}
          className="rounded-lg px-4 py-2 text-sm font-medium text-rose-400 hover:bg-rose-500/10"
        >
          Delete
        </button>
        <button
          onClick={onEdit}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Edit
        </button>
      </div>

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
