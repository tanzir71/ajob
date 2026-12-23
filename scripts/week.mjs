// Keeps two runs from doing the same week. A push to main is the lock: only one claim can land.
//   node scripts/week.mjs status | claim <runner-label> | finish <runner-label>
// Exit codes: 0 go on, 1 failed, 3 this week is done, 4 another run holds it.
import { execFileSync } from 'node:child_process'
import { ROOT, read, write, exists, weekId, today, daysBetween } from './common.mjs'

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const [cmd = 'status', runner] = process.argv.slice(2)
const week = weekId(), file = `data/weeks/${week}.json`
const now = () => new Date().toISOString().replace(/\.\d+Z/, 'Z')
const HOLD = 24 * 3600e3

function state() {
  if (!exists(file)) return { code: 0, text: `${week} is open` }
  const w = read(file)
  if (w.status === 'done') return { code: 3, text: `${week} is already done by ${w.by} on ${w.finishedAt}` }
  if (w.by === runner) return { code: 0, text: `${week} is yours` }
  if (Date.now() - Date.parse(w.startedAt) > HOLD) return { code: 0, text: `${week} was claimed by ${w.by} over a day ago and can be taken over` }
  return { code: 4, text: `${week} is held by ${w.by} since ${w.startedAt}` }
}
if (cmd !== 'status' && !runner) { console.error('Give a runner label'); process.exit(1) }
if (cmd === 'claim') {
  if (git('status', '--porcelain')) { console.error('Commit or drop local changes first'); process.exit(1) }
  for (let i = 0; i < 4; i++) {
    git('pull', '--ff-only', 'origin', 'main')
    const s = state()
    if (s.code || (exists(file) && read(file).by === runner)) { console.log(s.text); process.exit(s.code) }
    write(file, { week, status: 'claimed', by: runner, startedAt: now() })
    git('add', file); git('commit', '-m', `Claim ${week}`)
    try { git('push', 'origin', 'HEAD:main'); console.log(`${week} claimed`); process.exit(0) } catch { git('reset', '--hard', 'HEAD~1') }
  }
  console.error('Could not claim the week'); process.exit(1)
}
if (cmd === 'finish') {
  const w = exists(file) ? read(file) : null
  if (w?.by !== runner || w.status !== 'claimed') { console.error(`${week} is not claimed by ${runner}`); process.exit(1) }
  const c = read('data/catalogue.json'), offers = read('data/offers.json'), date = c.read
  const seen = offers.filter((o) => o.seen === date)
  const sum = {
    read: date, shops: new Set(seen.map((o) => o.shop)).size, prices: seen.length, gadgets: c.items.length,
    new: c.items.filter((i) => i.first === date).length, justOnSale: c.items.filter((i) => i.since && daysBetween(i.since, date) <= 14).length, inSeveralShops: c.items.filter((i) => i.offers.length > 1).length,
    cheaper: seen.filter((o) => o.hist?.length > 1 && o.hist.at(-1)[0] === date && o.hist.at(-1)[1] < o.hist.at(-2)[1]).length,
    dearer: seen.filter((o) => o.hist?.length > 1 && o.hist.at(-1)[0] === date && o.hist.at(-1)[1] > o.hist.at(-2)[1]).length,
  }
  write('data/last-good.json', { read: date, gadgets: c.items.length })
  write(file, { ...w, status: 'done', finishedAt: now(), ...sum })
  console.log(`${week} marked done`, sum, 'Commit it together with the data.')
} else { const s = state(); console.log(s.text); process.exit(s.code) }
