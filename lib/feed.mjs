// The order of the feed. The same function runs in the browser, in the weekly build and in the tests.
// Everything about the visitor comes in as an argument, and stays in their browser.

export const DAY = 864e5
export const dayNumber = (t) => Math.floor(t / DAY)
const age = (day, today) => Math.max(0, (Date.parse(today) - Date.parse(day)) / DAY)
const fade = (days, half) => 2 ** (-days / half)

// Six letters stand for a gadget in what the browser remembers, to keep that small.
export function short(id) {
  let h = 2166136261
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13
  return (h >>> 0).toString(36).padStart(7, '0').slice(-6)
}
const luck = (id, seed) => parseInt(short(id + seed), 36) / 36 ** 6

const NEW = 1.4 // what a gadget gets on the day it goes on sale; half of it is left after 12 days
const SEEN = [0, 1, 1.3, 1.5]

// What the visitor leans to, from what they opened and saved. Two signs or more, and older ones count less.
export function taste(items, { opened = {}, saved = {} }, today) {
  const cat = {}, kind = {}, brand = {}
  let sum = 0
  for (const i of items) {
    const o = opened[i.id], w = (o ? fade(age(o, today), 45) : 0) + (saved[i.id] ? 2 * fade(age(saved[i.id], today), 90) : 0)
    if (!w) continue
    sum += w
    cat[i.cat] = (cat[i.cat] || 0) + w
    for (const k of i.kind || []) kind[k] = (kind[k] || 0) + w
    const b = brandOf(i); brand[b] = (brand[b] || 0) + w
  }
  if (sum < 1.5) return () => 0
  const part = (o) => { const top = Math.max(...Object.values(o), 0.001); return (k) => (o[k] || 0) / top }
  const c = part(cat), k = part(kind), b = part(brand), sure = Math.min(1, sum / 5)
  return (i) => sure * (0.18 * c(i.cat) + 0.18 * Math.max(0, ...(i.kind || []).map(k)) + 0.09 * b(brandOf(i)))
}
const brandOf = (i) => i.name.split(' ')[0].toLowerCase()

export function worth(i, { today, seed = '', seen = {}, opened = {}, saved = {}, lean = () => 0 }) {
  let s = i.q + 0.45 * luck(i.id, seed)
  const v = seen[i.id]
  if (i.since) s += NEW * fade(age(i.since, today), 12) * (v ? 0.4 : 1) // once seen, it is no longer news
  if (i.cut) s += 0.45 * fade(age(i.cut, today), 8)
  if (i.back) s += 0.3 * fade(age(i.back, today), 8)
  // Seen before: lower each time, and slowly back up when it was long ago.
  if (v) s -= SEEN[Math.min(3, v.n)] * fade(age(v.on, today), 60)
  if (opened[i.id]) s -= 0.3 * fade(age(opened[i.id], today), 60)
  if (saved[i.id]) s -= 1 // it is on the Saved page
  return s + lean(i)
}

// Puts the best first, but keeps one kind, one category or one shop from filling the screen.
export function feed(items, who) {
  const lean = taste(items, who, who.today)
  const rows = items.map((i) => ({ i, s: worth(i, { ...who, lean }), l: lean(i), shop: i.offers.length < 3 ? i.offers.map((o) => o.shop) : [] }))
    .sort((a, b) => b.s - a.s || (a.i.id < b.i.id ? -1 : 1))
  const done = []
  while (rows.length) {
    const near = done.slice(-12), wide = done.slice(-20)
    const free = done.length % 4 === 3 // one place in four does not look at what the visitor likes
    let best = 0, top = -Infinity
    for (let n = 0; n < rows.length && rows[n].s > top; n++) {
      const r = rows[n]
      const cats = near.filter((x) => x.i.cat === r.i.cat).length
      const shops = Math.max(0, ...r.shop.map((k) => near.filter((x) => x.shop.includes(k)).length))
      const kinds = Math.max(0, ...(r.i.kind || []).map((k) => wide.filter((x) => x.i.kind?.includes(k)).length))
      const s = r.s - (free ? r.l : 0) - cats * 0.09 - shops * 0.12 - kinds * 0.3 - (cats >= 4 ? 2 : 0) - (shops >= 3 ? 2 : 0) - (kinds >= 2 ? 2 : 0)
      if (s > top) { top = s; best = n }
    }
    done.push(rows.splice(best, 1)[0])
  }
  return done.map((r) => r.i)
}
