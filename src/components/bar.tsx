import { ArrowDown, ArrowUp, ArrowUpDown, ListFilter, Search } from "lucide-react"
import { Select as SelectPrimitive } from "radix-ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { FILTERS, passes, type Filter, type Sort } from "@/lib/logic"
import type { Group } from "@/lib/types"
import { cn } from "@/lib/utils"

/** The columns of the case list, shared by its header and its rows. */
export const COLS = "grid gap-x-2 pr-3 @lg:grid-cols-[minmax(0,1fr)_6rem_4.75rem_5.5rem]"

export interface Look { query: string; filter: Filter; sort: Sort }

const pill = "w-full justify-between gap-1 px-2.5"

/** Search and column controls. They sit right above the columns they change. */
export function ListHeader({ groups, look, setLook }: { groups: Group[]; look: Look; setLook: (l: Look) => void }) {
  const cases = groups.flatMap((g) => g.cases.map((c) => ({ g, c })))
  const { sort, filter } = look
  const by = (key: "amount" | "time", label: string, first: string, second: string) => {
    const on = sort?.by === key ? sort.dir : null
    const Icon = on === "down" ? ArrowDown : on === "up" ? ArrowUp : ArrowUpDown
    const now = on === "down" ? `, ${first}` : on === "up" ? `, ${second}` : ""
    return (
      <Button variant="outline" className={cn(pill, on && "bg-muted")} aria-label={`Sort by ${label.toLowerCase()}${now}`} title={`Sort by ${label.toLowerCase()}${now}`}
        onClick={() => setLook({ ...look, sort: !on ? { by: key, dir: "down" } : on === "down" ? { by: key, dir: "up" } : null })}>
        {label}<Icon className="size-3.5! text-muted-foreground" />
      </Button>
    )
  }
  return (
    <div role="search" className={cn(COLS, "grid-cols-3 gap-y-2 border-r border-transparent pb-4 @max-lg:pr-0")}>
      <div className="relative min-w-0 @max-lg:col-span-3">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" aria-label="Search cases" placeholder="Search" className="rounded-full pl-9" value={look.query} onChange={(e) => setLook({ ...look, query: e.target.value })} />
      </div>
      {by("amount", "Amount", "highest first", "lowest first")}
      {by("time", "Time", "longest wait first", "shortest wait first")}
      <Select value={filter} onValueChange={(v) => setLook({ ...look, filter: v as Filter })}>
        <SelectPrimitive.Trigger asChild>
          <Button variant="outline" className={cn(pill, filter !== "all" && "bg-muted")} aria-label={`Filter by status, ${FILTERS[filter]}`} title={`Filter by status, ${FILTERS[filter]}`}>Status<ListFilter className="size-3.5! text-muted-foreground" /></Button>
        </SelectPrimitive.Trigger>
        <SelectContent position="popper" align="end">
          {(Object.keys(FILTERS) as Filter[]).map((f) => (
            <SelectItem key={f} value={f}>{FILTERS[f]} <span className="text-muted-foreground tabular-nums">{cases.filter(({ g, c }) => passes(g, c, f)).length}</span></SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
