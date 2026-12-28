import type { Case, Group, Kind, Past } from "./types"

export const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" })
export const minutes = (at: number, now: number) => Math.max(0, Math.floor((now - at) / 60_000))
export const age = (at: number, now: number) => {
  const m = minutes(at, now)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`
}
export const day = (at: number) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
export const clock = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export const KIND: Record<Kind, { pill: string; title: string; about: string }> = {
  approval: { pill: "Approval", title: "Needs approval", about: "The agent is ready and needs your yes, or your edits." },
  input: { pill: "Input", title: "Needs input", about: "The agent is stuck on something only you know." },
  failed: { pill: "Failed", title: "Failed", about: "Something broke." },
}

export const isOpen = (c: Case) => !c.decision && !c.passed && !c.solved
export const open = (g: Group) => g.cases.filter(isOpen)
export const total = (cs: Case[]) => cs.reduce((s, c) => s + (c.amount ?? 0), 0)
export const oldest = (cs: Case[]) => Math.min(...cs.map((c) => c.openedAt))
/** What the customer last wrote, and when. */
export const lastWord = (c: Case) => c.chat.filter((m) => m.from === "customer").at(-1)
/** Cases with a message nobody has read: safety first, then the customer who has waited longest. */
export const waiting = (groups: Group[]) => groups
  .flatMap((g) => g.cases.filter((c) => c.unread).map((c) => ({ g, c })))
  .sort((a, b) => Number(!!b.g.safety) - Number(!!a.g.safety) || (lastWord(a.c)?.at ?? 0) - (lastWord(b.c)?.at ?? 0))
export const firstName = (c: Case) => c.customer.split(" ")[0]
export const unread = (cs: Case[]) => cs.reduce((n, c) => n + (c.unread ?? 0), 0)
/** The customer wrote back after the answer. */
export const replied = (c: Case) => !!c.decision && c.chat.some((m) => m.from === "customer" && m.at > c.decision!.at)
/* After an answer or a decline, the agent asks whether the case is solved. It waits this long after the last message. */
export const ASK_AFTER = 5_000
export const ASK_AGAIN = 60_000
/** When to ask about these cases, or null when there is nothing to ask. */
export function askAt(cs: Case[]): number | null {
  if (!cs.length || cs.some((c) => !c.decision || c.solved || c.retry || c.unread)) return null
  return Math.max(...cs.map((c) => Math.max(c.askAfter ?? 0, Math.max(c.decision!.at, c.chat.at(-1)?.at ?? 0) + ASK_AFTER)))
}
export const status = (c: Case) => c.decision?.outcome ?? (c.passed ? "Passed" : undefined)

/* Urgency: each factor is ranked 1 to 3, and the ranks are added up. Change the numbers here. */
export const FACTORS = {
  time: [5, 15], // minutes waiting: under 5 is 1, 5 to 14 is 2, 15 or more is 3
  amount: [30, 100], // dollars: under 30 is 1, 30 to 99 is 2, 100 or more is 3, no amount is 0
  cases: [2, 5], // similar cases: 1 is 1, 2 to 4 is 2, 5 or more is 3
}
export const LEVELS = { high: 7, medium: 5 }
export type Level = "high" | "medium" | "low"

const points = (n: number, [mid, top]: number[]) => (n >= top ? 3 : n >= mid ? 2 : 1)

export function urgency(cs: Case[], now: number) {
  const sum = total(cs)
  const time = points(minutes(oldest(cs), now), FACTORS.time)
  const amount = sum ? points(sum, FACTORS.amount) : 0
  const cases = points(cs.length, FACTORS.cases)
  const score = time + amount + cases
  const level: Level = score >= LEVELS.high ? "high" : score >= LEVELS.medium ? "medium" : "low"
  return { time, amount, cases, score, level }
}

/** Safety cases are always high. Everything else follows the score. */
export const levelOf = (g: Group, now: number): Level => (g.safety ? "high" : urgency(open(g), now).level)

/** Parts of the urgency bar that are full: one per point. A safety case is always full. */
export const PARTS = 9
export const partsOf = (g: Group, now: number) => (g.safety ? PARTS : urgency(open(g), now).score)

/** Safety first, then open work by score, then by waiting time. Finished work sinks to the bottom. */
export function ranked(groups: Group[], now: number) {
  const key = (g: Group) => (open(g).length ? urgency(open(g), now).score + (g.safety ? 100 : 0) : -1)
  const wait = (g: Group) => oldest(open(g).length ? open(g) : g.cases)
  return [...groups].sort((a, b) => key(b) - key(a) || wait(a) - wait(b))
}

/** Home shows the cases still on the desk. History shows the solved ones, newest first. */
export const onDesk = (groups: Group[]) => groups.map((g) => ({ ...g, cases: g.cases.filter((c) => !c.solved) })).filter((g) => g.cases.length)
export const solvedOnes = (groups: Group[]) => {
  const at = (g: Group) => Math.max(...g.cases.map((c) => c.solved!.at))
  return groups.map((g) => ({ ...g, cases: g.cases.filter((c) => c.solved) })).filter((g) => g.cases.length).sort((a, b) => at(b) - at(a))
}

export const pastFor = (history: Past[], c: Case) =>
  history.filter((h) => h.customer === c.customer || (!!h.address && h.address === c.profile.address)).sort((a, b) => a.at - b.at)

/** A [part in brackets] in a suggestion is something the agent doesn't know. */
export const blank = (text: string) => text.match(/\[[^\]]+\]/)?.[0]

/* The filter and search above the case list */
export const FILTERS = { all: "All cases", approval: "Needs approval", input: "Needs input", failed: "Failed", passed: "Passed", done: "Done" }
export type Filter = keyof typeof FILTERS

export const passes = (g: Group, c: Case, f: Filter) =>
  f === "all" || (f === "done" ? !!c.decision || !!c.solved : f === "passed" ? !!c.passed && !c.decision : isOpen(c) && g.kind === f)

/** The cases of a group to show. A search for the group's own name shows all of them. */
export function found(g: Group, f: Filter, query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const group = `${g.name} ${g.context}`
  return g.cases.filter((c) => {
    const text = [group, c.customer, c.context, c.order.number, c.order.items, c.restaurant.name, c.driver.name].join(" ").toLowerCase()
    return passes(g, c, f) && words.every((w) => text.includes(w))
  })
}

/** The order picked in the column headers. No pick means by urgency. */
export type Sort = { by: "amount" | "time"; dir: "down" | "up" } | null

/** Safety stays first and finished work stays last, whatever the order. */
export function sorted(groups: Group[], sort: Sort) {
  if (!sort) return groups
  const place = (g: Group) => (!open(g).length ? 2 : g.safety ? 0 : 1)
  const value = (g: Group) => {
    const cs = open(g).length ? open(g) : g.cases
    return sort.by === "amount" ? total(cs) : -oldest(cs)
  }
  return [...groups].sort((a, b) => place(a) - place(b) || (sort.dir === "down" ? value(b) - value(a) : value(a) - value(b)))
}
