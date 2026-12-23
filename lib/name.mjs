// A short, plain name from the names that the shops use.
const CUT = [/[\s_]*code\s*:.*$/i, /\s*[-–—|:]?\s*(best\s+)?price\s+in\s+(bangladesh|bd).*$/i, /\s+in\s+(bangladesh|bd)\b.*$/i, /\s*\((new upgraded|pre-?order|official|global)\)/gi, /\s*[-–]\s*any colou?r$/i, /\s*[-–—]\s*(black|white|grey|gray|blue|red|green|pink|silver|orange)$/i, /\s*\((black|white|grey|gray|blue|red|green|pink|silver|orange)\)$/i, /[.…]+$/]
const SMALL = new Set(['with', 'and', 'for', 'of', 'the', 'in', 'to', 'by', 'a'])
const KEEP = /\d|^(DJI|JBL|SJCAM|HOTO|BLUETTI|COLMI|AI|AR|VR|LED|LCD|USB|RC|SE|HD|UHD|RGB|TWS|OLED|QMK|HE|TMR|NFC|GPS|TSA|HDMI|UV|DIY|II|III|IV|XT|UPS|ANC|XLR|EVO|IR|TV|PC|MIC|GO|ROG|TCL|ANTA|SKG|AMS|IPS|PTZ|STEM|MCHOSE|AULA|EMEET|OBSBOT|TELESIN|BOYA|ORICO|ZTE|AOC|FPV|CNC|FDM|BMP|SKU|MP3|FM|AM|DAC|KVM|HEPA|EMS|BT|BLE|NS|XO|RS|OM|RØDE|RODE)$/
const FIXED = { jisulife: 'JisuLife', dji: 'DJI', jbl: 'JBL', ugreen: 'UGREEN', xiaomi: 'Xiaomi', bluetti: 'BLUETTI', ecoflow: 'EcoFlow', gopro: 'GoPro', colmi: 'Colmi', ajazz: 'Ajazz', ulanzi: 'Ulanzi', baseus: 'Baseus', '8bitdo': '8BitDo', hoco: 'Hoco', wiwu: 'WiWU', hoto: 'HOTO', anbernic: 'Anbernic', meta: 'Meta', 'ray-ban': 'Ray-Ban', insta360: 'Insta360', fantech: 'Fantech', gamesir: 'GameSir', acefast: 'Acefast', osmo: 'Osmo', maono: 'Maono', mi: 'Mi', pro: 'Pro', max: 'Max', plus: 'Plus', ultra: 'Ultra', mini: 'Mini' }

export function tidy(name) {
  let s = name.replace(/\s+/g, ' ').replace(/^best /i, '').replace(/\bUItra\b/g, 'Ultra').trim()
  for (const re of CUT) s = s.replace(re, '')
  if (s.length > 76) { // drop the sales talk after a dash or a comma, as long as a real name is left
    for (const re of [/^(.{18,76}?)\s+[–—|-]\s+.*$/, /^(.{18,76}?),\s.*$/, /^(.{18,76}?)\s+\(.*$/, /^(.{18,76}?)\s+(with|for)\s.*$/i]) { const m = s.match(re); if (m) { s = m[1]; break } }
  }
  if (s.length > 80) s = s.slice(0, 80).replace(/\s+\S*$/, '')
  const shout = s.split(' ').filter((w) => /^[A-Z]{4,}$/.test(w)).length >= 2
  s = s.split(' ').map((w, i) => {
    const low = w.toLowerCase()
    if (FIXED[low]) return FIXED[low]
    if (shout && /^[A-Z][A-Z'’-]+$/.test(w) && !KEEP.test(w)) return i && SMALL.has(low) ? low : w[0] + w.slice(1).toLowerCase()
    return w
  }).join(' ')
  return s.replace(/\s*[-–—,|]\s*$/, '').replace(/^[a-z]+(?= [a-z]+ )/, (w) => w[0].toUpperCase() + w.slice(1)).trim()
}
export function title(names) {
  const t = [...new Set(names.map(tidy))].sort((a, b) => a.length - b.length)
  // The middle length: the shortest often lacks the brand, the longest is an advert.
  return t[Math.floor((t.length - 1) / 2)]
}
export const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64).replace(/-$/, '') || 'gadget'
