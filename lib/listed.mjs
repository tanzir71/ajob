// When did a gadget go on sale? Shops' own listing dates are poor evidence: some put an old product up again
// with today's date. The day a shop uploaded the product's photo is in most photo addresses, and holds up better.

const DAY = 864e5
const iso = (t) => new Date(t).toISOString().slice(0, 10)
const good = (y, m, d = 1) => +y >= 2015 && +y <= 2099 && +m >= 1 && +m <= 12 && +d >= 1 && +d <= 31

// '2026-12-05' or, when the address only names a month, '2026-12'. Null when it says nothing.
export function photoDate(url) {
  if (!url) return null
  let u = url
  try { u = decodeURIComponent(url) } catch { /* a stray % */ }
  let m = u.match(/-(20\d\d)-([01]\d)-([0-3]\d)-[0-9a-f]{8,}/) || u.match(/(?:^|[/_])(20\d\d)([01]\d)([0-3]\d)(?:\d{6,}\.|_\d{6}\.)/)
  if (m && good(m[1], m[2], m[3])) return `${m[1]}-${m[2]}-${m[3]}`
  m = u.match(/\/(20\d\d)\/([01]\d)\//)
  if (m && good(m[1], m[2])) return `${m[1]}-${m[2]}`
  m = u.match(/(?<!\d)(1[5-9]\d{8})(?:\d{3})?(?!\d)/)
  return m ? iso(m[1] * 1000) : null
}

// A month becomes a day in it: the middle, but never later than the day we first saw the offer.
const asDay = (p, seen) => { const d = p.length === 7 ? `${p}-15` : p; return d < seen ? d : seen }

// For every offer: the day it went on sale, or null when nothing shows that it is not old stock.
// Offers need shop, first and, where known, up (the earliest photo date we have on file).
export function arrivals(offers) {
  const shops = {}
  for (const o of offers) (shops[o.shop] ??= []).push(o)
  const out = new Map()
  for (const list of Object.values(shops)) {
    const start = list.reduce((m, o) => (o.first < m ? o.first : m), '9')
    // A shop that moves its site gets one upload date on everything. Such a date only says "not later than".
    const dated = list.filter((o) => o.up), months = {}
    for (const o of dated) months[o.up.slice(0, 7)] = (months[o.up.slice(0, 7)] || 0) + 1
    const moved = (p) => dated.length >= 5 && months[p.slice(0, 7)] > dated.length * 0.35
    // Many firsts at once mean that we read more of the shop than before, not that it got new stock.
    const firsts = {}, had = {}
    for (const o of list) firsts[o.first] = (firsts[o.first] || 0) + 1
    for (const d of Object.keys(firsts)) had[d] = list.filter((o) => o.first < d).length
    const wide = (d) => firsts[d] > Math.max(8, had[d] * 0.35)
    for (const o of list) {
      const known = o.first > start && !wide(o.first) // it was not there the last time we looked
      const day = o.up && !moved(o.up) ? asDay(o.up, o.first) : null
      // Shops often upload a photo some weeks before the gadget is for sale. We saw that it was not there yet.
      if (day) out.set(o, known && ageOf(day, o.first) <= 45 ? o.first : day)
      else if (known) out.set(o, o.first)
      else out.set(o, null)
    }
  }
  return out
}

// A gadget is as old as its oldest known offer. Half of the shops or more must have a date, or it stays unknown.
export function since(offers, when) {
  const days = offers.map((o) => when.get(o)).filter(Boolean)
  return days.length && days.length * 2 >= offers.length ? days.reduce((a, b) => (a < b ? a : b)) : null
}
export const ageOf = (day, today) => Math.max(0, Math.round((Date.parse(today) - Date.parse(day)) / DAY))
