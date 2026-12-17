import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const T = require('../temporal_core.js');

test('Macro 12: roles temporales y estados epistémicos canónicos', () => {
  assert.equal(T.TEMPORAL_ROLES.length, 8);
  assert.equal(T.EPISTEMIC_STATES.length, 7);
  const labels = T.EPISTEMIC_STATES.map((s) => s.label);
  assert.deepEqual(labels, [
    'Hecho oficial verificado',
    'Declaración atribuida',
    'Reporte periodístico',
    'Estimación / inferencia analítica',
    'Hipótesis abierta a verificación',
    'Discrepancia entre fuentes',
    'Dato pendiente / no disponible'
  ]);
});

test('Macro 12: rechazo estricto de placeholders, año 0 y fechas imposibles + precisión preservada', () => {
  for (const bad of [null, undefined, '', 0, '0', 's/d', 's/f', 'sin fecha', 'N/A', '1899-01-01', '2101-05-01', '2026-02-30', '2026-13-01']) {
    const p = T.parseTemporalValue(bad);
    assert.equal(p.valid, false, `Debería rechazar: ${String(bad)}`);
    assert.equal(T.parseDate(bad), null);
    assert.equal(T.toMs(bad), null);
  }

  const py = T.parseTemporalValue('2025');
  assert.equal(py.valid, true);
  assert.equal(py.precision, 'year');
  assert.equal(T.formatSalta('2025'), '2025');

  const pm = T.parseTemporalValue('2026-04');
  assert.equal(pm.valid, true);
  assert.equal(pm.precision, 'month');
  assert.match(T.formatSalta('2026-04'), /04\/2026/);

  const pd = T.parseTemporalValue('2026-05-16');
  assert.equal(pd.valid, true);
  assert.equal(pd.precision, 'date');
  assert.equal(T.formatSalta('2026-05-16'), '16/05/2026');
  assert.doesNotMatch(T.formatSalta('2026-05-16'), /00:00/);

  const pdt = T.parseTemporalValue('2026-11-06T18:30:00Z');
  assert.equal(pdt.valid, true);
  assert.equal(pdt.precision, 'datetime');
  assert.match(T.formatSalta('2026-11-06T18:30:00Z'), /15:30/);
});

test('Macro 12: separación de timestamps e invariante sin fecha SIEMPRE al final (desc y asc)', () => {
  const recA = { id: 'a', title: 'Más antigua', published_iso: '2026-10-01T10:00:00Z', collected_at: '2026-11-10T10:00:00Z' };
  const recB = { id: 'b', title: 'Más reciente', published_iso: '2026-10-05T10:00:00Z', collected_at: '2026-10-05T11:00:00Z' };
  const recNoPub = { id: 'c', title: 'Solo captura sin publicación', published_iso: '', collected_at: '2026-12-01T10:00:00Z' };
  const recZero = { id: 'd', title: 'Año cero', fecha_publicacion: '0' };

  const exNoPub = T.extractTimestamps(recNoPub);
  assert.equal(exNoPub.primary_ms, null);
  assert.ok(exNoPub.collected_ms > 0);
  const dual = T.formatDualTimestamps(recNoPub);
  assert.equal(dual.publishedLabel, 'Fecha no disponible');
  assert.notEqual(dual.capturedLabel, 'Sin registro de captura');

  const desc = T.sortRecords([recNoPub, recA, recZero, recB], 'desc');
  assert.deepEqual(desc.slice(0, 2).map((r) => r.id), ['b', 'a']);
  assert.ok(['c', 'd'].includes(desc[2].id) && ['c', 'd'].includes(desc[3].id), 'Los registros sin fecha deben quedar al final en DESC');

  const asc = T.sortRecords([recNoPub, recB, recZero, recA], 'asc');
  assert.deepEqual(asc.slice(0, 2).map((r) => r.id), ['a', 'b']);
  assert.ok(['c', 'd'].includes(asc[2].id) && ['c', 'd'].includes(asc[3].id), 'Los registros sin fecha también deben quedar al final en ASC');
});

test('Macro 12: resguardo contra fechas futuras vs captura y verificación sobre data/*.json reales', () => {
  const root = process.cwd();
  const mentions = JSON.parse(fs.readFileSync(path.join(root, 'data', 'mentions.json'), 'utf8'));
  const oficiales = JSON.parse(fs.readFileSync(path.join(root, 'data', 'oficiales.json'), 'utf8')).items || [];
  const obras = JSON.parse(fs.readFileSync(path.join(root, 'data', 'obras_salta.json'), 'utf8')).obras || [];
  const elections = JSON.parse(fs.readFileSync(path.join(root, 'data', 'elecciones.json'), 'utf8'));

  // mentions.json contiene una anomalía 2026-12-25 capturada el 2026-11-06
  const menAnoms = T.detectTemporalAnomalies(mentions, { nowMs: Date.parse('2026-11-07T00:00:00Z') });
  assert.ok(menAnoms.inverted_pub_vs_capture >= 1 || menAnoms.future_publication >= 1, 'Debe detectar publicación posterior a captura/presente en mentions.json');

  const ref = T.resolveReferencePoint(mentions, { refMode: 'dataset', nowMs: Date.parse('2026-11-07T00:00:00Z') });
  assert.ok(ref.anchorMs <= Date.parse('2026-11-07T02:00:00Z'), 'resolveReferencePoint no debe tomar fecha futura anómala como ancla');

  const winRes = T.filterByWindow(mentions, { windowId: '7d', refMode: 'dataset', nowMs: Date.parse('2026-11-07T00:00:00Z') });
  assert.ok(winRes.items.every((it) => {
    const ms = T.extractTimestamps(it).primary_ms;
    return ms !== null && ms <= winRes.endMs;
  }), 'filterByWindow excluye fechas futuras anómalas y registros sin fecha');

  // oficiales.json tiene registros sin fecha_publicacion que deben quedar al final
  const sortedOf = T.sortRecords(oficiales, 'desc');
  const firstUndated = sortedOf.findIndex((o) => !T.toMs(o.fecha_publicacion));
  if (firstUndated >= 0) {
    assert.ok(sortedOf.slice(firstUndated).every((o) => !T.toMs(o.fecha_publicacion)), 'En oficiales.json todos los undated deben quedar agrupados al final');
  }

  // obras_salta.json tiene obras con an === "0" detectadas como invalid_year_or_placeholder / missing_primary_date
  const obAnoms = T.detectTemporalAnomalies(obras);
  assert.ok(obAnoms.invalid_year_or_placeholder >= 1 && obAnoms.missing_primary_date >= 1, 'obras_salta.json debe reportar año "0" como inválido y sin fecha primaria');

  // Elecciones Salta 2027 verificada en JSON
  const rawElec = JSON.stringify(elections);
  assert.match(rawElec, /2027-05-16/, 'elecciones.json debe preservar la fecha oficial consultada 2027-05-16');
});
