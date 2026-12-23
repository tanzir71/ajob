// Takes what a scan read and folds it into data/offers.json.
//   node scripts/merge.mjs <offers.psv> [more.psv ...] [--date=2026-12-28]
// Each line: shop id|category id|name|price|old price|stock|image URL|product URL
import fs from 'node:fs'
import { read, writeLines, exists, today, CATEGORIES } from './common.mjs'
import { photoDate } from '../lib/listed.mjs'

const args = process.argv.slice(2)
const date = args.find((a) => a.startsWith('--date='))?.slice(7) || today()
const files = args.filter((a) => !a.startsWith('--'))
if (!files.length || !/^\d{4}-\d\d-\d\d$/.test(date)) { console.error('Give at least one .psv file'); process.exit(1) }

const shops = new Map(read('data/shops.json').map((s) => [s.id, s]))
const cats = new Set(CATEGORIES.map(([id]) => id))
const offers = exists('data/offers.json') ? read('data/offers.json') : []
const byUrl = new Map(offers.map((o) => [o.url, o]))
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return '' } }
const link = (u) => u.trim().replace(/#.*$/, '').replace(/[?&](utm_[a-z]+|fbclid|ref|srsltid)=[^&]*/g, '')

const bad = [], jumps = []
let added = 0, updated = 0
for (const f of files) {
  for (const [n, line] of fs.readFileSync(f, 'utf8').split('\n').entries()) {
    if (!line.trim()) continue
    const where = `${f}:${n + 1}`
    const p = line.split('|').map((s) => s.trim())
    if (p.length !== 8) { bad.push(`${where} has ${p.length} fields`); continue }
    const [shop, cat, name, price, was, stock, img, rawUrl] = p
    const url = link(rawUrl)
    const s = shops.get(shop)
    if (!s) { bad.push(`${where} unknown shop ${shop}`); continue }
    if (!cats.has(cat)) { bad.push(`${where} unknown category ${cat}`); continue }
    if (!url.startsWith('https://') || !host(url).endsWith(host(s.url).split('.').slice(-2).join('.'))) { bad.push(`${where} link is not on ${host(s.url)}`); continue }
    if (img && !/^https:\/\/\S+$/.test(img)) { bad.push(`${where} picture address`); continue }
    if (!name || name.length > 260) { bad.push(`${where} name`); continue }
    const nums = price.split('-').filter(Boolean).map(Number)
    if (nums.some((x) => !(x > 0)) || nums.length > 2) { bad.push(`${where} price "${price}"`); continue }
    const lo = nums.length ? Math.round(Math.min(...nums)) : null
    const hi = nums.length > 1 ? Math.round(Math.max(...nums)) : null
    const old = Number(was) > lo ? Math.round(Number(was)) : null
    const prev = byUrl.get(url)
    if (prev?.price && lo && (lo < prev.price * 0.5 || lo > prev.price * 2)) jumps.push(`${name} at ${s.name}: ${prev.price} -> ${lo}  ${url}`)
    const o = prev || { shop, first: date, url }
    if (prev?.stock === 'out' && stock === 'in') o.back = date
    Object.assign(o, { cat: prev?.cat || cat, name, price: lo, seen: date })
    for (const [k, v] of [['max', hi], ['was', old], ['stock', ['in', 'out'].includes(stock) ? stock : null]]) { if (v) o[k] = v; else delete o[k] }
    if (img) o.img = img.replaceAll(' ', '%20')
    // The earliest upload date of its photo stays on file, also when the shop changes the photo later.
    const up = photoDate(o.img)
    if (up && !(o.up <= up)) o.up = up
    // The history only grows when the price moves.
    if (lo && o.hist?.at(-1)?.[1] !== lo) {
      o.hist = o.hist || []
      if (o.hist.at(-1)?.[0] === date) o.hist.pop()
      o.hist.push([date, lo])
    }
    if (prev) updated++; else { byUrl.set(url, o); offers.push(o); added++ }
  }
}
offers.sort((a, b) => a.shop.localeCompare(b.shop) || a.url.localeCompare(b.url))
writeLines('data/offers.json', offers)
console.log(`${added} new, ${updated} read again, ${offers.length} in all`)
if (bad.length) console.log(`\nLeft out ${bad.length} lines:\n` + bad.join('\n'))
if (jumps.length) console.log(`\nPrice halved or doubled, open these before you go on:\n` + jumps.join('\n'))
