// The reading list for a scan: which pages to open, split over helpers, within the hourly allowance.
//   node scripts/plan.mjs [--pages=260] [--groups=4] [--photos=60] [--notes=../ajob-weekly/shop-notes.json]
// Prints one block per group: shop id, name, address, robots note, reader's note, its pages, then product pages
// of gadgets that still have no photo. A shop read in the last three days is not read again.
import fs from 'node:fs'
import { read, exists, today, daysBetween } from './common.mjs'

const num = (k, d) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1]) || d
const notesFile = process.argv.find((a) => a.startsWith('--notes='))?.slice(8)
const notes = notesFile ? JSON.parse(fs.readFileSync(notesFile, 'utf8')) : {}
const budget = num('pages', 260), groups = num('groups', 4), photos = num('photos', 60)
const offers = read('data/offers.json')
const last = {}, size = {}
for (const o of offers) { last[o.shop] = last[o.shop] > o.seen ? last[o.shop] : o.seen; size[o.shop] = (size[o.shop] || 0) + 1 }

const shops = read('data/shops.json')
const fresh = (s) => last[s.id] && daysBetween(last[s.id], today()) < 3
const known = shops.filter((s) => s.state === 'read' && s.pages.length && !fresh(s))
  // The shop left waiting longest goes first, then the one with the most gadgets.
  .sort((a, b) => (last[a.id] || '').localeCompare(last[b.id] || '') || (size[b.id] || 0) - (size[a.id] || 0))
const list = []
let left = budget
for (const s of known) { const n = Math.min(s.pages.length, 8); if (n > left) continue; left -= n; list.push({ s, pages: s.pages.slice(0, 8) }) }
const wait = shops.filter((s) => s.state === 'not-yet' && s.pages.length).slice(0, Math.floor(left / 4))
for (const s of wait) list.push({ s, pages: s.pages, fresh: true })

const out = Array.from({ length: groups }, () => ({ n: 0, list: [] }))
for (const x of list.sort((a, b) => b.pages.length - a.pages.length)) { const g = out.reduce((m, g) => (g.n < m.n ? g : m)); g.n += x.pages.length; g.list.push(x) }
out.forEach((g, k) => {
  console.log(`\n=== Group ${k + 1}: ${g.list.length} shops, ${g.n} pages`)
  for (const { s, pages, fresh } of g.list) {
    console.log(`\n${s.id} | ${s.name} | ${s.url}${fresh ? ' | first time: read robots.txt before anything else' : ''}`)
    if (s.robots) console.log(`  robots: ${s.robots}`)
    if (notes[s.id]) console.log(`  note: ${notes[s.id]}`)
    if (s.photos) console.log(`  photos: ${s.photos}`)
    for (const p of pages) console.log(`  ${p}`)
  }
})
// Gadgets that no shop's list gave a photo for. One page each, the ones sold in most shops first.
const open = new Map(shops.filter((s) => s.state === 'read').map((s) => [s.id, s]))
const bare = !exists('data/catalogue.json') ? [] : read('data/catalogue.json').items.filter((i) => !i.img)
  .sort((a, b) => b.offers.length - a.offers.length).map((i) => i.offers.find((o) => open.has(o.shop))).filter(Boolean).slice(0, photos)
if (bare.length) {
  console.log(`\n=== Photos: ${bare.length} product pages. Give each group its share.`)
  for (const o of bare.sort((a, b) => a.shop.localeCompare(b.shop))) console.log(`  ${o.shop} | ${o.url}`)
}
const skipped = known.length - list.filter((x) => !x.fresh).length
console.log(`\n${list.length} shops, ${out.reduce((t, g) => t + g.n, 0)} pages.${skipped ? ` ${skipped} shops did not fit and come first next week.` : ''}`)
