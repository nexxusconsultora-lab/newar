# GUÍA DE FUENTES MUNICIPALES DE SALTA — NEWAR (ETAPA 6/10)

**Versión del registro maestro:** `1.2.0` (`data/fuentes_registro.json`)  
**Fecha de relevamiento en vivo:** `2026-12-08` a `2026-12-09`  
**Índice derivado sincronizado:** `data/fuentes_index.json` (`136` fuentes, `236` recursos, `60` municipios)  
**Trazabilidad documental compatible:** `data/trazabilidad_documental.json` (Etapa 4/10)

---

## 1. Alcance y resumen cuantitativo

La **Etapa 6/10** realizó un relevamiento individual y verificado en vivo de los **60 municipios de los 23 departamentos de la Provincia de Salta**, evaluando sus sitios web propios, concejos deliberantes, boletines y cartas orgánicas, portales tributarios y de control, micrositios provinciales y canales oficiales acreditados.

| Dimensión del catálogo | Etapa 5 | Etapa 6 (actual) | Variación |
|---|---:|---:|---:|
| Fuentes totales en `data/fuentes_registro.json` | 113 | **136** | **+23** |
| Recursos vinculados en `recursos[]` | 87 | **236** | **+149** |
| Fuentes municipales (`MUN-*`) | 16 | **33** | **+17** |
| Fuentes provinciales (`SAL-*`) | 43 | **48** | **+5** |
| Hallazgos técnicos/documentales (`hallazgos_y_duplicados`) | 13 | **17** | **+4** |
| Municipios relevados individualmente | 60 (esquema base) | **60 / 60 (categorías A–H)** | **100% relevado** |

## 2. Criterios de oficialidad, verificación técnica y clasificación

1. **Verificación en vivo:** Cada dominio, subpágina, PDF de Carta Orgánica, micrositio y enlace de red social fue comprobado mediante solicitudes HTTP/TLS/DNS y lectura de `robots.txt` (`2026-12-08` y `2026-12-09`).

2. **Distinción estricta de naturaleza de origen (`clasificacion_origen_fuente`):**

   - **`propia_municipal` (12 municipios):** Poseen portal web ejecutivo municipal propio y operativo (`Salta`, `San Lorenzo`, `San Ramón de la Nueva Orán`, `Tartagal`, `Cafayate`, `San José de los Cerrillos`, `La Caldera`, `Campo Quijano`, `General Enrique Mosconi`, `Tolar Grande`, `Aguas Blancas`, `Hipólito Yrigoyen`).

   - **`compartida_provincial_con_micrositio_propio` (6 municipios):** Publican información propia dentro de la red multisitio oficial provincial `municipios.salta.gob.ar/` (`General Güemes`, `Embarcación`, `Pichanal`, `La Viña`, `Guachipas`, `Las Lajitas`).

   - **`propia_caida_con_respaldo_centralizado` (1 municipio):** `San José de Metán` (`MUN-MET-EJ` / `metan.gov.ar` sin resolución DNS actualmente), cubierto mediante sistemas provinciales.

   - **`solo_centralizada_provincial_o_nacional` (41 municipios):** Carecen de portal web ejecutivo propio operativo (o solo mantienen plantilla vacía de noviembre de 2022), pero cuentan con cobertura oficial verificada mediante `SAL-BO-MUN`, `SAL-BO-CARTAS` (cuando tienen Carta Orgánica), `SAL-DGR-MUN` (si adhieren), `SAL-CTRL-AGPS-MUN`, `SAL-DA-PORTAL` y `SAL-ELEC-TES`. Dentro de este grupo, **`Rosario de la Frontera`** cuenta además con portal propio verificado de su Concejo Deliberante (`MUN-RF-HCD`, por lo que suma `13` en `estado_digital == "portal_propio_verificado"`).

3. **Portales turísticos y sectoriales:** Sitios como `chicoana.tur.ar`, `cachi.tur.ar`, `turismolacaldera.gob.ar`, `seclantas.gob.ar`, `lapoma.com.ar` y `sanantoniodeloscobres.com.ar` se clasifican en la **Categoría H** y nunca se computan como portales ejecutivos administrativos.

4. **Redes sociales y canales (`Categoría G`):** Solo se registran perfiles cuya titularidad institucional surge explícitamente de enlaces en el portal oficial municipal o en el directorio federal `Legislaturas Conectadas` (`NAC-LEG-CONECTADAS`).

## 3. Nuevas fuentes compartidas provinciales/federales y hallazgos críticos

### Fuentes transversales de cobertura municipal

- **`SAL-BO-MUN`** (`https://boletinoficialsalta.gob.ar/Municipios.php`, Nivel **A**, `verificada`): **60/60** fichas `Detalle_Municipio.php` verificadas con HTTP 200.

- **`SAL-BO-CARTAS`** (`https://boletinoficialsalta.gob.ar/Cartas_Organicas.php`, Nivel **A**, `verificada`): **26/26** Cartas Orgánicas Municipales en PDF verificadas HTTP 200 + `Ley_Municipios.php`.

- **`SAL-DGR-MUN`** (`https://municipios.dgrsalta.gov.ar/`, Nivel **A**, `verificada`): **24** municipios adheridos con ruta tributaria propia verificada.

- **`SAL-CTRL-AGPS-MUN`** (`https://agps.salta.gob.ar/municipios`, Nivel **A**, `verificada`): Portal activo de la Auditoría General de la Provincia de Salta para municipios (`/informes/buscador` y `municipios.agpsalta.gob.ar/login`), que complementa al dominio histórico caído `auditoria.salta.gov.ar` (`SAL-CTRL-AGP`).

- **`SAL-EJ-MUN-RED`** (`https://municipios.salta.gob.ar/`, Nivel **B**, `verificada`): Red Provincial de Municipios de Salta.

- **`NAC-LEG-CONECTADAS`** (`https://www.legislaturasconectadas.gob.ar/Concejos/Argentina`, Nivel **B**, `verificada`): Perfiles oficiales confirmados para concejos de **Salta Capital** (`140`), **Aguaray** (`248`), **General Güemes** (`262`) y **Cachi** (`290`).


### Hallazgos técnicos y alertas documentales (`Etapa 6`)

- **`HAL-MUN-HOMONIMIAS-01` (desfase_agregador):** Homonimias interprovinciales detectadas durante verificación viva: www.generalguemes.gob.ar pertenece a Villa General Güemes (Formosa), NO a General Güemes (Salta); sanlorenzo.gob.ar pertenece a San Lorenzo (Santa Fe), NO a Villa San Lorenzo (Salta); generalviamonte.gob.ar corresponde a Los Toldos (Buenos Aires); y cmoldes.com.ar corresponde a Coronel Moldes (Córdoba).

- **`HAL-MUN-PLANTILLAS-2022` (enlace_placeholder):** En el multisite municipios.salta.gob.ar existen 11 micrositios municipales (cachi, lamerced, chicoana, elcarril, camposanto, aguaray, ballivian, tartagal, lacaldera, rosariodelerma, moldes) que responden HTTP 200 pero contienen únicamente entradas de plantilla genéricas de noviembre 2022 ('Salta y alrededores', 'Cabildo de Salta').

- **`HAL-MUN-SPAM-LAJITAS` (restriccion_acceso):** El micrositio activo https://municipios.salta.gob.ar/laslajitas/ presenta inyección de entradas de spam/apuestas (nov-2026) mezcladas con publicaciones legítimas municipales de 2024; además www.laslajitas.gob.ar muestra un listado vacío 'Index of /'.

- **`HAL-MUN-ELEC-404-01` (desfase_agregador):** La URL REC-SAL-ELEC-RESULT-MUN (/elecciones/generales/resultados-por-municipio) redirige a /error/404 al 2026-12-09. Los resultados electorales municipales vigentes se publican en /elecciones/generales/escrutinio-definitivo y escrutinio-definitivo-generales-2025.xlsx.

## 4. Matriz de cobertura de los 60 municipios por departamento

| ID | Departamento | Municipio | Fuente Ejecutiva | Fuente HCD | Estado Digital | Clasificación de Origen | Cobertura |
|---|---|---|---|---|---|---|---|
| `SAL-MUN-01` | Anta | Apolinario Saravia | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-02` | Anta | El Quebrachal | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-03` | Anta | General Pizarro | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-04` | Anta | Joaquín V. González | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-05` | Anta | Las Lajitas | `MUN-LAJ-EJ` | — | `portal_provincial_centralizado` | `compartida_provincial_con_micrositio_propio` | `media` |
| `SAL-MUN-06` | Cachi | Cachi | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-07` | Cachi | Payogasta | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-08` | Cafayate | Cafayate | `MUN-CAF-EJ` | `MUN-CAF-EJ` | `portal_propio_verificado` | `propia_municipal` | `alta` |
| `SAL-MUN-09` | Capital | Salta | `MUN-CAP-EJ` | `MUN-CAP-HCD` | `portal_propio_verificado` | `propia_municipal` | `alta` |
| `SAL-MUN-10` | Capital | San Lorenzo | `MUN-SLOR-EJ` | `MUN-SLOR-HCD` | `portal_propio_verificado` | `propia_municipal` | `alta` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | `MUN-CERR-EJ` | — | `portal_propio_verificado` | `propia_municipal` | `media` |
| `SAL-MUN-12` | Cerrillos | La Merced | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-13` | Chicoana | Chicoana | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-14` | Chicoana | El Carril | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-15` | General Güemes | General Güemes | `MUN-GGUE-EJ` | — | `portal_provincial_centralizado` | `compartida_provincial_con_micrositio_propio` | `media` |
| `SAL-MUN-16` | General Güemes | Campo Santo | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-17` | General Güemes | El Bordo | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-18` | General José de San Martín | Aguaray | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-19` | General José de San Martín | Embarcación | `MUN-EMB-EJ` | — | `portal_provincial_centralizado` | `compartida_provincial_con_micrositio_propio` | `media` |
| `SAL-MUN-20` | General José de San Martín | General Ballivián | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-21` | General José de San Martín | General Enrique Mosconi | `MUN-MOSC-EJ` | — | `portal_propio_verificado` | `propia_municipal` | `media` |
| `SAL-MUN-22` | General José de San Martín | Profesor Salvador Mazza | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | `MUN-TART-EJ` | — | `portal_propio_verificado` | `propia_municipal` | `media` |
| `SAL-MUN-24` | Guachipas | Guachipas | `MUN-GUAC-EJ` | — | `portal_provincial_centralizado` | `compartida_provincial_con_micrositio_propio` | `media` |
| `SAL-MUN-25` | Iruya | Iruya | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-26` | Iruya | Isla de Cañas | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-27` | La Caldera | La Caldera | `MUN-LCAL-EJ` | — | `portal_propio_verificado` | `propia_municipal` | `media` |
| `SAL-MUN-28` | La Caldera | Vaqueros | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-29` | La Candelaria | El Jardín | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-30` | La Candelaria | El Tala | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-31` | La Candelaria | La Candelaria | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-32` | La Poma | La Poma | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-33` | La Viña | Coronel Moldes | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-34` | La Viña | La Viña | `MUN-LVIN-EJ` | — | `portal_provincial_centralizado` | `compartida_provincial_con_micrositio_propio` | `media` |
| `SAL-MUN-35` | Los Andes | San Antonio de los Cobres | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-36` | Los Andes | Tolar Grande | `MUN-TOLA-EJ` | — | `portal_propio_verificado` | `propia_municipal` | `media` |
| `SAL-MUN-37` | Metán | El Galpón | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-38` | Metán | San José de Metán | `MUN-MET-EJ` | — | `sin_portal_verificado` | `propia_caida_con_respaldo_centralizado` | `basica_centralizada` |
| `SAL-MUN-39` | Metán | Río Piedras | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-40` | Molinos | Molinos | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-41` | Molinos | Seclantás | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-42` | Orán | Aguas Blancas | `MUN-ABLA-EJ` | — | `portal_propio_verificado` | `propia_municipal` | `media` |
| `SAL-MUN-43` | Orán | Colonia Santa Rosa | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | `MUN-HYR-EJ` | `MUN-HYR-HCD` | `portal_propio_verificado` | `propia_municipal` | `alta` |
| `SAL-MUN-45` | Orán | Pichanal | `MUN-PICH-EJ` | — | `portal_provincial_centralizado` | `compartida_provincial_con_micrositio_propio` | `media` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | `MUN-ORAN-EJ` | — | `portal_propio_verificado` | `propia_municipal` | `alta` |
| `SAL-MUN-47` | Orán | Urundel | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-48` | Rivadavia | Rivadavia Banda Norte | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-49` | Rivadavia | Rivadavia Banda Sur | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-50` | Rivadavia | Santa Victoria Este | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-51` | Rosario de la Frontera | El Potrero | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-52` | Rosario de la Frontera | Rosario de la Frontera | `SAL-BO-MUN` | `MUN-RF-HCD` | `portal_propio_verificado` | `solo_centralizada_provincial_o_nacional` | `media` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | `MUN-QUIJ-EJ` | — | `portal_propio_verificado` | `propia_municipal` | `alta` |
| `SAL-MUN-54` | Rosario de Lerma | Rosario de Lerma | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-55` | San Carlos | Angastaco | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-56` | San Carlos | Animaná | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-57` | San Carlos | San Carlos | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-58` | Santa Victoria | Los Toldos | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-59` | Santa Victoria | Nazareno | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |
| `SAL-MUN-60` | Santa Victoria | Santa Victoria Oeste | `SAL-BO-MUN` | — | `portal_provincial_centralizado` | `solo_centralizada_provincial_o_nacional` | `basica_centralizada` |

## 5. Tabla completa de URLs oficiales verificadas por municipio

Cada fila corresponde a una URL oficial verificada asociada a su municipio y categoría (`A` a `H`), sin inventar dominios ni incluir sitios privados o de homonimia interprovincial.

| ID | Departamento | Municipio | Categoría | URL oficial verificada | Estado |
|---|---|---|---|---|---|
| `SAL-MUN-01` | Anta | Apolinario Saravia | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTVxd2VydHk= | `verificada` |
| `SAL-MUN-01` | Anta | Apolinario Saravia | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Apolinario_Saravia.pdf | `verificada` |
| `SAL-MUN-01` | Anta | Apolinario Saravia | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-01` | Anta | Apolinario Saravia | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-01` | Anta | Apolinario Saravia | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-01` | Anta | Apolinario Saravia | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-02` | Anta | El Quebrachal | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTIwcXdlcnR5 | `verificada` |
| `SAL-MUN-02` | Anta | El Quebrachal | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/elquebrachal | `verificada` |
| `SAL-MUN-02` | Anta | El Quebrachal | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-02` | Anta | El Quebrachal | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-02` | Anta | El Quebrachal | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-02` | Anta | El Quebrachal | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-03` | Anta | General Pizarro | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTI0cXdlcnR5 | `verificada` |
| `SAL-MUN-03` | Anta | General Pizarro | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-03` | Anta | General Pizarro | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-03` | Anta | General Pizarro | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-03` | Anta | General Pizarro | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-04` | Anta | Joaquín V. González | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTI5cXdlcnR5 | `verificada` |
| `SAL-MUN-04` | Anta | Joaquín V. González | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Joaquin_V_Gonzalez.pdf | `verificada` |
| `SAL-MUN-04` | Anta | Joaquín V. González | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/jvgonzalez | `verificada` |
| `SAL-MUN-04` | Anta | Joaquín V. González | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-04` | Anta | Joaquín V. González | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-04` | Anta | Joaquín V. González | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-04` | Anta | Joaquín V. González | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-05` | Anta | Las Lajitas | A — Gobierno / Ejecutivo | https://municipios.salta.gob.ar/laslajitas/ | `parcial` |
| `SAL-MUN-05` | Anta | Las Lajitas | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTM1cXdlcnR5 | `verificada` |
| `SAL-MUN-05` | Anta | Las Lajitas | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Municipio_Las_Lajitas.pdf | `verificada` |
| `SAL-MUN-05` | Anta | Las Lajitas | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/laslajitas | `verificada` |
| `SAL-MUN-05` | Anta | Las Lajitas | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-05` | Anta | Las Lajitas | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-05` | Anta | Las Lajitas | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-05` | Anta | Las Lajitas | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-05` | Anta | Las Lajitas | G — Redes / Canales Oficiales Acreditados | https://web.facebook.com/municipalidaddelaslajitas | `verificada` |
| `SAL-MUN-06` | Cachi | Cachi | B — Concejo Deliberante | https://www.legislaturasconectadas.gob.ar/Legislatura/290/Concejo-Deliberante-de-Cachi | `parcial` |
| `SAL-MUN-06` | Cachi | Cachi | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTdxd2VydHk= | `verificada` |
| `SAL-MUN-06` | Cachi | Cachi | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-06` | Cachi | Cachi | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-06` | Cachi | Cachi | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-06` | Cachi | Cachi | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-06` | Cachi | Cachi | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/p/CACHI-Concejo-Deliberante-61554774283740/ | `verificada` |
| `SAL-MUN-06` | Cachi | Cachi | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/municipalidadcachi/ | `verificada` |
| `SAL-MUN-06` | Cachi | Cachi | H — Descentralizados / Turismo / Justicia de Faltas | https://cachi.tur.ar/ | `verificada` |
| `SAL-MUN-07` | Cachi | Payogasta | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTQxcXdlcnR5 | `verificada` |
| `SAL-MUN-07` | Cachi | Payogasta | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-07` | Cachi | Payogasta | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-07` | Cachi | Payogasta | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-07` | Cachi | Payogasta | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-08` | Cafayate | Cafayate | A — Gobierno / Ejecutivo | https://municipalidaddecafayate.gob.ar/ | `verificada` |
| `SAL-MUN-08` | Cafayate | Cafayate | B — Concejo Deliberante | https://municipalidaddecafayate.gob.ar/hcd | `verificada` |
| `SAL-MUN-08` | Cafayate | Cafayate | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPThxd2VydHk= | `verificada` |
| `SAL-MUN-08` | Cafayate | Cafayate | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Cafayate.pdf | `verificada` |
| `SAL-MUN-08` | Cafayate | Cafayate | C — Normativa / Boletín / Carta Orgánica | https://municipalidaddecafayate.gob.ar/boletines-oficiales | `verificada` |
| `SAL-MUN-08` | Cafayate | Cafayate | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/cafayate | `verificada` |
| `SAL-MUN-08` | Cafayate | Cafayate | E — Obras y Servicios Públicos | https://municipalidaddecafayate.gob.ar/areas-noticias/obras-y-servicios-publicos | `verificada` |
| `SAL-MUN-08` | Cafayate | Cafayate | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `verificada` |
| `SAL-MUN-08` | Cafayate | Cafayate | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `verificada` |
| `SAL-MUN-08` | Cafayate | Cafayate | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-08` | Cafayate | Cafayate | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-08` | Cafayate | Cafayate | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/municipalidaddecafayateoficial | `verificada` |
| `SAL-MUN-08` | Cafayate | Cafayate | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/municipalidad_cafayate/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | A — Gobierno / Ejecutivo | https://municipalidadsalta.gob.ar/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | B — Concejo Deliberante | https://cdsalta.gob.ar/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | B — Concejo Deliberante | https://www.legislaturasconectadas.gob.ar/Legislatura/140/Concejo-Deliberante-de-la-ciudad-de-Salta | `verificada` |
| `SAL-MUN-09` | Capital | Salta | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTQ4cXdlcnR5 | `verificada` |
| `SAL-MUN-09` | Capital | Salta | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Salta.pdf | `verificada` |
| `SAL-MUN-09` | Capital | Salta | C — Normativa / Boletín / Carta Orgánica | https://municipalidadsalta.gob.ar/boletin-oficial/buscador/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | C — Normativa / Boletín / Carta Orgánica | https://digesto.cdsalta.gob.ar/digestointer.php | `verificada` |
| `SAL-MUN-09` | Capital | Salta | D — Economía / Tributación | https://municipalidadsalta.gob.ar/armsa/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | D — Economía / Tributación | https://municipalidadsalta.gob.ar/oficina-contrataciones/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | D — Economía / Tributación | https://municipalidadsalta.gob.ar/registro-proveedores/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | D — Economía / Tributación | https://cdsalta.gob.ar/index.php/licitaciones/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-09` | Capital | Salta | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-09` | Capital | Salta | F — Transparencia y Control | https://municipalidadsalta.gob.ar/gobierno-abierto/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | F — Transparencia y Control | https://tcm.tribunal.municipalidadsalta.gob.ar/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | F — Transparencia y Control | https://idemsa.municipalidadsalta.gob.ar/datos-abiertos.php | `verificada` |
| `SAL-MUN-09` | Capital | Salta | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `verificada` |
| `SAL-MUN-09` | Capital | Salta | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `verificada` |
| `SAL-MUN-09` | Capital | Salta | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/MunicipalidadSalta | `verificada` |
| `SAL-MUN-09` | Capital | Salta | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/municipalidadsalta | `verificada` |
| `SAL-MUN-09` | Capital | Salta | G — Redes / Canales Oficiales Acreditados | https://www.youtube.com/@MunicipalidadSaltaok | `verificada` |
| `SAL-MUN-09` | Capital | Salta | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/ConcejoSalta | `verificada` |
| `SAL-MUN-09` | Capital | Salta | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/concejosalta/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | G — Redes / Canales Oficiales Acreditados | https://www.youtube.com/@ConcejoSalta | `verificada` |
| `SAL-MUN-09` | Capital | Salta | G — Redes / Canales Oficiales Acreditados | https://x.com/ConcejoSalta | `verificada` |
| `SAL-MUN-09` | Capital | Salta | H — Descentralizados / Turismo / Justicia de Faltas | https://saltaciudad.travel/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | H — Descentralizados / Turismo / Justicia de Faltas | https://idemsa.municipalidadsalta.gob.ar/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | H — Descentralizados / Turismo / Justicia de Faltas | https://taf.tribunal.municipalidadsalta.gob.ar/ | `verificada` |
| `SAL-MUN-09` | Capital | Salta | H — Descentralizados / Turismo / Justicia de Faltas | https://municipalidadsalta.gob.ar/agencia-cultura/ | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | A — Gobierno / Ejecutivo | https://munisanlorenzo.gob.ar/ | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | B — Concejo Deliberante | https://cdsanlorenzo.gob.ar/ | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTUycXdlcnR5 | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_San_Lorenzo.pdf | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | C — Normativa / Boletín / Carta Orgánica | https://munisanlorenzo.gob.ar/category/ordenanzas/ | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | C — Normativa / Boletín / Carta Orgánica | https://portal.cdsanlorenzo.gob.ar/ | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | C — Normativa / Boletín / Carta Orgánica | https://cdsanlorenzo.gob.ar/download/carta-organica-municipal-san-lorenzo-salta/ | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/sanlorenzo | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | D — Economía / Tributación | https://munisanlorenzo.gob.ar/category/contrataciones/ | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-10` | Capital | San Lorenzo | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-10` | Capital | San Lorenzo | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-10` | Capital | San Lorenzo | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-10` | Capital | San Lorenzo | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/sanlorenzocomunica/ | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | G — Redes / Canales Oficiales Acreditados | https://instagram.com/msanlorenzosalta | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | H — Descentralizados / Turismo / Justicia de Faltas | https://turismo.munisanlo.gob.ar/ | `verificada` |
| `SAL-MUN-10` | Capital | San Lorenzo | H — Descentralizados / Turismo / Justicia de Faltas | https://empleo.munisanlorenzo.gob.ar/ | `verificada` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | A — Gobierno / Ejecutivo | https://www.cerrillos.gob.ar/ | `verificada` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTExcXdlcnR5 | `verificada` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Cerrillos.pdf | `verificada` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | C — Normativa / Boletín / Carta Orgánica | https://www.cerrillos.gob.ar/boletines.php | `verificada` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/cerrillos | `verificada` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/CerrillosGob | `verificada` |
| `SAL-MUN-11` | Cerrillos | San José de los Cerrillos | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/cerrillosgob/ | `verificada` |
| `SAL-MUN-12` | Cerrillos | La Merced | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTMycXdlcnR5 | `verificada` |
| `SAL-MUN-12` | Cerrillos | La Merced | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_La_Merced.pdf | `verificada` |
| `SAL-MUN-12` | Cerrillos | La Merced | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/merced | `verificada` |
| `SAL-MUN-12` | Cerrillos | La Merced | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-12` | Cerrillos | La Merced | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-12` | Cerrillos | La Merced | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-12` | Cerrillos | La Merced | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-13` | Chicoana | Chicoana | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTEycXdlcnR5 | `verificada` |
| `SAL-MUN-13` | Chicoana | Chicoana | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Municipio_Chicoana.pdf | `verificada` |
| `SAL-MUN-13` | Chicoana | Chicoana | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/chicoana | `verificada` |
| `SAL-MUN-13` | Chicoana | Chicoana | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-13` | Chicoana | Chicoana | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-13` | Chicoana | Chicoana | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-13` | Chicoana | Chicoana | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-13` | Chicoana | Chicoana | H — Descentralizados / Turismo / Justicia de Faltas | https://www.chicoana.tur.ar/ | `verificada` |
| `SAL-MUN-14` | Chicoana | El Carril | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTE2cXdlcnR5 | `verificada` |
| `SAL-MUN-14` | Chicoana | El Carril | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Municipio_El_Carril.pdf | `verificada` |
| `SAL-MUN-14` | Chicoana | El Carril | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/carril | `verificada` |
| `SAL-MUN-14` | Chicoana | El Carril | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-14` | Chicoana | El Carril | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-14` | Chicoana | El Carril | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-14` | Chicoana | El Carril | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-15` | General Güemes | General Güemes | A — Gobierno / Ejecutivo | https://municipios.salta.gob.ar/guemes/ | `verificada` |
| `SAL-MUN-15` | General Güemes | General Güemes | B — Concejo Deliberante | https://www.legislaturasconectadas.gob.ar/Legislatura/262/Concejo-Deliberante-de-General-Guemes | `parcial` |
| `SAL-MUN-15` | General Güemes | General Güemes | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTIzcXdlcnR5 | `verificada` |
| `SAL-MUN-15` | General Güemes | General Güemes | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Gral_Guemes.pdf | `verificada` |
| `SAL-MUN-15` | General Güemes | General Güemes | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/guemes | `verificada` |
| `SAL-MUN-15` | General Güemes | General Güemes | D — Economía / Tributación | https://municipios.salta.gob.ar/guemes/area-de-contrataciones/ | `verificada` |
| `SAL-MUN-15` | General Güemes | General Güemes | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-15` | General Güemes | General Güemes | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-15` | General Güemes | General Güemes | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-15` | General Güemes | General Güemes | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-15` | General Güemes | General Güemes | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/somoslamuni | `verificada` |
| `SAL-MUN-15` | General Güemes | General Güemes | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/municipalidadgralguemes/ | `verificada` |
| `SAL-MUN-15` | General Güemes | General Güemes | G — Redes / Canales Oficiales Acreditados | https://www.youtube.com/@MunicipalidaddeGuemes-Intenden | `verificada` |
| `SAL-MUN-16` | General Güemes | Campo Santo | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTEwcXdlcnR5 | `verificada` |
| `SAL-MUN-16` | General Güemes | Campo Santo | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/camposanto | `verificada` |
| `SAL-MUN-16` | General Güemes | Campo Santo | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-16` | General Güemes | Campo Santo | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-16` | General Güemes | Campo Santo | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-16` | General Güemes | Campo Santo | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-17` | General Güemes | El Bordo | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTE1cXdlcnR5 | `verificada` |
| `SAL-MUN-17` | General Güemes | El Bordo | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/elbordo | `verificada` |
| `SAL-MUN-17` | General Güemes | El Bordo | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-17` | General Güemes | El Bordo | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-17` | General Güemes | El Bordo | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-17` | General Güemes | El Bordo | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-18` | General José de San Martín | Aguaray | B — Concejo Deliberante | https://www.legislaturasconectadas.gob.ar/Legislatura/248/Concejo-Deliberante-de-Aguaray | `parcial` |
| `SAL-MUN-18` | General José de San Martín | Aguaray | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTFxd2VydHk= | `verificada` |
| `SAL-MUN-18` | General José de San Martín | Aguaray | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Aguaray.pdf | `verificada` |
| `SAL-MUN-18` | General José de San Martín | Aguaray | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/aguaray | `verificada` |
| `SAL-MUN-18` | General José de San Martín | Aguaray | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-18` | General José de San Martín | Aguaray | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-18` | General José de San Martín | Aguaray | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-18` | General José de San Martín | Aguaray | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-18` | General José de San Martín | Aguaray | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/cdaguaray/ | `verificada` |
| `SAL-MUN-19` | General José de San Martín | Embarcación | A — Gobierno / Ejecutivo | https://municipios.salta.gob.ar/embarcacion/ | `verificada` |
| `SAL-MUN-19` | General José de San Martín | Embarcación | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTIycXdlcnR5 | `verificada` |
| `SAL-MUN-19` | General José de San Martín | Embarcación | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Embarcacion.pdf | `verificada` |
| `SAL-MUN-19` | General José de San Martín | Embarcación | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-19` | General José de San Martín | Embarcación | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-19` | General José de San Martín | Embarcación | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-19` | General José de San Martín | Embarcación | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-19` | General José de San Martín | Embarcación | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/MuniEmbarSalta/ | `verificada` |
| `SAL-MUN-19` | General José de San Martín | Embarcación | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/muniembarsalta/ | `verificada` |
| `SAL-MUN-19` | General José de San Martín | Embarcación | G — Redes / Canales Oficiales Acreditados | https://x.com/MuniEmbarSalta | `verificada` |
| `SAL-MUN-20` | General José de San Martín | General Ballivián | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTZxd2VydHk= | `verificada` |
| `SAL-MUN-20` | General José de San Martín | General Ballivián | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-20` | General José de San Martín | General Ballivián | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-20` | General José de San Martín | General Ballivián | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-20` | General José de San Martín | General Ballivián | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-21` | General José de San Martín | General Enrique Mosconi | A — Gobierno / Ejecutivo | https://mosconi.gob.ar/wp/inicio/ | `verificada` |
| `SAL-MUN-21` | General José de San Martín | General Enrique Mosconi | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTM5cXdlcnR5 | `verificada` |
| `SAL-MUN-21` | General José de San Martín | General Enrique Mosconi | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Gral_Mosconi.pdf | `verificada` |
| `SAL-MUN-21` | General José de San Martín | General Enrique Mosconi | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/mosconi | `verificada` |
| `SAL-MUN-21` | General José de San Martín | General Enrique Mosconi | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-21` | General José de San Martín | General Enrique Mosconi | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-21` | General José de San Martín | General Enrique Mosconi | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-21` | General José de San Martín | General Enrique Mosconi | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-22` | General José de San Martín | Profesor Salvador Mazza | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTQ5cXdlcnR5 | `verificada` |
| `SAL-MUN-22` | General José de San Martín | Profesor Salvador Mazza | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Salvador_Mazza.pdf | `verificada` |
| `SAL-MUN-22` | General José de San Martín | Profesor Salvador Mazza | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/mazza | `verificada` |
| `SAL-MUN-22` | General José de San Martín | Profesor Salvador Mazza | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-22` | General José de San Martín | Profesor Salvador Mazza | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-22` | General José de San Martín | Profesor Salvador Mazza | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-22` | General José de San Martín | Profesor Salvador Mazza | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | A — Gobierno / Ejecutivo | https://tartagal.gob.ar/ | `verificada` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTU3cXdlcnR5 | `verificada` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Tartagal.pdf | `verificada` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | C — Normativa / Boletín / Carta Orgánica | https://tartagal.gob.ar/sitio/wp-content/uploads/2021/01/Carta-Organica-Municipal.pdf | `verificada` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | C — Normativa / Boletín / Carta Orgánica | https://tartagal.gob.ar/sitio/wp-content/uploads/2026/01/ORDENANZA-TARIFARIA-2026.pdf | `verificada` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/municipalidad.tartagal/ | `verificada` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/municipalidad.tartagal/ | `verificada` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | G — Redes / Canales Oficiales Acreditados | https://x.com/MTartagal | `verificada` |
| `SAL-MUN-23` | General José de San Martín | Tartagal | H — Descentralizados / Turismo / Justicia de Faltas | https://recibos.tartagal.gob.ar/ | `verificada` |
| `SAL-MUN-24` | Guachipas | Guachipas | A — Gobierno / Ejecutivo | https://municipios.salta.gob.ar/guachipas/ | `parcial` |
| `SAL-MUN-24` | Guachipas | Guachipas | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTI1cXdlcnR5 | `verificada` |
| `SAL-MUN-24` | Guachipas | Guachipas | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-24` | Guachipas | Guachipas | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-24` | Guachipas | Guachipas | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-24` | Guachipas | Guachipas | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-25` | Iruya | Iruya | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTI3cXdlcnR5 | `verificada` |
| `SAL-MUN-25` | Iruya | Iruya | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-25` | Iruya | Iruya | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-25` | Iruya | Iruya | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-25` | Iruya | Iruya | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-26` | Iruya | Isla de Cañas | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTI4cXdlcnR5 | `verificada` |
| `SAL-MUN-26` | Iruya | Isla de Cañas | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-26` | Iruya | Isla de Cañas | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-26` | Iruya | Isla de Cañas | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-26` | Iruya | Isla de Cañas | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-27` | La Caldera | La Caldera | A — Gobierno / Ejecutivo | https://municipalidaddelacaldera.gob.ar/ | `verificada` |
| `SAL-MUN-27` | La Caldera | La Caldera | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTMwcXdlcnR5 | `verificada` |
| `SAL-MUN-27` | La Caldera | La Caldera | C — Normativa / Boletín / Carta Orgánica | https://municipalidaddelacaldera.gob.ar/boletines-oficiales | `verificada` |
| `SAL-MUN-27` | La Caldera | La Caldera | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/caldera | `verificada` |
| `SAL-MUN-27` | La Caldera | La Caldera | E — Obras y Servicios Públicos | https://municipalidaddelacaldera.gob.ar/areas-noticias/obras-publicas | `verificada` |
| `SAL-MUN-27` | La Caldera | La Caldera | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `verificada` |
| `SAL-MUN-27` | La Caldera | La Caldera | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `verificada` |
| `SAL-MUN-27` | La Caldera | La Caldera | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-27` | La Caldera | La Caldera | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-27` | La Caldera | La Caldera | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/MuniLaCaldera/ | `verificada` |
| `SAL-MUN-27` | La Caldera | La Caldera | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/municipalidadlacaldera/ | `verificada` |
| `SAL-MUN-27` | La Caldera | La Caldera | G — Redes / Canales Oficiales Acreditados | https://twitter.com/@LacalderaMuni | `verificada` |
| `SAL-MUN-27` | La Caldera | La Caldera | G — Redes / Canales Oficiales Acreditados | https://www.youtube.com/channel/UCNxKefe2p2A27Yt5yh0n4hg | `verificada` |
| `SAL-MUN-27` | La Caldera | La Caldera | H — Descentralizados / Turismo / Justicia de Faltas | https://turismolacaldera.gob.ar/ | `verificada` |
| `SAL-MUN-28` | La Caldera | Vaqueros | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTYwcXdlcnR5 | `verificada` |
| `SAL-MUN-28` | La Caldera | Vaqueros | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/vaqueros | `verificada` |
| `SAL-MUN-28` | La Caldera | Vaqueros | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-28` | La Caldera | Vaqueros | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-28` | La Caldera | Vaqueros | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-28` | La Caldera | Vaqueros | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-29` | La Candelaria | El Jardín | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTE4cXdlcnR5 | `verificada` |
| `SAL-MUN-29` | La Candelaria | El Jardín | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-29` | La Candelaria | El Jardín | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-29` | La Candelaria | El Jardín | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-29` | La Candelaria | El Jardín | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-30` | La Candelaria | El Tala | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTIxcXdlcnR5 | `verificada` |
| `SAL-MUN-30` | La Candelaria | El Tala | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-30` | La Candelaria | El Tala | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-30` | La Candelaria | El Tala | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-30` | La Candelaria | El Tala | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-31` | La Candelaria | La Candelaria | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTMxcXdlcnR5 | `verificada` |
| `SAL-MUN-31` | La Candelaria | La Candelaria | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-31` | La Candelaria | La Candelaria | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-31` | La Candelaria | La Candelaria | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-31` | La Candelaria | La Candelaria | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-32` | La Poma | La Poma | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTMzcXdlcnR5 | `verificada` |
| `SAL-MUN-32` | La Poma | La Poma | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-32` | La Poma | La Poma | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-32` | La Poma | La Poma | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-32` | La Poma | La Poma | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-32` | La Poma | La Poma | H — Descentralizados / Turismo / Justicia de Faltas | https://lapoma.com.ar/ | `verificada` |
| `SAL-MUN-33` | La Viña | Coronel Moldes | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTE0cXdlcnR5 | `verificada` |
| `SAL-MUN-33` | La Viña | Coronel Moldes | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-33` | La Viña | Coronel Moldes | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-33` | La Viña | Coronel Moldes | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-33` | La Viña | Coronel Moldes | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-34` | La Viña | La Viña | A — Gobierno / Ejecutivo | https://municipios.salta.gob.ar/lavina/ | `parcial` |
| `SAL-MUN-34` | La Viña | La Viña | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTM0cXdlcnR5 | `verificada` |
| `SAL-MUN-34` | La Viña | La Viña | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-34` | La Viña | La Viña | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-34` | La Viña | La Viña | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-34` | La Viña | La Viña | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-35` | Los Andes | San Antonio de los Cobres | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTUwcXdlcnR5 | `verificada` |
| `SAL-MUN-35` | Los Andes | San Antonio de los Cobres | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-35` | Los Andes | San Antonio de los Cobres | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-35` | Los Andes | San Antonio de los Cobres | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-35` | Los Andes | San Antonio de los Cobres | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-35` | Los Andes | San Antonio de los Cobres | H — Descentralizados / Turismo / Justicia de Faltas | https://sanantoniodeloscobres.com.ar/ | `verificada` |
| `SAL-MUN-36` | Los Andes | Tolar Grande | A — Gobierno / Ejecutivo | https://gestormunicipalidadtolar.com.ar/ | `verificada` |
| `SAL-MUN-36` | Los Andes | Tolar Grande | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTU4cXdlcnR5 | `verificada` |
| `SAL-MUN-36` | Los Andes | Tolar Grande | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-36` | Los Andes | Tolar Grande | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-36` | Los Andes | Tolar Grande | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-36` | Los Andes | Tolar Grande | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-37` | Metán | El Galpón | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTE3cXdlcnR5 | `verificada` |
| `SAL-MUN-37` | Metán | El Galpón | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Municipio_El_Galpon.pdf | `verificada` |
| `SAL-MUN-37` | Metán | El Galpón | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/elgalpon | `verificada` |
| `SAL-MUN-37` | Metán | El Galpón | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-37` | Metán | El Galpón | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-37` | Metán | El Galpón | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-37` | Metán | El Galpón | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-38` | Metán | San José de Metán | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTM3cXdlcnR5 | `verificada` |
| `SAL-MUN-38` | Metán | San José de Metán | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Metan.pdf | `verificada` |
| `SAL-MUN-38` | Metán | San José de Metán | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/metan | `verificada` |
| `SAL-MUN-38` | Metán | San José de Metán | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-38` | Metán | San José de Metán | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-38` | Metán | San José de Metán | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-38` | Metán | San José de Metán | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-39` | Metán | Río Piedras | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTQzcXdlcnR5 | `verificada` |
| `SAL-MUN-39` | Metán | Río Piedras | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-39` | Metán | Río Piedras | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-39` | Metán | Río Piedras | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-39` | Metán | Río Piedras | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-40` | Molinos | Molinos | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTM4cXdlcnR5 | `verificada` |
| `SAL-MUN-40` | Molinos | Molinos | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-40` | Molinos | Molinos | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-40` | Molinos | Molinos | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-40` | Molinos | Molinos | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-41` | Molinos | Seclantás | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTU2cXdlcnR5 | `verificada` |
| `SAL-MUN-41` | Molinos | Seclantás | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-41` | Molinos | Seclantás | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-41` | Molinos | Seclantás | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-41` | Molinos | Seclantás | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-41` | Molinos | Seclantás | H — Descentralizados / Turismo / Justicia de Faltas | https://www.seclantas.gob.ar/ | `verificada` |
| `SAL-MUN-42` | Orán | Aguas Blancas | A — Gobierno / Ejecutivo | https://muniaguasblancas.com.ar/ | `verificada` |
| `SAL-MUN-42` | Orán | Aguas Blancas | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTJxd2VydHk= | `verificada` |
| `SAL-MUN-42` | Orán | Aguas Blancas | D — Economía / Tributación | https://muniaguasblancas.com.ar/pagar-impuestos | `no_encontrada` |
| `SAL-MUN-42` | Orán | Aguas Blancas | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-42` | Orán | Aguas Blancas | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-42` | Orán | Aguas Blancas | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-42` | Orán | Aguas Blancas | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-42` | Orán | Aguas Blancas | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/p/Municipalidad-de-Aguas-Blancas-61555103288458/ | `verificada` |
| `SAL-MUN-43` | Orán | Colonia Santa Rosa | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTEzcXdlcnR5 | `verificada` |
| `SAL-MUN-43` | Orán | Colonia Santa Rosa | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Colonia_Santa_Rosa.pdf | `verificada` |
| `SAL-MUN-43` | Orán | Colonia Santa Rosa | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-43` | Orán | Colonia Santa Rosa | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-43` | Orán | Colonia Santa Rosa | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-43` | Orán | Colonia Santa Rosa | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | A — Gobierno / Ejecutivo | https://www.hipolitoyrigoyen.gob.ar/ | `verificada` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | B — Concejo Deliberante | https://concejodeliberantehy.blogspot.com/ | `parcial` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTI2cXdlcnR5 | `verificada` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Hipolito_Yrigoyen.pdf | `verificada` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | D — Economía / Tributación | https://www.hipolitoyrigoyen.gob.ar/?q=presupuestos | `verificada` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | D — Economía / Tributación | https://www.hipolitoyrigoyen.gob.ar/?q=rendicion_de_cuentas | `verificada` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | F — Transparencia y Control | https://www.hipolitoyrigoyen.gob.ar/?q=ddjj-funcionarios | `verificada` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | F — Transparencia y Control | https://www.hipolitoyrigoyen.gob.ar/?q=sueldos-del-personal-jerarquico-municipal | `verificada` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `verificada` |
| `SAL-MUN-44` | Orán | Hipólito Yrigoyen | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `verificada` |
| `SAL-MUN-45` | Orán | Pichanal | A — Gobierno / Ejecutivo | https://municipios.salta.gob.ar/pichanal/ | `verificada` |
| `SAL-MUN-45` | Orán | Pichanal | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTQycXdlcnR5 | `verificada` |
| `SAL-MUN-45` | Orán | Pichanal | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Pichanal.pdf | `verificada` |
| `SAL-MUN-45` | Orán | Pichanal | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/pichanal | `verificada` |
| `SAL-MUN-45` | Orán | Pichanal | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-45` | Orán | Pichanal | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-45` | Orán | Pichanal | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-45` | Orán | Pichanal | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-45` | Orán | Pichanal | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/profile.php?id=61555011989447 | `verificada` |
| `SAL-MUN-45` | Orán | Pichanal | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/municipalidadpichanal/ | `verificada` |
| `SAL-MUN-45` | Orán | Pichanal | G — Redes / Canales Oficiales Acreditados | https://www.youtube.com/@MUNICIPALIDADDEPICHANAL | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | A — Gobierno / Ejecutivo | https://oran.gob.ar/ | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTUzcXdlcnR5 | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_San_Ramon_Nueva_Oran.pdf | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | C — Normativa / Boletín / Carta Orgánica | https://oran.gob.ar/boletin-oficial/ | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | C — Normativa / Boletín / Carta Orgánica | https://oran.gob.ar/ordenanzas/ | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/oran | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | D — Economía / Tributación | https://oran.gob.ar/presupuestos-vigentes/presupuesto-2025-4o-trimestre/ | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | D — Economía / Tributación | https://oran.gob.ar/pago-de-tasas-municipales/ | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | E — Obras y Servicios Públicos | https://oran.gob.ar/obras/ | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | F — Transparencia y Control | https://oran.gob.ar/transparencia/ | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/MunicipalidaddeoranOK | `verificada` |
| `SAL-MUN-46` | Orán | San Ramón de la Nueva Orán | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/oran.municipalidad/ | `verificada` |
| `SAL-MUN-47` | Orán | Urundel | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTU5cXdlcnR5 | `verificada` |
| `SAL-MUN-47` | Orán | Urundel | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-47` | Orán | Urundel | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-47` | Orán | Urundel | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-47` | Orán | Urundel | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-48` | Rivadavia | Rivadavia Banda Norte | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTQ0cXdlcnR5 | `verificada` |
| `SAL-MUN-48` | Rivadavia | Rivadavia Banda Norte | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-48` | Rivadavia | Rivadavia Banda Norte | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-48` | Rivadavia | Rivadavia Banda Norte | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-48` | Rivadavia | Rivadavia Banda Norte | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-49` | Rivadavia | Rivadavia Banda Sur | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTQ1cXdlcnR5 | `verificada` |
| `SAL-MUN-49` | Rivadavia | Rivadavia Banda Sur | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-49` | Rivadavia | Rivadavia Banda Sur | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-49` | Rivadavia | Rivadavia Banda Sur | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-49` | Rivadavia | Rivadavia Banda Sur | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-50` | Rivadavia | Santa Victoria Este | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTU0cXdlcnR5 | `verificada` |
| `SAL-MUN-50` | Rivadavia | Santa Victoria Este | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Santa_Victoria_Este.pdf | `verificada` |
| `SAL-MUN-50` | Rivadavia | Santa Victoria Este | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-50` | Rivadavia | Santa Victoria Este | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-50` | Rivadavia | Santa Victoria Este | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-50` | Rivadavia | Santa Victoria Este | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-51` | Rosario de la Frontera | El Potrero | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTE5cXdlcnR5 | `verificada` |
| `SAL-MUN-51` | Rosario de la Frontera | El Potrero | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-51` | Rosario de la Frontera | El Potrero | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-51` | Rosario de la Frontera | El Potrero | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-51` | Rosario de la Frontera | El Potrero | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-52` | Rosario de la Frontera | Rosario de la Frontera | B — Concejo Deliberante | https://cdrosariodelafrontera.gob.ar/ | `verificada` |
| `SAL-MUN-52` | Rosario de la Frontera | Rosario de la Frontera | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTQ2cXdlcnR5 | `verificada` |
| `SAL-MUN-52` | Rosario de la Frontera | Rosario de la Frontera | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Rosario_Frontera.pdf | `verificada` |
| `SAL-MUN-52` | Rosario de la Frontera | Rosario de la Frontera | C — Normativa / Boletín / Carta Orgánica | https://cdrosariodelafrontera.gob.ar/orden-del-dia | `verificada` |
| `SAL-MUN-52` | Rosario de la Frontera | Rosario de la Frontera | C — Normativa / Boletín / Carta Orgánica | https://cdrosariodelafrontera.gob.ar/proyectos | `verificada` |
| `SAL-MUN-52` | Rosario de la Frontera | Rosario de la Frontera | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/rosariodelafrontera | `verificada` |
| `SAL-MUN-52` | Rosario de la Frontera | Rosario de la Frontera | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-52` | Rosario de la Frontera | Rosario de la Frontera | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-52` | Rosario de la Frontera | Rosario de la Frontera | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-52` | Rosario de la Frontera | Rosario de la Frontera | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | A — Gobierno / Ejecutivo | https://municipalidadcampoquijano.com/ | `verificada` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTlxd2VydHk= | `verificada` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Municipio_Campo_Quijano.pdf | `verificada` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/campoquijano | `verificada` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | D — Economía / Tributación | https://municipalidadcampoquijano.com/impuestos/ | `verificada` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | G — Redes / Canales Oficiales Acreditados | https://www.facebook.com/GestionLinoFernandoYonar | `verificada` |
| `SAL-MUN-53` | Rosario de Lerma | Campo Quijano | G — Redes / Canales Oficiales Acreditados | https://www.instagram.com/municipio_de_campo_quijano/ | `verificada` |
| `SAL-MUN-54` | Rosario de Lerma | Rosario de Lerma | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTQ3cXdlcnR5 | `verificada` |
| `SAL-MUN-54` | Rosario de Lerma | Rosario de Lerma | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/cartas_organicas/Carta_Organica_Rosario_Lerma.pdf | `verificada` |
| `SAL-MUN-54` | Rosario de Lerma | Rosario de Lerma | D — Economía / Tributación | https://municipios.dgrsalta.gov.ar/rosariodelerma | `verificada` |
| `SAL-MUN-54` | Rosario de Lerma | Rosario de Lerma | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-54` | Rosario de Lerma | Rosario de Lerma | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-54` | Rosario de Lerma | Rosario de Lerma | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-54` | Rosario de Lerma | Rosario de Lerma | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-55` | San Carlos | Angastaco | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTNxd2VydHk= | `verificada` |
| `SAL-MUN-55` | San Carlos | Angastaco | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-55` | San Carlos | Angastaco | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-55` | San Carlos | Angastaco | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-55` | San Carlos | Angastaco | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-56` | San Carlos | Animaná | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTRxd2VydHk= | `verificada` |
| `SAL-MUN-56` | San Carlos | Animaná | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-56` | San Carlos | Animaná | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-56` | San Carlos | Animaná | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-56` | San Carlos | Animaná | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-57` | San Carlos | San Carlos | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTUxcXdlcnR5 | `verificada` |
| `SAL-MUN-57` | San Carlos | San Carlos | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-57` | San Carlos | San Carlos | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-57` | San Carlos | San Carlos | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-57` | San Carlos | San Carlos | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-58` | Santa Victoria | Los Toldos | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTM2cXdlcnR5 | `verificada` |
| `SAL-MUN-58` | Santa Victoria | Los Toldos | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-58` | Santa Victoria | Los Toldos | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-58` | Santa Victoria | Los Toldos | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-58` | Santa Victoria | Los Toldos | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-59` | Santa Victoria | Nazareno | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTQwcXdlcnR5 | `verificada` |
| `SAL-MUN-59` | Santa Victoria | Nazareno | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-59` | Santa Victoria | Nazareno | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-59` | Santa Victoria | Nazareno | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-59` | Santa Victoria | Nazareno | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |
| `SAL-MUN-60` | Santa Victoria | Santa Victoria Oeste | C — Normativa / Boletín / Carta Orgánica | https://boletinoficialsalta.gob.ar/Detalle_Municipio.php?cXdlcnR5Y29kaWdvPTU1cXdlcnR5 | `verificada` |
| `SAL-MUN-60` | Santa Victoria | Santa Victoria Oeste | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta | `centralizada_provincial` |
| `SAL-MUN-60` | Santa Victoria | Santa Victoria Oeste | E — Obras y Servicios Públicos | https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta | `centralizada_provincial` |
| `SAL-MUN-60` | Santa Victoria | Santa Victoria Oeste | F — Transparencia y Control | https://agps.salta.gob.ar/municipios | `centralizada_provincial` |
| `SAL-MUN-60` | Santa Victoria | Santa Victoria Oeste | F — Transparencia y Control | https://agps.salta.gob.ar/informes/buscador | `centralizada_provincial` |

## 6. Mantenimiento y compatibilidad con etapas anteriores

- **No modificación de código heredado:** No se modificaron `index.html`, módulos JS, recolectores, workflows de GitHub Actions ni los scripts de las Etapas 2, 3 y 4.

- **Sincronización determinista:**

  - `python3 scripts/fuentes_index.py generar && python3 scripts/fuentes_index.py verificar`

  - `python3 scripts/trazabilidad_documental.py generar && python3 scripts/trazabilidad_documental.py verificar`

  - `python3 -m unittest tests/test_fuentes_municipales_salta.py -v`

- **Nota sobre tests de instantánea de etapas previas:** `tests/test_fuentes_registro.py` (Etapa 2), `tests/test_fuentes_index.py` (Etapa 3) y `tests/test_fuentes_provinciales_salta.py` (Etapa 5) afirman conteos y versiones fijos de sus respectivas fotografías (`88` fuentes, `113` fuentes, `1.1.0`, estados municipales previos). Esos archivos no se modifican por regla estricta de preservación entre etapas.

