import { PRICES, SORTS, taka, day, ready, choose, ticks, mend, since } from './lib/page.mjs?v=4'
import { visit } from './lib/visits.mjs?v=1'

const CATS = [['', 'Everything'], ['wear', 'Wear'], ['play', 'Play'], ['desk', 'Desk'], ['camera', 'Camera'], ['home', 'Home'], ['tools', 'Tools'], ['travel', 'Travel'], ['sound', 'Sound'], ['read', 'Read'], ['care', 'Care'], ['kitchen', 'Kitchen'], ['maker', 'Make']]
const MORE = { wear: 'More to wear', play: 'More to play with', desk: 'More for the desk', camera: 'More for the camera', home: 'More for the home', tools: 'More tools', travel: 'More for the road', sound: 'More for listening', read: 'More for reading and writing', care: 'More for body care', kitchen: 'More for the kitchen', maker: 'More to make and build' }
const REPO = 'https://github.com/tanzir71/ajob'
const $ = (s, r = document) => r.querySelector(s)
const main = $('#main'), live = $('.live'), box = $('.search input')
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const icon = {
  save: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M4 2.5h8a.8.8 0 0 1 .8.8v10.2L8 10.4l-4.8 3.1V3.3A.8.8 0 0 1 4 2.5Z"/></svg>',
  down: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="m4.5 6.5 3.5 3.5 3.5-3.5"/></svg>',
  out: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M6 4h6v6M12 4l-7.500 7.500"/></svg>',
  shut: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="m4 4 8 8M12 4l-8 8"/></svg>',
  back: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M9.500 4 5.500 8l4 4"/></svg>',
}
let data, saved = {}, wall = null, me = null

/* ---------- saves, kept in this browser only ---------- */
const KEY = 'ajob.saved'
function loadSaves() { try { saved = mend(JSON.parse(localStorage.getItem(KEY) || '{}'), data) } catch { saved = {} } }
function keepSaves() {
  try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch { say('This browser does not let the page keep saves') }
  count()
}
function count() { const n = Object.keys(saved).length; $('.saved-link .count').textContent = n || ''; $('.saved-link').setAttribute('aria-label', n ? `Saved, ${n}` : 'Saved') }
function toggle(id) {
  const i = data.byId.get(id)
  if (saved[id]) { delete saved[id]; say('Removed from saved') } else if (i) { saved[id] = { on: data.read, price: i.low, name: i.name }; say(`Saved ${i.name}`) }
  keepSaves()
  for (const b of document.querySelectorAll('[data-save]')) if (b.dataset.save === id) mark(b)
}
function mark(b) {
  const on = !!saved[b.dataset.save]
  b.setAttribute('aria-pressed', on)
  if (b.classList.contains('btn')) b.lastChild.textContent = on ? 'Saved' : 'Save'
}
const say = (t) => { live.textContent = ''; requestAnimationFrame(() => { live.textContent = t }) }

/* ---------- address: everything on screen has a link ---------- */
const here = () => Object.fromEntries(new URLSearchParams(location.search))
const link = (o) => { const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v)); const s = p.toString(); return s ? '?' + s : './' }
const places = new Map() // how far down each page was, kept for this tab so that a reload holds its place
try { for (const [k, v] of JSON.parse(sessionStorage.getItem('ajob.places') || '[]')) places.set(k, v) } catch { /* no storage */ }
const keepPlaces = () => { try { sessionStorage.setItem('ajob.places', JSON.stringify([...places].slice(-20))) } catch { /* no storage */ } }
function remember() { places.delete(location.search); places.set(location.search, { y: scrollY, n: wall?.shown || 0 }) }
function go(url, replace) {
  remember()
  history[replace ? 'replaceState' : 'pushState']({}, '', url)
  render(!replace)
}

/* ---------- pieces ---------- */
const shopName = (id) => data.shops.get(id)?.name || id
const photo = (i, big) => i.img?.length
  ? `<img src="${esc(i.img[0])}" ${i.img[1] ? `data-next="${esc(i.img.slice(1).join(' '))}"` : ''} alt="" ${big ? '' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer">`
  : '<span class="none">No photo from the shop</span>'
const price = (i) => i.low ? taka(i.low) : 'Ask the shop'
function tile(i, note) {
  const n = i.offers.length
  const el = document.createElement('article')
  el.dataset.id = i.id
  el.className = `tile${n >= 4 ? ' shops-4' : n >= 2 ? ' shops-2' : ''}`
  el.innerHTML = `<a href="${esc(link({ g: i.id }))}" data-go><span class="photo">${photo(i)}</span>${me?.fresh.has(i.id) ? '<span class="new">New</span>' : ''}
    <span class="about"><span class="name">${esc(i.name)}</span>
    <span class="cost"><b>${price(i)}</b><span>${i.gone ? 'Out of stock' : n > 1 ? `${n} shops` : esc(shopName(i.offers[0].shop))}</span></span>
    ${i.high > i.low ? `<span class="strip" aria-hidden="true">${ticks(i).map((t) => `<i style="left:${t}%"></i>`).join('')}</span>` : ''}</span></a>
    ${note || ''}<button class="keep" data-save="${esc(i.id)}" aria-pressed="${!!saved[i.id]}" aria-label="Save ${esc(i.name)}">${icon.save}</button>`
  return el
}

/* ---------- what has been on screen: more than half of a tile, for a second ---------- */
const waiting = new Map()
let writing
const look = 'IntersectionObserver' in window && new IntersectionObserver((list) => {
  for (const e of list) {
    const id = e.target.dataset.id
    clearTimeout(waiting.get(id)); waiting.delete(id)
    if (e.isIntersecting) waiting.set(id, setTimeout(() => {
      waiting.delete(id); look.unobserve(e.target)
      if (document.hidden || !e.target.isConnected) return
      if (me?.see(id)) { clearTimeout(writing); writing = setTimeout(() => me.write(), 1500) }
    }, 1000))
  }
}, { threshold: 0.6 })

/* ---------- the wall: tiles keep their reading order, only their place is worked out ---------- */
function makeWall(items, { intro, note, min = 0, watch = false } = {}) {
  const el = document.createElement('div')
  el.className = 'wall'
  const w = { el, shown: 0, heights: [], cols: 0 }
  const place = (from = 0) => {
    const width = el.clientWidth
    if (!width) return
    const gap = innerWidth <= 720 ? 12 : 16
    const cols = width >= 1180 ? 5 : width >= 900 ? 4 : width >= 640 ? 3 : 2
    const cw = (width - gap * (cols - 1)) / cols
    if (!from || cols !== w.cols) { w.heights = Array(cols).fill(0); w.cols = cols; from = 0 }
    const kids = [...el.children].slice(from)
    for (const k of kids) k.style.width = (k.classList.contains('intro') && cols === 2 ? width : cw) + 'px'
    const hs = kids.map((k) => k.offsetHeight)
    kids.forEach((k, n) => {
      if (k.classList.contains('intro') && cols === 2) { k.style.transform = 'none'; w.heights = [hs[n] + 4, hs[n] + 4]; return }
      const c = w.heights.indexOf(Math.min(...w.heights))
      k.style.transform = `translate(${c * (cw + gap)}px, ${w.heights[c]}px)`
      w.heights[c] += hs[n] + gap
    })
    el.style.height = Math.max(...w.heights, 0) + 'px'
  }
  const add = (n) => {
    const from = el.children.length
    for (const i of items.slice(w.shown, w.shown + n)) { const t = tile(i, note?.(i)); el.append(t); if (watch && look) look.observe(t) }
    w.shown = Math.min(items.length, w.shown + n)
    place(from)
  }
  w.start = () => {
    if (intro) el.append(intro)
    add(Math.max(60, min))
    let last = el.clientWidth
    w.sizes = new ResizeObserver(() => { if (el.clientWidth !== last) { last = el.clientWidth; place() } })
    w.sizes.observe(el)
    document.fonts?.ready.then(() => el.isConnected && place())
    w.scroll = () => { if (w.shown < items.length && el.getBoundingClientRect().bottom < innerHeight * 2.5) add(40) }
    addEventListener('scroll', w.scroll, { passive: true })
    w.scroll()
  }
  w.stop = () => { w.sizes?.disconnect(); removeEventListener('scroll', w.scroll) }
  return w
}

/* ---------- pages ---------- */
const pick = (name, label, list, now) => `<label class="pick"><select name="${name}" aria-label="${label}">${list.map(([v, t]) => `<option value="${v}"${v === (now || '') ? ' selected' : ''}>${t}</option>`).join('')}</select>${icon.down}</label>`

function discover(s) {
  // The visitor's own order is for looking around. A search or a chosen order stays as asked.
  const items = choose(s.q || s.sort ? data.items : me.items, s)
  const narrowed = s.c || s.q || s.multi || s.price || s.sort
  const cat = CATS.find(([id]) => id === s.c)?.[1]
  main.innerHTML = `<div class="filters"><nav class="cats" aria-label="Kinds of gadgets">${CATS.map(([id, t]) => `<a href="${esc(link({ ...s, c: id }))}" data-go${id === (s.c || '') ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
    <div class="tune"><label class="check"><input type="checkbox" name="multi"${s.multi ? ' checked' : ''}>In several shops</label>${pick('price', 'Price', PRICES, s.price)}${pick('sort', 'Order', SORTS, s.sort)}</div></div>
    ${narrowed ? `<p class="found"><span>${items.length.toLocaleString('en-US')} ${items.length === 1 ? 'gadget' : 'gadgets'}${s.c && cat ? ` in ${cat}` : ''}${s.q ? ` for “${esc(s.q)}”` : ''}</span><button class="plain" data-clear>Show everything</button></p>` : '<h2 class="live">Gadgets</h2>'}`
  const row = $('.cats'), on = $('[aria-current]', row)
  if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2
  watchFilters(s, items.length)
  if (!items.length) {
    main.insertAdjacentHTML('beforeend', `<p class="wait">${s.sort === 'drop' ? 'No price went down in the last reading.' : 'No gadget fits that. Try fewer words or another price.'}</p>`)
    return
  }
  let intro
  if (!narrowed) {
    intro = document.createElement('div')
    intro.className = 'intro'
    intro.innerHTML = `<h1>Unusual gadgets sold in Bangladesh, and what each shop asks for them.</h1><p class="small">Prices read every week, last on ${day(data.read)}${me.fresh.size ? `<br><a href="?sort=new" data-go>${me.fresh.size} new since ${day(me.since).replace(/ \d{4}$/, '')}</a>` : ''}</p>`
  }
  wall = makeWall(items, { intro, min: places.get(location.search)?.n, watch: true })
  main.append(wall.el)
  wall.start()
  if (narrowed) say(`${items.length} ${items.length === 1 ? 'gadget' : 'gadgets'}`)
}

/* ---------- the filter button: there once the page's own filters have scrolled away ---------- */
const fab = $('.fab'), panel = $('.panel')
const TUNES = ['c', 'price', 'sort', 'multi']
let eye, touched = false
function watchFilters(s, found) {
  const n = TUNES.filter((k) => s[k]).length
  $('.n', fab).textContent = n || ''
  fab.setAttribute('aria-label', n ? `Filters, ${n} on` : 'Filters')
  eye?.disconnect()
  eye = new IntersectionObserver(([e]) => fab.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0))
  eye.observe($('.filters'))
  for (const a of panel.querySelectorAll('.kinds button')) a.setAttribute('aria-pressed', a.value === (s.c || ''))
  for (const k of ['price', 'sort']) { const e = panel.querySelector(`[name=${k}]`); e.value = s[k] || ''; e.classList.toggle('set', !!s[k]) }
  panel.querySelector('[name=multi]').checked = !!s.multi
  $('[data-reset]', panel).hidden = !n
  $('.show', panel).textContent = found ? `Show ${found.toLocaleString('en-US')} ${found === 1 ? 'gadget' : 'gadgets'}` : 'No gadget fits that'
}
function noFilters() { eye?.disconnect(); fab.classList.remove('on'); if (panel.open) panel.close() }
// One visit to the panel is one step back, however many filters change in it.
function tune(o) { go(link({ ...here(), ...o }), touched); touched = true; scrollTo(0, 0) }
$('.kinds', panel).innerHTML = CATS.map(([id, t]) => `<button type="button" value="${id}">${t}</button>`).join('')
$('.lines', panel).innerHTML = `<label><span>Price</span>${pick('price', 'Price', PRICES).replace(/^<label|label>$/g, (t) => t.replace('label', 'span'))}</label>
  <label><span>Order</span>${pick('sort', 'Order', SORTS).replace(/^<label|label>$/g, (t) => t.replace('label', 'span'))}</label>
  <label class="check"><span>In several shops</span><input type="checkbox" name="multi"></label>`
$('[data-shut]', panel).innerHTML = icon.shut
fab.addEventListener('click', () => { touched = false; panel.showModal(); $('.show', panel).focus({ preventScroll: true }) })
panel.addEventListener('click', (e) => {
  if (e.target === panel || e.target.closest('[data-shut]')) panel.close()
  const k = e.target.closest('.kinds button')
  if (k) tune({ c: k.value })
  if (e.target.closest('[data-reset]')) { tune({ c: '', price: '', sort: '', multi: '' }); $('.show', panel).focus() }
})
panel.addEventListener('change', (e) => { e.stopPropagation(); tune({ [e.target.name]: e.target.type === 'checkbox' ? (e.target.checked ? '1' : '') : e.target.value }) })
panel.addEventListener('close', () => { if (touched) main.focus({ preventScroll: true }) })

const stock = (o) => o.stock === 'in' ? 'In stock' : o.stock === 'out' ? 'Out of stock' : 'Stock not shown'
function gadget(i) {
  me.open(i.id)
  const shops = i.offers.length, gap = i.high - i.low
  const cheapest = i.live.filter((o) => o.price === i.low)
  const at = cheapest.length === 1 ? shopName(cheapest[0].shop) : cheapest.length === 2 ? cheapest.map((o) => shopName(o.shop)).join(' and ') : `${cheapest.length} shops`
  const line = !i.priced.length ? 'No shop shows a price. Open one to ask.'
    : i.gone ? (shops === 1 ? 'Out of stock in the only shop we found it in.' : 'Out of stock in every shop.')
      : i.live.length === 1 ? (shops === 1 ? 'The only shop we found it in.' : i.priced.length === 1 ? 'The only shop that shows a price.' : 'The only shop with a price that is not out of stock.')
        : gap ? `Lowest of ${i.live.length} prices. The highest is ${taka(gap)} more.` : `The same price in ${i.live.length} shops.`
  const issue = `${REPO}/issues/new?title=${encodeURIComponent('Wrong match: ' + i.name)}&body=${encodeURIComponent(`${i.name}\n${location.href}\n\nWhich shop's product is different?\n`)}`
  main.innerHTML = `<a class="back" href="./" data-back>${icon.back}All gadgets</a>
  <article class="gadget"><div class="big">${photo(i, true)}</div><div class="facts">
    <div><a class="quiet" href="${link({ c: i.cat })}" data-go>${CATS.find(([c]) => c === i.cat)[1]}</a><h1 class="title">${esc(i.name)}</h1></div>
    <div><p class="lowest">${i.low ? `${taka(i.low)} at ${esc(at)}` : 'Ask the shop'}</p><p class="quiet">${line}</p></div>
    <div class="acts"><button class="btn" data-save="${esc(i.id)}" aria-pressed="${!!saved[i.id]}">${icon.save}<span>${saved[i.id] ? 'Saved' : 'Save'}</span></button><button class="btn" data-copy>Copy link</button></div>
    <ul class="rows" aria-label="Shops that sell it">${i.offers.map((o) => {
      const off = !i.live.includes(o)
      const more = o.price && o.price - i.low
      const old = o.seen < data.read ? `, read ${day(o.seen)}` : ''
      const note = off || i.live.length < 2 ? '' : more ? `${taka(more)} more` : 'Lowest'
      const was = o.before && o.moved === data.read ? `${taka(Math.abs(o.before - o.price))} ${o.before > o.price ? 'less' : 'more'} than last time` : ''
      return `<li${off && o.stock === 'out' ? ' class="off"' : i.live.length > 1 && o.price === i.low ? ' class="cheap"' : ''}><a href="${esc(o.url)}" target="_blank" rel="noopener nofollow"><span><strong>${esc(shopName(o.shop))}</strong><span class="small listed" title="${esc(o.name)}">${esc(o.name)}</span></span>
        <span class="small stock">${stock(o)}${old}</span>
        <span class="ask">${o.price ? `<b>${taka(o.price)}${o.max ? ' and up' : ''}</b>` : '<span class="quiet">No price</span>'}${note ? `<span class="small${more ? '' : ' least'}">${note}</span>` : ''}${was ? `<span class="small">${was}</span>` : ''}</span>
        <span class="go"><span>Open shop</span>${icon.out}</span></a></li>`
    }).join('')}</ul>
    <p class="small">Read from the shops on ${day(i.offers.reduce((m, o) => (o.seen > m ? o.seen : m), ''))}. Prices and stock change, so check the shop's page before you pay.${shops > 1 ? ` Shops name things their own way: <a href="${esc(issue)}" target="_blank" rel="noopener" style="text-decoration:underline;text-underline-offset:3px">tell us if one of these is a different product</a>.` : ''}</p>
  </div></article>`
  for (const b of main.querySelectorAll('.btn[data-save]')) mark(b)
  // Same brand first, then others of the same kind that have a photo.
  const brand = i.name.split(' ')[0].toLowerCase()
  const near = me.items.filter((x) => x !== i && x.cat === i.cat && x.img)
  const like = [...near.filter((x) => x.name.toLowerCase().startsWith(brand + ' ')).slice(0, 8), ...near].filter((x, n, a) => a.indexOf(x) === n).slice(0, 20)
  if (like.length) {
    const more = document.createElement('section')
    more.className = 'more'
    more.innerHTML = `<h2>${MORE[i.cat]}</h2>`
    wall = makeWall(like, {})
    more.append(wall.el)
    main.append(more)
    wall.start()
  }
}

function savedPage() {
  const ids = Object.keys(saved)
  const items = ids.map((id) => data.byId.get(id)).filter(Boolean)
  const gone = ids.filter((id) => !data.byId.has(id))
  const sum = items.reduce((t, i) => t + (i.low || 0), 0)
  main.innerHTML = `<div class="head"><div><h1 class="title">${ids.length ? `${ids.length} saved ${ids.length === 1 ? 'gadget' : 'gadgets'}` : 'Nothing saved yet'}</h1>
    <p>${ids.length ? `${sum ? `${taka(sum)} if you bought each at its lowest price. ` : ''}Kept in this browser only.` : 'Press the bookmark on a gadget to keep it here. Saves stay in this browser only, with no account.'}</p></div>
    <div class="acts">${ids.length ? '<button class="btn" data-file-out>Save to a file</button>' : ''}<button class="btn" data-file-in>Load from a file</button><input type="file" accept="application/json,.json" hidden></div></div>`
  if (me.remembers()) main.insertAdjacentHTML('beforeend', '<p class="foot quiet memory">This browser also remembers which gadgets you have looked at, so that the feed shows you others first. <button class="plain" data-forget>Forget them</button></p>')
  if (gone.length) main.insertAdjacentHTML('beforeend', `<p class="foot quiet">No shop lists ${gone.map((id) => esc(saved[id].name)).join(', ')} any more. <button class="plain" data-drop>Remove ${gone.length === 1 ? 'it' : 'them'}</button></p>`)
  if (!items.length) return
  const memory = $('.memory')
  wall = makeWall(items.reverse(), { note: (i) => { const s = since(i, saved[i.id]); return s ? `<p class="since${s.less ? ' less' : ''}">${s.text}</p>` : '' } })
  main.append(wall.el)
  wall.start()
  if (memory) main.append(memory)
}

const WHY = { 'stay-out': 'Asks automatic readers to stay out', 'no-answer': 'Did not answer when we tried', 'no-products': 'Shows no products to a reader', 'not-yet': 'Not read yet', marketplace: 'Marketplace with many private sellers, left out on purpose', 'nothing-fits': 'Read, nothing unusual found', 'old-prices': 'Its prices look old', closed: 'Closed' }
function shopsPage() {
  const all = [...data.shops.values()], host = (u) => new URL(u).hostname.replace(/^www\./, '')
  const readOnes = all.filter((s) => s.state === 'read' && s.gadgets).sort((a, b) => b.gadgets - a.gadgets)
  const rest = all.filter((s) => !readOnes.includes(s)).sort((a, b) => Object.keys(WHY).indexOf(a.state) - Object.keys(WHY).indexOf(b.state) || a.name.localeCompare(b.name))
  const site = (s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener nofollow">${esc(host(s.url))}</a>`
  const kinds = (id) => { const n = {}; for (const i of data.items) if (i.offers.some((o) => o.shop === id)) n[i.cat] = (n[i.cat] || 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => CATS.find(([x]) => x === c)[1]).join(', ') }
  main.innerHTML = `<div class="head"><div><h1 class="title">${readOnes.length} shops we read</h1><p>Every shop here sells online in Bangladesh. This page sells nothing, and none of these shops runs it.</p></div></div>
  <div class="sheet"><table><thead><tr><th>Shop</th><th class="hide-s">Mostly</th><th class="num">Gadgets</th><th class="num">Lowest price on</th><th class="hide-s">Last read</th><th class="hide-s">Website</th></tr></thead><tbody>
  ${readOnes.map((s) => `<tr><td><a href="${esc(link({ q: s.name }))}" data-go>${esc(s.name)}</a></td><td class="hide-s">${kinds(s.id)}</td><td class="num">${s.gadgets}</td><td class="num">${s.lowest}</td><td class="hide-s">${day(s.read)}</td><td class="hide-s">${site(s)}</td></tr>`).join('')}</tbody></table></div>
  <div class="second"><h2>${rest.length} more that we know of</h2><p>Some ask automatic readers to stay out, some did not answer, and some have not had their turn yet.</p></div>
  <div class="sheet plainer"><table><tbody>${rest.map((s) => `<tr><td>${esc(s.name)}</td><td>${WHY[s.state] || ''}</td><td class="hide-s">${site(s)}</td></tr>`).join('')}</tbody></table></div>
  <p class="foot small">Know a shop that belongs here? <a href="${REPO}/issues/new?title=${encodeURIComponent('A shop to add')}" target="_blank" rel="noopener">Send its address</a>. Photos and names belong to the shops and brands.</p>`
}

function render(top) {
  wall?.stop(); wall = null
  const s = here()
  if (s.g || s.view) noFilters()
  if (document.activeElement !== box) box.value = s.q || ''
  let i = s.g && (data.byId.get(s.g) || data.byId.get(data.alias[s.g]))
  let name = 'Ajob: unusual gadgets sold in Bangladesh'
  if (i) { gadget(i); name = `${i.name}: prices in Bangladesh | Ajob` }
  else if (s.g) main.innerHTML = '<p class="wait">That gadget is no longer listed by any shop we read. <a href="./" data-go style="text-decoration:underline">See the others</a></p>'
  else if (s.view === 'saved') { savedPage(); name = 'Saved gadgets | Ajob' }
  else if (s.view === 'shops') { shopsPage(); name = 'Shops we read | Ajob' }
  else discover(s)
  document.title = name
  for (const [sel, v] of [['.links a:first-child', 'shops'], ['.saved-link', 'saved']]) $(sel).toggleAttribute('aria-current', s.view === v)
  scrollTo(0, top ? 0 : places.get(location.search)?.y || 0)
}

/* ---------- what people press ---------- */
document.addEventListener('click', async (e) => {
  const save = e.target.closest('[data-save]')
  if (save) { toggle(save.dataset.save); return }
  const a = e.target.closest('a[data-go], a[data-back]')
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
    e.preventDefault()
    if (a.matches('[data-back]') && cameFromHere) { history.back(); return }
    cameFromHere = true
    go(a.getAttribute('href'))
    if (e.detail === 0) main.focus({ preventScroll: true })
    return
  }
  if (e.target.closest('[data-clear]')) { box.value = ''; go('./') }
  if (e.target.closest('[data-forget]')) { me.forget(); me = begin(); render(); say('Forgotten'); main.focus({ preventScroll: true }) }
  if (e.target.closest('[data-drop]')) { for (const id of Object.keys(saved)) if (!data.byId.has(id)) delete saved[id]; keepSaves(); render() }
  const copy = e.target.closest('[data-copy]')
  if (copy) {
    try { await navigator.clipboard.writeText(location.href); copy.textContent = 'Link copied'; say('Link copied') } catch { prompt('Copy this link', location.href) }
    setTimeout(() => { copy.textContent = 'Copy link' }, 2000)
  }
  if (e.target.closest('[data-file-out]')) {
    const u = URL.createObjectURL(new Blob([JSON.stringify({ app: 'ajob', on: data.read, saved }, null, 1)], { type: 'application/json' }))
    Object.assign(document.createElement('a'), { href: u, download: 'ajob-saved.json' }).click()
    setTimeout(() => URL.revokeObjectURL(u), 5000)
  }
  if (e.target.closest('[data-file-in]')) $('input[type=file]', main).click()
})
let cameFromHere = false
document.addEventListener('change', async (e) => {
  const t = e.target, s = here()
  if (t.name === 'multi') go(link({ ...s, multi: t.checked ? '1' : '' }))
  if (t.name === 'price' || t.name === 'sort') go(link({ ...s, [t.name]: t.value }))
  if (t.type === 'file' && t.files[0]) {
    try {
      const f = JSON.parse(await t.files[0].text())
      const got = f.app === 'ajob' && f.saved ? mend(f.saved, data) : null
      if (!got) throw 0
      const before = Object.keys(saved).length
      saved = { ...got, ...saved }
      keepSaves(); render()
      say(`${Object.keys(saved).length - before} gadgets added`)
    } catch { say('That file does not hold Ajob saves'); alert('That file does not hold Ajob saves.') }
  }
})
let typing
box.addEventListener('input', () => {
  clearTimeout(typing)
  typing = setTimeout(() => { const s = here(); const q = box.value.trim(); go(link(s.g || s.view ? { q } : { ...s, q }), !!s.q && !s.g && !s.view); scrollTo(0, 0) }, 220)
})
$('.search').addEventListener('submit', (e) => { e.preventDefault(); box.blur() })
document.addEventListener('keydown', (e) => { 
  if (e.metaKey || e.ctrlKey || e.altKey || panel.open || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return
  if (e.key === '/') { e.preventDefault(); box.focus() }
  if (e.key === 'f' && fab.classList.contains('on')) { e.preventDefault(); fab.click() }
})
// A shop's photo that does not load: try the next shop's, then say so.
document.addEventListener('error', (e) => {
  const im = e.target
  if (im.tagName !== 'IMG') return
  const [next, ...rest] = (im.dataset.next || '').split(' ').filter(Boolean)
  if (next) { im.dataset.next = rest.join(' '); im.src = next } else im.replaceWith(Object.assign(document.createElement('span'), { className: 'none', textContent: 'Photo did not load' }))
}, true)
history.scrollRestoration = 'manual'
addEventListener('popstate', () => { if (panel.open) { touched = false; panel.close() } render() })
addEventListener('scroll', () => { clearTimeout(remember.t); remember.t = setTimeout(remember, 150) }, { passive: true })
addEventListener('storage', (e) => { if (e.key === KEY) { loadSaves(); count(); document.querySelectorAll('[data-save]').forEach(mark) } })

// Private windows and strict settings can refuse storage. The feed then works for the day, and nothing is remembered.
function begin() { let store; try { store = localStorage } catch { store = { getItem() { return null }, setItem() { throw 0 }, removeItem() {} } } return visit(store, data, saved) }
let going = false
const leave = () => { if (going) return; remember(); keepPlaces(); me?.write() }
addEventListener('pagehide', leave)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { leave(); return }
  // A tab left open overnight starts a new visit, with this week's prices.
  if (me && me.gap() > 6 * 3600e3 && !panel.open) { places.clear(); keepPlaces(); going = true; location.reload() } else me?.alive()
})

try {
  const r = await fetch('data/catalogue.json', { cache: 'no-cache' })
  if (!r.ok) throw new Error(r.status)
  data = ready(await r.json())
  loadSaves(); count()
  me = begin()
  render()
} catch (err) {
  console.error(err)
  main.innerHTML = '<p class="wait">The gadgets did not load. Check the connection and try again.</p>'
}
