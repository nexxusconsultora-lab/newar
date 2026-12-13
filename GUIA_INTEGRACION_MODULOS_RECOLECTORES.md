# GUÍA DE INTEGRACIÓN DE MÓDULOS Y RECOLECTORES (ETAPA 8/10)

## 1. Propósito y límites de la Etapa 8

La **Etapa 8/10** conecta el Registro Maestro de Fuentes (`data/fuentes_registro.json`), el Índice Rápido (`data/fuentes_index.json`) y la trazabilidad documental (`data/trazabilidad_documental.json`) con los recolectores operativos y las vistas de consulta de NEWAR, sin reescribir la plataforma ni romper contratos históricos.

Principios operativos respetados:
- Exclusivamente **Etapa 8/10** dentro del máximo absoluto de diez etapas.
- Sin dependencias externas nuevas ni servicios pagos (biblioteca estándar de Python y JS nativo en frontend).
- Modelo epistemológico preservado (`SOURCE -> OBSERVATION -> EVIDENCE -> ASSERTION -> ASSERTION_DECISION`).
- Cambios **aditivos y no destructivos**: los campos de procedencia (`fuente_id`, `recurso_id`, `confiabilidad_documental`, `fecha_observacion`, `estado_disponibilidad`) se incorporan sin sobrescribir ni borrar registros previos.
- Separación estricta entre `fecha_publicacion` (puede ser `null` cuando no consta en el documento) y `fecha_observacion` (cuándo lo recolectó o verificó NEWAR).
- Sin modificaciones destructivas en `data/trazabilidad_documental.json`: las observaciones operativas en tiempo de ejecución de recolectores se registran en `data/trazabilidad_recolectores.json`.

---

## 2. Arquitectura de integración (`scripts/integracion_fuentes.py`)

El módulo puente `scripts/integracion_fuentes.py` centraliza la conexión controlada entre cualquier recolector y el índice rápido:

1. **Carga perezosa y tolerante a fallos (`cargar_indice_rapido`)**
   - Lee `data/fuentes_index.json` bajo demanda y lo cachea por raíz.
   - Si el archivo no existe o está dañado, devuelve `None` para que los recolectores continúen funcionando con su lógica base.
2. **Resolución de fuentes y recursos (`resolver_fuente`, `ALIAS_FUENTE_OPERATIVA`)**
   - Resuelve por `recurso_id`, `fuente_id`, alias operativo histórico (`bora-primera`, `diputados-salta`, `senado-nacion`, `odd:senado-nacion:orden`, `indec`, `electoral-salta`, `fmi`, `bm`, `bcra`, etc.), URL canónica o subdominio de una fuente oficial registrada.
3. **Procedencia aditiva y trazabilidad (`enriquecer_registro_aditivo`, `registrar_trazabilidad_recolector`)**
   - Agrega `fuente_id`, `recurso_id`, `confiabilidad_documental`, `fecha_observacion` y `estado_disponibilidad` sin pisar valores existentes ni fabricar fechas de publicación.
   - Registra observaciones operativas con estructura `SOURCE -> DOCUMENT -> REPRESENTATION -> OBSERVATION` en `data/trazabilidad_recolectores.json`.
4. **Utilidades compartidas de seguridad y atomicidad**
   - `validar_url_segura(url)`: acepta solo `http`/`https`, valida hostname, rechaza credenciales incrustadas, caracteres de control/HTML y longitudes mayores a 2000 caracteres.
   - `descargar_bytes_seguros(url, max_bytes=...)`: descarga acotada por tamaño para evitar desbordes de memoria.
   - `robots_permite_url(url, user_agent=..., cache=...)`: consulta y cachea `/robots.txt` por host antes de scrapear.
   - `escribir_json_atomico(ruta, datos)`: escribe en un archivo temporal en el mismo directorio y reemplaza de forma atómica con `os.replace()`.
   - `cruzar_dominio_con_indice(dom)`: verifica si un dominio candidato ya existe en el catálogo maestro.

---

## 3. Clasificación de módulos e inventarios

### Prioridad A — Adaptados e integrados
| Módulo / Archivo | Mejoras implementadas en Etapa 8 |
|---|---|
| `scripts/nomina.py` | Integra el endpoint JSON oficial verificado del Senado de la Nación (`NAC-LEG-SEN` / `REC-NAC-SEN-JSON-SENADORES`) filtrando Salta con fallback no destructivo; valida URLs, consulta `robots.txt`, acota descargas (8 MB), escribe JSON de forma atómica y agrega procedencia en `nomina_status.json` y `politicians.json`. |
| `scripts/oficiales.py` | Adjunta `fuente_id`, `recurso_id`, `confiabilidad_documental`, `fecha_observacion` y `estado_disponibilidad` en boletines e ítems; valida enlaces extraídos con `validar_url_segura`, acota HTML a 12 MB y usa `escribir_json_atomico`. |
| `scripts/orden_del_dia.py` + `data/fuentes_orden_del_dia.json` | Vincula cada cámara (`NAC-LEG-HCDN`, `NAC-LEG-SEN`, `SAL-LEG-DIP`, `SAL-LEG-SEN`) e incorpora el recurso verificado `REC-NAC-SEN-ORDEN-DIA` (`ordenDelDia` del Senado Nacional); valida URLs y registra disponibilidad y procedencia. |
| `scripts/actualizar_indec.py` | Vincula `NAC-EST-DATOSGOB` / `REC-NAC-DATOSGOB-SERIES` (confiabilidad `B`), distingue `ultimo.fecha` (período publicado) de `fecha_observacion`, acota descargas (2 MB) y preserva series previas ante fallos HTTP (ej. 521). |
| `scripts/actualizar_autoridades.py` | Respeta `robots.txt` (reportando `bloqueada_por_waf` si corresponde), valida URLs y tamaño (4 MB), vincula `SAL-LEG-SEN` / `REC-SAL-SEN-AUTORIDADES` (confiabilidad `A`) y usa escritura atómica. |

### Prioridad B — Enlazados con controles de seguridad y cruce maestro
| Módulo / Archivo | Mejoras implementadas en Etapa 8 |
|---|---|
| `scripts/elecciones.py` | Conserva la URL verificada `https://www.electoralsalta.gov.ar/` (`SAL-ELEC-TES`), agrega procedencia real (`NAC-ELEC-DINE`, `SAL-ELEC-TES`) en diagnósticos y resultados reales sin alterar `--simulacro`, y usa escritura atómica. |
| `scripts/elecciones_noticias.py` | Propaga `fuente_id` y `confiabilidad_documental` desde `oficiales.json` o por URL sin modificar la semántica de clasificación electoral, y escribe de forma atómica. |
| `scripts/verificar_fuentes.py` | Cruza cada dominio candidato contra `data/fuentes_index.json` (`en_registro`, `fuente_id_existente`, `nombre_en_registro`, `confiabilidad_existente`), acota descargas RSS (4 MB) y guarda atómicamente. |
| `scripts/consultoras.py` | Delega validación URL, descarga segura y guardado atómico en `integracion_fuentes.py`; enlaza fuentes oficiales/multilaterales (`fmi`, `bm`, `indec`, `bcra`, etc.) sin inventar IDs para consultoras privadas. |
| `scripts/macro.py` | Enlaza `INT-ORG-FMI` e `INT-ORG-BM` en `estado` y `fuentes_maestras`, validando URLs, tamaño máximo (12 MB) y guardado atómico. |

### Frontend de consulta (`index.html`)
- **`V.fuentes` (`#/fuentes`)**: preserva intactos los `Portales oficiales`, el `Marco legal del Poder Ejecutivo` y `Cambios en el gabinete`, e incorpora la subsección progresiva **Catálogo maestro de fuentes oficiales** cargada bajo demanda desde `data/fuentes_index.json`.
- Permite buscar por organismo, jurisdicción, ID o cualquiera de los 60 municipios de Salta, y filtrar por ámbito (`provincial`, `municipal`, `nacional`, `internacional`, `secundaria`), confiabilidad (`A`/`B`/`C`/`D`) y estado de verificación.
- Escapa todo texto externo con `esc()`, valida enlaces con `safe()`, utiliza `rel="noopener noreferrer"` y delega eventos con `addEventListener` sin manejadores inline ni cambios de identidad visual.

### Prioridad C — Preservados intactos (sin cambios innecesarios)
- `scripts/fuentes_registro.py`, `scripts/fuentes_index.py`, `scripts/trazabilidad_documental.py` y sus artefactos maestros (`data/fuentes_registro.json`, `data/fuentes_index.json`, `data/trazabilidad_documental.json`): se mantienen como fuente de verdad sin mutación.
- `scripts/monitor.py`, `scripts/resumen_diario.py`, `scripts/radar_politico.py`, `scripts/encuestas.py`, `scripts/avisar_falla.py`, `scripts/telegram_bot.py` y módulos frontend (`briefing`, `envivo.js`, `mundo.js`, `elecciones.js`, `argentina.js`, `judicial.js`, `conexiones.js`): estables y fuera del alcance de reescritura de la Etapa 8.

---

## 4. Comandos de verificación

```bash
# Pruebas específicas de la Etapa 8 (offline, con mocks)
python3 -m unittest tests/test_etapa8_integracion.py -v

# Pruebas operativas de recolectores, trazabilidad y módulos clave
python3 -m unittest scripts/test_elecciones_recolector.py scripts/test_elecciones_noticias.py scripts/test_avisar_falla.py scripts/test_elecciones_simulacro.py scripts/test_modulos_clave.py tests/test_trazabilidad_documental.py tests/test_fuentes_nacionales_argentina.py tests/test_avisos.py tests/test_encuestas.py -v

# Verificación de integridad de Etapas 3 y 4 y auditoría estática
python3 scripts/fuentes_index.py verificar
python3 scripts/trazabilidad_documental.py verificar
python3 scripts/auditoria_seguridad.py
```
