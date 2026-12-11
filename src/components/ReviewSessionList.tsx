import type { ReviewSession } from '../types'
import { ReviewSessionCard } from './ReviewSessionCard'

export function ReviewSessionList({
  sessions,
  onSelect,
}: {
  sessions: ReviewSession[]
  onSelect: (session: ReviewSession) => void
}) {
  if (sessions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 py-16 text-center text-sm text-slate-500">
        No review sessions yet. Add one to post a daily recap screenshot with your notes.
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {sessions.map((session) => (
        <ReviewSessionCard key={session.id} session={session} onClick={() => onSelect(session)} />
      ))}
    </div>
  )
}
