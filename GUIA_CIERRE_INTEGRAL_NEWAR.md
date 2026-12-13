# GUÍA DE CIERRE INTEGRAL — NEWAR (ETAPA 10/10)

> Documento de cierre de la **Etapa 10/10** del sistema **NEWAR** (Nexus Consultora). Releva exclusivamente el estado verificable en repositorio, los datos reales cargados, las pruebas ejecutadas y las limitaciones documentadas, preservando todas las guías e informes históricos de las etapas anteriores.

---

## 1. Estado real del proyecto

NEWAR es una plataforma estática de inteligencia institucional, política y documental centrada en la Provincia de Salta y su articulación nacional (Argentina), construida con HTML/CSS/JS en cliente (`index.html` + módulos JS dedicados) y un conjunto de recolectores, validadores e indexadores en Python (`scripts/*.py`) que alimentan archivos JSON versionados en `data/`.

En la Etapa 10/10 quedaron **plenamente integrados en la interfaz web única (`http://localhost:3000`)**:
- Búsqueda unificada de 13 dominios (`#/buscar` y `Ctrl+K`),
- Licitaciones, compras públicas y contrataciones indexadas desde boletines oficiales (`#/licitaciones`),
- Directorio cruzado de empresas, consultoras y organismos contratantes (`#/organizaciones`),
- Cronologías documentales y contraste electoral/judicial en fichas de persona (`#/persona/<id>`),
- Comparador lado a lado de personas, líneas de tiempo, licitaciones y organizaciones (`#/comparar`),
- Visor documental y buscador interno de textos extraídos (`#/documento` y `#/documento/<id>`),
- Trazabilidad epistemológica completa (`SOURCE → DOCUMENT → REPRESENTATION → OBSERVATION → EVIDENCE → [INFERENCE →] ASSERTION → ASSERTION_DECISION → PROJECTION`, `#/trazabilidad`),
- Cobertura territorial diferenciada de los 23 departamentos y 60 municipios de Salta (`#/mapa` y `#/fuentes`),
- Seguimientos persistentes en navegador (`localStorage`, `newar_seguimientos_v2`) integrados en `#/casos`.

La aplicación **no cuenta con backend vivo de recolección desde el navegador** ni pasarelas/planes comerciales (excluidos expresamente en esta etapa): opera sobre instantáneas verificables en `data/*.json` y deja visibles las brechas de frescura, cobertura municipal, documentos escaneados y portales externos bloqueados.

---

## 2. Auditoría de las Etapas 1 a 9

| Etapa | Alcance declarado | Evidencia real en repositorio | Estado real auditado | Brechas o salvedades detectadas |
|---|---|---|---|---|
| **1 — Inventario y diagnóstico** | Relevamiento inicial de módulos UI y scripts | `scripts/test_modulos_clave.py`, estructura modular en raíz y `scripts/` | **Confirmado** | Persiste deuda preexistente de `frame-src` en `auditoria_seguridad.py` por `envivo.js`. |
| **2 — Registro maestro de fuentes** | Esquema y registro único de fuentes oficiales | `data/fuentes_registro.json` (185 fuentes), `data/fuentes_registro.schema.json`, `scripts/validar_fuentes_registro.py`, `GUIA_REGISTRO_FUENTES.md` | **Confirmado (con evolución posterior)** | `tests/test_fuentes_registro.py::test_08` falla por esperar conteo histórico exacto previo a Etapas 5–7; `13` fuentes tienen estado `no_disponible` y `34` `parcialmente_verificada`. |
| **3 — Índice de consultas** | Índice normalizado para consulta rápida | `data/fuentes_index.json` (185 fuentes, 311 recursos, 60 municipios), `scripts/fuentes_index.py` | **Confirmado** | `scripts/fuentes_index.py verificar` pasa; `tests/test_fuentes_index.py` (5 tests históricos: `test_12, 13, 14, 17, 20`) esperan conteos/versión previos a etapas posteriores. |
| **4 — Trazabilidad documental** | Cadena epistemológica append-only | `data/trazabilidad_documental.json` (19 docs, 23 repr., 25 obs., 13 evid., 1 inf., 11 afirm., 13 dec.), `scripts/trazabilidad_documental.py`, `GUIA_TRAZABILIDAD_DOCUMENTAL.md` | **Confirmado** | `scripts/trazabilidad_documental.py verificar` y `tests/test_trazabilidad_documental.py` (13/13) pasan íntegros. Incluye caso real de homonimia rechazada (`BO 22322 pág. 73`) y fuente bloqueada (`DOC-CENSO-PORTAL-BLOQUEADO`). |
| **5 — Fuentes provinciales de Salta** | Registro de poderes, ministerios, entes y compras provinciales | Entradas `SAL-*` en `data/fuentes_registro.json` y `data/fuentes_index.json`, `GUIA_FUENTES_PROVINCIALES_SALTA.md` | **Confirmado parcialmente** | `tests/test_fuentes_provinciales_salta.py` registra 3 fallas por expectativas históricas previas (`test_01, 15, 19`). Cobertura contractual provincial solo refleja lo publicado en Boletín Oficial (`oficiales.json`), sin API directa de Salta Compra. |
| **6 — Fuentes municipales (60 municipios)** | Relevamiento individual de los 60 municipios de Salta | 60 registros `municipios_salta` en `data/fuentes_index.json`, `GUIA_FUENTES_MUNICIPALES_SALTA.md` | **Confirmado con brecha de cobertura real** | Solo `12` municipios tienen ejecutivo propio verificado + `1` con solo HCD propio (`Rosario de la Frontera`); `46` dependen del portal provincial y `1` (`El Potrero`) carece de portal verificado; `5` tienen HCD propio. `tests/test_fuentes_municipales_salta.py::test_01` falla por conteo histórico de totales. |
| **7 — Fuentes nacionales de Argentina** | Catálogo oficial nacional por poderes y organismos | Entradas `NAC-*` en `data/fuentes_registro.json`/`fuentes_index.json`, `GUIA_FUENTES_NACIONALES_ARGENTINA.md`, `tests/test_fuentes_nacionales_argentina.py` | **Confirmado** | Suite `test_fuentes_nacionales_argentina.py` pasa íntegramente; la automatización activa en cliente sigue apoyada sobre los subconjuntos volcados a `data/*.json` y no consulta APIs externas en vivo (ej. COMPR.AR/CONTRAT.AR). |
| **8 — Adaptación de recolectores** | Conexión de recolectores con el registro maestro | `scripts/integracion_fuentes.py`, `GUIA_INTEGRACION_MODULOS_RECOLECTORES.md`, `tests/test_etapa8_integracion.py` | **Parcial en ejecución local** | `test_etapa8_integracion.py` pasa; sin embargo, `data/trazabilidad_recolectores.json` no está pregenerado en la instantánea local (se genera al correr los recolectores) y `data/archivo/2026-10.json` / `2026-11.json` figuran en `data/archivo/index.json` sin archivo local en disco. |
| **9 — Integración UI inicial** | Motor `consulta_core.js`, `trazabilidad_ui.js`, `#/trazabilidad`, `#/fuentes`, `#/mapa` | `consulta_core.js`, `trazabilidad_ui.js`, `tests/etapa9_consulta.test.mjs`, `tests/test_etapa9_ui_integracion.py`, `GUIA_INTERFAZ_CONSULTA_NEWAR.md` | **Confirmado (ampliado en Etapa 10)** | Etapas 9 había dejado aislados `judicial.json`, `elecciones.json`, `autoridades.json`, `poderes.json`, `consultoras.json` respecto al buscador unificado, y faltaban licitaciones, comparador y visor documental. Todos fueron integrados en Etapa 10. |

---

## 3. Archivos revisados

- **Interfaz y núcleo JS**: `index.html`, `consulta_core.js`, `trazabilidad_ui.js`, `judicial.js`, `poderes.js`, `argentina.js`, `visual.js`, `pulso.js`, `envivo.js`, `elecciones.js`, `modern.js`, `graficos.js`, `conexiones.js`.
- **Datos en `data/`**: `fuentes_registro.json`, `fuentes_index.json`, `trazabilidad_documental.json`, `politicians.json`, `curriculums.json`, `resoluciones.json`, `oficiales.json`, `oficiales_archivo.json`, `orden_del_dia.json`, `elecciones.json`, `elecciones_noticias.json`, `judicial.json`, `autoridades.json`, `poderes.json`, `consultoras.json`, `consultoras_news.json`, `news.json`, `events.json`, `geo_salta.json`, `censo_salta.json`, `indec_salta.json`, `provincias_ar.json`, `fuentes_candidatas.json`, `archivo/index.json`.
- **Scripts de validación y seguridad**: `scripts/fuentes_index.py`, `scripts/trazabilidad_documental.py`, `scripts/auditoria_seguridad.py`, `scripts/test_modulos_clave.py`.
- **Suites de prueba y guías**: `tests/etapa9_consulta.test.mjs`, `tests/test_bot.test.mjs`, `tests/test_etapa9_ui_integracion.py`, `tests/test_trazabilidad_documental.py`, `tests/test_fuentes_nacionales_argentina.py`, `tests/test_etapa8_integracion.py`, `tests/test_fuentes_registro.py`, `tests/test_fuentes_index.py`, `tests/test_fuentes_provinciales_salta.py`, `tests/test_fuentes_municipales_salta.py` y las guías `GUIA_*.md`.

---

## 4. Archivos modificados y creados en la Etapa 10/10

- **Modificados**:
  - `index.html`: registro en `SRC` de llaves perezosas (`ofa`, `jud`, `aut`, `pod`, `elec`, `elnot`, `con`, `conw`), corrección de llamadas de plantilla en líneas `3213` y `3242` (`url(...)` → `safe(...)`), carga de `etapa10_ui.js`.
  - `consulta_core.js`: caché `WeakMap` en `resolveSourceForRecord`, corrección de conteo municipal exacto en `groupMunicipalitiesByDepto`, indexación contractual (`buildProcurementIndex`), directorio organizacional (`buildOrganizationsIndex`), catálogo y búsqueda documental (`buildDocumentCatalog`, `searchDocumentText`), cronologías y comparador (`buildPersonTimeline`, `compareEntities`) y `unifiedSearch` en 13 dominios (incluyendo mapeo real de `judicial.json` y `autoridades.json`).
  - `trazabilidad_ui.js`: alineación de métricas municipales en `#/fuentes` y `#/mapa` (12 ejecutivo propio + 1 solo HCD propio + 46 provincial + 1 sin portal = 60), y enlaces `Abrir en visor NEWAR` (`#/documento/...`) desde tarjetas oficiales, cadenas de trazabilidad y listado documental.
  - `GUIA_INTERFAZ_CONSULTA_NEWAR.md`: apéndice de actualización de la Etapa 10/10 (preservando intacto el contenido de la Etapa 9).
- **Creados**:
  - `etapa10_ui.js`: vistas `#/licitaciones`, `#/organizaciones`, `#/comparar`, `#/documento`, enriquecimiento de `#/persona`, `#/buscar`, `Ctrl+K`, `#/sesiones`, `#/mapa`, `#/casos` y `#/inicio`.
  - `tests/etapa10_cierre.test.mjs`: suite unitaria Node (`node:test`) para lógica y escenarios A–J sobre datos reales.
  - `tests/test_etapa10_integracion.py`: suite de integración en Python verificando arquitectura, carga de colecciones reales, seguridad XSS/URL y cobertura de datos.
  - `GUIA_CIERRE_INTEGRAL_NEWAR.md`: este documento de cierre.

---

## 5. Funcionalidades corregidas

1. **Error de plantilla en `#/clientes` (`index.html`)**: reemplazo de `url(c.rep.link)` por `safe(c.rep.link)` en líneas `3213` y `3242`.
2. **Conteo municipal ambiguo (`consulta_core.js` y `trazabilidad_ui.js`)**: separación explícita de `Rosario de la Frontera` (único municipio con HCD propio verificado pero sin portal ejecutivo propio) dentro de `solo_hcd_propio: 1` frente a `ejecutivo_propio_verificado: 12`, sumando `13` con portal propio + `46` solo provincial + `1` sin portal = `60`.
3. **Mapeo de `judicial.json` (`consulta_core.js`)**: corregidos los campos leídos (`nacional.autoridades[].nombre/.cargo/.organismo`, `nacional.estructura[].t/.d/.url`, arreglo de strings `nacional.fueros`, `salta.organos`, `salta.distritos` y `convocatorias`) para que el buscador integral encuentre registros judiciales reales.
4. **Visibilidad de botones condicionales (`etapa10_ui.js`)**: agregada regla CSS `.e10-btn[hidden]{display:none!important}` para que los botones `Comparar seleccionadas →` no se muestren antes de seleccionar al menos 2 elementos.
5. **Rendimiento de resolución de fuentes (`consulta_core.js`)**: indexación con `WeakMap` en `resolveSourceForRecord` para evitar recomputar tablas por cada registro.

---

## 6. Funcionalidades integradas

- Conexión completa de `oficiales_archivo.json` (917 registros históricos), `elecciones.json` (3 comicios + hitos 2027), `elecciones_noticias.json`, `judicial.json`, `autoridades.json`, `poderes.json`, `consultoras.json` (233 entidades) y `consultoras_news.json` dentro de la navegación y búsqueda global de NEWAR.
- Interconexión bidireccional entre: **Persona ↔ Cargos ↔ Documentos Oficiales (`#/documento/...`) ↔ Cadena de Trazabilidad (`#/trazabilidad/...`) ↔ Licitación (`#/licitaciones/...`) ↔ Organización (`#/organizaciones/...`) ↔ Departamento/Municipio (`#/mapa/depto:...`) ↔ Seguimientos (`#/casos`)**.
- Enlaces directos `Abrir documento en visor NEWAR` desde `#/oficiales`, `#/sesiones`, `#/trazabilidad` y `#/persona/<id>`.

---

## 7. Funcionalidades nuevas

- **Licitaciones y contrataciones (`#/licitaciones` y `#/licitaciones/<id>`)**: filtro por texto/número/expediente, alcance e historial; desglose por organismo emisor; visualización explícita de campos ausentes (oferentes, adjudicatarios o montos no publicados en el boletín original).
- **Organizaciones y consultoras (`#/organizaciones` y `#/organizaciones/<id>`)**: directorio unificado de 237 organizaciones (233 consultoras/entidades + 4 organismos contratantes) con badges diferenciados (`Registral`, `Contractual`, `Institucional`, `Periodística`).
- **Cronología documental de persona (`#/persona/<id>`)**: línea temporal ordenada con filtro por categoría y orden cronológico, distinción explícita de fechas verificables vs. registros sin fecha, nota de rigor electoral 2027 y advertencia de no imputación en referencias judiciales.
- **Comparador multi-entidad (`#/comparar`)**: comparación lado a lado de hasta 4 elementos en 4 modos (`persona`, `cronologia`, `licitacion`, `organizacion`), señalando datos faltantes sin asignar puntajes arbitrarios.
- **Visor documental integrado (`#/documento` y `#/documento/<id>`)**: vista sin descarga obligatoria de 3.984 documentos catalogados con buscador interno y resaltado (`<mark>`), zoom de lectura (`A-`/`A`/`A+`), copia de extracto al portapapeles, acceso al enlace oficial externo y manejo explícito de documentos escaneados (`sin_texto_extraible`) o bloqueados (`bloqueado_o_inaccesible`).
- **Seguimientos en navegador (`localStorage`)**: botón `☆ Seguir` / `★ Siguiendo` en fichas de persona, municipios, organizaciones, licitaciones y búsquedas, centralizados en `#/casos`.

---

## 8. Fuentes efectivamente conectadas

- `data/fuentes_index.json`: **185 fuentes**, **311 recursos específicos**, **60 municipios de Salta** (`138 verificada`, `34 parcialmente_verificada`, `13 no_disponible`).
- `data/trazabilidad_documental.json`: **19 documentos**, **23 representaciones**, **25 observaciones**, **13 evidencias**, **1 inferencia**, **11 afirmaciones**, **13 decisiones**.
- `data/politicians.json` (173 filas en nómina), `data/curriculums.json`, `data/resoluciones.json`.
- `data/oficiales.json` (3.000 publicaciones), `data/oficiales_archivo.json` (917 históricas), `data/orden_del_dia.json` (123 registros).
- `data/consultoras.json` (233 entidades y 33 cifras) y `data/consultoras_news.json`.
- `data/elecciones.json` (3 elecciones + hitos), `data/elecciones_noticias.json`, `data/judicial.json` (5 autoridades nacionales + 11 órganos de Salta), `data/autoridades.json`, `data/poderes.json`.
- `data/news.json`, `data/events.json`, `data/geo_salta.json`, `data/censo_salta.json`, `data/indec_salta.json`, `data/provincias_ar.json`.
- Portales de contratación enlazados en índice maestro y cruzados con procedimientos: `SAL-EJ-CONT`, `NAC-COMP-COMPRAR`, `NAC-COMP-CONTRATAR`, `SAL-COMP-SALTACOMPRA`.

---

## 9. Fuentes identificadas pero no integradas en flujo automatizado

- Portales transaccionales dinámicos sin API pública abierta o sin extractor ejecutado sobre esta instantánea: `COMPR.AR` (`NAC-COMP-COMPRAR`), `CONTRAT.AR` (`NAC-COMP-CONTRATAR`), `Salta Compra` (`SAL-COMP-SALTACOMPRA`) y portales judiciales/registrales externos que requieren consulta manual o autenticación. Se catalogan y enlazan desde `#/fuentes` y `#/licitaciones` sin simular descarga directa.
- `data/fuentes_candidatas.json` (9 medios candidatos aún no incorporados al monitor) y `data/trazabilidad_recolectores.json` (no pregenerado en esta instantánea estática).
- Archivos mensuales `data/archivo/2026-10.json` y `data/archivo/2026-11.json` referenciados en `data/archivo/index.json` pero ausentes en disco en esta instantánea (en `#/judicial`, la ausencia local dispara fallback de `J()` hacia GitHub Pages y recibe bloqueo CORS desde `localhost:3000`).

---

## 10. Fuentes bloqueadas o inaccesibles

- `DOC-CENSO-PORTAL-BLOQUEADO` (registrado en `data/trazabilidad_documental.json` como `bloqueado_o_inaccesible`): se expone en `#/trazabilidad` y en `#/documento/DOC-CENSO-PORTAL-BLOQUEADO` con su estado, observación y limitaciones sin intentar incrustar `iframe`.
- `13` fuentes del catálogo `data/fuentes_index.json` con `estado_verificacion: "no_disponible"` y `34` con estado `"parcialmente_verificada"`, visibles en `#/fuentes/<id>`.
- `78` documentos oficiales marcados con `pdf_leido: false` (PDFs escaneados, protegidos o sin texto extraíble en `oficiales.json` / `oficiales_archivo.json`), rotulados en el visor `#/documento` como `PDF sin texto extraíble / requiere OCR`.
- `46` municipios de Salta sin portal ejecutivo propio verificado (dependientes de cobertura provincial centralizada) y `1` municipio sin portal web verificado (`El Potrero`), explicitados en `#/mapa` y `#/fuentes`.

---

## 11. Pruebas ejecutadas y 12. Resultados de cada prueba

| Comando / Verificación | Ámbito | Resultado real verificado |
|---|---|---|
| `node -c consulta_core.js && node -c trazabilidad_ui.js && node -c etapa10_ui.js` | Sintaxis JS cliente | **PASS** (0 errores de sintaxis) |
| `node --test tests/etapa10_cierre.test.mjs tests/etapa9_consulta.test.mjs tests/test_bot.test.mjs` | Pruebas unitarias JS y Escenarios A–J | **38/38 PASS** |
| `python3 -m unittest tests/test_etapa10_integracion.py tests/test_etapa9_ui_integracion.py tests/test_trazabilidad_documental.py tests/test_fuentes_nacionales_argentina.py tests/test_etapa8_integracion.py` | Integración Etapa 10, Etapa 9, trazabilidad, Nación y Etapa 8 | **62/62 PASS** |
| `python3 scripts/test_modulos_clave.py` | Regresión módulos críticos Python | **4/4 PASS** |
| `python3 scripts/fuentes_index.py verificar` | Integridad de `fuentes_index.json` | **OK** |
| `python3 scripts/trazabilidad_documental.py verificar` | Integridad epistemológica e append-only | **OK** |
| `python3 scripts/auditoria_seguridad.py` | Auditoría estática de seguridad en `index.html` | **0 errores nuevos; 1 ERROR preexistente** (`frame-src` con `https://www.youtube-nocookie.com` para `envivo.js`) y **2 AVISOS preexistentes** (`unsafe-inline` y anti-frame) |
| Pruebas históricas de Etapas 2, 3, 5 y 6 (`test_fuentes_registro.py`, `test_fuentes_index.py`, `test_fuentes_provinciales_salta.py`, `test_fuentes_municipales_salta.py`) | Regresión contra expectativas fijas de etapas previas | **Fallas documentadas de conteo histórico**: `test_08` (registro), `test_12,13,14,17,20` (índice), `test_01,15,19` (Salta), `test_01` (municipios). No se alteraron datos históricos ni se debilitaron esos tests. |
| Compilación y linter del proyecto (`compile_applet` + `lint_applet`) | Build y análisis estático | **PASS** (sin errores) |
| Verificación en Chromium headless (`playwright-cli`, `1440×900` y `390×844`) | Navegación real, filtros, timeline, visor `<mark>`, comparador, estado vacío, mobile overflow y consola | **PASS en todas las vistas Etapa 10 (`0` errores JS)**; captura visual en `r1-inicio`, `r1-licitaciones`, `r2-persona`, `r2-organizaciones`, `r2-comparar`, `r2-documento` y `r2-mobile` (`scrollWidth === 390` en 390×844). Al abrir `#/judicial` se observó en consola 404/CORS sobre `data/archivo/2026-11.json` ausente en disco. |

---

## 13. Errores corregidos

- Mismatch de campos reales de `data/judicial.json` en `unifiedSearch` (lectura correcta de `nacional.autoridades`, `nacional.estructura`, `nacional.fueros`, `salta.organos`, `salta.distritos` y `convocatorias`).
- Botones `#lic-cmp-go` y `#org-cmp-go` visibles cuando tenían atributo `hidden` debido a `display:inline-flex` en `.e10-btn`.
- Conteo impreciso de `Rosario de la Frontera` en el resumen municipal (separación de `solo_hcd_propio`).
- Referencias inválidas en `index.html` líneas `3213` y `3242` (`url(...)` → `safe(...)`).
- Búsqueda por términos URL/identificador en `searchDocumentText` preservando tokens alfanuméricos sin mutilar puntos/guiones cuando corresponden.

---

## 14. Errores preexistentes preservados y documentados

- **`scripts/auditoria_seguridad.py`**: falla intencionalmente sobre `frame-src https://www.youtube-nocookie.com` (requerido por el módulo en vivo `envivo.js`) mientras la regla exige `'none'`, y reporta 2 avisos estructurales de la arquitectura de página única (`unsafe-inline` y falta de frame-busting JS).
- **Tests históricos por conteo fijo**: 10 casos repartidos en `test_fuentes_registro.py`, `test_fuentes_index.py`, `test_fuentes_provinciales_salta.py` y `test_fuentes_municipales_salta.py` fallan porque validan totales exactos de etapas tempranas previas a ampliaciones posteriores.
- **Archivo histórico mensual incompleto**: `data/archivo/index.json` declara `2026-10` y `2026-11`, no presentes localmente en `data/archivo/`.

---

## 15. Limitaciones técnicas

- **Instantánea estática en cliente**: sin servidor backend de scraping en tiempo real ni base de datos SQL/Firestore; las actualizaciones dependen de corridas externas de `scripts/`.
- **Cobertura contractual acotada a boletines**: los `109` procedimientos indexados provienen de `oficiales.json` y `oficiales_archivo.json` (`105` de la Municipalidad de Salta); cuando el boletín no publica oferentes o montos finales, el visor lo informa explícitamente sin inferir cifras.
- **Previsualización PDF en origen externo**: muchos portales estatales bloquean `iframe` (`X-Frame-Options` / CSP) o publican PDFs escaneados sin capa OCR (`78` documentos marcados con `pdf_leido: false`). NEWAR muestra el texto ya extraído internamente cuando existe y ofrece apertura directa al original.
- **Datos electorales actuales**: `data/elecciones.json` registra elecciones de 2023 y 2025 junto a la proyección/hito 2027, sin padrón histórico de listas nominales previas a 2023.

---

## 16. Riesgos pendientes

- Desactualización temporal de noticias respecto a la última corrida registrada (`7/12/2026`), advertida de forma visible en la interfaz mediante la barra superior de frescura.
- Falta de descarga local de `2026-10.json` y `2026-11.json` para el historial de `#/judicial` y búsqueda de archivo.
- Posible divergencia en los nombres de `politicians.json` frente a nuevas menciones en prensa por homónimos aún no resueltos (gestionados mediante advertencia visible y decisiones en `#/trazabilidad`).

---

## 17. Instrucciones para reproducir las pruebas

```bash
# 1. Sintaxis JavaScript
node -c consulta_core.js && node -c trazabilidad_ui.js && node -c etapa10_ui.js

# 2. Pruebas unitarias y escenarios A-J en Node.js
node --test tests/etapa10_cierre.test.mjs tests/etapa9_consulta.test.mjs tests/test_bot.test.mjs

# 3. Pruebas de integración y trazabilidad en Python
python3 -m unittest tests/test_etapa10_integracion.py tests/test_etapa9_ui_integracion.py tests/test_trazabilidad_documental.py tests/test_fuentes_nacionales_argentina.py tests/test_etapa8_integracion.py

# 4. Validadores de catálogo, trazabilidad y módulos críticos
python3 scripts/fuentes_index.py verificar
python3 scripts/trazabilidad_documental.py verificar
python3 scripts/test_modulos_clave.py
python3 scripts/auditoria_seguridad.py
```

Para comprobar en navegador real tras iniciar el servidor local en el puerto 3000: abrir `http://localhost:3000/#/inicio`, `http://localhost:3000/#/licitaciones`, `http://localhost:3000/#/organizaciones`, `http://localhost:3000/#/persona/gustavo-saenz`, `http://localhost:3000/#/comparar/persona:gustavo-saenz,snac-flavia-royon`, `http://localhost:3000/#/documento/DOC-OF-BO-SALTA-22322` y `http://localhost:3000/#/mapa/depto:capital` tanto en escritorio (`1440×900`) como en móvil (`390×844`).

---

## 18. Estado final de cada escenario de aceptación

| Escenario | Estado final | Respaldo verificado |
|---|---|---|
| **A — Persona** | **Cumplido** | Ficha `#/persona/gustavo-saenz` integra cargos vigentes/históricos, documentos en `#/documento/...`, noticias, cronología filtrable, trazabilidad y homónimos separados. |
| **B — Candidato** | **Cumplido con límite de datos reales** | Conexión electoral real con `elecciones.json` (`2023`/`2025` + hito `2027`), nota de honestidad cuando una persona no figura en listas cargadas y comparador cronológico lado a lado en `#/comparar`. |
| **C — Licitación** | **Cumplido (sobre alcance de boletines)** | `109` procedimientos reales consultables por número, organismo o texto en `#/licitaciones`, con ficha individual, documentos asociados y declaración explícita de campos ausentes (ej. montos no publicados). |
| **D — Empresa / consultora** | **Cumplido** | `237` organizaciones en `#/organizaciones` diferenciando explícitamente fuentes registrales, contractuales, institucionales y periodísticas. |
| **E — Municipio** | **Cumplido** | Cobertura individual de los 60 municipios en `#/mapa` y `#/fuentes`, con estado real (`12` ejec. propio, `1` solo HCD, `46` provincial, `1` sin portal) y cruce con autoridades/licitaciones. |
| **F — Documento** | **Cumplido** | Visor `#/documento/<id>` con búsqueda interna resaltada (`<mark>`), zoom, enlace al original y manejo honesto de PDFs sin texto extraíble (`78`) y bloqueados (`DOC-CENSO-PORTAL-BLOQUEADO`). |
| **G — Investigación transversal** | **Cumplido** | Búsqueda unificada en 13 dominios (`#/buscar` y `Ctrl+K`) que vincula personas, eventos, documentos, licitaciones, instituciones y noticias sin inventar conexiones. |
| **H — Información histórica** | **Cumplido** | Conservación de cargos finalizados en `buildPersonTimeline` y `#/comparar`, más `917` registros en `oficiales_archivo.json` (`20` licitaciones históricas), diferenciados de los vigentes. |
| **I — Información nueva** | **Cumplido (con límite estático)** | Decisiones y observaciones `append-only` en `trazabilidad_documental.json` comparando fechas de publicación vs. observación, más seguimiento incremental de cambios en `#/casos`. No hay ingestión en vivo desde navegador. |
| **J — Ausencia de información** | **Cumplido** | Búsquedas sin coincidencias (`#/buscar/zxzxzx999_inexistente`), campos contractuales ausentes y fuentes bloqueadas muestran mensajes claros de ausencia o inaccesibilidad sin inventar datos. |

---

## 19. Adenda de cierre integral (Auditoría P0 → P1 → P2 dentro de las 10 etapas)

Con posterioridad al cierre base de las 10 etapas (manteniendo el máximo estricto de 10 etapas, sin crear Etapa 11), se completaron las prioridades auditadas en orden **P0 → P1 → P2**:

### P0 — Correcciones críticas de honestidad y trazabilidad
- Conteo exacto de los 60 municipios salteños (`12` con portal ejecutivo propio + `1` con solo HCD propio + `46` centralizados provinciales + `1` sin portal = `60`).
- Verificación y resincronización de datos reales con marcas de frescura visibles, eliminación de estimaciones implícitas y preservación de las 47 afirmaciones verificables en `data/trazabilidad_documental.json` (`append-only`).
- Política de seguridad CSP estricta (`script-src 'self'`, `frame-src 'none'`), cero manejadores inline (`on*=`) y cero secretos en frontend.

### P1 — Fuentes oficiales prioritarias y conectores deterministas
- **Salta Contrataciones CKAN (`scripts/salta_datos_publicos.py` → `data/salta_contrataciones_ckan.json`)**: `7.225` procedimientos normalizados (`2023-08-31` a `2026-10-14`) y serie histórica (`145.477` publicaciones `2014–2026`), presentados por separado frente a los `109` avisos del Boletín Oficial, con nota metodológica sobre `"Disponible Para Adjudicar"` y declaración explícita de faltantes (`0` CUITs en CKAN, `2.949` sin monto preadjudicado, `853` sin cantidad de ofertas).
- **Padrón Georreferenciado de Obras Públicas de Salta (`data/obras_salta.json`)**: `2.947` obras en `60` municipios y `23` departamentos, cruces municipales con `#/licitaciones#lic-ckan` e integración en `#/mapa`.
- **BCRA APIs Públicas Oficiales (`scripts/bcra_oficial.py` → `data/bcra_oficial.json`)**: variables monetarias v4.0, cotizaciones v1.0, transparencia de plazos fijos v1.0, informe monetario diario y documentación de consulta puntual (`Central de Deudores` y `Cheques Denunciados`), marcando `es_tiempo_real: false` y `"Mensual (no es tiempo real)"` en IPC/REM.
- **Brechas oficiales declaradas y configuradas**: `.env.example` documenta `INDEC_API_TOKEN` y `DINE_TOKEN` en entorno de servidor/recolectores; `NAC-JUS-RNS` declara el corte de actualización al `13/11/2018` en `fuentes_registro.json` y `fuentes_index.json`; `#/organizaciones` y `#/consultoras` separan explícitamente la cobertura periodística de encuestas respecto al registro oficial de la CNE (`NAC-ELEC-CNE`).

### P2 — Consolidación funcional, explicabilidad y señales no acusatorias
- **Consolidación bidireccional de vistas**: enlace contextual claro entre `#/organizaciones`, `#/consultoras` y `#/estadisticas`.
- **Buscador unificado en 16 dominios (`consulta_core.js` / `#/buscar` / `Ctrl+K`)**: suma `ckanContrataciones`, `obras` y `bcra` a los 13 dominios previos.
- **Trazabilidad metodológica en gráficos (`graficos.js`, `#/mapa`, `#/estadisticas`)**: paneles `<details class="fsrc">` desplegables con definición, unidad, período/filtros, fórmula, faltantes/límites, fuente oficial, fecha de corte y descarga CSV.
- **Panel de señales observables en compras públicas (`computeProcurementHeuristics` en `consulta_core.js` y `#/licitaciones#lic-senales`)**: 4 señales descriptivas (`baja_competencia_observable`, `modalidades_acotadas_y_concentracion`, `cambios_estado_fracasos_y_prorrogas`, `limites_comparacion_precios`) con fórmula, limitaciones, explicaciones administrativas benignas y advertencia global no acusatoria.

```bash
# Verificación integral P0 + P1 + P2
node -c app_core.js && node -c consulta_core.js && node -c etapa10_ui.js && node -c newar-consultoras.js && node -c graficos.js
node --test tests/etapa10_cierre.test.mjs tests/p1_p2_integracion.test.mjs tests/etapa9_consulta.test.mjs tests/test_bot.test.mjs
python3 -m unittest tests/test_p1_fuentes_oficiales.py tests/test_etapa10_integracion.py tests/test_etapa9_ui_integracion.py tests/test_trazabilidad_documental.py tests/test_fuentes_nacionales_argentina.py tests/test_etapa8_integracion.py
python3 scripts/test_modulos_clave.py && python3 scripts/fuentes_index.py verificar && python3 scripts/trazabilidad_documental.py verificar && python3 scripts/auditoria_seguridad.py
```

