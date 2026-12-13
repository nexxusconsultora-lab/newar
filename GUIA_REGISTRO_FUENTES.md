# NEWAR — Guía del Registro Maestro de Fuentes (Etapa 2/10)

Este documento define la estructura, criterios epistemológicos, reglas de deduplicación y procedimiento de alta para `data/fuentes_registro.json` y su esquema `data/fuentes_registro.schema.json`.

> **Alcance de la Etapa 2:** Este catálogo es exclusivamente de registro, normalización y validación. No modifica el modelo epistemológico de NEWAR, no altera `index.html`, módulos `.js`, recolectores `.py`, workflows de GitHub Actions ni los JSON operativos heredados. Tampoco genera `data/fuentes_index.json` en esta etapa.

---

## 1. Arquitectura del Catálogo

`data/fuentes_registro.json` se organiza en cuatro bloques principales:

1. **`fuentes[]` (entidad madre / institución o portal):** representa una institución, organismo, portal oficial o fuente secundaria/internacional única. Evita repetir el mismo organismo cuando distintos módulos leen subpáginas diferentes.
2. **`recursos[]` (subpáginas, PDFs, feeds y endpoints vinculados):** agrupa cada sección o endpoint específico enlazado mediante `fuente_id` (por ejemplo, `SAL-LEG-SEN` agrupa las nóminas departamental/alfabética, autoridades de cámara y el portal general).
3. **`cobertura_municipal_salta`:** controla los 60 municipios de la Provincia de Salta sin inventar dominios ni asumir portales digitales propios cuando no fueron verificados.
4. **`hallazgos_y_duplicados[]`:** documenta duplicados heredados, enlaces `http://`, contradicciones en comentarios, restricciones `403`/CAPTCHA y desfases de agregadores para su tratamiento futuro sin borrar historial.

---

## 2. Convención de Identificadores (`fuente_id` y `recurso_id`)

- **`fuente_id`** sigue el patrón `^[A-Z0-9]+(-[A-Z0-9]+)+$` con prefijo de jurisdicción + ámbito + organismo:
  - `SAL-*`: Provincia de Salta (`SAL-EJ-*`, `SAL-DA-*`, `SAL-EST-*`, `SAL-BO-*`, `SAL-LEG-*`, `SAL-JUD-*`, `SAL-CTRL-*`, `SAL-REG-*`, `SAL-DES-*`, `SAL-EMP-*`, `SAL-EDU-*`, `SAL-ELEC-*`).
  - `MUN-*`: Municipios y Concejos Deliberantes de Salta (`MUN-CAP-EJ`, `MUN-CAP-HCD`, `MUN-ORAN-EJ`, etc.).
  - `NAC-*`: Estado Nacional Argentino (`NAC-EJ-*`, `NAC-BO-*`, `NAC-NORM-*`, `NAC-PRES-*`, `NAC-COMP-*`, `NAC-LEG-*`, `NAC-JUD-*`, `NAC-REG-*`, `NAC-EST-*`, `NAC-GEO-*`, `NAC-FIN-*`, `NAC-CTRL-*`, `NAC-ELEC-*`, `NAC-MED-*`).
  - `INT-*`: Organismos internacionales técnicos y cartográficos (`INT-ORG-FMI`, `INT-ORG-BM`, `INT-ORG-BID`, `INT-ORG-CEPAL`, `INT-GEO-NE`).
  - `SEC-*`: Fuentes secundarias, periodísticas o colaborativas (`SEC-MED-*`, `SEC-COL-*`, `SEC-GEO-*`).
- **`recurso_id`** sigue el patrón `^REC-[A-Z0-9-]+$` y enlaza siempre con un `fuente_id` existente.

---

## 3. Diccionario de Campos de `fuentes[]` (27 campos obligatorios)

| Campo | Tipo | Descripción y regla |
| :--- | :--- | :--- |
| `fuente_id` | string | Identificador único inmutable (`SAL-BO-PROV`, `NAC-ELEC-DINE`, etc.). |
| `nombre_oficial` | string | Denominación institucional oficial del organismo o fuente. |
| `organismo_responsable` | string | Ministerio, cámara, corte, ente, municipio u organización responsable. |
| `jurisdiccion` | string | Ámbito jurisdiccional (`Provincia de Salta`, `Nacional (República Argentina)`, `Municipio de ...`, etc.). |
| `categoria_tematica` | string | Clasificación temática principal (legislación, electoral, presupuesto, judicial, etc.). |
| `url_original` | string \| null | URL original verificada (`http://` o `https://`). Si aún no existe portal digital verificado, usar `null`. |
| `contenido` | string | Resumen verificable de documentos, series o secciones disponibles. |
| `formato` | array\<enum\> | Formatos observados: `html`, `pdf`, `json`, `csv`, `xlsx`, `xls`, `xml`, `rss`, `geojson`, `shp`, `gpkg`, `wms_wfs`, `txt`, `sin_dato`. |
| `frecuencia_actualizacion` | string \| null | Periodicidad conocida (`Diaria`, `Semanal`, `Anual`, etc.) o `null` si no consta. |
| `ultima_verificacion` | string \| null | Fecha ISO `YYYY-MM-DD` de la última comprobación real, o `null`. |
| `disponibilidad` | enum | `disponible`, `degradada`, `bloqueada_403`, `timeout`, `requiere_token`, `requiere_captcha`, `sin_portal_verificado`, `pendiente`. |
| `condiciones_licencia` | string \| null | Términos de uso, licencia abierta (`CC-BY 4.0`, dominio público) o restricciones legales. `null` si no se confirmó. |
| `confiabilidad_documental` | enum | Clasificación epistemológica obligatoria: `A`, `B`, `C` o `D` (ver sección 5). |
| `observaciones_limitaciones` | string | Limitaciones técnicas, advertencias epistemológicas, duplicados o restricciones de privacidad. |
| `modulo_destino` | array\<string\> | Módulos actuales de NEWAR (`oficiales`, `orden_del_dia`, `nomina`, `poderes`, `judicial`, `elecciones`, `indec`, `censo`, `argentina`, `macro`, `consultoras`, `monitor`, `envivo`, `curriculums`) o `pendiente_integracion`. |
| `tipo_acceso` | enum | `api_rest`, `descarga`, `html_estatico`, `html_dinamico`, `pdf`, `rss`, `manual`, `mixto`, `sin_acceso_digital`. |
| `endpoints` | array\<string\> | Lista de endpoints REST/RSS verificados. Vacía (`[]`) si no hay endpoint confirmado. |
| `autenticacion` | enum | `ninguna`, `token_jwt`, `api_key_gratuita`, `captcha`, `usuario_habilitado`, `pendiente_verificar`. |
| `respeta_robots` | enum | `verificado_permitido`, `verificado_restringido`, `error_consulta_robots`, `no_aplica_api`, `pendiente`. |
| `url_canonica` | string \| null | URL normalizada (`https`, host en minúsculas sin `www.`, ruta conservada) para detectar duplicados. |
| `idioma` | string | Código ISO (`es`, `en`, etc.). |
| `alcance_geografico` | string | Cobertura territorial (`Salta`, `Salta Capital`, `Argentina / Salta`, etc.). |
| `temas` | array\<string\> | Etiquetas temáticas normalizadas en minúsculas y guion bajo. |
| `estado_verificacion` | enum | `verificada`, `parcialmente_verificada`, `pendiente`, `no_disponible`. |
| `fecha_alta` | string | Fecha ISO `YYYY-MM-DD` de incorporación al registro maestro. |
| `fecha_ultima_revision` | string | Fecha ISO `YYYY-MM-DD` de la última revisión del registro. |
| `origen_registro` | enum | `inventario_etapa_1`, `descubrimiento_nuevo`, `revision_manual`, `repositorio_existente`. |

---

## 4. Diccionario de Campos de `recursos[]` (11 campos obligatorios)

| Campo | Tipo | Descripción |
| :--- | :--- | :--- |
| `recurso_id` | string | Identificador único `REC-...`. |
| `fuente_id` | string | Referencia exacta al `fuente_id` de la entidad madre. |
| `nombre` | string | Título descriptivo de la sección, documento o endpoint. |
| `url` | string | URL exacta del recurso (`https://...`). |
| `tipo_recurso` | enum | `institucional`, `organigrama`, `autoridades`, `noticias`, `normativa`, `documentos`, `presupuesto`, `contrataciones`, `datos_abiertos`, `api`, `nomina`, `orden_del_dia`, `boletin`, `expedientes`, `estadisticas`, `escrutinio`, `padron`, `canal_vivo`. |
| `contenido` | string | Descripción del recurso y de qué archivo/script de NEWAR lo consume hoy si aplica. |
| `metodo_acceso` | enum | `api_rest`, `descarga`, `html_estatico`, `html_dinamico`, `pdf`, `rss`, `manual`, `mixto`. |
| `frecuencia_actualizacion` | string \| null | Frecuencia observada o `null`. |
| `estado_verificacion` | enum | `verificada`, `parcialmente_verificada`, `pendiente`, `no_disponible`. |
| `ultima_verificacion` | string \| null | Fecha ISO `YYYY-MM-DD` o `null`. |
| `observaciones` | string | Detalles operativos (errores 403/timeout, uso manual por CAPTCHA, alias técnicos). |

---

## 5. Criterios de Confiabilidad Documental (`A / B / C / D`)

- **Nivel `A` — Primaria normativa o registral:** boletines oficiales (BORA, Boletín Oficial de Salta, Boletín Municipal), leyes, decretos, acordadas, fallos, actas de escrutinio definitivo y nóminas oficiales de cámaras legislativas y tribunales.
- **Nivel `B` — Oficial estadística o técnica:** INDEC, Censo 2022, DGES Salta, BCRA, IGN, Datos Argentina (`series` y `georef`), Presupuesto Abierto, portales de datos abiertos CKAN y organismos multilaterales técnicos (FMI, BM, BID, CEPAL) o cartografía de dominio público (Natural Earth).
- **Nivel `C` — Oficial comunicacional:** portales de prensa ministerial, gacetillas, redes institucionales y señales audiovisuales estatales. Acreditan agenda o difusión pública, **no sustituyen** al decreto, ley o fallo original.
- **Nivel `D` — Secundaria, periodística, privada o colaborativa:** diarios digitales, agregadores RSS (Google News), Wikipedia, consultoras privadas, repositorios comunitarios derivados (`mgaitan`) e instituciones privadas. Sirven para descubrimiento o contraste, pero **está prohibido** usarlas como prueba única de designaciones, mandatos o actos administrativos, y el validador impide clasificarlas como `A` o `B`.

---

## 6. Reglas de Deduplicación, Preservación Histórica y Cobertura Municipal

1. **Una sola entidad madre por organismo:** si varios módulos leen secciones diferentes del mismo portal (p. ej. `senadosalta.gob.ar` o `salta.gob.ar`), se registra **una** entrada en `fuentes[]` y cada URL específica se agrega en `recursos[]` vinculada por `fuente_id`.
2. **Prohibida la eliminación silenciosa:** los duplicados detectados en archivos heredados (`poderes.json`, `consultoras.json`, `fuentes_oficiales.json`, `fuentes_orden_del_dia.json`) se registran en `hallazgos_y_duplicados[]` con `conserva_historico: true` hasta su integración controlada en etapas posteriores.
3. **Normalización canónica:** `url_canonica` convierte el esquema a `https`, pasa el host a minúsculas, quita `www.` y conserva la ruta. El script `scripts/validar_fuentes_registro.py` rechaza colisiones de `url_canonica`, `endpoints` o `recursos[].url`.
4. **Cobertura de los 60 municipios de Salta:** ningún municipio sin verificación en vivo recibe URL supuesta; los no relevados permanecen en `pendiente_verificacion` o trazados vía `SAL-BO-PROV` y `SAL-CTRL-AGP`.

---

## 7. Procedimiento para Incorporar una Nueva Fuente o Subpágina

1. Comprobar si el organismo o dominio ya existe en `data/fuentes_registro.json` (buscando por `organismo_responsable` o dominio en `url_canonica`).
2. **Si el organismo ya existe:** no crear otra fila en `fuentes[]`; agregar una entrada en `recursos[]` apuntando al `fuente_id` existente.
3. **Si es un organismo nuevo:** verificar su URL real y estado de disponibilidad (sin inventar endpoints ni licencias; usar `null` / `[]` / `pendiente` cuando falte confirmación).
4. Asignar `fuente_id` siguiendo la convención de prefijos y verificar que no exista.
5. Completar los 27 campos obligatorios de `fuentes[]`, normalizando `url_canonica`.
6. Asignar `confiabilidad_documental` (`A/B/C/D`) respetando la separación entre documentos normativos (`A`), técnicos (`B`), comunicacionales (`C`) y secundarios (`D`).
7. Revisar `robots.txt`, requisitos de autenticación (`token_jwt`, `captcha`, `api_key_gratuita`) y términos de uso; si exige CAPTCHA o clave personal, marcar `tipo_acceso: "manual"` y prohibir automatización.
8. Verificar cumplimiento de protección de datos personales (sin domicilios particulares, CUIL/claves fiscales privadas, padrones ni DDJJ reservadas).
9. Si reemplaza o corrige una cita secundaria previa (`D`), dejar constancia en `hallazgos_y_duplicados[]` sin borrar la trazabilidad histórica.
10. Ejecutar la validación integral antes de aceptar el cambio:
    ```bash
    python3 scripts/validar_fuentes_registro.py
    python3 -m unittest tests/test_fuentes_registro.py -v
    ```
11. Confirmar que no aparezcan alertas de seguridad con `python3 scripts/auditoria_seguridad.py`.
12. Documentar en `fecha_ultima_revision` la fecha de actualización del catálogo.

---

## 8. Reglas Legales, Técnicas y de Privacidad

- **Sin evasión técnica:** ante HTTP `403`, bloqueos WAF o `CAPTCHA` (`www.hcdn.gob.ar`, `scw.pjn.gov.ar`, `padron.gob.ar`), se registra la restricción (`bloqueada_403` / `requiere_captcha`) y se priorizan canales abiertos oficiales (`datos.hcdn.gob.ar`) o consulta manual.
- **Sin secretos en JSON:** jamás almacenar tokens JWT, API keys o contraseñas dentro de `data/fuentes_registro.json` (solo el nombre de la variable de entorno cuando aplique, p. ej. `DINE_TOKEN`).
- **Sin datos personales protegidos:** quedan excluidas consultas tributarias individuales (DGR/ARCA), beneficiarios individuales (ANSES/IPV) y anexos reservados de declaraciones juradas (OA).
