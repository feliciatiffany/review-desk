import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { blank, clock, isOpen, money, plural, replied, status, total } from "@/lib/logic"
import type { Desk } from "@/lib/store"
import type { Case, Draft, Group } from "@/lib/types"
import { cn } from "@/lib/utils"
import { AgentFace } from "./food"
import { StateIcon } from "./symbols"

const tall = "h-10 flex-1"
/* Darker than a box outline, so it is clear where to type. */
const field = "border-foreground/30"

export const suggested = (g: Group, c?: Case): Draft => {
  const cs = c ? [c] : g.cases.filter((x) => isOpen(x) && !x.flag)
  return { mode: "suggested", text: (c ? c.message : g.message) ?? "", amount: total(cs).toFixed(2), reason: "" }
}
const declineText = (g: Group, c?: Case) => `${c ? `Hi ${c.customer.split(" ")[0]}, we` : "We"} looked into this and can’t give you a ${g.noun} this time.`

/** The same answer, with the same buttons, in Detail and in Chatbox. */
export function Answer({ g, c, desk, draft, setDraft }: { g: Group; c?: Case; desk: Desk; draft: Draft; setDraft: (d: Draft | null) => void }) {
  const cs = c ? [c] : g.cases
  const live = cs.filter(isOpen)
  // A flagged case is never decided with its group.
  const fit = c ? live : live.filter((x) => !x.flag || g.kind === "failed")
  const ids = fit.map((x) => x.id)
  const things = fit.length === 1 ? g.noun : plural(fit.length, g.noun)

  if (!fit.length) {
    const left = live.length
    // Only the latest answer, so undoing a group never reopens a case decided on its own.
    const latest = Math.max(...cs.map((x) => x.decision?.at ?? 0))
    const ended = cs.filter((x) => x.decision && (x.decision.at === latest || g.kind === "failed"))
    const last = ended.at(-1)?.decision
    const same = new Set(ended.map(status)).size === 1
    const sum = ended.reduce((n, x) => n + (x.decision?.amount ?? 0), 0)
    const canUndo = ended.length > 0 && last?.outcome !== "Retried" && !cs.some((x) => x.solved && !x.solved.auto) && !ended.some(replied) // once a customer has replied, the answer has been read
    return (
      <div className="flex items-center justify-between gap-4" role="status">
        {cs.every((x) => x.solved) && <AgentFace mood="solved" />}
        <div className="min-w-0 flex-1 text-sm">
          {last ? (
            <>
              <p className="flex items-center gap-2 font-medium"><StateIcon state={same ? last.outcome : "Done"} />{same ? last.outcome : "Done"}{c ? "" : ` ${plural(ended.length, "case")}`}{sum > 0 && `, ${money(sum)}`}</p>
              <p className="mt-1 text-muted-foreground">By you at {clock(last.at)}.{last.reason && ` ${last.reason}`}</p>
            </>
          ) : <p>{cs[0].passed && `${cs[0].passed.to} has ${c ? "this case" : "these cases"} now.`}</p>}
          {left > 0 && <p className="mt-1">{live.map((x) => x.customer).join(", ")} still {left === 1 ? "needs" : "need"} a decision.</p>}
        </div>
        {canUndo && <Button variant="outline" className="max-lg:h-11" onClick={() => { desk.undo(ended.map((x) => x.id)); setDraft(null) }}>Undo answer</Button>}
      </div>
    )
  }

  if (g.kind === "failed") {
    const busy = fit.some((x) => x.retry)
    return (
      <div className="grid gap-4">
        <div className="flex gap-3">
          <AgentFace mood={busy ? "waiting" : "failed"} />
          <div className="min-w-0">
            <h3 className="text-sm font-medium">Something broke</h3>
            <p className="mt-1 text-sm text-muted-foreground">{g.broke}</p>
          </div>
        </div>
        <div className="flex"><Button className={tall} disabled={busy} onClick={() => desk.retry(g, ids)}>{busy && <Loader2 className="animate-spin" />}{busy ? "Retrying" : `Retry ${things}`}</Button></div>
      </div>
    )
  }

  if (g.kind === "approval" && draft.mode === "suggested") {
    const sum = total(fit)
    const act = `${g.noun === "refund" ? "Refund" : "Credit"} ${money(sum)} to ${c ? `${c.customer}’s ${c.to}` : plural(fit.length, "customer")}`
    const out = live.length - fit.length
    return (
      <div className="grid gap-4">
        <div className="flex gap-3">
          <AgentFace mood="waiting" />
          <div className="min-w-0">
          <h3 className="text-xs text-muted-foreground">Agent is about to</h3>
          <p className="mt-1 text-sm font-medium">{act}</p>
          <p className="mt-1 text-sm text-muted-foreground">“{draft.text}”</p>
          {out > 0 && <p className="mt-1 text-sm">Decide separately: {live.filter((x) => x.flag).map((x) => x.customer).join(", ")}</p>}
          </div>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" className={tall} onClick={() => setDraft({ ...draft, mode: "change", amount: sum.toFixed(2) })}>Edit or decline</Button>
          <Button className={tall} onClick={() => desk.decide(ids, "Approved", { message: draft.text })}>Approve {things}</Button>
        </div>
      </div>
    )
  }

  // Writing step: used for every input, and for an approval that is edited or declined.
  const asks = g.kind === "input"
  const decline = draft.mode === "decline"
  const max = c?.order.total ?? c?.amount ?? 0
  const value = Number(draft.amount)
  const priced = !asks && !decline && !!c
  const gap = blank(draft.text)
  const missing = priced && !(value > 0 && value <= max) ? `Enter an amount up to ${money(max)}, the order total.`
    : !asks && !draft.reason.trim() ? "Add a reason to send this."
    : !draft.text.trim() ? "Write an answer to send this."
    : gap ? `Replace ${gap} to send this.` : ""
  const original = suggested(g, c)
  const setAmount = (next: string) => {
    const n = Number(next)
    setDraft({ ...draft, amount: next, text: n > 0 && n <= max ? draft.text.replace(/\$[\d,]+\.\d{2}/, () => money(n)) : draft.text })
  }
  /** Selects the [gap] when it is clicked or reached by keyboard, so typing replaces it. */
  const pick = (el: HTMLTextAreaElement, always = false) => {
    const from = gap ? el.value.indexOf(gap) : -1
    const at = el.selectionStart
    if (from >= 0 && (always || (at === el.selectionEnd && at >= from && at <= from + gap!.length))) el.setSelectionRange(from, from + gap!.length)
  }
  const send = () => {
    const message = draft.text.trim()
    if (asks) return desk.decide(ids, "Sent", { message })
    desk.decide(ids, decline ? "Declined" : "Approved", { message, reason: draft.reason.trim(), amount: priced ? value : undefined })
  }
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (!missing) send() }}>
      <div className="grid gap-4">
        {/* What the agent needs, to read. Everything with an outline below it is to type in. */}
        {asks && (
          <div className="flex gap-3 border-b pb-4">
            <AgentFace mood="stuck" />
            <div className="min-w-0">
              <h3 className="text-xs text-muted-foreground">Agent needs to know</h3>
              <p className="mt-1 text-sm font-medium">{g.question}</p>
            </div>
          </div>
        )}
        {!asks && (
          <div role="group" aria-label="Answer" className="flex gap-6 border-b">
            {(["change", "decline"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={draft.mode === m} className={cn("-mb-px h-9 border-b-2 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-lg:h-11", draft.mode === m ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
                onClick={() => draft.mode !== m && setDraft({ ...original, mode: m, reason: draft.reason, text: m === "decline" ? declineText(g, c) : original.text })}>
                {m === "change" ? "Edit" : "Decline"} {things}
              </button>
            ))}
          </div>
        )}
        {!asks && (
          <div className="flex gap-4">
            {priced && <div className="grid w-28 content-start gap-2"><Label htmlFor="amount">Amount</Label><Input id="amount" type="number" inputMode="decimal" step="0.01" min="0.01" max={max} className={cn(field, "max-lg:h-11")} value={draft.amount} onChange={(e) => setAmount(e.target.value)} /></div>}
            <div className="grid min-w-0 flex-1 content-start gap-2"><Label htmlFor="reason">Reason</Label><Input id="reason" className={cn(field, "max-lg:h-11")} value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} /></div>
          </div>
        )}
        <div className="grid gap-2">
          <Label htmlFor="answer">Your message to {c ? c.customer : plural(fit.length, "customer")}</Label>
          <Textarea id="answer" rows={3} className={cn(field, "resize-none")} aria-describedby={missing ? "answer-hint" : undefined} onFocus={(e) => pick(e.currentTarget, true)} onClick={(e) => pick(e.currentTarget)} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
          {missing && <p id="answer-hint" className="text-sm text-muted-foreground" role="status">{missing}</p>}
        </div>
      </div>
      <div className="flex gap-3">
        <Button type="button" variant="outline" className={tall} disabled={asks && draft.text === original.text} onClick={() => setDraft(null)}>Discard edits</Button>
        <Button type="submit" className={tall} disabled={!!missing}>Send answer</Button>
      </div>
    </form>
  )
}
