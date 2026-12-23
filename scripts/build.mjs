// Groups the offers into products and writes data/catalogue.json, the one file the page loads.
//   node scripts/build.mjs [--date=2026-12-28]
import { read, exists, writeLines, today, daysBetween, CATEGORIES } from './common.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from './common.mjs'
import { parts, isSame, kinds } from '../lib/match.mjs'
import { title, slug } from '../lib/name.mjs'

const KEEP_DAYS = 35 // an offer that no scan has seen for five weeks is dropped from the page
const arg = process.argv.find((a) => a.startsWith('--date='))?.slice(7)
const offers = read('data/offers.json')
const date = arg || offers.reduce((m, o) => (o.seen > m ? o.seen : m), '')
const shops = read('data/shops.json')
const over = read('data/overrides.json')
const before = exists('data/catalogue.json') ? read('data/catalogue.json') : { items: [], alias: {} }

// Photo addresses that a shop does not let other pages show, and thumbnails too small for a tile.
const shows = (u) => u && !(over.noPhoto || []).some((x) => u.startsWith(x))
const tiny = (u) => /\/xxsmall-|bme\.com\.bd\/uploads\/products\/meta\//.test(u)
const skip = new Set(over.skip.map((x) => x.url))
const live = offers.filter((o) => !skip.has(o.url) && daysBetween(o.seen, date) <= KEEP_DAYS)
for (const o of live) { o.k = parts(o.name); o.cat = over.category[o.url] || o.cat }

const pair = (list) => list.flatMap(([a, b]) => [`${a} ${b}`, `${b} ${a}`])
const joined = new Set(pair(over.same)), apart = new Set(pair(over.different))
const groups = []
for (const o of live) {
  const g = groups.find((g) => g.some((x) => joined.has(`${x.url} ${o.url}`)))
    || groups.find((g) => g.every((x) => isSame(x.k, o.k) && !apart.has(`${x.url} ${o.url}`)))
  if (g) g.push(o); else groups.push([o])
}
// A hand-made pair can link two groups that were already started.
for (const [a, b] of over.same) {
  const ga = groups.find((g) => g.some((o) => o.url === a)), gb = groups.find((g) => g.some((o) => o.url === b))
  if (ga && gb && ga !== gb) { ga.push(...gb); groups.splice(groups.indexOf(gb), 1) }
}

// A gadget keeps its id from week to week, so saves and links keep working.
const oldId = new Map(before.items.flatMap((i) => i.offers.map((o) => [o.url, i.id])))
const alias = { ...before.alias }, used = new Set()
const items = groups.map((g) => {
  // One line per shop: the cheapest of its listings that match, colours for example.
  const perShop = new Map()
  for (const o of g) {
    const c = perShop.get(o.shop)
    if (!c || (o.price ?? Infinity) < (c.price ?? Infinity) || (!c.img && o.img && o.price === c.price)) perShop.set(o.shop, { ...o, img: o.img || c?.img })
  }
  // What can be bought comes first, then what is out of stock, each from the lowest price up.
  const list = [...perShop.values()].sort((a, b) => (a.stock === 'out') - (b.stock === 'out') || (a.price ?? 1e12) - (b.price ?? 1e12) || a.shop.localeCompare(b.shop))
  const ids = [...new Set(g.map((o) => oldId.get(o.url)).filter(Boolean))]
  const cat = CATEGORIES.map(([id]) => id).sort((a, b) => g.filter((o) => o.cat === b).length - g.filter((o) => o.cat === a).length)[0]
  return { ids, cat, list, name: title(g.map((o) => o.name)), all: g }
})
items.sort((a, b) => b.list.length - a.list.length)
for (const it of items) {
  let id = it.ids.find((x) => !used.has(x))
  if (!id) { const base = slug(it.name); id = base; for (let n = 2; used.has(id) || alias[id]; n++) id = `${base}-${n}` }
  used.add(id); it.id = id
  for (const x of it.ids) if (x !== id && !used.has(x)) alias[x] = id
}
for (const k of Object.keys(alias)) if (used.has(k)) delete alias[k]

// The mixed order: several shops and a photo first, one category after another so that no kind floods the page.
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 2 ** 32 }
const out = items.map((it) => {
  const priced = it.list.filter((o) => o.price)
  const img = it.list.map((o) => o.img).filter(shows).sort((a, b) => tiny(a) - tiny(b))
  const first = it.all.reduce((m, o) => (o.first < m ? o.first : m), '9')
  const score = (img.length ? (tiny(img[0]) ? 1 : 2) : 0) + (priced.length ? 0.6 : 0) + Math.min(it.list.length - 1, 3) * 0.22 + hash(it.id + date) * 0.9 - (it.list.every((o) => o.stock === 'out') ? 1.5 : 0)
  return {
    id: it.id, name: over.names[it.id] || it.name, cat: it.cat, first, score,
    ...(img.length ? { img: [...new Set(img)].slice(0, 3) } : {}),
    offers: it.list.map((o) => ({
      shop: o.shop, name: o.name, price: o.price, ...(o.max ? { max: o.max } : {}), ...(o.was ? { was: o.was } : {}),
      ...(o.stock ? { stock: o.stock } : {}), ...(o.hist?.length > 1 ? { before: o.hist.at(-2)[1], moved: o.hist.at(-1)[0] } : {}), seen: o.seen, url: o.url,
    })),
  }
})
// The tenth smart lock is less of a find than the first, so each one of a kind steps back a little.
const nth = {}
for (const i of [...out].sort((a, b) => b.score - a.score)) for (const k of kinds(i.name)) { nth[k] = (nth[k] || 0) + 1; i.score -= Math.min(nth[k], 60) * 0.02 }
const lanes = CATEGORIES.map(([id]) => out.filter((i) => i.cat === id).sort((a, b) => b.score - a.score))
const mixed = []
const total = out.length
const pos = lanes.map(() => 0)
while (mixed.length < total) {
  for (const withPhoto of [true]) for (const [n, lane] of lanes.entries()) {
    const take = lane.length > 200 ? 2 : 1
    for (let t = 0; t < take; t++) if (pos[n] < lane.length) mixed.push(lane[pos[n]++])
  }
}
mixed.sort((a, b) => (b.img ? 1 : 0) - (a.img ? 1 : 0)) // stable: photos first
for (const i of mixed) delete i.score

const lowest = {}, count = {}
for (const i of mixed) {
  for (const o of i.offers) count[o.shop] = (count[o.shop] || 0) + 1
  const p = i.offers.filter((o) => o.price && o.stock !== 'out')
  if (p.length > 1 && p[0].price < p.at(-1).price) for (const o of p.filter((o) => o.price === p[0].price)) lowest[o.shop] = (lowest[o.shop] || 0) + 1
}
const lastRead = {}
for (const o of offers) if (!lastRead[o.shop] || o.seen > lastRead[o.shop]) lastRead[o.shop] = o.seen
const shopList = shops.map((s) => ({
  id: s.id, name: s.name, url: s.url, sells: s.sells, state: count[s.id] ? 'read' : s.state,
  ...(count[s.id] ? { gadgets: count[s.id], lowest: lowest[s.id] || 0, read: lastRead[s.id] } : {}),
}))
const j = JSON.stringify
fs.writeFileSync(path.join(ROOT, 'data/catalogue.json'),
  `{"read":${j(date)},"alias":${j(alias)},\n"shops":[\n${shopList.map(j).join(',\n')}\n],\n"items":[\n${mixed.map(j).join(',\n')}\n]}\n`)

const multi = mixed.filter((i) => i.offers.length > 1)
console.log(`${mixed.length} gadgets from ${Object.keys(count).length} shops, ${multi.length} in several shops, ${mixed.filter((i) => i.img).length} with a photo`)
const odd = multi.filter((i) => { const p = i.offers.filter((o) => o.price).map((o) => o.price); return p.length > 1 && Math.max(...p) > Math.min(...p) * 1.7 })
if (odd.length) console.log(`\nWide price gaps. Open both pages: is it the same product and are both prices right?\n` + odd.map((i) => `${i.name}\n` + i.offers.map((o) => `   ${o.price} ${o.name}  ${o.url}`).join('\n')).join('\n'))
