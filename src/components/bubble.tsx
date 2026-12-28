import { useEffect, useRef } from "react"
import { clock, day } from "@/lib/logic"
import type { Case } from "@/lib/types"
import { cn } from "@/lib/utils"
import { AgentFace } from "./food"
import { Face } from "./list"

export interface Line { name: string; c?: Case; label: string; kind: "customer" | "agent" | "staff"; mine: boolean; at: number; body: React.ReactNode }

/* People are round: customers are their dish, the team are drinks. The AI agent is a bowl in a square, and its messages are only outlined. */
const FILL: Record<Line["kind"], string> = { customer: "bg-muted", agent: "border", staff: "bg-primary text-primary-foreground" }

function Who({ line }: { line: Line }) {
  if (line.kind !== "agent") return <Face c={line.c} name={line.name} />
  return <AgentFace />
}

/** A scrolling conversation that stays at the newest message. */
export function Thread({ lines, label, empty }: { lines: Line[]; label: string; empty?: string }) {
  const ref = useRef<HTMLOListElement>(null)
  useEffect(() => { ref.current?.scrollTo({ top: ref.current.scrollHeight }) }, [lines.length])
  const today = day(Date.now())
  return (
    <ol ref={ref} aria-label={label} tabIndex={0} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-1 pb-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset sm:px-6">
      {!lines.length && <li className="m-auto text-sm text-muted-foreground">{empty}</li>}
      {lines.map((x, i) => {
        const prev = lines[i - 1]
        const date = day(x.at)
        const newDay = !prev || day(prev.at) !== date
        // Messages sent close together by one sender share a name and a picture.
        const head = newDay || prev.label !== x.label || x.at - prev.at > 2 * 60_000
        return (
          <li key={i} className={cn("grid shrink-0", head ? "pt-4" : "pt-1")}>
            {newDay && <p className="pb-4 text-center text-xs text-muted-foreground">{date === today ? "Today" : date}</p>}
            <div className={cn("flex max-w-[88%] gap-2 text-sm", x.mine && "flex-row-reverse justify-self-end")}>
              <span className="w-8 shrink-0">{head && <Who line={x} />}</span>
              <div className={cn("grid min-w-0 gap-1", x.mine && "justify-items-end")}>
                {head ? <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">{x.label}</span> {clock(x.at)}</p> : <span className="sr-only">{x.label}</span>}
                <div className={cn("rounded-2xl px-3 py-2 break-words", FILL[x.kind])}>{x.body}</div>
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
