# GUÍA DE FUENTES OFICIALES NACIONALES DE LA REPÚBLICA ARGENTINA — NEWAR (ETAPA 7/10)

**Versión del registro maestro:** `1.3.0` (`data/fuentes_registro.json`)  
**Fecha de relevamiento en vivo:** `2026-12-09`  
**Índice derivado sincronizado:** `data/fuentes_index.json` (`185` fuentes totales, `311` recursos totales, SHA-256 maestro `c8435ee96df20324...`)  
**Trazabilidad documental compatible:** `data/trazabilidad_documental.json` (Etapa 4/10)

---

## 1. Alcance y resumen cuantitativo

La **Etapa 7/10** amplía el Registro Maestro de Fuentes de NEWAR con un relevamiento exhaustivo, individual y verificado en vivo de las fuentes oficiales nacionales de la **República Argentina**, cubriendo Poder Ejecutivo y ministerios vigentes, Poder Legislativo, Poder Judicial y Ministerio Público, legislación nacional, economía/presupuesto/banca pública, administración tributaria y previsional, organismos de control y transparencia, contrataciones públicas, estadísticas/datos abiertos/geografía, entes reguladores, sistema científico-universitario y empresas del Estado.

| Dimensión del catálogo | Etapa 6 | Etapa 7 (actual) | Variación |
|---|---:|---:|---:|
| Fuentes totales en `data/fuentes_registro.json` | 136 | **185** | **+49** |
| Recursos vinculados en `recursos[]` | 236 | **311** | **+75** |
| Fuentes nacionales (`NAC-*`) | 38 | **87** | **+49** |
| Recursos nacionales (`REC-NAC-*`) | 30 | **105** | **+75** |
| Hallazgos documentales/técnicos (`hallazgos_y_duplicados`) | 17 | **20** | **+3** |

**Distribución actual del segmento nacional (`NAC-*`, 87 fuentes):**

- **Confiabilidad documental:** Nivel `A`: **35**, Nivel `B`: **48**, Nivel `C`: **4**, Nivel `D`: **0**.
- **Estado de verificación (`2026-12-09`):** `verificada`: **73**, `parcialmente_verificada`: **9**, `no_disponible`: **5**.
- **Disponibilidad técnica:** `disponible`: **73**, `degradada`: **5**, `timeout`: **5**, `bloqueada_403`: **2**, `requiere_captcha`: **1**, `requiere_token`: **1**.

## 2. Criterios epistemológicos, verificación técnica y separación de accesos

1. **Preservación de identificadores y archivos previos:** Se conservaron íntegros los 136 `fuente_id` y 236 `recurso_id` de las Etapas 2–6, así como las anotaciones históricas en `observaciones_limitaciones` y `hallazgos_y_duplicados`.
2. **Clasificación institucional estricta:** Las normas, boletines, poderes del Estado, entes de control y registros públicos primarios se clasifican en Nivel `A`; los portales estadísticos, datos abiertos, científicos, ministeriales, banca pública y empresas públicas estatales con datos operativos en Nivel `B`; los canales puramente institucionales/comunicacionales o empresas con cotización mixta (`YPF`, `Aerolíneas`, `Correo Argentino`, `Contenidos Públicos`) en Nivel `C`. Ningún medio privado o fuente secundaria se registra como `A` o `B`.
3. **Separación entre acceso público y sistemas autenticados/restringidos:**
   - **ARCA (`NAC-EJ-ARCA`):** `arca.gob.ar`, `afip.gob.ar`, `argentina.gob.ar/arca`, Aduana y vencimientos son públicos; los servicios transaccionales personales exigen **Clave Fiscal** (`usuario_habilitado`, fuera del alcance de recolección automatizada).
   - **DINE (`NAC-ELEC-DINE`):** El endpoint JSON de resultados provisorios requiere `token_jwt` (`requiere_token`).
   - **PJN (`NAC-JUD-PJN`) y CNE (`NAC-ELEC-CNE`):** El Sistema de Consulta Web (SCW) del PJN y las consultas de padrón/autoridades partidarias requieren resolución humana de **CAPTCHA** (`captcha`), prohibiendo cualquier automatización evasiva.
   - **Datos Abiertos Justicia (`NAC-JUD-DATOS`):** Aunque el catálogo CKAN expone datasets en HTTP 200, su `robots.txt` declara `Disallow: /api/` y `Crawl-Delay: 10`, por lo que NEWAR lo registra como descarga directa de datasets (`verificado_restringido`) sin automatizar `/api/`.
   - **Presupuesto Abierto (`NAC-PRES-PA`):** Las consultas web y descargas en `/sici/` y `/sici/datos-abiertos` operan públicamente, mientras que la API requiere registro gratuito y su ruta heredada `/sici/api/v1/openapi.json` devolvió HTTP 404.
4. **Articulación federal con Salta:** El catálogo mantiene referencia cruzada con universidades y nodos ya registrados en etapas previas (ej. `SAL-EDU-UNSA`, `NAC-ELEC-DINE`, `NAC-EST-INDEC`, `NAC-BO-BORA`).

## 3. Hallazgos técnicos y alertas documentales nacionales (`hallazgos_y_duplicados`)

- **`HAL-DUP-03` (`duplicado_url`):** En poderes.json se repite https://www.argentina.gob.ar/normativa dos veces (en 'eje' y 'leg'), y HCDN aparece como www.diputados.gob.ar en poderes.json mientras que nomina.py y orden_del_dia.py usan www.hcdn.gob.ar. *Acción:* Tratar diputados.gob.ar como recurso/alias institucional de NAC-LEG-HCDN.
- **`HAL-DUP-04` (`duplicado_organismo`):** data/consultoras.json mezcla organismos públicos oficiales (salta_gob, boletin_salta, indec, bcra, dges con url vacía) dentro de un catálogo de consultoras privadas y bancos. *Acción:* En etapas posteriores vincular esos ítems por fuente_id conservando la compatibilidad visual de Consultoras.
- **`HAL-SEC-01` (`fuente_secundaria_indebida`):** 9 de 10 ministros nacionales en poderes.json citan ellitoral.com; 8 gobernadores en provincias_ar.json y filas de politicians.json/curriculums.json citan Wikipedia; hitos de elecciones.json citan notas periodísticas en lugar de acordadas de CNE. *Acción:* Clasificarlas estrictamente como D y contrastarlas contra fuentes A/B en una etapa posterior sin borrar el registro histórico.
- **`HAL-HTTP-01` (`enlace_inseguro_http`):** data/judicial.json contiene enlaces http:// sin TLS (http://www.cipdh.gob.ar/ y http://www.dnrpi.jus.gov.ar/); data/consultoras.json contiene http://www.pbc.gov.cn/en/. *Acción:* Verificar disponibilidad HTTPS antes de migrar; no promover http:// inseguro como fuente validada.
- **`HAL-ACC-01` (`restriccion_acceso`):** www.hcdn.gob.ar devuelve HTTP 403 consistente, economiasalta.gob.ar/noticias/ sufre timeout desde GitHub Actions, y scw.pjn.gov.ar/padron.gob.ar requieren CAPTCHA. *Acción:* Evaluar migración de HCDN hacia datos.hcdn.gob.ar en etapa posterior y mantener consulta manual donde exista CAPTCHA.
- **`HAL-LAG-01` (`desfase_agregador`):** 3 de 4 series de EPH Salta figuran en no_actualizados vía apis.datos.gob.ar respecto al calendario oficial de INDEC. *Acción:* Mantener trazabilidad del agregador (datos.gob.ar) diferenciada de la publicación directa de INDEC.
- **`HAL-NAC-DATOSGOB-521` (`desfase_agregador`):** Durante la verificación en vivo del 2026-12-09, el portal datos.gob.ar devolvió HTTP 502/500 y las APIs apis.datos.gob.ar/series y apis.datos.gob.ar/georef devolvieron HTTP 521 (servidor origen caído). Se degradó su disponibilidad sin eliminar sus endpoints documentados. *Acción:* Monitorear recuperación antes de depender de consultas automáticas en vivo sobre series/georef.
- **`HAL-NAC-BCRA-V4` (`duplicado_url`):** El endpoint /estadisticas/v3.0/monetarias de api.bcra.gob.ar devuelve HTTP 410 Gone el 2026-12-09; el servicio oficial operativo vigente es /estadisticas/v4.0/monetarias junto a /estadisticascambiarias/v1.0/ (HTTP 200 JSON). *Acción:* Consumir exclusivamente v4.0 monetarias y v1.0 cambiarias documentadas en BCRA.
- **`HAL-NAC-WAF-TIMEOUT-01` (`restriccion_acceso`):** Verificación en vivo del 2026-12-09 comprobó restricciones reales en organismos nacionales: WAF 403 en HCDN/Diputados/ANSES/SMN directo, DNS NXDOMAIN en sil.hcdn.gob.ar, SSL inválido en agn.ar y enre.gob.ar (con reemplazo operativo en argentina.gob.ar/enre bajo nombre ENReGE) y timeout en comprar.gob.ar, contratar.gob.ar, mpd.gov.ar y congreso.gob.ar. *Acción:* No eludir WAF ni certificados; priorizar portales alternativos verificados (argentina.gob.ar/anses, argentina.gob.ar/enre, argentina.gob.ar/smn, argentina.gob.ar/onc, datos.jus.gob.ar).

## 4. Directorio completo de fuentes oficiales nacionales (`NAC-*`)

### 4.1 Poder Ejecutivo Nacional y Ministerios vigentes

| ID | Organismo / Fuente | Nivel | Verificación | Disponibilidad | Acceso | Auth | URL canónica | Recursos |
|---|---|---|---|---|---|---|---|---:|
| `NAC-EJ-ARG` | Portal Oficial del Estado Argentino — Organismos y Ministerios | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/ | 4 |
| `NAC-EJ-PRESIDENCIA` | Presidencia de la Nación Argentina | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/presidencia | 1 |
| `NAC-EJ-JEFATURA` | Jefatura de Gabinete de Ministros | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/jefatura | 2 |
| `NAC-EJ-INTERIOR` | Vicejefatura de Gabinete del Interior | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/interior | 0 |
| `NAC-EJ-ECONOMIA` | Ministerio de Economía de la Nación | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/economia | 4 |
| `NAC-EJ-CANCILLERIA` | Ministerio de Relaciones Exteriores, Comercio Internacional y Culto | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.cancilleria.gob.ar/ | 0 |
| `NAC-EJ-CANCILL` | Dirección Nacional del Antártico — Cancillería Argentina | `B` | `parcialmente_verificada` | `disponible` | `html_estatico` | `ninguna` | https://cancilleria.gob.ar/es/iniciativas/dna/divulgacion/sector-antartico-argentino | 0 |
| `NAC-EJ-SEGURIDAD` | Ministerio de Seguridad Nacional | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/seguridad | 0 |
| `NAC-EJ-DEFENSA` | Ministerio de Defensa | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/defensa | 0 |
| `NAC-REG-MINJUS` | Registros Públicos Nacionales y Organismos del Ministerio de Justicia | `A` | `verificada` | `disponible` | `mixto` | `ninguna` | https://www.argentina.gob.ar/justicia | 2 |
| `NAC-EJ-SALUD` | Ministerio de Salud de la Nación | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/salud | 0 |
| `NAC-EJ-CAPHUMANO` | Ministerio de Capital Humano | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/capital-humano | 0 |
| `NAC-EJ-DESREG` | Ministerio de Desregulación y Transformación del Estado | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/desregulacion | 0 |

### 4.2 Poder Legislativo Nacional

| ID | Organismo / Fuente | Nivel | Verificación | Disponibilidad | Acceso | Auth | URL canónica | Recursos |
|---|---|---|---|---|---|---|---|---:|
| `NAC-LEG-CONGRESO` | Portal Unificado del Congreso de la Nación Argentina | `A` | `no_disponible` | `timeout` | `html_estatico` | `ninguna` | https://www.congreso.gob.ar/ | 0 |
| `NAC-LEG-HCDN` | Honorable Cámara de Diputados de la Nación (HCDN) | `A` | `parcialmente_verificada` | `bloqueada_403` | `mixto` | `ninguna` | https://www.hcdn.gob.ar/ | 11 |
| `NAC-LEG-SEN` | Honorable Senado de la Nación | `A` | `verificada` | `disponible` | `mixto` | `ninguna` | https://www.senado.gob.ar/ | 12 |
| `NAC-LEG-BCN` | Biblioteca del Congreso de la Nación (BCN) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://bcn.gob.ar/ | 1 |
| `NAC-LEG-CONECTADAS` | Red Federal Legislaturas Conectadas — Concejos Deliberantes | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.legislaturasconectadas.gob.ar/Concejos/Argentina | 4 |

### 4.3 Poder Judicial de la Nación y Ministerio Público

| ID | Organismo / Fuente | Nivel | Verificación | Disponibilidad | Acceso | Auth | URL canónica | Recursos |
|---|---|---|---|---|---|---|---|---:|
| `NAC-JUD-CSJN` | Corte Suprema de Justicia de la Nación (CSJN) y CIJ | `A` | `verificada` | `disponible` | `mixto` | `ninguna` | https://www.csjn.gov.ar/ | 7 |
| `NAC-JUD-PJN` | Poder Judicial de la Nación (PJN) y Sistema de Consultas Web (SCW) | `A` | `verificada` | `requiere_captcha` | `manual` | `captcha` | https://www.pjn.gov.ar/ | 2 |
| `NAC-JUD-CMAG` | Consejo de la Magistratura de la Nación | `A` | `verificada` | `disponible` | `html_dinamico` | `ninguna` | https://consejomagistratura.gov.ar/ | 2 |
| `NAC-JUD-MPF` | Ministerio Público Fiscal de la Nación (MPF) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.mpf.gob.ar/ | 2 |
| `NAC-JUD-MPD` | Ministerio Público de la Defensa de la Nación (MPD) | `A` | `no_disponible` | `timeout` | `html_estatico` | `ninguna` | https://www.mpd.gov.ar/ | 0 |
| `NAC-JUD-JUSTICIAAR` | Justicia Argentina (Portal Federal de Poderes Judiciales) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.justicia.ar/ | 0 |
| `NAC-JUD-DATOS` | Portal de Datos Abiertos de la Justicia Argentina | `B` | `verificada` | `disponible` | `descarga` | `ninguna` | https://datos.jus.gob.ar/ | 1 |

### 4.4 Publicación Oficial y Repositorios Normativos

| ID | Organismo / Fuente | Nivel | Verificación | Disponibilidad | Acceso | Auth | URL canónica | Recursos |
|---|---|---|---|---|---|---|---|---:|
| `NAC-BO-BORA` | Boletín Oficial de la República Argentina (BORA) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.boletinoficial.gob.ar/ | 4 |
| `NAC-NORM-INFOLEG` | InfoLEG — Información Legislativa y Documental | `A` | `parcialmente_verificada` | `degradada` | `html_estatico` | `ninguna` | https://servicios.infoleg.gob.ar/ | 2 |
| `NAC-NORM-SAIJ` | SAIJ — Sistema Argentino de Información Jurídica | `A` | `verificada` | `disponible` | `html_dinamico` | `ninguna` | https://www.saij.gob.ar/ | 2 |

### 4.5 Economía, Hacienda, Finanzas y Bancos Públicos

| ID | Organismo / Fuente | Nivel | Verificación | Disponibilidad | Acceso | Auth | URL canónica | Recursos |
|---|---|---|---|---|---|---|---|---:|
| `NAC-ECON-HACIENDA` | Secretaría de Hacienda (Presupuesto, CGN y Coordinación Fiscal) | `A` | `verificada` | `disponible` | `mixto` | `ninguna` | https://www.argentina.gob.ar/economia/sechacienda | 4 |
| `NAC-PRES-PA` | Presupuesto Abierto de la República Argentina | `B` | `verificada` | `disponible` | `mixto` | `api_key_gratuita` | https://www.presupuestoabierto.gob.ar/ | 2 |
| `NAC-ECON-TGN` | Tesorería General de la Nación (TGN) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/economia/tesoreria-general-de-la-nacion | 0 |
| `NAC-ECON-FINANZAS` | Secretaría de Finanzas — Deuda Pública y Licitaciones del Tesoro | `A` | `verificada` | `disponible` | `mixto` | `ninguna` | https://www.argentina.gob.ar/economia/finanzas | 2 |
| `NAC-FIN-BCRA` | Banco Central de la República Argentina (BCRA) | `B` | `verificada` | `disponible` | `api_rest` | `ninguna` | https://www.bcra.gob.ar/ | 5 |
| `NAC-REG-CNV` | Comisión Nacional de Valores (CNV) | `A` | `verificada` | `disponible` | `html_dinamico` | `ninguna` | https://www.cnv.gov.ar/ | 0 |
| `NAC-FIN-BNA` | Banco de la Nación Argentina (BNA) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.bna.com.ar/ | 0 |
| `NAC-FIN-BICE` | Banco de Inversión y Comercio Exterior (BICE) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.bice.com.ar/ | 0 |

### 4.6 Administración Tributaria, Trabajo y Seguridad Social

| ID | Organismo / Fuente | Nivel | Verificación | Disponibilidad | Acceso | Auth | URL canónica | Recursos |
|---|---|---|---|---|---|---|---|---:|
| `NAC-EJ-ARCA` | Agencia de Recaudación y Control Aduanero (ARCA, ex AFIP) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/arca | 4 |
| `NAC-EJ-ANSES` | Administración Nacional de la Seguridad Social (ANSES) | `B` | `parcialmente_verificada` | `bloqueada_403` | `html_dinamico` | `ninguna` | https://www.anses.gob.ar/ | 1 |
| `NAC-SEG-SSSALUD` | Superintendencia de Servicios de Salud (SSSalud) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/sssalud | 0 |
| `NAC-SEG-PAMI` | INSSJP — PAMI (Instituto Nacional de Servicios Sociales para Jubilados y Pensionados) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.pami.org.ar/ | 0 |
| `NAC-SEG-SRT` | Superintendencia de Riesgos del Trabajo (SRT) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/srt | 0 |

### 4.7 Organismos de Control, Anticorrupción y Transparencia

| ID | Organismo / Fuente | Nivel | Verificación | Disponibilidad | Acceso | Auth | URL canónica | Recursos |
|---|---|---|---|---|---|---|---|---:|
| `NAC-CTRL-AGN` | Auditoría General de la Nación (AGN) | `A` | `parcialmente_verificada` | `degradada` | `pdf` | `ninguna` | https://agn.ar/ | 0 |
| `NAC-CTRL-SIGEN` | Sindicatura General de la Nación (SIGEN) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/sigen | 0 |
| `NAC-CTRL-OA` | Oficina Anticorrupción (OA) | `A` | `verificada` | `disponible` | `manual` | `usuario_habilitado` | https://www.argentina.gob.ar/anticorrupcion | 1 |
| `NAC-CTRL-AAIP` | Agencia de Acceso a la Información Pública (AAIP) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/aaip | 0 |
| `NAC-CTRL-PTN` | Procuración del Tesoro de la Nación (PTN) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/procuraciondeltesoro | 0 |
| `NAC-CTRL-DPN` | Defensoría del Pueblo de la Nación | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.dpn.gob.ar/ | 2 |
| `NAC-CTRL-UIF` | Unidad de Información Financiera (UIF) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/uif | 0 |

### 4.8 Contrataciones Públicas e Infraestructura

| ID | Organismo / Fuente | Nivel | Verificación | Disponibilidad | Acceso | Auth | URL canónica | Recursos |
|---|---|---|---|---|---|---|---|---:|
| `NAC-COMP-COMPRAR` | COMPR.AR — Sistema Electrónico de Contrataciones de la Administración Nacional | `A` | `no_disponible` | `timeout` | `html_dinamico` | `ninguna` | https://comprar.gob.ar/ | 0 |
| `NAC-COMP-CONTRATAR` | CONTRAT.AR — Sistema Electrónico de Obra Pública Nacional | `A` | `no_disponible` | `timeout` | `html_dinamico` | `ninguna` | https://contratar.gob.ar/ | 0 |
| `NAC-COMP-ONC` | Oficina Nacional de Contrataciones (ONC) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/onc | 0 |
| `NAC-INF-MAPAINV` | MapaInversiones — Obras Públicas Nacionales | `B` | `parcialmente_verificada` | `degradada` | `html_dinamico` | `ninguna` | https://mapainversiones.obraspublicas.gob.ar/ | 0 |
| `NAC-INF-VIALIDAD` | Dirección Nacional de Vialidad (Vialidad Nacional) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/vialidad-nacional | 0 |

### 4.9 Estadísticas, Datos Abiertos, Cartografía y Elecciones

| ID | Organismo / Fuente | Nivel | Verificación | Disponibilidad | Acceso | Auth | URL canónica | Recursos |
|---|---|---|---|---|---|---|---|---:|
| `NAC-EST-INDEC` | Instituto Nacional de Estadística y Censos (INDEC) y Censo 2022 | `B` | `verificada` | `disponible` | `descarga` | `ninguna` | https://www.indec.gob.ar/ | 7 |
| `NAC-EST-DATOSGOB` | Datos Argentina — Portal Nacional de Datos Públicos (CKAN, Series de Tiempo y GeoRef) | `B` | `parcialmente_verificada` | `degradada` | `api_rest` | `ninguna` | https://datos.gob.ar/ | 2 |
| `NAC-GEO-IGN` | Instituto Geográfico Nacional (IGN) | `B` | `verificada` | `disponible` | `descarga` | `ninguna` | https://www.ign.gob.ar/ | 3 |
| `NAC-ELEC-CNE` | Cámara Nacional Electoral (CNE) y Padrón Electoral | `A` | `verificada` | `disponible` | `mixto` | `captcha` | https://www.electoral.gob.ar/ | 1 |
| `NAC-ELEC-DINE` | Dirección Nacional Electoral (DINE) — Resultados Provisorios | `B` | `verificada` | `requiere_token` | `api_rest` | `token_jwt` | https://resultados.mininterior.gob.ar/ | 1 |

### 4.10 Entes Reguladores, Ciencia, Tecnología y Universidades

| ID | Organismo / Fuente | Nivel | Verificación | Disponibilidad | Acceso | Auth | URL canónica | Recursos |
|---|---|---|---|---|---|---|---|---:|
| `NAC-REG-ENRE` | Ente Nacional Regulador de la Electricidad (ENRE) | `A` | `parcialmente_verificada` | `degradada` | `html_estatico` | `ninguna` | https://www.enre.gob.ar/ | 1 |
| `NAC-REG-ENARGAS` | Ente Nacional Regulador del Gas / ENReGE (ex ENARGAS) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.enargas.gob.ar/ | 2 |
| `NAC-REG-ENACOM` | Ente Nacional de Comunicaciones (ENACOM) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.enacom.gob.ar/ | 2 |
| `NAC-REG-CNRT` | Comisión Nacional de Regulación del Transporte (CNRT) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/cnrt | 0 |
| `NAC-REG-ANAC` | Administración Nacional de Aviación Civil (ANAC) | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/anac | 0 |
| `NAC-REG-ANMAT` | ANMAT — Administración Nacional de Medicamentos, Alimentos y Tecnología Médica | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/anmat | 0 |
| `NAC-REG-SENASA` | SENASA — Servicio Nacional de Sanidad y Calidad Agroalimentaria | `A` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/senasa | 0 |
| `NAC-CIEN-CONICET` | CONICET — Consejo Nacional de Investigaciones Científicas y Técnicas | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.conicet.gov.ar/ | 1 |
| `NAC-CIEN-INTI` | Instituto Nacional de Tecnología Industrial (INTI) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/inti | 0 |
| `NAC-CIEN-INTA` | Instituto Nacional de Tecnología Agropecuaria (INTA) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/inta | 0 |
| `NAC-CIEN-CNEA` | Comisión Nacional de Energía Atómica (CNEA) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/cnea | 0 |
| `NAC-CIEN-CONAE` | Comisión Nacional de Actividades Espaciales (CONAE) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/conae | 0 |
| `NAC-CIEN-SMN` | Servicio Meteorológico Nacional (SMN) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/smn | 0 |
| `NAC-CIEN-SNRD` | Sistema Nacional de Repositorios Digitales (SNRD) | `B` | `no_disponible` | `timeout` | `html_dinamico` | `ninguna` | https://repositoriosdigitales.mincyt.gob.ar/ | 0 |
| `NAC-EDU-UNIV` | Subsecretaría de Políticas Universitarias (Sistema Universitario Nacional) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/educacion/universidades | 1 |
| `NAC-EDU-CIN` | Consejo Interuniversitario Nacional (CIN) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.cin.edu.ar/ | 0 |
| `NAC-EDU-UBA` | Universidad de Buenos Aires (UBA) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.uba.ar/ | 0 |
| `NAC-EDU-UNLP` | Universidad Nacional de La Plata (UNLP) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://unlp.edu.ar/ | 0 |
| `NAC-EDU-UNC` | Universidad Nacional de Córdoba (UNC) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.unc.edu.ar/ | 0 |
| `NAC-EJ-EDUCAR` | Portal Educ.ar — Datos de las provincias argentinas | `B` | `parcialmente_verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.educ.ar/recursos/70370/datos-de-las-provincias-argentinas | 0 |

### 4.11 Empresas Públicas, Sociedades del Estado y Medios Públicos

| ID | Organismo / Fuente | Nivel | Verificación | Disponibilidad | Acceso | Auth | URL canónica | Recursos |
|---|---|---|---|---|---|---|---|---:|
| `NAC-EMP-AYSA` | Agua y Saneamientos Argentinos S.A. (AySA) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.aysa.com.ar/ | 0 |
| `NAC-EMP-ARSAT` | ARSAT S.A. — Empresa Argentina de Soluciones Satelitales | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.arsat.com.ar/ | 0 |
| `NAC-EMP-CORREO` | Correo Oficial de la República Argentina S.A. | `C` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.correoargentino.com.ar/ | 0 |
| `NAC-EMP-AEROLINEAS` | Aerolíneas Argentinas S.A. | `C` | `verificada` | `disponible` | `html_dinamico` | `ninguna` | https://www.aerolineas.com.ar/ | 0 |
| `NAC-EMP-ENARSA` | Energía Argentina S.A. (ENARSA) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.energia-argentina.com.ar/ | 0 |
| `NAC-EMP-NASA` | Nucleoeléctrica Argentina S.A. (NA-SA) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.na-sa.com.ar/ | 0 |
| `NAC-EMP-TRENES` | Trenes Argentinos Operaciones (SOFSE) | `B` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.argentina.gob.ar/transporte/trenes-argentinos | 0 |
| `NAC-EMP-YPF` | YPF S.A. (Participación Estatal Mayoritaria) | `C` | `verificada` | `disponible` | `html_estatico` | `ninguna` | https://www.ypf.com/ | 0 |
| `NAC-MED-CONTENIDOS` | Medios Públicos Nacionales en YouTube (TV Pública, Encuentro, Pakapaka) | `C` | `verificada` | `disponible` | `html_dinamico` | `ninguna` | https://www.youtube.com/user/TVPublicaArgentina | 0 |

## 5. Recursos vinculados (`REC-NAC-*`), APIs verificadas y datasets descargables

### 5.1 APIs REST y servicios geoespaciales verificados en vivo (`2026-12-09`)

- **`NAC-LEG-SEN` — Honorable Senado de la Nación** (`verificada`, `disponible`):
  - `https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarListadoSenadores/json`
  - `https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarListadoSenadoresHistorico/json`
  - `https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarListadoComisiones/json/todas`
  - `https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarListadoVersionesTac/json`
  - `https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarNormativaVigente/json`
- **`NAC-EST-DATOSGOB` — Datos Argentina — Portal Nacional de Datos Públicos (CKAN, Series de Tiempo y GeoRef)** (`parcialmente_verificada`, `degradada`):
  - `https://apis.datos.gob.ar/series/api/series/`
  - `https://apis.datos.gob.ar/georef`
- **`NAC-GEO-IGN` — Instituto Geográfico Nacional (IGN)** (`verificada`, `disponible`):
  - `https://wms.ign.gob.ar/geoserver/ows?service=WMS&request=GetCapabilities`
- **`NAC-FIN-BCRA` — Banco Central de la República Argentina (BCRA)** (`verificada`, `disponible`):
  - `https://api.bcra.gob.ar/estadisticas/v4.0/monetarias`
  - `https://api.bcra.gob.ar/estadisticascambiarias/v1.0/Maestros/Divisas`
  - `https://api.bcra.gob.ar/estadisticascambiarias/v1.0/Cotizaciones`
- **`NAC-ELEC-DINE` — Dirección Nacional Electoral (DINE) — Resultados Provisorios** (`verificada`, `requiere_token`):
  - `https://resultados.mininterior.gob.ar/api/resultados/getResultados`

### 5.2 Catálogo de recursos específicos por fuente (`105` `REC-NAC-*`)

| Recurso ID | Fuente ID | Tipo | Método | Verificación | Nombre | URL |
|---|---|---|---|---|---|---|
| `REC-NAC-BO-CUARTA` | `NAC-BO-BORA` | `boletin` | `html_dinamico` | `verificada` | Boletín Oficial de la Nación — 4ª Sección (Dominios .ar) | https://www.boletinoficial.gob.ar/seccion/cuarta |
| `REC-NAC-BO-PRIMERA` | `NAC-BO-BORA` | `boletin` | `html_estatico` | `verificada` | BORA — 1ª Sección (Legislación y Avisos Oficiales) | https://www.boletinoficial.gob.ar/seccion/primera |
| `REC-NAC-BO-SEGUNDA` | `NAC-BO-BORA` | `boletin` | `html_dinamico` | `verificada` | Boletín Oficial de la Nación — 2ª Sección (Sociedades) | https://www.boletinoficial.gob.ar/seccion/segunda |
| `REC-NAC-BO-TERCERA` | `NAC-BO-BORA` | `boletin` | `html_dinamico` | `verificada` | Boletín Oficial de la Nación — 3ª Sección (Contrataciones) | https://www.boletinoficial.gob.ar/seccion/tercera |
| `REC-NAC-CONICET-RI` | `NAC-CIEN-CONICET` | `documentos` | `html_dinamico` | `verificada` | CONICET — Repositorio Institucional CONICET Digital | https://ri.conicet.gov.ar/ |
| `REC-NAC-DPN-INFORMES` | `NAC-CTRL-DPN` | `documentos` | `pdf` | `verificada` | Defensoría del Pueblo de la Nación — Informes Anuales | https://www.dpn.gob.ar/informesIIyPP.php |
| `REC-NAC-DPN-TRANSPARENCIA` | `NAC-CTRL-DPN` | `institucional` | `html_estatico` | `verificada` | Defensoría del Pueblo de la Nación — Transparencia | https://www.dpn.gob.ar/transparencia.php |
| `REC-NAC-OA-DDJJ` | `NAC-CTRL-OA` | `datos_abiertos` | `descarga` | `verificada` | OA — Declaraciones Juradas Patrimoniales Integrales (CSV/ZIP) | https://datos.jus.gob.ar/dataset/declaraciones-juradas-patrimoniales-integrales |
| `REC-NAC-FINANZAS-DEUDA` | `NAC-ECON-FINANZAS` | `estadisticas` | `mixto` | `verificada` | Secretaría de Finanzas — Informes de Deuda Pública | https://www.argentina.gob.ar/economia/finanzas/deuda-publica |
| `REC-NAC-FINANZAS-LICITACIONES` | `NAC-ECON-FINANZAS` | `documentos` | `html_estatico` | `verificada` | Secretaría de Finanzas — Licitaciones del Tesoro | https://www.argentina.gob.ar/economia/finanzas/licitaciones |
| `REC-NAC-HACIENDA-CUENTA` | `NAC-ECON-HACIENDA` | `presupuesto` | `pdf` | `verificada` | Contaduría General de la Nación — Cuenta de Inversión | https://www.argentina.gob.ar/economia/sechacienda/cgn/cuentainversion |
| `REC-NAC-HACIENDA-ESTAD` | `NAC-ECON-HACIENDA` | `estadisticas` | `mixto` | `verificada` | Secretaría de Hacienda — Información Estadística Fiscal | https://www.argentina.gob.ar/economia/sechacienda/infoestadistica |
| `REC-NAC-HACIENDA-FISCAL-PROV` | `NAC-ECON-HACIENDA` | `estadisticas` | `mixto` | `verificada` | Subsecretaría de Coordinación Fiscal Provincial (Coparticipación y Provincias) | https://www.argentina.gob.ar/economia/sechacienda/coordinacion-fiscal-provincial |
| `REC-NAC-HACIENDA-PRESUP` | `NAC-ECON-HACIENDA` | `presupuesto` | `mixto` | `verificada` | Subsecretaría de Presupuesto / Oficina Nacional de Presupuesto | https://www.argentina.gob.ar/economia/sechacienda/presupuesto |
| `REC-NAC-UNIV-PRESUP` | `NAC-EDU-UNIV` | `presupuesto` | `html_estatico` | `verificada` | Dirección Nacional de Presupuesto, Control e Información Universitaria | https://www.argentina.gob.ar/capital-humano/educacion/universidades/direccion-nacional-de-presupuesto-control-e-informacion-universitaria |
| `REC-NAC-ANSES-ARG` | `NAC-EJ-ANSES` | `institucional` | `html_estatico` | `verificada` | ANSES en Argentina.gob.ar (canal público sin WAF 403) | https://www.argentina.gob.ar/anses |
| `REC-NAC-AFIP-PORTAL` | `NAC-EJ-ARCA` | `institucional` | `html_dinamico` | `verificada` | Dominio histórico AFIP operativo | https://www.afip.gob.ar/ |
| `REC-NAC-ARCA-ADUANA` | `NAC-EJ-ARCA` | `institucional` | `html_estatico` | `verificada` | Dirección General de Aduanas — ARCA | https://www.argentina.gob.ar/arca/aduana |
| `REC-NAC-ARCA-PORTAL` | `NAC-EJ-ARCA` | `institucional` | `html_dinamico` | `verificada` | Portal operativo ARCA (arca.gob.ar) | https://www.arca.gob.ar/ |
| `REC-NAC-ARCA-VENCIMIENTOS` | `NAC-EJ-ARCA` | `normativa` | `html_estatico` | `verificada` | Calendario de Vencimientos Tributarios ARCA | https://www.argentina.gob.ar/arca/vencimientos |
| `REC-NAC-EJ-JUSTICIA` | `NAC-EJ-ARG` | `institucional` | `html_estatico` | `verificada` | Ministerio de Justicia de la Nación (en argentina.gob.ar) | https://www.argentina.gob.ar/justicia |
| `REC-NAC-EJ-NORMATIVA` | `NAC-EJ-ARG` | `normativa` | `html_estatico` | `verificada` | Portal de Normativa Argentina (en argentina.gob.ar) | https://www.argentina.gob.ar/normativa |
| `REC-NAC-EJ-ORGANISMOS` | `NAC-EJ-ARG` | `organigrama` | `html_estatico` | `verificada` | Directorio de Organismos del Estado Nacional | https://www.argentina.gob.ar/organismos |
| `REC-NAC-EJ-TRAMITES` | `NAC-EJ-ARG` | `institucional` | `html_estatico` | `verificada` | Portal Oficial de Trámites del Estado Argentino | https://www.argentina.gob.ar/tramitar |
| `REC-NAC-ECON-AGRICULTURA` | `NAC-EJ-ECONOMIA` | `estadisticas` | `html_estatico` | `verificada` | Secretaría de Agricultura, Ganadería y Pesca | https://www.argentina.gob.ar/economia/agricultura |
| `REC-NAC-ECON-ENERGIA` | `NAC-EJ-ECONOMIA` | `institucional` | `html_estatico` | `verificada` | Secretaría de Energía de la Nación | https://www.argentina.gob.ar/economia/energia |
| `REC-NAC-ECON-INDUSTRIA` | `NAC-EJ-ECONOMIA` | `institucional` | `html_estatico` | `verificada` | Secretaría de Industria y Comercio | https://www.argentina.gob.ar/economia/industria-comercio-y-pyme |
| `REC-NAC-ECON-MINERIA` | `NAC-EJ-ECONOMIA` | `institucional` | `html_estatico` | `verificada` | Secretaría de Minería de la Nación | https://www.argentina.gob.ar/economia/mineria |
| `REC-NAC-JEF-AMBIENTE` | `NAC-EJ-JEFATURA` | `institucional` | `html_estatico` | `verificada` | Secretaría de Turismo, Ambiente y Deportes | https://www.argentina.gob.ar/jefatura/turismo-ambiente-y-deportes |
| `REC-NAC-JEF-INNOVACION` | `NAC-EJ-JEFATURA` | `institucional` | `html_estatico` | `verificada` | Secretaría de Innovación, Ciencia y Tecnología | https://www.argentina.gob.ar/jefatura/innovacion-ciencia-y-tecnologia |
| `REC-NAC-CASAROSADA` | `NAC-EJ-PRESIDENCIA` | `institucional` | `html_estatico` | `parcialmente_verificada` | Casa Rosada — Portal Presidencial | https://www.casarosada.gob.ar/ |
| `REC-NAC-ELEC-PADRON` | `NAC-ELEC-CNE` | `padron` | `manual` | `verificada` | Consulta Pública del Padrón Electoral Nacional | https://www.padron.gob.ar |
| `REC-NAC-ELEC-DINE-API` | `NAC-ELEC-DINE` | `api` | `api_rest` | `verificada` | API DINE getResultados | https://resultados.mininterior.gob.ar/api/resultados/getResultados |
| `REC-NAC-DATOSGOB-GEOREF` | `NAC-EST-DATOSGOB` | `api` | `api_rest` | `verificada` | API GeoRef — Normalización de Datos Geográficos | https://apis.datos.gob.ar/georef |
| `REC-NAC-DATOSGOB-SERIES` | `NAC-EST-DATOSGOB` | `api` | `api_rest` | `verificada` | API de Series de Tiempo de Datos Argentina | https://apis.datos.gob.ar/series/api/series/ |
| `REC-NAC-INDEC-BASES` | `NAC-EST-INDEC` | `datos_abiertos` | `descarga` | `verificada` | INDEC — Bases de Datos y Microdatos (EPH / Censos) | https://www.indec.gob.ar/indec/web/Institucional-Indec-BasesDeDatos |
| `REC-NAC-INDEC-CENSO-NAC` | `NAC-EST-INDEC` | `documentos` | `pdf` | `verificada` | INDEC — Censo 2022 Portal General y Viviendas Colectivas | https://www.indec.gob.ar/ftp/cuadros/poblacion/censo2022_viviendas_colectivas.pdf |
| `REC-NAC-INDEC-CENSO-PORTAL` | `NAC-EST-INDEC` | `estadisticas` | `html_estatico` | `verificada` | INDEC — Portal Censo Nacional de Población, Hogares y Viviendas 2022 | https://censo.gob.ar/ |
| `REC-NAC-INDEC-CENSO-SALTA` | `NAC-EST-INDEC` | `estadisticas` | `descarga` | `verificada` | INDEC — Censo 2022 Resultados Definitivos de Salta | https://censo.gob.ar/index.php/datos_definitivos_salta/ |
| `REC-NAC-INDEC-INFORMES` | `NAC-EST-INDEC` | `estadisticas` | `pdf` | `verificada` | INDEC — Informes Técnicos Oficiales | https://www.indec.gob.ar/indec/web/Institucional-Indec-InformesTecnicos |
| `REC-NAC-INDEC-IPC` | `NAC-EST-INDEC` | `estadisticas` | `mixto` | `verificada` | INDEC — Índice de Precios al Consumidor (IPC) | https://www.indec.gob.ar/indec/web/Nivel4-Tema-3-5-31 |
| `REC-NAC-INDEC-POBLACION` | `NAC-EST-INDEC` | `estadisticas` | `mixto` | `verificada` | INDEC — Demografía y Población | https://www.indec.gob.ar/indec/web/Nivel3-Tema-2-41 |
| `REC-NAC-BCRA-API` | `NAC-FIN-BCRA` | `api` | `api_rest` | `verificada` | API Pública del BCRA | https://api.bcra.gob.ar/ |
| `REC-NAC-BCRA-API-CAMBIARIAS` | `NAC-FIN-BCRA` | `api` | `api_rest` | `verificada` | BCRA API v1.0 — Estadísticas Cambiarias | https://api.bcra.gob.ar/estadisticascambiarias/v1.0/Cotizaciones |
| `REC-NAC-BCRA-API-V4` | `NAC-FIN-BCRA` | `api` | `api_rest` | `verificada` | BCRA API v4.0 — Estadísticas Monetarias | https://api.bcra.gob.ar/estadisticas/v4.0/monetarias |
| `REC-NAC-BCRA-APIS-DOC` | `NAC-FIN-BCRA` | `documentos` | `html_estatico` | `verificada` | BCRA — Catálogo y Documentación Oficial de APIs | https://www.bcra.gob.ar/apis-banco-central/ |
| `REC-NAC-BCRA-ESTADISTICAS` | `NAC-FIN-BCRA` | `estadisticas` | `html_estatico` | `verificada` | BCRA — Estadísticas e Indicadores | https://www.bcra.gob.ar/estadisticas-indicadores/ |
| `REC-NAC-IGN-GEOPORTAL` | `NAC-GEO-IGN` | `institucional` | `html_dinamico` | `verificada` | IGN — GeoPortal Nacional | https://geoportal.ign.gob.ar/ |
| `REC-NAC-IGN-MAPAS-PROV` | `NAC-GEO-IGN` | `datos_abiertos` | `descarga` | `verificada` | IGN — Descargas de Mapas Provinciales | https://www.ign.gob.ar/AreaServicios/Descargas/MapasProvinciales |
| `REC-NAC-IGN-WMS` | `NAC-GEO-IGN` | `api` | `api_rest` | `verificada` | IGN — Servicio OGC WMS GetCapabilities | https://wms.ign.gob.ar/geoserver/ows?service=WMS&request=GetCapabilities |
| `REC-NAC-CMAG-CONCURSOS` | `NAC-JUD-CMAG` | `institucional` | `html_dinamico` | `verificada` | Consejo de la Magistratura — Concursos de Magistrados | https://consejomagistratura.gov.ar/index.php/concursos/ |
| `REC-NAC-CMAG-TRANSPARENCIA` | `NAC-JUD-CMAG` | `datos_abiertos` | `html_estatico` | `verificada` | Consejo de la Magistratura — Transparencia y Participación | https://consejomagistratura.gov.ar/index.php/transparencia-y-participacion-ciudadana/ |
| `REC-NAC-CSJN-ACORDADAS` | `NAC-JUD-CSJN` | `normativa` | `html_dinamico` | `verificada` | CSJN — Acordadas | https://www.csjn.gov.ar/decisiones/acordadas |
| `REC-NAC-CSJN-CONCURSOS` | `NAC-JUD-CSJN` | `institucional` | `html_estatico` | `verificada` | CSJN — Concursos y Personal Judicial | https://www.csjn.gov.ar/transparencia/personal-judicial/concursos |
| `REC-NAC-CSJN-ESTADISTICAS` | `NAC-JUD-CSJN` | `estadisticas` | `html_estatico` | `verificada` | CSJN — Datos Estadísticos y Transparencia | https://www.csjn.gov.ar/transparencia/datos-estadisticos |
| `REC-NAC-CSJN-JUECES` | `NAC-JUD-CSJN` | `autoridades` | `html_estatico` | `verificada` | CSJN — Integración actual (Ministros) | https://www.csjn.gov.ar/institucional/jueces |
| `REC-NAC-CSJN-JURISPRUDENCIA` | `NAC-JUD-CSJN` | `normativa` | `html_dinamico` | `verificada` | Secretaría de Jurisprudencia CSJN (Sumarios y Fallos) | https://sjconsulta.csjn.gov.ar/sjconsulta/ |
| `REC-NAC-CSJN-RESOLUCIONES` | `NAC-JUD-CSJN` | `normativa` | `html_dinamico` | `verificada` | CSJN — Resoluciones | https://www.csjn.gov.ar/decisiones/resoluciones |
| `REC-NAC-CSJN-TRIBUNALES` | `NAC-JUD-CSJN` | `documentos` | `html_dinamico` | `verificada` | CSJN — Tribunales Federales y Nacionales (ex CIJ) | https://www.csjn.gov.ar/tribunales-federales-nacionales/inicio.html |
| `REC-NAC-JUS-MAGISTRADOS` | `NAC-JUD-DATOS` | `datos_abiertos` | `descarga` | `verificada` | Nómina de Magistrados Justicia Federal y Nacional | https://datos.jus.gob.ar/dataset/magistrados-justicia-federal-y-de-la-justicia-nacional |
| `REC-NAC-MPF-MAPA` | `NAC-JUD-MPF` | `institucional` | `html_estatico` | `verificada` | MPF — Mapa Nacional de Fiscalías Federales | https://www.mpf.gob.ar/mapa-fiscalias/ |
| `REC-NAC-MPF-PROCURACION` | `NAC-JUD-MPF` | `autoridades` | `html_estatico` | `parcialmente_verificada` | MPF — Procuración General de la Nación y Mapa de Fiscalías | https://www.mpf.gob.ar/procuracion-general/ |
| `REC-NAC-PJN-ESTADISTICAS` | `NAC-JUD-PJN` | `estadisticas` | `html_estatico` | `parcialmente_verificada` | PJN — Estadísticas del Poder Judicial de la Nación | https://estadisticas.pjn.gov.ar/07_estadisticas/estadisticas/07_estadisticas/index.php |
| `REC-NAC-PJN-SCW` | `NAC-JUD-PJN` | `expedientes` | `manual` | `verificada` | PJN — Sistema de Consultas Web (SCW) | https://scw.pjn.gov.ar/scw/home.seam |
| `REC-NAC-BCN-LEGISLACION` | `NAC-LEG-BCN` | `normativa` | `html_estatico` | `verificada` | BCN — Información Legislativa y Parlamentaria | https://bcn.gob.ar/publicaciones/informacion-legislativa-y-parlamentaria |
| `REC-NAC-LC-AGUARAY` | `NAC-LEG-CONECTADAS` | `institucional` | `html_estatico` | `verificada` | Ficha HCD Aguaray en Legislaturas Conectadas (ID 248) | https://www.legislaturasconectadas.gob.ar/Legislatura/248/Concejo-Deliberante-de-Aguaray |
| `REC-NAC-LC-CACHI` | `NAC-LEG-CONECTADAS` | `institucional` | `html_estatico` | `verificada` | Ficha HCD Cachi en Legislaturas Conectadas (ID 290) | https://www.legislaturasconectadas.gob.ar/Legislatura/290/Concejo-Deliberante-de-Cachi |
| `REC-NAC-LC-GUEMES` | `NAC-LEG-CONECTADAS` | `institucional` | `html_estatico` | `verificada` | Ficha HCD General Güemes en Legislaturas Conectadas (ID 262) | https://www.legislaturasconectadas.gob.ar/Legislatura/262/Concejo-Deliberante-de-General-Guemes |
| `REC-NAC-LC-SALTA` | `NAC-LEG-CONECTADAS` | `institucional` | `html_estatico` | `verificada` | Ficha HCD Salta Capital en Legislaturas Conectadas (ID 140) | https://www.legislaturasconectadas.gob.ar/Legislatura/140/Concejo-Deliberante-de-la-ciudad-de-Salta |
| `REC-NAC-HCDN-ALT-DOMINIO` | `NAC-LEG-HCDN` | `institucional` | `html_estatico` | `parcialmente_verificada` | HCDN — Dominio institucional alternativo (diputados.gob.ar) | https://www.diputados.gob.ar/ |
| `REC-NAC-HCDN-BLOQUES` | `NAC-LEG-HCDN` | `nomina` | `html_estatico` | `no_disponible` | HCDN — Nómina de diputados por bloque | https://www.hcdn.gob.ar/diputados/diputados-por-bloque.html |
| `REC-NAC-HCDN-COMISIONES` | `NAC-LEG-HCDN` | `institucional` | `html_estatico` | `parcialmente_verificada` | HCDN — Comisiones | https://www.diputados.gob.ar/comisiones/index.html |
| `REC-NAC-HCDN-DATOS` | `NAC-LEG-HCDN` | `datos_abiertos` | `descarga` | `parcialmente_verificada` | HCDN — Portal de Datos Abiertos | https://datos.hcdn.gob.ar/ |
| `REC-NAC-HCDN-ORDENES` | `NAC-LEG-HCDN` | `orden_del_dia` | `html_estatico` | `parcialmente_verificada` | HCDN — Órdenes del Día | https://www.diputados.gob.ar/secparl/dclp/ordenes_del_dia/ |
| `REC-NAC-HCDN-PLAN-LABOR` | `NAC-LEG-HCDN` | `orden_del_dia` | `html_estatico` | `no_disponible` | HCDN — Plan de Labor y Temario | https://www.hcdn.gob.ar/secparl/dclp/plan_de_labor/plt.html |
| `REC-NAC-HCDN-PROYECTOS` | `NAC-LEG-HCDN` | `orden_del_dia` | `html_dinamico` | `parcialmente_verificada` | HCDN — Proyectos Parlamentarios | https://www.diputados.gob.ar/proyectos/index.html |
| `REC-NAC-HCDN-SIL` | `NAC-LEG-HCDN` | `normativa` | `html_dinamico` | `no_disponible` | HCDN — Sistema de Información Legislativa (SIL) | https://sil.hcdn.gob.ar/ |
| `REC-NAC-HCDN-TAQUIGRAFICAS` | `NAC-LEG-HCDN` | `documentos` | `html_estatico` | `parcialmente_verificada` | HCDN — Versiones Taquigráficas | https://www.diputados.gob.ar/secparl/dtaqui/versiones/ |
| `REC-NAC-HCDN-TV` | `NAC-LEG-HCDN` | `canal_vivo` | `html_dinamico` | `verificada` | Diputados TV (canal oficial en YouTube) | https://www.youtube.com/channel/UC5KfW9_wv4tqbIPgY8tMG-w |
| `REC-NAC-HCDN-VOTACIONES` | `NAC-LEG-HCDN` | `datos_abiertos` | `html_dinamico` | `parcialmente_verificada` | HCDN — Votaciones Nominales | https://votaciones.hcdn.gob.ar/ |
| `REC-NAC-SEN-ACTAS` | `NAC-LEG-SEN` | `orden_del_dia` | `html_estatico` | `verificada` | Senado de la Nación — Actas de Labor Parlamentaria | https://www.senado.gob.ar/parlamentario/parlamentaria/actas |
| `REC-NAC-SEN-AUTORIDADES` | `NAC-LEG-SEN` | `autoridades` | `html_estatico` | `verificada` | Senado de la Nación — Autoridades | https://www.senado.gob.ar/autoridades |
| `REC-NAC-SEN-BLOQUES` | `NAC-LEG-SEN` | `nomina` | `html_estatico` | `verificada` | Senado — Senadores por Bloque | https://www.senado.gob.ar/senadores/listados/agrupados-por-bloques |
| `REC-NAC-SEN-COMISIONES` | `NAC-LEG-SEN` | `institucional` | `html_estatico` | `verificada` | Senado — Comisiones Permanentes y Bicamerales | https://www.senado.gob.ar/parlamentario/comisiones/?active=bicamerales |
| `REC-NAC-SEN-DATOS` | `NAC-LEG-SEN` | `datos_abiertos` | `descarga` | `parcialmente_verificada` | Senado de la Nación — Micrositio de Datos Abiertos | https://www.senado.gob.ar/micrositios/DatosAbiertos |
| `REC-NAC-SEN-JSON-COMISIONES` | `NAC-LEG-SEN` | `api` | `api_rest` | `verificada` | Senado API JSON — Comisiones | https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarListadoComisiones/json/todas |
| `REC-NAC-SEN-JSON-NORM` | `NAC-LEG-SEN` | `api` | `api_rest` | `verificada` | Senado API JSON — Normativa Vigente | https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarNormativaVigente/json |
| `REC-NAC-SEN-JSON-SEN-HIST` | `NAC-LEG-SEN` | `api` | `api_rest` | `verificada` | Senado API JSON — Histórico de Senadores | https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarListadoSenadoresHistorico/json |
| `REC-NAC-SEN-JSON-SENADORES` | `NAC-LEG-SEN` | `api` | `api_rest` | `verificada` | Senado API JSON — Nómina de Senadores | https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarListadoSenadores/json |
| `REC-NAC-SEN-JSON-TAC` | `NAC-LEG-SEN` | `api` | `api_rest` | `verificada` | Senado API JSON — Versiones Taquigráficas | https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarListadoVersionesTac/json |
| `REC-NAC-SEN-ORDEN-DIA` | `NAC-LEG-SEN` | `orden_del_dia` | `html_estatico` | `verificada` | Senado — Órdenes del Día | https://www.senado.gob.ar/parlamentario/parlamentaria/ordenDelDia |
| `REC-NAC-SEN-TAQUIGRAFICAS` | `NAC-LEG-SEN` | `documentos` | `html_dinamico` | `verificada` | Senado — Buscador de Versiones Taquigráficas | https://www.senado.gob.ar/parlamentario/sesiones/busquedaTac |
| `REC-NAC-INFOLEG-BOLETIN` | `NAC-NORM-INFOLEG` | `normativa` | `html_dinamico` | `verificada` | InfoLEG — Consulta por Boletín Oficial | https://servicios.infoleg.gob.ar/infolegInternet/verBoletin.do |
| `REC-NAC-INFOLEG-DATASET` | `NAC-NORM-INFOLEG` | `datos_abiertos` | `descarga` | `verificada` | Base de Datos Legislativos InfoLEG (Dataset CSV/ZIP) | https://datos.jus.gob.ar/dataset/base-de-datos-legislativos-infoleg |
| `REC-NAC-SAIJ-DATOS-PROV` | `NAC-NORM-SAIJ` | `datos_abiertos` | `descarga` | `verificada` | Base SAIJ de Normativa Provincial (CSV descargable) | https://datos.jus.gob.ar/dataset/base-saij-de-normativa-provincial |
| `REC-NAC-SAIJ-HOME` | `NAC-NORM-SAIJ` | `normativa` | `html_dinamico` | `verificada` | SAIJ — Portal de búsqueda normativa y jurisprudencia | https://www.saij.gob.ar/home |
| `REC-NAC-PA-DATOS` | `NAC-PRES-PA` | `datos_abiertos` | `descarga` | `verificada` | Presupuesto Abierto — Datos Abiertos | https://www.presupuestoabierto.gob.ar/sici/datos-abiertos |
| `REC-NAC-PA-SICI` | `NAC-PRES-PA` | `presupuesto` | `html_dinamico` | `verificada` | Presupuesto Abierto — Plataforma SICI | https://www.presupuestoabierto.gob.ar/sici/ |
| `REC-NAC-ENACOM-AUTORIDADES` | `NAC-REG-ENACOM` | `autoridades` | `html_estatico` | `verificada` | ENACOM — Autoridades | https://www.enacom.gob.ar/autoridades_p1964 |
| `REC-NAC-ENACOM-NORMATIVA` | `NAC-REG-ENACOM` | `normativa` | `html_dinamico` | `verificada` | ENACOM — Resoluciones y Normativa | https://www.enacom.gob.ar/normativas/enacom |
| `REC-NAC-ENARGAS-MARCO` | `NAC-REG-ENARGAS` | `normativa` | `html_estatico` | `verificada` | ENReGE / ENARGAS — Marco Regulatorio del Gas | https://www.enargas.gob.ar/secciones/normativa/marco-regulatorio.php |
| `REC-NAC-ENARGAS-TARIFAS` | `NAC-REG-ENARGAS` | `normativa` | `html_estatico` | `verificada` | ENReGE / ENARGAS — Resoluciones y Tarifas Vigentes | https://www.enargas.gob.ar/secciones/precios-y-tarifas/resoluciones-tarifas-vigentes.php |
| `REC-NAC-ENRE-ENREGE` | `NAC-REG-ENRE` | `normativa` | `html_estatico` | `verificada` | ENReGE Electricidad (ex ENRE) en Argentina.gob.ar | https://www.argentina.gob.ar/enre |
| `REC-NAC-MINJUS-PTN` | `NAC-REG-MINJUS` | `institucional` | `html_estatico` | `parcialmente_verificada` | Procuración del Tesoro de la Nación (PTN) | https://www.ptn.gob.ar/ |
| `REC-NAC-MINJUS-REPET` | `NAC-REG-MINJUS` | `normativa` | `html_estatico` | `parcialmente_verificada` | Registro Público de Personas y Entidades vinculadas a actos de Terrorismo (RePET) | https://repet.jus.gob.ar/ |

## 6. Fuentes con bloqueos, fallas TLS, caídas o acceso restringido (registro honesto)

| Fuente ID | Organismo | Estado | Disponibilidad | Observación verificada |
|---|---|---|---|---|
| `NAC-EJ-ANSES` | Administración Nacional de la Seguridad Social (ANSES) | `parcialmente_verificada` | `bloqueada_403` | Solo datos agregados y normativa oficial. Verificación Etapa 7 (2026-12-09): www.anses.gob.ar y /transparencia/datos-abiertos devuelven HTTP 403 WAF al acceso automatizado; canal institucional alternativo verificado HTTP 200 en https://www.argentina.gob.ar/anses. Trámites personales requieren autenticación. |
| `NAC-EJ-CANCILL` | Dirección Nacional del Antártico — Cancillería Argentina | `parcialmente_verificada` | `disponible` | Ya citada en data/provincias_ar.json. |
| `NAC-EJ-EDUCAR` | Portal Educ.ar — Datos de las provincias argentinas | `parcialmente_verificada` | `disponible` | Es difusión educativa de superficies del IGN; conviene referenciar directamente a NAC-GEO-IGN. |
| `NAC-NORM-INFOLEG` | InfoLEG — Información Legislativa y Documental | `parcialmente_verificada` | `degradada` | Imprescindible para comprobar si una norma nacional sigue vigente o fue modificada. Verificación Etapa 7 (2026-12-09): raíz servicios.infoleg.gob.ar devuelve HTTP 403, pero /infolegInternet/verBoletin.do (HTTP 200) y el dataset descargable completo en datos.jus.gob.ar/dataset/base-de-datos-legislativos-infoleg (HTTP 200, CSV/ZIP) operan normalmente. |
| `NAC-PRES-PA` | Presupuesto Abierto de la República Argentina | `verificada` | `disponible` | La API requiere clave gratuita registrada (openapi.json devolvió 404 en /sici/api/v1/openapi.json); las descargas y consultas web en /sici/ y /sici/datos-abiertos operan con HTTP 200 OK sin clave. Verificación Etapa 7 (2026-12-09). |
| `NAC-COMP-COMPRAR` | COMPR.AR — Sistema Electrónico de Contrataciones de la Administración Nacional | `no_disponible` | `timeout` | El portal vivo usa ASP.NET/WebForms y controles anti-bot; automatizar solo vía datasets abiertos en datos.gob.ar. Verificación Etapa 7 (2026-12-09): timeout de conexión en comprar.gob.ar y NXDOMAIN en datosabiertos.comprar.gob.ar; se complementa con NAC-COMP-ONC (HTTP 200). |
| `NAC-COMP-CONTRATAR` | CONTRAT.AR — Sistema Electrónico de Obra Pública Nacional | `no_disponible` | `timeout` | Útil para seguimiento de infraestructura nacional en Salta. Verificación Etapa 7 (2026-12-09): timeout de conexión en contratar.gob.ar; se complementa con NAC-COMP-ONC (HTTP 200). |
| `NAC-LEG-HCDN` | Honorable Cámara de Diputados de la Nación (HCDN) | `parcialmente_verificada` | `bloqueada_403` | www.hcdn.gob.ar devuelve HTTP 403 en nomina_status.json y orden_del_dia_status.json (34 fallos seguidos). En poderes.json figura además el dominio espejo diputados.gob.ar. Verificación Etapa 7 (2026-12-09): robots.txt devuelve HTTP 200 Allow: /, pero hcdn.gob.ar, diputados.gob.ar, votaciones.hcdn.gob.ar y datos.hcdn.gob.ar devuelven HTTP 403 WAF a clientes automatizados; sil.hcdn.gob.ar presenta DNS NXDOMAIN. |
| `NAC-JUD-PJN` | Poder Judicial de la Nación (PJN) y Sistema de Consultas Web (SCW) | `verificada` | `requiere_captcha` | scw.pjn.gov.ar requiere consulta estrictamente manual. |
| `NAC-JUD-MPD` | Ministerio Público de la Defensa de la Nación (MPD) | `no_disponible` | `timeout` | Nótese uso dual de dominio mpd.gov.ar (en judicial.json) y mpd.gob.ar (en buscador): unificados bajo esta fuente. Verificación Etapa 7 (2026-12-09): timeout en https://www.mpd.gov.ar/ y robots.txt. |
| `NAC-EST-DATOSGOB` | Datos Argentina — Portal Nacional de Datos Públicos (CKAN, Series de Tiempo y GeoRef) | `parcialmente_verificada` | `degradada` | En data/indec_salta.json 3 de 4 series aparecen en no_actualizados respecto al calendario de publicación de INDEC: requiere cotejo periódico. Verificación Etapa 7 (2026-12-09): portal datos.gob.ar devuelve HTTP 502/500 y apis.datos.gob.ar (Series de Tiempo y GeoRef) devuelve HTTP 521 (servidor origen caído en la fecha de corte). Se conservan los endpoints documentados sin alterarlos. |
| `NAC-REG-ENRE` | Ente Nacional Regulador de la Electricidad (ENRE) | `parcialmente_verificada` | `degradada` | Identificada para contexto regulatorio nacional (en Salta regula distribución SAL-REG-ENRESP). Verificación Etapa 7 (2026-12-09): www.enre.gob.ar falla por SSL hostname mismatch; la ficha oficial vigente en argentina.gob.ar/enre responde HTTP 200 bajo denominación 'ENReGE - Electricidad (ex ENRE)'. |
| `NAC-CTRL-AGN` | Auditoría General de la Nación (AGN) | `parcialmente_verificada` | `degradada` | Nótese el dominio oficial .ar (no .gob.ar): un filtro ingenuo por .gob.ar la excluiría erróneamente. Verificación Etapa 7 (2026-12-09): agn.ar y www.agn.gob.ar presentan SSL CERTIFICATE_VERIFY_FAILED (unable to get local issuer certificate). |
| `NAC-CTRL-OA` | Oficina Anticorrupción (OA) | `verificada` | `disponible` | Prohibido recolectar anexos reservados o datos personales privados de funcionarios. Verificación Etapa 7 (2026-12-09): HTTP 200 OK en argentina.gob.ar/anticorrupcion y dataset DDJJ 2024 en datos.jus.gob.ar. |
| `NAC-ELEC-CNE` | Cámara Nacional Electoral (CNE) y Padrón Electoral | `verificada` | `disponible` | padron.gob.ar está en data/elecciones.json pero el hito aún cita diarios para explicar el cronograma en lugar de la Acordada CNE. Prohibido automatizar consultas del padrón. |
| `NAC-ELEC-DINE` | Dirección Nacional Electoral (DINE) — Resultados Provisorios | `verificada` | `requiere_token` | Entrega recuento provisorio (no definitivo). Integrada en scripts/elecciones.py mediante adaptador_dine_api. |
| `NAC-LEG-CONGRESO` | Portal Unificado del Congreso de la Nación Argentina | `no_disponible` | `timeout` | Verificada el 2026-12-09: timeout de conexión en www.congreso.gob.ar; la actividad legislativa operativa se cubre vía HCDN, Senado y Biblioteca del Congreso (BCN). |
| `NAC-INF-MAPAINV` | MapaInversiones — Obras Públicas Nacionales | `parcialmente_verificada` | `degradada` | Verificada el 2026-12-09: certificado SSL vencido (certificate has expired); se registra como fuente degradada para conservación histórica. |
| `NAC-CIEN-SNRD` | Sistema Nacional de Repositorios Digitales (SNRD) | `no_disponible` | `timeout` | Verificada el 2026-12-09: timeout de conexión en repositoriosdigitales.mincyt.gob.ar. |

## 7. Consultas rápidas, verificación y mantenimiento

- **Validación e indexación derivada (Etapa 3):**
  - `python3 scripts/fuentes_index.py generar`
  - `python3 scripts/fuentes_index.py verificar`
  - `python3 scripts/fuentes_index.py buscar --ambito nacional --api`
  - `python3 scripts/fuentes_index.py buscar --texto "BCRA" --ambito nacional`
- **Trazabilidad documental (Etapa 4):**
  - `python3 scripts/trazabilidad_documental.py generar`
  - `python3 scripts/trazabilidad_documental.py verificar`
- **Pruebas automatizadas de Etapa 7:**
  - `python3 -m unittest tests/test_fuentes_nacionales_argentina.py -v`
- **Nota sobre pruebas históricas de Etapas 2–6:** Las suites `tests/test_fuentes_registro.py`, `tests/test_fuentes_index.py`, `tests/test_fuentes_provinciales_salta.py` y `tests/test_fuentes_municipales_salta.py` fijaron recuentos o versiones de etapas anteriores (`1.0.0`, `1.1.0`, `1.2.0`) y no fueron modificadas conforme a la regla de preservación de etapas previas.
- **Regla de mantenimiento:** No eliminar ni renombrar `fuente_id` ni `recurso_id` históricos ante migraciones de dominio (como `afip.gob.ar -> arca.gob.ar`, `enre.gob.ar -> argentina.gob.ar/enre [ENReGE]` o `bcra/v3.0 -> v4.0`); actualizar `estado_verificacion`, `disponibilidad` y registrar la traza en `observaciones_limitaciones` y `hallazgos_y_duplicados`.
