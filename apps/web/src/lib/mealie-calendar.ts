// Mealie meal-plan entries as synthetic all-day calendar events.
import type { AgendaEvent } from './api'
import type { MealieEntry } from './api/mealie'

// The web editor stores an all-day event at local noon of its day; noon stays on
// the right date through DST shifts, so match it rather than using midnight.
function noonFormatter(tz: string): Intl.DateTimeFormat | null {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    })
  } catch {
    return null // invalid zone: use UTC
  }
}

function noonIn(date: string, formatter: Intl.DateTimeFormat | null): string {
  const [y, m, d] = date.split('-').map(Number)
  const guess = Date.UTC(y, m - 1, d, 12)
  const offsetAt = (t: number) => {
    if (!formatter) return 0
    const parts: Record<string, number> = {}
    for (const p of formatter.formatToParts(t)) if (p.type !== 'literal') parts[p.type] = Number(p.value)
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - t
  }
  const first = guess - offsetAt(guess)
  return new Date(guess - offsetAt(first)).toISOString()
}

export function mealieEntriesToEvents(entries: MealieEntry[], tz: string): AgendaEvent[] {
  if (!entries.length) return []
  const formatter = noonFormatter(tz)
  const noons = new Map<string, string>()
  function startsAt(date: string) {
    const cached = noons.get(date)
    if (cached) return cached
    const noon = noonIn(date, formatter)
    noons.set(date, noon)
    return noon
  }
  return entries.map((e) => ({
    id: `mealie:${e.id}`,
    title: `🍽️ ${e.title}`,
    startsAt: startsAt(e.date),
    endsAt: null,
    allDay: true,
    location: null,
    personId: null,
    personName: null,
    personColor: null,
    personEmoji: null,
    participants: [],
    origin: 'mealie_plan',
    originRefId: e.recipe?.slug ?? null,
  }))
}

export function hideMealMirrors(events: AgendaEvent[]): AgendaEvent[] {
  return events.filter((e) => e.origin !== 'meal_plan' && e.origin !== 'meal_prep')
}
