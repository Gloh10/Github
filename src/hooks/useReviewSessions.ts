import { useCallback, useEffect, useState } from 'react'
import {
  addReviewScreenshot,
  deleteReviewSession as dbDeleteReviewSession,
  deleteScreenshot,
  getAllReviewSessions,
  saveReviewSession,
} from '../lib/db'
import type { ReviewSession } from '../types'

export function useReviewSessions() {
  const [sessions, setSessions] = useState<ReviewSession[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const all = await getAllReviewSessions()
    setSessions(all)
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const removeReviewSession = useCallback(
    async (id: string) => {
      await dbDeleteReviewSession(id)
      await refresh()
    },
    [refresh],
  )

  const saveReviewSessionWithScreenshots = useCallback(
    async (session: ReviewSession, newFiles: File[], removedScreenshotIds: string[]) => {
      for (const id of removedScreenshotIds) {
        await deleteScreenshot(id)
      }
      const keptIds = session.screenshotIds.filter((id) => !removedScreenshotIds.includes(id))
      const newIds: string[] = []
      for (const file of newFiles) {
        const shot = await addReviewScreenshot(session.id, file, file.name)
        newIds.push(shot.id)
      }
      await saveReviewSession({ ...session, screenshotIds: [...keptIds, ...newIds] })
      await refresh()
    },
    [refresh],
  )

  return { sessions, loading, removeReviewSession, saveReviewSessionWithScreenshots, refresh }
}
