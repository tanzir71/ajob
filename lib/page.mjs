// The page's logic without the page, so it can be tested.
export const PRICES = [['', 'Any price'], ['0-1000', 'Under ৳1,000'], ['1000-3000', '৳1,000 to 3,000'], ['3000-10000', '৳3,000 to 10,000'], ['10000-30000', '৳10,000 to 30,000'], ['30000-', 'Over ৳30,000']]
export const SORTS = [['', 'Mixed'], ['gap', 'Biggest price gap'], ['shops', 'Most shops'], ['low', 'Cheapest first'], ['high', 'Dearest first'], ['new', 'Newest first'], ['drop', 'Price went down']]

export const taka = (n) => '৳' + n.toLocaleString('en-US')
export const day = (s) => new Date(s + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export function ready(data) {
  const shops = new Map(data.shops.map((s) => [s.id, s]))
  for (const i of data.items) {
    i.priced = i.offers.filter((o) => o.price)
    // A price nobody can pay is not the lowest: shops that are out of stock only count when every shop is.
    const has = i.priced.filter((o) => o.stock !== 'out')
    i.live = has.length ? has : i.priced
    i.low = i.live[0]?.price ?? null
    i.high = i.live.at(-1)?.price ?? null
    i.gone = i.offers.every((o) => o.stock === 'out')
    i.drop = Math.max(0, ...i.priced.map((o) => (o.before && o.moved === data.read ? o.before - o.price : 0)))
    i.words = fold([i.name, i.cat, ...i.offers.flatMap((o) => [o.name, shops.get(o.shop)?.name])].join(' '))
  }
  return { ...data, shops, byId: new Map(data.items.map((i) => [i.id, i])) }
}
export const fold = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\u0980-\u09ff]+/g, ' ')

export function choose(items, { c, q, multi, price, sort } = {}) {
  let r = items
  if (c) r = r.filter((i) => i.cat === c)
  if (multi) r = r.filter((i) => i.offers.length > 1)
  if (price) {
    const [a, b] = price.split('-').map((x) => (x === '' ? Infinity : +x))
    r = r.filter((i) => i.low !== null && i.low >= a && i.low < b)
  }
  const words = fold(q || '').trim().split(' ').filter(Boolean)
  if (words.length) r = r.filter((i) => { const t = ' ' + i.words; return words.every((w) => t.includes(' ' + w) || (w.length > 2 && t.replaceAll(' ', '').includes(w))) })
  const by = {
    gap: (a, b) => (b.high - b.low) / (b.low || 1) - (a.high - a.low) / (a.low || 1),
    shops: (a, b) => b.offers.length - a.offers.length,
    low: (a, b) => (a.low ?? 1e12) - (b.low ?? 1e12),
    high: (a, b) => (b.low ?? -1) - (a.low ?? -1),
    new: (a, b) => (b.since || '').localeCompare(a.since || ''),
    drop: (a, b) => b.drop - a.drop,
  }[sort]
  if (sort === 'drop') r = r.filter((i) => i.drop > 0)
  if (sort === 'gap') r = r.filter((i) => i.high > i.low)
  return by ? [...r].sort(by) : r
}

// Where each shop's price sits between the lowest and the highest, in percent.
export function ticks(item) {
  const { low, high } = item
  return item.live.map((o) => (high > low ? Math.round(((o.price - low) / (high - low)) * 1000) / 10 : 0))
}

// Saves: { id: { on, price, name } }
export function mend(saved, data) {
  const out = {}
  for (const [id, v] of Object.entries(saved || {})) {
    if (!v || typeof v !== 'object') continue
    let to = id
    for (let n = 0; n < 5 && !data.byId.has(to) && data.alias[to]; n++) to = data.alias[to]
    if (/^[a-z0-9-]{1,80}$/.test(to)) out[to] = { on: String(v.on || '').slice(0, 10), price: Number(v.price) || null, name: String(v.name || to).slice(0, 160) }
  }
  return out
}
export function since(item, save) {
  if (!item.low || !save.price) return null
  const d = item.low - save.price
  return d < 0 ? { less: true, text: `${taka(-d)} less than when you saved it` } : d > 0 ? { less: false, text: `${taka(d)} more than when you saved it` } : { less: false, text: 'Same price as when you saved it' }
}
