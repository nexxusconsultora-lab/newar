# GUÍA DE FUENTES PROVINCIALES DE SALTA — NEWAR (ETAPA 5/10)

**Versión del registro maestro:** `1.1.0` (`data/fuentes_registro.json`)  
**Fecha de verificación en vivo:** `2026-12-08`  
**Índice derivado sincronizado:** `data/fuentes_index.json` (`sha256` verificado 1:1)  
**Trazabilidad documental compatible:** `data/trazabilidad_documental.json` (Etapa 4/10)  

---

## 1. Resumen cuantitativo de la cobertura provincial y municipal de Salta

Tras la ampliación, verificación HTTP/TLS/DNS/`robots.txt` y normalización de la **Etapa 5/10**, el Registro Maestro de NEWAR pasó de **88 fuentes y 48 recursos** a:

| Dimensión del catálogo | Etapa 2/3 (base) | Etapa 5 (actual) | Variación |
|---|---:|---:|---:|
| Fuentes totales en `data/fuentes_registro.json` | 88 | **113** | **+25** |
| Recursos vinculados en `recursos[]` | 48 | **87** | **+39** |
| Fuentes provinciales de Salta (`SAL-*`) | 31 | **43** | **+12** |
| Fuentes municipales de Salta (`MUN-*`) | 10 | **16** | **+6** |
| Fuentes sectoriales/privadas de Salta (`SEC-*` nuevas) | 0 | **7** | **+7** |
| Recursos provinciales/municipales de Salta (`SAL-*` + `MUN-*`) | 22 | **61** | **+39** |
| Municipios explicitados nominativamente | 11 + 1 agregado | **60 (en 23 departamentos)** | **100% explícito** |
| Hallazgos técnicos/documentales (`hallazgos_y_duplicados`) | 10 | **13** | **+3** |

---

## 2. Desglose por categoría institucional (A–J)

### A. Poder Ejecutivo provincial y Boletín Oficial
- `SAL-EJ-PORTAL` (`https://salta.gob.ar/`): Portal central del Gobierno de Salta (**C** comunicacional en prensa / **A–B** en documentos orgánicos). Se ampliaron recursos verificados: `REC-SAL-EJ-ORGANISMOS-PDF` (`/organismos`), `REC-SAL-EJ-ORGANIGRAMAS-WEB` (`/organismos/organigramas`), `REC-SAL-EJ-GOBJUST` (`-3`), `REC-SAL-EJ-SECGEN` (`-13`), `REC-SAL-EJ-DESSOC` (`-34`) y `REC-SAL-EJ-COORDADM` (`-37`), sumados a Gobernación (`-1`), Vicegobernación (`-2`) y Jefatura de Gabinete (`-4`).
- `SAL-EJ-SALUD`: **URL normalizada** de `.../ministerio-de-salud-publica-12` a **`https://salta.gob.ar/organismos/ministerio-de-salud-publica-9`** (**verificada**, **B**). La auditoría en vivo comprobó que `-12` redirige al Ministerio de Economía (`HAL-SALUD-01`), conservándose la referencia histórica en observaciones.
- `SAL-EJ-PROD` (`https://produccionsalta.gob.ar/`): **verificada** HTTP 200 y `robots.txt` permisivo (**C**). Complementada con `REC-SAL-EJ-PRODMINT`.
- `SAL-EJ-CULT` (`https://culturasalta.gov.ar/`): **verificada** HTTP 200 y `robots.txt` permisivo (**C**).
- `SAL-EJ-EDUC` (`https://edusalta.gov.ar/`): marcada **`degradada`** (`parcialmente_verificada`) por error `SSL: CERTIFICATE_VERIFY_FAILED`; se agregó respaldo limpio `REC-SAL-EJ-EDUC-PORTAL` (`salta.gob.ar/...-7`).
- `SAL-EJ-SEG` (`https://policiadesalta.gob.ar/`): marcada **`no_disponible`** (`degradada`) por DNS NXDOMAIN en `www` y fallo SSL en `institucional.policiadesalta.gob.ar`; se agregó respaldo limpio `REC-SAL-EJ-SEG-MINISTERIO` (`salta.gob.ar/...-6`).
- `SAL-BO-PROV` (`https://boletinoficialsalta.gob.ar/`): fuente primaria normativa provincial (**A**, `verificada`).

### B. Economía, Finanzas, Contaduría, Tesorería, Presupuesto, Compras y Rentas
- `SAL-EJ-ECON` (`https://economiasalta.gob.ar/`): en Etapas 1–2 figuraba `no_disponible` por timeout desde GitHub Actions; en verificación directa del `2026-12-08` respondió **HTTP 200** con `robots.txt` permisivo (**verificada**, conservando la advertencia histórica de timeouts en runners). Incluye `REC-SAL-ECON-FINANZAS` y `REC-SAL-ECON-MODERNIZACION`.
- `SAL-EJ-CONT` (**nueva**, **A**, `verificada`): Contaduría General de la Provincia (`https://economiasalta.gob.ar/contaduria/`).
- `SAL-EJ-TESOR` (**nueva**, **A**, `verificada`): Tesorería General de la Provincia (`https://economiasalta.gob.ar/tesoreria/`).
- `SAL-EJ-PRES` (`https://presupuesto.salta.gob.ar/`, **A**, `verificada`): ampliada con 5 recursos verificados (`proyecto-presupuesto-2027`, `esquema-ahorro-inversion`, `regimen_responsabilidad_fiscal`, `normativas_formularios`, `finalidad_funcion`).
- `SAL-EJ-COMP` (`https://compras.salta.gob.ar/`, **A**, `parcialmente_verificada`): portal clásico de la Unidad Central de Contrataciones.
- `SAL-COMP-SALTACOMPRA` (**nueva**, **A**, `verificada`, `manual`, **`verificado_restringido`**): portal electrónico SaltaCompra (`https://saltacompra.gob.ar/`), cuyo `robots.txt` prohíbe rastreo automático (`Disallow: /`); acompañado de `REC-SAL-COMP-PROVEEDORES` (`proveedores.finanzas.gob.ar`) y `REC-SAL-COMP-GUIA` (`aprende.saltacompra.gob.ar/proveedores`).
- `SAL-EJ-DGR` (`https://dgrsalta.gov.ar/`, **A**, `parcialmente_verificada`): ampliada con `REC-SAL-DGR-MUNICIPIOS` (`municipios.dgrsalta.gov.ar`).

### C. Organismos descentralizados, entes reguladores, sociedades estatales y concesionarias privadas
- `SAL-REG-ENRESP` (`https://ente.gob.ar/`, **A**, `verificada`): `robots.txt` con `Crawl-delay: 2` y exclusión de `/buscar`. Regula tarifas y servicios de agua y electricidad.
- `SAL-REG-AMT` (`https://amtsalta.gob.ar/`, **A**, `verificada`, **`verificado_restringido`**): `robots.txt` exige `Crawl-delay: 60`, ventana `0300-1200` y tasa máxima de consultas.
- `SAL-DES-VIALIDAD` (**nueva**, **B**, `verificada`): Dirección de Vialidad de Salta (`https://vialidadsalta.gob.ar/`).
- `SAL-DES-IPS` (**nueva**, **B**, `verificada`): Instituto Provincial de Salud de Salta (`https://ipssalta.gov.ar/`).
- `SAL-EMP-REMSA` (**nueva**, **B**, `verificada`): Recursos Energéticos y Mineros de Salta S.A. (`https://remsa.gob.ar/`).
- `SAL-EMP-COSAYSA` (**nueva**, **B**, `degradada` / `parcialmente_verificada`): Aguas del Norte — CoSAySA S.A. (`https://aguasdelnortesalta.com.ar/`, fallo TLS `CERTIFICATE_VERIFY_FAILED`).
- `SAL-DES-IPV` (`https://ipvsalta.gob.ar/`, **B**, **`no_disponible`** por `ConnectionResetError`) y `SAL-EMP-SAETA` (`https://saetasalta.com.ar/`, **C**, **`no_disponible`** por HTTP 500).
- `SEC-PRIV-EDESA` (**nueva**, **D** privada): EDESA S.A. (`https://edesa.com.ar/`), clasificada explícitamente como **concesionaria privada** y no como organismo público.

### D. Poder Legislativo provincial
- `SAL-LEG-DIP` (`https://diputadosalta.gob.ar/`, **A**, `verificada`): ampliada con `/web/comisiones`, `/web/proyectos_aprobados?tipo=ley`, `/web/proyectos_pendientes?tipo=ley` y `/web/versiones_taquigraficas`.
- `SAL-LEG-SEN` (`https://senadosalta.gob.ar/`, **A**, `verificada`): ampliada con `/senado/comisiones/`, `/proyectos/`, `/versiones-taquigraficas/` y `/administrativa/ejecuciones-presupuestarias/`.

### E y F. Poder Judicial y Ministerio Público provincial
- `SAL-JUD-PJ` (`https://justiciasalta.gov.ar/`, **A**, `verificada`): ampliada con `/es/acordadas`, `/es/jurisprudencia-inicio`, `/es/estadisticas` y `/es/distritos-judiciales`.
- `SAL-JUD-CMAG` (**A**) y `SAL-JUD-ESC` (**B**): marcadas **`no_disponible`** (`timeout` el `2026-12-08`).
- `SAL-JUD-MP` (**nueva**, **B**, `degradada` / `parcialmente_verificada` por fallo TLS): Colegio de Gobierno del Ministerio Público (`https://mpublico.gov.ar/`).
- `SAL-JUD-MPF` (**C**, `verificada` HTTP 200 + `robots.txt`) y `SAL-JUD-MPD` (**B**, `verificada` HTTP 200 + `robots.txt`).
- `SAL-JUD-MPT` (**B**, `degradada` / `parcialmente_verificada` por fallo TLS `CERTIFICATE_VERIFY_FAILED`).

### G. Organismos de control y electorales
- `SAL-CTRL-FISC` (`https://fiscaliadeestado.salta.gov.ar/`, **A**, `verificada` HTTP 200 + `robots.txt` `Allow: /`).
- `SAL-CTRL-AGP` (**A**, **`no_disponible`** por fallo DNS el `2026-12-08`) y `SAL-CTRL-SIGEP` (**A**, **`no_disponible`** por timeout el `2026-12-08`).
- `SAL-ELEC-TES` (`https://electoralsalta.gov.ar/`, **A**, `verificada`): ampliada con 5 recursos descargables/estructurados (escrutinio definitivo, resultados por municipio, establecimientos y mesas 2025 XLSX, acta de proclamación 2025 PDF y normativas).

### H. Estadística, Datos Abiertos y Cartografía (IDESA)
- `SAL-DA-PORTAL` (`https://datospublicos.salta.gob.ar/`, **B**, `verificada`, **`verificado_restringido`**): CKAN 2.7.6 operativo con **107 datasets** en `package_list`, pero `robots.txt` declara **`Disallow: /api/`** y `Crawl-Delay: 10` (`HAL-ROB-01`). Se documentan tanto `/dataset` como la restricción de `/api/`.
- `SAL-EST-DGES` (`https://estadisticas.salta.gov.ar/`, **B**, **`degradada`** / `parcialmente_verificada`): el `2026-12-08` redirige a `/web/` bajo el título *"Página web en mantenimiento"*.
- `SAL-GEO-IDESA` (**nueva**, **B**, `verificada`, **`verificado_restringido`**): Geoportal IDESA (`https://geoportal.salta.gob.ar/`), reemplaza al dominio legado `idesa.gob.ar` (SSL roto en mantenimiento); expone `WMS GetCapabilities` en `REC-SAL-GEO-IDESA-WMS` respetando `Disallow: /api/` en `robots.txt`.

### I. Universidades y sistema científico en Salta
- `SAL-EDU-UNSA` (**B**, `verificada` HTTP 200 + `robots.txt`).
- `SAL-CIEN-CONICET` (**nueva**, **B**, `verificada`): CCT CONICET Salta–Jujuy (`https://salta-jujuy.conicet.gov.ar/`).
- `SAL-EDU-UCASAL` (**D**, `parcialmente_verificada`, privada).

### J. Turismo, economía mixta, colegios profesionales y cámaras empresariales
- `SAL-EJ-TURISMO` (**nueva**, **C**, `verificada`): Portal Visit Salta (`https://visitsalta.ar/`).
- `SAL-DES-PROSALTA` (**nueva**, **C**, `verificada`): Fundación ProSalta (`https://prosalta.org.ar/`, naturaleza mixta público-privada explicitada).
- Entidades no estatales clasificadas estrictamente como **`D`**: `SEC-COL-CPCES`, `SEC-COL-ABOGADOS`, `SEC-COL-COLMEDSA`, `SEC-COL-COPAIPA` (fallo SSL), `SEC-CAM-UIS` y `SEC-CAM-COMERCIO`.

---

## 3. Distribución por confiabilidad documental y verificación (`SAL-*` + `MUN-*`)

| Ámbito | Total | `verificada` | `parcialmente_verificada` | `no_disponible` | Nivel A | Nivel B | Nivel C | Nivel D |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Provinciales (`SAL-*`) | **43** | 28 | 8 | 7 | 17 | 16 | 9 | 1 |
| Municipales (`MUN-*`) | **16** | 9 | 6 | 1 | 5 | 2 | 9 | 0 |
| Sectoriales nuevas de Salta (`SEC-*`) | **7** | 6 | 1 | 0 | 0 | 0 | 0 | 7 |

---

## 4. Cobertura real de los 60 municipios en los 23 departamentos

En la Etapa 5 se eliminó la fila agregada genérica (*"Restantes 49 municipios"*) y se listaron nominativamente los **60 municipios reales** distribuidos en los **23 departamentos** de Salta (coincidencia exacta con `data/censo_salta.json`):

| Estado digital municipal (`cobertura_municipal_salta`) | Cantidad | Detalle |
|---|---:|---|
| `portal_propio_verificado` | **11** | Salta (`MUN-CAP-EJ` / `MUN-CAP-HCD`), San Lorenzo (`MUN-SLOR-EJ` / `MUN-SLOR-HCD`), San Ramón de la Nueva Orán (`MUN-ORAN-EJ`), Tartagal (`MUN-TART-EJ`), Cafayate (`MUN-CAF-EJ`), San José de los Cerrillos (`MUN-CERR-EJ`), Rosario de la Frontera (`MUN-RF-HCD`), **La Caldera (`MUN-LCAL-EJ`)**, **Campo Quijano (`MUN-QUIJ-EJ`)**, **General Enrique Mosconi (`MUN-MOSC-EJ`)**, **Tolar Grande (`MUN-TOLA-EJ`)** |
| `pendiente_verificacion` | **7** | Chicoana (`MUN-CHIC-TUR`, sitio turístico `.tur.ar`, administrativo pendiente), Cachi (`MUN-CACH-TUR`, sitio turístico `.tur.ar`, `cachi.gob.ar` NXDOMAIN), Vaqueros (`municipalidadvaqueros.gob.ar` NXDOMAIN), Aguaray (`aguaray.gob.ar` sin ruta), General Güemes, Joaquín V. González, Rosario de Lerma |
| `sin_portal_verificado` | **1** | San José de Metán (`MUN-MET-EJ` conservada históricamente; `metan.gov.ar` y `metan.gob.ar` dieron NXDOMAIN el `2026-12-08`) |
| `portal_provincial_centralizado` | **41** | Municipios restantes trazados oficialmente mediante `SAL-BO-PROV` (Boletín Oficial Provincial), `SAL-CTRL-AGP` (Auditoría General) y GeoRef |
| **Total provincial** | **60** | **23 de 23 departamentos cubiertos** |

---

## 5. Compatibilidad con Etapas 2, 3 y 4 y procedimiento de mantenimiento

1. **No alteración del modelo epistemológico ni de código heredado:** no se modificaron `index.html`, módulos JS, recolectores, workflows ni los scripts Python de las etapas 2, 3 y 4.
2. **Sincronización determinista:**
   - Regenerar índice: `python3 scripts/fuentes_index.py generar && python3 scripts/fuentes_index.py verificar`
   - Sincronizar metadatos de trazabilidad documental (sin crear documentos ni evidencias ficticias): `python3 scripts/trazabilidad_documental.py generar && python3 scripts/trazabilidad_documental.py verificar`
   - Ejecutar batería de Etapa 5: `python3 -m unittest tests/test_fuentes_provinciales_salta.py -v`
3. **Advertencia sobre pruebas de instantánea heredadas:**
   - `tests/test_fuentes_registro.py::test_08` (Etapa 2) comprueba la inexistencia histórica de `data/fuentes_index.json` y el conteo original previo a las Etapas 3–5.
   - `tests/test_fuentes_index.py` (`test_12`, `test_13`, `test_20`, Etapa 3) compara conteos fijos de la fotografía de Etapa 2 (`88` fuentes, `48` recursos, `6` nivel D, `["SAL-EJ-ECON"]` como única `no_disponible`). Ambos archivos se preservan intactos conforme a la regla de no modificar etapas anteriores.
