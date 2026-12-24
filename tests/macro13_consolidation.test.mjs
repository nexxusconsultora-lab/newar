import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const demoCore = require('../demo_core.js');

function createMockStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map.entries())
  };
}

test('demo_core define 3 recorridos repetibles con 4 pasos cada uno y rutas reales', () => {
  assert.equal(demoCore.DEMO_STORAGE_KEY, 'newar_demo_v1');
  assert.equal(demoCore.DEMO_TRACKS.length, 3);
  const ids = demoCore.DEMO_TRACKS.map(t => t.id);
  assert.deepEqual(ids, ['ciudadano', 'profesional', 'institucional']);
  for (const tr of demoCore.DEMO_TRACKS) {
    assert.equal(tr.pasos.length, 4, `Recorrido ${tr.id} debe tener 4 pasos`);
    for (const p of tr.pasos) {
      assert.ok(p.ruta.startsWith('#/'), `Paso ${p.id} debe apuntar a una ruta hash real`);
      assert.ok(p.titulo.length > 3 && p.accion.length > 5 && p.verificacion.length > 5);
    }
  }
});

test('demo_core mantiene muestras sintéticas separadas y rotuladas como DEMO con separación epistémica', () => {
  for (const tr of demoCore.DEMO_TRACKS) {
    const items = demoCore.getDemoSampleItems(tr.id);
    assert.ok(items.length >= 2);
    assert.ok(items.every(x => x.is_demo === true && /DEMO/i.test(x.badge)));
    const labels = new Set(items.map(x => x.epistemic_status));
    assert.ok(labels.has('Confirmado'), `Muestra ${tr.id} debe mostrar ejemplo Confirmado`);
    assert.ok(labels.has('Inferencia') || labels.has('Hipótesis'), `Muestra ${tr.id} debe diferenciar Inferencia o Hipótesis`);
  }
});

test('demo_core persiste y reinicia únicamente newar_demo_v1 sin tocar dossiers reales ni destacados', () => {
  const storage = createMockStorage({
    newar_dossiers_v1: '[{"id":"real-1","titulo":"Dossier real"}]',
    radar_destacados_v1: '[{"id":"star-1"}]'
  });

  let st = demoCore.loadDemoState(storage);
  assert.equal(st.active, false);
  assert.equal(st.trackId, 'ciudadano');
  assert.equal(st.stepIndex, 0);

  st = demoCore.setDemoTrack(st, 'profesional');
  st = demoCore.advanceDemoStep(st, 2);
  st = demoCore.markStepCompleted(st, 'p-1');
  st.note = 'Anotación temporal de demo';
  demoCore.saveDemoState(storage, st);

  const reloaded = demoCore.loadDemoState(storage);
  assert.equal(reloaded.active, true);
  assert.equal(reloaded.trackId, 'profesional');
  assert.equal(reloaded.stepIndex, 2);
  assert.deepEqual(reloaded.completedSteps, ['p-1']);
  assert.equal(reloaded.note, 'Anotación temporal de demo');

  const reset = demoCore.resetDemoState(storage);
  assert.equal(reset.active, false);
  assert.equal(reset.stepIndex, 0);
  assert.equal(storage.getItem('newar_demo_v1'), null);
  assert.equal(storage.getItem('newar_dossiers_v1'), '[{"id":"real-1","titulo":"Dossier real"}]');
  assert.equal(storage.getItem('radar_destacados_v1'), '[{"id":"star-1"}]');
});

test('newar_design.css aplica identidad institucional original NEWAR y elimina Blueprint', () => {
  const css = fs.readFileSync('newar_design.css', 'utf8');
  for (const tok of ['#101E32', '#14243B', '#F36B21', '#FFFFFF', '#17191D']) {
    assert.ok(css.includes(tok), `Falta token institucional ${tok} en newar_design.css`);
  }
  for (const bp of ['#F3EEE2', '#FBF8F1', '#B1502E', '#2B3A55', '#211D1A', 'Newsreader']) {
    assert.ok(!css.includes(bp), `No debe permanecer token Blueprint ${bp} en newar_design.css`);
  }
  assert.match(css, /:root\[data-theme=light\]/);
  assert.match(css, /:root\[data-theme=dark\]/);
  assert.match(css, /Inter/);
  assert.match(css, /tabular-nums/);
});

test('index.html carga módulos demo, favicon SVG y no contiene scripts inline', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  assert.ok(html.includes('href="assets/favicon.svg"'));
  assert.ok(html.includes('src="demo_core.js"'));
  assert.ok(html.includes('src="demo_ui.js"'));
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?\S[\s\S]*?<\/script>/i.test(html), 'index.html no debe contener scripts inline');
});

test('documentación comercial y de demostración presente y completa', () => {
  const demoDoc = fs.readFileSync('DEMO_NEWAR.md', 'utf8');
  const valDoc = fs.readFileSync('GUIA_VALIDACION_COMERCIAL_NEWAR.md', 'utf8');
  assert.match(demoDoc, /Recorrido A/i);
  assert.match(demoDoc, /Recorrido B/i);
  assert.match(demoDoc, /Recorrido C/i);
  assert.match(demoDoc, /Reiniciar demo/i);
  assert.match(valDoc, /Capacidades reales hoy vs\. límites declarados/i);
  assert.match(valDoc, /Ciudadano/i);
});

test('workflows de GitHub Actions de pruebas y seguridad están bien configurados', () => {
  const pruebas = fs.readFileSync('.github/workflows/pruebas.yml', 'utf8');
  const seg = fs.readFileSync('.github/workflows/seguridad.yml', 'utf8');
  assert.match(pruebas, /unittest discover -s tests/);
  assert.match(pruebas, /test_modulos_clave\.py/);
  assert.ok(!seg.includes('/tmp/script*.js'), 'seguridad.yml no debe usar el bucle roto de /tmp/script*.js');
  assert.match(seg, /auditoria_seguridad\.py/);
});
