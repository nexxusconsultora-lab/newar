#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validador estructural, referencial, epistemológico y de duplicados para el Registro Maestro de Fuentes de NEWAR (Etapa 2/10).

Solo utiliza librería estándar de Python. No realiza peticiones de red ni modifica archivos del repositorio.

Uso:
    python3 scripts/validar_fuentes_registro.py
    python3 scripts/validar_fuentes_registro.py --raiz /ruta/al/repo --json
"""
import argparse
import json
import os
import re
import sys
from collections import defaultdict
from urllib.parse import urlparse, urlunparse

RAIZ_POR_DEFECTO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

RX_SEMVER = re.compile(r"^\d+\.\d+\.\d+$")
RX_FECHA = re.compile(r"^\d{4}-\d{2}-\d{2}$")
RX_FUENTE_ID = re.compile(r"^[A-Z0-9]+(-[A-Z0-9]+)+$")
RX_RECURSO_ID = re.compile(r"^REC-[A-Z0-9-]+$")
RX_URL = re.compile(r"^https?://.+")
RX_HTML_O_JS = re.compile(
    r"<\s*/?\s*(?:script|iframe|object|embed|link|meta|base|form|style)\b|javascript\s*:|vbscript\s*:|on\w+\s*=",
    re.I,
)
DOMINIOS_SECUNDARIOS_PROHIBIDOS_AB = (
    "wikipedia.org",
    "eltribuno.com",
    "ellitoral.com",
    "news.google.com",
    "ucasal.edu.ar",
)
PREFIJOS_SECUNDARIOS_PROHIBIDOS_AB = (
    "https://github.com/mgaitan/",
)

ARCHIVOS_OPERATIVOS_COMPAT = [
    "data/fuentes_oficiales.json",
    "data/fuentes_orden_del_dia.json",
    "data/poderes.json",
    "data/judicial.json",
    "data/elecciones.json",
    "data/indec_salta.json",
    "data/censo_salta.json",
    "data/provincias_ar.json",
    "data/resoluciones.json",
    "data/fisico_salta.json",
    "data/fisico_argentina.json",
    "data/politicians.json",
    "data/autoridades.json",
    "data/canales_envivo.json",
]

ARCHIVOS_FUENTES_INSTITUCIONALES_AUDIT = [
    "data/fuentes_oficiales.json",
    "data/fuentes_orden_del_dia.json",
    "data/poderes.json",
    "data/indec_salta.json",
    "data/censo_salta.json",
    "data/provincias_ar.json",
    "data/judicial.json",
]


def normalizar_url(url):
    """Normaliza una URL HTTP(S) para comparación canónica y detección de duplicados."""
    if not url or not isinstance(url, str):
        return None
    bruta = url.strip()
    if not bruta:
        return None
    p = urlparse(bruta)
    if p.scheme not in ("http", "https") or not p.netloc:
        return None
    host = p.netloc.lower()
    if host.startswith("www."):
        host = host[4:]
    path = p.path or "/"
    return urlunparse(("https", host, path, "", p.query, ""))


def host_base(url):
    """Extrae el hostname normalizado (sin www.) de una URL."""
    if not url or not isinstance(url, str):
        return ""
    h = urlparse(url.strip()).netloc.lower()
    if h.startswith("www."):
        h = h[4:]
    return h


def cargar_json(ruta):
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def _es_no_vacio(valor):
    return isinstance(valor, str) and len(valor.strip()) > 0


def _revisar_seguridad_nodo(nodo, ruta, errores):
    if isinstance(nodo, dict):
        for k, v in nodo.items():
            if k in ("__proto__", "constructor", "prototype"):
                errores.append(f"Seguridad: clave prohibida {k!r} en {ruta}")
            _revisar_seguridad_nodo(v, f"{ruta}/{k}", errores)
    elif isinstance(nodo, list):
        for idx, item in enumerate(nodo):
            _revisar_seguridad_nodo(item, f"{ruta}[{idx}]", errores)
    elif isinstance(nodo, str):
        if RX_HTML_O_JS.search(nodo):
            errores.append(f"Seguridad: posible HTML/script embebido en {ruta}")
        if "https://..." in nodo and "hallazgos" not in ruta and "observaciones" not in ruta:
            errores.append(f"Dato inválido: placeholder 'https://...' encontrado en {ruta}")


def validar_esquema_y_registro(reg, schema):
    """Valida el registro contra la estructura y enumeraciones definidas en fuentes_registro.schema.json."""
    errores = []
    avisos = []

    if not isinstance(reg, dict):
        return ["El registro maestro debe ser un objeto JSON."], avisos

    for campo in schema.get("required", []):
        if campo not in reg:
            errores.append(f"Falta campo raíz obligatorio: {campo}")

    if not RX_SEMVER.match(str(reg.get("version", ""))):
        errores.append("Campo 'version' debe cumplir formato semver (X.Y.Z).")
    if not _es_no_vacio(reg.get("etapa")):
        errores.append("Campo 'etapa' debe ser una cadena no vacía.")
    if not RX_FECHA.match(str(reg.get("actualizado", ""))):
        errores.append("Campo 'actualizado' debe cumplir formato YYYY-MM-DD.")

    criterios = reg.get("criterios_confiabilidad")
    if not isinstance(criterios, dict):
        errores.append("Campo 'criterios_confiabilidad' debe ser un objeto.")
    else:
        for nivel in ("A", "B", "C", "D"):
            if not _es_no_vacio(criterios.get(nivel)):
                errores.append(f"Falta descripción para criterio de confiabilidad {nivel!r}.")

    def_fuente = schema["$defs"]["fuente"]
    req_fuente = def_fuente["required"]
    props_fuente = def_fuente["properties"]
    enum_formatos = set(props_fuente["formato"]["items"]["enum"])
    enum_disp = set(props_fuente["disponibilidad"]["enum"])
    enum_conf = set(props_fuente["confiabilidad_documental"]["enum"])
    enum_tipo_acc = set(props_fuente["tipo_acceso"]["enum"])
    enum_auth = set(props_fuente["autenticacion"]["enum"])
    enum_robots = set(props_fuente["respeta_robots"]["enum"])
    enum_estado = set(props_fuente["estado_verificacion"]["enum"])
    enum_origen = set(props_fuente["origen_registro"]["enum"])

    fuentes = reg.get("fuentes")
    if not isinstance(fuentes, list) or len(fuentes) == 0:
        errores.append("Campo 'fuentes' debe ser una lista no vacía.")
        fuentes = []

    for i, f in enumerate(fuentes):
        pref = f"fuentes[{i}]"
        if not isinstance(f, dict):
            errores.append(f"{pref}: debe ser un objeto.")
            continue
        fid = f.get("fuente_id", pref)
        for campo in req_fuente:
            if campo not in f:
                errores.append(f"{fid}: falta campo obligatorio {campo!r}.")

        if not isinstance(f.get("fuente_id"), str) or not RX_FUENTE_ID.match(f["fuente_id"]):
            errores.append(f"{fid}: 'fuente_id' inválido (esperado ^[A-Z0-9]+(-[A-Z0-9]+)+$).")

        for texto_req in ("nombre_oficial", "organismo_responsable", "jurisdiccion", "categoria_tematica", "contenido", "alcance_geografico"):
            if not _es_no_vacio(f.get(texto_req)):
                errores.append(f"{fid}: {texto_req!r} debe ser texto no vacío.")

        if not isinstance(f.get("idioma"), str) or len(f["idioma"].strip()) < 2:
            errores.append(f"{fid}: 'idioma' inválido.")
        if not isinstance(f.get("observaciones_limitaciones"), str):
            errores.append(f"{fid}: 'observaciones_limitaciones' debe ser string.")

        for campo_url in ("url_original", "url_canonica"):
            val = f.get(campo_url)
            if val is not None and (not isinstance(val, str) or not RX_URL.match(val)):
                errores.append(f"{fid}: {campo_url!r} inválida ({val!r}).")

        if f.get("url_original") and f.get("url_canonica"):
            norm = normalizar_url(f["url_original"])
            if norm != f["url_canonica"]:
                errores.append(f"{fid}: 'url_canonica' ({f['url_canonica']}) no coincide con normalización ({norm}).")

        fmts = f.get("formato")
        if not isinstance(fmts, list) or any(x not in enum_formatos for x in fmts):
            errores.append(f"{fid}: 'formato' contiene valores inválidos ({fmts!r}).")

        for lista_str in ("modulo_destino", "temas"):
            arr = f.get(lista_str)
            if not isinstance(arr, list) or any(not _es_no_vacio(x) for x in arr):
                errores.append(f"{fid}: {lista_str!r} debe ser una lista de cadenas no vacías.")

        eps = f.get("endpoints")
        if not isinstance(eps, list) or any(not isinstance(x, str) or not RX_URL.match(x) for x in eps):
            errores.append(f"{fid}: 'endpoints' debe ser lista de URLs http(s) válidas.")

        if f.get("disponibilidad") not in enum_disp:
            errores.append(f"{fid}: 'disponibilidad' inválida ({f.get('disponibilidad')!r}).")
        if f.get("confiabilidad_documental") not in enum_conf:
            errores.append(f"{fid}: 'confiabilidad_documental' inválida ({f.get('confiabilidad_documental')!r}).")
        if f.get("tipo_acceso") not in enum_tipo_acc:
            errores.append(f"{fid}: 'tipo_acceso' inválido ({f.get('tipo_acceso')!r}).")
        if f.get("autenticacion") not in enum_auth:
            errores.append(f"{fid}: 'autenticacion' inválida ({f.get('autenticacion')!r}).")
        if f.get("respeta_robots") not in enum_robots:
            errores.append(f"{fid}: 'respeta_robots' inválido ({f.get('respeta_robots')!r}).")
        if f.get("estado_verificacion") not in enum_estado:
            errores.append(f"{fid}: 'estado_verificacion' inválido ({f.get('estado_verificacion')!r}).")
        if f.get("origen_registro") not in enum_origen:
            errores.append(f"{fid}: 'origen_registro' inválido ({f.get('origen_registro')!r}).")

        uv = f.get("ultima_verificacion")
        if uv is not None and (not isinstance(uv, str) or not RX_FECHA.match(uv)):
            errores.append(f"{fid}: 'ultima_verificacion' inválida ({uv!r}).")
        for fecha_req in ("fecha_alta", "fecha_ultima_revision"):
            val_f = f.get(fecha_req)
            if not isinstance(val_f, str) or not RX_FECHA.match(val_f):
                errores.append(f"{fid}: {fecha_req!r} debe cumplir formato YYYY-MM-DD ({val_f!r}).")

        if f.get("frecuencia_actualizacion") is not None and not isinstance(f.get("frecuencia_actualizacion"), str):
            errores.append(f"{fid}: 'frecuencia_actualizacion' debe ser string o null.")
        if f.get("condiciones_licencia") is not None and not isinstance(f.get("condiciones_licencia"), str):
            errores.append(f"{fid}: 'condiciones_licencia' debe ser string o null.")

    def_recurso = schema["$defs"]["recurso"]
    req_rec = def_recurso["required"]
    props_rec = def_recurso["properties"]
    enum_tipo_rec = set(props_rec["tipo_recurso"]["enum"])
    enum_met_rec = set(props_rec["metodo_acceso"]["enum"])
    enum_est_rec = set(props_rec["estado_verificacion"]["enum"])

    recursos = reg.get("recursos")
    if not isinstance(recursos, list):
        errores.append("Campo 'recursos' debe ser una lista.")
        recursos = []

    for i, r in enumerate(recursos):
        pref = f"recursos[{i}]"
        if not isinstance(r, dict):
            errores.append(f"{pref}: debe ser un objeto.")
            continue
        rid = r.get("recurso_id", pref)
        for campo in req_rec:
            if campo not in r:
                errores.append(f"{rid}: falta campo obligatorio {campo!r}.")
        if not isinstance(r.get("recurso_id"), str) or not RX_RECURSO_ID.match(r["recurso_id"]):
            errores.append(f"{rid}: 'recurso_id' inválido.")
        if not isinstance(r.get("fuente_id"), str) or not RX_FUENTE_ID.match(r["fuente_id"]):
            errores.append(f"{rid}: 'fuente_id' inválido.")
        if not _es_no_vacio(r.get("nombre")):
            errores.append(f"{rid}: 'nombre' vacío.")
        if not isinstance(r.get("url"), str) or not RX_URL.match(r["url"]):
            errores.append(f"{rid}: 'url' inválida ({r.get('url')!r}).")
        if r.get("tipo_recurso") not in enum_tipo_rec:
            errores.append(f"{rid}: 'tipo_recurso' inválido ({r.get('tipo_recurso')!r}).")
        if not _es_no_vacio(r.get("contenido")):
            errores.append(f"{rid}: 'contenido' vacío.")
        if r.get("metodo_acceso") not in enum_met_rec:
            errores.append(f"{rid}: 'metodo_acceso' inválido ({r.get('metodo_acceso')!r}).")
        if r.get("estado_verificacion") not in enum_est_rec:
            errores.append(f"{rid}: 'estado_verificacion' inválido ({r.get('estado_verificacion')!r}).")
        uv_r = r.get("ultima_verificacion")
        if uv_r is not None and (not isinstance(uv_r, str) or not RX_FECHA.match(uv_r)):
            errores.append(f"{rid}: 'ultima_verificacion' inválida ({uv_r!r}).")
        if not isinstance(r.get("observaciones"), str):
            errores.append(f"{rid}: 'observaciones' debe ser string.")

    cob = reg.get("cobertura_municipal_salta")
    if not isinstance(cob, dict):
        errores.append("Falta objeto 'cobertura_municipal_salta'.")
    else:
        if cob.get("total_municipios_provincia") != 60:
            errores.append("cobertura_municipal_salta.total_municipios_provincia debe ser 60.")
        enum_mun = set(schema["properties"]["cobertura_municipal_salta"]["properties"]["municipios_registrados"]["items"]["properties"]["estado_digital"]["enum"])
        for i, m in enumerate(cob.get("municipios_registrados", [])):
            if not _es_no_vacio(m.get("municipio")) or not _es_no_vacio(m.get("departamento")):
                errores.append(f"cobertura_municipal_salta[{i}]: falta municipio o departamento.")
            if m.get("estado_digital") not in enum_mun:
                errores.append(f"cobertura_municipal_salta[{i}]: estado_digital inválido ({m.get('estado_digital')!r}).")

    enum_hall = set(schema["properties"]["hallazgos_y_duplicados"]["items"]["properties"]["tipo"]["enum"])
    for i, h in enumerate(reg.get("hallazgos_y_duplicados", [])):
        hid = h.get("hallazgo_id", f"hallazgos[{i}]")
        for req in ("hallazgo_id", "tipo", "archivos_afectados", "descripcion", "accion_recomendada"):
            if req not in h:
                errores.append(f"{hid}: falta campo {req!r}.")
        if h.get("tipo") not in enum_hall:
            errores.append(f"{hid}: tipo de hallazgo inválido ({h.get('tipo')!r}).")

    _revisar_seguridad_nodo(reg, "$", errores)
    return errores, avisos


def validar_integridad_referencial(reg):
    """Comprueba unicidad de IDs y que todas las referencias entre secciones existan."""
    errores = []
    fuente_ids = set()
    for f in reg.get("fuentes", []):
        fid = f.get("fuente_id")
        if fid in fuente_ids:
            errores.append(f"ID duplicado en fuentes: {fid}")
        fuente_ids.add(fid)

    recurso_ids = set()
    for r in reg.get("recursos", []):
        rid = r.get("recurso_id")
        if rid in recurso_ids:
            errores.append(f"ID duplicado en recursos: {rid}")
        recurso_ids.add(rid)
        if r.get("fuente_id") not in fuente_ids:
            errores.append(f"Recurso {rid} apunta a fuente_id inexistente: {r.get('fuente_id')}")

    for m in reg.get("cobertura_municipal_salta", {}).get("municipios_registrados", []):
        for campo in ("fuente_id", "hcd_fuente_id"):
            ref = m.get(campo)
            if ref is not None and ref not in fuente_ids:
                errores.append(f"Municipio {m.get('municipio')!r} tiene {campo}={ref!r} inexistente en fuentes.")

    hallazgo_ids = set()
    for h in reg.get("hallazgos_y_duplicados", []):
        hid = h.get("hallazgo_id")
        if hid in hallazgo_ids:
            errores.append(f"ID duplicado en hallazgos_y_duplicados: {hid}")
        hallazgo_ids.add(hid)
        for ref in h.get("fuentes_relacionadas", []):
            if ref not in fuente_ids:
                errores.append(f"Hallazgo {hid} referencia fuente_id inexistente: {ref}")

    return errores


def validar_coherencia_epistemologica(reg):
    """Verifica reglas de confiabilidad documental, URLs HTTP inseguras y consistencia de acceso."""
    errores = []
    avisos = []
    for f in reg.get("fuentes", []):
        fid = f.get("fuente_id")
        conf = f.get("confiabilidad_documental")
        u_orig = (f.get("url_original") or "").lower()
        u_can = (f.get("url_canonica") or "").lower()
        host = host_base(u_orig)

        if any(host == d or host.endswith("." + d) for d in DOMINIOS_SECUNDARIOS_PROHIBIDOS_AB) or any(
            u_orig.startswith(p) or u_can.startswith(p) for p in PREFIJOS_SECUNDARIOS_PROHIBIDOS_AB
        ):
            if conf in ("A", "B"):
                errores.append(f"{fid}: fuente secundaria/periodística/privada ({host}) no puede tener confiabilidad {conf}.")

        if u_orig.startswith("http://") and conf in ("A", "B") and f.get("estado_verificacion") == "verificada":
            errores.append(f"{fid}: enlace http:// sin TLS no puede marcarse como verificada con nivel {conf}.")

        if f.get("disponibilidad") in ("bloqueada_403", "timeout") and f.get("respeta_robots") == "verificado_permitido":
            avisos.append(f"{fid}: disponibilidad={f.get('disponibilidad')} con respeta_robots=verificado_permitido; revisar situación.")

        if f.get("tipo_acceso") == "api_rest" and not f.get("endpoints") and f.get("estado_verificacion") == "verificada":
            avisos.append(f"{fid}: marcada api_rest y verificada pero sin endpoints listados.")

    return errores, avisos


def detectar_duplicados(reg):
    """Detecta URLs canónicas duplicadas, endpoints duplicados, colisiones entre recursos y alertas de host compartido."""
    por_canonica = defaultdict(list)
    por_original_norm = defaultdict(list)
    por_endpoint = defaultdict(list)
    por_host = defaultdict(list)

    for f in reg.get("fuentes", []):
        fid = f.get("fuente_id")
        uc = f.get("url_canonica")
        uo = normalizar_url(f.get("url_original"))
        if uc:
            por_canonica[uc].append(fid)
        if uo:
            por_original_norm[uo].append(fid)
            por_host[host_base(uo)].append((fid, uo))
        for ep in f.get("endpoints", []):
            ep_norm = normalizar_url(ep) or ep
            por_endpoint[ep_norm].append(fid)

    por_recurso_url = defaultdict(list)
    for r in reg.get("recursos", []):
        ru = normalizar_url(r.get("url"))
        if ru:
            por_recurso_url[ru].append(r.get("recurso_id"))

    pendientes = [
        f["fuente_id"]
        for f in reg.get("fuentes", [])
        if f.get("estado_verificacion") in ("pendiente", "parcialmente_verificada", "no_disponible")
    ]

    return {
        "urls_canonicas_duplicadas": {k: v for k, v in por_canonica.items() if len(v) > 1},
        "urls_originales_duplicadas": {k: v for k, v in por_original_norm.items() if len(v) > 1},
        "endpoints_duplicados": {k: v for k, v in por_endpoint.items() if len(v) > 1},
        "recursos_url_duplicada": {k: v for k, v in por_recurso_url.items() if len(v) > 1},
        "hosts_compartidos": {k: v for k, v in por_host.items() if len(v) > 1},
        "fuentes_pendientes_o_parciales": pendientes,
    }


CLAVES_IGNORAR_URLS = {"patron_url", "link_pattern", "_como_se_usa", "_nota", "_leeme"}


def _extraer_urls_json(nodo, clave_actual="", salida=None):
    if salida is None:
        salida = set()
    if isinstance(nodo, dict):
        for k, v in nodo.items():
            if k in CLAVES_IGNORAR_URLS:
                continue
            _extraer_urls_json(v, k, salida)
    elif isinstance(nodo, list):
        for item in nodo:
            _extraer_urls_json(item, clave_actual, salida)
    elif isinstance(nodo, str):
        for u in re.findall(r"https?://[^\s\"'<>\\]+", nodo):
            u_clean = u.rstrip(".,;)")
            if "..." in u_clean:
                continue
            salida.add(u_clean)
    return sorted(salida)


def auditar_compatibilidad_repo(raiz, reg):
    """Comprueba en modo solo lectura la integridad de los JSON heredados y la cobertura del registro maestro."""
    errores = []
    avisos = []

    if os.path.exists(os.path.join(raiz, "data", "fuentes_index.json")):
        errores.append("Regla Etapa 2 violada: data/fuentes_index.json no debe crearse todavía.")

    docs_cargados = {}
    for rel in ARCHIVOS_OPERATIVOS_COMPAT:
        ruta = os.path.join(raiz, rel)
        if not os.path.exists(ruta):
            errores.append(f"Archivo heredado faltante: {rel}")
            continue
        try:
            docs_cargados[rel] = cargar_json(ruta)
        except ValueError as exc:
            errores.append(f"JSON heredado inválido en {rel}: {exc}")

    hosts_registrados = set()
    for f in reg.get("fuentes", []):
        for u in [f.get("url_original"), f.get("url_canonica")] + list(f.get("endpoints", [])):
            h = host_base(u)
            if h:
                hosts_registrados.add(h)
    for r in reg.get("recursos", []):
        h = host_base(r.get("url"))
        if h:
            hosts_registrados.add(h)

    # Alias técnicos conocidos de balanceo de HCDN ya documentados en REC-NAC-HCDN-PLAN-LABOR
    aliases_tecnicos = {"2.hcdn.gob.ar", "3.hcdn.gob.ar", "4.hcdn.gob.ar", "www2.hcdn.gob.ar", "www3.hcdn.gob.ar", "www4.hcdn.gob.ar"}
    # Subhosts http:// heredados en data/judicial.json ya documentados en HAL-HTTP-01
    http_heredados = {"cipdh.gob.ar", "dnrpi.jus.gov.ar"}

    cobertura = {}
    for rel in ARCHIVOS_FUENTES_INSTITUCIONALES_AUDIT:
        doc = docs_cargados.get(rel)
        if doc is None:
            continue
        urls = _extraer_urls_json(doc)
        no_cubiertas = []
        for u in urls:
            h = host_base(u)
            if h in hosts_registrados:
                continue
            if h.endswith(".hcdn.gob.ar"):
                continue
            if h in http_heredados or h in aliases_tecnicos:
                avisos.append(f"{rel}: enlace http:// heredado registrado en hallazgos ({u})")
                continue
            no_cubiertas.append(u)
        cobertura[rel] = {
            "urls_reales": len(urls),
            "no_cubiertas": no_cubiertas,
        }
        if no_cubiertas:
            errores.append(f"{rel}: hay URLs institucionales sin cobertura en fuentes_registro.json: {no_cubiertas}")

    return errores, avisos, cobertura


def ejecutar_validacion(raiz=RAIZ_POR_DEFECTO):
    ruta_reg = os.path.join(raiz, "data", "fuentes_registro.json")
    ruta_schema = os.path.join(raiz, "data", "fuentes_registro.schema.json")
    reg = cargar_json(ruta_reg)
    schema = cargar_json(ruta_schema)

    err_esq, av_esq = validar_esquema_y_registro(reg, schema)
    err_ref = validar_integridad_referencial(reg)
    err_epi, av_epi = validar_coherencia_epistemologica(reg)
    dups = detectar_duplicados(reg)
    err_dup = []
    for clave in ("urls_canonicas_duplicadas", "urls_originales_duplicadas", "endpoints_duplicados", "recursos_url_duplicada"):
        if dups[clave]:
            err_dup.append(f"Duplicados detectados en {clave}: {dups[clave]}")

    err_comp, av_comp, cobertura = auditar_compatibilidad_repo(raiz, reg)

    errores = err_esq + err_ref + err_epi + err_dup + err_comp
    avisos = av_esq + av_epi + av_comp
    return {
        "ok": len(errores) == 0,
        "total_fuentes": len(reg.get("fuentes", [])),
        "total_recursos": len(reg.get("recursos", [])),
        "total_hallazgos": len(reg.get("hallazgos_y_duplicados", [])),
        "errores": errores,
        "avisos": avisos,
        "duplicados": dups,
        "cobertura_archivos": cobertura,
    }


def main():
    ap = argparse.ArgumentParser(description="Valida el Registro Maestro de Fuentes de NEWAR (Etapa 2/10).")
    ap.add_argument("--raiz", default=RAIZ_POR_DEFECTO, help="Ruta raíz del repositorio NEWAR.")
    ap.add_argument("--json", action="store_true", help="Emite el resultado completo en formato JSON.")
    args = ap.parse_args()

    res = ejecutar_validacion(os.path.abspath(args.raiz))
    if args.json:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        print("== Validación del Registro Maestro de Fuentes (NEWAR) ==")
        print(f"Fuentes: {res['total_fuentes']} | Recursos: {res['total_recursos']} | Hallazgos: {res['total_hallazgos']}")
        print(f"Pendientes / parciales / no disponibles: {len(res['duplicados']['fuentes_pendientes_o_parciales'])}")
        print(f"Hosts compartidos (subpáginas en mismo dominio): {len(res['duplicados']['hosts_compartidos'])}")
        for a in res["avisos"]:
            print("AVISO ", a)
        for e in res["errores"]:
            print("ERROR ", e)
        print("Estado:", "OK" if res["ok"] else f"FALLÓ ({len(res['errores'])} errores)")
    return 0 if res["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
