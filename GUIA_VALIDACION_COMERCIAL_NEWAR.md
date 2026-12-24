# GUIA_VALIDACION_COMERCIAL_NEWAR.md — Preparación y Validación Comercial

## 1. Posicionamiento del producto
**NEWAR** es una plataforma de inteligencia pública, cívica e institucional focalizada en Salta y Argentina. Resuelve un problema concreto: la información pública relevante está fragmentada entre boletines oficiales, portales legislativos, datos censales, compras abiertas y prensa digital, con fechas inconsistentes y sin trazabilidad cruzada.

NEWAR ordena esa información bajo cuatro pilares verificables:
1. **Trazabilidad documental:** cada afirmación relevante conserva enlace o referencia al documento original.
2. **Separación epistémica:** distingue hechos documentados, reportes periodísticos, inferencias e hipótesis.
3. **Orden cronológico unificado:** trabaja en hora oficial de Salta (`America/Argentina/Salta`) separando fecha de publicación original de fecha de captura.
4. **Costo operativo cero ($0) en etapa actual:** arquitectura sin APIs pagas ni servicios cloud obligatorios.

---

## 2. Segmentos de usuarios y valor esperado

| Segmento | Problema principal que resuelve | Vista principal | Propuesta de valor concreta |
| :--- | :--- | :--- | :--- |
| **Ciudadanía / Periodismo local** | Dispersión informativa y desconfianza sobre fuentes políticas | `#/inicio`, `#/elecciones`, `#/oficiales`, `#/mapa` | Lectura pública abierta ($0), cronología clara y ficha ciudadana verificable |
| **Consultoras y analistas** | Tiempo invertido recopilando decretos, cargos, notas y series para armar informes | `#/workspace`, `#/casos`, `#/comparar`, `#/informes` | Flujos transversales listos y exportación en `.md`, `.csv` y `.json` |
| **Equipos legales / empresas** | Seguimiento de contrataciones, obras públicas y cambios normativos | `#/licitaciones`, `#/organizaciones`, `#/documento` | Cruce de obras CKAN, boletines y declaraciones con brechas explícitas |
| **Instituciones / Gobiernos** | Auditoría de cobertura territorial, transparencia y calidad de datos abiertos | `#/radar`, `#/fuentes`, `#/espacio-clientes` | Diagnóstico de fuentes, monitoreo territorial y espacios organizacionales aislados |

---

## 3. Arquitectura de niveles conceptuales (sin cobro automático activo)
1. **NEWAR Ciudadano ($0 abierto permanentemente):** acceso público de solo lectura a prensa, elecciones Salta 2027, documentos oficiales, autoridades y estadísticas.
2. **NEWAR Profesional:** flujos por rol, dossiers en 5 capas, comparador cronológico y exportaciones estructuradas. En modo estático opera sobre `localStorage`; en modo servidor opera por cuenta organizacional.
3. **NEWAR Institucional:** espacios multi-usuario aislados (`org_admin`, `analista`, `usuario`) mediante servidor Node/Express (`node server.js`), cuotas definidas y trazabilidad de cambios.
4. **NEWAR Enterprise / A medida (hoja de ruta):** despliegue institucional dedicado con base de datos persistente, recolección programada propia e integraciones específicas.

---

## 4. Capacidades reales hoy vs. límites declarados (auditoría de transparencia)

### Qué funciona hoy en el repositorio
- Cobertura de autoridades provinciales y nacionales de Salta con cálculo dinámico de vigencia.
- Prioridad electoral Salta 2027 (fecha confirmada `2027-05-16`, BUE y encuestas separadas por jurisdicción).
- Motor temporal unificado de 6h / 12h / 24h / 48h / 7d / personalizado.
- Clasificación universal de noticias, documentos oficiales y estadísticas (INDEC, BCRA, CKAN).
- Espacio de trabajo profesional (`#/workspace`), Dossiers (`#/casos`), Atlas (`#/atlas`), Comparador (`#/comparar`) y Demo guiada (`#/demo`).
- Servidor opcional Node/Express (`server.js` + `platform_server.js`) con autenticación `scrypt`, RBAC por organización, respaldo JSON con SHA-256 y separación estricta de publicidad en `#/inicio`.

### Qué NO se debe prometer como ya implementado en producción SaaS
- **No hay pasarela de pagos ni facturación automática:** los planes y límites están modelados en `platform_core.js`, sin cobro real.
- **En hosting estático (GitHub Pages o servidor simple):** no existe sincronización en la nube entre dispositivos ni cuentas multi-usuario; todo el trabajo analítico vive en `localStorage` del navegador.
- **No utiliza IA generativa externa en tiempo de ejecución:** la clasificación, resúmenes heurísticos y extracción son deterministas en Python/JS para mantener $0 de costo.
- **Dependencia de fuentes públicas de origen:** cuando un portal externo cae o no publica CUIT/fecha, NEWAR lo reporta como brecha u error técnico en `#/fuentes`.

---

## 5. Protocolo sugerido para reuniones de validación comercial (piloto)
1. **Antes de la reunión:** ejecutar `node server.js` si se mostrará `#/espacio-clientes`, o modo estático si se evaluará la web pública; presionar **«Reiniciar demo»** en `#/demo`.
2. **Minutos 0–3:** abrir `#/inicio` y demostrar legibilidad ciudadana (`Salta hoy`, Ficha ciudadana y las 9 áreas).
3. **Minutos 3–7:** usar `#/demo` (Recorrido B o C según el interlocutor) para ejecutar un flujo real sobre su propio municipio, organismo o tema de interés.
4. **Minutos 7–10:** preguntar qué entregable semanal ahorraría más horas al equipo (briefing de 6 h, seguimiento de boletines/licitaciones o dossier departamental) y registrar observaciones en las notas de `#/demo`.
5. **Post-reunión:** evaluar disposición de piloto real con fuentes y necesidades priorizadas antes de invertir en infraestructura paga.

---

## 6. Hoja de ruta priorizada post-validación
1. **Corto plazo (al confirmar primeros pilotos):** configurar despliegue con almacenamiento persistente dedicado (volumen persistente / PostgreSQL gratuito o gestionado) para `platform_server.js`.
2. **Mediano plazo:** alertas por correo/webhook programadas para seguimientos críticos de organizaciones cliente.
3. **Largo plazo:** conectores documentales adicionales y facturación comercial solo una vez validada la demanda recurrente.
