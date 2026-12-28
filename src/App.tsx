import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, History, House, MessageSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Look } from "@/components/bar"
import { CasePanel } from "@/components/detail"
import { CaseList, type Sel } from "@/components/list"
import { linked, Team } from "@/components/team"
import { Unread } from "@/components/symbols"
import { lastWord, onDesk, ranked, replied, solvedOnes, unread, waiting } from "@/lib/logic"
import { useDesk, type Desk } from "@/lib/store"
import type { Case, Draft } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Says what left Home and offers to bring it back. */
function MovedNote({ desk }: { desk: Desk }) {
  const { moved, state } = desk
  const cs = moved ? state.groups.flatMap((g) => g.cases).filter((c) => moved.ids.includes(c.id)) : []
  // A sent refund can be undone until the customer has written back. Marking as solved can always be undone.
  const back = moved?.how === "solved" || (moved?.how === "approved" && !cs.some(replied))
  return (
    <div role="status" className="pointer-events-none absolute inset-x-3 bottom-4 z-20 flex justify-center">
      {moved && !!cs.length && (
        <div className="pointer-events-auto flex min-h-12 items-center gap-4 rounded-full border border-foreground/25 bg-background py-1.5 pr-2 pl-5 text-sm">
          <span>{cs.length === 1 ? cs[0].customer : `${cs.length} cases`} {moved.how}, moved to History</span>
          {back ? <Button variant="outline" onClick={() => (moved.how === "approved" ? desk.undo : desk.reopen)(moved.ids)}>Undo</Button> : <span className="w-1" />}
        </div>
      )}
    </div>
  )
}

/** Sits beside the title, so a new reply never pushes the cases down. It opens one reply at a time. */
function ReplyNote({ c, n, onOpen }: { c?: Case; n: number; onOpen: () => void }) {
  return (
    <div role="status" className="flex min-w-0 justify-end">
      {c && (
        <Button variant="outline" className="h-9 max-w-full min-w-0 shrink gap-2 pr-3.5 pl-2 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300" onClick={onOpen}>
          <Unread n={n} />
          <span className="shrink-0">{c.customer} replied</span>
          <span className="min-w-0 truncate font-normal text-muted-foreground">{lastWord(c)?.text}</span>
        </Button>
      )}
    </div>
  )
}

type View = "home" | "history" | "team"
const NAV: [View, string, typeof House][] = [["home", "Home", House], ["history", "History", History], ["team", "Chatbox", MessageSquare]]

export default function App() {
  const desk = useDesk()
  const { state } = desk
  const [now, setNow] = useState(() => Date.now())
  const [view, setView] = useState<View>("home")
  const [picked, setPicked] = useState<Sel | null>(null)
  const [kept, setKept] = useState<Sel | null>(null)
  const [talk, setTalk] = useState<Sel | null>(() => linked(state, state.team.Sam.at(-1)))
  const [who, setWho] = useState<string | null>(null)
  const [onPanel, setOnPanel] = useState(false)
  const [look, setLook] = useState<Look>({ query: "", filter: "all", sort: null })
  const [oldLook, setOldLook] = useState<Look>({ query: "", filter: "all", sort: null })
  const [jump, setJump] = useState(0)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 10_000); return () => clearInterval(t) }, [])
  const groups = useMemo(() => ranked(state.groups, now), [state.groups, now])

  // Pin the first case on load, so the panel doesn't jump when the order changes.
  const [start] = useState<Sel>(() => ({ group: groups[0].id, case: groups[0].cases.length === 1 ? groups[0].cases[0].id : null }))
  const desks = useMemo(() => ({ home: onDesk(groups), history: solvedOnes(groups), team: groups }), [groups])
  const pool = desks[view]
  const want = view === "home" ? picked ?? start : view === "history" ? kept : talk
  const at = pool.find((x) => x.id === want?.group && (!want.case || x.cases.some((y) => y.id === want.case)))
  // When the open case is solved or reopened it leaves this list, so the first one left opens.
  const g = at ?? (view === "team" ? undefined : pool[0])
  const c = g && (g.cases.find((x) => x.id === want?.case) ?? (g.cases.length === 1 ? g.cases[0] : undefined))
  const sel: Sel | null = g ? { group: g.id, case: c?.id ?? null } : null
  const id = c?.id ?? g?.id ?? ""

  const open = (s: Sel, show = true) => { (view === "home" ? setPicked : view === "history" ? setKept : setTalk)(s); if (show) setOnPanel(true) }
  // Replies on Home and in History share one notice.
  const news = waiting(groups)
  const next = news[0]
  const openReply = () => {
    if (!next) return
    const v: View = next.c.solved ? "history" : "home"
    setView(v)
    ;(v === "home" ? setPicked : setKept)({ group: next.g.id, case: next.c.id })
    setOnPanel(true)
    setJump((k) => k + 1) // reopens the panel on the chat, even when this case is already open
  }
  const notice = <ReplyNote c={next?.c} n={unread(news.map((x) => x.c))} onOpen={openReply} />
  const go = (v: View) => {
    // Coming from Home, open the newest conversation with its case.
    if (v === "team" && view !== "team") {
      const newest = Object.values(state.team).flatMap((m) => m.at(-1) ?? []).sort((a, b) => b.at - a.at)[0]
      setWho(null)
      setTalk(linked(state, newest))
    }
    setView(v)
    setOnPanel(false)
  }
  const setDraft = (d: Draft | null) => setDrafts((all) => { const next = { ...all }; if (d) next[id] = d; else delete next[id]; return next })

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <h1 className="sr-only">Review desk</h1>
      <nav aria-label="Main" className="flex shrink-0 gap-1 px-4 pt-3 lg:w-22 lg:flex-col lg:px-2 lg:pt-4">
        {NAV.map(([v, label, Icon]) => (
          <Button key={v} variant="ghost" aria-current={view === v ? "page" : undefined} className={cn("relative h-11 gap-2 lg:text-xs lg:h-14 lg:flex-col lg:gap-1 lg:rounded-2xl", view === v && "bg-muted")} onClick={() => go(v)}><Icon />{label}{v !== "team" && <span role={view === "team" ? "status" : undefined} className="lg:absolute lg:top-0.5 lg:right-0.5"><Unread n={unread(desks[v].flatMap((x) => x.cases))} /></span>}</Button>
        ))}
      </nav>
      <main className="flex min-h-0 min-w-0 flex-1 gap-4 p-4 max-lg:pt-3 lg:pl-2">
        <div className={cn("relative min-w-0 flex-[23] lg:block", onPanel && "hidden")}>
          {view === "home" ? <CaseList key="home" title="Home" empty="No cases waiting." groups={pool} now={now} sel={sel} onSelect={open} look={look} setLook={setLook} notice={notice} jump={jump} />
            : view === "history" ? <CaseList key="history" title="History" empty="No solved cases yet. Approved, retried and solved cases are kept here." groups={pool} now={now} sel={sel} onSelect={open} look={oldLook} setLook={setOldLook} notice={notice} jump={jump} /> : <Team desk={desk} who={who} setWho={setWho} sel={sel} onCase={(s, show) => open(s, !!show)} />}
          <MovedNote desk={desk} />
        </div>
        <aside aria-label="Selected case" className={cn("min-h-0 min-w-0 flex-[20] min-[1400px]:flex-[24] flex-col lg:flex", onPanel ? "flex" : "hidden")}>
          <Button variant="ghost" className="mb-2 -ml-2 h-11 self-start lg:hidden" onClick={() => setOnPanel(false)}><ArrowLeft /> {NAV.find(([v]) => v === view)![1]}</Button>
          <div className="min-h-0 flex-1">
            {g && <CasePanel key={`${view}-${id}-${jump}`} g={g} c={c} now={now} desk={desk} draft={drafts[id]} setDraft={setDraft} history={state.history} onOpen={(x) => open({ group: g.id, case: x })} />}
          </div>
        </aside>
      </main>
    </div>
  )
}
