import test from 'node:test'
import assert from 'node:assert/strict'
import { parts, isSame } from '../lib/match.mjs'
import { tidy, slug } from '../lib/name.mjs'
import { ready, choose, ticks, mend, since } from '../lib/page.mjs'
import { read, weekId } from './common.mjs'

const same = (a, b) => isSame(parts(a), parts(b))

test('one product under several names is matched', () => {
  for (const [a, b] of [
    ['Colmi R02 Smart Ring', 'COLMI R02 Smart Ring Military Grade'],
    ['Ray-Ban RW4012 Meta Wayfarer Ai Glasses (Gen 2)', 'RAY-BAN META WAYFARER - GEN 2'],
    ['Meta Quest 3s 128GB AIO VR Headset', 'Meta Quest 3S 128GB All-in-One VR Headset'],
    ['DJI Flip Fly More Combo Drone RC 2', 'DJI Flip Drone (RC 2 with Fly More Combo)'],
    ['Osmo Mobile 7P', 'DJI Osmo Mobile 7P Smartphone Gimbal'],
    ['Hoco DT4 Smart Full Autofocus Projector 1280x720p 190ANSI', 'Hoco DT4 Smart Autofocus Android Projector'],
    ['Hoco HP65 Ear Cleaning Tool with Camera', 'Hoco HP65 Smart Ear Cleaner with HD Camera and App Control'],
    ['COLMI R12 Smart Ring', 'COLMI R12 Smart Ring with Display Screen and Touch – Black (Ring Size – 9)'],
    ['Jisulife Life10S Mini Handheld Fan', 'JisuLife Handheld Fan Life10S – 5000mAh Battery Portable Fan'],
    ['DJI Mini 5 Pro Fly More Combo Plus with RC 2', 'DJI Mini 5 Pro Fly More Combo Plus With RC2 (52 Minite)'],
  ]) assert.ok(same(a, b), `${a} / ${b}`)
})
test('near neighbours are kept apart', () => {
  for (const [a, b] of [
    ['Ray-Ban Meta Wayfarer Gen 2', 'Ray-Ban Meta Wayfarer'], ['Meta Quest 3 512GB', 'Meta Quest 3S 512GB'],
    ['Meta Quest 3s 128GB', 'Meta Quest 3s 256GB'], ['DJI Mini 3 Drone', 'DJI RS 3 Mini Gimbal Stabilizer'],
    ['DJI Osmo Mobile 7', 'DJI Osmo Mobile 7P'], ['Colmi R02 Smart Ring', 'Colmi R12 Smart Ring'],
    ['JisuLife Life4 Neck Fan', 'JisuLife Handheld Fan Life4'], ['Bambu Lab A1 3D Printer', 'Bambu Lab A1 Combo 3D Printer'],
    ['Xiaomi 1S Portable Photo Printer', 'Xiaomi Mijia Monitor Light Bar 1S'], ['JBL Go 4 Speaker', 'JBL Charge 4 Speaker'],
    ['EcoFlow RIVER 2 Power Station', 'EcoFlow RIVER 2 Max Power Station'], ['Arduino Uno R3 Learner Kit', 'Arduino Uno R3 Starter Kit'],
    ['XIAOMI Mijia 24 in 1 Multi-Purpose Precision Screwdriver', 'Xiaomi Electric Precision Screwdriver'],
    ['JisuLife Handheld Fan Pro1 Mini', 'JisuLife Handheld Fan Pro1'], ['Apple AirTag 2nd Gen - 4 Pack', 'Apple AirTag 2nd Gen (1 Pack)'],
    ['GoPro HERO11 Black', 'GoPro HERO11 Black Mini'], ['JisuLife Life9 Maltese Series Handheld Fan', 'JisuLife Handheld Fan Life9'],
  ]) assert.ok(!same(a, b), `${a} / ${b}`)
})
test('names lose the sales talk', () => {
  assert.equal(tidy('JISULIFE Neck Fan Price in Bangladesh'), 'JisuLife Neck Fan')
  assert.ok(tidy('A'.repeat(20) + ' gadget - ' + 'with many words '.repeat(12)).length <= 80)
  assert.equal(slug('8BitDo Retro – C64 Edition'), '8bitdo-retro-c64-edition')
})
test('weeks', () => { assert.equal(weekId('2026-12-23'), '2026-W52'); assert.equal(weekId('2027-01-03'), '2026-W53'); assert.equal(weekId('2027-01-04'), '2027-W01') })

const data = ready(read('data/catalogue.json'))
test('filters and orders', () => {
  const all = data.items
  assert.ok(choose(all, { c: 'wear' }).every((i) => i.cat === 'wear'))
  assert.ok(choose(all, { multi: '1' }).every((i) => i.offers.length > 1))
  assert.ok(choose(all, { price: '1000-3000' }).every((i) => i.low >= 1000 && i.low < 3000))
  assert.ok(choose(all, { price: '30000-' }).length > 0)
  const low = choose(all, { sort: 'low' }).filter((i) => i.low).map((i) => i.low)
  assert.deepEqual(low, [...low].sort((a, b) => a - b))
  assert.ok(choose(all, { q: 'colmi ring' }).some((i) => /colmi/i.test(i.name)))
  assert.ok(choose(all, { q: 'quest3s' }).length > 0)
  assert.equal(choose(all, { q: 'zzzzqq' }).length, 0)
  assert.ok(choose(all, { q: 'star tech' }).some((i) => i.offers.some((o) => o.shop === 'startech')))
})
test('price marks run from 0 to 100', () => {
  for (const i of data.items) { const t = ticks(i); if (i.high > i.low) { assert.equal(t[0], 0); assert.equal(t.at(-1), 100) } }
})
test('saves survive a new id and refuse junk', () => {
  const id = data.items[0].id
  const d = { ...data, alias: { 'old-id': id } }
  const s = mend({ 'old-id': { price: 5000, name: 'x' }, '<b>': { price: 1 }, z: 'no' }, d)
  assert.deepEqual(Object.keys(s), [id])
  assert.equal(since({ low: 4000 }, { price: 5000 }).text, '৳1,000 less than when you saved it')
})
