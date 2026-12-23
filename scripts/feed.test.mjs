import test from 'node:test'
import assert from 'node:assert/strict'
import { feed, short, taste } from '../lib/feed.mjs'
import { visit, KEY } from '../lib/visits.mjs'
import { photoDate, arrivals, since } from '../lib/listed.mjs'
import { ready } from '../lib/page.mjs'
import { read } from './common.mjs'

const DAY = 864e5, HOUR = 36e5
const shelf = (over = {}) => { const m = new Map(Object.entries(over)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) } }
const blocked = { getItem() { throw 0 }, setItem() { throw 0 }, removeItem() { throw 0 } }
const plus = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10)

// A made-up shop world: 600 gadgets nobody can date, then some new ones each week.
const CATS = ['wear', 'play', 'desk', 'camera', 'home', 'tools', 'travel', 'sound', 'read', 'care', 'kitchen', 'maker']
const START = '2027-01-04'
function world(perWeek) {
  const raw = []
  const add = (n, first, since) => raw.push({ id: `gadget-${n}`, name: `Brand${n % 23} Thing ${n}`, cat: CATS[(n * 7) % 12], first, since, q: 0, img: ['https://x.test/a.jpg'], kind: [`kind${n % 40}`], offers: [{ shop: `shop${n % 31}`, name: 'x', price: 100 + n, seen: first, url: 'https://x.test/' + n }] })
  for (let n = 0; n < 600; n++) add(n, START, undefined)
  let n = 600
  perWeek.forEach((many, w) => { for (let k = 0; k < many; k++) add(n++, plus(START, (w + 1) * 7), plus(START, (w + 1) * 7 - (k % 6))) })
  return (week) => { const day = plus(START, week * 7); return ready(structuredClone({ read: day, alias: {}, shops: [], items: raw.filter((i) => i.first <= day) })) }
}
const overlap = (a, b) => a.filter((x) => b.includes(x)).length
const top = (v, n = 40) => v.items.slice(0, n).map((i) => i.id)
const look = (v, n, t) => { for (const i of v.items.slice(0, n)) v.see(i.id, t); v.write() }

test('photo dates are read from the usual kinds of address', () => {
  for (const [u, d] of [
    ['https://a.bd/wp-content/uploads/2026/12/x-300x300.jpg', '2026-12'], ['https://cdn.a.bd/2025/11/19052127/x.webp', '2025-11'],
    ['https://a.bd/storage/product/xsmall-mitag-duo-2026-12-05-6b13bd9994e08.jpg', '2026-12-05'], ['https://a.bd/uploads/product/gallery/20260516908599910.png', '2026-05-16'],
    ['https://a.bd/x/HY300A_20260513_134210.jpg', '2026-05-13'], ['https://a.bd/p/1787817174153-x.webp', '2026-08-27'], ['https://a.bd/cdn/shop/files/x.jpg?v=1795323566', '2026-11-22'],
    ['https://a.bd/image/x-228x228.jpg', null], ['', null], [undefined, null],
  ]) assert.equal(photoDate(u), d, u)
})
test('old stock does not pass for new', () => {
  const o = (shop, first, up) => ({ shop, first, ...(up ? { up } : {}) })
  const base = Array.from({ length: 30 }, () => o('a', '2027-01-04'))
  const real = o('a', '2027-01-11'), old = o('a', '2027-01-11', '2025-03'), firstRead = Array.from({ length: 12 }, () => o('b', '2027-01-11'))
  const deep = Array.from({ length: 30 }, () => o('c', '2027-01-04')), more = Array.from({ length: 14 }, () => o('c', '2027-01-11'))
  const moved = Array.from({ length: 10 }, () => o('d', '2027-01-04', '2026-12'))
  const w = arrivals([...base, real, old, ...firstRead, ...deep, ...more, ...moved])
  assert.equal(w.get(base[0]), null); assert.equal(w.get(real), '2027-01-11') // really new
  assert.equal(w.get(old), '2025-03-15') // put up again with its old photo
  assert.equal(w.get(firstRead[0]), null) // a shop read for the first time
  assert.equal(w.get(more[0]), null) // the same shop, read further down
  assert.equal(w.get(moved[0]), null) // a shop that moved its site
  assert.equal(since([real, old], w), '2025-03-15') // merged with another listing: the oldest counts
  assert.equal(since([real, base[0], base[1]], w), null)
})
test('new gadgets lead, and fade without a cliff', () => {
  const at = world([20])
  const d = at(1), fresh = new Set(d.items.filter((i) => i.since).map((i) => i.id))
  const share = (days) => { const r = feed(d.items, { today: plus(d.read, days), seed: 's' }); return r.reduce((t, i, n) => t + (fresh.has(i.id) ? n : 0), 0) / fresh.size }
  const places = [0, 7, 14, 21, 28, 42, 70].map(share)
  assert.ok(overlap(feed(d.items, { today: d.read, seed: 's' }).slice(0, 24).map((i) => i.id), [...fresh]) >= 18)
  for (let n = 1; n < places.length; n++) assert.ok(places[n] > places[n - 1] * 0.95, places.join(' '))
  const jumps = Array.from({ length: 60 }, (_, n) => share(n + 1) - share(n))
  assert.ok(Math.max(...jumps) < 45, 'largest daily step ' + Math.max(...jumps))
})
test('a visit keeps its order, the next one does not', () => {
  const at = world([10, 10]), d = at(1), s = shelf(), t = Date.parse(d.read) + 9 * HOUR
  const a = visit(s, d, {}, t); look(a, 60, t)
  a.open(a.items[3].id, t)
  const again = visit(s, at(1), {}, t + 40 * 60e3)
  assert.deepEqual(top(again, 600), top(a, 600))
  const next = visit(s, at(1), {}, t + 9 * HOUR)
  assert.ok(overlap(top(next), top(a, 60)) <= 4, `${overlap(top(next), top(a, 60))} of 40 were seen in the visit before`)
})
test('six weeks of visits, also weeks with little new', () => {
  const plan = [25, 3, 0, 1, 30, 2], at = world(plan), s = shelf()
  let last = visit(s, at(0), {}, Date.parse(START) + 10 * HOUR); look(last, 50, Date.parse(START) + 10 * HOUR)
  assert.equal(last.fresh.size, 0)
  let seen = new Set(top(last, 50))
  plan.forEach((many, w) => {
    const d = at(w + 1), t = Date.parse(d.read) + 10 * HOUR, v = visit(s, d, {}, t)
    assert.equal(v.fresh.size, many, 'what is new since the last visit')
    const first = top(v, 50), fresh = overlap(first.slice(0, 30), [...v.fresh])
    assert.ok(fresh >= Math.min(many, 20) * 0.9, `week ${w + 1}: ${fresh} of ${many} new ones near the top`)
    assert.ok(first.filter((id) => seen.has(id)).length <= 5, `week ${w + 1}: repeats ${first.filter((id) => seen.has(id)).length}`)
    look(v, 50, t); for (const id of first) seen.add(id)
    last = v
  })
})
test('when everything was seen, the longest unseen come back first', () => {
  const at = world([]), s = shelf(), d = at(0); let t = Date.parse(START)
  for (let n = 0; n < 12; n++) { t += DAY; look(visit(s, d, {}, t), 50, t) }
  t += DAY
  const v = visit(s, d, {}, t), kept = JSON.parse(s.getItem(KEY)).seen
  const age = (id) => (kept[short(id)] ? t / DAY - kept[short(id)][1] : 99)
  const avg = (l) => l.reduce((a, id) => a + age(id), 0) / l.length
  assert.ok(avg(top(v, 60)) > avg(v.items.slice(-60).map((i) => i.id)))
})
test('likes lean the feed and do not narrow it', () => {
  const d = world([])(0), liked = d.items.filter((i) => i.cat === 'sound').slice(0, 8)
  const opened = Object.fromEntries(liked.map((i) => [i.id, d.read]))
  const count = (r) => r.slice(0, 48).filter((i) => i.cat === 'sound').length
  const plain = count(feed(d.items, { today: d.read, seed: 'z' })), leaning = count(feed(d.items, { today: d.read, seed: 'z', opened }))
  assert.ok(leaning > plain, `${plain} to ${leaning}`); assert.ok(leaning <= 18)
  assert.equal(taste(d.items, { opened: { [liked[0].id]: d.read } }, d.read)(liked[1]), 0) // one look is not a taste
})
test('no category, shop or kind fills the screen, on the real catalogue', () => {
  const d = ready(read('data/catalogue.json'))
  for (const seed of ['a', 'b', 'c', 'd']) {
    const r = feed(d.items, { today: d.read, seed }).slice(0, 200)
    for (let n = 0; n + 12 <= r.length; n++) {
      const w = r.slice(n, n + 12), most = (f) => Math.max(...Object.values(w.flatMap(f).reduce((o, k) => ({ ...o, [k]: (o[k] || 0) + 1 }), { none: 0 })))
      assert.ok(most((i) => [i.cat]) <= 5, `category at ${n}`); assert.ok(most((i) => i.kind || []) <= 3, `kind at ${n}`)
      assert.ok(most((i) => (i.offers.length === 1 ? [i.offers[0].shop] : [])) <= 4, `shop at ${n}`)
    }
  }
})
test('blocked storage, junk and odd clocks still give a feed', () => {
  const d = world([5])(1), t = Date.parse(d.read) + HOUR
  const a = visit(blocked, d, {}, t), b = visit(blocked, d, {}, t + 3 * HOUR)
  assert.equal(a.items.length, d.items.length); assert.deepEqual(top(a, 100), top(b, 100)); assert.equal(a.remembers(), false); a.see('gadget-1'); a.write()
  for (const junk of ['{', '[]', '{"v":1}', '{"v":1,"last":5,"start":1,"seen":{"zz":[1,2,3]},"open":{}}', 'null']) assert.equal(visit(shelf({ [KEY]: junk }), d, {}, t).items.length, d.items.length)
  assert.equal(visit(shelf(), d, {}, Date.parse('2020-01-01')).items.length, d.items.length)
  assert.equal(visit(shelf(), d, {}, Date.parse('2040-01-01')).items.length, d.items.length)
})
test('what is kept stays small, follows a new id and can be forgotten', () => {
  const d = ready(read('data/catalogue.json')), s = shelf(), t = Date.parse(d.read) + HOUR
  const v = visit(s, d, {}, t); look(v, 1e9, t); for (const i of d.items.slice(0, 300)) v.open(i.id, t)
  assert.ok(s.getItem(KEY).length < 60e3, `${s.getItem(KEY).length} letters`); assert.equal(v.remembers(), true)
  const old = d.items[0].id, items = d.items.map((i) => (i.id === old ? { ...i, id: 'renamed' } : i))
  const n = visit(s, { ...d, items, alias: { [old]: 'renamed' }, byId: new Map(items.map((i) => [i.id, i])) }, {}, t + 5 * DAY)
  assert.ok(n.items.findIndex((i) => i.id === 'renamed') >= 0)
  v.forget(); assert.equal(s.getItem(KEY), null); v.write(); assert.equal(s.getItem(KEY), null)
})
