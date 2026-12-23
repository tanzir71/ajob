// Decides when offers from different shops are the same product.
// Strict on purpose: a missed match costs a comparison, a wrong one shows a false price.

const BRANDS = ['8bitdo','acefast','ajazz','akaso','aliexpress','amazon','anbernic','anker','apple','arzopa','asus','atuman','aula','ausek','awei','bambu','baseus','bebird','benq','blisbond','bluetti','boya','cheerlux','colmi','comica','creality','deerma','divoom','dji','doco','dreame','ecoflow','ecovacs','edifier','elegoo','elgato','emeet','ezviz','fantech','giiker','hithium','magcubic','memo','xo','feiyu','fifine','flipper','flydigi','fujifilm','gamesir','google','gopro','haylou','hidock','hoco','hohem','hollyland','hoto','huion','imilab','insta360','jbl','jisulife','joyroom','keychron','kindle','kobo','ldnio','marshall','maono','mchose','meta','mijia','miniware','mirabox','mova','narwal','nintendo','oclean','oraimo','ordro','orico','plaud','qcy','qualitell','rapoo','ray-ban','razer','remax','ridmi','ringconn','roborock','rode','rokid','samsung','shokz','showsee','sjcam','sonoff','sony','soundcore','switchbot','telesin','thunderobot','timekettle','timemore','tourbox','tp-link','tribit','tuya','ugreen','ulanzi','usams','valve','wacom','wiwu','xiaomi','xreal','xundd','yunmai','zhiyun']
const ALIAS = { rayban:'ray-ban', 'ray ban':'ray-ban', oculus:'meta', mi:'xiaomi', mijia:'xiaomi', youpin:'xiaomi', redmi:'xiaomi', eufy:'anker', soundcore:'anker', instax:'fujifilm', osmo:'dji', kindle:'amazon', echo:'amazon', airtag:'apple', homepod:'apple' }
// Words that change which product, or which bundle, is being sold.
const VARIANT = new Set('pro max plus ultra mini lite se air neo nano go flip ace luna flow avata mavic lito action pocket mobile halo spot dot show hub signature colorsoft scribe oasis paperwhite combo creator adventure essentials vlog standard motion advanced kit duo single twin set gen edition kids wired fly more fold slim boost smart2 band ring headliner active rs om clip gift hstn vanguard limited wayfarer skyler gamer turbo elite xl evo wide square maltese butterbear chrome youth sims bundle raybandisplay'.split(' '))
// Words that never tell two products apart.
const NOISE = new Set('the a an and with for of in on to by from bd price bangladesh original official new global version latest best buy tk smart portable wireless rechargeable handheld foldable cordless usb type-c typec type c bluetooth bt waterproof mini-size professional multifunctional multi functional device gadget color colour black white silver grey gray blue green red pink purple orange beige gold smartphone gimbal stabilizer camera action drone remote controller control screen headset vr all-in-one all one virtual reality system console gaming game speaker fan cooling cooler pump inflator air-pump microphone mic headphones headphone earphones ereader e-reader reader tablet wifi wi-fi uhd ultra-hd 4k 5k 8k 360 360° degree military grade waterproof warranty year months official intelligent digital led light bar computer monitor lamp high quality compact mah battery powered glasses sunglasses ai 3-axis axis 2024 2025 2026 2023 tracking 3d printer robot vacuum cleaner mop power station hd display touch lens dual flagship leica sunglass android pocket-size series version emulator emulators'.split(' '))

// What kind of thing it is. Two offers that name different kinds are never the same product.
const KINDS = [['drone',/\bdrone|quadcopter/],['gimbal',/gimbal|stabilizer/],['webcam',/webcam/],['photoprinter',/photo printer/],['printer3d',/3d printer/],['neckfan',/neck ?fan/],['deskfan',/(desk|table|tower|clip|floor|ceiling) ?fan/],['handfan',/hand ?held.*fan|fan.*hand ?held|pocket fan|turbo fan/],['lightbar',/light bar|screenbar/],['projector',/projector/],['ring',/smart ring/],['band',/smart band|wristband|\bband \d/],['watch',/watch/],['speaker',/speaker/],['earbuds',/earbuds|airpods|\btws\b/],['headphones',/headphones?\b/],['glasses',/glasses|sunglass/],['vr',/\bvr\b|virtual reality/],['power',/power station/],['powerbank',/power ?bank/],['bulb',/bulb/],['mic',/microphone|\bmic\b/],['pad',/gamepad|controller/],['keyboard',/keyboard/],['vacuum',/vacuum/],['humidifier',/humidifier|diffuser/],['lock',/\block\b|padlock/],['scale',/scale/],['doorbell',/doorbell/],['lint',/lint/],['pump',/pump|inflator/],['screwdriver',/screwdriver/],['massager',/massag/],['mosquito',/mosquito/]]
export function kinds(name) {
  const s = name.toLowerCase()
  return new Set(KINDS.filter(([, re]) => re.test(s)).map(([k]) => k))
}

export function clean(name) {
  return name.toLowerCase()
    .replace(/ray[\s-]?ban/g, 'ray-ban').replace(/\bray-ban (meta )?display\b/g, 'ray-ban meta raybandisplay').replace(/uitra/g, 'ultra')
    .replace(/[–—]/g, ' ').replace(/[“”"'’`™®″′]/g, '')
    .replace(/\(?\b(\d+)(st|nd|rd|th)[\s-]*gen(eration)?\b\)?/g, ' gen$1 ')
    .replace(/\bgen(eration)?[\s-]*(\d+)\b/g, ' gen$2 ')
    .replace(/\brc[\s-]?n?(\d)\b/g, (m) => ' ' + m.replace(/[\s-]/g, '') + ' ')
    .replace(/(\d)\s*(gb|tb|w|mah|inch|mm)\b/g, '$1$2')
    .replace(/(\d),(\d{3})/g, '$1$2')
    // Figures that describe a product without naming it: screen size, resolution, brightness, battery, counts.
    .replace(/\bbluetooth \d(\.\d)?\b|\bwi-?fi ?\d\b|\bandroid(?: os)? \d+(\.\d)?\b|\brk\d{4}\b/g, ' ')
    .replace(/\b(\d+)[\s-]*in[\s-]*(1|one)\b/g, (m, n) => (+n >= 10 ? ` ${n}in1 ` : ' ')).replace(/\b(ring )?size\s*[-:]?\s*\d+\b/g, ' ')
    .replace(/\b\d+x\d+p?\b|\b\d+(\.\d+)?[\s-]*(p|k|mp|m|g|rpm|hz|fps|ansi|lumens?|mm\/s|hours?|hrs?|min(ute|ite)?s?|inch(es)?|keys|lcd keys|speeds?|classic games|games|puzzles?|emulators|megapixels?|cm)\b/g, ' ')
    .replace(/\b\d\.\d(?= |$|\))/g, ' ')
    .replace(/\bfull hd\b|\bone pack\b|\b1[\s-]pack\b/g, ' ').replace(/\b(\d+)[\s-]pack\b/g, ' $1pack ')
    // Shops add mini to any small thing. It only counts where it is part of the name, as in Pro1 Mini.
    .replace(/\bmini(?= (?:[a-z]+ ){0,2}(?:hand ?held|projector|fan|led|speaker|keyboard|home theater)\b)/g, (m, at, all) => (/\b(pro\d*|\d) $/.test(all.slice(0, at)) ? m : ' '))
    .replace(/\bpro1 s\b/g, 'pro1s').replace(/\bc-m0/g, 'm0').replace(/\bdual-lens\b/g, 'dual lens')
    .replace(/[()\[\]/,;:+&|]/g, ' ')
    .replace(/\s+/g, ' ').trim()
}

export function parts(name) {
  const s = clean(name)
  const raw = s.replace(/osmo 360/, 'osmo osmo360').split(' ').filter(Boolean)
  let brand = ''
  for (const t of raw) {
    const b = ALIAS[t] || (BRANDS.includes(t) ? t : '')
    if (b) { brand = ALIAS[b] || b; break }
  }
  const model = new Set(), variant = new Set(), rest = new Set()
  for (let t of raw) {
    t = t.replace(/^[-.]+|[-.]+$/g, '')
    if (!t || t === brand || ALIAS[t] === brand) { if (t && VARIANT.has(t)) variant.add(t); continue }
    if (/^\d+(\.\d+)?(mm|w|inch|mah)$/.test(t)) continue
    if (/\d/.test(t) && !NOISE.has(t)) { model.add(t.replace(/-/g, '')); continue }
    if (VARIANT.has(t)) { variant.add(t); continue }
    if (!NOISE.has(t)) rest.add(t)
  }
  return { brand, model, variant, rest, kinds: kinds(name) }
}

const same = (a, b) => a.size === b.size && [...a].every((x) => b.has(x))

export function isSame(a, b) {
  if (a.brand !== b.brand) return false
  if (a.kinds.size && b.kinds.size && ![...a.kinds].some((k) => b.kinds.has(k))) return false
  // A long code such as MJDDLSD003QW is often left out by one shop, so it only has to agree when both give one.
  const code = (s) => new Set([...s].filter((t) => t.length >= 6 && /[a-z]/.test(t) && !/gb$/.test(t)))
  const ca = code(a.model), cb = code(b.model)
  const sa = new Set([...a.model].filter((t) => !ca.has(t))), sb = new Set([...b.model].filter((t) => !cb.has(t)))
  const codesAgree = [...ca].some((t) => cb.has(t))
  if (ca.size && cb.size && !codesAgree) return false
  if (!same(sa, sb) || !same(a.variant, b.variant)) return false
  const shared = [...a.rest].filter((t) => b.rest.has(t)).length
  // R02 or DT4 names a product by itself. A bare 4 or 5 does not.
  const strong = codesAgree || [...sa].some((t) => /[a-z]/.test(t) && /\d/.test(t) && !/(gb|tb)$/.test(t) && !/^gen\d$/.test(t) && !/^rcn?\d$/.test(t))
  if (strong) return a.brand ? true : ![...sa].some((t) => /dof$|^r3$/.test(t)) && (shared > 0 || !a.rest.size || !b.rest.size)
  if (!a.brand) return false
  if (!a.rest.size && !b.rest.size) return sa.size > 0 || a.variant.size > 0
  const union = new Set([...a.rest, ...b.rest]).size
  return shared >= 1 && shared / union >= (sa.size ? 0.34 : 0.6)
}
