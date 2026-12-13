#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Conector oficial de Datos Públicos de Salta (CKAN / CC BY 4.0) para NEWAR.

Descarga e integra cuatro conjuntos de datos públicos oficiales publicados bajo
Creative Commons Atribución 4.0 Internacional (CC BY 4.0) en datospublicos.salta.gob.ar:
  1. Procedimientos de Contratación Pública de la Provincia de Salta (CSV normalizado)
  2. Serie Mensual de Publicaciones en el Portal de Contrataciones 2014-2026 (CSV)
  3. Padrón Georreferenciado de Obras Públicas de Salta (2.947 obras, CSV)
  4. Estadísticas de Obras Públicas por Municipio y Departamento (60 municipios, CSV)

Genera dos archivos JSON verificables y trazables sin inventar campos faltantes:
  - data/salta_contrataciones_ckan.json
  - data/obras_salta.json

Respeto de robots.txt y uso responsable:
  datospublicos.salta.gob.ar restringe /api/ en robots.txt; este recolector utiliza
  las URLs directas de descarga CSV bajo /dataset/.../download/ sin rastreo masivo.

Uso:
  python3 scripts/salta_datos_publicos.py
  python3 scripts/salta_datos_publicos.py --desde-dir /ruta/a/csvs_locales
"""
import argparse
import csv
import io
import json
import os
import re
import ssl
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from collections import Counter, defaultdict
from datetime import datetime, timezone

RAIZ_POR_DEFECTO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

DATASETS = {
    "procedimientos": {
        "nombre": "Procedimientos de Contratación Pública de Salta (normalizado)",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/procedimientos-contratacion-publica-salta",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/1d345cb0-d106-40d0-80bf-364189d76b5c/resource/a2e558ed-8ca4-4156-a9d3-68f8c2e3a1a5/download/01_procedimientos_contratacion_normalizado.csv",
        "archivo_local": "01_procedimientos_contratacion_normalizado.csv",
    },
    "serie_mensual": {
        "nombre": "Serie Mensual de Publicaciones en Portal de Contrataciones (2014-2026)",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/serie-mensual-publicaciones-contrataciones-salta",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/7f9a2e8e-51bb-4572-b61e-9a2f6ee491c8/resource/6cc19e6a-3e2f-41fa-b521-a49139140ab1/download/02_publicaciones_portal_historico_2014_2026.csv",
        "archivo_local": "02_publicaciones_portal_historico_2014_2026.csv",
    },
    "obras_padron": {
        "nombre": "Padrón Georreferenciado de Obras Públicas de Salta",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/padron-georreferenciado-obras-publicas-salta",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/a3ac6004-0430-42e3-ac16-50c9c5956083/resource/6f0fb723-fafa-4fd3-a3a3-6c3e05dd209a/download/01_obras_publicas_salta_base_normalizada.csv",
        "archivo_local": "01_obras_publicas_salta_base_normalizada.csv",
    },
    "obras_municipios": {
        "nombre": "Estadísticas de Obras Públicas por Municipio y Departamento",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/estadisticas-obras-publicas-municipio-departamento-salta",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/805c294e-f713-4ba4-b6f2-b946ffc954b2/resource/259732ef-5b2a-40d8-8e7f-2342339ffd16/download/02_estadisticas_obras_por_municipio_y_departamento.csv",
        "archivo_local": "02_estadisticas_obras_por_municipio_y_departamento.csv",
    },
}

MAPA_DEPTO_KEYS = {
    "anta": "anta",
    "cachi": "cachi",
    "cafayate": "cafayate",
    "capital": "capital",
    "cerrillos": "cerrillos",
    "chicoana": "chicoana",
    "general guemes": "guemes",
    "guemes": "guemes",
    "general jose de san martin": "san martin",
    "san martin": "san martin",
    "guachipas": "guachipas",
    "iruya": "iruya",
    "la caldera": "la caldera",
    "la candelaria": "la candelaria",
    "la poma": "la poma",
    "la vina": "la vina",
    "los andes": "los andes",
    "metan": "metan",
    "molinos": "molinos",
    "oran": "oran",
    "rivadavia": "rivadavia",
    "rosario de la frontera": "rosario de la frontera",
    "rosario de lerma": "rosario de lerma",
    "san carlos": "san carlos",
    "santa victoria": "santa victoria",
}


def fold_txt(s):
    if s is None:
        return ""
    s = unicodedata.normalize("NFD", str(s))
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", s.lower()).strip()


def depto_key(nombre):
    f = fold_txt(nombre)
    if f in MAPA_DEPTO_KEYS:
        return MAPA_DEPTO_KEYS[f]
    for k, v in MAPA_DEPTO_KEYS.items():
        if k in f:
            return v
    return f or "sin_dato"


def parse_float(val):
    if val is None:
        return None
    s = str(val).strip()
    if not s:
        return None
    try:
        num = float(s.replace(",", ".") if s.count(",") == 1 and "." not in s else s)
        return round(num, 2)
    except ValueError:
        return None


def parse_int_like(val):
    f = parse_float(val)
    if f is None:
        return None
    return int(round(f))


def leer_csv_fuente(meta, desde_dir=None, timeout=30):
    if desde_dir:
        ruta = os.path.join(desde_dir, meta["archivo_local"])
        with open(ruta, "r", encoding="utf-8-sig", errors="replace") as fh:
            raw = fh.read()
        return list(csv.DictReader(io.StringIO(raw))), {"modo": "local", "origen": ruta}
    ctx = ssl.create_default_context()
    req = urllib.request.Request(
        meta["csv_url"],
        headers={"User-Agent": "NEWAR-DatosPublicosSalta/1.0 (https://nexxusconsultora-lab.github.io/salta-monitor/)"},
    )
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        raw = resp.read().decode("utf-8-sig", errors="replace")
        status = getattr(resp, "status", 200)
    return list(csv.DictReader(io.StringIO(raw))), {"modo": "remoto", "status": status, "origen": meta["csv_url"]}


def contar_licitaciones_boletin(raiz):
    rx = re.compile(r"\b(licitaci|contrataci|concurso de precios|adjudicaci|compra directa|subasta)\b", re.I)
    vistos = set()
    total_lic = 0
    total_oficiales = 0
    for rel in ("data/oficiales.json", "data/oficiales_archivo.json"):
        ruta = os.path.join(raiz, rel)
        if not os.path.isfile(ruta):
            continue
        try:
            with open(ruta, "r", encoding="utf-8") as fh:
                doc = json.load(fh)
        except (OSError, ValueError):
            continue
        for it in doc.get("items") or []:
            iid = it.get("id")
            if iid in vistos:
                continue
            vistos.add(iid)
            total_oficiales += 1
            txt = f"{it.get('titulo', '')} {it.get('resumen', '')} {it.get('tipo_acto', '')}"
            if rx.search(txt):
                total_lic += 1
    return total_lic, total_oficiales


def procesar_contrataciones(proc_rows, serie_rows, raiz, fetched_at):
    fechas_pub = sorted((r.get("fecha_publicacion") or "")[:10] for r in proc_rows if (r.get("fecha_publicacion") or "").strip())
    por_tipo = Counter()
    por_estado = Counter()
    por_anio = defaultdict(lambda: {"procedimientos": 0, "monto_preadjudicado": 0.0, "con_monto": 0, "unico_oferente": 0})
    org_stats = defaultdict(lambda: {"nombre": "", "total": 0, "unico_oferente": 0, "sin_competencia_visible": 0, "adjudicacion_simple": 0, "monto_preadjudicado": 0.0, "con_monto": 0})

    montos_validos = 0
    monto_total = 0.0
    ofertas_vals = []
    unico_oferente_total = 0
    cero_ofertas_total = 0
    sin_ofertas_total = 0
    sin_org_contratante = 0
    ejemplos_baja_comp = []
    por_tipo_unico = Counter()
    normalizados = []

    for r in proc_rows:
        idp = (r.get("id_proceso") or "").strip()
        num_proc = (r.get("numero_proceso") or "").strip()
        exp = (r.get("numero_expediente") or "").strip() or None
        org = (r.get("organismo_contratante") or "").strip()
        ue = (r.get("unidad_ejecutora") or "").strip()
        org_label = org or ue or "Sin dato de organismo"
        if not org:
            sin_org_contratante += 1
        tipo = (r.get("tipo_procedimiento") or "").strip() or "Sin dato"
        objeto = (r.get("objeto") or "").strip()
        estado = (r.get("estado") or "").strip() or "Sin dato"
        etapa = (r.get("etapa") or "").strip() or None
        fpub = (r.get("fecha_publicacion") or "").strip()[:10] or None
        fape = (r.get("fecha_apertura") or "").strip()[:10] or None
        anio = (r.get("anio_publicacion") or (fpub[:4] if fpub else "")).strip() or "Sin año"
        ofertas = parse_int_like(r.get("cantidad_ofertas"))
        monto = parse_float(r.get("monto_preadjudicado"))

        por_tipo[tipo] += 1
        por_estado[estado] += 1
        por_anio[anio]["procedimientos"] += 1

        st_org = org_stats[org_label]
        st_org["nombre"] = org_label
        st_org["total"] += 1
        if "adjudicacion simple" in fold_txt(tipo):
            st_org["adjudicacion_simple"] += 1

        if monto is not None:
            montos_validos += 1
            monto_total += monto
            por_anio[anio]["monto_preadjudicado"] += monto
            por_anio[anio]["con_monto"] += 1
            st_org["monto_preadjudicado"] += monto
            st_org["con_monto"] += 1

        if ofertas is None:
            sin_ofertas_total += 1
        else:
            ofertas_vals.append(ofertas)
            if ofertas == 1:
                unico_oferente_total += 1
                por_anio[anio]["unico_oferente"] += 1
                por_tipo_unico[tipo] += 1
                st_org["unico_oferente"] += 1
                st_org["sin_competencia_visible"] += 1
            elif ofertas == 0:
                cero_ofertas_total += 1
                st_org["sin_competencia_visible"] += 1

        rec_norm = {
            "id": idp,
            "nro": num_proc,
            "exp": exp,
            "org": org_label,
            "ue": ue or None,
            "tipo": tipo,
            "obj": objeto[:220],
            "est": estado,
            "etp": etapa,
            "fpub": fpub,
            "fape": fape,
            "of": ofertas,
            "monto": monto,
        }
        normalizados.append(rec_norm)

    # Selección representativa para UI sin inflar demasiado el payload:
    # 220 más recientes + top 100 por monto preadjudicado + top 80 con 1 solo oferente
    vistos_ids = set()
    muestra = []
    por_fecha = sorted(normalizados, key=lambda x: ((x["fpub"] or ""), x["id"]), reverse=True)
    for item in por_fecha[:220]:
        if item["id"] not in vistos_ids:
            vistos_ids.add(item["id"])
            muestra.append(item)
    por_monto = sorted((x for x in normalizados if x["monto"] is not None), key=lambda x: x["monto"], reverse=True)
    for item in por_monto[:100]:
        if item["id"] not in vistos_ids:
            vistos_ids.add(item["id"])
            muestra.append(item)
    por_unico = sorted(
        (x for x in normalizados if x["of"] == 1 and (x["monto"] or 0) > 0),
        key=lambda x: ((x["monto"] or 0), (x["fpub"] or "")),
        reverse=True,
    )
    for item in por_unico[:80]:
        if item["id"] not in vistos_ids:
            vistos_ids.add(item["id"])
            muestra.append(item)
    muestra.sort(key=lambda x: ((x["fpub"] or ""), x["id"]), reverse=True)

    for item in por_unico[:15]:
        ejemplos_baja_comp.append(item)

    # Serie histórica 2014-2026
    serie_por_anio = defaultdict(lambda: {"publicaciones": 0, "registros": 0})
    serie_por_tipo = Counter()
    total_pub_hist = 0
    anios_hist = []
    for r in serie_rows:
        anio = (r.get("anio") or "").strip() or "Sin año"
        cant = parse_int_like(r.get("cantidad_publicaciones")) or 0
        tp = (r.get("tipo_publicacion") or "").strip() or "Sin tipo"
        serie_por_anio[anio]["publicaciones"] += cant
        serie_por_anio[anio]["registros"] += 1
        serie_por_tipo[tp] += cant
        total_pub_hist += cant
        if anio.isdigit():
            anios_hist.append(int(anio))

    bol_lic, bol_tot = contar_licitaciones_boletin(raiz)
    top_org = sorted(org_stats.values(), key=lambda x: (x["total"], x["monto_preadjudicado"]), reverse=True)[:25]
    for o in top_org:
        o["monto_preadjudicado"] = round(o["monto_preadjudicado"], 2)

    return {
        "fuente_id": "SAL-DA-PORTAL",
        "fuente": "Portal de Datos Públicos de Salta (CKAN) — Ministerio de Economía y Servicios Públicos",
        "licencia": "Creative Commons Atribución 4.0 Internacional (CC BY 4.0)",
        "urls": {
            "procedimientos": DATASETS["procedimientos"]["dataset_url"],
            "procedimientos_csv": DATASETS["procedimientos"]["csv_url"],
            "serie_mensual": DATASETS["serie_mensual"]["dataset_url"],
            "serie_mensual_csv": DATASETS["serie_mensual"]["csv_url"],
        },
        "fetched_at": fetched_at,
        "cobertura_vs_boletin": {
            "ckan_procedimientos_total": len(proc_rows),
            "ckan_rango_fechas": f"{fechas_pub[0]} a {fechas_pub[-1]}" if fechas_pub else "sin dato",
            "ckan_serie_historica_publicaciones": total_pub_hist,
            "ckan_serie_historica_anios": f"{min(anios_hist)}–{max(anios_hist)}" if anios_hist else "sin dato",
            "boletin_oficial_local_total": bol_lic,
            "boletin_oficial_universo_local": bol_tot,
            "explicacion": (
                "Cobertura distinta y complementaria: los CSV oficiales CKAN cubren "
                f"{len(proc_rows)} procedimientos normalizados ({fechas_pub[0] if fechas_pub else 's/d'} a {fechas_pub[-1] if fechas_pub else 's/d'}) "
                f"y {total_pub_hist} publicaciones mensuales históricas ({min(anios_hist) if anios_hist else 's/d'}–{max(anios_hist) if anios_hist else 's/d'}), "
                f"mientras que el Boletín Oficial local en NEWAR registra {bol_lic} avisos de contratación/licitación "
                f"extraídos de {bol_tot} actos oficiales diarios. No deben sumarse como conjuntos idénticos."
            ),
        },
        "resumen": {
            "total_procedimientos": len(proc_rows),
            "muestra_ui": len(muestra),
            "con_monto_preadjudicado": montos_validos,
            "sin_monto_preadjudicado": len(proc_rows) - montos_validos,
            "monto_preadjudicado_total_ars": round(monto_total, 2),
            "con_ofertas_informadas": len(ofertas_vals),
            "sin_ofertas_informadas": sin_ofertas_total,
            "ofertas_promedio": round(sum(ofertas_vals) / len(ofertas_vals), 2) if ofertas_vals else None,
            "unico_oferente_count": unico_oferente_total,
            "cero_ofertas_count": cero_ofertas_total,
        },
        "por_tipo": [{"tipo": k, "cantidad": v} for k, v in por_tipo.most_common()],
        "por_estado": [{"estado": k, "cantidad": v} for k, v in por_estado.most_common()],
        "por_anio": [
            {
                "anio": k,
                "procedimientos": v["procedimientos"],
                "monto_preadjudicado": round(v["monto_preadjudicado"], 2),
                "con_monto": v["con_monto"],
                "unico_oferente": v["unico_oferente"],
            }
            for k, v in sorted(por_anio.items())
        ],
        "serie_historica_anual": [
            {"anio": k, "publicaciones": v["publicaciones"], "registros": v["registros"]}
            for k, v in sorted(serie_por_anio.items())
        ],
        "serie_historica_por_tipo": [{"tipo": k, "publicaciones": v} for k, v in serie_por_tipo.most_common()],
        "top_organismos": top_org,
        "senales_competencia": {
            "nota_metodologica": (
                "Indicadores descriptivos automáticos sobre cantidad_ofertas y tipo_procedimiento en el CSV CKAN. "
                "Una sola oferta o adjudicación simple NO constituye prueba de irregularidad: puede responder a "
                "proveedor único, urgencia legal, monto acotado o falta de oferentes."
            ),
            "total_evaluados": len(proc_rows),
            "con_ofertas_informadas": len(ofertas_vals),
            "un_solo_oferente": unico_oferente_total,
            "cero_ofertas": cero_ofertas_total,
            "sin_dato_ofertas": sin_ofertas_total,
            "por_tipo_unico_oferente": [{"tipo": k, "cantidad": v} for k, v in por_tipo_unico.most_common()],
            "ejemplos_mayor_monto_unico_oferente": ejemplos_baja_comp,
        },
        "procedimientos_muestra": muestra,
        "faltantes": [
            f"El CSV normalizado de procedimientos no incluye CUIT ni razón social del proveedor adjudicatario ({len(proc_rows)} registros).",
            f"{len(proc_rows) - montos_validos} de {len(proc_rows)} procedimientos carecen de monto_preadjudicado en origen.",
            f"{sin_ofertas_total} de {len(proc_rows)} procedimientos no informan cantidad_ofertas.",
            f"{sin_org_contratante} procedimientos no traen organismo_contratante (se identifica mediante unidad_ejecutora).",
        ],
    }


def procesar_obras(obras_rows, mun_rows, ck_data, fetched_at):
    por_etapa = Counter()
    por_fin = Counter()
    por_area = Counter()
    por_anio = defaultdict(lambda: {"obras": 0, "monto": 0.0})
    por_depto = defaultdict(lambda: {
        "key": "",
        "jurisdiccion": "",
        "total_obras": 0,
        "finalizadas": 0,
        "en_ejecucion": 0,
        "en_licitacion": 0,
        "monto_total": 0.0,
        "avance_suma": 0.0,
        "con_avance": 0,
        "mano_obra": 0,
        "beneficiarios": 0,
        "municipios": set(),
    })

    con_coord = 0
    con_monto = 0
    monto_total = 0.0
    mano_obra_tot = 0
    benef_tot = 0
    avances = []
    compact_obras = []
    anios_validos = []

    # Municipios index para cruce con contrataciones CKAN
    muns_conocidos = {}
    municipios = []
    for r in mun_rows:
        jur = (r.get("jurisdiccion") or "").strip()
        com = (r.get("comuna") or "").strip()
        dk = depto_key(jur)
        tot_o = parse_int_like(r.get("total_obras")) or 0
        fin_o = parse_int_like(r.get("obras_finalizadas")) or 0
        eje_o = parse_int_like(r.get("obras_en_ejecucion")) or 0
        lic_o = parse_int_like(r.get("obras_en_licitacion")) or 0
        dest_o = parse_int_like(r.get("obras_destacadas")) or 0
        av_p = parse_float(r.get("porcentaje_avance_promedio"))
        m_tot = parse_float(r.get("monto_contrato_total")) or 0.0
        m_prom = parse_float(r.get("monto_contrato_promedio"))
        mo = parse_int_like(r.get("mano_obra_total")) or 0
        ben = parse_int_like(r.get("beneficiarios_total")) or 0
        item_m = {
            "jurisdiccion": jur,
            "departamento_key": dk,
            "municipio": com,
            "total_obras": tot_o,
            "finalizadas": fin_o,
            "en_ejecucion": eje_o,
            "en_licitacion": lic_o,
            "destacadas": dest_o,
            "avance_promedio": av_p,
            "monto_total": round(m_tot, 2),
            "monto_promedio": m_prom,
            "mano_obra_total": mo,
            "beneficiarios_total": ben,
        }
        municipios.append(item_m)
        if len(fold_txt(com)) >= 4:
            muns_conocidos[fold_txt(com)] = com

    for r in obras_rows:
        oid = (r.get("id") or "").strip()
        nom = (r.get("nombre") or "").strip()
        area = (r.get("area_responsable") or "").strip() or "Sin dato"
        tipo = (r.get("tipo") or "").strip() or "Sin dato"
        etapa = (r.get("etapa") or "").strip() or "Sin dato"
        av = parse_float(r.get("porcentaje_avance"))
        monto = parse_float(r.get("monto_contrato"))
        fin = (r.get("financiamiento") or "").strip() or "Sin dato"
        jur = (r.get("jurisdiccion") or "").strip() or "Sin dato"
        com = (r.get("comuna") or "").strip() or "Sin dato"
        lat = parse_float(r.get("lat"))
        lng = parse_float(r.get("lng"))
        anio = (r.get("licitacion_anio") or "").strip()
        mo = parse_int_like(r.get("mano_obra")) or 0
        ben = parse_int_like(r.get("beneficiarios")) or 0
        dk = depto_key(jur)

        por_etapa[etapa] += 1
        por_fin[fin] += 1
        por_area[area] += 1
        if anio:
            por_anio[anio]["obras"] += 1
            if anio.isdigit():
                anios_validos.append(int(anio))
        if lat is not None and lng is not None:
            con_coord += 1
        if monto is not None:
            con_monto += 1
            monto_total += monto
            if anio:
                por_anio[anio]["monto"] += monto
        if av is not None:
            avances.append(av)
        mano_obra_tot += mo
        benef_tot += ben

        dp = por_depto[dk]
        dp["key"] = dk
        dp["jurisdiccion"] = dp["jurisdiccion"] or jur
        dp["total_obras"] += 1
        if "finaliz" in fold_txt(etapa):
            dp["finalizadas"] += 1
        elif "ejecuc" in fold_txt(etapa):
            dp["en_ejecucion"] += 1
        elif "licitac" in fold_txt(etapa):
            dp["en_licitacion"] += 1
        if monto is not None:
            dp["monto_total"] += monto
        if av is not None:
            dp["avance_suma"] += av
            dp["con_avance"] += 1
        dp["mano_obra"] += mo
        dp["beneficiarios"] += ben
        if com and com != "Sin dato":
            dp["municipios"].add(com)

        compact_obras.append({
            "id": oid,
            "n": nom[:160],
            "ar": area,
            "tp": tipo,
            "et": etapa,
            "av": av,
            "m": monto,
            "fin": fin,
            "dk": dk,
            "dep": jur,
            "mun": com,
            "lat": lat,
            "lng": lng,
            "an": anio or None,
        })

    departamentos = {}
    for dk, dp in sorted(por_depto.items()):
        departamentos[dk] = {
            "key": dk,
            "jurisdiccion": dp["jurisdiccion"],
            "total_obras": dp["total_obras"],
            "finalizadas": dp["finalizadas"],
            "en_ejecucion": dp["en_ejecucion"],
            "en_licitacion": dp["en_licitacion"],
            "monto_total": round(dp["monto_total"], 2),
            "avance_promedio": round(dp["avance_suma"] / dp["con_avance"], 2) if dp["con_avance"] else None,
            "mano_obra_total": dp["mano_obra"],
            "beneficiarios_total": dp["beneficiarios"],
            "municipios": sorted(dp["municipios"]),
        }

    # Vínculos deterministas entre obras (por municipio) y contrataciones CKAN que mencionan ese municipio en unidad_ejecutora u objeto
    cruces = []
    if ck_data:
        muestra_ck = ck_data.get("procedimientos_muestra") or []
        for mf, m_nom in sorted(muns_conocidos.items()):
            if mf in ("salta", "san lorenzo", "la merced", "el carril", "cerrillos"):
                # Para evitar falsos positivos con "salta" (provincia) se exige palabra exacta municipal en unidad/objeto si aplica
                if mf == "salta":
                    continue
            rx_m = re.compile(r"(?<![a-z0-9])" + re.escape(mf) + r"(?![a-z0-9])")
            matches = [
                p["id"] for p in muestra_ck
                if rx_m.search(fold_txt(f"{p.get('org', '')} {p.get('ue', '')} {p.get('obj', '')}"))
            ]
            if matches:
                m_info = next((m for m in municipios if fold_txt(m["municipio"]) == mf), None)
                cruces.append({
                    "municipio": m_nom,
                    "departamento_key": m_info["departamento_key"] if m_info else "",
                    "obras_en_municipio": m_info["total_obras"] if m_info else 0,
                    "procedimientos_ckan_relacionados": matches[:12],
                    "total_coincidencias_muestra": len(matches),
                    "criterio": "Coincidencia exacta de nombre de municipio en unidad_ejecutora u objeto (muestra CKAN); no equivale a adjudicación verificada de la obra.",
                })

    municipios.sort(key=lambda x: (x["total_obras"], x["monto_total"]), reverse=True)
    return {
        "fuente_id": "SAL-DA-PORTAL",
        "fuente": "Portal de Datos Públicos de Salta (CKAN) — Padrón Georreferenciado de Obras Públicas",
        "licencia": "Creative Commons Atribución 4.0 Internacional (CC BY 4.0)",
        "urls": {
            "padron": DATASETS["obras_padron"]["dataset_url"],
            "padron_csv": DATASETS["obras_padron"]["csv_url"],
            "municipios": DATASETS["obras_municipios"]["dataset_url"],
            "municipios_csv": DATASETS["obras_municipios"]["csv_url"],
        },
        "fetched_at": fetched_at,
        "resumen": {
            "total_obras": len(obras_rows),
            "municipios_cubiertos": len(municipios),
            "departamentos_cubiertos": len(departamentos),
            "rango_anios_licitacion": f"{min(anios_validos)}–{max(anios_validos)}" if anios_validos else "sin dato",
            "con_coordenadas": con_coord,
            "con_monto": con_monto,
            "monto_total_ars": round(monto_total, 2),
            "avance_promedio_pct": round(sum(avances) / len(avances), 2) if avances else None,
            "mano_obra_total": mano_obra_tot,
            "beneficiarios_total": benef_tot,
        },
        "por_etapa": [{"etapa": k, "cantidad": v} for k, v in por_etapa.most_common()],
        "por_financiamiento": [{"financiamiento": k, "cantidad": v} for k, v in por_fin.most_common()],
        "por_area": [{"area": k, "cantidad": v} for k, v in por_area.most_common()],
        "por_anio": [
            {"anio": k, "obras": v["obras"], "monto_total": round(v["monto"], 2)}
            for k, v in sorted(por_anio.items())
        ],
        "departamentos": departamentos,
        "municipios": municipios,
        "cruces_municipio_contratacion": cruces[:30],
        "obras": compact_obras,
        "faltantes": [
            "El CSV normalizado del Padrón de Obras no incluye razón social ni CUIT de la empresa contratista.",
            "No incluye número de expediente administrativo ni enlace directo al contrato en el CSV.",
            "El año de licitación llega hasta 2026 según la última actualización publicada en CKAN.",
        ],
    }


def ejecutar(raiz=RAIZ_POR_DEFECTO, desde_dir=None):
    fetched_at = datetime.now(timezone.utc).isoformat()
    proc_rows, meta_p = leer_csv_fuente(DATASETS["procedimientos"], desde_dir=desde_dir)
    if not desde_dir:
        time.sleep(0.5)
    serie_rows, meta_s = leer_csv_fuente(DATASETS["serie_mensual"], desde_dir=desde_dir)
    if not desde_dir:
        time.sleep(0.5)
    obras_rows, meta_o = leer_csv_fuente(DATASETS["obras_padron"], desde_dir=desde_dir)
    if not desde_dir:
        time.sleep(0.5)
    mun_rows, meta_m = leer_csv_fuente(DATASETS["obras_municipios"], desde_dir=desde_dir)

    ck = procesar_contrataciones(proc_rows, serie_rows, raiz, fetched_at)
    ck["origen_descarga"] = {"procedimientos": meta_p, "serie_mensual": meta_s}
    ob = procesar_obras(obras_rows, mun_rows, ck, fetched_at)
    ob["origen_descarga"] = {"padron": meta_o, "municipios": meta_m}

    out_ck = os.path.join(raiz, "data", "salta_contrataciones_ckan.json")
    out_ob = os.path.join(raiz, "data", "obras_salta.json")
    for ruta, data in ((out_ck, ck), (out_ob, ob)):
        tmp = ruta + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
            fh.write("\n")
        os.replace(tmp, ruta)
    return ck, ob


def main():
    ap = argparse.ArgumentParser(description="Recolector CKAN de Datos Públicos de Salta (NEWAR)")
    ap.add_argument("--raiz", default=RAIZ_POR_DEFECTO, help="Raíz del repositorio")
    ap.add_argument("--desde-dir", default=None, help="Directorio local con los CSV para ejecución offline")
    args = ap.parse_args()
    ck, ob = ejecutar(raiz=os.path.abspath(args.raiz), desde_dir=args.desde_dir)
    print(
        f"OK — salta_contrataciones_ckan.json ({ck['resumen']['total_procedimientos']} proc, "
        f"histórico {ck['cobertura_vs_boletin']['ckan_serie_historica_publicaciones']} pub) | "
        f"obras_salta.json ({ob['resumen']['total_obras']} obras en {ob['resumen']['municipios_cubiertos']} municipios)."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
