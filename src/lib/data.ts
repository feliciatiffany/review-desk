// Sample data. Times are relative to page load so waiting times always read correctly.
import { clock, money } from "./logic"
import type { Case, Message, Past, State, Step } from "./types"

export const ME = "Neona"
export const PEOPLE = [
  { name: "Sam", role: "Backend" },
  { name: "John", role: "Operations lead" },
  { name: "Priya", role: "Safety" },
  { name: "Theo", role: "Reviewer" },
]

/* Sample customers who write back a few seconds after an answer, by case number. Everyone else stays quiet. */
export const REPLIES: Record<string, string> = {
  4478: "I just saw this. I haven’t eaten any of it. What happens with my order now?",
  4469: "Sorry, I missed your calls! I’m on my way down.",
  4493: "OK, thank you for letting me know.",
  4490: "Thank you. When will the refund show on my card?",
  4491: "Thanks for the quick answer. Do I need to give the wrong bag back?",
  4472: "Thank you! When will I see it on my card?",
}
export const REPLY_AFTER = 6_000
export const DECLINED_REPLY = "I don’t agree with this. Can you look at it again?"

const MIN = 60_000
const DAY = 86_400_000
const first = (name: string) => name.split(" ")[0]

export function seed(now = Date.now()): State {
  const ago = (m: number) => now - m * MIN
  const at = (m: number) => clock(ago(m))
  const step = (m: number, who: string, title: string, detail?: string, more: Partial<Step> = {}): Step => ({ at: ago(m), who, title, detail, ...more })
  /* Who said what in a customer's chat. A person is the reviewer unless another name is given. */
  const cust = (m: number, text: string): Message => ({ from: "customer", at: ago(m), text })
  const bot = (m: number, text: string): Message => ({ from: "agent", at: ago(m), text })
  const human = (m: number, by: string, text: string): Message => ({ from: "you", by, at: ago(m), text })
  const DAYS = 1440
  const mail = (name: string) => `${first(name).toLowerCase()}@example.com`

  const cold = (o: { id: string; customer: string; amount: number; card: string; age: number; drive: number; miles: string; driver: string; item: string; phone: string; address: string; since: string; orders: number; left: string; reply: string }): Case => ({
    id: o.id, customer: o.customer, amount: o.amount, to: `card •••• ${o.card}`, openedAt: ago(o.age),
    context: `Delivered after ${o.drive} min`,
    problem: `${o.customer} says the food was cold. The drive took ${o.drive} min.`,
    message: `Sorry your order arrived cold, ${first(o.customer)}. We’re refunding ${money(o.amount)} to your card now.`,
    profile: { phone: o.phone, email: mail(o.customer), address: o.address, since: o.since, orders: o.orders },
    order: { number: `#${o.id}`, items: o.item, total: o.amount, payment: `Card •••• ${o.card}` },
    report: { said: "“It was cold when I opened it.”", photo: "Food photo attached" },
    restaurant: { name: "Nico’s Pizzeria", ready: at(o.age + o.drive + 8), similar: "4 cold-food reports tonight" },
    driver: { name: o.driver, pickedUp: at(o.age + o.drive + 6), delivered: at(o.age + 6), trip: `${o.drive} min, ${o.miles}`, proof: o.left },
    chat: [
            bot(o.age + o.drive + 34, `Thanks for your order, ${first(o.customer)}. Nico’s Pizzeria is making it now.`),
            bot(o.age + o.drive + 6, `${o.driver} has picked up your order.`),
            bot(o.age + 6, `Your order has arrived. ${o.left}.`),
            cust(o.age, "It was cold when I opened it. Photo attached."),
            bot(o.age, `I’m sorry, ${first(o.customer)}. Was all of it cold, or only part of it?`),
            cust(o.age - 1, o.reply),
            bot(o.age - 1, "Thank you. I’ve asked a person on our team to check this. You’ll hear from us soon."),
          ],
    steps: [
      step(o.age + o.drive + 34, o.customer, "Placed the order", o.item),
      step(o.age + o.drive + 6, o.driver, "Picked up"),
      step(o.age + 6, o.driver, `Delivered after ${o.drive} min`, o.left, { photo: "bag" }),
      step(o.age, o.customer, "Reported cold food", "Food photo attached."),
      step(o.age, "Agent", "Checked the delivery time and the report"),
      step(o.age - 1, "Agent", "Wrote a refund and asked for approval", "Cold-food report with a photo."),
    ],
  })

  const failed = (id: string, customer: string, amount: number, age: number, by: string, restaurant: string, item: string, reason: string): Case => ({
    id, customer, amount, to: "original card", openedAt: ago(age),
    context: `Approved by ${by}`,
    problem: `${customer}’s refund was approved but didn’t go through.`,
    profile: { email: mail(customer) },
    order: { number: `#${id}`, items: item, total: amount },
    report: { said: reason },
    restaurant: { name: restaurant },
    driver: {},
    failure: { what: `Refund to ${first(customer)}’s original card`, error: "504 gateway timeout", sent: "$0.00", approvedBy: by, told: "Refund is processing" },
    chat: [
            cust(age + 9, reason.replace(/[“”]/g, "")),
            bot(age + 9, `I’m sorry about that, ${first(customer)}. I’m checking your order from ${restaurant}.`),
            bot(age + 7, `I can offer a refund of ${money(amount)}. A person on our team needs to approve it first.`),
            cust(age + 6, "OK, thank you."),
            human(age + 3, by, `Hi ${first(customer)}, I’ve approved your refund of ${money(amount)}. Sorry for the trouble.`),
            bot(age + 1, `Your refund of ${money(amount)} is processing, ${first(customer)}.`),
            cust(age - 4, "I don’t see it on my card yet. Is it coming?"),
          ],
    steps: [
      step(age + 9, customer, "Reported a problem", reason),
      step(age + 3, by, `Approved ${money(amount)}`, "This approval still stands."),
      step(age + 1, "Agent", "Told the customer “processing”"),
      step(age, "Payment gateway", "Timed out after 30 seconds", "Money sent: $0.00.", { key: true }),
    ],
  })

  const cancelled = (o: { id: string; customer: string; amount: number; card: string; age: number; driver: string; item: string; address: string; orders: number }): Case => ({
    id: o.id, customer: o.customer, amount: o.amount, to: `card •••• ${o.card}`, openedAt: ago(o.age),
    context: "Cancelled at pickup",
    problem: `Lotus Garden cancelled ${o.customer}’s order after the driver had arrived. No food was delivered.`,
    message: `Sorry, ${first(o.customer)}. Lotus Garden had to cancel your order. We’re refunding ${money(o.amount)} to your card now.`,
    profile: { phone: `(415) 555-01${o.id.slice(-2)}`, email: mail(o.customer), address: o.address, orders: o.orders },
    order: { number: `#${o.id}`, items: o.item, total: o.amount, payment: `Card •••• ${o.card}` },
    report: { said: "Has not written yet" },
    restaurant: { name: "Lotus Garden", ready: "Never ready", similar: "3 cancelled orders tonight" },
    driver: { name: o.driver, pickedUp: "Not picked up", delivered: "Not delivered" },
    chat: [
            bot(o.age + 24, `Thanks for your order, ${first(o.customer)}. We’ve sent it to Lotus Garden.`),
            bot(o.age + 14, `${o.driver} is on the way to Lotus Garden to pick up your order.`),
            bot(o.age + 2, `${o.driver} is at the restaurant and waiting for your food.`),
          ],
    steps: [
      step(o.age + 24, o.customer, "Placed the order", o.item),
      step(o.age + 2, o.driver, "Arrived at Lotus Garden"),
      step(o.age, "Lotus Garden", "Cancelled the order", undefined, { key: true }),
      step(o.age, "Agent", "Wrote a refund and asked for approval", "Full refund for a cancelled order."),
    ],
  })

  const storm = (id: string, customer: string, age: number, mins: number, restaurant: string, item: string, total: number, driver: string): Case => ({
    id, customer, amount: 12, to: "account credit", openedAt: ago(age),
    context: `Arrived ${mins - 30} min late`,
    problem: `${customer}’s order took ${mins} min. The quote was 30 min. There was a storm warning in the area.`,
    message: `Sorry for the wait tonight, ${first(customer)}. We’ve added a $12.00 credit to your account.`,
    profile: { email: mail(customer) },
    order: { number: `#${id}`, items: item, total },
    report: { said: "“Where is my order?”" },
    restaurant: { name: restaurant },
    driver: { name: driver, delivered: at(age + 1), trip: `${mins} min from order to door` },
    chat: [
            bot(age + mins, `Thanks for your order, ${first(customer)}. It should arrive in about 30 min.`),
            cust(age + 12, "Where is my order?"),
            bot(age + 11, `The storm is slowing drivers down, ${first(customer)}. ${driver} is still on the way.`),
            cust(age + 9, "It’s been over 40 minutes. Can I get something back for this?"),
            bot(age + 8, "I understand. I’ll look at a credit once your order arrives."),
            bot(age + 1, "Your order has arrived. Thank you for waiting."),
          ],
    steps: [
      step(age + mins, customer, "Placed the order", "Quoted 30 min."),
      step(age + 12, customer, "Asked where the order was"),
      step(age + 1, driver, `Delivered after ${mins} min`, undefined, { photo: "bag" }),
      step(age, "Agent", "Wrote a credit and asked for approval", "The credit is above the agent’s $10 limit."),
    ],
  })

  const past = (days: number, customer: string, what: string, amount: number | undefined, by: string, outcome: string, reason: string, address?: string): Past =>
    ({ at: now - days * DAY, customer, what, amount, by, outcome, reason, address })
  const again = (days: number, amount: number, by: string) => past(days, "Marcus T.", "Cold food, Nico’s Pizzeria", amount, by, "Approved", "Inside policy")

  const marcus = cold({ id: "4471", customer: "Marcus T.", amount: 11.4, card: "4412", age: 18, drive: 14, miles: "0.3 mi", driver: "Luis", item: "1 margherita pizza", phone: "(415) 555-0142", address: "88 Clara St", since: "Mar 2025", orders: 31, left: "Handed over at the door", reply: "" })

  return {
    groups: [
      {
        id: "g-gateway", kind: "failed", name: "Failed refunds", context: "payments", noun: "refund",
        problem: "Four approved refunds failed for the same reason. The payment gateway stopped answering.",
        broke: "The payment gateway timed out, so no money was sent. The gateway is answering again.",
        cases: [
          failed("4452", "Ada R.", 18.5, 10, "Theo", "Taqueria Sol", "2 burrito bowls", "“One of my bowls never came.”"),
          failed("4456", "Hana S.", 31.2, 9, ME, "Lotus Garden", "3 noodle dishes", "“My order never arrived.”"),
          failed("4460", "Omar L.", 12.4, 8, "Theo", "Taqueria Sol", "4 tacos", "“Two tacos are missing.”"),
          failed("4462", "Ruth V.", 40.1, 8, ME, "Lotus Garden", "Family set", "“My order never arrived.”"),
        ],
      },
      {
        id: "g-cold", kind: "approval", name: "Cold food", context: "Nico’s Pizzeria", noun: "refund",
        problem: "Four customers say their food from Nico’s Pizzeria was cold. Three of the drives took over 40 min.",
        message: "Sorry your order arrived cold. We’re refunding your card now.",
        cases: [
          {
            ...marcus,
            context: "9th cold-food refund", flag: "9th cold-food refund at this restaurant, 0.3 miles away",
            problem: "Marcus T. says the food was cold. The drive took 14 min and no food photo was attached.",
            report: { said: "“Cold again.”", photo: "None attached" },
            chat: [
            cust(13 * DAYS + 4, "Pizza was cold."),
            bot(13 * DAYS + 3, "Sorry about that, Marcus. I’ve asked a person on our team to check this."),
            human(13 * DAYS, "Theo", "Hi Marcus, sorry about the cold pizza. I’ve refunded $8.70 to your card."),
            cust(6 * DAYS + 5, "Cold pizza again."),
            bot(6 * DAYS + 4, "I’m sorry, Marcus. I’ve asked a person on our team to check this."),
            human(6 * DAYS, "Theo", "Hi Marcus, I’ve refunded $10.80 to your card. Sorry about that."),
            cust(6 * DAYS - 1, "Thanks"),
            bot(66, "Thanks for your order, Marcus. Nico’s Pizzeria is making it now."),
            bot(24, "Your order has arrived. Handed over at the door."),
            cust(18, "Cold again."),
            bot(18, "I’m sorry, Marcus. Could you send a photo of the food?"),
            cust(17, "Already ate some. Just refund it like last time."),
            bot(17, "I’ve asked a person on our team to check this. You’ll hear from us soon."),
          ],
            steps: marcus.steps.map((s) => (s.title === "Reported cold food" ? { ...s, detail: "No food photo attached.", key: true } : s.title.endsWith("asked for approval") ? { ...s, detail: "Inside policy. The policy doesn’t look at earlier refunds." } : s)),
          },
          cold({ id: "4472", customer: "Elena P.", amount: 14.2, card: "0931", age: 16, drive: 47, miles: "4.1 mi", driver: "Mei", item: "1 calzone", phone: "(415) 555-0187", address: "501 Beale St, front desk", since: "Aug 2024", orders: 58, left: "Left at the front desk", reply: "All of it. The cheese had gone hard." }),
          cold({ id: "4474", customer: "Sam O.", amount: 9.6, card: "7720", age: 14, drive: 44, miles: "3.8 mi", driver: "Tom", item: "2 slices", phone: "(415) 555-0119", address: "27 Vara St", since: "Jan 2026", orders: 12, left: "Handed over at the door", reply: "All of it. I had to reheat both slices." }),
          cold({ id: "4476", customer: "Joy K.", amount: 12.8, card: "2208", age: 9, drive: 52, miles: "4.6 mi", driver: "Ana", item: "1 veggie pizza", phone: "(415) 555-0163", address: "340 Fremont St", since: "Oct 2025", orders: 19, left: "Handed over at the door", reply: "The whole pizza. It took almost an hour to get here." }),
        ],
      },
      {
        id: "g-allergen", kind: "input", safety: true, name: "Allergen in the order", context: "Peanuts, Saffron House", noun: "refund", problem: "",
        question: "Dana hasn’t replied. What should we tell Dana to do now?",
        cases: [{
          id: "4478", customer: "Dana W.", openedAt: ago(7), context: "Peanut allergy, sauce swapped",
          problem: "Dana ordered peanut-free. Saffron House swapped the sauce for one that contains peanuts, and the food has been delivered.",
          message: "Dana, please don’t eat your order from Saffron House. The sauce was swapped and contains peanuts. [What to do next]",
          profile: { phone: "(415) 555-0128", email: "dana@example.com", address: "19 Tehama St", since: "Jun 2025", orders: 24, note: "Peanut allergy" },
          order: { number: "#4478", items: "1 chicken korma, rice", total: 23.5, payment: "Card •••• 8816", note: "Peanut-free" },
          report: { said: "No reply yet" },
          restaurant: { name: "Saffron House", ready: at(28), response: "Usual sauce ran out" },
          driver: { name: "Jo", pickedUp: at(26), delivered: at(12), proof: "Handed over at the door" },
          chat: [
            bot(58, "Thanks for your order, Dana. We’ve sent it to Saffron House."),
            cust(57, "Please make sure there are no peanuts. I’m allergic."),
            bot(57, "I’ve marked your order peanut-free and told Saffron House."),
            cust(56, "Great, thank you!"),
            bot(26, "Jo has picked up your order."),
            bot(12, "Your order has arrived. Enjoy your meal!"),
            bot(7, "Hi Dana, there may be a problem with your order. Please reply as soon as you see this."),
          ],
          steps: [
            step(58, "Dana W.", "Placed the order", "Marked peanut-free."),
            step(31, "Saffron House", "Swapped the sauce", "The substitute lists peanuts.", { key: true }),
            step(12, "Jo", "Delivered", "Handed over at the door.", { photo: "bag" }),
            step(7, "Agent", "Texted Dana, then asked for input", "No reply yet.", { key: true }),
          ],
        }],
      },
      {
        id: "g-door", kind: "input", name: "Driver can’t reach the door", context: "1180 Folsom St", noun: "refund", problem: "",
        question: "Where should Nadia meet the driver?",
        cases: [{
          id: "4469", customer: "Nadia C.", openedAt: ago(11), context: "Driver waiting outside",
          problem: "Nadia’s driver is outside 1180 Folsom St. There are no unit numbers and the callbox is dead. Nadia didn’t answer two calls.",
          message: "Hi Nadia, your driver is outside 1180 Folsom St but can’t get in. [Where to meet]",
          profile: { phone: "(415) 555-0175", email: "nadia@example.com", address: "1180 Folsom St", orders: 3 },
          order: { number: "#4469", items: "2 pho, 1 spring roll", total: 34.8 },
          report: { said: "No reply yet" },
          restaurant: { name: "Lotus Garden", ready: at(27) },
          driver: { name: "Ray", pickedUp: at(25), delivered: "Not delivered", proof: "Location matches the address" },
          chat: [
            bot(41, "Thanks for your order, Nadia. We’ve sent it to Lotus Garden."),
            cust(40, "How long will it take?"),
            bot(40, "About 30 minutes."),
            cust(39, "Perfect, thanks"),
            bot(25, "Ray has picked up your order."),
            bot(14, "Ray is outside 1180 Folsom St."),
            bot(13, "Hi Nadia, your driver is outside. What’s your unit number?"),
            bot(11, "We tried to call you twice. Please reply when you see this."),
          ],
          steps: [
            step(41, "Nadia C.", "Placed the order", "Address given without a unit number."),
            step(14, "Ray", "Arrived at 1180 Folsom St"),
            step(11, "Agent", "Called Nadia twice, then asked for input", "No answer either time.", { key: true }),
          ],
        }],
      },
      {
        id: "g-venue", kind: "approval", name: "Restaurant cancelled", context: "Lotus Garden", noun: "refund",
        problem: "Lotus Garden cancelled three orders after the drivers had arrived. No food was delivered.",
        message: "Sorry, Lotus Garden had to cancel your order. We’re refunding your card now.",
        cases: [
          cancelled({ id: "4480", customer: "Alia N.", amount: 24.5, card: "3307", age: 6, driver: "Luis", item: "2 noodle dishes", address: "72 Moss St", orders: 9 }),
          cancelled({ id: "4481", customer: "Tomas G.", amount: 31, card: "9054", age: 5, driver: "Mei", item: "Dinner for two", address: "415 Harriet St", orders: 40 }),
          cancelled({ id: "4483", customer: "Jo H.", amount: 18.25, card: "6612", age: 3, driver: "Ana", item: "1 fried rice, 1 soup", address: "9 Langton St", orders: 16 }),
        ],
      },
      {
        id: "g-storm", kind: "approval", name: "Late in the storm", context: "Taqueria Sol", noun: "credit", problem: "",
        cases: [storm("4484", "Kofi E.", 3, 54, "Taqueria Sol", "3 tacos", 16.5, "Tom")],
      },
      {
        id: "g-office", kind: "approval", name: "Part of the order missing", context: "Saffron House", noun: "refund", problem: "",
        cases: [{
          id: "4490", customer: "Elise D.", amount: 118.5, to: "card •••• 7043", openedAt: ago(9), context: "3 of 6 lunch trays missing",
          problem: "Elise ordered six trays for an office lunch and three arrived. Saffron House says the other three were never packed.",
          message: "Sorry three of your trays didn’t arrive, Elise. We’re refunding $118.50 to your card now.",
          profile: { phone: "(415) 555-0134", email: "elise@example.com", address: "201 Spear St, floor 4", since: "Nov 2024", orders: 46 },
          order: { number: "#4490", items: "6 lunch trays", total: 237, payment: "Card •••• 7043", note: "Deliver to floor 4" },
          report: { said: "“Only three trays came. I have 20 people waiting.”", photo: "Photo of three trays" },
          restaurant: { name: "Saffron House", ready: at(41), response: "Three trays were not packed" },
          driver: { name: "Mei", pickedUp: at(38), delivered: at(15), proof: "Handed over at the front desk" },
          chat: [
            bot(95, "Thanks for your order, Elise. We’ve sent it to Saffron House."),
            cust(94, "It’s for an office lunch, so please bring it to floor 4."),
            bot(94, "Done. I’ve added that for the driver."),
            bot(38, "Mei has picked up your order."),
            bot(15, "Your order has arrived. Handed over at the front desk."),
            cust(9, "Only three trays came. I have 20 people waiting."),
            bot(9, "I’m sorry, Elise. I’m checking with Saffron House now."),
            bot(8, "Saffron House confirmed that three trays were not packed. I’ve asked a person on our team to approve a refund."),
            cust(7, "Please hurry. I need to order food somewhere else."),
          ],
          steps: [
            step(95, "Elise D.", "Placed the order", "6 lunch trays."),
            step(15, "Mei", "Delivered", "Handed over at the front desk.", { photo: "bag" }),
            step(9, "Elise D.", "Reported three missing trays", "Photo attached."),
            step(8, "Saffron House", "Confirmed the mistake", "Three trays were not packed.", { key: true }),
            step(8, "Agent", "Wrote a refund and asked for approval", "Half of the $237.00 order."),
          ],
        }],
      },
      {
        id: "g-wrong", kind: "approval", name: "Wrong order", context: "Lotus Garden", noun: "refund", problem: "",
        cases: [{
          id: "4491", customer: "Leo M.", amount: 36.4, to: "card •••• 1829", openedAt: ago(12), context: "Got someone else’s order",
          problem: "Leo received a bag with another order number on it. None of the dishes match what Leo ordered.",
          message: "Sorry you got the wrong order, Leo. We’re refunding $36.40 to your card now.",
          profile: { phone: "(415) 555-0148", email: "leo@example.com", address: "55 Dore St", since: "May 2025", orders: 22 },
          order: { number: "#4491", items: "2 dumpling sets, 1 tofu stir-fry", total: 36.4, payment: "Card •••• 1829" },
          report: { said: "“This is not my food. The bag says 4479.”", photo: "Photo of the bag label" },
          restaurant: { name: "Lotus Garden", ready: at(37) },
          driver: { name: "Ana", pickedUp: at(35), delivered: at(17), proof: "Handed over at the door" },
          chat: [
            bot(62, "Thanks for your order, Leo. Lotus Garden is making it now."),
            bot(35, "Ana has picked up your order."),
            bot(17, "Your order has arrived. Handed over at the door."),
            cust(12, "This is not my food. The bag says 4479."),
            bot(12, "Sorry about that, Leo. Could you send a photo of the label?"),
            cust(11, "Here it is. I ordered dumplings and tofu."),
            bot(11, "Thank you. The number doesn’t match yours. I’ve asked a person on our team to approve a full refund."),
          ],
          steps: [
            step(62, "Leo M.", "Placed the order", "2 dumpling sets, 1 tofu stir-fry."),
            step(35, "Ana", "Picked up"),
            step(17, "Ana", "Delivered", "The bag label reads 4479.", { photo: "bag", key: true }),
            step(12, "Leo M.", "Reported the wrong order", "Photo attached."),
            step(11, "Agent", "Wrote a refund and asked for approval", "Full refund for a wrong order."),
          ],
        }],
      },
      {
        id: "g-twice", kind: "approval", name: "Charged twice", context: "Corner Deli", noun: "refund", problem: "",
        cases: [{
          id: "4492", customer: "Noor F.", amount: 28.9, to: "card •••• 3366", openedAt: ago(4), context: "Charged twice for one order",
          problem: "Noor’s card was charged $28.90 twice, one minute apart. Only one order was placed.",
          message: "You were charged twice, Noor. We’re refunding the second $28.90 to your card now.",
          profile: { email: "noor@example.com", address: "830 Bryant St", since: "Dec 2025", orders: 11 },
          order: { number: "#4492", items: "2 sandwiches, 2 juices", total: 28.9, payment: "Card •••• 3366, charged twice" },
          report: { said: "“Why did you charge me two times?”", photo: "Screenshot of two charges" },
          restaurant: { name: "Corner Deli", ready: at(16) },
          driver: { name: "Luis", pickedUp: at(14) },
          chat: [
            bot(33, "Thanks for your order, Noor. Corner Deli is making it now."),
            bot(14, "Luis has picked up your order."),
            cust(4, "Why did you charge me two times?"),
            bot(4, "Let me check both charges, Noor. Could you send a screenshot?"),
            cust(3, "Sent. I only ordered once."),
            bot(3, "You’re right, there are two charges for one order. I’ve asked a person on our team to approve a refund."),
          ],
          steps: [
            step(33, "Noor F.", "Placed the order", "Charged $28.90."),
            step(32, "Payment gateway", "Charged the card again", "Another $28.90 for the same order.", { key: true }),
            step(4, "Noor F.", "Reported two charges", "Screenshot attached."),
            step(3, "Agent", "Wrote a refund and asked for approval", "Refund for the second charge only."),
          ],
        }],
      },
      {
        id: "g-address", kind: "input", name: "Address change on the way", context: "Taqueria Sol", noun: "refund", problem: "",
        question: "Where should the driver take Mara’s order?",
        cases: [{
          id: "4493", customer: "Mara J.", openedAt: ago(6), context: "Wants a new address",
          problem: "Mara asked for a new address after the driver had picked up the food. The new address is 2.6 miles further away.",
          message: "Hi Mara, thanks for telling us. [Where the driver will go]",
          profile: { phone: "(415) 555-0191", email: "mara@example.com", address: "12 Zoe St", since: "Apr 2025", orders: 27 },
          order: { number: "#4493", items: "2 burritos, 1 horchata", total: 29.75, note: "New address: 1900 Bryant St" },
          report: { said: "“I’m at 1900 Bryant St, can you bring it here?”" },
          restaurant: { name: "Taqueria Sol", ready: at(10) },
          driver: { name: "Tom", pickedUp: at(8), delivered: "Not delivered" },
          chat: [
            bot(34, "Thanks for your order, Mara. Taqueria Sol is making it now."),
            bot(8, "Tom has picked up your order."),
            cust(6, "I’m at 1900 Bryant St, can you bring it here?"),
            bot(6, "Tom already has your food, so I can’t change the address myself. I’m asking a person on our team."),
            cust(5, "OK. I won’t be home for another hour."),
          ],
          steps: [
            step(34, "Mara J.", "Placed the order", "Address given: 12 Zoe St."),
            step(8, "Tom", "Picked up"),
            step(6, "Mara J.", "Asked for a new address", "1900 Bryant St."),
            step(6, "Agent", "Asked for input", "The agent can’t change an address after pickup.", { key: true }),
          ],
        }],
      },
      {
        id: "g-credit", kind: "failed", name: "Failed credit", context: "account credit", noun: "credit", problem: "",
        broke: "The credit service was down, so no credit was added. The service is running again.",
        cases: [{
          id: "4494", customer: "Sofia N.", amount: 15, to: "account credit", openedAt: ago(5), context: "Credit not added",
          problem: "Sofia’s credit for a spilled order was approved but wasn’t added.",
          profile: { email: "sofia@example.com" },
          order: { number: "#4494", items: "1 ramen, 1 iced tea", total: 21.6 },
          report: { said: "“Half the soup is in the bag.”" },
          restaurant: { name: "Lotus Garden" },
          driver: {},
          failure: { what: "Credit to Sofia’s account", error: "503 service unavailable", sent: "$0.00", approvedBy: "Theo", told: "Credit is on its way" },
          chat: [
            cust(18, "Half the soup is in the bag."),
            bot(18, "I’m sorry, Sofia. Would a $15.00 credit help? A person on our team needs to approve it."),
            cust(16, "Yes, that’s fine."),
            human(8, "Theo", "Hi Sofia, I’ve approved your $15.00 credit. Sorry about the soup."),
            bot(6, "Your $15.00 credit is on its way, Sofia."),
            cust(2, "It still says $0.00 in my account."),
          ],
          steps: [
            step(18, "Sofia N.", "Reported a spilled order", "“Half the soup is in the bag.”"),
            step(8, "Theo", "Approved $15.00", "This approval still stands."),
            step(6, "Agent", "Told the customer “on its way”"),
            step(5, "Credit service", "Unavailable", "Credit added: $0.00.", { key: true }),
          ],
        }],
      },
      {
        id: "g-drink", kind: "approval", name: "Missing item", context: "Corner Deli", noun: "refund", problem: "",
        cases: [{
          id: "4482", customer: "Ben H.", amount: 4.5, to: "card •••• 5150", openedAt: ago(4), context: "Missing drink",
          problem: "Ben says the iced tea is missing. The driver’s photo shows it next to the bag.",
          message: "Sorry about the missing drink, Ben. We’re refunding $4.50 to your card now.",
          profile: { phone: "(415) 555-0156", email: "ben@example.com", address: "610 Brannan St", since: "Feb 2026", orders: 7 },
          order: { number: "#4482", items: "1 sandwich, 1 iced tea", total: 15.25, payment: "Card •••• 5150" },
          report: { said: "“No iced tea in the bag.”", photo: "None attached" },
          restaurant: { name: "Corner Deli", ready: at(26) },
          driver: { name: "Tom", pickedUp: at(24), delivered: at(12), proof: "Photo shows bag and drink" },
          chat: [
            cust(9 * DAYS + 6, "The cookie is missing."),
            bot(9 * DAYS + 5, "Sorry about that, Ben. I’ve asked a person on our team to check this."),
            human(9 * DAYS, "Theo", "Hi Ben, the driver’s photo shows the cookie with your order, so I can’t refund it this time."),
            bot(49, "Thanks for your order, Ben. Corner Deli is making it now."),
            bot(12, "Your order has arrived."),
            cust(4, "No iced tea in the bag."),
            bot(4, "Sorry about that, Ben. Let me check what happened."),
            bot(3, "I’ve asked a person on our team to check this. You’ll hear from us soon."),
          ],
          steps: [
            step(49, "Ben H.", "Placed the order", "1 sandwich, 1 iced tea."),
            step(12, "Tom", "Delivered", "The photo shows the bag and the drink.", { photo: "bag-with-drink", key: true }),
            step(4, "Ben H.", "Reported a missing drink"),
            step(3, "Agent", "Wrote a refund and asked for approval", "The agent didn’t compare the photo."),
          ],
        }],
      },
    ],
    history: [
      again(6, 10.8, "Theo"), again(13, 8.7, "Theo"), again(27, 9.6, "Theo"), again(38, 11.4, "Theo"), again(49, 13.2, "Theo"),
      again(58, 9.8, "the agent"), again(67, 10.4, "the agent"), again(76, 8.9, "the agent"),
      past(140, "Sam O.", "Missing item, Taqueria Sol", 5.25, "the agent", "Approved", "Inside policy"),
      past(9, "Ben H.", "Missing item, Corner Deli", 3.75, "Theo", "Declined", "Driver photo shows the item"),
      past(14, "Owen K.", "Driver couldn’t reach the door", undefined, "Theo", "Answered", "Use the side gate on Rausch St. The callbox is dead.", "1180 Folsom St"),
    ],
    team: {
      Sam: [
        { from: "me", at: ago(DAYS + 95), text: "The driver map is blank for two of my cases. Is that known?" },
        { from: "them", at: ago(DAYS + 90), text: "Yes, we’re on it. It should be back within the hour." },
        { from: "them", at: ago(DAYS + 41), text: "The map is working again." },
        { from: "me", at: ago(DAYS + 40), text: "It is. Thanks, Sam." },
        { from: "me", at: ago(6), group: "g-gateway", text: "Four refunds timed out at the gateway. Is it safe to retry?" },
        { from: "them", at: ago(6), group: "g-gateway", text: "Let me check the payment logs." },
        { from: "them", at: ago(4), group: "g-gateway", text: "Yes. The gateway is answering again and none of the four were paid." },
      ],
      Priya: [
        { from: "me", at: ago(2 * DAYS + 30), text: "Did you reach the customer from the undercooked chicken case?" },
        { from: "them", at: ago(2 * DAYS + 22), text: "Yes, they feel fine. I’ve reported it to the restaurant." },
        { from: "me", at: ago(2 * DAYS + 21), text: "Good to hear. Thank you." },
        { from: "them", at: ago(5), group: "g-allergen", case: "4478", text: "I saw Dana’s case come in. Tell me if you want me to take it." },
      ],
      Theo: [
        { from: "them", at: ago(DAYS + 200), text: "My shift is over. Nothing left open on my side." },
        { from: "me", at: ago(DAYS + 198), text: "Thanks, Theo. Have a good evening." },
        { from: "me", at: ago(14), group: "g-cold", case: "4471", text: "You approved a few of these for Marcus. Did you check the distance?" },
        { from: "them", at: ago(12), group: "g-cold", case: "4471", text: "No, each one looked fine on its own. I didn’t see the earlier ones." },
      ],
      John: [
        { from: "them", at: ago(3 * DAYS + 60), text: "We’re short on drivers this weekend, so expect more late orders." },
        { from: "me", at: ago(3 * DAYS + 52), text: "Thanks for the warning." },
      ],
    },
  }
}
