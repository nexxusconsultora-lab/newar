# DEMO_NEWAR.md — Guía Operativa de Demostración Profesional

## 1. Propósito
Este documento detalla cómo ejecutar una demostración repetible, honesta y verificable de **NEWAR** (`nexxusconsultora-lab/newar`, rama `main`) en tres recorridos estructurados:
- **Recorrido A — Ciudadano** (3 min)
- **Recorrido B — Profesional** (4 min)
- **Recorrido C — Institucional** (4 min)

La demo opera dentro de la propia aplicación en `#/demo` utilizando datos reales del repositorio y ejemplos sintéticos **aislados y rotulados como `DEMO — Ejemplo ilustrativo`** cuando se muestra flujo de trabajo simulado.

---

## 2. Modos de ejecución ($0)

### A. Modo estático (lectura pública + workspace local en navegador)
Ideal para demostraciones rápidas o publicación estática sin backend:
```bash
python3 -m http.server 3000
```
Abrir `http://localhost:3000/#/demo`.
- Funciona: toda la consulta pública (`NEWAR PUBLIC`), `#/inicio`, `#/elecciones`, `#/oficiales`, `#/estadisticas`, `#/mapa`, `#/workspace`, `#/casos`, `#/informes` y `#/demo`.
- Limitación declarada: `NEWAR OWNER` (`#/owner`) y `Espacios Clientes` (`#/espacio-clientes`) informan honestamente que la autenticación multi-organización requiere el servidor Node/Express activo.

### B. Modo servidor local/institucional (`node server.js`)
Habilita los 3 entornos separados (`NEWAR PUBLIC`, `NEWAR CLIENTES` con RBAC por organización y `NEWAR OWNER`):
```bash
node server.js
```
Abrir `http://localhost:3000/#/demo`.

---

## 3. Guion de los 3 recorridos en `#/demo`

### Recorrido A — Ciudadano (3 minutos)
1. **Salta hoy y Ficha ciudadana (`#/inicio`)**: mostrar las tarjetas de últimas 6 horas en hora oficial de Salta (`America/Argentina/Salta`), la distinción entre fecha de publicación y captura, y abrir **«Ver ficha ciudadana»**.
2. **Elecciones Salta 2027 (`#/elecciones`)**: mostrar la fecha confirmada **16 de mayo de 2027**, el régimen de **Boleta Única Electrónica (BUE)** y la separación explícita entre encuestas de Salta y encuestas nacionales.
3. **Documentos oficiales (`#/oficiales`)**: filtrar por organismo y abrir un enlace al documento original en el Boletín Oficial o portal público.
4. **Estadísticas y mapa (`#/estadisticas` y `#/mapa`)**: comparar departamentos de Salta en el Censo 2022 y consultar series del BCRA e INDEC con sus notas metodológicas.

### Recorrido B — Profesional (4 minutos)
1. **Espacio de trabajo por rol (`#/workspace`)**: elegir un perfil operativo (Consultora, Periodista, Empresa o Municipio) y ejecutar uno de los 6 flujos integrados.
2. **Búsqueda transversal y cronología (`#/comparar`)**: contrastar trayectorias de cargos y documentos en orden cronológico determinista.
3. **Dossier verificable en 5 capas (`#/casos`)**: mostrar cómo se separan hechos comprobados, documentos, declaraciones, inferencias e hipótesis.
4. **Exportación directa (`#/informes`)**: generar un briefing o dossier y descargarlo en Markdown (`.md`), CSV (`.csv`) o respaldo JSON (`.json`).

### Recorrido C — Institucional (4 minutos)
1. **Diagnóstico territorial (`#/mapa`)**: cruzar representantes vigentes, datos censales y obras públicas (CKAN) declarando los campos faltantes en origen.
2. **Radar de cambios y calidad (`#/radar` y `#/fuentes`)**: revisar qué recolectores respondieron, cuáles son datasets estáticos y qué errores técnicos se detectaron.
3. **Atlas OSINT y financiamiento (`#/atlas`)**: mostrar la separación entre registros oficiales y hallazgos OSINT preliminares pendientes de validación humana.
4. **Frontera real de seguridad (`#/espacio-clientes` y `#/owner`)**: demostrar cómo en modo estático no se simulan logins y en modo servidor (`node server.js`) se aíslan organizaciones, roles (`org_admin`, `analista`, `usuario`) y auditoría.

---

## 4. Cómo reiniciar la demo antes de cada reunión
1. Ingresar a `#/demo`.
2. Hacer clic en **«Reiniciar demo»**.
3. Esto limpia exclusivamente `localStorage['newar_demo_v1']` (paso actual, marcas de revisión y notas de la reunión).
4. **Preservación garantizada:** los datasets `data/*.json`, los destacados (`radar_destacados_v1`), los dossiers reales (`newar_dossiers_v1`) y los datos del servidor (`node server.js`) no se modifican.

---

## 5. Reglas de honestidad durante la demostración
- Nunca presentar datasets periódicos o censales como «monitoreo en tiempo real 24/7».
- Señalar siempre cuando un registro oficial carece de fecha primaria o CUIT de origen («Sin dato»).
- Aclarar que en hosting estático la persistencia analítica es local por navegador hasta activar un servidor institucional con base de datos persistente.
