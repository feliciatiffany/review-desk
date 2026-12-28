import { useState } from "react"
import { ArrowLeft, ArrowUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ME, PEOPLE } from "@/lib/data"
import type { Desk } from "@/lib/store"
import type { State, TeamMessage } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Thread, type Line } from "./bubble"
import { Face, type Sel } from "./list"
import { sheet } from "./symbols"

/** The case a message is about, wherever it lives now. */
export function linked(state: State, m?: TeamMessage): Sel | null {
  if (!m?.group) return null
  const g = m.case ? state.groups.find((x) => x.cases.some((c) => c.id === m.case)) : state.groups.find((x) => x.id === m.group)
  return g ? { group: g.id, case: m.case ?? null } : null
}
const title = (state: State, s: Sel) => {
  const g = state.groups.find((x) => x.id === s.group)!
  const c = g.cases.find((x) => x.id === s.case)
  return c ? `${c.customer}, ${c.context}` : `${g.name}, ${g.cases.length} cases`
}

export function Team({ desk, who, setWho, sel, onCase }: { desk: Desk; who: string | null; setWho: (w: string | null) => void; sel: Sel | null; onCase: (s: Sel, show?: boolean) => void }) {
  const { state } = desk
  const [lines, setLines] = useState<Record<string, string>>({})
  const last = (n: string) => state.team[n]?.at(-1)
  const people = [...PEOPLE].sort((a, b) => (last(b.name)?.at ?? 0) - (last(a.name)?.at ?? 0))
  const name = who ?? people[0].name
  const messages = state.team[name] ?? []
  const line = lines[name] ?? ""
  const send = () => {
    if (!line.trim()) return
    desk.post(name, { text: line.trim(), group: sel?.group, case: sel?.case ?? undefined })
    setLines({ ...lines, [name]: "" })
  }
  return (
    <div className={cn(sheet, "flex flex-col")}>
      <h2 className={cn("px-6 pt-4 pb-3 text-base font-medium", who && "max-sm:hidden")}>Chatbox</h2>
      <div className="flex min-h-0 flex-1">
      <ul aria-label="Coworkers" className={cn("w-full shrink-0 overflow-y-auto px-3 sm:block sm:w-56", who && "max-sm:hidden")}>
        {people.map((p) => (
          <li key={p.name}>
            <button type="button" aria-current={p.name === name || undefined} className={cn("flex w-full items-center gap-3 rounded-2xl border border-transparent px-3 py-3 text-left text-sm outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset", p.name === name && "sm:border-border")}
              onClick={() => { setWho(p.name); const s = linked(state, last(p.name)); if (s) onCase(s) }}>
              <Face name={p.name} />
              <span className="min-w-0"><span className="block font-medium">{p.name}</span><span className="block truncate text-muted-foreground">{last(p.name)?.text ?? "No messages yet"}</span></span>
            </button>
          </li>
        ))}
      </ul>
      <section aria-label={`Chat with ${name}`} className={cn("mr-3 mb-3 flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border max-sm:ml-3", !who && "max-sm:hidden")}>
        <Button variant="ghost" className="m-1 h-11 self-start sm:hidden" onClick={() => setWho(null)}><ArrowLeft /> Coworkers</Button>
        <div className="flex shrink-0 items-center gap-3 border-b px-4 py-3 text-sm sm:px-6">
          <Face name={name} />
          <div className="min-w-0"><h3 className="font-medium">{name}</h3><p className="text-muted-foreground">{PEOPLE.find((p) => p.name === name)?.role}</p></div>
        </div>
        <Thread label={`Messages with ${name}`} empty={`No messages with ${name} yet.`} lines={messages.map((m, i): Line => {
          const s = linked(state, m)
          const prev = messages[i - 1]
          const fresh = !prev || prev.group !== m.group || prev.case !== m.case
          const mine = m.from === "me"
          return {
            name: mine ? ME : name, label: mine ? `${ME} (you)` : name, kind: mine ? "staff" : "customer", mine, at: m.at,
            body: <>{s && fresh && <button type="button" className="mb-1 block text-left font-medium underline underline-offset-4 max-lg:min-h-11" onClick={() => onCase(s, true)}>{title(state, s)}</button>}{m.text}</>,
          }
        })} />
        <form className="shrink-0 p-4 pt-0" onSubmit={(e) => { e.preventDefault(); send() }}>
          <div className="relative rounded-2xl border focus-within:border-ring">
            {sel && <p className="px-4 pt-3 text-xs text-muted-foreground">About {title(state, sel)}</p>}
            <Textarea aria-label={`Message ${name}`} placeholder={`Message ${name}`} rows={3} className="min-h-24 resize-none border-0 bg-transparent px-4 pr-16 shadow-none focus-visible:ring-0 dark:bg-transparent" value={line}
              onChange={(e) => setLines({ ...lines, [name]: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }} />
            <Button type="submit" size="icon" className="absolute right-3 bottom-3 size-8 rounded-xl max-lg:size-11" disabled={!line.trim()} aria-label="Send message" title="Send message"><ArrowUp /></Button>
          </div>
        </form>
      </section>
      </div>
    </div>
  )
}
