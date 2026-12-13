#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Puente de integración entre el Registro Maestro / Índice Rápido (Etapas 2-7)
y los módulos y recolectores operativos de NEWAR (Etapa 8/10).

Reglas de diseño:
- Biblioteca estándar de Python exclusivamente (sin dependencias externas).
- Carga perezosa y tolerante a fallos: si data/fuentes_index.json no existe o
  está incompleto, los recolectores siguen funcionando sin romperse.
- Aditivo y no destructivo: nunca modifica el modelo epistemológico ni borra
  datos históricos. Distingue fecha_publicacion de fecha_observacion y
  preserva None (null en JSON) cuando una fecha real no se conoce.
- Incluye utilidades compartidas de seguridad y atomicidad: validación estricta
  de URLs http(s), tope de tamaño de respuesta, consulta de robots.txt y
  escritura JSON atómica mediante archivo temporal + os.replace().
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from urllib import robotparser
from urllib.parse import urlparse

RAIZ_POR_DEFECTO = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

try:
    import fuentes_index as fidx
except Exception:  # pragma: no cover
    fidx = None

_CACHE_INDICE: dict[str, dict | None] = {}

# Mapeo explícito de IDs operativos históricos de recolectores -> (fuente_id, recurso_id opcional)
# en el Registro Maestro (data/fuentes_registro.json / data/fuentes_index.json).
ALIAS_FUENTE_OPERATIVA: dict[str, tuple[str, str | None]] = {
    # scripts/oficiales.py -> data/fuentes_oficiales.json
    "bora-primera": ("NAC-BO-BORA", "REC-NAC-BO-PRIMERA"),
    "csjn-buscador": ("NAC-JUD-CSJN", None),
    "justicia-salta-prensa": ("SAL-JUD-PJ", "REC-SAL-JUD-PRENSA"),
    "bo-salta": ("SAL-BO-PROV", "REC-SAL-BO-SUPLEMENTO"),
    "economiasalta-noticias": ("SAL-EJ-ECON", "REC-SAL-ECON-NOTICIAS"),
    "municipalidadsalta-contrataciones": ("MUN-CAP-EJ", "REC-MUN-CAP-CONTRAT"),
    "municipalidadsalta-boletin": ("MUN-CAP-EJ", "REC-MUN-CAP-BOLETIN"),
    "senadosalta": ("SAL-LEG-SEN", None),
    "diputadosalta": ("SAL-LEG-DIP", None),
    "cdsalta": ("MUN-CAP-HCD", None),
    "gobsalta-prensa": ("SAL-EJ-PORTAL", "REC-SAL-EJ-NOTICIAS"),
    # scripts/nomina.py
    "diputados-salta": ("SAL-LEG-DIP", "REC-SAL-DIP-NOMINA"),
    "senado-salta": ("SAL-LEG-SEN", "REC-SAL-SEN-NOMINA-DEP"),
    "concejo-salta": ("MUN-CAP-HCD", "REC-MUN-CAP-CONCEJALES"),
    "diputados-nacion": ("NAC-LEG-HCDN", "REC-NAC-HCDN-BLOQUES"),
    "senado-nacion": ("NAC-LEG-SEN", "REC-NAC-SEN-JSON-SENADORES"),
    # scripts/orden_del_dia.py -> data/fuentes_orden_del_dia.json
    "odd:diputados-nacion": ("NAC-LEG-HCDN", "REC-NAC-HCDN-PLAN-LABOR"),
    "odd:senado-nacion": ("NAC-LEG-SEN", "REC-NAC-SEN-ACTAS"),
    "odd:senado-nacion:orden": ("NAC-LEG-SEN", "REC-NAC-SEN-ORDEN-DIA"),
    "odd:diputados-salta": ("SAL-LEG-DIP", None),
    "odd:senado-salta": ("SAL-LEG-SEN", None),
    # scripts/actualizar_indec.py y scripts/actualizar_autoridades.py
    "indec": ("NAC-EST-DATOSGOB", "REC-NAC-DATOSGOB-SERIES"),
    "datosgob": ("NAC-EST-DATOSGOB", "REC-NAC-DATOSGOB-SERIES"),
    "autoridades-senado-salta": ("SAL-LEG-SEN", "REC-SAL-SEN-AUTORIDADES"),
    # scripts/elecciones.py y scripts/consultoras.py y scripts/macro.py
    "dine": ("NAC-ELEC-DINE", None),
    "dine_api": ("NAC-ELEC-DINE", None),
    "cne": ("NAC-ELEC-CNE", None),
    "electoral-salta": ("SAL-ELEC-TES", None),
    "salta_tribunal": ("SAL-ELEC-TES", None),
    "fmi": ("INT-ORG-FMI", None),
    "banco_mundial": ("INT-ORG-BM", None),
    "banco mundial": ("INT-ORG-BM", None),
    "bm": ("INT-ORG-BM", None),
    "bcra": ("NAC-FIN-BCRA", None),
    "salta_gob": ("SAL-EJ-PORTAL", None),
    "boletin_salta": ("SAL-BO-PROV", None),
    "dges": ("SAL-EST-DGES", None),
    "dges_salta": ("SAL-EST-DGES", None),
    "diputados_salta": ("SAL-LEG-DIP", None),
    "senado_salta": ("SAL-LEG-SEN", None),
    "legislatura_salta": ("SAL-LEG-DIP", None),
    "senado": ("NAC-LEG-SEN", None),
    "diputados": ("NAC-LEG-HCDN", None),
    "afip": ("NAC-TRIB-ARCA", None),
    "arca": ("NAC-TRIB-ARCA", None),
    "mecon": ("NAC-EJ-MECON", None),
}

DISPONIBILIDADES_CONOCIDAS = {
    "disponible",
    "degradada_o_inestable",
    "bloqueada_por_waf",
    "no_disponible",
    "requiere_navegador_js",
    "desconocida",
}


def limpiar_cache() -> None:
    """Limpia la caché en memoria del índice rápido (útil en tests)."""
    _CACHE_INDICE.clear()


def ahora_utc_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def validar_url_segura(url: str | None) -> bool:
    """Valida que la URL use http/https, tenga hostname válido y no incluya
    credenciales incrustadas ni caracteres peligrosos."""
    if not isinstance(url, str):
        return False
    u = url.strip()
    if not u or len(u) > 2000 or any(c in u for c in " \t\r\n<>\"'"):
        return False
    try:
        p = urlparse(u)
    except ValueError:
        return False
    if p.scheme not in ("http", "https") or not p.hostname:
        return False
    if p.username or p.password:
        return False
    return True


def host_canonico(url: str | None) -> str:
    if not validar_url_segura(url):
        return ""
    h = (urlparse(url).hostname or "").lower().rstrip(".")
    return h[4:] if h.startswith("www.") else h


def descargar_bytes_seguros(
    url: str,
    *,
    headers: dict[str, str] | None = None,
    timeout: float = 25.0,
    max_bytes: int = 8 * 1024 * 1024,
) -> tuple[int, dict[str, str], bytes]:
    """Descarga controlada con validación de URL y tope estricto de bytes."""
    if not validar_url_segura(url):
        raise ValueError(f"URL no permitida: {url!r}")
    req = urllib.request.Request(url, headers=headers or {})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = resp.read(max_bytes + 1)
        if len(data) > max_bytes:
            raise ValueError(f"Respuesta supera el tope permitido de {max_bytes} bytes")
        hdrs = {k.lower(): v for k, v in (resp.headers.items() if resp.headers else [])}
        return getattr(resp, "status", 200), hdrs, data


def robots_permite_url(
    url: str,
    *,
    user_agent: str = "NEWAR-monitor/1.0",
    cache: dict | None = None,
    timeout: float = 15.0,
    fail_closed: bool = False,
) -> bool:
    """Consulta /robots.txt del host. Por defecto (fail_closed=False) solo bloquea
    ante una regla explícita de Disallow o, si fail_closed=True, también ante fallos."""
    if not validar_url_segura(url):
        return False
    p = urlparse(url)
    base = f"{p.scheme}://{p.netloc}"
    store = cache if cache is not None else {}
    if base not in store:
        try:
            req = urllib.request.Request(f"{base}/robots.txt", headers={"User-Agent": user_agent})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                status = getattr(r, "status", 200)
                body = r.read(300_000).decode("utf-8", errors="replace")
            if status == 200:
                rp = robotparser.RobotFileParser()
                rp.parse(body.splitlines())
                store[base] = rp
            else:
                store[base] = (400 <= status < 500) if fail_closed else True
        except urllib.error.HTTPError as e:
            store[base] = (400 <= e.code < 500) if fail_closed else True
        except Exception:
            store[base] = False if fail_closed else True
    regla = store[base]
    return regla if isinstance(regla, bool) else regla.can_fetch(user_agent, url)


def escribir_json_atomico(
    ruta: str | os.PathLike,
    datos,
    *,
    indent: int | None = 2,
    compact: bool = False,
    trailing_newline: bool = True,
) -> None:
    """Escritura atómica con archivo temporal en el mismo directorio y os.replace()."""
    destino = Path(ruta)
    destino.parent.mkdir(parents=True, exist_ok=True)
    tmp = destino.with_name(f".{destino.name}.{os.getpid()}.tmp")
    try:
        with open(tmp, "w", encoding="utf-8", newline="\n") as fh:
            if compact:
                json.dump(datos, fh, ensure_ascii=False, separators=(",", ":"))
            else:
                json.dump(datos, fh, ensure_ascii=False, indent=indent)
                if trailing_newline:
                    fh.write("\n")
        os.replace(tmp, destino)
    except Exception:
        try:
            if tmp.exists():
                tmp.unlink()
        except OSError:
            pass
        raise


def cargar_indice_rapido(raiz: str | os.PathLike | None = None, *, forzar: bool = False) -> dict | None:
    """Carga y cachea data/fuentes_index.json. Devuelve None si no está disponible."""
    root = str(Path(raiz) if raiz is not None else RAIZ_POR_DEFECTO)
    if not forzar and root in _CACHE_INDICE:
        return _CACHE_INDICE[root]
    indice = None
    ruta_idx = Path(root) / "data" / "fuentes_index.json"
    if ruta_idx.exists():
        try:
            if fidx is not None:
                indice = fidx.cargar_indice(raiz=root)
            else:
                with open(ruta_idx, encoding="utf-8") as fh:
                    indice = json.load(fh)
        except Exception:
            indice = None
    _CACHE_INDICE[root] = indice
    return indice


def _resumen_fuente_recurso(fuente: dict | None, recurso: dict | None) -> dict | None:
    if not fuente and not recurso:
        return None
    f = fuente or {}
    r = recurso or {}
    return {
        "fuente_id": f.get("fuente_id") or r.get("fuente_id"),
        "recurso_id": r.get("recurso_id"),
        "nombre_oficial": f.get("nombre_oficial") or r.get("nombre"),
        "organismo_responsable": f.get("organismo_responsable"),
        "ambito": f.get("ambito") or r.get("ambito"),
        "confiabilidad_documental": f.get("confiabilidad_documental") or r.get("confiabilidad_documental"),
        "estado_verificacion": f.get("estado_verificacion") or r.get("estado_verificacion"),
        "disponibilidad_maestra": f.get("disponibilidad"),
        "url_fuente": f.get("url_original"),
        "url_recurso": r.get("url"),
        "tiene_api": bool(r.get("tiene_api") if recurso else f.get("tiene_api")),
        "es_descargable": bool(r.get("es_descargable") if recurso else f.get("es_descargable")),
    }


def _buscar_por_host(indice: dict, url: str) -> dict | None:
    target = host_canonico(url)
    if not target:
        return None
    fuentes = indice.get("fuentes") or {}
    # 1. Coincidencia exacta de dominio principal
    for f in fuentes.values():
        hf = host_canonico(f.get("url_original") or f.get("url_canonica"))
        if hf and hf == target:
            return f
    # 2. Subdominio de una fuente oficial registrada (p.ej. mesa.cdsalta.gob.ar -> cdsalta.gob.ar)
    for f in fuentes.values():
        hf = host_canonico(f.get("url_original") or f.get("url_canonica"))
        if hf and target.endswith("." + hf):
            return f
    return None


def resolver_fuente(
    *,
    url: str | None = None,
    fuente_id: str | None = None,
    recurso_id: str | None = None,
    alias: str | None = None,
    raiz: str | os.PathLike | None = None,
    indice: dict | None = None,
) -> dict | None:
    """Resuelve la fuente y recurso oficial desde el Índice Rápido sin duplicar el catálogo."""
    idx = indice if indice is not None else cargar_indice_rapido(raiz=raiz)
    if not isinstance(idx, dict):
        return None
    fuentes = idx.get("fuentes") or {}
    recursos = idx.get("recursos") or {}

    rec = None
    src = None

    if recurso_id and recurso_id in recursos:
        rec = recursos[recurso_id]
        src = fuentes.get(rec.get("fuente_id"))

    if src is None and fuente_id and fuente_id in fuentes:
        src = fuentes[fuente_id]

    if src is None and alias:
        key = str(alias).strip().lower()
        mapped = ALIAS_FUENTE_OPERATIVA.get(key)
        if mapped:
            mfid, mrid = mapped
            if mrid and mrid in recursos and rec is None:
                rec = recursos[mrid]
            if mfid in fuentes:
                src = fuentes[mfid]

    if (src is None or rec is None) and url and validar_url_segura(url):
        if fidx is not None:
            hallado = fidx.buscar_por_url(idx, url)
            if hallado:
                if hallado.get("recurso_id"):
                    rec = rec or hallado
                    src = src or fuentes.get(hallado.get("fuente_id"))
                elif hallado.get("fuente_id"):
                    src = src or hallado
        if src is None:
            src = _buscar_por_host(idx, url)

    return _resumen_fuente_recurso(src, rec)


def normalizar_disponibilidad_observada(
    *,
    ok: bool | None = None,
    estado_recolector: str | None = None,
    http_status: int | None = None,
) -> str:
    if http_status in (403, 429):
        return "bloqueada_por_waf"
    if http_status is not None and http_status >= 500:
        return "degradada_o_inestable"
    if ok is True or estado_recolector == "ok":
        return "disponible"
    if estado_recolector == "bloqueada":
        return "bloqueada_por_waf"
    if estado_recolector == "sin_enlaces":
        return "requiere_navegador_js"
    if estado_recolector == "parcial":
        return "degradada_o_inestable"
    if ok is False or estado_recolector == "error":
        return "no_disponible"
    return "desconocida"


def construir_procedencia(
    meta: dict | None,
    *,
    url_origen: str | None = None,
    fecha_publicacion: str | None = None,
    fecha_observacion: str | None = None,
    estado_disponibilidad: str | None = None,
) -> dict:
    """Construye bloque de procedencia aditivo preservando null cuando algo no se conoce."""
    m = meta or {}
    return {
        "fuente_id": m.get("fuente_id"),
        "recurso_id": m.get("recurso_id"),
        "confiabilidad_documental": m.get("confiabilidad_documental"),
        "estado_verificacion": m.get("estado_verificacion"),
        "estado_disponibilidad": estado_disponibilidad or m.get("disponibilidad_maestra") or "desconocida",
        "url_original": url_origen if validar_url_segura(url_origen) else (m.get("url_recurso") or m.get("url_fuente")),
        "fecha_publicacion": fecha_publicacion if fecha_publicacion else None,
        "fecha_observacion": fecha_observacion if fecha_observacion else None,
    }


def enriquecer_registro_aditivo(
    registro: dict,
    *,
    url: str | None = None,
    fuente_id: str | None = None,
    recurso_id: str | None = None,
    alias: str | None = None,
    fecha_publicacion: str | None = None,
    fecha_observacion: str | None = None,
    estado_disponibilidad: str | None = None,
    raiz: str | os.PathLike | None = None,
    indice: dict | None = None,
) -> dict:
    """Agrega campos de procedencia al registro solo cuando faltan o pueden resolverse,
    sin eliminar ni sobrescribir campos existentes del recolector."""
    meta = resolver_fuente(
        url=url or registro.get("url") or registro.get("link") or registro.get("source_url"),
        fuente_id=fuente_id or registro.get("fuente_id"),
        recurso_id=recurso_id or registro.get("recurso_id"),
        alias=alias,
        raiz=raiz,
        indice=indice,
    )
    if meta:
        if meta.get("fuente_id") and not registro.get("fuente_id"):
            registro["fuente_id"] = meta["fuente_id"]
        if meta.get("recurso_id") and not registro.get("recurso_id"):
            registro["recurso_id"] = meta["recurso_id"]
        if meta.get("confiabilidad_documental") and not registro.get("confiabilidad_documental"):
            registro["confiabilidad_documental"] = meta["confiabilidad_documental"]
    if fecha_observacion and not registro.get("fecha_observacion"):
        registro["fecha_observacion"] = fecha_observacion
    if "fecha_publicacion" in registro and registro["fecha_publicacion"] == "":
        registro["fecha_publicacion"] = None
    elif fecha_publicacion is not None and "fecha_publicacion" not in registro:
        registro["fecha_publicacion"] = fecha_publicacion
    if estado_disponibilidad and not registro.get("estado_disponibilidad"):
        registro["estado_disponibilidad"] = estado_disponibilidad
    return registro


def cruzar_dominio_con_indice(
    dominio_o_url: str,
    *,
    raiz: str | os.PathLike | None = None,
    indice: dict | None = None,
) -> dict:
    """Comprueba si un dominio candidato ya existe en el Registro Maestro / Índice."""
    raw = str(dominio_o_url or "").strip()
    if not raw:
        return {"en_registro": False, "fuente_id": None, "nombre_oficial": None, "confiabilidad_documental": None}
    probe_url = raw if raw.startswith(("http://", "https://")) else f"https://{raw}/"
    meta = resolver_fuente(url=probe_url, raiz=raiz, indice=indice)
    if not meta:
        return {"en_registro": False, "fuente_id": None, "nombre_oficial": None, "confiabilidad_documental": None}
    return {
        "en_registro": True,
        "fuente_id": meta.get("fuente_id"),
        "nombre_oficial": meta.get("nombre_oficial"),
        "confiabilidad_documental": meta.get("confiabilidad_documental"),
        "estado_verificacion": meta.get("estado_verificacion"),
    }


def registrar_trazabilidad_recolector(
    *,
    recolector: str,
    fuente_id: str | None,
    recurso_id: str | None = None,
    url_original: str | None = None,
    que_se_observo: str,
    fecha_observacion: str | None = None,
    fecha_publicacion: str | None = None,
    estado_disponibilidad: str = "desconocida",
    confiabilidad_documental: str | None = None,
    metodo_extraccion: str = "html",
    raiz: str | os.PathLike | None = None,
    max_eventos: int = 300,
) -> dict:
    """Registra de forma aditiva y no destructiva una observación operativa de
    recolector en data/trazabilidad_recolectores.json respetando la distinción
    DOCUMENT -> REPRESENTATION -> OBSERVATION (Etapa 4), sin alterar el catálogo
    determinista data/trazabilidad_documental.json."""
    root = Path(raiz) if raiz is not None else RAIZ_POR_DEFECTO
    ruta = root / "data" / "trazabilidad_recolectores.json"
    fecha_obs = fecha_observacion or ahora_utc_iso()
    url_segura = url_original if validar_url_segura(url_original) else None
    clave = f"{recolector}|{fuente_id or ''}|{recurso_id or ''}|{url_segura or ''}|{fecha_obs[:10]}|{que_se_observo[:80]}"
    ev_id = "OBS-REC-" + hashlib.sha256(clave.encode("utf-8")).hexdigest()[:12].upper()
    evento = {
        "observacion_id": ev_id,
        "recolector": recolector,
        "fuente_id": fuente_id,
        "recurso_id": recurso_id,
        "confiabilidad_documental": confiabilidad_documental,
        "documento": {
            "url_original": url_segura,
            "fecha_publicacion": fecha_publicacion if fecha_publicacion else None,
            "estado_disponibilidad": estado_disponibilidad if estado_disponibilidad in DISPONIBILIDADES_CONOCIDAS else "desconocida",
        },
        "representacion": {
            "metodo_extraccion": metodo_extraccion,
            "es_original": False,
        },
        "observacion": {
            "que_se_observo": re.sub(r"[\x00-\x1f\x7f]+", " ", str(que_se_observo))[:240],
            "fecha_observacion": fecha_obs,
        },
    }

    try:
        with open(ruta, encoding="utf-8") as fh:
            store = json.load(fh)
        if not isinstance(store, dict):
            store = {}
    except Exception:
        store = {}

    eventos = store.get("eventos") if isinstance(store.get("eventos"), list) else []
    eventos = [e for e in eventos if e.get("observacion_id") != ev_id]
    eventos.append(evento)
    if len(eventos) > max_eventos:
        eventos = eventos[-max_eventos:]

    salida = {
        "version": "1.0.0",
        "modelo": "SOURCE -> DOCUMENT -> REPRESENTATION -> OBSERVATION",
        "nota": "Bitácora aditiva de observaciones de recolectores operativos (Etapa 8). No sustituye data/trazabilidad_documental.json.",
        "actualizado": ahora_utc_iso(),
        "total_eventos": len(eventos),
        "eventos": eventos,
    }
    escribir_json_atomico(ruta, salida)
    return evento
