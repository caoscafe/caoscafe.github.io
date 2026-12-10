// Pedido de galletas navideñas (cafecaos.com/galletas): reglas puras, sin DOM. Pruebas: node --test tests/galletas.test.mjs
// Dinero en centavos. Fechas 'YYYY-MM-DD'; horas en minutos desde medianoche; hora de Los Cabos (UTC-7, sin horario de verano).

export const PHONE = '526242351886'
export const BOX_SIZE = 10
export const BOX_PRICE = 40000
export const FLAVORS = [
  { id: 'chispas', es: 'Chispas de chocolate', en: 'Chocolate chip', extra: 0 },
  { id: 'brownie', es: 'Brownie', en: 'Brownie', extra: 0 },
  { id: 'pistache', es: 'Pistache', en: 'Pistachio', extra: 1000 },       // +$10 por galleta
  { id: 'redvelvet', es: 'Red velvet', en: 'Red velvet', extra: 1000 },    // +$10 por galleta
]
export const WINDOWS = [['2026-12-10', '2026-12-23'], ['2026-12-28', '2027-01-15']]
export const OPEN_MIN = 8 * 60
export const CLOSE_MIN = 18 * 60          // último horario de recogida (incluido)
export const SLOT_STEP = 30
export const MIN_LEAD_MIN = 24 * 60       // anticipación mínima (Brau puede cambiarla)
export const CLOSED_WEEKDAYS = [0]        // 0 = domingo: la cafetería no abre
export const CLOSED_DATES = ['2027-01-01']

const DAY_MS = 86_400_000
const dayIndex = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / DAY_MS
export const addDays = (d, n) => new Date((dayIndex(d) + n) * DAY_MS).toISOString().slice(0, 10)
export const weekday = (d) => new Date(dayIndex(d) * DAY_MS).getUTCDay()     // 0 = domingo

export function cabosNow(date = new Date()) {
  const t = new Date(date.getTime() - 7 * 3_600_000)
  return { date: t.toISOString().slice(0, 10), min: t.getUTCHours() * 60 + t.getUTCMinutes() }
}

export const emptyBox = () => Object.fromEntries(FLAVORS.map((f) => [f.id, 0]))
export const count = (q) => FLAVORS.reduce((s, f) => s + (q[f.id] || 0), 0)
export const total = (q) => BOX_PRICE + FLAVORS.reduce((s, f) => s + (q[f.id] || 0) * f.extra, 0)
/** Suma o resta una galleta; si la caja se pasaría de 10, no cambia nada. */
export function change(q, id, delta) {
  const next = { ...q, [id]: Math.max(0, (q[id] || 0) + delta) }
  return count(next) > BOX_SIZE ? q : next
}
export const isReady = (q, slot) => count(q) === BOX_SIZE && !!slot

/** Horarios (minutos) de un día que respetan la anticipación mínima desde `now` ({date, min} de Los Cabos). */
export function timeSlots(d, now) {
  const earliest = dayIndex(now.date) * 1440 + now.min + MIN_LEAD_MIN
  const out = []
  for (let m = OPEN_MIN; m <= CLOSE_MIN; m += SLOT_STEP) if (dayIndex(d) * 1440 + m >= earliest) out.push(m)
  return out
}
/** Días de recogida que todavía tienen al menos un horario. Vacío = temporada cerrada. */
export function availableDates(now) {
  const out = []
  for (const [from, to] of WINDOWS)
    for (let d = from; d <= to; d = addDays(d, 1))
      if (!CLOSED_WEEKDAYS.includes(weekday(d)) && !CLOSED_DATES.includes(d) && timeSlots(d, now).length) out.push(d)
  return out
}

const DAYS = {
  es: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
}
const MONTHS = {
  es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
}
export const SHORT_DAYS = { es: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] }
export const SHORT_MONTHS = {
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
}
export function fmtDate(d, lang = 'es') {
  const m = +d.slice(5, 7) - 1, day = +d.slice(8, 10), y = d.slice(0, 4)
  return lang === 'en' ? `${DAYS.en[weekday(d)]}, ${MONTHS.en[m]} ${day}, ${y}` : `${DAYS.es[weekday(d)]} ${day} de ${MONTHS.es[m]} de ${y}`
}
export function fmtTime(min, lang = 'es') {
  const h = Math.floor(min / 60), mm = String(min % 60).padStart(2, '0'), h12 = ((h + 11) % 12) + 1
  return lang === 'en' ? `${h12}:${mm} ${h < 12 ? 'AM' : 'PM'}` : `${h12}:${mm} ${h < 12 ? 'a. m.' : 'p. m.'}`
}
export const pesos = (c) => `$${(c / 100).toLocaleString('es-MX', { maximumFractionDigits: 2 })}`

/** Mensaje para el café: siempre en español (lo lee el equipo). */
export function buildMessage(q, slot) {
  return [
    'Hola, Caos Café. Quiero pedir una caja de 10 galletas navideñas:',
    ...FLAVORS.filter((f) => q[f.id] > 0).map((f) => `• ${q[f.id]} ${f.es}`),
    `Recoger: ${fmtDate(slot.date)}, ${fmtTime(slot.min)}`,
    `Total: ${pesos(total(q))} MXN`,
    '¿Me confirman, por favor?',
  ].join('\n')
}
export const waLink = (q, slot) => `https://wa.me/${PHONE}?text=${encodeURIComponent(buildMessage(q, slot))}`
