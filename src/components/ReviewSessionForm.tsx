import { useState } from 'react'
import type { ReviewSession, Screenshot } from '../types'
import { createId } from '../lib/db'
import { ScreenshotUploader, type PendingImage } from './ScreenshotUploader'

function todayDate() {
  return new Date().toISOString().slice(0, 10)
}

function emptySession(): ReviewSession {
  const now = Date.now()
  return {
    id: createId(),
    date: todayDate(),
    personalNotes: '',
    screenshotIds: [],
    createdAt: now,
    updatedAt: now,
  }
}

export function ReviewSessionForm({
  initial,
  existingScreenshots,
  onSave,
  onCancel,
}: {
  initial?: ReviewSession
  existingScreenshots: Screenshot[]
  onSave: (session: ReviewSession, newFiles: File[], removedScreenshotIds: string[]) => Promise<void>
  onCancel: () => void
}) {
  const [session, setSession] = useState<ReviewSession>(() => initial ?? emptySession())
  const [pending, setPending] = useState<PendingImage[]>([])
  const [removedIds, setRemovedIds] = useState<string[]>([])
  const [kept, setKept] = useState<Screenshot[]>(existingScreenshots)
  const [saving, setSaving] = useState(false)

  const removeExisting = (id: string) => {
    setKept((k) => k.filter((s) => s.id !== id))
    setRemovedIds((ids) => [...ids, id])
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await onSave({ ...session, updatedAt: Date.now() }, pending.map((p) => p.file), removedIds)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-300">Date</label>
        <input
          type="date"
          required
          value={session.date}
          onChange={(e) => setSession((s) => ({ ...s, date: e.target.value }))}
          className="w-full max-w-[220px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <ScreenshotUploader
        pending={pending}
        onPendingChange={setPending}
        existing={kept}
        onRemoveExisting={removeExisting}
      />

      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-300">Personal notes</label>
        <textarea
          rows={6}
          value={session.personalNotes}
          onChange={(e) => setSession((s) => ({ ...s, personalNotes: e.target.value }))}
          className="w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          placeholder="How the day went overall, recurring themes across trades, anything worth remembering…"
        />
      </div>

      <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-4 py-2 text-sm font-medium text-slate-400 hover:text-slate-100"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save review'}
        </button>
      </div>
    </form>
  )
}
