// What this browser remembers about its visitor: which gadgets were on screen, which were opened, and when.
// It never leaves the browser. `store` is localStorage, or anything with getItem, setItem and removeItem.
import { feed, short, dayNumber, DAY } from './feed.mjs'

export const KEY = 'ajob.visits'
const PAUSE = 60 * 60e3 // an hour without a sign of life ends a visit
const dateOf = (n) => new Date(n * DAY).toISOString().slice(0, 10)

function load(store) {
  try {
    const s = JSON.parse(store.getItem(KEY) || 'null')
    if (s?.v === 1 && s.last > 0 && s.seen && typeof s.seen === 'object' && s.open && typeof s.open === 'object') return s
  } catch { /* blocked, or not ours */ }
  return null
}

// data: the ready catalogue. saved: what the Saved page holds. Returns the order for this visit and a few ways to add to it.
export function visit(store, data, saved, now = Date.now()) {
  let works = true
  try { store.setItem(KEY + '.try', '1'); store.removeItem(KEY + '.try') } catch { works = false }
  // A clock that runs behind the last scan, or far ahead of it, should not decide what is new.
  const clock = Math.min(Math.max(now, Date.parse(data.read)), Date.parse(data.read) + 60 * DAY)
  const today = dateOf(dayNumber(clock))
  const ids = new Map(data.items.map((i) => [short(i.id), i.id]))
  for (const [old, id] of Object.entries(data.alias)) if (data.byId.has(id) && !ids.has(short(old))) ids.set(short(old), id)

  let s = works ? load(store) : null
  const same = s && now - s.last < PAUSE && now >= s.start
  if (!same) {
    s = {
      v: 1, n: (s?.n || 0) + 1, start: now, last: now, read: data.read,
      ...(s ? { was: { read: s.read, on: dateOf(dayNumber(s.last)) } } : {}), seen: s?.seen || {}, open: s?.open || {},
    }
    // Forget what is no longer sold, and what was seen long ago.
    for (const k of Object.keys(s.seen)) if (!ids.has(k) || dayNumber(now) - s.seen[k][1] > 240) delete s.seen[k]
    for (const k of Object.keys(s.open)) if (!ids.has(k) || dayNumber(now) - s.open[k] > 240) delete s.open[k]
  }

  const rank = () => {
    const seen = {}, opened = {}, kept = {}
    for (const [k, [n, d]] of Object.entries(s.seen)) seen[ids.get(k)] = { n, on: dateOf(d) }
    for (const [k, d] of Object.entries(s.open)) opened[ids.get(k)] = dateOf(d)
    for (const [k, v] of Object.entries(saved)) kept[k] = v.on || today
    return feed(data.items, { today, seed: s.n > 1 ? String(s.start) : today, seen, opened, saved: kept })
  }
  // One visit keeps one order, also after a reload. A new weekly reading in between starts a new one.
  let items
  if (same && s.order && s.read === data.read) {
    const at = new Map(s.order.match(/.{6}/g)?.map((k, n) => [ids.get(k), n]))
    items = [...data.items].sort((a, b) => (at.get(a.id) ?? 1e6) - (at.get(b.id) ?? 1e6))
  } else {
    if (same) s.read = data.read
    items = rank()
    s.order = items.map((i) => short(i.id)).join('')
  }
  const write = () => {
    if (!works) return
    // Another tab may have written since: keep what it saw.
    const other = load(store)
    if (other?.start === s.start) {
      for (const [k, v] of Object.entries(other.seen)) if (!s.seen[k] || v[2] > s.seen[k][2]) s.seen[k] = v
      s.open = { ...other.open, ...s.open }
    }
    try { store.setItem(KEY, JSON.stringify(s)) } catch { works = false }
  }
  write()

  const fresh = s.was ? new Set(data.items.filter((i) => i.since && i.first > s.was.read && (Date.parse(i.first) - Date.parse(i.since)) / DAY <= 45).map((i) => i.id)) : new Set()
  return {
    items, fresh, since: s.was?.on || null, today,
    remembers: () => works && Object.keys(s.seen).length > 0,
    gap: (t = Date.now()) => t - s.last,
    see(id, t = Date.now()) {
      const k = short(id), v = s.seen[k]
      s.last = t
      if (v?.[2] === s.n) return false
      s.seen[k] = [(v?.[0] || 0) + 1, dayNumber(t), s.n]
      return true
    },
    open(id, t = Date.now()) { s.last = t; s.open[short(id)] = dayNumber(t); write() },
    alive(t = Date.now()) { s.last = t; write() },
    write,
    forget() { try { store.removeItem(KEY) } catch { /* nothing kept */ } works = false },
  }
}
