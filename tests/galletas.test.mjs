// Reglas del pedido de galletas navideñas. Ejecutar: node --test tests/galletas.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as G from '../galletas-logic.js'

const box = (p) => ({ ...G.emptyBox(), ...p })
const BEFORE = { date: '2026-11-01', min: 0 }            // antes de la temporada: no limita nada

test('precio: caja $400; cada pistache +$10', () => {
  assert.equal(G.total(G.emptyBox()), 40000)
  assert.equal(G.total(box({ chispas: 4, brownie: 3, pistache: 3 })), 43000)
  assert.equal(G.total(box({ pistache: 10 })), 50000)
})

test('red velvet también +$10 por galleta (Brau)', () => {
  assert.equal(G.total(box({ redvelvet: 10 })), 50000)
  assert.equal(G.total(box({ chispas: 5, pistache: 3, redvelvet: 2 })), 45000)
  assert.equal(G.total(box({ chispas: 5, brownie: 5 })), 40000)
})

test('cambiar cantidades: nunca más de 10 ni menos de 0', () => {
  const full = box({ chispas: 10 })
  assert.deepEqual(G.change(full, 'brownie', 1), full)           // llena: no entra otra
  assert.equal(G.change(box({}), 'pistache', -1).pistache, 0)
  assert.equal(G.count(G.change(box({ chispas: 9 }), 'redvelvet', 1)), 10)
})

test('hora de Los Cabos (UTC-7 todo el año)', () => {
  assert.deepEqual(G.cabosNow(new Date('2026-12-09T16:30:00Z')), { date: '2026-12-09', min: 570 })
  assert.deepEqual(G.cabosNow(new Date('2026-12-10T03:00:00Z')), { date: '2026-12-09', min: 1200 })
})

test('horarios: de 8:00 a 18:00 cada 30 min', () => {
  const s = G.timeSlots('2026-12-15', BEFORE)
  assert.equal(s.length, 21)
  assert.equal(s[0], 480); assert.equal(s.at(-1), 1080)
})

test('anticipación mínima de 24 h', () => {
  const now = { date: '2026-12-10', min: 540 }                   // 10-dic 9:00
  assert.deepEqual(G.timeSlots('2026-12-10', now), [])
  assert.equal(G.timeSlots('2026-12-11', now)[0], 540)           // desde el 11-dic 9:00
  assert.equal(G.timeSlots('2026-12-11', now).length, 19)
})

test('días de la temporada: sin 24–27 dic, sin domingos, sin 1-ene', () => {
  const d = G.availableDates(BEFORE)
  assert.equal(d.length, 28)
  assert.equal(d[0], '2026-12-10'); assert.equal(d.at(-1), '2027-01-15')
  for (const no of ['2026-12-13', '2026-12-24', '2026-12-27', '2027-01-01', '2027-01-03']) assert.ok(!d.includes(no), no)
  assert.ok(d.includes('2026-12-23') && d.includes('2026-12-28'))
  assert.ok(d.includes('2026-12-31'), '31-dic abierto (Brau)')
})

test('hoy (9-dic 20:00): el primer día que se puede recoger es el 11-dic', () => {
  assert.equal(G.availableDates({ date: '2026-12-09', min: 1200 })[0], '2026-12-11')
})

test('temporada cerrada: sin días', () => {
  assert.deepEqual(G.availableDates({ date: '2027-01-16', min: 0 }), [])
})

test('formatos de fecha y hora', () => {
  assert.equal(G.fmtDate('2026-12-16'), 'miércoles 16 de diciembre de 2026')
  assert.equal(G.fmtDate('2026-12-16', 'en'), 'Wednesday, December 16, 2026')
  assert.equal(G.fmtTime(630), '10:30 a. m.')
  assert.equal(G.fmtTime(1080), '6:00 p. m.')
  assert.equal(G.fmtTime(720, 'en'), '12:00 PM')
  assert.equal(G.pesos(43000), '$430')
})

test('mensaje de WhatsApp: sabores con cantidad, fecha, hora y total', () => {
  const msg = G.buildMessage(box({ chispas: 4, brownie: 3, pistache: 3 }), { date: '2026-12-16', min: 630 })
  assert.equal(msg, [
    'Hola, Caos Café. Quiero pedir una caja de 10 galletas navideñas:',
    '• 4 Chispas de chocolate',
    '• 3 Brownie',
    '• 3 Pistache',
    'Recoger: miércoles 16 de diciembre de 2026, 10:30 a. m.',
    'Total: $430 MXN',
    '¿Me confirman, por favor?',
  ].join('\n'))
})

test('link de WhatsApp al número del café, con el mensaje codificado', () => {
  const q = box({ redvelvet: 10 }), slot = { date: '2027-01-08', min: 480 }
  const url = G.waLink(q, slot)
  assert.ok(url.startsWith('https://wa.me/526242351886?text=Hola%2C%20Caos%20Caf%C3%A9'))
  assert.equal(decodeURIComponent(url.split('?text=')[1]), G.buildMessage(q, slot))
})

test('listo solo con 10 galletas y fecha elegida', () => {
  const slot = { date: '2026-12-16', min: 630 }
  assert.equal(G.isReady(box({ chispas: 9 }), slot), false)
  assert.equal(G.isReady(box({ chispas: 10 }), null), false)
  assert.equal(G.isReady(box({ chispas: 10 }), slot), true)
})
