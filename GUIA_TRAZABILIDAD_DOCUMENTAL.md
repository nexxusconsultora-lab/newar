# GUÍA DE TRAZABILIDAD DOCUMENTAL DE NEWAR (ETAPA 4/10)

## 1. Propósito y principio de autoridad

Esta guía documenta la capa de trazabilidad documental implementada en la **Etapa 4/10** de NEWAR:

- Motor y validador: `scripts/trazabilidad_documental.py`
- Almacenamiento derivado y trazable: `data/trazabilidad_documental.json`
- Suite de pruebas (22 validaciones): `tests/test_trazabilidad_documental.py`

La fuente de verdad del catálogo institucional continúa siendo exclusivamente `data/fuentes_registro.json` (Etapa 2) junto con su índice de consultas rápidas `data/fuentes_index.json` (Etapa 3). La capa documental **referencia** fuentes y recursos mediante `fuente_id` y `recurso_id` sin duplicar ni alterar el catálogo maestro.

---

## 2. Recorridos epistemológicos oficiales

### 2.1 Recorrido directo sobre documentos
```text
SOURCE -> DOCUMENT -> REPRESENTATION -> OBSERVATION -> EVIDENCE -> ASSERTION -> ASSERTION_DECISION
```

### 2.2 Recorrido con inferencia explícita
```text
SOURCE -> OBSERVATION -> EVIDENCE -> INFERENCE -> ASSERTION -> ASSERTION_DECISION
```

Reglas fundamentales:
1. **No toda observación genera una afirmación**: una `OBSERVATION` puede existir registrada sin producir `EVIDENCE` ni `ASSERTION` (en `data/trazabilidad_documental.json` existen observaciones puras de publicaciones sin afirmación derivada todavía).
2. **Toda inferencia produce una `ASSERTION`**: nunca modifica directamente entidades, cargos o relaciones proyectadas.
3. **Los campos proyectados en archivos operativos** (`politicians.json`, `dossiers.json`, etc.) son proyecciones derivadas, no verdades independientes de sus evidencias y decisiones.

---

## 3. Distinción entre documento original y representaciones derivadas

Un `DOCUMENT` representa la publicación o pieza documental identificable (PDF oficial, página institucional, cuadro estadístico, acta parlamentaria).

Cada `REPRESENTATION` asociada declara explícitamente:
- `tipo_representacion`: `html`, `pdf`, `texto_extraido`, `ocr`, `json`, `csv`, `archivo_descargado`, `fragmento_web`.
- `es_original`: `true` únicamente cuando refiere a la edición/soporte original; `false` para extracciones de texto, OCR o fragmentos resumidos.
- `estado_procesamiento`: `ok`, `parcial`, `error_extraccion`, `ocr_pendiente`, `inaccesible`.
- `advertencias_extraccion`: lista de advertencias metodológicas (por ejemplo, fragmentos truncados o fuentes secundarias).

El sistema impide por validación marcar `texto_extraido`, `ocr` o `fragmento_web` con `es_original=true`.

---

## 4. Diferencia entre fechas documentales, observación y vigencia

NEWAR separa estrictamente cinco planos temporales:

1. `fecha_publicacion`: cuándo publicó oficialmente el organismo emisor el documento (`null` si no consta en origen; prohibido inventarla).
2. `fecha_documento`: fecha intrínseca del acto o edición documental (`null` si se desconoce).
3. `fecha_incorporacion`: cuándo ingresó el registro al sistema NEWAR (`first_seen` en recolectores).
4. `fecha_observacion`: cuándo NEWAR o un revisor registró la `OBSERVATION`.
5. `vigente_desde` / `vigente_hasta`: ventana de vigencia canónica de la `ASSERTION` dentro del modelo histórico de NEWAR.

---

## 5. Manejo de contradicciones, fuentes A/B/C/D y decisiones append-only

- **Evidencias contradictorias (`caracter="contradiccion"`)**: coexisten permanentemente junto a las evidencias de respaldo (`caracter="respaldo"`). Resolver una afirmación **nunca borra** la evidencia que la contradice.
- **Confiabilidad A/B/C/D**: toda `OBSERVATION` hereda y valida su `estado_confiabilidad_origen` contra `data/fuentes_index.json`. Una fuente secundaria (`D`, como `SEC-COL-WIKIPEDIA`) no puede elevarse a `A` o `B`.
- **Documentos inaccesibles o con falla de extracción**: si todas las evidencias de respaldo provienen de documentos `bloqueado_o_inaccesible`/`caida_o_404` o representaciones `inaccesible`/`error_extraccion`, la afirmación **no puede marcarse como `aceptada`**.
- **Estados preservados sin alteración**:
  - `estado_canonico`: `ninguno`, `vigente`, `historica`, `reemplazada`.
  - `estado_epistemico`: `pendiente`, `en_conflicto`, `aceptada`, `rechazada`.
- **`ASSERTION_DECISION` estrictamente append-only**: cada nueva decisión recibe un número secuencial `orden` y referencia a su antecesora mediante `decision_anterior_id`. Está prohibido editar o eliminar decisiones pasadas.

---

## 6. Ejemplos reales e ilustrativos

### 6.1 Caso real del repositorio (Boletín Oficial de Salta N° 22322)
En `data/trazabilidad_documental.json` se encuentra trazado el ejemplar `DOC-OF-BO-SALTA-22322` (derivado de `data/oficiales.json`, ítem `bo-salta-5451d40e8a79`, fuente `SAL-BO-PROV` clase `A`):
- Representación original PDF (`REP-BO-SALTA-22322-PDF`, `es_original=true`) separada de la representación textual fragmentada (`REP-BO-SALTA-22322-TXT`, `es_original=false`).
- La pág. 1 respalda `ASSERT-GUSTAVO-SAENZ-GOBERNADOR` (`vigente` / `aceptada`), corroborada luego con `data/resoluciones.json` en modo append-only (`DEC-SAENZ-GOB-001` -> `DEC-SAENZ-GOB-002`).
- La pág. 73 documenta un edicto sobre *Juan Pablo López López* vinculado nominalmente por el recolector al concejal *Pablo Emanuel López*: se registra como evidencia de `contradiccion` (`EV-BO-SALTA-22322-HOMONIMO-CONTRA`) conservada en el historial y resuelta como `rechazada`.

### 6.2 Caso ilustrativo de consulta y evolución de versiones (ejemplo ilustrativo)
> **Nota**: Los identificadores de este apartado son **únicamente ilustrativos** para mostrar el uso de las funciones Python.

```python
import scripts.fuentes_index as fidx
import scripts.trazabilidad_documental as td

indice = fidx.cargar_indice()
store = td.cargar_trazabilidad()

# Reconstruir trazabilidad completa desde una afirmación hasta sus fuentes A/B/C/D
recorrido = td.reconstruir_recorrido(
    store,
    "ASSERT-SALTA-POBLACION-2022-DEFINITIVA",
    fuentes_index=indice,
)
print(recorrido["fuente_ids"])               # ['NAC-EST-INDEC', 'SEC-COL-WIKIPEDIA']
print(len(recorrido["evidencias_contradiccion"]))  # 1 (conservada en historial)

# Detectar duplicados, cambios de hash con igual título y cadenas de versiones
duplicados = td.detectar_duplicados_y_versiones(store)
```

---

## 7. Comandos de operación y verificación

```bash
# Regenerar determinísticamente data/trazabilidad_documental.json desde los archivos reales
python3 scripts/trazabilidad_documental.py generar

# Validar integridad referencial, seguridad, reglas epistemológicas y determinismo
python3 scripts/trazabilidad_documental.py verificar

# Consultar estadísticas resumidas
python3 scripts/trazabilidad_documental.py estadisticas

# Reconstruir la cadena completa de una afirmación hasta sus fuentes
python3 scripts/trazabilidad_documental.py reconstruir ASSERT-GUSTAVO-SAENZ-GOBERNADOR

# Ejecutar las 22 pruebas unitarias e integrales de la Etapa 4
python3 -m unittest tests/test_trazabilidad_documental.py -v
```
