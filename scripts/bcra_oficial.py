#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Conector oficial de APIs públicas del Banco Central de la República Argentina (BCRA) para NEWAR.

Fuentes consultadas (sin clave ni credenciales):
  1. API Estadísticas Monetarias v4.0: https://api.bcra.gob.ar/estadisticas/v4.0/Monetarias
  2. API Estadísticas Cambiarias v1.0: https://api.bcra.gob.ar/estadisticascambiarias/v1.0/Cotizaciones
  3. API Régimen de Transparencia v1.0: https://api.bcra.gob.ar/transparencia/v1.0/PlazosFijos
  4. Informe Monetario Diario (HTML institucional): https://www.bcra.gob.ar/informe-monetario-diario/

Endpoints de consulta puntual (documentados, sin descarga masiva):
  - Central de Deudores v1.0: /centraldedeudores/v1.0/Deudas/{cuit}
  - Cheques Denunciados v1.0: /cheques/v1.0/denunciados/{codigoEntidad}/{numeroCheque}

Reglas epistemológicas:
  - Publica frecuencia explícita por variable (`periodicidad`, `frecuencia_etiqueta`, `es_tiempo_real=False`).
  - Nunca rotula como "tiempo real" las series mensuales (ej. IPC mensual id 27/28 o REM id 29).
  - Conserva `null` cuando un campo o serie no responde; no inventa valores.

Genera: data/bcra_oficial.json

Uso:
  python3 scripts/bcra_oficial.py
  python3 scripts/bcra_oficial.py --desde-dir /ruta/a/fixtures
"""
import argparse
import html
import json
import os
import re
import ssl
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone

RAIZ_POR_DEFECTO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

URL_MONETARIAS = "https://api.bcra.gob.ar/estadisticas/v4.0/Monetarias"
URL_COTIZACIONES = "https://api.bcra.gob.ar/estadisticascambiarias/v1.0/Cotizaciones"
URL_PLAZOS_FIJOS = "https://api.bcra.gob.ar/transparencia/v1.0/PlazosFijos"
URL_INFORME_DIARIO = "https://www.bcra.gob.ar/informe-monetario-diario/"
URL_DEUDORES_DOC = "https://api.bcra.gob.ar/centraldedeudores/v1.0/Deudas/{cuit}"
URL_CHEQUES_DOC = "https://api.bcra.gob.ar/cheques/v1.0/denunciados/{codigoEntidad}/{numeroCheque}"

VARIABLES_CLAVE = [1, 4, 5, 7, 12, 15, 16, 25, 26, 27, 28, 29, 30, 31, 32, 35, 40, 44, 45, 160]
SERIES_HISTORICO_IDS = {1, 4, 5, 7, 15, 27, 28, 29, 31, 44}

ETIQUETA_PERIODICIDAD = {
    "D": "Diaria (días hábiles)",
    "S": "Semanal",
    "M": "Mensual (no es tiempo real)",
    "Q": "Trimestral (no es tiempo real)",
    "T": "Trimestral (no es tiempo real)",
    "A": "Anual",
}


def limpiar_texto(txt):
    if txt is None:
        return ""
    s = html.unescape(str(txt)).replace("\xa0", " ")
    return re.sub(r"\s+", " ", s).strip()


def fetch_raw(url, timeout=20):
    ctx = ssl.create_default_context()
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "NEWAR-BCRA-Oficial/1.0 (https://nexxusconsultora-lab.github.io/salta-monitor/)",
            "Accept": "application/json, text/html;q=0.9",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        return getattr(resp, "status", 200), raw


def fetch_json(url, timeout=20):
    status, raw = fetch_raw(url, timeout=timeout)
    return status, json.loads(raw)


def cargar_insumos(desde_dir=None):
    errores = []
    if desde_dir:
        def leer_loc(nombre, is_json=True):
            p = os.path.join(desde_dir, nombre)
            if not os.path.isfile(p):
                return None
            with open(p, "r", encoding="utf-8") as fh:
                return json.load(fh) if is_json else fh.read()

        mon = leer_loc("monetarias.json") or {}
        cot = leer_loc("cotizaciones.json") or {}
        pf = leer_loc("plazos_fijos.json") or {}
        inf = leer_loc("informe_diario.html", is_json=False)
        series_map = {}
        for vid in VARIABLES_CLAVE:
            s = leer_loc(f"serie_{vid}.json")
            if s:
                series_map[vid] = s
        return mon, series_map, cot, pf, inf, errores

    mon = {}
    try:
        _, mon = fetch_json(URL_MONETARIAS)
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        errores.append(f"Monetarias v4.0: {exc}")

    series_map = {}
    for vid in sorted(SERIES_HISTORICO_IDS):
        try:
            _, s = fetch_json(f"{URL_MONETARIAS}/{vid}?limit=30")
            series_map[vid] = s
        except (urllib.error.URLError, TimeoutError, ValueError) as exc:
            errores.append(f"Serie {vid}: {exc}")

    cot = {}
    try:
        _, cot = fetch_json(URL_COTIZACIONES)
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        errores.append(f"Cotizaciones v1.0: {exc}")

    pf = {}
    try:
        _, pf = fetch_json(URL_PLAZOS_FIJOS)
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        errores.append(f"Transparencia Plazos Fijos v1.0: {exc}")

    inf = None
    try:
        _, inf = fetch_raw(URL_INFORME_DIARIO)
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        errores.append(f"Informe Monetario Diario HTML: {exc}")

    return mon, series_map, cot, pf, inf, errores


def parsear_informe_diario(html_txt):
    if not html_txt:
        return {"disponible": False, "url": URL_INFORME_DIARIO, "enlaces_pdf": []}
    pdfs = []
    vistos = set()
    for m in re.finditer(r'href=["\']([^"\']*\.pdf[^"\']*)["\'][^>]*>(.*?)</a>', html_txt, re.I | re.S):
        href = m.group(1).strip()
        if href.startswith("/"):
            href = "https://www.bcra.gob.ar" + href
        if not href.startswith("https://"):
            continue
        if href in vistos:
            continue
        vistos.add(href)
        tit = limpiar_texto(re.sub(r"<[^>]+>", " ", m.group(2))) or "Informe PDF"
        if any(k in (href + " " + tit).lower() for k in ("informe", "monetar", "diario", "imd", "siscen", "bcra")):
            pdfs.append({"titulo": tit[:140], "url": href})
        if len(pdfs) >= 6:
            break
    return {
        "disponible": True,
        "url": URL_INFORME_DIARIO,
        "enlaces_pdf": pdfs,
    }


def normalizar_bcra(mon, series_map, cot, pf, inf_html, errores, fetched_at):
    resultados = mon.get("results") or []
    por_id = {v.get("idVariable"): v for v in resultados if isinstance(v, dict) and v.get("idVariable") is not None}

    variables = []
    for vid in VARIABLES_CLAVE:
        v = por_id.get(vid)
        if not v:
            continue
        per = (v.get("periodicidad") or "").strip().upper() or "N/D"
        f_etq = ETIQUETA_PERIODICIDAD.get(per, f"Periodicidad {per}")
        det_raw = []
        s_doc = series_map.get(vid) or {}
        if s_doc.get("results"):
            det_raw = (s_doc["results"][0] or {}).get("detalle") or []
        serie_reciente = [
            {"fecha": d.get("fecha"), "valor": d.get("valor")}
            for d in reversed(det_raw)
            if d.get("fecha") and d.get("valor") is not None
        ]
        variables.append({
            "idVariable": vid,
            "descripcion": limpiar_texto(v.get("descripcion")),
            "categoria": limpiar_texto(v.get("categoria")),
            "tipoSerie": limpiar_texto(v.get("tipoSerie")),
            "periodicidad": per,
            "frecuencia_etiqueta": f_etq,
            "es_diaria": per == "D",
            "es_tiempo_real": False,
            "unidadExpresion": limpiar_texto(v.get("unidadExpresion")),
            "moneda": limpiar_texto(v.get("moneda")),
            "primerFechaInformada": v.get("primerFechaInformada"),
            "ultFechaInformada": v.get("ultFechaInformada"),
            "ultValorInformado": v.get("ultValorInformado"),
            "serie_reciente": serie_reciente,
            "url_fuente": f"{URL_MONETARIAS}/{vid}",
        })

    # Cotizaciones v1.0
    res_cot = cot.get("results") or {}
    cot_fecha = res_cot.get("fecha")
    cot_det = res_cot.get("detalle") or []
    monedas_clave = {"USD", "EUR", "BRL", "GBP", "UYU", "CLP", "PYG", "JPY", "CNY", "XAU"}
    divisas = [
        {
            "codigo": d.get("codigoMoneda"),
            "descripcion": limpiar_texto(d.get("descripcion")),
            "tipoPase": d.get("tipoPase"),
            "tipoCotizacion": d.get("tipoCotizacion"),
        }
        for d in cot_det
        if d.get("codigoMoneda") in monedas_clave
    ]
    if not divisas and cot_det:
        divisas = [
            {
                "codigo": d.get("codigoMoneda"),
                "descripcion": limpiar_texto(d.get("descripcion")),
                "tipoPase": d.get("tipoPase"),
                "tipoCotizacion": d.get("tipoCotizacion"),
            }
            for d in cot_det[:15]
        ]

    # Transparencia Plazos Fijos v1.0
    pf_rows = pf.get("results") or []
    pf_trad = {}
    for r in pf_rows:
        if not isinstance(r, dict):
            continue
        ent = limpiar_texto(r.get("descripcionEntidad") or r.get("descripcion"))
        tea = r.get("tasaEfectivaAnualMinima")
        if tea is None:
            tea = r.get("tnaClientes")
        if not ent or tea is None:
            continue
        nc = (r.get("nombreCorto") or r.get("nombreCompleto") or "").upper()
        if "UVA" in nc:
            continue
        if isinstance(tea, (int, float)) and tea <= 0:
            continue
        prev = pf_trad.get(ent)
        if prev is None or (isinstance(tea, (int, float)) and tea > (prev.get("teaMinima") or 0)):
            pf_trad[ent] = {
                "codigoEntidad": r.get("codigoEntidad"),
                "entidad": ent,
                "teaMinima": tea,
                "canal": limpiar_texto(r.get("canalConstitucion")),
                "plazoMinimoDias": r.get("plazoMinimoInvertirDias"),
                "fecha": r.get("fechaInformacion") or r.get("fecha"),
            }
    pf_validos = sorted(pf_trad.values(), key=lambda x: (x.get("teaMinima") or 0), reverse=True)
    teas = [x["teaMinima"] for x in pf_validos if isinstance(x.get("teaMinima"), (int, float)) and x["teaMinima"] > 0]

    informe = parsear_informe_diario(inf_html)

    return {
        "fuente_id": "NAC-FIN-BCRA",
        "fuente": "Banco Central de la República Argentina (BCRA) — APIs Oficiales Públicas",
        "licencia": "Acceso público oficial BCRA (sin clave de API)",
        "fetched_at": fetched_at,
        "catalogo_total_variables": len(resultados),
        "variables": variables,
        "cotizaciones": {
            "fecha": cot_fecha,
            "periodicidad": "D",
            "frecuencia_etiqueta": "Diaria (rueda cambiaria BCRA)",
            "total_monedas": len(cot_det),
            "detalle": divisas,
            "url_fuente": URL_COTIZACIONES,
        },
        "transparencia_plazos_fijos": {
            "total_registros_api": len(pf_rows),
            "total_entidades_tradicional": len(pf_validos),
            "tea_min": min(teas) if teas else None,
            "tea_max": max(teas) if teas else None,
            "tea_mediana": sorted(teas)[len(teas) // 2] if teas else None,
            "top_entidades": pf_validos[:15],
            "url_fuente": URL_PLAZOS_FIJOS,
        },
        "informe_monetario_diario": informe,
        "endpoints_consulta_puntual": [
            {
                "nombre": "Central de Deudores v1.0",
                "plantilla_url": URL_DEUDORES_DOC,
                "modo": "consulta_puntual_por_cuit",
                "nota": "No permite descarga masiva sin CUIT; se documenta el endpoint oficial para verificación puntual.",
            },
            {
                "nombre": "Cheques Denunciados v1.0",
                "plantilla_url": URL_CHEQUES_DOC,
                "modo": "consulta_puntual_por_entidad_y_numero",
                "nota": "Consulta puntual por código de entidad financiera y número de cheque.",
            },
        ],
        "errores_recoleccion": errores,
        "faltantes": (
            ["Ninguno en las APIs públicas monetarias, cambiarias y de transparencia consultadas."]
            if not errores else errores
        ),
    }


def ejecutar(raiz=RAIZ_POR_DEFECTO, desde_dir=None):
    fetched_at = datetime.now(timezone.utc).isoformat()
    mon, series_map, cot, pf, inf_html, errores = cargar_insumos(desde_dir=desde_dir)
    data = normalizar_bcra(mon, series_map, cot, pf, inf_html, errores, fetched_at)
    out = os.path.join(raiz, "data", "bcra_oficial.json")
    tmp = out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    os.replace(tmp, out)
    return data


def main():
    ap = argparse.ArgumentParser(description="Recolector oficial de APIs públicas del BCRA (NEWAR)")
    ap.add_argument("--raiz", default=RAIZ_POR_DEFECTO, help="Raíz del repositorio")
    ap.add_argument("--desde-dir", default=None, help="Directorio local con respuestas JSON/HTML para modo offline")
    args = ap.parse_args()
    data = ejecutar(raiz=os.path.abspath(args.raiz), desde_dir=args.desde_dir)
    print(
        f"OK — bcra_oficial.json ({len(data['variables'])} variables clave de {data['catalogo_total_variables']}, "
        f"{len(data['cotizaciones']['detalle'])} divisas al {data['cotizaciones']['fecha']}, "
        f"{data['transparencia_plazos_fijos']['total_entidades_tradicional']} entidades de plazos fijos)."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
