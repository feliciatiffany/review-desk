import { useEffect, useRef, type ReactNode } from "react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { age, askAt, clock, firstName, found, isOpen, KIND, lastWord, money, oldest, open, sorted, status, total, unread, waiting, levelOf, PARTS, partsOf, type Level } from "@/lib/logic"
import type { Case, Group } from "@/lib/types"
import { cn } from "@/lib/utils"
import { COLS, ListHeader, type Look } from "./bar"
import { dish, drink } from "./food"
import { AsksSolved, Attention, HUE, sheet, StatePill, Unread } from "./symbols"

export interface Sel { group: string; case: string | null }

export const BAR: Record<Level, string> = { high: "bg-red-500", medium: "bg-yellow-400", low: "bg-neutral-400 dark:bg-neutral-400" }
export const LEVEL: Record<Level, string> = { high: "High", medium: "Medium", low: "Low" }

/** Urgency as one line along the top edge of a case. It is the box's own outline in colour, so it keeps the same curve and fades into the grey border at the sides. It holds still, then jumps one step longer when the score goes up. Low urgency stays plain. */
function UrgencyEdge({ g, now }: { g: Group; now: number }) {
  const level = levelOf(g, now)
  const full = partsOf(g, now)
  if (level === "low") return null
  return <span aria-hidden data-parts={full} className={cn("pointer-events-none absolute -inset-px rounded-2xl border-2 mask-[linear-gradient(to_bottom,black_5px,transparent_18px)] transition-[clip-path,border-color] duration-500 ease-out", level === "high" ? "border-red-500" : "border-yellow-400")} style={{ clipPath: `inset(0 ${100 - (full / PARTS) * 100}% 0 0)` }} />
}

/** The same line beside the score in Detail, on a track that shows the full nine. */
export function UrgencyBar({ g, now }: { g: Group; now: number }) {
  return (
    <span aria-hidden className="h-1 w-28 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
      <span className={cn("block h-full rounded-full transition-[width] duration-500 ease-out", BAR[levelOf(g, now)])} style={{ width: `${(partsOf(g, now) / PARTS) * 100}%` }} />
    </span>
  )
}

const row = cn(COLS, "relative w-full cursor-pointer grid-cols-[minmax(0,1fr)_4.25rem_5.5rem] items-center rounded-2xl border pl-4 text-left text-sm outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset")
const picked = "border-foreground/25 bg-muted hover:bg-muted"

/** A round picture: the customer's own dish, or a coworker's drink. The name is always written beside it. */
export function Face({ c, name, className }: { c?: Case; name?: string; className?: string }) {
  const { Icon, hue } = c ? dish(c) : { Icon: drink(name ?? ""), hue: "blue" as const }
  return <Avatar aria-hidden className={cn("size-8 after:hidden", className)}><AvatarFallback className={cn("border", HUE[hue])}><Icon strokeWidth={1.75} className="size-[18px]" /></AvatarFallback></Avatar>
}
export function Faces({ cases }: { cases: Case[] }) {
  return <span className="flex shrink-0 -space-x-2">{cases.slice(0, 2).map((c) => <Face key={c.id} c={c} className="ring-2 ring-background" />)}</span>
}

function Status({ g, cs }: { g: Group; cs: Case[] }) {
  const busy = cs.some((c) => c.retry)
  const done = !cs.some(isOpen)
  const kinds = new Set(cs.map(status))
  const text = busy ? "Retrying" : !done ? KIND[g.kind].pill : kinds.size === 1 ? status(cs[0]) : "Done"
  return <StatePill state={busy ? "Retrying" : !done ? g.kind : text!} label={text!} />
}

function Cells({ cs, g, now }: { cs: Case[]; g: Group; now: number }) {
  const live = cs.filter(isOpen)
  const sum = total(live.length ? live : cs)
  // Waiting time while a case is on the desk, the time it was solved after that.
  const time = cs[0].solved ? clock(Math.max(...cs.map((c) => c.solved?.at ?? 0))) : age(oldest(live.length ? live : cs), now)
  return (
    <>
      <span className="pr-[11px] text-right tabular-nums">
        {sum ? money(sum) : <span className="text-muted-foreground">None</span>}
        <span className="mt-1 block text-xs text-muted-foreground @lg:hidden">{time}</span>
      </span>
      <span className="hidden pl-[11px] text-muted-foreground tabular-nums @lg:block">{time}</span>
      <Status g={g} cs={cs} />
    </>
  )
}

/** The customer's unread message, shown in the row until someone opens it. */
function Preview({ c }: { c: Case }) {
  return <span className="block truncate font-normal text-foreground">{firstName(c)}: {lastWord(c)?.text}</span>
}

/** Home and History: one rounded box with the title, the controls and the cases. */
export function CaseList({ title, empty, groups, now, sel, onSelect, look, setLook, notice, jump }: { title: string; empty: string; groups: Group[]; now: number; sel: Sel | null; onSelect: (s: Sel) => void; look: Look; setLook: (l: Look) => void; notice: ReactNode; jump: number }) {
  const { query, filter, sort } = look
  const shown = sorted(groups, sort).map((g) => ({ g, cases: found(g, filter, query) })).filter((x) => x.cases.length)
  const box = useRef<HTMLElement>(null)
  // Opening a reply from the notice brings its row into view.
  useEffect(() => { if (jump) box.current?.querySelector("li [aria-current]")?.scrollIntoView({ block: "center" }) }, [jump])
  return (
    <section ref={box} aria-label={title} className={sheet}>
      <div className="@container h-full overflow-y-auto px-3 pb-3">
        <div className="sticky top-0 z-10 bg-background">
          <div className="flex h-14 items-center justify-between gap-4 pt-1"><h2 className="text-base font-medium">{title}</h2>{notice}</div>
          {!!groups.length && <ListHeader groups={groups} look={look} setLook={setLook} />}
        </div>
        {!groups.length && <p className="pt-12 text-center text-sm text-muted-foreground">{empty}</p>}
        {!!groups.length && !shown.length && (
          <div className="grid justify-items-center gap-4 pt-12 text-sm">
            <p className="text-muted-foreground" role="status">No cases match.</p>
            <Button variant="outline" className="max-lg:h-11" onClick={() => setLook({ ...look, query: "", filter: "all" })}>Show all cases</Button>
          </div>
        )}
        <ul aria-label="Cases" className="grid gap-3">
          {shown.map(({ g, cases }) => {
            const fresh = waiting([g])[0]?.c
            const single = g.cases.length === 1
            const only = g.cases[0]
            const active = sel?.group === g.id
            const live = open(g)
            const level: Level = live.length ? levelOf(g, now) : "low"
            const times = g.cases.map((c) => c.openedAt)
            // A search that finds only some of a group opens it, so the match is visible.
            const expanded = active || (!!query.trim() && cases.length < g.cases.length)
            const current = active && (single || !sel.case)
            return (
              <li key={g.id}>
                <button type="button" aria-current={current || undefined} aria-expanded={single ? undefined : expanded} className={cn(row, "min-h-16 py-3", current && picked)}
                  onClick={() => onSelect({ group: g.id, case: single ? only.id : null })}>
                  {!!live.length && <UrgencyEdge g={g} now={now} />}
                  {!!live.length && <span className="sr-only">{LEVEL[level]} urgency.</span>}
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="w-14 shrink-0">{single ? <Face c={only} /> : <Faces cases={g.cases} />}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-medium">{single ? only.customer : g.name}{single && only.flag && <Attention label="Look closer" />}<Unread n={unread(g.cases)} />{(askAt(g.cases) ?? Infinity) <= now && <AsksSolved />}</span>
                      {fresh ? <Preview c={fresh} /> : <span className="block text-muted-foreground">{single ? only.context : `${g.cases.length} customers, ${g.context}`}</span>}
                      {!single && <span className="mt-1 block text-xs text-muted-foreground tabular-nums">{clock(Math.min(...times))} to {clock(Math.max(...times))}</span>}
                    </span>
                  </span>
                  <Cells cs={g.cases} g={g} now={now} />
                </button>
                {!single && expanded && (
                  <ul aria-label={g.name} className="grid gap-1 pt-1">
                    {cases.map((c) => (
                      <li key={c.id}>
                        <button type="button" aria-current={sel?.case === c.id || undefined} className={cn(row, "min-h-12 border-transparent py-2 pl-21", sel?.case === c.id && picked)} onClick={() => onSelect({ group: g.id, case: c.id })}>
                          <span className="flex min-w-0 items-center gap-3">
                            <Face c={c} />
                            <span className="min-w-0">
                              <span className="flex items-center gap-2">{c.customer}{c.flag && isOpen(c) && <Attention label="Look closer" />}<Unread n={unread([c])} /></span>
                              {!!c.unread && <Preview c={c} />}
                            </span>
                          </span>
                          <Cells cs={[c]} g={g} now={now} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
