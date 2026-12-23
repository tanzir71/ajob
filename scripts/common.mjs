import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const at = (f) => path.join(ROOT, f)
export const exists = (f) => fs.existsSync(at(f))
export const read = (f) => JSON.parse(fs.readFileSync(at(f), 'utf8'))
export const write = (f, v) => {
  fs.mkdirSync(path.dirname(at(f)), { recursive: true })
  fs.writeFileSync(at(f), JSON.stringify(v, null, 1) + '\n')
}
// One record per line keeps the weekly diff readable.
export const writeLines = (f, list) => fs.writeFileSync(at(f), '[\n' + list.map((x) => JSON.stringify(x)).join(',\n') + '\n]\n')

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date())
export function weekId(date = today()) {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7))
  const y = d.getUTCFullYear()
  return `${y}-W${String(Math.ceil(((d - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0')}`
}
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)

export const CATEGORIES = [
  ['wear', 'Wear'], ['play', 'Play'], ['desk', 'Desk'], ['camera', 'Camera'], ['home', 'Home'], ['tools', 'Tools'],
  ['travel', 'Travel'], ['sound', 'Sound'], ['read', 'Read'], ['care', 'Care'], ['kitchen', 'Kitchen'], ['maker', 'Make'],
]
