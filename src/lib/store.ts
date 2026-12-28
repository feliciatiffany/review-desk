import { useCallback, useEffect, useRef, useState } from "react"
import { DECLINED_REPLY, ME, REPLIES, REPLY_AFTER, seed } from "./data"
import { ASK_AGAIN, isOpen, money } from "./logic"
import type { Case, Group, Message, Outcome, State, Step, TeamMessage } from "./types"

/** Bump when the shape of State changes, so an older snapshot is never loaded. */
const VERSION = 9
interface Snapshot { version: number; state: State }
interface Hot { snapshot?: (fn: () => unknown) => void; ready?: (fn: (data: Partial<Snapshot>) => void) => void }
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot

const patch = (s: State, ids: string[], fn: (c: Case) => Case): State =>
  ({ ...s, groups: s.groups.map((g) => ({ ...g, cases: g.cases.map((c) => (ids.includes(c.id) ? fn(c) : c)) })) })

/** What just left Home, so it can be brought back. */
export interface Moved { ids: string[]; how: "approved" | "retried" | "solved"; at: number }

export function useDesk() {
  const [moved, setMoved] = useState<Moved | null>(null)
  useEffect(() => { if (!moved) return; const t = setTimeout(() => setMoved(null), 8_000); return () => clearTimeout(t) }, [moved])
  const [state, setState] = useState<State>(() => seed())
  const latest = useRef(state)
  useEffect(() => { latest.current = state }, [state])
  useEffect(() => {
    hot?.ready?.((d) => { if (d?.version === VERSION && d.state) setState(patch(d.state, d.state.groups.flatMap((g) => g.cases.map((c) => c.id)), (c) => ({ ...c, retry: undefined }))) })
    hot?.snapshot?.(() => ({ version: VERSION, state: latest.current }))
  }, [])

  const decide = useCallback((ids: string[], outcome: Outcome, edit: { message?: string; amount?: number; reason?: string } = {}) => {
    const at = Date.now()
    setState((s) => patch(s, ids, (c) => {
      const amount = outcome === "Declined" ? undefined : edit.amount ?? c.amount
      const step: Step = { at, who: ME, title: `${outcome}${amount ? ` ${money(amount)}` : ""}`, detail: edit.reason, key: true }
      const said: Message[] = edit.message ? [{ from: "you", at, text: edit.message }] : []
      // An approval is final, so it solves the case. An answer or a decline waits for the reviewer to say so.
      const auto = outcome === "Approved"
      const closing: Step[] = auto ? [{ at, who: "Review desk", title: "Solved automatically" }] : []
      return { ...c, retry: undefined, decision: { outcome, at, amount, ...edit }, solved: auto ? { at, auto } : c.solved, steps: [...c.steps, step, ...closing], chat: [...c.chat, ...said] }
    }))
    if (outcome === "Approved") setMoved({ ids, how: "approved", at })
    // In the sample, some customers write back. The case keeps its status and place; only its unread count changes.
    if (!edit.message) return
    ids.filter((id) => REPLIES[id]).forEach((id, i) => setTimeout(() => setState((s) => patch(s, [id], (c) =>
      c.decision?.at !== at ? c : { ...c, unread: (c.unread ?? 0) + 1, chat: [...c.chat, { from: "customer", at: Date.now(), text: outcome === "Declined" ? DECLINED_REPLY : REPLIES[id] }] })), REPLY_AFTER + i * 1500))
  }, [])

  const read = useCallback((id: string) => setState((s) => patch(s, [id], (c) => (c.unread ? { ...c, unread: undefined } : c))), [])
  /** Another message in a conversation that is already answered. */
  const reply = useCallback((id: string, text: string) => {
    const at = Date.now()
    setState((s) => patch(s, [id], (c) => ({ ...c, chat: [...c.chat, { from: "you", at, text }], steps: [...c.steps, { at, who: ME, title: "Replied in chat" }] })))
  }, [])

  const undo = useCallback((ids: string[]) => { setMoved(null); setState((s) => patch(s, ids, (c) => {
    const at = c.decision?.at
    return at ? { ...c, decision: undefined, solved: undefined, steps: c.steps.filter((x) => x.at !== at), chat: c.chat.filter((m) => m.at !== at) } : c
  })) }, [])

  const solve = useCallback((ids: string[]) => {
    const at = Date.now()
    setState((s) => patch(s, ids, (c) => ({ ...c, solved: { at }, steps: [...c.steps, { at, who: ME, title: "Marked as solved" }] })))
    setMoved({ ids, how: "solved", at })
  }, [])
  const reopen = useCallback((ids: string[]) => {
    setMoved(null)
    const at = Date.now()
    setState((s) => patch(s, ids, (c) => ({ ...c, solved: undefined, askAfter: at + ASK_AGAIN, steps: [...c.steps, { at, who: ME, title: "Reopened the case" }] })))
  }, [])
  const notYet = useCallback((ids: string[]) => setState((s) => patch(s, ids, (c) => ({ ...c, askAfter: Date.now() + ASK_AGAIN }))), [])

  const post = useCallback((to: string, m: Pick<TeamMessage, "text" | "group" | "case">) =>
    setState((s) => ({ ...s, team: { ...s.team, [to]: [...(s.team[to] ?? []), { ...m, from: "me", at: Date.now() }] } })), [])

  /** Passing also starts the conversation, so the note is never lost. */
  const pass = useCallback((ids: string[], to: string, note: string, about: { group: string; case?: string }) => {
    const at = Date.now()
    setState((s) => patch(s, ids, (c) => ({ ...c, passed: { to, note, at }, steps: [...c.steps, { at, who: ME, title: `Passed to ${to}`, detail: note, key: true }] })))
    post(to, { ...about, text: note })
  }, [post])

  const takeBack = useCallback((ids: string[]) => {
    const at = Date.now()
    setState((s) => patch(s, ids, (c) => ({ ...c, passed: undefined, steps: [...c.steps, { at, who: ME, title: "Took the case back" }] })))
  }, [])

  const retry = useCallback((group: Group, ids: string[]) => {
    setState((s) => patch(s, ids, (c) => ({ ...c, retry: "waiting" })))
    ids.forEach((id, i) => {
      setTimeout(() => setState((s) => patch(s, [id], (c) => ({ ...c, retry: "sending" }))), i * 420)
      setTimeout(() => {
        // In the sample, Omar's refund reaches the bank and fails for a new reason.
        if (id !== "4460") return decide([id], "Retried", { reason: "The earlier approval still applied." })
        const at = Date.now()
        setState((s) => {
          const omar = s.groups.flatMap((g) => g.cases).find((c) => c.id === id)
          if (!omar || !isOpen(omar)) return s
          const next: Group = {
            id: "g-card", kind: "input", name: "Card expired", context: "Refund has nowhere to go", noun: "refund", problem: "",
            question: "How should Omar get the $12.40?",
            cases: [{
              ...omar, retry: undefined, failure: undefined, context: "Card expired",
              problem: "The retry reached the bank. Omar’s card has expired, so the $12.40 refund was refused.",
              message: "Hi Omar, your card has expired, so your $12.40 refund didn’t go through. [How Omar will get the refund]",
              steps: [...omar.steps, { at, who: "Bank", title: "Refused: card expired", detail: "Money sent: $0.00.", key: true }],
            }],
          }
          return { ...s, groups: [...s.groups.map((g) => (g.id === group.id ? { ...g, cases: g.cases.filter((c) => c.id !== id) } : g)), next] }
        })
      }, i * 420 + 400)
    })
    // The whole batch leaves Home together, once the last refund is through.
    setTimeout(() => {
      const at = Date.now()
      const through = latest.current.groups.flatMap((g) => g.cases).filter((c) => ids.includes(c.id) && c.decision?.outcome === "Retried" && !c.solved).map((c) => c.id)
      if (!through.length) return
      setState((s) => patch(s, through, (c) => ({ ...c, solved: { at, auto: true }, steps: [...c.steps, { at, who: "Review desk", title: "Solved automatically" }] })))
      setMoved({ ids: through, how: "retried", at })
    }, (ids.length - 1) * 420 + 1400)
  }, [decide])

  return { state, moved, decide, read, reply, solve, reopen, notYet, undo, post, pass, takeBack, retry }
}
export type Desk = ReturnType<typeof useDesk>
