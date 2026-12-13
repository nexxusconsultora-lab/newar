# GUÍA DE INTERFAZ DE CONSULTA Y PRESENTACIÓN DE INFORMACIÓN — NEWAR (ETAPA 9/10)

## 1. Propósito de la Etapa 9

La Etapa 9 conecta las capacidades reales construidas entre las Etapas 1 y 8 con la interfaz web de NEWAR, transformando el catálogo maestro de fuentes (`data/fuentes_index.json`), la trazabilidad documental y epistemológica (`data/trazabilidad_documental.json`) y la cobertura municipal y departamental de Salta en una experiencia de consulta clara, verificable y honesta.

NEWAR conserva su identidad como infraestructura de inteligencia institucional y documental: no promete datos que no existen ni oculta las limitaciones, bloqueos o contradicciones documentales.

## 2. Arquitectura de la interfaz y módulos agregados

La integración de Etapa 9 se realizó preservando íntegramente el diseño editorial (`index.html`, tipografías Newsreader + Inter, paleta crema/tinta y modo oscuro/HUD) y los módulos existentes (`judicial.js`, `poderes.js`, `argentina.js`, `visual.js`, `pulso.js`, `envivo.js`, `elecciones.js`, `modern.js`, `graficos.js`, `conexiones.js`):

- **`consulta_core.js`** (UMD compatible navegador + Node.js):
  - `buildTraceIndex(trazabilidad, fuentesIndex)`: reconstruye cadenas completas `SOURCE -> DOCUMENT -> REPRESENTATION -> OBSERVATION -> EVIDENCE -> [INFERENCE ->] ASSERTION -> ASSERTION_DECISION -> PROJECTION`, indexando por afirmación, sujeto, documento, identificador externo, URL y fuente.
  - `resolveSourceForRecord(record, fuentesIndex)`: vincula registros de nómina, boletines oficiales y sesiones contra `fuentes_index.json` sin inventar coincidencias cuando un dominio no está catalogado.
  - `groupMunicipalitiesByDepto(fuentesIndex)`: agrupa los 60 municipios de Salta por departamento normalizado y computa conteos honestos (`portal_propio_verificado`, `portal_provincial_centralizado`, `sin_portal_verificado`, `con_hcd_propio`).
  - `getInstitutionDetail(fuenteId, fuentesIndex, traceIndex)`: arma la ficha institucional completa de una fuente con todos sus recursos/endpoints, municipios cubiertos y documentos observados.
  - `unifiedSearch(query, datasets, opts)`: búsqueda multi-entidad sobre personas (vigentes, históricas y homónimos separados), fuentes oficiales, municipios, documentos/sesiones, afirmaciones trazadas y eventos.
- **`trazabilidad_ui.js`**:
  - Registra la nueva vista **`#/trazabilidad`** dentro del grupo *Trabajo* en el menú de navegación.
  - Integra cadenas documentales y fuentes institucionales en la ficha de persona (`#/persona/<id>`).
  - Agrega ficha institucional expandible (`Ver ficha institucional`) y cobertura de los 60 municipios en `#/fuentes` (incluyendo deep links `#/fuentes/<fuente_id>`).
  - Agrega el panel de **Municipios del departamento** y cobertura municipal provincial en `#/mapa`.
  - Enriquece `#/oficiales` con diferenciación explícita entre fecha de publicación y fecha de observación, `fuente_id`, confiabilidad y enlaces directos a la cadena documental (`#/trazabilidad/DOC-...`).
  - Amplía `#/buscar` y el buscador rápido (`Ctrl+K` / `/`) con categorías multi-entidad y clasificación de coincidencia (*exacta*, *aproximada*, *histórica*, *rechazada*).
  - Suma métricas de trazabilidad documental en `#/calidad`.

## 3. Inventario real de datos conectados en la UI

| Conjunto de datos | Archivo real conectado | Uso en Etapa 9 |
|---|---|---|
| Registro maestro indexado | `data/fuentes_index.json` | 185 fuentes, 311 recursos específicos y 60 municipios de Salta |
| Trazabilidad documental | `data/trazabilidad_documental.json` | 19 documentos, 23 representaciones, 25 observaciones, 13 evidencias, 1 inferencia, 11 afirmaciones y 13 decisiones append-only |
| Nómina de autoridades | `data/politicians.json` + `data/resoluciones.json` + `data/curriculums.json` | Fichas de persona, cargos vigentes/históricos, homónimos separados |
| Publicaciones oficiales y sesiones | `data/oficiales.json` + `data/orden_del_dia.json` | Enlace por `identificador_externo` hacia documentos trazados y resolución de `fuente_id` |
| Territorio y estadística | `data/geo_salta.json` + `data/censo_salta.json` + `data/indec_salta.json` + `data/provincias_ar.json` | Mapa departamental + cruce con los 60 municipios del catálogo |

**Nota sobre `data/trazabilidad_recolectores.json`:** no se encuentra generado en el repositorio local en esta instancia (se genera al ejecutar los recolectores de Etapa 8 en corrida de actualización). La UI no intenta descargarlo de forma incondicional para evitar errores 404 ni simula corridas de recolección.

## 4. Cómo funciona la experiencia de consulta por perfil de uso

### A. Buscador unificado (`#/buscar` y `Ctrl+K`)
- Acepta operadores existentes (`bloque:`, `depto:`, `cargo:`, `camara:`, `con:cv`, comillas, `-exclusión`) y los combina con búsqueda unificada por categorías: *Todo*, *Personas*, *Fuentes e instituciones*, *Municipios*, *Documentos y sesiones*, *Trazabilidad* y *Eventos*.
- Permite incluir o excluir cargos históricos / no vigentes (`Incluir históricos / no vigentes`).
- Cuando una consulta no arroja coincidencias verificadas, muestra un estado vacío transparente con accesos directos a las secciones reales sin inventar sugerencias ficticias.

### B. Ficha de persona (`#/persona/<id>`)
- Mantiene intactos el aviso de unificación de cargos sucesivos, los avisos de homonimia sin resolver, el cálculo dinámico de vigencia y los currículums con fuentes.
- Agrega la sección **Trazabilidad documental y decisiones**, donde aparecen:
  - Afirmaciones vigentes, históricas y rechazadas asociadas a cualquiera de los IDs de la persona.
  - Citas textuales exactas (distinguiendo **respaldo** de **contradicción**, como en el caso de homonimia del Boletín Oficial N° 22322 pág. 73).
  - Resolución de `fuente_id` y nivel de confiabilidad documental por cargo.

### C. Catálogo de fuentes y ficha institucional (`#/fuentes` y `#/fuentes/<fuente_id>`)
- Muestra métricas de fuentes registradas, recursos específicos, municipios de Salta y fuentes verificadas.
- Cada fuente incluye el botón **Ver ficha institucional**, que despliega organismo responsable, tipo, jurisdicción, alcance geográfico, confiabilidad documental (`A`–`D`), estado de verificación, disponibilidad, última verificación, limitaciones declaradas, campos nulos y todos los recursos/endpoints asociados.

### D. Territorio: 23 departamentos y 60 municipios (`#/mapa`)
- En la vista provincial muestra el resumen real de cobertura municipal de los 60 municipios de Salta.
- Al seleccionar cualquier departamento (por ejemplo Capital u Orán), la barra lateral lista sus municipios individuales indicando explícitamente si poseen **Portal propio verificado**, si dependen únicamente de un **Portal provincial centralizado** (BO Salta / AGPS) o si figuran **Sin portal propio verificado**, junto con sus enlaces ejecutivos y de Concejo Deliberante cuando existen.

### E. Vista de trazabilidad documental (`#/trazabilidad`)
- Permite filtrar por texto libre, estado epistémico (`aceptada`, `rechazada`, `en_conflicto`, `pendiente`), estado canónico (`vigente`, `historica`, `ninguno`), tipo de evidencia (`con contradicción` / `con respaldo`) y disponibilidad documental (`con documento bloqueado o inaccesible`).
- Cada tarjeta reconstruye paso a paso:
  1. Evidencia textual / documental (cita, página, sección, campo, nivel de precisión).
  2. Inferencia derivada (cuando existe).
  3. Observaciones registradas (diferenciando fecha de publicación vs. fecha de observación y limitaciones).
  4. Representaciones técnicas (`original` vs. `derivada`, método de extracción, estado de procesamiento y advertencias).
  5. Documentos y fuentes oficiales (incluyendo estado `bloqueado_o_inaccesible` cuando aplica).
  6. Historial cronológico de decisiones append-only.

## 5. Limitaciones reales visibles y criterio de honestidad

- **Separación epistémica y canónica:** una afirmación rechazada (p. ej. atribución errónea por homonimia) sigue siendo trazable en `#/trazabilidad` y en la ficha de la persona afectada sin convertirse en dato canónico vigente.
- **Fuentes no disponibles o bloqueadas:** documentos como el portal bloqueado consultado durante la verificación censal (`DOC-CENSO-PORTAL-BLOQUEADO`) se muestran explícitamente como `bloqueado o inaccesible` junto con su observación y limitaciones.
- **Cobertura municipal real:** no todos los 60 municipios de Salta cuentan con sitio web oficial operativo; la UI refleja exactamente cuántos tienen portal propio verificado y cuántos solo cobertura provincial centralizada.
- **Sin backend en vivo de recolección:** la interfaz web consulta archivos JSON estáticos del repositorio (`data/*.json`); no ejecuta recolectores desde el navegador ni altera archivos maestros desde el cliente.

## 6. Verificación de la Etapa 9

- Pruebas unitarias en Node (`node --test tests/etapa9_consulta.test.mjs`) sobre `consulta_core.js` y datos reales.
- Pruebas de integración en Python (`python3 -m unittest tests/test_etapa9_ui_integracion.py -v`) cubriendo escenarios A–G.
- Validación de índices y trazabilidad existentes (`scripts/fuentes_index.py verificar` y `scripts/trazabilidad_documental.py verificar`).
- Verificación funcional, responsive (1440×900 y 390×844) y de consola sin errores en navegador real sobre `http://localhost:3000`.

---

## 7. Actualización de cierre integral — Etapa 10/10

En la Etapa 10/10 se incorporó `etapa10_ui.js` y se amplió `consulta_core.js`, `index.html` y `trazabilidad_ui.js` sin eliminar vistas ni módulos de las etapas 1 a 9:

- **`consulta_core.js` (motor analítico y de indexación)**:
  - `buildProcurementIndex`: indexa 109 procedimientos de compras y contrataciones presentes en `data/oficiales.json` (89) y `data/oficiales_archivo.json` (20), extrayendo número de procedimiento (`107`), número de expediente (`3`), tipo contractual y organismo emisor contra `SAL-EJ-CONT`, `NAC-COMP-COMPRAR`, `NAC-COMP-CONTRATAR` y `SAL-COMP-SALTACOMPRA`.
  - `buildOrganizationsIndex`: cruza 233 consultoras/entidades (`data/consultoras.json` + `data/consultoras_news.json`) con 4 organismos públicos contratantes (`237` organizaciones), separando evidencia registral, contractual, institucional y periodística.
  - `buildDocumentCatalog` y `searchDocumentText`: catálogo de 3.984 documentos (`435` con texto extraído, `78` PDFs marcados como escaneados o sin texto extraíble, `1` documento bloqueado explícito y `873` registros históricos) con búsqueda interna por secciones/páginas.
  - `buildPersonTimeline` y `compareEntities`: cronología unificada por fecha (cargos, elecciones, documentos oficiales, sesiones, eventos y trazabilidad) y comparador multi-entidad (`persona`, `cronologia`, `licitacion`, `organizacion`).
  - `unifiedSearch` extendido a 13 dominios reales (`personas`, `licitaciones`, `organizaciones`, `elecciones`, `judicial`, `autoridades`, `poderes`, `fuentes`, `municipios`, `documentos`, `trazabilidad`, `noticias`, `eventos`).
  - Ajuste en `groupMunicipalitiesByDepto` para desglosar exactamente los 60 municipios: `12` con portal ejecutivo propio verificado, `1` con solo HCD propio (`Rosario de la Frontera`), `46` cubiertos solo por portal provincial centralizado y `1` sin portal verificado (`El Potrero`), totalizando `5` con HCD propio.
- **`etapa10_ui.js` (vistas integradas y navegación transversal)**:
  - `#/licitaciones` y `#/licitaciones/<id>`: buscador contractual por número, expediente, organismo o texto, filtros de alcance/archivo y fichas individuales.
  - `#/organizaciones` y `#/organizaciones/<id>`: directorio de empresas, consultoras y organismos contratantes con badges diferenciados de origen de fuente.
  - `#/comparar` y `#/comparar/<tipo>:<id1,id2,...>`: comparador lado a lado de personas, cronologías (con rango de fechas), licitaciones u organizaciones sin inventar puntajes ni rankings.
  - `#/documento` y `#/documento/<id>`: visor documental interno en pantalla con búsqueda resaltada (`<mark>`), ajuste tipográfico (`A-`/`A`/`A+`), copia de extracto, enlaces a cadena de trazabilidad y manejo seguro y explícito de documentos escaneados o bloqueados sin provocar errores de `iframe`.
  - Enriquecimiento de `#/persona/<id>` (cronología con filtros, nota de rigor electoral 2027 y acceso a documentos en visor), `#/mapa` (cruce territorial con autoridades, licitaciones y botón de seguimiento), `#/casos` (seguimientos unificados en `localStorage` bajo `newar_seguimientos_v2`), `#/buscar` (13 dominios y filtros temporales/ámbito) y `#/inicio` (atajos operativos).
- **`index.html`**: carga perezosa (`SRC`) de `ofa`, `jud`, `aut`, `pod`, `elec`, `elnot`, `con` y `conw`, corrección de plantilla en `#/clientes` y carga de `etapa10_ui.js`.

Para el detalle completo de auditoría, pruebas, limitaciones y escenarios de aceptación A–J, consultar [`GUIA_CIERRE_INTEGRAL_NEWAR.md`](./GUIA_CIERRE_INTEGRAL_NEWAR.md).

