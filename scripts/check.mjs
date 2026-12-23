// Stops a broken week from reaching the page. Run it before every push.
import { read, exists, CATEGORIES, daysBetween } from './common.mjs'

const bad = []
const c = read('data/catalogue.json'), shops = read('data/shops.json'), offers = read('data/offers.json'), over = read('data/overrides.json')
const fresh = c.items.filter((i) => i.since && daysBetween(i.since, c.read) <= 14).length
if (fresh > c.items.length * 0.2) bad.push(`${fresh} gadgets count as just on sale. Did a shop move its site, or did offers.json lose its first dates?`)
const ids = new Set(), shopIds = new Set(), cats = new Set(CATEGORIES.map(([id]) => id))
const STATES = ['read', 'stay-out', 'no-answer', 'no-products', 'not-yet', 'marketplace', 'nothing-fits', 'old-prices', 'closed']
for (const s of shops) {
  if (shopIds.has(s.id)) bad.push(`shop ${s.id} twice`)
  shopIds.add(s.id)
  if (!/^https:\/\//.test(s.url)) bad.push(`shop ${s.id} address`)
  if (!STATES.includes(s.state)) bad.push(`shop ${s.id} state ${s.state}`)
  if (!Array.isArray(s.pages)) bad.push(`shop ${s.id} pages`)
  if (/claude-(web|user)\b[^.;]*disallow: \/($|[^a-z])/i.test(s.robots || '') && s.state === 'read') bad.push(`shop ${s.id} asks this reader to stay out but is read`)
}
for (const i of c.items) {
  if (ids.has(i.id)) bad.push(`gadget ${i.id} twice`)
  ids.add(i.id)
  if (!i.name || !cats.has(i.cat) || !i.offers.length) bad.push(`gadget ${i.id} incomplete`)
  if (new Set(i.offers.map((o) => o.shop)).size !== i.offers.length) bad.push(`gadget ${i.id} has a shop twice`)
  const p = i.offers.map((o) => (o.stock === 'out' ? 1e9 : 0) + (o.price ?? 1e8))
  if (p.some((x, n) => n && x < p[n - 1])) bad.push(`gadget ${i.id} prices out of order`)
  for (const o of i.offers) {
    if (!shopIds.has(o.shop)) bad.push(`gadget ${i.id} unknown shop ${o.shop}`)
    if (!/^https:\/\//.test(o.url)) bad.push(`gadget ${i.id} link`)
    if (o.price !== null && !(Number.isInteger(o.price) && o.price >= 20 && o.price < 2e6)) bad.push(`gadget ${i.id} price ${o.price} at ${o.shop}`)
  }
  for (const k of ['first', 'since', 'cut', 'back']) if (i[k] && !(/^\d{4}-\d\d-\d\d$/.test(i[k]) && i[k] <= c.read)) bad.push(`gadget ${i.id} ${k} ${i[k]}`)
  for (const u of i.img || []) if (!/^https:\/\//.test(u)) bad.push(`gadget ${i.id} photo`)
}
for (const o of offers) if (!o.first || o.first > o.seen) bad.push(`offer without a first date ${o.url}`)
const urls = new Set(offers.map((o) => o.url))
for (const [k, list] of [['same', over.same], ['different', over.different]]) for (const p of list) if (p.length !== 2) bad.push(`overrides ${k} needs pairs`)
for (const x of over.skip) if (!x.url || !x.why) bad.push('overrides skip needs url and why')
for (const [a, b] of Object.entries(c.alias)) if (ids.has(a) || !(ids.has(b) || c.alias[b])) if (ids.has(a)) bad.push(`alias ${a}`)
// A scan that lost most of the shops is a failed scan, not news.
if (exists('data/last-good.json')) {
  const was = read('data/last-good.json')
  if (c.items.length < was.gadgets * 0.7) bad.push(`only ${c.items.length} gadgets, last time ${was.gadgets}`)
}
if (bad.length) { console.error(bad.slice(0, 60).join('\n') + `\n${bad.length} problems`); process.exit(1) }
console.log(`Good: ${c.items.length} gadgets, ${offers.length} prices on file, ${shops.length} shops, last read ${c.read}. ${urls.size === offers.length ? '' : 'Double links!'}`)
