import { defineEventHandler } from 'h3'
import { desc, eq } from 'drizzle-orm'
import { db } from '../db'
import { settings, events } from '../db/schema'
import { getSessionUser } from '../utils/auth'

export default defineEventHandler(async (event) => {
  const user = await getSessionUser(event)
  const appSettings = await db.select().from(settings).where(eq(settings.id, 1)).get()
  const allEvents = await db.select().from(events).orderBy(desc(events.id)).all()

  if (!user) {
    return {
      user: null,
      settings: appSettings ? { mokebName: appSettings.mokebName, logoDataUrl: appSettings.logoDataUrl, activeEventId: appSettings.activeEventId } : null,
      events: []
    }
  }

  return {
    user,
    settings: appSettings,
    events: allEvents
  }
})
