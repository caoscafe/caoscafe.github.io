// UI de cafecaos.com/galletas. Las reglas viven en galletas-logic.js (probadas con node --test).
import {
  FLAVORS, BOX_SIZE, BOX_PRICE, emptyBox, count, total, change, isReady, cabosNow, availableDates, timeSlots,
  weekday, fmtTime, pesos, waLink, SHORT_DAYS, SHORT_MONTHS,
} from './galletas-logic.js?v=2'

const $ = (id) => document.getElementById(id)
const lang = () => (window.CAOS_LANG === 'en' ? 'en' : 'es')
const T = {
  es: {
    of: (n) => `${n} de ${BOX_SIZE} galletas`, full: '¡Caja completa!', left: (n) => (n === 1 ? 'Te falta 1 galleta' : `Te faltan ${n} galletas`),
    needDate: 'Elige fecha y hora para recoger', ready: 'Todo listo: se abrirá WhatsApp con tu pedido',
    gone: 'Ese horario ya no está disponible; elige otro', pick: 'Elegir fecha y hora', box: 'Caja',
    extra: '+$10 c/u', add: 'Agregar', remove: 'Quitar',
  },
  en: {
    of: (n) => `${n} of ${BOX_SIZE} cookies`, full: 'Box complete!', left: (n) => `${n} more cookie${n === 1 ? '' : 's'} to go`,
    needDate: 'Choose a pickup date and time', ready: 'All set: WhatsApp will open with your order',
    gone: 'That time is no longer available; please pick another', pick: 'Choose date and time', box: 'Box',
    extra: '+$10 each', add: 'Add', remove: 'Remove',
  },
}

// Solo para revisar en local: ?now=2027-01-16T09:00 simula otra hora de Los Cabos. En cafecaos.com se ignora.
const NOW_PARAM = ['localhost', '127.0.0.1'].includes(location.hostname) ? new URLSearchParams(location.search).get('now') : null
const now = () => (NOW_PARAM ? { date: NOW_PARAM.slice(0, 10), min: +NOW_PARAM.slice(11, 13) * 60 + +NOW_PARAM.slice(14, 16) } : cabosNow())

let q = emptyBox()
let slot = null                 // { date, min } elegido
let pickDate = null, pickMin = null

function shortDate(d) {
  const L = lang()
  return `${SHORT_DAYS[L][weekday(d)]} ${+d.slice(8)} ${SHORT_MONTHS[L][+d.slice(5, 7) - 1]}`
}

function renderFlavors() {
  const L = T[lang()], full = count(q) >= BOX_SIZE
  $('flavors').innerHTML = FLAVORS.map((f) => `
    <li class="ck-flavor${q[f.id] ? ' has' : ''}">
      <div class="ck-flavor-name"><span class="ck-dot ${f.id}" aria-hidden="true"></span>${f[lang()]}${f.extra ? ` <span class="ck-extra">${L.extra}</span>` : ''}</div>
      <div class="ck-stepper">
        <button type="button" data-id="${f.id}" data-d="-1" aria-label="${L.remove} ${f[lang()]}" ${q[f.id] ? '' : 'disabled'}>−</button>
        <output>${q[f.id]}</output>
        <button type="button" data-id="${f.id}" data-d="1" aria-label="${L.add} ${f[lang()]}" ${full ? 'disabled' : ''}>+</button>
      </div>
    </li>`).join('')
}

function renderSummary() {
  const L = T[lang()], n = count(q), ready = isReady(q, slot), btn = $('orderBtn')
  $('progressBar').style.width = `${(n / BOX_SIZE) * 100}%`
  $('countText').textContent = n === BOX_SIZE ? L.full : L.of(n)
  $('totalText').textContent = `${pesos(total(q))} MXN`
  const extras = FLAVORS.filter((f) => f.extra && q[f.id]).map((f) => `${q[f.id]} ${f[lang()].toLowerCase()} × ${pesos(f.extra)}`)
  $('breakdown').textContent = extras.length ? [`${L.box} ${pesos(BOX_PRICE)}`, ...extras].join(' + ') : ''
  $('dateLabel').textContent = slot ? `${shortDate(slot.date)} · ${fmtTime(slot.min, lang())}` : L.pick
  $('dateBtn').classList.toggle('is-set', !!slot)
  btn.classList.toggle('is-ready', ready)
  btn.setAttribute('aria-disabled', String(!ready))
  if (ready) btn.href = waLink(q, slot); else btn.removeAttribute('href')
  $('hint').textContent = ready ? L.ready : n < BOX_SIZE ? L.left(BOX_SIZE - n) : L.needDate
}

function render() { renderFlavors(); renderSummary() }

$('flavors').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]')
  if (!b) return
  q = change(q, b.dataset.id, +b.dataset.d)
  render()
  document.querySelector(`button[data-id="${b.dataset.id}"][data-d="${b.dataset.d}"]`)?.focus()   // no perder el foco al repintar
})

// ---------- Fecha y hora ----------
function renderDialog() {
  const t = now(), days = availableDates(t), L = lang()
  if (!days.includes(pickDate)) pickDate = days[0] ?? null
  $('days').innerHTML = days.map((d) => `
    <button type="button" class="ck-day${d === pickDate ? ' on' : ''}" data-day="${d}" aria-pressed="${d === pickDate}">
      <span>${SHORT_DAYS[L][weekday(d)]}</span><strong>${+d.slice(8)}</strong><span>${SHORT_MONTHS[L][+d.slice(5, 7) - 1]}</span>
    </button>`).join('')
  const mins = pickDate ? timeSlots(pickDate, t) : []
  if (!mins.includes(pickMin)) pickMin = null
  $('times').innerHTML = mins.map((m) =>
    `<button type="button" class="ck-time${m === pickMin ? ' on' : ''}" data-min="${m}" aria-pressed="${m === pickMin}">${fmtTime(m, L)}</button>`).join('')
  $('confirmSlot').disabled = pickMin == null
}
$('dateBtn').addEventListener('click', () => {
  pickDate = slot?.date ?? null
  pickMin = slot?.min ?? null
  renderDialog()
  $('slotDialog').showModal()
  $('days').querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' })
})
$('days').addEventListener('click', (e) => {
  const b = e.target.closest('[data-day]'); if (!b) return
  pickDate = b.dataset.day; pickMin = null; renderDialog()
})
$('times').addEventListener('click', (e) => {
  const b = e.target.closest('[data-min]'); if (!b) return
  pickMin = +b.dataset.min; renderDialog()
})
$('confirmSlot').addEventListener('click', () => { if (pickDate && pickMin != null) slot = { date: pickDate, min: pickMin } })
$('slotDialog').addEventListener('close', renderSummary)

// ---------- Botón de pedido ----------
$('orderBtn').addEventListener('click', (e) => {
  const hint = $('hint')
  if (slot && !timeSlots(slot.date, now()).includes(slot.min)) {      // la página quedó abierta y ese horario ya pasó
    slot = null; renderSummary(); hint.textContent = T[lang()].gone
  }
  if (!isReady(q, slot)) {
    e.preventDefault()
    hint.classList.remove('nudge'); void hint.offsetWidth; hint.classList.add('nudge')
  }
})

// ---------- Paso de la portada a "Arma tu caja" de un solo movimiento ----------
const hero = $('hero'), build = $('armar')
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
let moving = false
function goTo(el) {
  if (moving) return
  moving = true
  const behavior = reduce ? 'instant' : 'smooth'
  if (el === hero) window.scrollTo({ top: 0, behavior })          // la portada empieza arriba de todo
  else el.scrollIntoView({ behavior, block: 'start' })
  setTimeout(() => { moving = false }, reduce ? 50 : 900)
}
const inHero = () => window.scrollY < hero.offsetHeight * 0.5
const atBuildTop = () => {          // el inicio de "Arma tu caja" está justo debajo de la barra superior
  const bar = parseFloat(getComputedStyle(document.body).getPropertyValue('--topbar-h')) || 0
  return Math.abs(build.getBoundingClientRect().top - bar) < 4
}
$('scrollDown').addEventListener('click', () => goTo(build))
window.addEventListener('wheel', (e) => {
  if (moving) { e.preventDefault(); return }
  if (e.deltaY > 4 && inHero()) { e.preventDefault(); goTo(build) }
  else if (e.deltaY < -4 && !inHero() && atBuildTop()) { e.preventDefault(); goTo(hero) }
}, { passive: false })
let touchY = null, swallow = false      // swallow: tras el salto, el resto del mismo gesto no mueve la página
window.addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; swallow = false }, { passive: true })
window.addEventListener('touchmove', (e) => {
  if (swallow || moving) { e.preventDefault(); return }
  if (touchY == null || !inHero()) return
  if (touchY - e.touches[0].clientY > 30) { e.preventDefault(); swallow = true; goTo(build) }   // swipe hacia arriba
}, { passive: false })
window.addEventListener('touchend', () => { touchY = null; swallow = false }, { passive: true })
window.addEventListener('keydown', (e) => {
  if (inHero() && ['ArrowDown', 'PageDown', ' '].includes(e.key) && !e.target.closest('input, textarea, button, a')) {
    e.preventDefault(); goTo(build)
  }
})

// ---------- Arranque ----------
function setTopbarHeight() {
  const h = document.querySelector('.topbar')?.offsetHeight
  if (h) document.body.style.setProperty('--topbar-h', `${h}px`)
}
function init() {
  setTopbarHeight()
  if (availableDates(now()).length === 0) {            // temporada cerrada
    $('whenBlock').hidden = true; $('summaryBlock').hidden = true; $('flavors').hidden = true
    $('closedMsg').hidden = false
  }
  render()
}
window.addEventListener('resize', setTopbarHeight)
window.addEventListener('caos:lang', () => { render(); if ($('slotDialog').open) renderDialog() })
init()
