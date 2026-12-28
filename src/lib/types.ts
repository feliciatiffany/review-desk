export type Kind = "approval" | "input" | "failed"
export type Outcome = "Approved" | "Declined" | "Sent" | "Retried"

export interface Step { at: number; who: string; title: string; detail?: string; photo?: "bag" | "bag-with-drink"; key?: boolean }
/** "you" is a person on the team: the reviewer, or the coworker named in `by` */
export interface Message { from: "customer" | "agent" | "you"; by?: string; text: string; at: number }

/** Every optional field reads "Not provided" on screen when it is missing. */
export interface Case {
  id: string
  customer: string
  /** One line that tells this case apart */
  context: string
  /** What the agent wants to give the customer */
  amount?: number
  to?: string
  openedAt: number
  problem: string
  /** Why this case can't be decided with its group */
  flag?: string
  /** Suggested text for the customer */
  message?: string
  profile: { phone?: string; email?: string; address?: string; since?: string; orders?: number; note?: string }
  order: { number: string; items?: string; total?: number; payment?: string; note?: string }
  report: { said?: string; photo?: string }
  restaurant: { name: string; ready?: string; response?: string; similar?: string }
  driver: { name?: string; pickedUp?: string; delivered?: string; trip?: string; proof?: string }
  failure?: { what: string; error: string; sent: string; approvedBy: string; told: string }
  chat: Message[]
  steps: Step[]
  retry?: "waiting" | "sending"
  /** Customer messages nobody on the team has opened yet */
  unread?: number
  /** Closed: it leaves Home and is kept in History. `auto` when an approval or a retry closed it. */
  solved?: { at: number; auto?: boolean }
  /** Don't ask whether the case is solved before this time. */
  askAfter?: number
  passed?: { to: string; at: number; note: string }
  decision?: { outcome: Outcome; at: number; amount?: number; message?: string; reason?: string }
}

export interface Group {
  id: string
  kind: Kind
  name: string
  context: string
  problem: string
  noun: "refund" | "credit"
  /** Someone could be hurt. Always red and always first, whatever the score. */
  safety?: boolean
  /** Approvals sent together use one message */
  message?: string
  /** What the agent is stuck on */
  question?: string
  broke?: string
  cases: Case[]
}

export interface Past { at: number; customer: string; address?: string; what: string; amount?: number; outcome: string; by: string; reason: string }
/** A message between coworkers, about one case or one group of cases */
export interface TeamMessage { from: "me" | "them"; text: string; at: number; group?: string; case?: string }
export interface State { groups: Group[]; history: Past[]; team: Record<string, TeamMessage[]> }

export interface Draft { mode: "suggested" | "change" | "decline"; text: string; amount: string; reason: string }
