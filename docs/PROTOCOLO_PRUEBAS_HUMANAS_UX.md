# Protocolo de Pruebas Humanas — Usabilidad Universal de NEWAR

> **Estado:** Listo para ejecutar. **No contiene participantes ni resultados simulados.**

## 1. Objetivo
Validar con personas reales sin perfil técnico si NEWAR permite entender qué es la plataforma, encontrar información verificable y completar tareas cotidianas sin explicaciones previas.

## 2. Perfil de participantes (5 personas)
- **Cantidad:** 5 personas que **no** hayan participado en el desarrollo ni conozcan previamente NEWAR.
- **Perfiles sugeridos** (para cubrir variedad real):
  - **P1:** Ciudadano/a sin formación técnica ni interés previo en datos (uso ocasional de celular/PC).
  - **P2:** Adulto/a mayor o usuario/a poco habituado/a a plataformas web complejas.
  - **P3:** Estudiante o docente interesado/a en actualidad local o nacional.
  - **P4:** Periodista, comunicador/a o empleado/a administrativo/a que consulta fuentes públicas.
  - **P5:** Usuario/a frecuente de escritorio o móvil que usa navegadores en modo claro y oscuro.

## 3. Reglas para la persona que facilita la sesión
1. **No explicar NEWAR antes de empezar** ni guiar con el dedo o con pistas.
2. Pedir a cada participante que **piense en voz alta** (*«contame qué estás buscando o qué te llama la atención»*).
3. Si el participante se bloquea durante más de 2 minutos, registrar el punto exacto de fricción antes de ayudar.
4. No calificar al participante: **si algo cuesta entenderse, el problema es de la interfaz, no de la persona.**
5. Alternar escritorio (`~1366 px`), tablet (`~768 px`) y móvil (`~375 px`) cuando sea posible.
6. No cambiar el nivel *Inicial* antes de comenzar; observar si la persona descubre por sí sola los niveles *Intermedio* y *Avanzado* o el Diccionario NEWAR (`?`).

## 4. Guion de 10 tareas y criterios de éxito

| # | Consigna para el participante | Criterio de éxito objetivo |
|---|---|---|
| 1 | «Recién entrás a esta página. Contame en una frase qué es y para qué sirve NEWAR.» | Describe correctamente que reúne información pública verificable (política, instituciones, economía, elecciones o sociedad). |
| 2 | «Buscá información sobre *obras* o sobre una persona pública y después volvé al inicio de la búsqueda.» | Encuentra `#/buscar`, escribe, presiona Enter, ve resultados y comprende cómo filtrar o volver atrás. |
| 3 | «Elegí un dato o resultado y fijate de dónde salió (su fuente original).» | Identifica la fuente/enlace oficial o abre *Fuentes* / *Calidad* y distingue origen verificado de dato faltante. |
| 4 | «Entrá a *Estadísticas* y decime qué indica un número cualquiera y a qué período corresponde.» | Localiza un indicador y lee correctamente valor, unidad/período y fuente. |
| 5 | «Compará dos localidades o departamentos de Salta.» | Usa *Mapa* o *Comparar* y señala al menos una diferencia entre dos territorios. |
| 6 | «Buscá cuándo y cómo se vota en las elecciones de Salta 2027.» | Encuentra *Elecciones* y responde la fecha oficial y el sistema de votación (sin confundir con predicciones). |
| 7 | «Consultá un hecho o acontecimiento del día.» | Abre *Diario* o *Briefing* y resume un acontecimiento con su medio o fecha. |
| 8 | «¿Qué significa *Atlas OSINT*? Usá la ayuda de la propia página para averiguarlo.» | Abre el botón `?` (*Diccionario NEWAR*) o el chip *OSINT* y explica con sus palabras que refiere a información pública abierta. |
| 9 | «¿Dónde armarías o verías un informe listo para copiar o imprimir?» | Localiza *Informes* o *Briefing* (`Copiar resumen` / `Imprimir informe`). |
| 10 | «¿Cuándo se actualizó por última vez la información que estás viendo?» | Señala la fecha de corte en la cabecera, barra de aviso o en *Control de datos*. |

## 5. Preguntas de cierre (2 minutos)
1. ¿Qué fue lo más fácil de usar?
2. ¿Qué palabra, botón o pantalla te resultó confusa o innecesaria?
3. ¿Te diste cuenta de que podés cambiar el nivel de ayuda (*Inicial / Intermedio / Avanzado*)? ¿Lo usarías?
4. ¿En algún momento sentiste desconfianza o no supiste si un dato era oficial o un ejemplo?
5. ¿Volverías a usar NEWAR por tu cuenta? ¿Para qué?

## 6. Plantilla de registro (completar en sesiones reales)

| Participante | Dispositivo / Tema | Tarea # | Resultado (`S` / `P` / `N`) | Tiempo aprox. | Ayuda requerida (`Sí`/`No`) | Dificultad observada / Frase textual |
|---|---|---|---|---|---|---|
| P1 | | 1–10 | | | | |
| P2 | | 1–10 | | | | |
| P3 | | 1–10 | | | | |
| P4 | | 1–10 | | | | |
| P5 | | 1–10 | | | | |

*Leyenda:* `S` = completada sin ayuda · `P` = completada parcialmente o con duda importante · `N` = no completada.

## 7. Criterio de evaluación posterior
- **Prioridad alta:** cualquier tarea con 2 o más resultados `P`/`N` o donde los participantes interpreten erróneamente si un dato es oficial, histórico o ausente.
- **Acción:** corregir primero textos ambiguos, etiquetas y jerarquía visual antes de agregar nuevas funciones.
