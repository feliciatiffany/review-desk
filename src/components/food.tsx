import { Coffee, CupSoda, Drumstick, GlassWater, Milk, Pizza, Sandwich, Utensils } from "lucide-react"
import type { ComponentType, ReactNode, SVGProps } from "react"
import type { Case } from "@/lib/types"
import { cn } from "@/lib/utils"

type Icon = ComponentType<SVGProps<SVGSVGElement>>

/** Same 24 grid, round ends and line weight as the lucide icons, so both sets read as one. */
const draw = (art: ReactNode): Icon => function Drawn(props) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>{art}</svg>
}

const WholePizza = draw(<><circle cx="12" cy="12" r="10" /><path d="M12 12h10M12 12l5 8.6" /><circle cx="8" cy="8" r="1.5" /><circle cx="14.5" cy="7" r="1.5" /><circle cx="8.5" cy="15" r="1.5" /></>)
const Calzone = draw(<><path d="M2 17a10 10 0 0 1 20 0 1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 17Z" /><path d="m8 11.5 1 3M12 10.5v3.5M16 11.5l-1 3" /></>)
const Dumpling = draw(<><path d="M2.5 16.5C2.5 11 7 7 12 7s9.5 4 9.5 9.5c0 1.5-1 2.5-2.5 2.5H5c-1.5 0-2.5-1-2.5-2.5Z" /><path d="M12 7c-1-1-1-2 0-3 1 1 1 2 0 3ZM8 12c.3-2 1.5-3.7 4-5 2.5 1.3 3.7 3 4 5M12 7v5" /></>)
const Taco = draw(<><path d="M2 18a10 10 0 0 1 20 0 1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z" /><path d="M4.5 11.3a2.3 2.3 0 0 1 2.3-3.6 2.8 2.8 0 0 1 5.2-1.5 2.8 2.8 0 0 1 5.2 1.5 2.3 2.3 0 0 1 2.3 3.6" /><path d="M8 15h.01M12 13h.01M16 15h.01" /></>)
const Burrito = draw(<><path d="M7 11V7a5 5 0 0 1 10 0v4" /><path d="m5.5 12.5 2.2-2 2.1 2 2.2-2 2.2 2 2.1-2 2.2 2L17 20.5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20.5Z" /><path d="M10.5 6h.01M13.5 7h.01" /></>)
const Avocado = draw(<><path d="M12 2c2.6 0 3.7 2.3 4.4 5 .6 2.3 2.6 4 2.6 7.5a7 7 0 0 1-14 0C5 11 7 9.3 7.6 7 8.3 4.3 9.4 2 12 2Z" /><circle cx="12" cy="14.5" r="2.75" /></>)
const Noodles = draw(<><path d="M3.5 11h17L18 21.5H6L3.5 11Z" /><path d="M6 11c0-4.5 5-4.5 5 0M8.5 7.6C9.5 5 13 6 13 11M14.5 11 18 2M17.5 11 21.5 3" /></>)
const Box = draw(<><path d="M3.5 11h17L18 21.5H6L3.5 11Z" /><path d="M5 11a3 3 0 0 1 3.5-4.3 4 4 0 0 1 7 0A3 3 0 0 1 19 11M10.5 8.5h.01M13.5 8h.01" /></>)
const Tray = draw(<><rect x="1.5" y="4" width="21" height="16" rx="3.5" /><path d="M13 4v16M13 12h9.5" /><path d="M4.7 14.5 7.25 9.5l2.55 5ZM16.5 8h.01M19 8h.01" /><path d="M15.8 16c.7-1 1.3-1 2 0s1.3 1 2 0" /></>)
const FamilySet = draw(<><path d="M2 18h20M4 18a8 8 0 0 1 16 0M12 10V7.5" /><path d="M10.5 6.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M8 15.5a4.5 4.5 0 0 1 2.5-2.5M5 21h14" /></>)

type Hue = "yellow" | "red" | "green"
/* The first match wins. A customer's picture is the main dish in their order.
   Colour goes with the kind of food: yellow for bread and dough, red for noodles, rice and dumplings, green for plates and sets. */
const DISHES: [RegExp, Icon, Hue][] = [
  [/burrito bowl/, Avocado, "green"], [/burrito/, Burrito, "yellow"], [/taco/, Taco, "yellow"],
  [/calzone/, Calzone, "yellow"], [/slice/, Pizza, "yellow"], [/pizza/, WholePizza, "yellow"],
  [/dumpling/, Dumpling, "red"], [/noodle|pho|ramen/, Noodles, "red"], [/fried rice/, Box, "red"],
  [/chicken/, Drumstick, "green"], [/sandwich/, Sandwich, "yellow"], [/tray/, Tray, "green"], [/family/, FamilySet, "green"],
]
export const dish = (c: Case): { Icon: Icon; hue: Hue } => {
  const [, Icon, hue] = DISHES.find(([re]) => re.test(c.order.items?.toLowerCase() ?? "")) ?? [null, Utensils, "green" as const]
  return { Icon, hue }
}

const Teapot = draw(<><path d="M7 9h10a7 7 0 0 1-2 11H9A7 7 0 0 1 7 9ZM9 9a3 3 0 0 1 6 0M12 6V4.5" /><path d="M6 15C4 14.5 4.5 11 2 10M18 11c4-1.5 5 4 .2 5" /></>)

/* The team drinks while it works, so a coworker is never mistaken for a customer. Drinks are blue. */
const DRINKS: Record<string, Icon> = { Neona: Coffee, Sam: CupSoda, John: GlassWater, Priya: Milk, Theo: Teapot }
export const drink = (name: string): Icon => DRINKS[name] ?? Coffee

/** How the agent is doing. Without a mood it is only a picture beside a message. */
export type Mood = "waiting" | "stuck" | "failed" | "solved"

const STEAM = ["M8.5 7c-1-1.2 1-2.3 0-3.5", "M12 6.5c-1-1.2 1-2.3 0-3.5", "M15.5 7c-1-1.2 1-2.3 0-3.5"]
const EYES = "M9 13.75v.5M15 13.75v.5"
const SMILE = "M10.7 16c.8.7 1.8.7 2.6 0"
const FACE: Record<Mood, string> = {
  waiting: EYES + SMILE,
  stuck: "M9 13.25v.5M15 13.25v.5M10.2 16.4c.6-.8 1.2-.8 1.8 0s1.2.8 1.8 0",
  failed: "m8.2 13 1.6 1.6M9.8 13l-1.6 1.6M14.2 13l1.6 1.6M15.8 13l-1.6 1.6M10.6 17.2c.8-.8 2-.8 2.8 0",
  solved: "M8 14.2c.4-.9 1.6-.9 2 0M14 14.2c.4-.9 1.6-.9 2 0M10 16c.9 1.3 3.1 1.3 4 0",
}

/** The AI agent is a bowl. Steaming: it waits for your yes. A question mark: it is stuck. Cold and upset: it failed. Chopsticks laid down: all done. */
export function Bowl({ mood, className }: { mood?: Mood; className?: string }) {
  return (
    <svg aria-hidden data-mood={mood} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={cn("overflow-visible", className)}>
      {mood === "waiting" && STEAM.map((d, i) => <path key={d} d={d} className="steam" style={{ animationDelay: `${i * 0.35}s` }} />)}
      {mood === "stuck" && <path d="M10.2 3.3a1.9 1.9 0 1 1 2.6 2c-.6.3-.8.6-.8 1.1M12 8.3v.01" className="steam" />}
      {mood === "solved" && <path d="M3 8 21 6.8M3 5.2 21 4.4" />}
      <path d="M2 10.5h20a10 9.5 0 0 1-6.5 9h-7a10 9.5 0 0 1-6.5-9Z" />
      {mood === "failed" && <path d="m12.2 10.5-.9 1.1 1.3.9" />}
      <path d={FACE[mood ?? "waiting"]} />
    </svg>
  )
}

/** The bowl in its square frame, the agent's picture everywhere. It is larger when its mood matters. */
export function AgentFace({ mood, className }: { mood?: Mood; className?: string }) {
  return <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-lg border", mood ? "size-11 rounded-xl" : "size-8", className)}><Bowl mood={mood} className={mood ? "size-8" : "size-6"} /></span>
}
