# NEWAR — Guía del Índice de Consultas Rápidas de Fuentes (Etapa 3/10)

Esta guía explica en lenguaje claro cómo funciona `data/fuentes_index.json`, cómo se genera desde el catálogo maestro y cómo se realizan búsquedas y filtros sin alterar los módulos actuales de NEWAR.

---

## 1. ¿Para qué sirve este índice?

El archivo `data/fuentes_registro.json` guarda toda la información completa y detallada de las fuentes oficiales y secundarias de NEWAR.

`data/fuentes_index.json` cumple el rol opuesto y complementario: es un **índice de acceso rápido** pensado para que cualquier módulo o script futuro encuentre en milisegundos qué fuente o recurso necesita (por nombre, sigla, sigla histórica, tema, provincia, municipio, nivel de confiabilidad o formato descargable) **sin tener que leer ni recorrer todos los archivos dispersos del proyecto**.

---

## 2. Relación con el Registro Maestro

- **Única fuente de verdad:** `data/fuentes_registro.json` sigue siendo la única autoridad del catálogo.
- **Archivo derivado:** `data/fuentes_index.json` se construye automáticamente **solo** a partir de `data/fuentes_registro.json` (verificado previamente con `data/fuentes_registro.schema.json`).
- **Prohibición de contradicción:** el índice jamás inventa URLs, organismos ni estados. Incluye un código de verificación (`sha256`) de la versión exacta del registro maestro con la que fue generado.
- **Etapa 3 sin conexión al sitio web:** en esta etapa el índice queda listo y probado, pero todavía **no** se conecta a `index.html`, a los scripts JavaScript ni a los recolectores existentes.

---

## 3. ¿Qué información contiene `data/fuentes_index.json`?

1. **`fuente_maestra`:** versión, fecha de actualización y huella `sha256` de `data/fuentes_registro.json`.
2. **`estadisticas`:** conteos totales por ámbito (`provincial`, `municipal`, `nacional`, `internacional`, `secundaria`), nivel documental (`A/B/C/D`), estado de verificación, tipo de acceso y registros con campos nulos.
3. **`fuentes`:** diccionario indexado por `fuente_id` con los datos resumidos de cada institución, sus alias ya presentes en el catálogo (por ejemplo `BORA`, `ex AFIP`, `CSJN`, `HCDN`, `diputados.gob.ar`), municipios/departamentos asociados, indicadores booleanos (`tiene_api`, `es_descargable`), lista de `recurso_ids` y `campos_nulos`.
4. **`recursos`:** diccionario indexado por `recurso_id` con cada subpágina, PDF o endpoint vinculado, su `fuente_id` padre y su clasificación heredada.
5. **`municipios_salta`:** vista normalizada de los municipios registrados en la cobertura provincial de Salta.
6. **`indices`:** tablas invertidas listas para consulta directa sin recorrer toda la lista (`por_ambito`, `por_municipio`, `por_departamento`, `por_tema`, `por_confiabilidad`, `por_estado_verificacion`, `por_tipo_acceso`, `por_formato`, `por_tipo_organismo`, `por_modulo_destino`, `por_tipo_recurso`, `por_url_canonica`, `por_url_recurso`, `por_alias_norm` y `tokens`).

---

## 4. Cómo se genera y se actualiza

Cada vez que se incorpore o actualice una fuente en `data/fuentes_registro.json`, el índice se vuelve a generar de forma determinista con un único comando (no usa Internet ni modifica el registro maestro):

```bash
python3 scripts/fuentes_index.py generar
```

- Si el registro maestro no cambió, regenerar el índice produce exactamente el mismo archivo **byte por byte**.
- Antes de escribir `data/fuentes_index.json`, el generador valida el esquema, las referencias `fuente_id` ↔ `recurso_id`, las reglas epistemológicas (`A/B/C/D`) y la ausencia de duplicados. Si encuentra un error crítico, **detiene la generación** y no escribe un índice roto.

Para comprobar en cualquier momento que el índice está sincronizado con el registro maestro:

```bash
python3 scripts/fuentes_index.py verificar
```

Para ver el resumen de cantidades:

```bash
python3 scripts/fuentes_index.py estadisticas
```

---

## 5. Cómo se ejecutan las búsquedas y filtros

### Desde la terminal

```bash
# Buscar fuentes oficiales de Salta con recursos descargables sobre presupuesto
python3 scripts/fuentes_index.py buscar --provincia Salta --tema presupuesto --descargable

# Buscar por sigla o palabra clave (sin importar tildes ni mayúsculas)
python3 scripts/fuentes_index.py buscar --organismo "ex AFIP"
python3 scripts/fuentes_index.py buscar --texto "litio"

# Filtrar por nivel de confiabilidad documental y estado
python3 scripts/fuentes_index.py buscar --nivel A --estado verificada --ambito provincial
```

### Desde Python (para futuras integraciones en módulos)

```python
import scripts.fuentes_index as fi

indice = fi.cargar_indice()

# 1. Búsqueda directa por ID o por URL (insensible a www/http/mayúsculas)
fuente = fi.buscar_por_id(indice, "SAL-BO-PROV")
por_url = fi.buscar_por_url(indice, "https://www.salta.gob.ar")

# 2. Búsqueda combinada
resultados = fi.buscar_fuentes(
    indice,
    provincia="Salta",
    tema="presupuesto",
    solo_descargables=True,
    confiabilidad=["A", "B"],
    incluir_recursos=True,
)

# 3. Filtrado de recursos específicos
apis = fi.buscar_recursos(indice, tiene_api=True, estado_verificacion="verificada")
```

La normalización de búsqueda convierte acentos y `ñ` (`Nación` → `nacion`, `Pública` → `publica`), unifica mayúsculas y signos de puntuación, pero **conserva intactos** los nombres oficiales, identificadores y URLs originales.

---

## 6. ¿Qué pasa cuando se incorpora una fuente nueva?

1. Se agrega o edita el registro únicamente en `data/fuentes_registro.json` siguiendo `GUIA_REGISTRO_FUENTES.md`.
2. Se ejecuta `python3 scripts/fuentes_index.py generar`.
3. La nueva fuente y todos sus recursos quedan automáticamente indexados en todas las facetas (`por_ambito`, `por_tema`, `por_confiabilidad`, `tokens`, URLs, etc.).
4. **No hace falta** editar manualmente `data/fuentes_index.json` ni cambiar el código del buscador cuando el catálogo crezca a cientos o miles de registros.

---

## 7. Detección de inconsistencias y registros incompletos

- Si una fuente o recurso tiene campos en `null` (por ejemplo `frecuencia_actualizacion` aún no confirmada) o `estado_verificacion` distinto de `"verificada"`, el índice **no falla ni inventa valores**: anota los nombres de los campos en `campos_nulos` y permite listarlos mediante `fi.detectar_incompletos(indice)`.
- Si `data/fuentes_registro.json` cambia y alguien olvida regenerar `data/fuentes_index.json`, `python3 scripts/fuentes_index.py verificar` detecta de inmediato que la huella `sha256` ya no coincide.

---

## 8. Limitaciones actuales (Etapa 3/10)

1. **Sin conexión con la interfaz ni recolectores:** `index.html`, los módulos `.js` y los scripts recolectores (`oficiales.py`, `nomina.py`, etc.) siguen usando sus archivos actuales hasta las etapas siguientes.
2. **Solo refleja lo ya verificado en el registro maestro:** el índice no consulta sitios web en tiempo real ni deduce departamentos/municipios que no figuren explícitamente en `cobertura_municipal_salta`.
3. **Convivencia con la guarda temporal de Etapa 2:** `scripts/validar_fuentes_registro.py` y `tests/test_fuentes_registro.py` conservan la comprobación original de Etapa 2 que exigía que `data/fuentes_index.json` aún no existiera (no modificados en Etapa 3 por respeto estricto a las reglas de alcance).
