import { useEffect, useState } from "react"
import { Check, CircleAlert, Clock, Image } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { ME, PEOPLE } from "@/lib/data"
import { age, askAt, clock, day, isOpen, KIND, levelOf, money, pastFor, plural, replied, status, total, unread, urgency } from "@/lib/logic"
import type { Desk } from "@/lib/store"
import type { Case, Draft, Group, Message, Past } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Answer, suggested } from "./answer"
import { Thread, type Line } from "./bubble"
import { AgentFace } from "./food"
import { Face, LEVEL, UrgencyBar } from "./list"
import { Attention, box, StateIcon, TONE, Unread } from "./symbols"

/* One scale, from shadcn:
   text   base = title, sm = content, xs muted = labels and times; weights 400 and 500 only
   space  1 = lines of one item, 2 = icon, label or button pairs, 4 = groups, 6 = sections and page edge */

/** Underlined tabs inside the information box. */
const bar = "h-9! w-full justify-start gap-6! border-b p-0! max-lg:h-12!"
const tab_ = "h-full! flex-none rounded-none border-0! px-0! after:bottom-[-1px]!"
/** Detail and Chatbox: two wide pills, the open one filled. */
const big = "h-10! rounded-full border-border! data-active:bg-muted! max-lg:h-11!"
type Row = [string, React.ReactNode]

function Facts({ rows, className }: { rows: Row[]; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-4 text-sm", className)}>
      {rows.map(([k, v]) => (
        <div key={k} className="grid min-w-0 content-start gap-1">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className={cn("break-words", v === undefined && "text-muted-foreground")}>{v ?? "Not provided"}</dd>
        </div>
      ))}
    </dl>
  )
}

function PassDialog({ g, c, onClose, onPass }: { g: Group; c?: Case; onClose: () => void; onPass: (to: string, note: string) => void }) {
  const [to, setTo] = useState(g.kind === "failed" ? "Sam" : "")
  const [note, setNote] = useState("")
  const what = c ? "case" : plural(g.cases.filter(isOpen).length, "case")
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); onPass(to, note.trim()) }}>
          <DialogHeader>
            <DialogTitle>Pass {what}</DialogTitle>
            <DialogDescription>{c ? `${c.customer}, ${c.context}` : `${g.name}, ${g.context}`}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="pass-to">Pass to</Label>
            <Select value={to} onValueChange={setTo}>
              <SelectTrigger id="pass-to" className="w-full max-lg:h-11!"><SelectValue placeholder="Choose a coworker" /></SelectTrigger>
              <SelectContent>{PEOPLE.map((p) => <SelectItem key={p.name} value={p.name}>{p.name}, {p.role}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="note">What do they need to know?</Label>
            <Textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" className="max-lg:h-11" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="max-lg:h-11" disabled={!to || !note.trim()}>Pass {what}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Owner({ g, c, desk }: { g: Group; c?: Case; desk: Desk }) {
  const [passing, setPassing] = useState(false)
  const cs = c ? [c] : g.cases
  const live = cs.filter(isOpen)
  const away = cs.filter((x) => x.passed)
  const mine = live.length > 0 || !away.length
  const closed = cs.every((x) => x.solved)
  const ids = cs.map((x) => x.id)
  const n = (k: number) => (c ? "case" : plural(k, "case"))
  return (
    <section aria-label="Ownership" className="flex flex-wrap items-center gap-3">
      <div className="flex items-baseline gap-2 text-sm"><h3 className="text-muted-foreground">Case owner</h3><p className="font-medium">{mine ? `${ME} (you)` : away[0].passed!.to}</p></div>
      <div className="flex gap-2 empty:hidden">
      {live.length > 0 && <Button variant="outline" className="max-lg:h-11" disabled={live.some((x) => x.retry)} onClick={() => setPassing(true)}>Pass {n(live.length)}</Button>}
      {closed && <Button variant="outline" className="max-lg:h-11" onClick={() => desk.reopen(ids)}>Reopen {n(cs.length)}</Button>}
      {!live.length && away.length > 0 && <Button variant="outline" className="max-lg:h-11" onClick={() => desk.takeBack(away.map((x) => x.id))}>Take back {n(away.length)}</Button>}
      </div>
      {passing && <PassDialog g={g} c={c} onClose={() => setPassing(false)} onPass={(to, note) => { setPassing(false); desk.pass(live.map((x) => x.id), to, note, { group: g.id, case: c?.id }) }} />}
    </section>
  )
}

/** Who or what this is on the left, who owns it on the right. */
const head = "flex flex-wrap items-center justify-between gap-4"

function Profile({ c, past, owner }: { c: Case; past: Past[]; owner: React.ReactNode }) {
  const own = past.filter((p) => p.customer === c.customer && p.amount && p.outcome === "Approved")
  const p = c.profile
  return (
    <section className="grid gap-6">
      <div className={head}><div className="flex items-center gap-3"><Face c={c} /><div className="min-w-0"><h2 className="text-base leading-snug font-medium">{c.customer}</h2>{p.note && <p className="text-sm text-muted-foreground">{p.note}</p>}</div></div>{owner}</div>
      <Facts className="grid-cols-2 @lg:grid-cols-3" rows={[
        ["Phone", p.phone], ["Email", p.email], ["Address", p.address], ["Customer since", p.since], ["Orders", p.orders],
        ["Earlier refunds", own.length ? `${own.length}, ${money(own.reduce((n, x) => n + x.amount!, 0))}` : "None"],
      ]} />
    </section>
  )
}

function Failure({ g, c, owner }: { g: Group; c?: Case; owner: React.ReactNode }) {
  const f = (c ?? g.cases[0]).failure!
  // Refunds that went through on a retry count as sent.
  const sent = total((c ? [c] : g.cases).filter((x) => x.decision?.outcome === "Retried"))
  return (
    <section className="grid gap-6">
      <div className={head}><div className="flex items-center gap-3">{c && <Face c={c} />}<h2 className="text-base leading-snug font-medium">{c ? c.customer : g.name}</h2></div>{owner}</div>
      <Facts className="grid-cols-2 @lg:grid-cols-3" rows={[
        ["What failed", c ? f.what : plural(g.cases.length, "refund")], ["Error", <span className="text-red-700 dark:text-red-400">{f.error}</span>], ["Money sent", sent ? money(sent) : f.sent],
        ["Failed at", c ? clock(c.openedAt) : `${clock(Math.min(...g.cases.map((x) => x.openedAt)))} to ${clock(Math.max(...g.cases.map((x) => x.openedAt)))}`],
        ["Approved by", c ? f.approvedBy : [...new Set(g.cases.map((x) => x.failure!.approvedBy))].join(", ")], ["Customer was told", f.told],
      ]} />
    </section>
  )
}

function GroupCard({ g, owner }: { g: Group; owner: React.ReactNode }) {
  return (
    <section className="grid gap-6">
      <div className={head}><div><h2 className="text-base leading-snug font-medium">{g.name}</h2><p className="text-sm text-muted-foreground">{g.context}</p></div>{owner}</div>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">{g.cases.map((c) => <li key={c.id} className="flex items-center gap-2"><Face c={c} />{c.customer}</li>)}</ul>
    </section>
  )
}

function Decide({ g, c, now, onOpen }: { g: Group; c?: Case; now: number; onOpen: (id: string) => void }) {
  const live = (c ? [c] : g.cases).filter(isOpen)
  // A case in a group carries the group's urgency, as in the list.
  const scored = g.cases.filter(isOpen)
  const u = live.length && scored.length ? { ...urgency(scored, now), level: levelOf(g, now) } : null
  const h = "mb-4 text-sm font-medium"
  return (
    <div className="grid gap-6">
      {g.kind !== "failed" && (
        <section>
          <h3 className="mb-2 text-sm font-medium">Problem</h3>
          {c?.flag && <p className="mb-1 flex items-start gap-2 text-sm font-medium text-yellow-700 dark:text-yellow-400"><Attention className="mt-0.5" />{c.flag}</p>}
          <p className="max-w-prose text-sm text-pretty text-muted-foreground">{c ? c.problem : g.problem}</p>
        </section>
      )}
      {c ? (
        <>
          <div className="grid gap-6 border-t pt-6 @md:grid-cols-3">
            <section><h3 className={h}>Customer</h3><Facts rows={[["Ordered", c.order.items], ["Order note", c.order.note], ["Said", c.report.said], ["Photo", c.report.photo]]} /></section>
            <section><h3 className={h}>Restaurant</h3><Facts rows={[["Name", c.restaurant.name], ["Food ready", c.restaurant.ready], ["Restaurant said", c.restaurant.response], ["Same problem", c.restaurant.similar]]} /></section>
            <section><h3 className={h}>Driver</h3><Facts rows={[["Name", c.driver.name], ["Picked up", c.driver.pickedUp], ["Delivered", c.driver.delivered], ["Trip", c.driver.trip], ["Proof", c.driver.proof]]} /></section>
          </div>
          <section className="border-t pt-6">
            <h3 className={h}>Amount</h3>
            <Facts className="grid-cols-2 @md:grid-cols-3" rows={[
              [g.noun === "credit" ? "Credit" : "Refund", c.amount === undefined ? "None" : <span className="text-xl font-medium tabular-nums">{money(c.amount)}</span>],
              ["Order total", c.order.total === undefined ? undefined : <span className="text-xl font-medium tabular-nums">{money(c.order.total)}</span>],
              ["Order", c.order.number], ["Goes to", c.amount === undefined ? "None" : c.to], ["Paid with", c.order.payment],
            ]} />
          </section>
        </>
      ) : (
        <section>
          <h3 className="mb-2 text-sm font-medium">{plural(g.cases.length, "customer")}, {money(total(g.cases))}</h3>
          <ul>
            {g.cases.map((x) => (
              <li key={x.id} className="grid min-h-11 grid-cols-[5.5rem_4rem_minmax(0,1fr)_auto] items-center gap-4 border-t py-2 text-sm">
                <span>{x.customer}</span>
                <span className="text-right tabular-nums">{x.amount !== undefined && money(x.amount)}</span>
                <span className={cn("min-w-0", x.flag ? "font-medium text-yellow-700 dark:text-yellow-400" : "text-muted-foreground")}>{x.retry === "waiting" ? "Waiting" : x.retry ? "Sending" : status(x) ?? x.context}</span>
                <Button variant="ghost" size="sm" className="-mr-2.5" aria-label={`Open ${x.customer}`} onClick={() => onOpen(x.id)}>Open</Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {u && (
        <section className="border-t pt-6">
          <h3 className="mb-2 text-sm font-medium">Urgency</h3>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="flex items-center gap-2 font-medium"><UrgencyBar g={g} now={now} />{LEVEL[u.level]}{g.safety ? ", safety case" : `, ${u.score} of 9`}</span>
            <span className="text-muted-foreground">{g.safety && `Always first. Score ${u.score} of 9: `}Time {u.time} + Amount {u.amount} + Similar cases {u.cases}</span>
          </p>
        </section>
      )}
    </div>
  )
}

function Photo({ drink }: { drink: boolean }) {
  return (
    <div className="mt-2 flex items-start gap-2">
      <Image className="mt-0.5 size-4 text-muted-foreground" aria-hidden />
      <span><span className="block font-medium">Driver photo</span><span className="block text-muted-foreground">{drink ? "Bag and drink at the door" : "Bag at the door"}</span></span>
    </div>
  )
}

function Node({ icon, last, children }: { icon: "done" | "alert" | "now"; last?: boolean; children: React.ReactNode }) {
  const Icon = icon === "done" ? Check : icon === "alert" ? CircleAlert : Clock
  return (
    <li className="relative grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 pb-6 last:pb-0">
      {!last && <span aria-hidden className="absolute top-7 bottom-1 left-3 w-px -translate-x-1/2 bg-border" />}
      <Icon className={cn("mx-auto mt-0.5 size-4", icon === "done" ? "text-green-600 dark:text-green-400" : icon === "alert" ? "text-yellow-700 dark:text-yellow-400" : "text-blue-600 dark:text-blue-400")} aria-hidden />
      <div className="min-w-0 text-sm">{children}</div>
    </li>
  )
}

/** The run log: every action taken, in order, ending with what it waits for now. */
function Steps({ g, c, past }: { g: Group; c: Case; past: Past[] }) {
  const waiting = isOpen(c)
  return (
    <div className="grid gap-6">
      {!!past.length && (
        <section>
          <h3 className="mb-2 text-sm font-medium">Earlier cases</h3>
          <ul className="grid gap-2 text-sm">
            {past.map((p, i) => (
              <li key={i} className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] gap-4">
                <span className="text-muted-foreground tabular-nums">{day(p.at)}</span>
                <span>{p.outcome} by {p.by}. <span className="text-muted-foreground">{p.what}{p.reason && p.reason !== "Inside policy" && `. ${p.reason}`}</span></span>
                <span className="tabular-nums">{p.amount !== undefined && money(p.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3 className="mb-4 text-sm font-medium">This case</h3>
        <ol>
          {c.steps.map((s, i) => (
            <Node key={i} icon={s.key && s.who !== ME ? "alert" : "done"} last={!waiting && i === c.steps.length - 1}>
              <div className="flex items-baseline justify-between gap-4"><p className="font-medium">{s.title}</p><time className="shrink-0 text-xs text-muted-foreground tabular-nums">{clock(s.at)}</time></div>
              <p className="mt-1 text-muted-foreground">{s.who === ME ? "You" : s.who}{s.detail && `: ${s.detail}`}</p>
              {s.photo && <Photo drink={s.photo === "bag-with-drink"} />}
            </Node>
          ))}
          {waiting && <Node icon="now" last><p className="font-medium">{c.retry ? "Retrying the refund" : g.kind === "approval" ? "Waiting for your approval" : g.kind === "input" ? "Waiting for your answer" : "Waiting for a retry"}</p></Node>}
        </ol>
      </section>
    </div>
  )
}

/** The customer's conversation, in its own box. */
function CustomerChat({ c }: { c: Case }) {
  const lines = c.chat.map((m: Message): Line => {
    const name = m.from === "customer" ? c.customer : m.by ?? ME
    return m.from === "agent" ? { name: "AI agent", label: "AI agent", kind: "agent", mine: true, at: m.at, body: m.text }
      : { name, c: m.from === "customer" ? c : undefined, label: name === ME ? `${ME} (you)` : m.from === "customer" ? name : `${name}, ${PEOPLE.find((p) => p.name === name)?.role.toLowerCase() ?? "team"}`, kind: m.from === "customer" ? "customer" : "staff", mine: m.from !== "customer", at: m.at, body: m.text }
  })
  return (
    <>
      <div className="flex shrink-0 items-center gap-3 border-b px-4 py-3 text-sm sm:px-6">
        <Face c={c} />
        <div className="min-w-0"><h2 className="font-medium">{c.customer}</h2><p className="truncate text-muted-foreground">Customer, order {c.order.number}</p></div>
      </div>
      <Thread lines={lines} label={`Chat with ${c.customer}`} />
    </>
  )
}

/** The box to answer in. Some time after an answer, the agent uses its top edge to ask whether the case is solved. */
function AnswerBox({ cs, desk, children }: { cs: Case[]; desk: Desk; children: React.ReactNode }) {
  const at = askAt(cs)
  const [, tick] = useState(0)
  useEffect(() => {
    if (at === null || at <= Date.now()) return
    const t = setTimeout(() => tick((n) => n + 1), at - Date.now() + 20)
    return () => clearTimeout(t)
  }, [at])
  const asking = at !== null && at <= Date.now()
  const ids = cs.map((c) => c.id)
  const wroteBack = cs.length === 1 && cs[0].chat.at(-1)?.from === "customer"
  return (
    <div className={cn("mt-4 shrink-0 overflow-hidden rounded-2xl border", asking && "border-yellow-400 dark:border-yellow-400/60")}>
      <div role="status">
        {asking && (
          <div className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b px-4 py-3 text-sm motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-300 sm:px-6", TONE.input)}>
            <div className="flex items-center gap-3">
              <AgentFace mood="waiting" className="border-current/30" />
              <p><span className="block font-medium">{wroteBack ? `${cs[0].customer} wrote back. ` : ""}{cs.length === 1 ? "Is this case solved?" : `Are these ${cs.length} cases solved?`}</span><span className="block opacity-85">Solved cases move to History.</span></p>
            </div>
            <div className="flex gap-2 text-foreground">
              <Button variant="outline" onClick={() => desk.notYet(ids)}>Not yet</Button>
              <Button onClick={() => desk.solve(ids)}><Check />{cs.length === 1 ? "Case solved" : "Cases solved"}</Button>
            </div>
          </div>
        )}
      </div>
      <div className="p-4 sm:px-6">{children}</div>
    </div>
  )
}

/** Keeps an answered conversation going once the customer writes back. */
function Reply({ c, desk }: { c: Case; desk: Desk }) {
  const [text, setText] = useState("")
  const send = () => { if (text.trim()) { desk.reply(c.id, text.trim()); setText("") } }
  return (
    <form className="mt-4 grid gap-4 border-t pt-4" onSubmit={(e) => { e.preventDefault(); send() }}>
      <div className="grid gap-2">
        <Label htmlFor="reply">Your message to {c.customer}</Label>
        <Textarea id="reply" className="resize-none border-foreground/30" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }} />
      </div>
      <Button type="submit" className="h-10 w-full" disabled={!text.trim()}>Send message</Button>
    </form>
  )
}

/** Detail and Chatbox for one case (c) or a whole group (no c). */
export function CasePanel({ g, c, now, desk, draft: saved, setDraft, onOpen, history }: {
  g: Group; c?: Case; now: number; desk: Desk; draft?: Draft; setDraft: (d: Draft | null) => void; onOpen: (id: string) => void; history: Past[]
}) {
  const [tab, setTab] = useState(c?.unread ? "chat" : "detail") // a case with a new message opens on that message
  const [info, setInfo] = useState("decide")
  const past = c ? pastFor(history, c) : []
  const fresh = c?.unread ? c.id : undefined
  const { read } = desk
  useEffect(() => { if (tab === "chat" && fresh) read(fresh) }, [tab, fresh, read])
  const kind = KIND[g.kind]
  const cs = c ? [c] : g.cases
  const settled = !cs.some(isOpen)
  const outcomes = [...new Set(cs.map(status))]
  const state = !settled ? g.kind : outcomes.length === 1 ? outcomes[0]! : "Done"
  const owner = <Owner g={g} c={c} desk={desk} />
  const answer = <Answer g={g} c={c} desk={desk} draft={saved ?? suggested(g, c)} setDraft={setDraft} />
  return (
    <Tabs value={tab} onValueChange={setTab} className="h-full min-h-0 gap-0">
      <TabsList className="h-auto! w-full shrink-0 gap-3 bg-transparent p-0"><TabsTrigger className={big} value="detail">Detail</TabsTrigger><TabsTrigger className={big} value="chat">Chatbox<Unread n={unread(cs)} /></TabsTrigger></TabsList>
      <TabsContent value="detail" className="flex min-h-0 flex-col">
        <div className="@container min-h-0 flex-1 overflow-y-auto">
          <div className="grid gap-4 pt-4">
            {/* The first box: what state the case is in, in that state's colour, then who it is about. */}
            <div className="overflow-hidden rounded-2xl border">
              <div className={cn("flex items-start gap-2 border-b px-4 py-3 text-sm sm:px-6", TONE[state])}>
                <StateIcon state={state} className="mt-0.5" />
                <p><span className="font-medium">{settled ? outcomes.join(", ") : kind.title}</span><span className="opacity-85">. {!settled ? kind.about : `${c ? "This case" : "These cases"} ${{ approval: "needed approval", input: "needed input", failed: "failed earlier" }[g.kind]}.`}</span></p>
              </div>
              <div className="p-4 sm:p-6">
                {g.kind === "failed" ? <Failure g={g} c={c} owner={owner} /> : c ? <Profile c={c} past={past} owner={owner} /> : <GroupCard g={g} owner={owner} />}
              </div>
            </div>
            <Tabs value={info} onValueChange={setInfo} className={cn(box, "gap-6 sm:px-6 sm:pt-3 sm:pb-6")}>
              <TabsList variant="line" className={bar}>
                <TabsTrigger className={tab_} value="decide">{g.kind === "failed" ? "Failure detail" : "Case information"}</TabsTrigger>
                <TabsTrigger className={tab_} value="history">History</TabsTrigger>
              </TabsList>
              <TabsContent value="decide"><Decide g={g} c={c} now={now} onOpen={onOpen} /></TabsContent>
              <TabsContent value="history">
                {c ? <Steps g={g} c={c} past={past} /> : (
                  <ul>{g.cases.map((x) => (
                    <li key={x.id} className="flex items-center justify-between gap-4 border-b py-3 text-sm first:pt-0 last:border-0">
                      <span><span className="font-medium">{x.customer}</span><span className="block text-muted-foreground">{x.steps.at(-1)!.title}, {age(x.steps.at(-1)!.at, now)} ago</span></span>
                      <Button variant="ghost" size="sm" className="-mr-2.5" aria-label={`Open ${x.customer}`} onClick={() => onOpen(x.id)}>Open</Button>
                    </li>
                  ))}</ul>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </div>
        {info === "decide" && <AnswerBox cs={cs} desk={desk}>{answer}</AnswerBox>}
      </TabsContent>
      <TabsContent value="chat" className="flex min-h-0 flex-col">
        <section className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border">
        {c ? <CustomerChat c={c} /> : (
          <ul className="min-h-0 flex-1 overflow-y-auto p-2 sm:px-4">
            {g.cases.map((x) => (
              <li key={x.id}>
                <button type="button" className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50" onClick={() => onOpen(x.id)}>
                  <Face c={x} /><span className="min-w-0"><span className="block font-medium">{x.customer}</span><span className="block truncate text-muted-foreground">{x.chat.at(-1)?.text}</span></span><Unread n={unread([x])} className="ml-auto" />
                </button>
              </li>
            ))}
          </ul>
        )}
        </section>
        <AnswerBox cs={cs} desk={desk}>{answer}{c && replied(c) && <Reply c={c} desk={desk} />}</AnswerBox>
      </TabsContent>
    </Tabs>
  )
}
