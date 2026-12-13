#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Capa de Trazabilidad Documental, Representaciones, Observaciones y Evidencias de NEWAR (Etapa 4/10).

Implementa y valida la cadena epistemológica documental sin modificar los archivos
operativos ni el registro/índice de fuentes de las Etapas 2 y 3:

    SOURCE -> DOCUMENT -> REPRESENTATION -> OBSERVATION -> EVIDENCE -> ASSERTION -> ASSERTION_DECISION

Y la ruta con inferencia explícita:

    SOURCE -> OBSERVATION -> EVIDENCE -> INFERENCE -> ASSERTION -> ASSERTION_DECISION

Principios:
- Solo biblioteca estándar de Python.
- Sin llamadas de red ni invención de fechas, hashes, citas o fuentes.
- Conserva `null` (`None`) cuando un campo no consta en el origen.
- Distingue documento original de representaciones derivadas (texto extraído, OCR, fragmento web).
- Distingue `fecha_publicacion` del documento de `fecha_observacion` en NEWAR.
- Preserva íntegramente `estado_canonico`, `estado_epistemico`, `vigente_desde`, `vigente_hasta`.
- Mantiene `ASSERTION_DECISION` estrictamente en modo append-only sin borrar historial ni contradicciones.

Uso:
    python3 scripts/trazabilidad_documental.py generar
    python3 scripts/trazabilidad_documental.py verificar
    python3 scripts/trazabilidad_documental.py estadisticas
    python3 scripts/trazabilidad_documental.py reconstruir <AFIRMACION_ID>
"""
import argparse
import hashlib
import json
import os
import re
import sys
import unicodedata
from collections import defaultdict
from urllib.parse import urlparse

RAIZ_POR_DEFECTO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import fuentes_index as fidx  # noqa: E402
import validar_fuentes_registro as vfr  # noqa: E402

VERSION_ESQUEMA = "1.0.0"
NOMBRE_ETAPA = "Etapa 4/10 — Trazabilidad Documental, Representaciones, Observaciones y Evidencias"

ESTADOS_CANONICOS = ("ninguno", "vigente", "historica", "reemplazada")
ESTADOS_EPISTEMICOS = ("pendiente", "en_conflicto", "aceptada", "rechazada")
TIPOS_REPRESENTACION = (
    "html",
    "pdf",
    "texto_extraido",
    "ocr",
    "json",
    "csv",
    "archivo_descargado",
    "fragmento_web",
)
REPRESENTACIONES_DERIVADAS = frozenset({"texto_extraido", "ocr", "fragmento_web"})
ESTADOS_PROCESAMIENTO = ("ok", "parcial", "error_extraccion", "ocr_pendiente", "inaccesible")
ESTADOS_DISPONIBILIDAD = ("disponible", "parcial", "bloqueado_o_inaccesible", "caida_o_404", "desconocido")
CARACTERES_EVIDENCIA = ("respaldo", "contradiccion")
TIPOS_REFERENCIA = ("textual", "tabla", "seccion", "resumen_derivado", "inferido")
NIVELES_PRECISION = ("exacta", "seccional", "aproximada", "general")
CONFIABILIDADES = ("A", "B", "C", "D")
ORIGENES_AFIRMACION = ("observacion_directa", "inferencia")

RX_ID_SEGURO = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{1,127}$")
RX_SHA256 = re.compile(r"^[0-9a-f]{64}$")
RX_FECHA_ISO = re.compile(r"^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$")
RX_CONTENIDO_PELIGROSO = re.compile(
    r"<\s*/?\s*(?:script|iframe|object|embed|link|meta|base|form|style)\b|javascript\s*:|vbscript\s*:|data\s*:\s*text/html|"
    r"\bon(?:error|load|click|mouseover|focus|toggle|animationstart)\s*=|expression\s*\(",
    re.I,
)
RX_URL_CREDENCIALES = re.compile(r"https?://[^/\s:@]+:[^/\s:@]+@")


def _norm_texto(texto):
    if texto is None:
        return ""
    s = unicodedata.normalize("NFD", str(texto))
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = re.sub(r"[^a-zA-Z0-9]+", " ", s.lower())
    return re.sub(r"\s+", " ", s).strip()


def es_identificador_seguro(ident):
    if not isinstance(ident, str):
        return False
    if ".." in ident or "/" in ident or "\\" in ident:
        return False
    return bool(RX_ID_SEGURO.fullmatch(ident))


def es_hash_sha256_valido(valor):
    if valor is None:
        return True
    return isinstance(valor, str) and bool(RX_SHA256.fullmatch(valor))


def es_fecha_iso_valida(valor):
    if valor is None:
        return True
    return isinstance(valor, str) and bool(RX_FECHA_ISO.fullmatch(valor))


def es_url_segura(url):
    if url is None:
        return True
    if not isinstance(url, str) or not url.strip():
        return False
    s = url.strip()
    if any(ch.isspace() for ch in s) or "<" in s or ">" in s:
        return False
    if RX_CONTENIDO_PELIGROSO.search(s) or RX_URL_CREDENCIALES.search(s):
        return False
    try:
        parsed = urlparse(s)
    except ValueError:
        return False
    return parsed.scheme.lower() in ("http", "https") and bool(parsed.netloc)


def es_ruta_local_segura(ruta, raiz=RAIZ_POR_DEFECTO):
    """Valida que una referencia local de representación no escape del directorio raíz del proyecto."""
    if ruta is None:
        return True
    if not isinstance(ruta, str) or not ruta.strip() or "\x00" in ruta:
        return False
    s = ruta.strip()
    if s.startswith(("http://", "https://")):
        return es_url_segura(s)
    if s.startswith(("/", "\\")) or re.match(r"^[A-Za-z]:", s):
        return False
    partes = s.replace("\\", "/").split("/")
    if ".." in partes:
        return False
    raiz_real = os.path.realpath(raiz)
    objetivo = os.path.realpath(os.path.join(raiz_real, s))
    return objetivo == raiz_real or objetivo.startswith(raiz_real + os.sep)


def contiene_codigo_peligroso(obj):
    """Recorre cadenas de un objeto verificando ausencia de código embebido o claves proto."""
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in ("__proto__", "constructor", "prototype"):
                return f"clave prohibida {k}"
            res = contiene_codigo_peligroso(v)
            if res:
                return res
    elif isinstance(obj, list):
        for item in obj:
            res = contiene_codigo_peligroso(item)
            if res:
                return res
    elif isinstance(obj, str):
        if RX_CONTENIDO_PELIGROSO.search(obj):
            return f"patrón peligroso detectado: {obj[:50]}"
    return None


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def sha256_archivo_local(ruta_relativa, raiz=RAIZ_POR_DEFECTO):
    if not es_ruta_local_segura(ruta_relativa, raiz=raiz) or ruta_relativa.startswith(("http://", "https://")):
        return None
    ruta_abs = os.path.join(os.path.realpath(raiz), ruta_relativa)
    if not os.path.isfile(ruta_abs):
        return None
    h = hashlib.sha256()
    with open(ruta_abs, "rb") as fh:
        while True:
            bloque = fh.read(65536)
            if not bloque:
                break
            h.update(bloque)
    return h.hexdigest()


def crear_store_vacio(fuentes_index=None):
    """Inicializa una estructura limpia de trazabilidad documental vinculada al índice maestro."""
    meta_idx = {}
    if fuentes_index:
        meta_idx = {
            "indice_archivo": "data/fuentes_index.json",
            "registro_maestro": fuentes_index.get("fuente_maestra", {}).get("archivo", "data/fuentes_registro.json"),
            "registro_maestro_sha256": fuentes_index.get("fuente_maestra", {}).get("sha256"),
            "total_fuentes_indexadas": fuentes_index.get("estadisticas", {}).get("total_fuentes"),
        }
    return {
        "version": VERSION_ESQUEMA,
        "etapa": NOMBRE_ETAPA,
        "marco_fuentes": meta_idx,
        "convenciones": {
            "estados_canonicos": list(ESTADOS_CANONICOS),
            "estados_epistemicos": list(ESTADOS_EPISTEMICOS),
            "rutas_trazabilidad": [
                "SOURCE -> DOCUMENT -> REPRESENTATION -> OBSERVATION -> EVIDENCE -> ASSERTION -> ASSERTION_DECISION",
                "SOURCE -> OBSERVATION -> EVIDENCE -> INFERENCE -> ASSERTION -> ASSERTION_DECISION",
            ],
            "regla_decisiones": "append_only",
            "regla_representaciones": "distingue_documento_original_de_derivadas",
            "regla_proyecciones": "entidades_y_relaciones_son_proyecciones_derivadas_no_verdad_independiente",
        },
        "documents": {},
        "representations": {},
        "observations": {},
        "evidences": {},
        "inferences": {},
        "assertions": {},
        "decisions": [],
        "estadisticas": {},
    }


def _recalcular_estadisticas(store):
    docs = store["documents"]
    reps = store["representations"]
    obs = store["observations"]
    evs = store["evidences"]
    infs = store["inferences"]
    ass = store["assertions"]
    decs = store["decisions"]

    obs_con_evidencia = {e["observacion_id"] for e in evs.values()}
    for inf in infs.values():
        obs_con_evidencia.update(inf.get("observacion_ids") or [])

    por_canonico = defaultdict(int)
    por_epistemico = defaultdict(int)
    for a in ass.values():
        por_canonico[a["estado_canonico"]] += 1
        por_epistemico[a["estado_epistemico"]] += 1

    por_confiabilidad = defaultdict(int)
    for o in obs.values():
        por_confiabilidad[o.get("estado_confiabilidad_origen") or "desconocida"] += 1

    store["estadisticas"] = {
        "total_documents": len(docs),
        "total_representations": len(reps),
        "representations_originales": sum(1 for r in reps.values() if r.get("es_original") is True),
        "representations_derivadas": sum(1 for r in reps.values() if r.get("es_original") is False),
        "documents_sin_fecha_publicacion": sum(1 for d in docs.values() if d.get("fecha_publicacion") is None),
        "documents_con_hash": sum(1 for d in docs.values() if d.get("hash_sha256") is not None),
        "total_observations": len(obs),
        "observations_sin_afirmacion": sum(1 for oid in obs if oid not in obs_con_evidencia),
        "total_evidences": len(evs),
        "evidences_respaldo": sum(1 for e in evs.values() if e["caracter"] == "respaldo"),
        "evidences_contradiccion": sum(1 for e in evs.values() if e["caracter"] == "contradiccion"),
        "total_inferences": len(infs),
        "total_assertions": len(ass),
        "total_decisions": len(decs),
        "fuentes_referenciadas": len({d["fuente_id"] for d in docs.values()} | {o["fuente_id"] for o in obs.values()}),
        "assertions_por_estado_canonico": dict(sorted(por_canonico.items())),
        "assertions_por_estado_epistemico": dict(sorted(por_epistemico.items())),
        "observations_por_confiabilidad_origen": dict(sorted(por_confiabilidad.items())),
    }
    return store["estadisticas"]


def registrar_documento(
    store,
    *,
    documento_id,
    fuente_id,
    recurso_id=None,
    titulo,
    tipo_documental,
    url_original=None,
    url_canonica=None,
    organismo_emisor=None,
    fecha_publicacion=None,
    fecha_documento=None,
    fecha_incorporacion=None,
    formato=None,
    identificador_externo=None,
    hash_sha256=None,
    estado_disponibilidad="desconocido",
    actualiza_a_documento_id=None,
    reemplazado_por_documento_id=None,
    version_documental=1,
    urls_historicas=None,
    metadatos=None,
):
    if not es_identificador_seguro(documento_id):
        raise ValueError(f"documento_id inválido: {documento_id!r}")
    if documento_id in store["documents"]:
        raise ValueError(f"documento_id duplicado: {documento_id}")
    if not es_url_segura(url_original) or not es_url_segura(url_canonica):
        raise ValueError(f"URL insegura en documento {documento_id}")
    if not es_hash_sha256_valido(hash_sha256):
        raise ValueError(f"hash_sha256 inválido en documento {documento_id}")
    if estado_disponibilidad not in ESTADOS_DISPONIBILIDAD:
        raise ValueError(f"estado_disponibilidad inválido: {estado_disponibilidad}")
    for f_campo, f_val in (
        ("fecha_publicacion", fecha_publicacion),
        ("fecha_documento", fecha_documento),
        ("fecha_incorporacion", fecha_incorporacion),
    ):
        if not es_fecha_iso_valida(f_val):
            raise ValueError(f"{f_campo} no es ISO-8601 válido en {documento_id}: {f_val!r}")

    if url_canonica is None and url_original:
        url_canonica = vfr.normalizar_url(url_original)

    hist_norm = []
    for u in urls_historicas or []:
        if not es_url_segura(u):
            raise ValueError(f"URL histórica insegura en {documento_id}: {u!r}")
        if u not in hist_norm:
            hist_norm.append(u)

    doc = {
        "documento_id": documento_id,
        "fuente_id": fuente_id,
        "recurso_id": recurso_id,
        "titulo": titulo,
        "tipo_documental": tipo_documental,
        "url_original": url_original,
        "url_canonica": url_canonica,
        "organismo_emisor": organismo_emisor,
        "fecha_publicacion": fecha_publicacion,
        "fecha_documento": fecha_documento,
        "fecha_incorporacion": fecha_incorporacion,
        "formato": formato,
        "identificador_externo": identificador_externo,
        "hash_sha256": hash_sha256,
        "estado_disponibilidad": estado_disponibilidad,
        "actualiza_a_documento_id": actualiza_a_documento_id,
        "reemplazado_por_documento_id": reemplazado_por_documento_id,
        "version_documental": int(version_documental),
        "urls_historicas": hist_norm,
        "metadatos": metadatos if metadatos is not None else {},
    }
    peligro = contiene_codigo_peligroso(doc)
    if peligro:
        raise ValueError(f"Contenido inseguro en documento {documento_id}: {peligro}")
    store["documents"][documento_id] = doc
    _recalcular_estadisticas(store)
    return doc


def registrar_representacion(
    store,
    *,
    representacion_id,
    documento_id,
    tipo_representacion,
    formato=None,
    ubicacion_o_referencia=None,
    fecha_generacion=None,
    hash_sha256=None,
    metodo_extraccion=None,
    estado_procesamiento="ok",
    advertencias_extraccion=None,
    es_original=False,
    raiz=RAIZ_POR_DEFECTO,
):
    if not es_identificador_seguro(representacion_id):
        raise ValueError(f"representacion_id inválido: {representacion_id!r}")
    if representacion_id in store["representations"]:
        raise ValueError(f"representacion_id duplicado: {representacion_id}")
    if documento_id not in store["documents"]:
        raise ValueError(f"documento_id inexistente para representación {representacion_id}: {documento_id}")
    if tipo_representacion not in TIPOS_REPRESENTACION:
        raise ValueError(f"tipo_representacion inválido: {tipo_representacion}")
    if estado_procesamiento not in ESTADOS_PROCESAMIENTO:
        raise ValueError(f"estado_procesamiento inválido: {estado_procesamiento}")
    if tipo_representacion in REPRESENTACIONES_DERIVADAS and es_original:
        raise ValueError(f"Una representación derivada ({tipo_representacion}) no puede marcarse es_original=True")
    if not es_ruta_local_segura(ubicacion_o_referencia, raiz=raiz):
        raise ValueError(f"ubicacion_o_referencia insegura en {representacion_id}: {ubicacion_o_referencia!r}")
    if not es_hash_sha256_valido(hash_sha256):
        raise ValueError(f"hash_sha256 inválido en representación {representacion_id}")
    if not es_fecha_iso_valida(fecha_generacion):
        raise ValueError(f"fecha_generacion inválida en {representacion_id}: {fecha_generacion!r}")

    rep = {
        "representacion_id": representacion_id,
        "documento_id": documento_id,
        "tipo_representacion": tipo_representacion,
        "es_original": bool(es_original),
        "formato": formato,
        "ubicacion_o_referencia": ubicacion_o_referencia,
        "fecha_generacion": fecha_generacion,
        "hash_sha256": hash_sha256,
        "metodo_extraccion": metodo_extraccion,
        "estado_procesamiento": estado_procesamiento,
        "advertencias_extraccion": list(advertencias_extraccion or []),
    }
    peligro = contiene_codigo_peligroso(rep)
    if peligro:
        raise ValueError(f"Contenido inseguro en representación {representacion_id}: {peligro}")
    store["representations"][representacion_id] = rep
    _recalcular_estadisticas(store)
    return rep


def registrar_observacion(
    store,
    *,
    observacion_id,
    fuente_id,
    recurso_id=None,
    documento_id=None,
    representacion_id=None,
    que_se_observo,
    de_donde_se_obtuvo,
    fecha_observacion,
    fecha_publicacion_documento=None,
    procedimiento=None,
    limitaciones=None,
    estado_confiabilidad_origen=None,
    fuentes_index=None,
):
    if not es_identificador_seguro(observacion_id):
        raise ValueError(f"observacion_id inválido: {observacion_id!r}")
    if observacion_id in store["observations"]:
        raise ValueError(f"observacion_id duplicado: {observacion_id}")
    if documento_id is not None and documento_id not in store["documents"]:
        raise ValueError(f"documento_id inexistente en observación {observacion_id}: {documento_id}")
    if representacion_id is not None:
        if representacion_id not in store["representations"]:
            raise ValueError(f"representacion_id inexistente en observación {observacion_id}: {representacion_id}")
        rep_doc = store["representations"][representacion_id]["documento_id"]
        if documento_id is not None and rep_doc != documento_id:
            raise ValueError(
                f"Inconsistencia: representacion {representacion_id} pertenece a {rep_doc}, no a {documento_id}"
            )
        if documento_id is None:
            documento_id = rep_doc
    if not es_fecha_iso_valida(fecha_observacion) or fecha_observacion is None:
        raise ValueError(f"fecha_observacion obligatoria e ISO-8601 en {observacion_id}: {fecha_observacion!r}")
    if not es_fecha_iso_valida(fecha_publicacion_documento):
        raise ValueError(
            f"fecha_publicacion_documento no es ISO-8601 válido en {observacion_id}: {fecha_publicacion_documento!r}"
        )

    if fuentes_index is not None:
        f_reg = fuentes_index.get("fuentes", {}).get(fuente_id)
        if not f_reg:
            raise ValueError(f"fuente_id inexistente en índice maestro: {fuente_id}")
        conf_maestra = f_reg["confiabilidad_documental"]
        if estado_confiabilidad_origen is None:
            estado_confiabilidad_origen = conf_maestra
        elif estado_confiabilidad_origen != conf_maestra:
            raise ValueError(
                f"Confiabilidad en observación ({estado_confiabilidad_origen}) no coincide con registro maestro ({conf_maestra}) para {fuente_id}"
            )
        if recurso_id is not None and recurso_id not in (f_reg.get("recurso_ids") or []):
            raise ValueError(f"recurso_id {recurso_id} no pertenece a fuente {fuente_id}")
    elif estado_confiabilidad_origen not in CONFIABILIDADES:
        raise ValueError(f"estado_confiabilidad_origen inválido: {estado_confiabilidad_origen!r}")

    obs = {
        "observacion_id": observacion_id,
        "fuente_id": fuente_id,
        "recurso_id": recurso_id,
        "documento_id": documento_id,
        "representacion_id": representacion_id,
        "que_se_observo": que_se_observo,
        "de_donde_se_obtuvo": de_donde_se_obtuvo,
        "fecha_observacion": fecha_observacion,
        "fecha_publicacion_documento": fecha_publicacion_documento,
        "procedimiento": procedimiento,
        "limitaciones": limitaciones,
        "estado_confiabilidad_origen": estado_confiabilidad_origen,
    }
    peligro = contiene_codigo_peligroso(obs)
    if peligro:
        raise ValueError(f"Contenido inseguro en observación {observacion_id}: {peligro}")
    store["observations"][observacion_id] = obs
    _recalcular_estadisticas(store)
    return obs


def registrar_afirmacion(
    store,
    *,
    afirmacion_id,
    entidad_o_sujeto,
    tipo_afirmacion,
    contenido_afirmacion,
    origen_tipo="observacion_directa",
    estado_canonico="ninguno",
    estado_epistemico="pendiente",
    vigente_desde=None,
    vigente_hasta=None,
    es_proyeccion_derivada=True,
):
    if not es_identificador_seguro(afirmacion_id):
        raise ValueError(f"afirmacion_id inválido: {afirmacion_id!r}")
    if afirmacion_id in store["assertions"]:
        raise ValueError(f"afirmacion_id duplicado: {afirmacion_id}")
    if estado_canonico not in ESTADOS_CANONICOS:
        raise ValueError(f"estado_canonico inválido: {estado_canonico!r}")
    if estado_epistemico not in ESTADOS_EPISTEMICOS:
        raise ValueError(f"estado_epistemico inválido: {estado_epistemico!r}")
    if origen_tipo not in ORIGENES_AFIRMACION:
        raise ValueError(f"origen_tipo inválido: {origen_tipo!r}")
    if not es_fecha_iso_valida(vigente_desde) or not es_fecha_iso_valida(vigente_hasta):
        raise ValueError(f"Fechas de vigencia inválidas en afirmación {afirmacion_id}")

    afirm = {
        "afirmacion_id": afirmacion_id,
        "entidad_o_sujeto": entidad_o_sujeto,
        "tipo_afirmacion": tipo_afirmacion,
        "contenido_afirmacion": contenido_afirmacion,
        "origen_tipo": origen_tipo,
        "estado_canonico": estado_canonico,
        "estado_epistemico": estado_epistemico,
        "vigente_desde": vigente_desde,
        "vigente_hasta": vigente_hasta,
        "es_proyeccion_derivada": bool(es_proyeccion_derivada),
    }
    peligro = contiene_codigo_peligroso(afirm)
    if peligro:
        raise ValueError(f"Contenido inseguro en afirmación {afirmacion_id}: {peligro}")
    store["assertions"][afirmacion_id] = afirm
    _recalcular_estadisticas(store)
    return afirm


def registrar_evidencia(
    store,
    *,
    evidencia_id,
    observacion_id,
    afirmacion_id,
    caracter="respaldo",
    cita_o_referencia_textual=None,
    es_cita_textual=False,
    tipo_referencia="resumen_derivado",
    ubicacion_precisa=None,
    nivel_precision="general",
):
    if not es_identificador_seguro(evidencia_id):
        raise ValueError(f"evidencia_id inválido: {evidencia_id!r}")
    if evidencia_id in store["evidences"]:
        raise ValueError(f"evidencia_id duplicado: {evidencia_id}")
    if observacion_id not in store["observations"]:
        raise ValueError(f"observacion_id inexistente para evidencia {evidencia_id}: {observacion_id}")
    if afirmacion_id not in store["assertions"]:
        raise ValueError(f"afirmacion_id inexistente para evidencia {evidencia_id}: {afirmacion_id}")
    if caracter not in CARACTERES_EVIDENCIA:
        raise ValueError(f"caracter inválido en evidencia {evidencia_id}: {caracter!r}")
    if tipo_referencia not in TIPOS_REFERENCIA:
        raise ValueError(f"tipo_referencia inválido en evidencia {evidencia_id}: {tipo_referencia!r}")
    if nivel_precision not in NIVELES_PRECISION:
        raise ValueError(f"nivel_precision inválido en evidencia {evidencia_id}: {nivel_precision!r}")
    if tipo_referencia == "textual" and not es_cita_textual:
        raise ValueError(f"Evidencia {evidencia_id} con tipo_referencia='textual' debe marcar es_cita_textual=True")
    if es_cita_textual and tipo_referencia in ("resumen_derivado", "inferido"):
        raise ValueError(
            f"Evidencia {evidencia_id} marcada como es_cita_textual=True no puede usar tipo_referencia={tipo_referencia!r}"
        )

    ev = {
        "evidencia_id": evidencia_id,
        "observacion_id": observacion_id,
        "afirmacion_id": afirmacion_id,
        "caracter": caracter,
        "cita_o_referencia_textual": cita_o_referencia_textual,
        "es_cita_textual": bool(es_cita_textual),
        "tipo_referencia": tipo_referencia,
        "ubicacion_precisa": ubicacion_precisa if ubicacion_precisa is not None else {},
        "nivel_precision": nivel_precision,
    }
    peligro = contiene_codigo_peligroso(ev)
    if peligro:
        raise ValueError(f"Contenido inseguro en evidencia {evidencia_id}: {peligro}")
    store["evidences"][evidencia_id] = ev
    _recalcular_estadisticas(store)
    return ev


def registrar_inferencia(
    store,
    *,
    inferencia_id,
    observacion_ids,
    evidencia_ids=None,
    afirmacion_id,
    regla_o_criterio,
    descripcion,
    fecha_inferencia,
):
    if not es_identificador_seguro(inferencia_id):
        raise ValueError(f"inferencia_id inválido: {inferencia_id!r}")
    if inferencia_id in store["inferences"]:
        raise ValueError(f"inferencia_id duplicado: {inferencia_id}")
    if not observacion_ids:
        raise ValueError(f"La inferencia {inferencia_id} requiere al menos una observación")
    for oid in observacion_ids:
        if oid not in store["observations"]:
            raise ValueError(f"observacion_id inexistente en inferencia {inferencia_id}: {oid}")
    for eid in evidencia_ids or []:
        if eid not in store["evidences"]:
            raise ValueError(f"evidencia_id inexistente en inferencia {inferencia_id}: {eid}")
    if afirmacion_id not in store["assertions"]:
        raise ValueError(f"afirmacion_id inexistente en inferencia {inferencia_id}: {afirmacion_id}")
    if store["assertions"][afirmacion_id]["origen_tipo"] != "inferencia":
        raise ValueError(
            f"Toda inferencia debe producir una afirmación con origen_tipo='inferencia' ({afirmacion_id})"
        )
    if not es_fecha_iso_valida(fecha_inferencia) or fecha_inferencia is None:
        raise ValueError(f"fecha_inferencia inválida en {inferencia_id}: {fecha_inferencia!r}")

    inf = {
        "inferencia_id": inferencia_id,
        "observacion_ids": list(observacion_ids),
        "evidencia_ids": list(evidencia_ids or []),
        "produce_assertion_id": afirmacion_id,
        "regla_o_criterio": regla_o_criterio,
        "descripcion": descripcion,
        "fecha_inferencia": fecha_inferencia,
    }
    peligro = contiene_codigo_peligroso(inf)
    if peligro:
        raise ValueError(f"Contenido inseguro en inferencia {inferencia_id}: {peligro}")
    store["inferences"][inferencia_id] = inf
    _recalcular_estadisticas(store)
    return inf


def registrar_decision(
    store,
    *,
    decision_id,
    afirmacion_id,
    estado_canonico_resultante,
    estado_epistemico_resultante,
    vigente_desde=None,
    vigente_hasta=None,
    evidencia_ids=None,
    fecha_decision,
    motivo,
    responsable_o_regla,
):
    """Registra una ASSERTION_DECISION estrictamente append-only sin alterar decisiones previas."""
    if not es_identificador_seguro(decision_id):
        raise ValueError(f"decision_id inválido: {decision_id!r}")
    if any(d["decision_id"] == decision_id for d in store["decisions"]):
        raise ValueError(f"decision_id duplicado (append-only prohíbe sobrescribir): {decision_id}")
    if afirmacion_id not in store["assertions"]:
        raise ValueError(f"afirmacion_id inexistente para decisión {decision_id}: {afirmacion_id}")
    if estado_canonico_resultante not in ESTADOS_CANONICOS:
        raise ValueError(f"estado_canonico_resultante inválido: {estado_canonico_resultante!r}")
    if estado_epistemico_resultante not in ESTADOS_EPISTEMICOS:
        raise ValueError(f"estado_epistemico_resultante inválido: {estado_epistemico_resultante!r}")
    if not es_fecha_iso_valida(fecha_decision) or fecha_decision is None:
        raise ValueError(f"fecha_decision obligatoria e ISO-8601 en {decision_id}: {fecha_decision!r}")
    if not es_fecha_iso_valida(vigente_desde) or not es_fecha_iso_valida(vigente_hasta):
        raise ValueError(f"Vigencias inválidas en decisión {decision_id}")
    for eid in evidencia_ids or []:
        if eid not in store["evidences"]:
            raise ValueError(f"evidencia_id inexistente en decisión {decision_id}: {eid}")
        if store["evidences"][eid]["afirmacion_id"] != afirmacion_id:
            raise ValueError(
                f"La evidencia {eid} no corresponde a la afirmación {afirmacion_id}"
            )

    previas = [d for d in store["decisions"] if d["afirmacion_id"] == afirmacion_id]
    anterior_id = previas[-1]["decision_id"] if previas else None

    dec = {
        "decision_id": decision_id,
        "orden": len(store["decisions"]) + 1,
        "afirmacion_id": afirmacion_id,
        "decision_anterior_id": anterior_id,
        "estado_canonico_resultante": estado_canonico_resultante,
        "estado_epistemico_resultante": estado_epistemico_resultante,
        "vigente_desde": vigente_desde,
        "vigente_hasta": vigente_hasta,
        "evidencia_ids": list(evidencia_ids or []),
        "fecha_decision": fecha_decision,
        "motivo": motivo,
        "responsable_o_regla": responsable_o_regla,
    }
    peligro = contiene_codigo_peligroso(dec)
    if peligro:
        raise ValueError(f"Contenido inseguro en decisión {decision_id}: {peligro}")

    # Append-only: únicamente se agrega al final de decisions y se proyecta el último estado en assertion
    store["decisions"].append(dec)
    af = store["assertions"][afirmacion_id]
    af["estado_canonico"] = estado_canonico_resultante
    af["estado_epistemico"] = estado_epistemico_resultante
    af["vigente_desde"] = vigente_desde
    af["vigente_hasta"] = vigente_hasta
    _recalcular_estadisticas(store)
    return dec


def reconstruir_recorrido(store, afirmacion_id, fuentes_index=None):
    """Reconstruye el recorrido completo de una afirmación hasta sus fuentes originales."""
    if afirmacion_id not in store["assertions"]:
        return None
    af = store["assertions"][afirmacion_id]
    evs = [e for e in store["evidences"].values() if e["afirmacion_id"] == afirmacion_id]
    infs = [i for i in store["inferences"].values() if i["produce_assertion_id"] == afirmacion_id]
    decs = [d for d in store["decisions"] if d["afirmacion_id"] == afirmacion_id]

    obs_ids = set(e["observacion_id"] for e in evs)
    for inf in infs:
        obs_ids.update(inf.get("observacion_ids") or [])

    observaciones = [store["observations"][oid] for oid in sorted(obs_ids) if oid in store["observations"]]
    rep_ids = sorted({o["representacion_id"] for o in observaciones if o.get("representacion_id")})
    reps = [store["representations"][rid] for rid in rep_ids if rid in store["representations"]]

    doc_ids = sorted({o["documento_id"] for o in observaciones if o.get("documento_id")})
    docs = [store["documents"][did] for did in doc_ids if did in store["documents"]]

    fuente_ids = sorted({o["fuente_id"] for o in observaciones} | {d["fuente_id"] for d in docs})
    fuentes_info = {}
    if fuentes_index:
        for fid in fuente_ids:
            if fid in fuentes_index.get("fuentes", {}):
                fuentes_info[fid] = fuentes_index["fuentes"][fid]

    advertencias = []
    if not evs and not infs:
        advertencias.append("La afirmación carece de evidencias o inferencias registradas.")
    for r in reps:
        if r["estado_procesamiento"] != "ok":
            advertencias.append(
                f"Representación {r['representacion_id']} en estado {r['estado_procesamiento']}."
            )
    for d in docs:
        if d["estado_disponibilidad"] in ("bloqueado_o_inaccesible", "caida_o_404"):
            advertencias.append(
                f"Documento {d['documento_id']} marcado con disponibilidad {d['estado_disponibilidad']}."
            )
    if any(e["caracter"] == "contradiccion" for e in evs):
        advertencias.append("Existen evidencias contradictorias conservadas en el historial.")

    return {
        "afirmacion": af,
        "decisiones": decs,
        "evidencias_respaldo": [e for e in evs if e["caracter"] == "respaldo"],
        "evidencias_contradiccion": [e for e in evs if e["caracter"] == "contradiccion"],
        "inferencias": infs,
        "observaciones": observaciones,
        "representaciones": reps,
        "documentos": docs,
        "fuente_ids": fuente_ids,
        "fuentes_maestras": fuentes_info,
        "advertencias": advertencias,
    }


def consultar_por_documento(store, documento_id):
    """Consulta inversa: desde documento hasta representaciones, observaciones, evidencias y afirmaciones."""
    if documento_id not in store["documents"]:
        return None
    doc = store["documents"][documento_id]
    reps = [r for r in store["representations"].values() if r["documento_id"] == documento_id]
    obs = [o for o in store["observations"].values() if o.get("documento_id") == documento_id]
    obs_ids = {o["observacion_id"] for o in obs}
    evs = [e for e in store["evidences"].values() if e["observacion_id"] in obs_ids]
    infs = [i for i in store["inferences"].values() if obs_ids & set(i.get("observacion_ids") or [])]
    af_ids = sorted({e["afirmacion_id"] for e in evs} | {i["produce_assertion_id"] for i in infs})
    afs = [store["assertions"][aid] for aid in af_ids if aid in store["assertions"]]
    return {
        "documento": doc,
        "representaciones": reps,
        "observaciones": obs,
        "evidencias": evs,
        "inferencias": infs,
        "afirmaciones": afs,
    }


def consultar_por_fuente(store, fuente_id):
    """Consulta inversa por fuente_id del registro maestro."""
    docs = [d for d in store["documents"].values() if d["fuente_id"] == fuente_id]
    obs = [o for o in store["observations"].values() if o["fuente_id"] == fuente_id]
    obs_ids = {o["observacion_id"] for o in obs}
    evs = [e for e in store["evidences"].values() if e["observacion_id"] in obs_ids]
    af_ids = sorted({e["afirmacion_id"] for e in evs})
    return {
        "fuente_id": fuente_id,
        "documentos": docs,
        "observaciones": obs,
        "evidencias": evs,
        "afirmacion_ids": af_ids,
    }


def detectar_duplicados_y_versiones(store):
    """Detecta documentos candidatos a duplicado, cambios de hash con igual título y cadenas de versiones."""
    por_url = defaultdict(list)
    por_hash = defaultdict(list)
    por_titulo_org = defaultdict(list)
    cadenas_version = []
    urls_historicas = []

    for did in sorted(store["documents"]):
        doc = store["documents"][did]
        if doc.get("url_canonica"):
            por_url[doc["url_canonica"]].append(did)
        if doc.get("hash_sha256"):
            por_hash[doc["hash_sha256"]].append(did)
        clave_to = (_norm_texto(doc.get("titulo")), _norm_texto(doc.get("organismo_emisor") or doc.get("fuente_id")))
        if clave_to[0]:
            por_titulo_org[clave_to].append(did)
        if doc.get("actualiza_a_documento_id") or doc.get("reemplazado_por_documento_id"):
            cadenas_version.append(
                {
                    "documento_id": did,
                    "version_documental": doc.get("version_documental"),
                    "actualiza_a_documento_id": doc.get("actualiza_a_documento_id"),
                    "reemplazado_por_documento_id": doc.get("reemplazado_por_documento_id"),
                }
            )
        if doc.get("urls_historicas"):
            urls_historicas.append(
                {
                    "documento_id": did,
                    "url_actual": doc.get("url_original"),
                    "urls_historicas": doc.get("urls_historicas"),
                }
            )

    mismo_titulo_distinto_hash = []
    for (tit, org), dids in sorted(por_titulo_org.items()):
        if len(dids) > 1:
            hashes = {store["documents"][d].get("hash_sha256") for d in dids if store["documents"][d].get("hash_sha256")}
            if len(hashes) > 1:
                mismo_titulo_distinto_hash.append(
                    {"titulo_norm": tit, "organismo_norm": org, "documento_ids": dids, "hashes_distintos": sorted(hashes)}
                )

    return {
        "urls_canonicas_repetidas": {u: dids for u, dids in sorted(por_url.items()) if len(dids) > 1},
        "hashes_duplicados": {h: dids for h, dids in sorted(por_hash.items()) if len(dids) > 1},
        "mismo_titulo_organismo": [
            {"titulo_norm": tit, "organismo_norm": org, "documento_ids": dids}
            for (tit, org), dids in sorted(por_titulo_org.items())
            if len(dids) > 1
        ],
        "mismo_titulo_distinto_hash": mismo_titulo_distinto_hash,
        "cadenas_version": cadenas_version,
        "urls_historicas_registradas": urls_historicas,
    }


def validar_trazabilidad(store, fuentes_index=None, raiz=RAIZ_POR_DEFECTO):
    """Ejecuta auditoría estructural, referencial, epistemológica y de seguridad del store documental."""
    errores = []
    avisos = []

    peligro = contiene_codigo_peligroso(store)
    if peligro:
        errores.append(f"Seguridad: {peligro}")

    docs = store.get("documents", {})
    reps = store.get("representations", {})
    obs = store.get("observations", {})
    evs = store.get("evidences", {})
    infs = store.get("inferences", {})
    ass = store.get("assertions", {})
    decs = store.get("decisions", [])

    # 1. Validar DOCUMENTS
    for did, doc in docs.items():
        if doc.get("documento_id") != did or not es_identificador_seguro(did):
            errores.append(f"Document ID inconsistente o inseguro: {did!r}")
        if not es_url_segura(doc.get("url_original")) or not es_url_segura(doc.get("url_canonica")):
            errores.append(f"URL insegura en documento {did}")
        for hu in doc.get("urls_historicas") or []:
            if not es_url_segura(hu):
                errores.append(f"URL histórica insegura en documento {did}: {hu!r}")
        if not es_hash_sha256_valido(doc.get("hash_sha256")):
            errores.append(f"Hash SHA-256 inválido en documento {did}")
        if doc.get("estado_disponibilidad") not in ESTADOS_DISPONIBILIDAD:
            errores.append(f"estado_disponibilidad inválido en documento {did}")
        for fc in ("fecha_publicacion", "fecha_documento", "fecha_incorporacion"):
            if not es_fecha_iso_valida(doc.get(fc)):
                errores.append(f"{fc} inválida en documento {did}")
        prev_id = doc.get("actualiza_a_documento_id")
        if prev_id is not None and prev_id not in docs:
            errores.append(f"Documento {did} referencia actualiza_a_documento_id inexistente: {prev_id}")
        next_id = doc.get("reemplazado_por_documento_id")
        if next_id is not None and next_id not in docs:
            errores.append(f"Documento {did} referencia reemplazado_por_documento_id inexistente: {next_id}")
        if fuentes_index is not None:
            f_entry = fuentes_index.get("fuentes", {}).get(doc.get("fuente_id"))
            if not f_entry:
                errores.append(f"Documento {did} apunta a fuente_id inexistente: {doc.get('fuente_id')}")
            elif doc.get("recurso_id") is not None and doc.get("recurso_id") not in (f_entry.get("recurso_ids") or []):
                errores.append(
                    f"Documento {did} apunta a recurso_id {doc.get('recurso_id')} no asociado a {doc.get('fuente_id')}"
                )

    # 2. Validar REPRESENTATIONS
    for rid, rep in reps.items():
        if rep.get("representacion_id") != rid or not es_identificador_seguro(rid):
            errores.append(f"Representation ID inconsistente o inseguro: {rid!r}")
        did = rep.get("documento_id")
        if did not in docs:
            errores.append(f"Representación {rid} referencia documento inexistente {did!r}")
        tipo_rep = rep.get("tipo_representacion")
        if tipo_rep not in TIPOS_REPRESENTACION:
            errores.append(f"tipo_representacion inválido en {rid}: {tipo_rep!r}")
        if tipo_rep in REPRESENTACIONES_DERIVADAS and rep.get("es_original") is True:
            errores.append(f"Representación derivada {rid} ({tipo_rep}) no puede tener es_original=True")
        if rep.get("estado_procesamiento") not in ESTADOS_PROCESAMIENTO:
            errores.append(f"estado_procesamiento inválido en {rid}")
        if not es_ruta_local_segura(rep.get("ubicacion_o_referencia"), raiz=raiz):
            errores.append(f"Ruta o URL insegura en representación {rid}: {rep.get('ubicacion_o_referencia')!r}")
        if not es_hash_sha256_valido(rep.get("hash_sha256")):
            errores.append(f"Hash SHA-256 inválido en representación {rid}")

    # 3. Validar OBSERVATIONS
    for oid, o in obs.items():
        if o.get("observacion_id") != oid or not es_identificador_seguro(oid):
            errores.append(f"Observation ID inconsistente o inseguro: {oid!r}")
        if not es_fecha_iso_valida(o.get("fecha_observacion")) or o.get("fecha_observacion") is None:
            errores.append(f"Observación {oid} sin fecha_observacion ISO válida")
        if not es_fecha_iso_valida(o.get("fecha_publicacion_documento")):
            errores.append(f"Observación {oid} con fecha_publicacion_documento inválida")
        did = o.get("documento_id")
        rid = o.get("representacion_id")
        if did is not None and did not in docs:
            errores.append(f"Observación {oid} apunta a documento inexistente {did!r}")
        if rid is not None:
            if rid not in reps:
                errores.append(f"Observación {oid} apunta a representación inexistente {rid!r}")
            elif did is not None and reps[rid]["documento_id"] != did:
                errores.append(f"Observación {oid}: representación {rid} no pertenece al documento {did}")
        if did is not None and o.get("fecha_publicacion_documento") is not None:
            doc_pub = docs[did].get("fecha_publicacion")
            if doc_pub is None:
                errores.append(
                    f"Observación {oid} reporta fecha_publicacion_documento cuando el documento {did} tiene fecha_publicacion=None"
                )
        if fuentes_index is not None:
            f_entry = fuentes_index.get("fuentes", {}).get(o.get("fuente_id"))
            if not f_entry:
                errores.append(f"Observación {oid} apunta a fuente_id inexistente {o.get('fuente_id')!r}")
            elif o.get("estado_confiabilidad_origen") != f_entry["confiabilidad_documental"]:
                errores.append(
                    f"Observación {oid} altera confiabilidad de origen ({o.get('estado_confiabilidad_origen')} vs {f_entry['confiabilidad_documental']})"
                )

    # 4. Validar ASSERTIONS
    for aid, af in ass.items():
        if af.get("afirmacion_id") != aid or not es_identificador_seguro(aid):
            errores.append(f"Assertion ID inconsistente o inseguro: {aid!r}")
        if af.get("estado_canonico") not in ESTADOS_CANONICOS:
            errores.append(f"estado_canonico inválido en afirmación {aid}: {af.get('estado_canonico')!r}")
        if af.get("estado_epistemico") not in ESTADOS_EPISTEMICOS:
            errores.append(f"estado_epistemico inválido en afirmación {aid}: {af.get('estado_epistemico')!r}")
        if af.get("origen_tipo") not in ORIGENES_AFIRMACION:
            errores.append(f"origen_tipo inválido en afirmación {aid}")
        if not es_fecha_iso_valida(af.get("vigente_desde")) or not es_fecha_iso_valida(af.get("vigente_hasta")):
            errores.append(f"Fechas de vigencia inválidas en afirmación {aid}")

    # 5. Validar EVIDENCES
    ev_por_afirmacion = defaultdict(list)
    for eid, ev in evs.items():
        if ev.get("evidencia_id") != eid or not es_identificador_seguro(eid):
            errores.append(f"Evidence ID inconsistente o inseguro: {eid!r}")
        if ev.get("observacion_id") not in obs:
            errores.append(f"Evidencia {eid} apunta a observación inexistente {ev.get('observacion_id')!r}")
        if ev.get("afirmacion_id") not in ass:
            errores.append(f"Evidencia {eid} apunta a afirmación inexistente {ev.get('afirmacion_id')!r}")
        if ev.get("caracter") not in CARACTERES_EVIDENCIA:
            errores.append(f"caracter inválido en evidencia {eid}")
        if ev.get("tipo_referencia") not in TIPOS_REFERENCIA:
            errores.append(f"tipo_referencia inválido en evidencia {eid}")
        if ev.get("nivel_precision") not in NIVELES_PRECISION:
            errores.append(f"nivel_precision inválido en evidencia {eid}")
        if ev.get("tipo_referencia") == "textual" and not ev.get("es_cita_textual"):
            errores.append(f"Evidencia {eid} textual debe marcar es_cita_textual=True")
        ev_por_afirmacion[ev.get("afirmacion_id")].append(ev)

    # Regla crítica: una afirmación aceptada no puede apoyarse únicamente en representaciones defectuosas o documentos inaccesibles
    for aid, af in ass.items():
        evs_respaldo = [e for e in ev_por_afirmacion.get(aid, []) if e["caracter"] == "respaldo"]
        if af["estado_epistemico"] == "aceptada" and evs_respaldo:
            tiene_respaldo_utilizable = False
            for ev in evs_respaldo:
                o = obs.get(ev["observacion_id"], {})
                did = o.get("documento_id")
                rid = o.get("representacion_id")
                doc_ok = did is None or docs.get(did, {}).get("estado_disponibilidad") in ("disponible", "parcial")
                rep_ok = rid is None or reps.get(rid, {}).get("estado_procesamiento") in ("ok", "parcial")
                if doc_ok and rep_ok:
                    tiene_respaldo_utilizable = True
                    break
            if not tiene_respaldo_utilizable:
                errores.append(
                    f"Afirmación {aid} marcada como 'aceptada' pese a que todas sus evidencias de respaldo provienen de documentos inaccesibles o representaciones fallidas"
                )

    # 6. Validar INFERENCES
    for iid, inf in infs.items():
        if inf.get("inferencia_id") != iid or not es_identificador_seguro(iid):
            errores.append(f"Inference ID inconsistente o inseguro: {iid!r}")
        aid = inf.get("produce_assertion_id")
        if aid not in ass:
            errores.append(f"Inferencia {iid} apunta a afirmación inexistente {aid!r}")
        elif ass[aid].get("origen_tipo") != "inferencia":
            errores.append(f"Afirmación {aid} producida por {iid} no declara origen_tipo='inferencia'")
        for oid in inf.get("observacion_ids") or []:
            if oid not in obs:
                errores.append(f"Inferencia {iid} apunta a observación inexistente {oid!r}")
        for eid in inf.get("evidencia_ids") or []:
            if eid not in evs:
                errores.append(f"Inferencia {iid} apunta a evidencia inexistente {eid!r}")

    # 7. Validar DECISIONS (append-only)
    dec_vistos = set()
    ultimo_por_af = {}
    orden_prev = 0
    for idx_dec, dec in enumerate(decs):
        did_dec = dec.get("decision_id")
        if did_dec in dec_vistos or not es_identificador_seguro(did_dec):
            errores.append(f"decision_id duplicado o inseguro en índice {idx_dec}: {did_dec!r}")
        dec_vistos.add(did_dec)
        orden = dec.get("orden", 0)
        if orden <= orden_prev:
            errores.append(f"Orden no monotónico en decisión {did_dec} (violación append-only)")
        orden_prev = orden
        aid = dec.get("afirmacion_id")
        if aid not in ass:
            errores.append(f"Decisión {did_dec} apunta a afirmación inexistente {aid!r}")
        prev_esperado = ultimo_por_af.get(aid)
        if dec.get("decision_anterior_id") != prev_esperado:
            errores.append(
                f"Cadena append-only rota en decisión {did_dec}: decision_anterior_id={dec.get('decision_anterior_id')!r}, esperado={prev_esperado!r}"
            )
        if dec.get("estado_canonico_resultante") not in ESTADOS_CANONICOS:
            errores.append(f"estado_canonico_resultante inválido en {did_dec}")
        if dec.get("estado_epistemico_resultante") not in ESTADOS_EPISTEMICOS:
            errores.append(f"estado_epistemico_resultante inválido en {did_dec}")
        for eid in dec.get("evidencia_ids") or []:
            if eid not in evs:
                errores.append(f"Decisión {did_dec} referencia evidencia inexistente {eid!r}")
        ultimo_por_af[aid] = did_dec

    # Coherencia entre última decisión y proyección en afirmación
    for aid, did_ult in ultimo_por_af.items():
        ult = next(d for d in decs if d["decision_id"] == did_ult)
        af = ass.get(aid, {})
        if af.get("estado_canonico") != ult["estado_canonico_resultante"] or af.get("estado_epistemico") != ult["estado_epistemico_resultante"]:
            errores.append(
                f"La proyección actual de {aid} difiere de su última decisión append-only {did_ult}"
            )

    # Avisos informativos no fatales
    dups = detectar_duplicados_y_versiones(store)
    if dups["urls_canonicas_repetidas"]:
        avisos.append(f"URLs canónicas compartidas por múltiples documentos: {len(dups['urls_canonicas_repetidas'])}")
    if dups["mismo_titulo_distinto_hash"]:
        avisos.append(f"Documentos con igual título y organismo pero distinto hash: {len(dups['mismo_titulo_distinto_hash'])}")

    return {
        "valido": len(errores) == 0,
        "errores": errores,
        "avisos": avisos,
        "resumen": store.get("estadisticas") or _recalcular_estadisticas(store),
    }


def _cargar_json(ruta):
    with open(ruta, encoding="utf-8") as fh:
        return json.load(fh)


def _mapear_fuente_oficial(nombre_fuente_oficiales):
    """Mapea los nombres de fuente reales de `data/oficiales.json` a `fuente_id` y `recurso_id` del catálogo."""
    mapa = {
        "Gobierno de Salta — Noticias de prensa": ("SAL-EJ-PORTAL", "REC-SAL-EJ-NOTICIAS"),
        "Boletín Oficial de la Provincia de Salta": ("SAL-BO-PROV", None),
        "Boletín Oficial de la Nación — 1ª sección (Legislación y Avisos Oficiales)": ("NAC-BO-BORA", "REC-NAC-BO-PRIMERA"),
        "Concejo Deliberante de la Ciudad de Salta — Actividad legislativa": ("MUN-CAP-HCD", "REC-MUN-CAP-BLOQUES-2026"),
        "Municipalidad de la Ciudad de Salta — Contrataciones y licitaciones": ("MUN-CAP-EJ", "REC-MUN-CAP-CONTRAT"),
        "Municipalidad de la Ciudad de Salta — Boletín Oficial Municipal": ("MUN-CAP-EJ", "REC-MUN-CAP-BOLETIN"),
        "Cámara de Diputados de la Provincia de Salta — Noticias": ("SAL-LEG-DIP", None),
        "Cámara de Senadores de la Provincia de Salta": ("SAL-LEG-SEN", None),
        "Poder Judicial de Salta — noticias de prensa": ("SAL-JUD-PJ", "REC-SAL-JUD-PRENSA"),
        "Corte Suprema de Justicia de la Nación — novedades": ("NAC-JUD-CSJN", None),
        "Ministerio de Economía y Servicios Públicos de Salta — Noticias y comunicados": ("SAL-EJ-ECON", "REC-SAL-ECON-NOTICIAS"),
    }
    return mapa.get(nombre_fuente_oficiales)


def _normalizar_fecha_origen(valor):
    """Convierte fechas documentadas DD/MM/YYYY a ISO YYYY-MM-DD sin inventar datos."""
    if valor is None:
        return None
    s = str(valor).strip()
    if es_fecha_iso_valida(s):
        return s
    m = re.fullmatch(r"(\d{2})/(\d{2})/(\d{4})", s)
    if m:
        dd, mm, yyyy = m.groups()
        cand = f"{yyyy}-{mm}-{dd}"
        if 1 <= int(mm) <= 12 and 1 <= int(dd) <= 31:
            return cand
    return None


def construir_trazabilidad_desde_repo(raiz=RAIZ_POR_DEFECTO):
    """Construye determinísticamente `data/trazabilidad_documental.json` desde archivos reales de NEWAR.

    No inventa datos, conserva `null` donde faltan fechas/hashes y no modifica ningún archivo heredado.
    """
    indice = fidx.cargar_indice(raiz=raiz)
    store = crear_store_vacio(fuentes_index=indice)

    ruta_oficiales = os.path.join(raiz, "data", "oficiales.json")
    ruta_orden = os.path.join(raiz, "data", "orden_del_dia.json")
    ruta_autoridades = os.path.join(raiz, "data", "autoridades.json")
    ruta_resoluciones = os.path.join(raiz, "data", "resoluciones.json")
    ruta_curriculums = os.path.join(raiz, "data", "curriculums.json")
    ruta_censo = os.path.join(raiz, "data", "censo_salta.json")
    ruta_provincias = os.path.join(raiz, "data", "provincias_ar.json")

    oficiales = _cargar_json(ruta_oficiales).get("items", []) if os.path.exists(ruta_oficiales) else []
    ordenes = _cargar_json(ruta_orden).get("items", []) if os.path.exists(ruta_orden) else []
    autoridades = _cargar_json(ruta_autoridades) if os.path.exists(ruta_autoridades) else {}
    resoluciones = _cargar_json(ruta_resoluciones) if os.path.exists(ruta_resoluciones) else {}
    curriculums = _cargar_json(ruta_curriculums) if os.path.exists(ruta_curriculums) else {}
    censo = _cargar_json(ruta_censo) if os.path.exists(ruta_censo) else {}
    provincias = _cargar_json(ruta_provincias) if os.path.exists(ruta_provincias) else {}

    # 1. Caso prioritario real: Boletín Oficial de Salta PDF con menciones y homónimo (bo-salta-5451d40e8a79)
    bo_salta_objetivo = next((x for x in oficiales if x.get("id") == "bo-salta-5451d40e8a79"), None)
    if bo_salta_objetivo:
        doc_id_bo = "DOC-OF-BO-SALTA-22322"
        registrar_documento(
            store,
            documento_id=doc_id_bo,
            fuente_id="SAL-BO-PROV",
            recurso_id=None,
            titulo=bo_salta_objetivo["titulo"],
            tipo_documental=bo_salta_objetivo.get("tipo_acto") or "Boletín Oficial",
            url_original=bo_salta_objetivo["url"],
            organismo_emisor=bo_salta_objetivo.get("organismo"),
            fecha_publicacion=bo_salta_objetivo.get("fecha_publicacion"),
            fecha_documento=bo_salta_objetivo.get("fecha_publicacion"),
            fecha_incorporacion=bo_salta_objetivo.get("first_seen"),
            formato="pdf",
            identificador_externo=bo_salta_objetivo["id"],
            hash_sha256=None,
            estado_disponibilidad="disponible",
            metadatos={
                "origen_archivo": "data/oficiales.json",
                "pdf_paginas": bo_salta_objetivo.get("pdf_paginas"),
                "jurisdiccion": bo_salta_objetivo.get("jurisdiccion"),
            },
        )
        registrar_representacion(
            store,
            representacion_id="REP-BO-SALTA-22322-PDF",
            documento_id=doc_id_bo,
            tipo_representacion="pdf",
            formato="pdf",
            ubicacion_o_referencia=bo_salta_objetivo["url"],
            fecha_generacion=bo_salta_objetivo.get("first_seen"),
            metodo_extraccion="edicion_pdf_remota",
            estado_procesamiento="ok",
            es_original=True,
        )
        registrar_representacion(
            store,
            representacion_id="REP-BO-SALTA-22322-TXT",
            documento_id=doc_id_bo,
            tipo_representacion="texto_extraido",
            formato="text/plain",
            ubicacion_o_referencia="data/oficiales.json",
            fecha_generacion=bo_salta_objetivo.get("first_seen"),
            metodo_extraccion="extraccion_texto_pdf_oficiales",
            estado_procesamiento="ok",
            advertencias_extraccion=[
                "Fragmento truncado almacenado por el recolector en contextos por persona; no sustituye el PDF completo de 116 páginas."
            ],
            es_original=False,
        )
        ctx_saenz = (bo_salta_objetivo.get("contextos") or {}).get("gustavo-saenz") or bo_salta_objetivo.get("contexto")
        registrar_observacion(
            store,
            observacion_id="OBS-BO-SALTA-22322-SAENZ",
            fuente_id="SAL-BO-PROV",
            documento_id=doc_id_bo,
            representacion_id="REP-BO-SALTA-22322-TXT",
            que_se_observo=f"Mención de encabezamiento institucional en pág. 1: {ctx_saenz}",
            de_donde_se_obtuvo="data/oficiales.json -> items[id=bo-salta-5451d40e8a79].contextos['gustavo-saenz']",
            fecha_observacion=bo_salta_objetivo["first_seen"],
            fecha_publicacion_documento=bo_salta_objetivo.get("fecha_publicacion"),
            procedimiento="lectura_registro_oficiales_json",
            limitaciones="Cita textual acotada al fragmento guardado en oficiales.json.",
            fuentes_index=indice,
        )
        # Afirmación canónica de Gustavo Sáenz como Gobernador de Salta (corroborada además por resoluciones.json y curriculums.json)
        registrar_afirmacion(
            store,
            afirmacion_id="ASSERT-GUSTAVO-SAENZ-GOBERNADOR",
            entidad_o_sujeto="gustavo-saenz",
            tipo_afirmacion="cargo_publico",
            contenido_afirmacion="Gustavo Sáenz ejerce el cargo de Gobernador de la Provincia de Salta (segundo mandato desde 2023; mandato iniciado 10/12/2019).",
            origen_tipo="observacion_directa",
            estado_canonico="ninguno",
            estado_epistemico="pendiente",
            es_proyeccion_derivada=True,
        )
        registrar_evidencia(
            store,
            evidencia_id="EV-BO-SALTA-22322-SAENZ",
            observacion_id="OBS-BO-SALTA-22322-SAENZ",
            afirmacion_id="ASSERT-GUSTAVO-SAENZ-GOBERNADOR",
            caracter="respaldo",
            cita_o_referencia_textual=ctx_saenz,
            es_cita_textual=True,
            tipo_referencia="textual",
            ubicacion_precisa={"pagina": 1, "seccion": "Encabezamiento institucional", "campo": "contextos.gustavo-saenz"},
            nivel_precision="exacta",
        )
        registrar_decision(
            store,
            decision_id="DEC-SAENZ-GOB-001",
            afirmacion_id="ASSERT-GUSTAVO-SAENZ-GOBERNADOR",
            estado_canonico_resultante="vigente",
            estado_epistemico_resultante="aceptada",
            vigente_desde="2019-12-10",
            vigente_hasta=None,
            evidencia_ids=["EV-BO-SALTA-22322-SAENZ"],
            fecha_decision=bo_salta_objetivo["first_seen"],
            motivo="Confirmado en encabezamiento oficial del Boletín Oficial de la Provincia de Salta N° 22322 (pág. 1).",
            responsable_o_regla="trazabilidad_documental:boletin_oficial",
        )

        # Segundo hecho real dentro del mismo PDF: homónimo en pág. 73 asociado automáticamente a concejal-pablo-emanuel-lopez
        ctx_homonimo = (bo_salta_objetivo.get("contextos") or {}).get("concejal-pablo-emanuel-lopez")
        if ctx_homonimo:
            registrar_observacion(
                store,
                observacion_id="OBS-BO-SALTA-22322-HOMONIMO-LOPEZ",
                fuente_id="SAL-BO-PROV",
                documento_id=doc_id_bo,
                representacion_id="REP-BO-SALTA-22322-TXT",
                que_se_observo=f"Mención automática asociada a concejal-pablo-emanuel-lopez en pág. 73 corresponde al texto: {ctx_homonimo}",
                de_donde_se_obtuvo="data/oficiales.json -> items[id=bo-salta-5451d40e8a79].contextos['concejal-pablo-emanuel-lopez']",
                fecha_observacion=bo_salta_objetivo["first_seen"],
                fecha_publicacion_documento=bo_salta_objetivo.get("fecha_publicacion"),
                procedimiento="inspeccion_contexto_coincidencia_nominal",
                limitaciones="El fragmento cita a 'C.P.N. Juan Pablo López López, D.N.I. Nº27.034.407', distinto de Pablo Emanuel López.",
                fuentes_index=indice,
            )
            registrar_afirmacion(
                store,
                afirmacion_id="ASSERT-BO22322-MENCION-CONCEJAL-LOPEZ",
                entidad_o_sujeto="concejal-pablo-emanuel-lopez",
                tipo_afirmacion="mencion_documental",
                contenido_afirmacion="La mención registrada en pág. 73 del Boletín Oficial de Salta N° 22322 corresponde al concejal Pablo Emanuel López.",
                origen_tipo="observacion_directa",
                estado_canonico="ninguno",
                estado_epistemico="pendiente",
                es_proyeccion_derivada=True,
            )
            registrar_evidencia(
                store,
                evidencia_id="EV-BO-SALTA-22322-HOMONIMO-CONTRA",
                observacion_id="OBS-BO-SALTA-22322-HOMONIMO-LOPEZ",
                afirmacion_id="ASSERT-BO22322-MENCION-CONCEJAL-LOPEZ",
                caracter="contradiccion",
                cita_o_referencia_textual=ctx_homonimo,
                es_cita_textual=True,
                tipo_referencia="textual",
                ubicacion_precisa={"pagina": 73, "seccion": "Edicto judicial", "campo": "contextos.concejal-pablo-emanuel-lopez"},
                nivel_precision="exacta",
            )
            registrar_decision(
                store,
                decision_id="DEC-HOMONIMO-LOPEZ-001",
                afirmacion_id="ASSERT-BO22322-MENCION-CONCEJAL-LOPEZ",
                estado_canonico_resultante="ninguno",
                estado_epistemico_resultante="rechazada",
                vigente_desde=None,
                vigente_hasta=None,
                evidencia_ids=["EV-BO-SALTA-22322-HOMONIMO-CONTRA"],
                fecha_decision=bo_salta_objetivo["first_seen"],
                motivo="Contradicción nominal verificada en el propio texto citado: refiere a C.P.N. Juan Pablo López López, no al concejal Pablo Emanuel López.",
                responsable_o_regla="revision_epistemologica_homonimia",
            )

    # 2. Confirmación humana en data/resoluciones.json (evidencia adicional + segunda decisión append-only para Gustavo Sáenz)
    res_saenz = (resoluciones.get("periodos") or {}).get("gustavo-saenz")
    if res_saenz and "ASSERT-GUSTAVO-SAENZ-GOBERNADOR" in store["assertions"]:
        doc_gob_id = "DOC-RES-SALTA-GOBERNACION-1"
        registrar_documento(
            store,
            documento_id=doc_gob_id,
            fuente_id="SAL-EJ-PORTAL",
            recurso_id="REC-SAL-EJ-GOBERNACION",
            titulo="Ficha institucional Gobernación de la Provincia de Salta",
            tipo_documental="Página institucional",
            url_original=res_saenz["fuente"],
            organismo_emisor="Gobierno de la Provincia de Salta",
            fecha_publicacion=None,
            fecha_documento=None,
            fecha_incorporacion=None,
            formato="html",
            identificador_externo="resoluciones.periodos.gustavo-saenz",
            hash_sha256=None,
            estado_disponibilidad="disponible",
            metadatos={"origen_archivo": "data/resoluciones.json", "vigente_declarado": res_saenz.get("vigente")},
        )
        registrar_representacion(
            store,
            representacion_id="REP-RES-GOBERNACION-HTML",
            documento_id=doc_gob_id,
            tipo_representacion="html",
            formato="html",
            ubicacion_o_referencia=res_saenz["fuente"],
            metodo_extraccion="referencia_manual_resoluciones",
            estado_procesamiento="ok",
            es_original=True,
        )
        registrar_observacion(
            store,
            observacion_id="OBS-RES-SAENZ-VIGENTE",
            fuente_id="SAL-EJ-PORTAL",
            recurso_id="REC-SAL-EJ-GOBERNACION",
            documento_id=doc_gob_id,
            representacion_id="REP-RES-GOBERNACION-HTML",
            que_se_observo="Resolución editorial humana confirma vigencia en ejercicio con fuente salta.gob.ar/organismos/gobernacion-1.",
            de_donde_se_obtuvo="data/resoluciones.json -> periodos['gustavo-saenz']",
            fecha_observacion="2026-10-07",
            fecha_publicacion_documento=None,
            procedimiento="confirmacion_humana_en_resoluciones_json",
            limitaciones="resoluciones.json no registra fecha de publicación de la página web; se conserva null.",
            fuentes_index=indice,
        )
        registrar_evidencia(
            store,
            evidencia_id="EV-RES-SAENZ-VIGENTE",
            observacion_id="OBS-RES-SAENZ-VIGENTE",
            afirmacion_id="ASSERT-GUSTAVO-SAENZ-GOBERNADOR",
            caracter="respaldo",
            cita_o_referencia_textual="periodos.gustavo-saenz.vigente = true",
            es_cita_textual=False,
            tipo_referencia="seccion",
            ubicacion_precisa={"archivo": "data/resoluciones.json", "campo": "periodos.gustavo-saenz"},
            nivel_precision="seccional",
        )
        registrar_decision(
            store,
            decision_id="DEC-SAENZ-GOB-002",
            afirmacion_id="ASSERT-GUSTAVO-SAENZ-GOBERNADOR",
            estado_canonico_resultante="vigente",
            estado_epistemico_resultante="aceptada",
            vigente_desde="2019-12-10",
            vigente_hasta=None,
            evidencia_ids=["EV-BO-SALTA-22322-SAENZ", "EV-RES-SAENZ-VIGENTE"],
            fecha_decision="2026-12-04",
            motivo="Corroboración convergente entre Boletín Oficial (fuente A) y ficha institucional de Gobernación en resoluciones.json (fuente C).",
            responsable_o_regla="corroboracion_editorial_humana",
        )

    # 3. Trayectoria histórica documentada en data/curriculums.json (cargo anterior -> estado_canonico='historica')
    cur_saenz = (curriculums.get("personas") or {}).get("gustavo-saenz")
    if cur_saenz and cur_saenz.get("fuentes"):
        f_nota = cur_saenz["fuentes"][0]
        doc_cur_id = "DOC-CUR-SALTA-SAENZ-2019"
        registrar_documento(
            store,
            documento_id=doc_cur_id,
            fuente_id="SAL-EJ-PORTAL",
            recurso_id="REC-SAL-EJ-NOTICIAS",
            titulo=f_nota["titulo"],
            tipo_documental="Noticia oficial",
            url_original=f_nota["url"],
            organismo_emisor="Gobierno de la Provincia de Salta",
            fecha_publicacion=None,
            fecha_documento=None,
            fecha_incorporacion=cur_saenz.get("actualizado"),
            formato="html",
            identificador_externo="curriculums.personas.gustavo-saenz",
            hash_sha256=None,
            estado_disponibilidad="disponible",
            metadatos={"origen_archivo": "data/curriculums.json"},
        )
        registrar_representacion(
            store,
            representacion_id="REP-CUR-SAENZ-2019-HTML",
            documento_id=doc_cur_id,
            tipo_representacion="html",
            formato="html",
            ubicacion_o_referencia=f_nota["url"],
            fecha_generacion=cur_saenz.get("actualizado"),
            metodo_extraccion="referencia_curriculums_json",
            estado_procesamiento="ok",
            es_original=True,
        )
        registrar_observacion(
            store,
            observacion_id="OBS-CUR-SAENZ-INTENDENTE",
            fuente_id="SAL-EJ-PORTAL",
            recurso_id="REC-SAL-EJ-NOTICIAS",
            documento_id=doc_cur_id,
            representacion_id="REP-CUR-SAENZ-2019-HTML",
            que_se_observo="Trayectoria documentada: Intendente de la ciudad de Salta (hasta 2019), previo a asumir como Gobernador el 10/12/2019.",
            de_donde_se_obtuvo="data/curriculums.json -> personas['gustavo-saenz'].trayectoria[0]",
            fecha_observacion=cur_saenz.get("actualizado") or "2026-10-07",
            fecha_publicacion_documento=None,
            procedimiento="lectura_curriculums_json",
            limitaciones="Fecha exacta de publicación de la nota no normalizada en curriculums.json; permanece null.",
            fuentes_index=indice,
        )
        registrar_afirmacion(
            store,
            afirmacion_id="ASSERT-GUSTAVO-SAENZ-EX-INTENDENTE",
            entidad_o_sujeto="gustavo-saenz",
            tipo_afirmacion="cargo_publico_historico",
            contenido_afirmacion="Gustavo Sáenz ejerció como Intendente de la ciudad de Salta hasta diciembre de 2019.",
            origen_tipo="observacion_directa",
            estado_canonico="ninguno",
            estado_epistemico="pendiente",
            es_proyeccion_derivada=True,
        )
        registrar_evidencia(
            store,
            evidencia_id="EV-CUR-SAENZ-INTENDENTE",
            observacion_id="OBS-CUR-SAENZ-INTENDENTE",
            afirmacion_id="ASSERT-GUSTAVO-SAENZ-EX-INTENDENTE",
            caracter="respaldo",
            cita_o_referencia_textual="Intendente de la ciudad de Salta (hasta 2019)",
            es_cita_textual=False,
            tipo_referencia="resumen_derivado",
            ubicacion_precisa={"archivo": "data/curriculums.json", "campo": "personas.gustavo-saenz.trayectoria[0]"},
            nivel_precision="seccional",
        )
        registrar_decision(
            store,
            decision_id="DEC-SAENZ-INT-001",
            afirmacion_id="ASSERT-GUSTAVO-SAENZ-EX-INTENDENTE",
            estado_canonico_resultante="historica",
            estado_epistemico_resultante="aceptada",
            vigente_desde=None,
            vigente_hasta="2019-12-10",
            evidencia_ids=["EV-CUR-SAENZ-INTENDENTE"],
            fecha_decision=cur_saenz.get("actualizado") or "2026-10-07",
            motivo="Mandato municipal finalizado el 10/12/2019 al asumir la Gobernación de Salta.",
            responsable_o_regla="sucesion_institucional_verificada",
        )

    # 4. Muestra representativa determinista de todas las fuentes reales de `data/oficiales.json`
    #    Incluye documentos con fecha_publicacion=None y observaciones que NO generan afirmación todavía.
    vistos_fuentes_of = set()
    muestra_of = []
    for item in oficiales:
        f_nom = item.get("fuente")
        if f_nom not in vistos_fuentes_of and _mapear_fuente_oficial(f_nom):
            vistos_fuentes_of.add(f_nom)
            muestra_of.append(item)
    for idx_m, item in enumerate(muestra_of, 1):
        fid, rid = _mapear_fuente_oficial(item["fuente"])
        did = f"DOC-OF-M{idx_m:03d}"
        if item["id"] == "bo-salta-5451d40e8a79":
            continue
        es_pdf = item["url"].lower().endswith(".pdf")
        rep_id = f"REP-OF-M{idx_m:03d}-ORIG"
        registrar_documento(
            store,
            documento_id=did,
            fuente_id=fid,
            recurso_id=rid,
            titulo=item["titulo"],
            tipo_documental=item.get("tipo_acto") or "Publicación oficial",
            url_original=item["url"],
            organismo_emisor=item.get("organismo"),
            fecha_publicacion=item.get("fecha_publicacion"),
            fecha_documento=item.get("fecha_publicacion"),
            fecha_incorporacion=item.get("first_seen"),
            formato="pdf" if es_pdf else "html",
            identificador_externo=item["id"],
            hash_sha256=None,
            estado_disponibilidad="disponible",
            metadatos={"origen_archivo": "data/oficiales.json", "jurisdiccion": item.get("jurisdiccion")},
        )
        registrar_representacion(
            store,
            representacion_id=rep_id,
            documento_id=did,
            tipo_representacion="pdf" if es_pdf else "html",
            formato="pdf" if es_pdf else "html",
            ubicacion_o_referencia=item["url"],
            fecha_generacion=item.get("first_seen"),
            metodo_extraccion="registro_url_oficiales",
            estado_procesamiento="ok",
            es_original=True,
        )
        obs_rep_id = rep_id
        if item.get("resumen") or item.get("contexto"):
            txt_rep_id = f"REP-OF-M{idx_m:03d}-TXT"
            registrar_representacion(
                store,
                representacion_id=txt_rep_id,
                documento_id=did,
                tipo_representacion="fragmento_web",
                formato="text/plain",
                ubicacion_o_referencia="data/oficiales.json",
                fecha_generacion=item.get("first_seen"),
                metodo_extraccion="resumen_o_contexto_oficiales",
                estado_procesamiento="ok",
                advertencias_extraccion=["Representación textual resumida/fragmentada distinta del documento original."],
                es_original=False,
            )
            obs_rep_id = txt_rep_id
        # Observación registrada SIN crear afirmación obligatoria (regla conceptual explícita)
        registrar_observacion(
            store,
            observacion_id=f"OBS-OF-M{idx_m:03d}",
            fuente_id=fid,
            recurso_id=rid,
            documento_id=did,
            representacion_id=obs_rep_id,
            que_se_observo=f"Publicación registrada en oficiales.json: {item['titulo']}",
            de_donde_se_obtuvo=f"data/oficiales.json -> items[id={item['id']}]",
            fecha_observacion=item["first_seen"],
            fecha_publicacion_documento=item.get("fecha_publicacion"),
            procedimiento="recoleccion_oficiales_json",
            limitaciones=(
                "Documento sin fecha_publicacion extraída (conservada como null)."
                if item.get("fecha_publicacion") is None
                else None
            ),
            fuentes_index=indice,
        )

    # 5. Órdenes del día legislativas reales (data/orden_del_dia.json): una por cámara presente
    vistos_camaras = set()
    mapa_camara = {"diputados-salta": "SAL-LEG-DIP", "senado-salta": "SAL-LEG-SEN"}
    for ord_item in ordenes:
        cam = ord_item.get("camara")
        if cam in mapa_camara and cam not in vistos_camaras:
            vistos_camaras.add(cam)
            fid_cam = mapa_camara[cam]
            did_od = f"DOC-OD-{cam.upper()}"
            es_pdf = ord_item.get("url", "").lower().endswith(".pdf")
            fecha_od_norm = _normalizar_fecha_origen(ord_item.get("fecha_mencionada"))
            registrar_documento(
                store,
                documento_id=did_od,
                fuente_id=fid_cam,
                recurso_id=None,
                titulo=ord_item["titulo"],
                tipo_documental="Orden del día / Labor parlamentaria",
                url_original=ord_item["url"],
                organismo_emisor=ord_item.get("camara_nombre"),
                fecha_publicacion=fecha_od_norm,
                fecha_documento=fecha_od_norm,
                fecha_incorporacion=ord_item.get("first_seen"),
                formato="pdf" if es_pdf else "html",
                identificador_externo=ord_item["id"],
                hash_sha256=None,
                estado_disponibilidad="disponible",
                metadatos={
                    "origen_archivo": "data/orden_del_dia.json",
                    "paginas": ord_item.get("paginas"),
                    "texto_leido": ord_item.get("texto_leido"),
                    "fecha_mencionada_original": ord_item.get("fecha_mencionada"),
                },
            )
            rep_orig_od = f"REP-OD-{cam.upper()}-ORIG"
            registrar_representacion(
                store,
                representacion_id=rep_orig_od,
                documento_id=did_od,
                tipo_representacion="pdf" if es_pdf else "html",
                formato="pdf" if es_pdf else "html",
                ubicacion_o_referencia=ord_item["url"],
                fecha_generacion=ord_item.get("first_seen"),
                metodo_extraccion="enlace_orden_del_dia",
                estado_procesamiento="ok",
                es_original=True,
            )
            rep_txt_od = f"REP-OD-{cam.upper()}-TXT"
            registrar_representacion(
                store,
                representacion_id=rep_txt_od,
                documento_id=did_od,
                tipo_representacion="texto_extraido",
                formato="text/plain",
                ubicacion_o_referencia="data/orden_del_dia.json",
                fecha_generacion=ord_item.get("first_seen"),
                metodo_extraccion="extraccion_agenda_orden_del_dia",
                estado_procesamiento="ok" if ord_item.get("texto_leido") else "parcial",
                advertencias_extraccion=["Extracto y puntos destacados derivados de orden_del_dia.json."],
                es_original=False,
            )
            registrar_observacion(
                store,
                observacion_id=f"OBS-OD-{cam.upper()}",
                fuente_id=fid_cam,
                documento_id=did_od,
                representacion_id=rep_txt_od,
                que_se_observo=f"Orden del día parlamentaria observada ({len(ord_item.get('agenda') or [])} ítems de agenda).",
                de_donde_se_obtuvo=f"data/orden_del_dia.json -> items[id={ord_item['id']}]",
                fecha_observacion=ord_item["first_seen"],
                fecha_publicacion_documento=fecha_od_norm,
                procedimiento="lectura_orden_del_dia_json",
                limitaciones=None if fecha_od_norm else "La fecha de sesión/publicación no figura normalizada (null).",
                fuentes_index=indice,
            )

    # 6. Autoridades oficiales reales de Corte de Justicia y Senado (data/autoridades.json)
    fecha_aut = autoridades.get("actualizado") or "2026-10-12"
    mapa_aut_fuente = {
        "Corte de Justicia": ("SAL-JUD-PJ", "REC-SAL-JUD-AUT", "Poder Judicial de la Provincia de Salta"),
        "Senado": ("SAL-LEG-SEN", "REC-SAL-SEN-AUTORIDADES", "Cámara de Senadores de la Provincia de Salta"),
        "Diputados": ("SAL-LEG-DIP", "REC-SAL-DIP-NOMINA", "Cámara de Diputados de la Provincia de Salta"),
    }
    docs_aut_creados = set()
    for idx_a, aut_item in enumerate(autoridades.get("autoridades", [])[:6], 1):
        cam = aut_item.get("camara")
        if cam not in mapa_aut_fuente:
            continue
        fid_a, rid_a, org_a = mapa_aut_fuente[cam]
        did_a = f"DOC-AUT-{fid_a}"
        rep_a = f"REP-AUT-{fid_a}-HTML"
        if did_a not in docs_aut_creados:
            docs_aut_creados.add(did_a)
            registrar_documento(
                store,
                documento_id=did_a,
                fuente_id=fid_a,
                recurso_id=rid_a,
                titulo=f"Nómina oficial de autoridades — {org_a}",
                tipo_documental="Nómina de autoridades",
                url_original=aut_item["fuente"],
                organismo_emisor=org_a,
                fecha_publicacion=None,
                fecha_documento=None,
                fecha_incorporacion=aut_item.get("fecha") or fecha_aut,
                formato="html",
                identificador_externo=f"autoridades:{cam}",
                hash_sha256=None,
                estado_disponibilidad="disponible",
                metadatos={"origen_archivo": "data/autoridades.json"},
            )
            registrar_representacion(
                store,
                representacion_id=rep_a,
                documento_id=did_a,
                tipo_representacion="html",
                formato="html",
                ubicacion_o_referencia=aut_item["fuente"],
                fecha_generacion=aut_item.get("fecha") or fecha_aut,
                metodo_extraccion="consulta_nomina_institucional",
                estado_procesamiento="ok",
                es_original=True,
            )
        oid_a = f"OBS-AUT-{idx_a:03d}"
        aid_a = f"ASSERT-AUT-{idx_a:03d}"
        eid_a = f"EV-AUT-{idx_a:03d}"
        dec_a = f"DEC-AUT-{idx_a:03d}"
        obs_fecha = aut_item.get("fecha") or fecha_aut
        registrar_observacion(
            store,
            observacion_id=oid_a,
            fuente_id=fid_a,
            recurso_id=rid_a,
            documento_id=did_a,
            representacion_id=rep_a,
            que_se_observo=f"{aut_item['nombre']} figura como {aut_item['cargo']} en {cam}.",
            de_donde_se_obtuvo=f"data/autoridades.json -> autoridades[{idx_a - 1}]",
            fecha_observacion=obs_fecha,
            fecha_publicacion_documento=None,
            procedimiento="lectura_autoridades_json",
            limitaciones="Página institucional sin fecha de publicación explícita.",
            fuentes_index=indice,
        )
        registrar_afirmacion(
            store,
            afirmacion_id=aid_a,
            entidad_o_sujeto=aut_item["id"],
            tipo_afirmacion="cargo_autoridad",
            contenido_afirmacion=f"{aut_item['nombre']} ocupa el cargo de {aut_item['cargo']} ({cam}).",
            origen_tipo="observacion_directa",
            estado_canonico="ninguno",
            estado_epistemico="pendiente",
            es_proyeccion_derivada=True,
        )
        registrar_evidencia(
            store,
            evidencia_id=eid_a,
            observacion_id=oid_a,
            afirmacion_id=aid_a,
            caracter="respaldo",
            cita_o_referencia_textual=f"{aut_item['cargo']}: {aut_item['nombre']}",
            es_cita_textual=False,
            tipo_referencia="tabla",
            ubicacion_precisa={"archivo": "data/autoridades.json", "indice": idx_a - 1, "camara": cam},
            nivel_precision="seccional",
        )
        registrar_decision(
            store,
            decision_id=dec_a,
            afirmacion_id=aid_a,
            estado_canonico_resultante="vigente",
            estado_epistemico_resultante="aceptada",
            vigente_desde=obs_fecha,
            vigente_hasta=None,
            evidencia_ids=[eid_a],
            fecha_decision=obs_fecha,
            motivo=f"Confirmado en nómina institucional oficial de fuente clase A ({fid_a}).",
            responsable_o_regla="validacion_nomina_oficial_clase_A",
        )

    # 7. Ruta con INFERENCE: Censo 2022 de Salta (data/censo_salta.json)
    prov_censo = censo.get("provincia") or {}
    if prov_censo.get("poblacion") and prov_censo.get("poblacion2010"):
        doc_cs_id = "DOC-CENSO-SALTA-2022"
        hash_cs = sha256_archivo_local("data/censo_salta.json", raiz=raiz)
        registrar_documento(
            store,
            documento_id=doc_cs_id,
            fuente_id="NAC-EST-INDEC",
            recurso_id="REC-NAC-INDEC-CENSO-SALTA",
            titulo=censo.get("fuente") or "INDEC Censo 2022 — Provincia de Salta",
            tipo_documental="Cuadro estadístico definitivo",
            url_original=censo.get("enlace"),
            organismo_emisor="INDEC",
            fecha_publicacion="2023-11-21",
            fecha_documento="2023-11-21",
            fecha_incorporacion="2026-10-01",
            formato="json",
            identificador_externo="censo_salta:provincia",
            hash_sha256=hash_cs,
            estado_disponibilidad="disponible",
            metadatos={"origen_archivo": "data/censo_salta.json"},
        )
        registrar_representacion(
            store,
            representacion_id="REP-CENSO-SALTA-JSON",
            documento_id=doc_cs_id,
            tipo_representacion="json",
            formato="json",
            ubicacion_o_referencia="data/censo_salta.json",
            fecha_generacion="2026-10-01",
            hash_sha256=hash_cs,
            metodo_extraccion="archivo_estructurado_local",
            estado_procesamiento="ok",
            es_original=False,
            advertencias_extraccion=["Archivo local derivativo que incluye porcentajes calculados por NEWAR desde conteos INDEC."],
            raiz=raiz,
        )
        registrar_observacion(
            store,
            observacion_id="OBS-CENSO-SALTA-CONTEOS",
            fuente_id="NAC-EST-INDEC",
            recurso_id="REC-NAC-INDEC-CENSO-SALTA",
            documento_id=doc_cs_id,
            representacion_id="REP-CENSO-SALTA-JSON",
            que_se_observo=(
                f"Conteos definitivos INDEC para Salta: población 2022={prov_censo['poblacion']}, "
                f"población 2010={prov_censo['poblacion2010']}, variación reportada={prov_censo.get('variacion')}%."
            ),
            de_donde_se_obtuvo="data/censo_salta.json -> provincia",
            fecha_observacion="2026-10-01",
            fecha_publicacion_documento="2023-11-21",
            procedimiento="lectura_conteos_censales_indec",
            limitaciones=censo.get("nota"),
            fuentes_index=indice,
        )
        # Afirmación base observada vs Afirmación inferida
        registrar_afirmacion(
            store,
            afirmacion_id="ASSERT-SALTA-VARIACION-INTERCENSAL-2022",
            entidad_o_sujeto="provincia-salta",
            tipo_afirmacion="indicador_demografico_inferido",
            contenido_afirmacion=(
                f"La población censada de Salta aumentó {prov_censo['variacion']}% entre 2010 "
                f"({prov_censo['poblacion2010']}) y 2022 ({prov_censo['poblacion']})."
            ),
            origen_tipo="inferencia",
            estado_canonico="ninguno",
            estado_epistemico="pendiente",
            es_proyeccion_derivada=True,
        )
        registrar_evidencia(
            store,
            evidencia_id="EV-CENSO-SALTA-CONTEOS",
            observacion_id="OBS-CENSO-SALTA-CONTEOS",
            afirmacion_id="ASSERT-SALTA-VARIACION-INTERCENSAL-2022",
            caracter="respaldo",
            cita_o_referencia_textual=f"poblacion={prov_censo['poblacion']}, poblacion2010={prov_censo['poblacion2010']}",
            es_cita_textual=False,
            tipo_referencia="tabla",
            ubicacion_precisa={"archivo": "data/censo_salta.json", "seccion": "provincia", "campos": ["poblacion", "poblacion2010"]},
            nivel_precision="exacta",
        )
        registrar_inferencia(
            store,
            inferencia_id="INF-CENSO-SALTA-VAR-2010-2022",
            observacion_ids=["OBS-CENSO-SALTA-CONTEOS"],
            evidencia_ids=["EV-CENSO-SALTA-CONTEOS"],
            afirmacion_id="ASSERT-SALTA-VARIACION-INTERCENSAL-2022",
            regla_o_criterio="((poblacion_2022 - poblacion_2010) / poblacion_2010) * 100 redondeado a 1 decimal",
            descripcion="Cálculo determinista sobre conteos censales definitivos INDEC según nota metodológica de censo_salta.json.",
            fecha_inferencia="2026-10-01",
        )
        registrar_decision(
            store,
            decision_id="DEC-CENSO-SALTA-VAR-001",
            afirmacion_id="ASSERT-SALTA-VARIACION-INTERCENSAL-2022",
            estado_canonico_resultante="vigente",
            estado_epistemico_resultante="aceptada",
            vigente_desde="2023-11-21",
            vigente_hasta=None,
            evidencia_ids=["EV-CENSO-SALTA-CONTEOS"],
            fecha_decision="2026-10-01",
            motivo="Inferencia aritmética verificable sobre conteos definitivos de fuente oficial B (INDEC).",
            responsable_o_regla="regla_derivacion_estadistica_indec",
        )

    # 8. Caso real documentado en `data/provincias_ar.json`:
    #    - Portal censo.gob.ar bloqueado para acceso automático (documento inaccesible)
    #    - Contradicción preservada entre dato definitivo INDEC (1.441.351, B) y dato provisorio en Wikipedia (1.440.672, D)
    if provincias.get("verificado_contra"):
        registrar_documento(
            store,
            documento_id="DOC-CENSO-PORTAL-BLOQUEADO",
            fuente_id="NAC-EST-INDEC",
            recurso_id="REC-NAC-INDEC-CENSO-PORTAL",
            titulo="Portal Censo Nacional 2022 (cuadro de cotejo opcional)",
            tipo_documental="Portal estadístico",
            url_original="https://censo.gob.ar/",
            organismo_emisor="INDEC",
            fecha_publicacion=None,
            fecha_documento=None,
            fecha_incorporacion="2026-10-15",
            formato="html",
            identificador_externo="provincias_ar:censo.gob.ar",
            hash_sha256=None,
            estado_disponibilidad="bloqueado_o_inaccesible",
            metadatos={"nota": "Bloquea accesos automáticos según provincias_ar.verificado_contra"},
        )
        registrar_representacion(
            store,
            representacion_id="REP-CENSO-PORTAL-ERR",
            documento_id="DOC-CENSO-PORTAL-BLOQUEADO",
            tipo_representacion="html",
            formato="html",
            ubicacion_o_referencia="https://censo.gob.ar/",
            fecha_generacion="2026-10-15",
            metodo_extraccion="intento_consulta_automatizada",
            estado_procesamiento="inaccesible",
            advertencias_extraccion=["No se pudo abrir censo.gob.ar (bloquea accesos automáticos)."],
            es_original=True,
        )
        registrar_observacion(
            store,
            observacion_id="OBS-CENSO-PORTAL-INACCESIBLE",
            fuente_id="NAC-EST-INDEC",
            recurso_id="REC-NAC-INDEC-CENSO-PORTAL",
            documento_id="DOC-CENSO-PORTAL-BLOQUEADO",
            representacion_id="REP-CENSO-PORTAL-ERR",
            que_se_observo="El portal censo.gob.ar bloqueó el acceso automatizado durante la verificación de provincias_ar.json.",
            de_donde_se_obtuvo="data/provincias_ar.json -> verificado_contra",
            fecha_observacion="2026-10-15",
            fecha_publicacion_documento=None,
            procedimiento="registro_falla_acceso",
            limitaciones="No habilita verificación ni afirmación aceptada por sí solo.",
            fuentes_index=indice,
        )

        # Contraste real: cifra definitiva (1.441.351) vs cifra provisoria en Wikipedia (1.440.672, fuente D)
        registrar_documento(
            store,
            documento_id="DOC-WIKI-CENSO-PROVISORIO-SALTA",
            fuente_id="SEC-COL-WIKIPEDIA",
            recurso_id=None,
            titulo="Tabla comparativa en Wikipedia con valor provisorio de Salta (1.440.672)",
            tipo_documental="Artículo enciclopédico colaborativo",
            url_original="https://es.wikipedia.org/",
            organismo_emisor="Wikipedia (fuente secundaria)",
            fecha_publicacion=None,
            fecha_documento=None,
            fecha_incorporacion="2026-10-15",
            formato="html",
            identificador_externo="provincias_ar:verificado_contra:wikipedia_salta_provisorio",
            hash_sha256=None,
            estado_disponibilidad="disponible",
            metadatos={"origen_archivo": "data/provincias_ar.json"},
        )
        registrar_representacion(
            store,
            representacion_id="REP-WIKI-CENSO-SALTA",
            documento_id="DOC-WIKI-CENSO-PROVISORIO-SALTA",
            tipo_representacion="fragmento_web",
            formato="text/plain",
            ubicacion_o_referencia="data/provincias_ar.json",
            fecha_generacion="2026-10-15",
            metodo_extraccion="nota_cotejo_provincias_ar",
            estado_procesamiento="ok",
            advertencias_extraccion=["Fuente secundaria clase D con valor provisorio no definitivo."],
            es_original=False,
        )
        registrar_observacion(
            store,
            observacion_id="OBS-WIKI-SALTA-PROVISORIO",
            fuente_id="SEC-COL-WIKIPEDIA",
            documento_id="DOC-WIKI-CENSO-PROVISORIO-SALTA",
            representacion_id="REP-WIKI-CENSO-SALTA",
            que_se_observo="Tabla de Wikipedia reporta 1.440.672 habitantes para Salta (valor provisorio previo a resultados definitivos).",
            de_donde_se_obtuvo="data/provincias_ar.json -> verificado_contra (punto 2)",
            fecha_observacion="2026-10-15",
            fecha_publicacion_documento=None,
            procedimiento="cotejo_documental",
            limitaciones="Fuente colaborativa secundaria (nivel D); no se eleva a fuente primaria.",
            fuentes_index=indice,
        )
        registrar_afirmacion(
            store,
            afirmacion_id="ASSERT-SALTA-POBLACION-2022-DEFINITIVA",
            entidad_o_sujeto="provincia-salta",
            tipo_afirmacion="dato_demografico_oficial",
            contenido_afirmacion="La población censada definitiva de la Provincia de Salta en el Censo 2022 es de 1.441.351 personas.",
            origen_tipo="observacion_directa",
            estado_canonico="ninguno",
            estado_epistemico="pendiente",
            es_proyeccion_derivada=True,
        )
        registrar_evidencia(
            store,
            evidencia_id="EV-SALTA-POB-DEFINITIVA-B",
            observacion_id="OBS-CENSO-SALTA-CONTEOS",
            afirmacion_id="ASSERT-SALTA-POBLACION-2022-DEFINITIVA",
            caracter="respaldo",
            cita_o_referencia_textual="Salta (1.441.351) en resultados definitivos INDEC / censo_salta.json",
            es_cita_textual=False,
            tipo_referencia="tabla",
            ubicacion_precisa={"archivo": "data/provincias_ar.json", "campo": "provincias[Salta].poblacion"},
            nivel_precision="exacta",
        )
        registrar_evidencia(
            store,
            evidencia_id="EV-SALTA-POB-PROVISORIA-D",
            observacion_id="OBS-WIKI-SALTA-PROVISORIO",
            afirmacion_id="ASSERT-SALTA-POBLACION-2022-DEFINITIVA",
            caracter="contradiccion",
            cita_o_referencia_textual="esa tabla trae 1.440.672 para Salta, que es el valor provisorio.",
            es_cita_textual=False,
            tipo_referencia="resumen_derivado",
            ubicacion_precisa={"archivo": "data/provincias_ar.json", "campo": "verificado_contra"},
            nivel_precision="seccional",
        )
        registrar_decision(
            store,
            decision_id="DEC-SALTA-POB-001",
            afirmacion_id="ASSERT-SALTA-POBLACION-2022-DEFINITIVA",
            estado_canonico_resultante="ninguno",
            estado_epistemico_resultante="en_conflicto",
            vigente_desde=None,
            vigente_hasta=None,
            evidencia_ids=["EV-SALTA-POB-DEFINITIVA-B", "EV-SALTA-POB-PROVISORIA-D"],
            fecha_decision="2026-10-15",
            motivo="Se registra discrepancia entre valor definitivo (1.441.351) y valor provisorio listado en fuente D (1.440.672).",
            responsable_o_regla="deteccion_discrepancia_censal",
        )
        registrar_decision(
            store,
            decision_id="DEC-SALTA-POB-002",
            afirmacion_id="ASSERT-SALTA-POBLACION-2022-DEFINITIVA",
            estado_canonico_resultante="vigente",
            estado_epistemico_resultante="aceptada",
            vigente_desde="2023-11-21",
            vigente_hasta=None,
            evidencia_ids=["EV-SALTA-POB-DEFINITIVA-B"],
            fecha_decision="2026-10-15",
            motivo="Se resuelve a favor de resultados definitivos INDEC (clase B) conservando la contradicción provisoria de fuente D en el historial.",
            responsable_o_regla="jerarquia_epistemologica_B_sobre_D_provisorio",
        )

    _recalcular_estadisticas(store)
    return store


def guardar_trazabilidad(store, raiz=RAIZ_POR_DEFECTO):
    ruta_salida = os.path.join(raiz, "data", "trazabilidad_documental.json")
    ruta_tmp = ruta_salida + ".tmp"
    with open(ruta_tmp, "w", encoding="utf-8") as fh:
        json.dump(store, fh, ensure_ascii=False, indent=2, sort_keys=False)
        fh.write("\n")
    os.replace(ruta_tmp, ruta_salida)
    return ruta_salida


def cargar_trazabilidad(raiz=RAIZ_POR_DEFECTO):
    return _cargar_json(os.path.join(raiz, "data", "trazabilidad_documental.json"))


def generar_y_validar(raiz=RAIZ_POR_DEFECTO, guardar=True):
    indice = fidx.cargar_indice(raiz=raiz)
    store = construir_trazabilidad_desde_repo(raiz=raiz)
    res_val = validar_trazabilidad(store, fuentes_index=indice, raiz=raiz)
    if not res_val["valido"]:
        raise ValueError("Error al validar trazabilidad generada:\n" + "\n".join(res_val["errores"]))
    if guardar:
        guardar_trazabilidad(store, raiz=raiz)
    return store, res_val


def main(argv=None):
    ap = argparse.ArgumentParser(description="Motor y validador de Trazabilidad Documental de NEWAR (Etapa 4/10)")
    ap.add_argument("--raiz", default=RAIZ_POR_DEFECTO, help="Ruta raíz del repositorio NEWAR")
    sub = ap.add_subparsers(dest="comando", required=True)

    sub.add_parser("generar", help="Genera data/trazabilidad_documental.json desde archivos reales")
    sub.add_parser("verificar", help="Valida data/trazabilidad_documental.json y su determinismo")
    sub.add_parser("estadisticas", help="Muestra estadísticas resumidas del almacenamiento documental")
    rec_p = sub.add_parser("reconstruir", help="Reconstruye el recorrido completo de una afirmación")
    rec_p.add_argument("afirmacion_id", help="ID de la afirmación a reconstruir")

    args = ap.parse_args(argv)
    raiz = os.path.abspath(args.raiz)

    if args.comando == "generar":
        store, res = generar_y_validar(raiz=raiz, guardar=True)
        print(
            f"Generado data/trazabilidad_documental.json: {res['resumen']['total_documents']} documentos, "
            f"{res['resumen']['total_representations']} representaciones, "
            f"{res['resumen']['total_observations']} observaciones, "
            f"{res['resumen']['total_evidences']} evidencias, "
            f"{res['resumen']['total_assertions']} afirmaciones, "
            f"{res['resumen']['total_decisions']} decisiones."
        )
        return 0

    if args.comando == "verificar":
        indice = fidx.cargar_indice(raiz=raiz)
        actual = cargar_trazabilidad(raiz=raiz)
        res = validar_trazabilidad(actual, fuentes_index=indice, raiz=raiz)
        esperado = construir_trazabilidad_desde_repo(raiz=raiz)
        sha_actual = fidx.sha256_canonico(actual)
        sha_esp = fidx.sha256_canonico(esperado)
        if not res["valido"]:
            for e in res["errores"]:
                print("ERROR:", e)
            return 1
        if sha_actual != sha_esp:
            print("ERROR: data/trazabilidad_documental.json difiere de la generación determinista.")
            return 1
        print(f"OK — Trazabilidad documental válida y determinista (sha256={sha_actual[:16]}...).")
        return 0

    if args.comando == "estadisticas":
        actual = cargar_trazabilidad(raiz=raiz)
        print(json.dumps(actual.get("estadisticas", {}), ensure_ascii=False, indent=2))
        return 0

    if args.comando == "reconstruir":
        indice = fidx.cargar_indice(raiz=raiz)
        actual = cargar_trazabilidad(raiz=raiz)
        rec = reconstruir_recorrido(actual, args.afirmacion_id, fuentes_index=indice)
        if rec is None:
            print(f"No existe la afirmación: {args.afirmacion_id}")
            return 1
        print(json.dumps(rec, ensure_ascii=False, indent=2))
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())
