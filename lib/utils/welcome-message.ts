// Generates a friendly, situation-aware welcome message for the dashboard.
// All messages support a {name} placeholder.

export interface WelcomeContext {
  firstName?: string
  /** ISO timestamp of the user's previous visit, or null for first visit. */
  lastLoginISO?: string | null
  /** Override "now" for testing. Defaults to current time. */
  now?: Date
}

// ──────────────────────────────────────────────────────────────────────────────
// Message buckets — pick from highest priority matching bucket, then randomize.
// ──────────────────────────────────────────────────────────────────────────────

const FIRST_VISIT = [
  "Welcome aboard, {name}! Let's set the airflow for something great.",
  "Glad you're here, {name}. Time to map out your first project.",
  "{name}, welcome to your HVAC command center. Take a look around!",
  "Hey {name}! You've just unlocked your project dashboard — let's get rolling.",
  "Welcome, {name}! Every great installation starts with a single calculation.",
]

const LONG_ABSENCE_60 = [
  "{name}! It's been ages — welcome back. Lots may have changed; take a peek around.",
  "Look who's back! Two months is a long time, {name}. Hope all's well.",
  "Welcome home, {name}. We've been keeping the ducts warm for you.",
  "It's good to see you again, {name}. Let's catch up on what you missed.",
  "{name}, you've been missed! Let's get you back into the flow.",
]

const LONG_ABSENCE_30 = [
  "It's been a month, {name}! Welcome back — hope you're well rested.",
  "Welcome back after a long break, {name}. Ready to pick up where you left off?",
  "{name}, great to see you again. A lot can happen in a month — let's check in.",
  "Long time no see, {name}! Your dashboard is right where you left it.",
  "Welcome back, {name}. Don't worry, the heat exchangers held up while you were away.",
]

const LONG_ABSENCE_14 = [
  "Welcome back, {name}! It's been a couple of weeks. Anything we can help with?",
  "{name}, glad you're back. Let's see what needs your attention.",
  "Hey {name}, two weeks flew by! Here's where things stand.",
  "Welcome back, {name}. The team's been busy — take a look.",
  "{name}, we kept the lights on for you. Welcome back!",
]

const LONG_ABSENCE_7 = [
  "Welcome back, {name}! A whole week — hope it was a good one.",
  "Hey {name}, missed you this week. Let's get you up to speed.",
  "Good to have you back, {name}. Here's what happened while you were away.",
  "Back in action, {name}! Let's see what's new.",
  "{name}, welcome back. Coffee on, dashboard ready.",
]

const RECENT_3 = [
  "Welcome back, {name}! Picking up where you left off?",
  "Hi {name} — good to see you again so soon.",
  "Hey {name}, welcome back. Let's keep the momentum going.",
  "Back already, {name}? Let's make today count.",
  "{name}, glad you're here. Let's get to work.",
]

const SAME_DAY = [
  "Hey {name}, welcome back!",
  "Back so soon, {name}? Let's keep at it.",
  "Hi again, {name}. Anything new to tackle?",
  "{name}, welcome back to your dashboard.",
  "Refresh time, {name}? Here's the latest.",
]

const MORNING = [
  "Good morning, {name}! Let's make today count.",
  "Morning, {name}! Coffee in hand? Let's roll.",
  "Top of the morning, {name}. The dashboard is ready when you are.",
  "Good morning, {name}. Fresh day, fresh airflow.",
  "Rise and shine, {name}! Here's your morning brief.",
  "Morning, {name}! Let's set the pace for the day.",
]

const AFTERNOON = [
  "Good afternoon, {name}! Hope your day is going well.",
  "Afternoon, {name}. Let's tackle what's next.",
  "Hi {name}, hope lunch was good. Here's what's happening.",
  "Good afternoon, {name}! The dashboard's all yours.",
  "Welcome back this afternoon, {name}. Let's keep things moving.",
]

const EVENING = [
  "Good evening, {name}. Wrapping up the day or just getting started?",
  "Evening, {name}! Here's a snapshot of where things stand.",
  "Hi {name}, hope you had a productive day.",
  "Good evening, {name}. Let's tie up some loose ends.",
  "Welcome back, {name}. Evening check-in mode.",
]

const LATE_NIGHT = [
  "Burning the midnight oil, {name}? Take it easy.",
  "Late night session, {name}? We've got your back.",
  "Hi {name}. Don't forget to rest — the projects will be here tomorrow.",
  "{name}, the dashboard's open whenever you need it. Even at this hour.",
  "Working late, {name}? Let's keep it focused.",
]

const MONDAY = [
  "Happy Monday, {name}! Let's set the tone for the week.",
  "Monday again, {name}. New week, new wins.",
  "{name}, Monday's here. Let's plan the wins.",
  "Welcome to a new week, {name}.",
]

const FRIDAY = [
  "Happy Friday, {name}! Let's wrap up the week strong.",
  "{name}, almost weekend! Time to clear the deck.",
  "Friday energy, {name}. Let's finish what we started.",
  "TGIF, {name}! Here's what's left for the week.",
]

const WEEKEND = [
  "Weekend hustle, {name}? Let's keep it light and effective.",
  "Working the weekend, {name}? Respect.",
  "{name}, your dashboard works weekends too. Let's go.",
  "Weekend session, {name}. Hope you carve out some downtime.",
]

const NEW_YEAR = [
  "Happy New Year, {name}! Fresh start, fresh projects.",
  "{name}, here's to a great year ahead!",
  "New year, new wins, {name}. Let's go.",
  "Welcome to a brand new year, {name}.",
]

const YEAR_END = [
  "Year-end stretch, {name}! Let's close the books strong.",
  "{name}, almost done with the year. Let's wrap it up.",
  "Final stretch of the year, {name}. You've got this.",
]

// Generic positives — always-safe fallback / spice
const GENERIC_POSITIVE = [
  "Welcome back, {name}! Here's what's happening with your projects.",
  "Hi {name}, the dashboard's all set for you.",
  "Hey {name}, glad you're here. Let's get into it.",
  "{name}, you're in the right place. Let's go.",
  "Good to see you, {name}.",
  "{name}, your project pulse — coming right up.",
  "Welcome, {name}. Let's keep things flowing.",
  "Hi {name}! Nothing better than a clean dashboard.",
  "{name}, ready to make some progress today?",
  "Let's make it count, {name}.",
]

// ──────────────────────────────────────────────────────────────────────────────

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function format(template: string, name: string): string {
  // Replace {name} with the trimmed name, falling back to "there" if empty.
  const safeName = name && name.trim().length > 0 ? name.trim() : "there"
  return template.replace(/\{name\}/g, safeName)
}

function isNewYearWindow(d: Date): boolean {
  // Jan 1 — Jan 3 inclusive
  return d.getMonth() === 0 && d.getDate() <= 3
}

function isYearEndWindow(d: Date): boolean {
  // Dec 26 — Dec 31 inclusive
  return d.getMonth() === 11 && d.getDate() >= 26
}

function timeOfDayBucket(d: Date): string[] | null {
  const h = d.getHours()
  if (h >= 5 && h < 12) return MORNING
  if (h >= 12 && h < 17) return AFTERNOON
  if (h >= 17 && h < 22) return EVENING
  // 22 — 04
  return LATE_NIGHT
}

function dayOfWeekBucket(d: Date): string[] | null {
  const day = d.getDay() // 0 Sun … 6 Sat
  if (day === 1) return MONDAY
  if (day === 5) return FRIDAY
  if (day === 0 || day === 6) return WEEKEND
  return null
}

export function getWelcomeMessage(ctx: WelcomeContext = {}): string {
  const now = ctx.now ?? new Date()
  const name = ctx.firstName ?? ""

  // 1. Special date overrides — most evocative, win first.
  if (isNewYearWindow(now)) return format(pick(NEW_YEAR), name)
  if (isYearEndWindow(now)) return format(pick(YEAR_END), name)

  // 2. First-ever visit (no record of a previous session).
  if (!ctx.lastLoginISO) return format(pick(FIRST_VISIT), name)

  const last = new Date(ctx.lastLoginISO)
  const diffMs = Math.max(0, now.getTime() - last.getTime())
  const diffHours = diffMs / (1000 * 60 * 60)
  const diffDays = diffHours / 24

  // 3. Long-absence buckets.
  if (diffDays >= 60) return format(pick(LONG_ABSENCE_60), name)
  if (diffDays >= 30) return format(pick(LONG_ABSENCE_30), name)
  if (diffDays >= 14) return format(pick(LONG_ABSENCE_14), name)
  if (diffDays >= 7)  return format(pick(LONG_ABSENCE_7),  name)
  if (diffDays >= 3)  return format(pick(RECENT_3),        name)

  // 4. Same-day return — rotate through time-of-day / day-of-week / generic.
  if (diffHours < 6) return format(pick(SAME_DAY), name)

  // 5. Mix of time-of-day, day-of-week, and generic. Each bucket has a fair
  //    shot so the greeting feels varied across visits.
  const candidates: string[][] = []
  const tod = timeOfDayBucket(now)
  if (tod) candidates.push(tod)
  const dow = dayOfWeekBucket(now)
  if (dow) candidates.push(dow)
  candidates.push(GENERIC_POSITIVE)

  const bucket = pick(candidates)
  return format(pick(bucket), name)
}
