// The reading list for a scan: which pages to open, split over helpers, within the hourly allowance.
//   node scripts/plan.mjs [--pages=260] [--groups=4] [--notes=../ajob-weekly/shop-notes.json]
// Prints one block per group: shop id, name, address, robots note, reader's note, then its pages.
import fs from 'node:fs'
import { read } from './common.mjs'

const num = (k, d) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1]) || d
const notesFile = process.argv.find((a) => a.startsWith('--notes='))?.slice(8)
const notes = notesFile ? JSON.parse(fs.readFileSync(notesFile, 'utf8')) : {}
const budget = num('pages', 260), groups = num('groups', 4)
const offers = read('data/offers.json')
const last = {}, size = {}
for (const o of offers) { last[o.shop] = last[o.shop] > o.seen ? last[o.shop] : o.seen; size[o.shop] = (size[o.shop] || 0) + 1 }

const shops = read('data/shops.json')
const known = shops.filter((s) => s.state === 'read' && s.pages.length)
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
const skipped = known.length - list.filter((x) => !x.fresh).length
console.log(`\n${list.length} shops, ${out.reduce((t, g) => t + g.n, 0)} pages.${skipped ? ` ${skipped} shops did not fit and come first next week.` : ''}`)
