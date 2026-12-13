import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('../consulta_core.js');

const ROOT = path.resolve(import.meta.dirname, '..');
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

const fuentesIndex = loadJson('data/fuentes_index.json');
const trazabilidad = loadJson('data/trazabilidad_documental.json');
const politicians = loadJson('data/politicians.json');
const oficiales = loadJson('data/oficiales.json').items || [];
const sesiones = loadJson('data/orden_del_dia.json').items || [];
const eventos = loadJson('data/events.json').events || [];

const trace = core.buildTraceIndex(trazabilidad, fuentesIndex);
const munis = core.groupMunicipalitiesByDepto(fuentesIndex);

test('Escenario E: buildTraceIndex reconstruye cadena completa de documentos, representaciones, observaciones, evidencias, afirmaciones y decisiones', () => {
  assert.equal(trace.stats.documents, 19);
  assert.equal(trace.stats.representations, 23);
  assert.equal(trace.stats.observations, 25);
  assert.equal(trace.stats.evidences, 13);
  assert.equal(trace.stats.assertions, 11);
  assert.equal(trace.stats.decisions, 13);
  assert.equal(trace.stats.contradicciones, 2);
  assert.equal(trace.stats.assertionsRechazadas, 1);

  const saenzChain = trace.chainsByAssertion['ASSERT-GUSTAVO-SAENZ-GOBERNADOR'];
  assert.ok(saenzChain);
  assert.equal(saenzChain.assertion.estado_epistemico, 'aceptada');
  assert.equal(saenzChain.assertion.estado_canonico, 'vigente');
  assert.ok(saenzChain.documents.length >= 1);
  assert.ok(saenzChain.observations.length >= 1);
  assert.ok(saenzChain.representations.length >= 1);
  assert.ok(saenzChain.decisions.length >= 1);

  // Vinculación por identificador_externo desde oficiales.json
  assert.ok(trace.byExtId['bo-salta-5451d40e8a79']);
  assert.equal(trace.byExtId['bo-salta-5451d40e8a79'].documento_id, 'DOC-OF-BO-SALTA-22322');
});

test('Regla epistemológica: conserva contradicciones y afirmaciones rechazadas por homonimia sin convertirlas en vigentes', () => {
  const hom = trace.chainsByAssertion['ASSERT-BO22322-MENCION-CONCEJAL-LOPEZ'];
  assert.ok(hom);
  assert.equal(hom.assertion.estado_epistemico, 'rechazada');
  assert.equal(hom.assertion.estado_canonico, 'ninguno');
  assert.equal(hom.hasContradiction, true);
  assert.ok(hom.evidences.some((e) => e.caracter === 'contradiccion'));

  const blocked = trace.byDocId['DOC-CENSO-PORTAL-BLOQUEADO'];
  assert.ok(blocked);
  assert.equal(blocked.document.estado_disponibilidad, 'bloqueado_o_inaccesible');
});

test('Escenario D: los 60 municipios de Salta quedan agrupados por los 23 departamentos con clasificación digital honesta', () => {
  assert.equal(munis.stats.total, 60);
  assert.equal(
    munis.stats.portal_propio_verificado +
      munis.stats.portal_provincial_centralizado +
      munis.stats.sin_portal_verificado +
      munis.stats.otros_estados,
    60
  );
  assert.ok(munis.stats.portal_propio_verificado > 0);
  assert.ok(munis.stats.portal_provincial_centralizado > 0);
  assert.ok((munis.byDepto['oran'] || []).length >= 5);
  assert.ok((munis.byDepto['capital'] || []).some((m) => m.municipio_norm === 'salta'));
  assert.ok((munis.byDepto['san martin'] || []).length >= 5);
  assert.ok((munis.byDepto['rosario de la frontera'] || []).length >= 1);
});

test('Escenario C: getInstitutionDetail resuelve fuente, recursos específicos y trazabilidad sin inventar campos', () => {
  const det = core.getInstitutionDetail('SAL-BO-PROV', fuentesIndex, trace);
  assert.ok(det);
  assert.equal(det.fuente.fuente_id, 'SAL-BO-PROV');
  assert.ok(det.recursos.length >= 1);
  assert.ok(det.documents.length >= 1);
  assert.equal(core.getInstitutionDetail('FUENTE-INEXISTENTE-XYZ', fuentesIndex, trace), null);
});

test('Escenario G: resolveSourceForRecord diferencia fecha_publicacion vs fecha_observacion y resuelve fuente por URL', () => {
  const sampleOf = oficiales.find((i) => i.id === 'bo-salta-5451d40e8a79') || oficiales[0];
  assert.ok(sampleOf);
  const res = core.resolveSourceForRecord(sampleOf, fuentesIndex);
  assert.ok(res);
  assert.ok(res.fuente_id);
  assert.ok('fecha_publicacion' in res);
  assert.ok('fecha_observacion' in res);

  // Registro externo no catalogado devuelve null o sin fuente_id inventada
  const unknown = core.resolveSourceForRecord({ url: 'https://ejemplo-no-catalogado.invalid/doc.pdf' }, fuentesIndex);
  assert.equal(unknown, null);
});

test('Escenarios A, B y F: unifiedSearch encuentra múltiples entidades reales, tolera tildes/errores y devuelve vacío honesto ante inexistentes', () => {
  // Armar objetos persona mínimos equivalentes a build() de index.html
  const personasMock = politicians.map((p) => ({
    id: p.id,
    ids: [p.id],
    nombre: p.name,
    cargo: p.cargo || p.role || '',
    inst: p.chamber || '',
    v: p.vigencia === 'ex' ? 0 : 1,
    sinConf: false,
    aliases: p.aliases || [],
    cargos: [{ titulo: p.cargo || p.role || '', bloque: p.bloque || '', lugar: p.department || '' }]
  }));

  const resOran = core.unifiedSearch('Orán', {
    personas: personasMock,
    fuentesIndex,
    trazabilidad,
    traceIndex: trace,
    oficiales,
    sesiones,
    eventos
  });
  assert.ok(resOran.counts.personas >= 1);
  assert.ok(resOran.counts.fuentes >= 1);
  assert.ok(resOran.counts.municipios >= 1);

  // Escenario B: tolerancia de tildes/grafía aproximada
  const resSaenz = core.unifiedSearch('saens', {
    personas: personasMock,
    fuentesIndex,
    trazabilidad,
    traceIndex: trace,
    oficiales,
    sesiones,
    eventos
  });
  assert.ok(resSaenz.personas.some((p) => /sáenz/i.test(p.title)));

  // Escenario F: búsqueda sin evidencia ni coincidencias
  const resNone = core.unifiedSearch('zxzxzx999_inexistente_salta', {
    personas: personasMock,
    fuentesIndex,
    trazabilidad,
    traceIndex: trace,
    oficiales,
    sesiones,
    eventos
  });
  assert.equal(resNone.total, 0);
});
