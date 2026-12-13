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
const oficialesArchivo = loadJson('data/oficiales_archivo.json').items || [];
const consultoras = loadJson('data/consultoras.json');
const consultorasNews = loadJson('data/consultoras_news.json');
const encuestas = loadJson('data/encuestas.json');
const saltaCkan = loadJson('data/salta_contrataciones_ckan.json');
const obrasSalta = loadJson('data/obras_salta.json');
const bcraOficial = loadJson('data/bcra_oficial.json');

const trace = core.buildTraceIndex(trazabilidad, fuentesIndex);
const procIdx = core.buildProcurementIndex(oficiales, oficialesArchivo, fuentesIndex);

test('P1 CKAN & Obras: buildCkanAndObrasSummary separa coberturas y preserva nota de Disponible Para Adjudicar', () => {
  const sum = core.buildCkanAndObrasSummary(saltaCkan, obrasSalta, procIdx);
  assert.equal(sum.disponible_ckan, true);
  assert.equal(sum.disponible_obras, true);
  assert.equal(sum.ckan.resumen.total_procedimientos, 7225);
  assert.equal(sum.ckan.cobertura_vs_boletin.ckan_serie_historica_publicaciones, 145477);
  assert.ok(sum.ckan.cobertura_vs_boletin.boletin_oficial_local_total >= 1);
  assert.match(sum.ckan.nota_estado_disponible, /Disponible Para Adjudicar/i);
  assert.ok(sum.ckan.faltantes.some((x) => /CUIT/i.test(x)));
  assert.equal(sum.obras.resumen.total_obras, 2947);
  assert.equal(sum.obras.resumen.municipios_cubiertos, 60);
  assert.ok(sum.obras.cruces_municipio_contratacion.length >= 1);
});

test('P2 Heurísticas de compras públicas: computeProcurementHeuristics produce 4 señales no acusatorias con límites claros', () => {
  const heur = core.computeProcurementHeuristics(saltaCkan, procIdx);
  assert.match(heur.advertencia_global, /Ninguna métrica constituye por sí sola prueba ni acusación/i);
  assert.equal(heur.senales.length, 4);

  const ids = heur.senales.map((s) => s.id);
  assert.deepEqual(ids, [
    'baja_competencia_observable',
    'modalidades_acotadas_y_concentracion',
    'cambios_estado_fracasos_y_prorrogas',
    'limites_comparacion_precios'
  ]);

  const s1 = heur.senales[0];
  assert.equal(s1.metrica_principal.unico_oferente_count, 2228);
  assert.equal(s1.metrica_principal.cero_ofertas_count, 1148);
  assert.equal(s1.metrica_principal.sin_dato_ofertas, 853);
  assert.ok(s1.explicaciones_administrativas_benignas.length >= 2);
  assert.ok(s1.advertencia_no_acusatoria);

  const s2 = heur.senales[1];
  assert.equal(s2.detalle.concentracion_proveedores_calculable, false);
  assert.equal(s2.metrica_principal.adjudicacion_simple, 4220);

  const s4 = heur.senales[3];
  assert.equal(s4.metrica_principal.ckan_sin_monto_preadjudicado, 2949);
  assert.equal(s4.metrica_principal.ckan_sin_cuit_proveedor, 7225);
});

test('P1 BCRA: buildBcraSummary separa variables diarias de mensuales/no diarias sin etiquetarlas como tiempo real', () => {
  const b = core.buildBcraSummary(bcraOficial);
  assert.ok(b);
  assert.equal(b.fuente_id, 'NAC-FIN-BCRA');
  assert.ok(b.diarias.length >= 5);
  assert.ok(b.mensuales_y_no_diarias.length >= 2);
  for (const v of b.variables) {
    assert.equal(v.es_tiempo_real, false);
    if (v.periodicidad === 'M') {
      assert.equal(v.es_mensual_o_menor_frecuencia, true);
      assert.match(v.frecuencia_etiqueta, /no es tiempo real/i);
    }
  }
});

test('P1 #10 Consultoras y encuestadoras: buildOrganizationsIndex aplica separación epistémica y CNE', () => {
  const orgIdx = core.buildOrganizationsIndex(consultoras, consultorasNews, oficiales, oficialesArchivo, fuentesIndex, procIdx, encuestas);
  assert.ok(orgIdx.stats.consultoras_y_entidades >= 200);
  assert.ok(orgIdx.stats.encuestadoras >= 1);
  assert.ok(orgIdx.stats.encuestadoras_en_prensa >= 1);
  const enc = orgIdx.items.find((o) => o.es_encuestadora && o.encuestas_prensa.length > 0);
  assert.ok(enc, 'Debe existir al menos una encuestadora vinculada a registros de encuestas de prensa');
  assert.equal(enc.epistemic_role, 'encuestadora');
  assert.equal(enc.cne_fuente_id, 'NAC-ELEC-CNE');
  assert.equal(enc.cne_acreditacion_verificada, false);
  assert.match(enc.advertencia_epistemica, /NAC-ELEC-CNE/i);
});

test('P2 #12 Buscador unificado ampliado a 16 dominios (CKAN, Obras y BCRA) sin falsos positivos', () => {
  const orgIdx = core.buildOrganizationsIndex(consultoras, consultorasNews, oficiales, oficialesArchivo, fuentesIndex, procIdx, encuestas);
  const ds = {
    personas: politicians.slice(0, 20).map((p) => ({
      id: p.id, ids: [p.id], nombre: p.name, cargo: p.cargo || p.role || '',
      inst: p.chamber || '', jur: p.jurisdiction || '', v: p.vigencia === 'ex' ? 0 : 1, cargos: []
    })),
    fuentesIndex,
    trazabilidad,
    traceIndex: trace,
    oficiales,
    oficialesArchivo,
    procurementIndex: procIdx,
    organizationsIndex: orgIdx,
    encuestas,
    saltaCkan,
    obrasSalta,
    bcraOficial
  };

  const resObras = core.unifiedSearch('Tartagal', ds);
  assert.ok(resObras.counts.obras >= 1);

  const resCk = core.unifiedSearch('Adjudicación Simple', ds);
  assert.ok(resCk.counts.ckanContrataciones >= 1);

  const resBcra = core.unifiedSearch('Reservas', ds);
  assert.ok(resBcra.counts.bcra >= 1);

  const resEmpty = core.unifiedSearch('term_inexistente_ne_99887766', ds);
  assert.equal(resEmpty.total, 0);
});

test('Preservación: sin Etapa 11 ni módulos comerciales en UI ni scripts modificados', () => {
  for (const rel of ['app_core.js', 'etapa10_ui.js', 'newar-consultoras.js', 'graficos.js', 'consulta_core.js']) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(!/Etapa 11/i.test(src), `${rel} no debe mencionar Etapa 11`);
    assert.ok(!/Stripe|MercadoPago|suscripci[oó]n paga/i.test(src), `${rel} no debe incluir lógica comercial`);
  }
});
