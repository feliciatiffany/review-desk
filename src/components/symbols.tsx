import { ArrowRight, CircleAlert, CircleCheck, CircleX, Clock, Loader2, MessageCircleQuestionMark, RotateCw, Send, type LucideIcon } from "lucide-react"
import type { Kind } from "@/lib/types"
import { Bowl } from "./food"
import { cn } from "@/lib/utils"

/** The one box style: a thin rounded line, no fill, no shadow. */
export const box = "rounded-2xl border p-4 sm:px-6"
/** The same box, filling its side of the page */
export const sheet = "h-full overflow-hidden rounded-2xl border"

const BLUE = "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300"
const YELLOW = "border-yellow-300 bg-yellow-50 text-yellow-800 dark:border-yellow-400/40 dark:bg-yellow-400/15 dark:text-yellow-300"
const RED = "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
const GREEN = "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300"
const GRAY = "border-border bg-muted text-muted-foreground"
/** The four tones, shared by the statuses and the food. */
export const HUE = { blue: BLUE, yellow: YELLOW, red: RED, green: GREEN }
/** One colour per state: blue to approve, yellow to answer, red failed, green done, grey closed another way. */
export const TONE: Record<string, string> = {
  approval: BLUE, input: YELLOW, failed: RED, Retrying: BLUE,
  Approved: GREEN, Sent: GREEN, Retried: GREEN, Done: GREEN, Declined: GRAY, Passed: GRAY,
}

export function StatePill({ state, label }: { state: Kind | string; label: string }) {
  return <span className={cn("flex h-7 items-center justify-center rounded-full border font-medium", TONE[state] ?? GRAY)}>{label}</span>
}

/** One icon per state, used everywhere that state is shown. */
const ICONS: Record<string, LucideIcon> = {
  approval: Clock, input: MessageCircleQuestionMark, failed: CircleX,
  Approved: CircleCheck, Declined: CircleX, Sent: Send, Retried: RotateCw, Passed: ArrowRight, Done: CircleCheck, Retrying: Loader2,
}

export function StateIcon({ state, className }: { state: Kind | string; className?: string }) {
  const Icon = ICONS[state] ?? CircleCheck
  return <Icon aria-hidden className={cn("size-4 shrink-0", state === "Retrying" && "animate-spin", className)} />
}

/** Unread messages from customers, like the count beside a chat in Slack. */
export function Unread({ n, className }: { n: number; className?: string }) {
  if (!n) return null
  return <span className={cn("inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-medium text-white tabular-nums", className)}>{n}<span className="sr-only"> new {n === 1 ? "message" : "messages"}</span></span>
}

/** The agent is waiting to hear whether this answered case is solved. */
export function AsksSolved() {
  return <span title="Is this case solved?" className={cn("flex size-5 shrink-0 items-center justify-center rounded-md border", YELLOW)}><Bowl className="size-3.5" /><span className="sr-only">Is this case solved?</span></span>
}

/** The only "look closer" mark. */
export function Attention({ label, className }: { label?: string; className?: string }) {
  return <CircleAlert className={cn("size-4 shrink-0 text-yellow-700 dark:text-yellow-400", className)} aria-label={label} aria-hidden={label ? undefined : true} />
}
