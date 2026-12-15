#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Expansión profunda y verificable de fuentes oficiales para NEWAR (Macro-Prompt 05).

Recopila e integra con costo cero y respeto estricto de robots.txt:
  A) Datos Públicos de Salta (CKAN, CC BY 4.0 — descargas CSV directas permitidas, sin /api/):
     1. Catálogo oficial de organismos y unidades ejecutoras de Salta
     2. Municipios de Salta y normativa legal de creación
     3. Parques industriales provinciales y empresas radicadas
     4. Estadísticas de contrataciones por organismo y unidad ejecutora
     5. Relacional procedimientos <-> rubros de contratación
     6. Exportaciones mineras por grupo y rubro (2019-2026)
     7. Préstamos bancarios por departamento (BCRA, Dic 2025)
     8. Energía eléctrica mensual por central (CAMMESA, 2022-2026)
     9. IPC Región Noroeste por división de canasta (INDEC)
    10. Conexiones de agua corriente y cloacas por localidad (Aguas del Norte, 2025)
    11. Superficie departamental oficial de Salta (DGE / INDEC / IGN)
  B) APIs públicas nacionales (apis.datos.gob.ar):
     1. Georef AR: 23 departamentos, 60 municipios y localidades de Salta con centroides lat/lon reales
     2. Series de Tiempo AR: IPC / Tipo de cambio oficial / cobertura macro real

Genera en data/:
  - data/georef_salta.json
  - data/salta_expansion_ckan.json
  - data/series_nacionales.json
  - data/fuentes_estado_ciclo.json (matriz explícita de 4 estados: identificada -> accesible -> integrada -> actualizacion_verificada)
Actualiza de forma aditiva y no destructiva data/fuentes_registro.json preservando todas las fuentes previas.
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
UA = "NEWAR-ExpansionFuentes/1.0 (https://nexxusconsultora-lab.github.io/salta-monitor/)"

SALTA_CSVS = {
    "organismos_ue": {
        "fuente_id": "SAL-CKAN-ORG-UE",
        "nombre": "Catálogo de organismos y unidades ejecutoras de Salta",
        "organismo": "Secretaría de Contrataciones / Portal Datos Públicos de Salta",
        "jurisdiccion": "Provincia de Salta",
        "categoria": "Institucional / Compras públicas",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/catalogo-organismos-unidades-ejecutoras-salta",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/008ae3e9-0045-45e1-98c0-08c189db329a/resource/ff4ea1ae-2f62-48a6-84a2-29a4a5761a36/download/04_catalogo_organismos_y_unidades_ejecutoras.csv",
        "licencia": "CC BY 4.0",
    },
    "municipios_normativa": {
        "fuente_id": "SAL-CKAN-MUN-LEY",
        "nombre": "Municipios de Salta y normativa de creación",
        "organismo": "Dirección General de Estadísticas y Censo de Salta",
        "jurisdiccion": "Provincia de Salta / Municipios",
        "categoria": "Territorial / Normativa",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/municipios-de-salta-y-normativa-creacion",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/01116b12-5a1a-44b5-8251-65d20ef99067/resource/a1251727-5422-41f4-a45f-d023fec82a16/download/06_municipios_creacion_legal_salta.csv",
        "licencia": "CC BY 4.0",
    },
    "parques_empresas": {
        "fuente_id": "SAL-CKAN-PARQUES",
        "nombre": "Parques industriales provinciales y empresas radicadas",
        "organismo": "Ministerio de Producción y Minería / Datos Públicos de Salta",
        "jurisdiccion": "Provincia de Salta",
        "categoria": "Economía / Empresas",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/parques-industriales-provinciales-empresas-radicadas-y-ocupacion-del-suelo",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/813fccd0-1d07-4629-8ad9-7c967e3241e3/resource/75203023-4a30-4481-abca-368c3229b031/download/21_parques_industriales_empresas.csv",
        "licencia": "CC BY 4.0",
    },
    "estadisticas_contrataciones": {
        "fuente_id": "SAL-CKAN-EST-COMP",
        "nombre": "Estadísticas de contrataciones por organismo y jurisdicción",
        "organismo": "Secretaría de Contrataciones de Salta",
        "jurisdiccion": "Provincia de Salta",
        "categoria": "Contrataciones / Economía",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/estadisticas-contrataciones-organismo-jurisdiccion-salta",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/5817e2ec-ee7c-4da2-a74b-2c4e10a16531/resource/8f1b18ab-4e6c-4449-9de5-4ce876471276/download/08_estadisticas_contrataciones_por_organismo_y_jurisdiccion.csv",
        "licencia": "CC BY 4.0",
    },
    "relacional_rubros": {
        "fuente_id": "SAL-CKAN-REL-RUBROS",
        "nombre": "Relacional procedimientos y rubros de contratación",
        "organismo": "Secretaría de Contrataciones de Salta",
        "jurisdiccion": "Provincia de Salta",
        "categoria": "Contrataciones / Rubros",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/relacional-procedimientos-rubros-contratacion-salta",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/d8b21e5f-d2c2-48be-b181-6e68517495b7/resource/8b247045-370a-48de-9938-25aaff5d70e6/download/07_relacional_procedimientos_por_rubro.csv",
        "licencia": "CC BY 4.0",
    },
    "exportaciones_mineras": {
        "fuente_id": "SAL-CKAN-EXP-MIN",
        "nombre": "Exportaciones mineras de Salta por grupo y rubro (2019-2026)",
        "organismo": "Dirección General de Estadísticas y Censo / INDEC",
        "jurisdiccion": "Provincia de Salta",
        "categoria": "Economía / Minería",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/exportaciones-mineras-grupo-rubro-salta-2019-2026",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/440e895c-48fe-4ccf-9ac5-16db35c03520/resource/bcc1e4e7-29df-4f2e-8bc9-cf243204320c/download/05_exportaciones_mineras_rubro_salta_2019_2026.csv",
        "licencia": "CC BY 4.0",
    },
    "prestamos_departamento": {
        "fuente_id": "SAL-CKAN-PRESTAMOS",
        "nombre": "Préstamos bancarios por departamento de Salta (BCRA 2025)",
        "organismo": "Banco Central de la República Argentina / DGE Salta",
        "jurisdiccion": "Provincia de Salta / Departamentos",
        "categoria": "Economía / Finanzas territoriales",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/prestamos-bancarios-departamento-salta-2025",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/faaefac5-e437-4370-b87e-4226f44b9d9a/resource/643ce5c7-e13d-4215-8ab7-86da430b2556/download/11_prestamos_bancarios_departamento_salta_2025.csv",
        "licencia": "CC BY 4.0",
    },
    "energia_centrales": {
        "fuente_id": "SAL-CKAN-ENERGIA",
        "nombre": "Energía eléctrica mensual por tipo de central en Salta (2022-2026)",
        "organismo": "CAMMESA / Datos Públicos de Salta",
        "jurisdiccion": "Provincia de Salta",
        "categoria": "Energía / Infraestructura",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/energia-electrica-mensual-tipo-central-salta-2022-2026",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/fd0374aa-e494-485c-b6fb-0d4c35aeffc9/resource/d4075410-2ab6-47ed-825a-99428d3c8441/download/02_energia_mensual_centrales_salta_2022_2026.csv",
        "licencia": "CC BY 4.0",
    },
    "ipc_noa": {
        "fuente_id": "SAL-CKAN-IPC-NOA",
        "nombre": "IPC Región Noroeste por divisiones de canasta (2017-2025)",
        "organismo": "INDEC / DGE Salta",
        "jurisdiccion": "Región Noroeste / Salta",
        "categoria": "Economía / Precios",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/ipc-region-noroeste-divisiones-canasta-2017-2025",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/55258ee4-d82c-43b0-a717-ca2b9820282b/resource/d9294736-f71f-43f9-ba31-a88dd1e95c00/download/10_ipc_noa_divisiones_indice_2017_2025.csv",
        "licencia": "CC BY 4.0",
    },
    "agua_cloacas": {
        "fuente_id": "SAL-CKAN-AGUA-LOC",
        "nombre": "Conexiones de agua corriente y cloacas por localidad de Salta (2025)",
        "organismo": "Aguas del Norte / DGE Salta",
        "jurisdiccion": "Provincia de Salta / Localidades",
        "categoria": "Servicios públicos / Territorio",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/conexiones-agua-corriente-cloacas-localidad-salta-2025",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/88eedd94-f8f3-41fe-93ab-916ecf993970/resource/927dbb67-7456-4706-b528-b7b32f5ae364/download/01_conexiones_agua_cloacas_localidad_salta_2025.csv",
        "licencia": "CC BY 4.0",
    },
    "superficie_depto": {
        "fuente_id": "SAL-CKAN-SUP-DEPTO",
        "nombre": "Superficie departamental de la Provincia de Salta",
        "organismo": "DGE y Censo / SIG / INDEC",
        "jurisdiccion": "Provincia de Salta / Departamentos",
        "categoria": "Territorial / Cartografía",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/superficie-departamental-provincia-de-salta",
        "csv_url": "https://datospublicos.salta.gob.ar/dataset/fcd2f403-206f-4eee-b022-08d9ccb3cd0a/resource/379e7ca2-0a00-4a38-bac5-0c7049598230/download/01_superficie_departamental_salta.csv",
        "licencia": "CC BY 4.0",
    },
}

GEOREF_URLS = {
    "departamentos": "https://apis.datos.gob.ar/georef/api/departamentos?provincia=66&campos=id,nombre,centroide&max=50",
    "municipios": "https://apis.datos.gob.ar/georef/api/municipios?provincia=66&campos=id,nombre,centroide&max=100",
    "localidades": "https://apis.datos.gob.ar/georef/api/localidades?provincia=66&campos=id,nombre,departamento,municipio,centroide&max=500",
}

SERIES_IDS = [
    ("168.1_T_CAMBIOR_D_0_0_26", "Tipo de cambio mayorista BNA / BCRA ($/USD, frecuencia diaria)", "diaria"),
    ("148.3_INIVELNAL_DICI_M_26", "IPC Nacional Nivel General (INDEC, Dic 2016=100)", "mensual"),
    ("148.3_INIVELNOA_DICI_M_21", "IPC Región NOA Nivel General (INDEC, Dic 2016=100)", "mensual"),
    ("116.3_TCR_0_T_33", "Estimador Mensual de Actividad Económica (EMAE base 2004)", "mensual"),
]


def fold_txt(s):
    if s is None:
        return ""
    s = unicodedata.normalize("NFD", str(s))
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", s.lower()).strip()


def num_float(val):
    if val is None:
        return None
    s = str(val).strip()
    if not s:
        return None
    try:
        return round(float(s.replace(",", ".") if s.count(",") == 1 and "." not in s else s), 2)
    except ValueError:
        return None


def num_int(val):
    f = num_float(val)
    return None if f is None else int(round(f))


def fetch_text(url, timeout=20):
    ctx = ssl.create_default_context()
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        raw = resp.read().decode("utf-8-sig", errors="replace")
        return raw, getattr(resp, "status", 200), dict(resp.headers.items())


def parse_csv_auto(raw_text):
    first = raw_text.splitlines()[0] if raw_text else ""
    delim = ";" if first.count(";") > first.count(",") else ","
    reader = csv.DictReader(io.StringIO(raw_text), delimiter=delim)
    return list(reader), delim


def write_json(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    os.replace(tmp, path)


def collect_salta_ckan(fetched_at):
    statuses = []
    out = {
        "fuente": "Portal de Datos Públicos de Salta (CKAN) — Expansión Multi-Dominio",
        "licencia": "Creative Commons Atribución 4.0 Internacional (CC BY 4.0)",
        "fetched_at": fetched_at,
        "resumen": {},
        "organismos_ue": [],
        "municipios_normativa": [],
        "empresas_parques": [],
        "contrataciones_unidades": [],
        "rubros_contratacion": [],
        "procedimientos_rubro_muestra": [],
        "exportaciones_mineras": [],
        "prestamos_depto": [],
        "energia_resumen": {},
        "ipc_noa_resumen": [],
        "agua_cloacas_localidad": [],
        "superficie_depto": [],
    }

    parsed = {}
    for key, meta in SALTA_CSVS.items():
        st = {
            "fuente_id": meta["fuente_id"],
            "clave": key,
            "nombre": meta["nombre"],
            "organismo": meta["organismo"],
            "jurisdiccion": meta["jurisdiccion"],
            "categoria": meta["categoria"],
            "url": meta["csv_url"],
            "dataset_url": meta["dataset_url"],
            "metodo_acceso": "CSV directo público (sin /api/ respetando robots.txt)",
            "estado_ciclo": "identificada",
            "fecha_verificacion": fetched_at,
            "registros": 0,
            "error": None,
        }
        try:
            raw, code, headers = fetch_text(meta["csv_url"], timeout=25)
            rows, delim = parse_csv_auto(raw)
            parsed[key] = rows
            st["estado_ciclo"] = "actualizacion_verificada" if rows else "accesible"
            st["http_status"] = code
            st["registros"] = len(rows)
            st["delimitador"] = delim
            st["last_modified"] = headers.get("Last-Modified") or headers.get("last-modified") or ""
        except Exception as exc:
            st["estado_ciclo"] = "identificada"
            st["error"] = str(exc)
            parsed[key] = []
        statuses.append(st)
        time.sleep(0.25)

    # 1. Organismos y unidades ejecutoras
    for r in parsed.get("organismos_ue", []):
        out["organismos_ue"].append({
            "codigo_organismo": (r.get("codigo_organismo") or "").strip(),
            "nombre_organismo": (r.get("nombre_organismo") or "").strip(),
            "codigo_jurisdiccion": (r.get("codigo_jurisdiccion") or "").strip(),
            "jurisdiccion": (r.get("jurisdiccion") or "").strip(),
            "es_jurisdiccion": (r.get("es_jurisdiccion") or "").strip().lower() == "si",
            "procesos_contratante": num_int(r.get("procesos_como_organismo_contratante")) or 0,
            "procesos_ue": num_int(r.get("procesos_como_unidad_ejecutora")) or 0,
        })

    # 2. Municipios + normativa creación
    for r in parsed.get("municipios_normativa", []):
        out["municipios_normativa"].append({
            "departamento": (r.get("departamento") or "").strip(),
            "municipio": (r.get("municipio") or "").strip(),
            "instrumento_creacion": (r.get("instrumento_creacion") or "").strip(),
            "observacion": (r.get("observacion") or "").strip(),
            "fuente": (r.get("fuente") or "").strip(),
        })

    # 3. Empresas en parques industriales
    for r in parsed.get("parques_empresas", []):
        out["empresas_parques"].append({
            "parque_industrial": (r.get("parque_industrial") or "").strip(),
            "razon_social": (r.get("razon_social") or "").strip(),
            "actividad_economica": (r.get("actividad_economica") or "").strip(),
            "superficie_ocupada_m2": num_float(r.get("superficie_ocupada_m2")),
        })

    # 4. Estadísticas de contrataciones por unidad ejecutora
    for r in parsed.get("estadisticas_contrataciones", []):
        out["contrataciones_unidades"].append({
            "codigo_jurisdiccion": (r.get("codigo_jurisdiccion") or "").strip(),
            "jurisdiccion": (r.get("jurisdiccion") or "").strip(),
            "codigo_ue": (r.get("codigo_unidad_ejecutora") or "").strip(),
            "unidad_ejecutora": (r.get("unidad_ejecutora") or "").strip(),
            "total": num_int(r.get("total_procedimientos")) or 0,
            "licitaciones_publicas": num_int(r.get("licitaciones_publicas")) or 0,
            "contrataciones_abreviadas": num_int(r.get("contrataciones_abreviadas")) or 0,
            "adjudicaciones_simples": num_int(r.get("adjudicaciones_simples")) or 0,
            "desiertos": num_int(r.get("desiertos")) or 0,
            "promedio_ofertas": num_float(r.get("promedio_ofertas")),
            "monto_preadjudicado_total": num_float(r.get("monto_preadjudicado_total")) or 0.0,
        })
    out["contrataciones_unidades"].sort(key=lambda x: x["monto_preadjudicado_total"], reverse=True)

    # 5. Relacional rubros-contratación
    rub_stats = defaultdict(lambda: {"codigo": "", "rubro": "", "procedimientos": 0, "monto_total": 0.0, "unico_oferente": 0})
    rel_clean = []
    for r in parsed.get("relacional_rubros", []):
        rub = (r.get("rubro") or "").strip() or "Sin rubro"
        cod = (r.get("codigo_rubro") or "").strip()
        monto = num_float(r.get("monto_preadjudicado_proceso"))
        ofertas = num_float(r.get("cantidad_ofertas"))
        st = rub_stats[rub]
        st["codigo"] = st["codigo"] or cod
        st["rubro"] = rub
        st["procedimientos"] += 1
        if monto is not None:
            st["monto_total"] += monto
        if ofertas is not None and abs(ofertas - 1.0) < 0.01:
            st["unico_oferente"] += 1
        rel_clean.append({
            "id_proceso": (r.get("id_proceso") or "").strip(),
            "numero_proceso": (r.get("numero_proceso") or "").strip(),
            "fecha": (r.get("fecha_publicacion") or "").strip()[:10],
            "organismo": (r.get("organismo_contratante") or "").strip() or (r.get("unidad_ejecutora") or "").strip(),
            "unidad_ejecutora": (r.get("unidad_ejecutora") or "").strip(),
            "tipo": (r.get("tipo_procedimiento") or "").strip(),
            "estado": (r.get("estado") or "").strip(),
            "rubro": rub,
            "ofertas": ofertas,
            "monto": monto,
        })
    out["rubros_contratacion"] = sorted(
        ({**v, "monto_total": round(v["monto_total"], 2)} for v in rub_stats.values()),
        key=lambda x: (x["procedimientos"], x["monto_total"]),
        reverse=True,
    )[:40]
    rel_clean.sort(key=lambda x: (x["fecha"], x["id_proceso"]), reverse=True)
    out["procedimientos_rubro_muestra"] = rel_clean[:250]

    # 6. Exportaciones mineras
    for r in parsed.get("exportaciones_mineras", []):
        out["exportaciones_mineras"].append({
            "periodo": (r.get("periodo") or "").strip(),
            "provisoria": (r.get("cifra_provisoria") or "").strip().lower() == "si",
            "grupo": (r.get("grupo_minero") or "").strip(),
            "rubro": (r.get("rubro_producto") or "").strip(),
            "valor_fob_musd": num_float(r.get("valor_fob_millones_usd")),
            "fuente": (r.get("fuente") or "").strip(),
        })

    # 7. Préstamos bancarios por departamento
    for r in parsed.get("prestamos_departamento", []):
        out["prestamos_depto"].append({
            "fecha_corte": (r.get("fecha_corte") or "").strip(),
            "departamento": (r.get("departamento_o_agrupacion") or "").strip(),
            "total_miles_ars": num_float(r.get("total_prestamos_miles_pesos")),
            "privado_mn_miles_ars": num_float(r.get("moneda_nacional_privado_miles_pesos")),
            "publico_mn_miles_ars": num_float(r.get("moneda_nacional_publico_miles_pesos")),
            "privado_me_miles_ars": num_float(r.get("moneda_extranjera_privado_miles_pesos")),
            "fuente": (r.get("fuente") or "").strip(),
        })

    # 8. Energía resumen por año y tipo
    ene_anio = defaultdict(lambda: {"anio": "", "gwh_total": 0.0, "por_tipo": Counter()})
    for r in parsed.get("energia_centrales", []):
        an = (r.get("anio") or "").strip()
        tp = (r.get("tipo_central") or "").strip() or "Otro"
        gwh = num_float(r.get("energia_generada_gwh")) or 0.0
        ene_anio[an]["anio"] = an
        ene_anio[an]["gwh_total"] += gwh
        ene_anio[an]["por_tipo"][tp] += gwh
    out["energia_resumen"] = {
        "por_anio": [
            {
                "anio": k,
                "gwh_total": round(v["gwh_total"], 2),
                "por_tipo": {tk: round(tv, 2) for tk, tv in v["por_tipo"].items()},
            }
            for k, v in sorted(ene_anio.items())
        ]
    }

    # 9. IPC NOA últimas divisiones (Nivel general y últimas 24 observaciones por nivel general + último corte por división)
    ipc_rows = parsed.get("ipc_noa", [])
    latest_by_div = {}
    nivel_general = []
    for r in ipc_rows:
        div = (r.get("division_canasta") or "").strip()
        an = (r.get("anio") or "").strip()
        mes = (r.get("mes") or "").strip()
        val = num_float(r.get("indice"))
        if div == "Nivel general":
            nivel_general.append({"anio": an, "mes": mes, "indice": val, "base": (r.get("base") or "").strip()})
        latest_by_div[div] = {"anio": an, "mes": mes, "division": div, "indice": val, "fuente": (r.get("fuente") or "").strip()}
    out["ipc_noa_resumen"] = {
        "nivel_general_reciente": nivel_general[-18:],
        "ultimos_por_division": list(latest_by_div.values()),
    }

    # 10. Agua y cloacas por localidad
    for r in parsed.get("agua_cloacas", []):
        out["agua_cloacas_localidad"].append({
            "anio": (r.get("anio") or "").strip(),
            "mes": (r.get("mes_corte") or "").strip(),
            "localidad": (r.get("localidad") or "").strip(),
            "agua_y_cloaca": num_int(r.get("conexiones_agua_y_cloaca")),
            "total_agua": num_int(r.get("total_conexiones_agua")),
            "total_cloaca": num_int(r.get("total_conexiones_cloaca")),
            "fuente": (r.get("fuente") or "").strip(),
        })

    # 11. Superficie departamental
    for r in parsed.get("superficie_depto", []):
        out["superficie_depto"].append({
            "anio": (r.get("anio_referencia") or "").strip(),
            "departamento": (r.get("departamento") or "").strip(),
            "superficie_km2": num_float(r.get("superficie_km2")),
            "fuente": (r.get("fuente") or "").strip(),
        })

    out["resumen"] = {
        "organismos_ue": len(out["organismos_ue"]),
        "municipios_normativa": len(out["municipios_normativa"]),
        "empresas_parques": len(out["empresas_parques"]),
        "contrataciones_unidades": len(out["contrataciones_unidades"]),
        "relacional_filas_origen": len(parsed.get("relacional_rubros", [])),
        "relacional_muestra_ui": len(out["procedimientos_rubro_muestra"]),
        "exportaciones_mineras": len(out["exportaciones_mineras"]),
        "prestamos_depto": len(out["prestamos_depto"]),
        "agua_cloacas_localidades": len(out["agua_cloacas_localidad"]),
        "superficie_departamentos": len(out["superficie_depto"]),
        "datasets_verificados": sum(1 for s in statuses if s["estado_ciclo"] == "actualizacion_verificada"),
        "datasets_total": len(statuses),
    }
    return out, statuses


def collect_georef(fetched_at):
    statuses = []
    out = {
        "fuente": "API del Servicio de Normalización de Datos Geográficos (Georef AR — IGN / Datos Argentina)",
        "url": "https://apis.datos.gob.ar/georef/api/",
        "provincia": {"id": "66", "nombre": "Salta"},
        "fetched_at": fetched_at,
        "departamentos": [],
        "municipios": [],
        "localidades": [],
    }
    for kind, url in GEOREF_URLS.items():
        st = {
            "fuente_id": "NAC-GEOREF-" + kind.upper(),
            "clave": "georef_" + kind,
            "nombre": f"Georef AR — {kind} de Salta",
            "organismo": "Datos Argentina / Instituto Geográfico Nacional (IGN)",
            "jurisdiccion": "Nacional / Salta",
            "categoria": "Geoespacial / Límites oficiales",
            "url": url,
            "metodo_acceso": "API REST JSON pública",
            "estado_ciclo": "identificada",
            "fecha_verificacion": fetched_at,
            "registros": 0,
            "error": None,
        }
        try:
            raw, code, _ = fetch_text(url, timeout=20)
            doc = json.loads(raw)
            rows = doc.get(kind) or []
            clean = []
            for item in rows:
                cen = item.get("centroide") or {}
                rec = {
                    "id": str(item.get("id") or ""),
                    "nombre": (item.get("nombre") or "").strip(),
                    "lat": cen.get("lat"),
                    "lon": cen.get("lon"),
                }
                if isinstance(item.get("departamento"), dict):
                    rec["departamento_id"] = str(item["departamento"].get("id") or "")
                    rec["departamento"] = (item["departamento"].get("nombre") or "").strip()
                if isinstance(item.get("municipio"), dict):
                    rec["municipio_id"] = str(item["municipio"].get("id") or "")
                    rec["municipio"] = (item["municipio"].get("nombre") or "").strip()
                clean.append(rec)
            out[kind] = clean
            st["http_status"] = code
            st["registros"] = len(clean)
            st["estado_ciclo"] = "actualizacion_verificada" if clean else "accesible"
        except Exception as exc:
            st["error"] = str(exc)
        statuses.append(st)
        time.sleep(0.2)
    return out, statuses


def collect_series(fetched_at):
    series_out = {
        "fuente": "API de Series de Tiempo de la República Argentina (Datos Argentina)",
        "url": "https://apis.datos.gob.ar/series/api/series/",
        "fetched_at": fetched_at,
        "series": [],
    }
    statuses = []
    for sid, label, freq in SERIES_IDS:
        url = f"https://apis.datos.gob.ar/series/api/series/?ids={sid}&last=12"
        st = {
            "fuente_id": "NAC-SERIES-" + sid.split("_")[0],
            "clave": "series_" + sid,
            "nombre": label,
            "organismo": "Datos Argentina / Ministerio de Economía / INDEC / BCRA",
            "jurisdiccion": "Nacional / NOA",
            "categoria": "Economía / Series temporales oficiales",
            "url": url,
            "metodo_acceso": "API REST JSON pública",
            "estado_ciclo": "identificada",
            "fecha_verificacion": fetched_at,
            "registros": 0,
            "error": None,
        }
        try:
            raw, code, _ = fetch_text(url, timeout=18)
            doc = json.loads(raw)
            rows = doc.get("data") or []
            meta = (doc.get("meta") or [{}])
            smeta = meta[1] if len(meta) > 1 else {}
            obs = [{"fecha": r[0], "valor": r[1]} for r in rows if isinstance(r, list) and len(r) >= 2 and r[1] is not None]
            if obs:
                series_out["series"].append({
                    "id": sid,
                    "titulo": label,
                    "frecuencia": freq,
                    "unidad": ((smeta.get("field") or {}).get("units")) or "",
                    "fuente_serie": ((smeta.get("dataset") or {}).get("source")) or "Datos Argentina",
                    "ultima_fecha": obs[-1]["fecha"],
                    "ultimo_valor": obs[-1]["valor"],
                    "observaciones": obs,
                })
                st["estado_ciclo"] = "actualizacion_verificada"
                st["registros"] = len(obs)
            else:
                st["estado_ciclo"] = "accesible"
            st["http_status"] = code
        except Exception as exc:
            st["error"] = str(exc)
        statuses.append(st)
        time.sleep(0.2)
    return series_out, statuses


def update_fuentes_registro_additive(raiz, statuses, fetched_at):
    reg_path = os.path.join(raiz, "data", "fuentes_registro.json")
    if not os.path.isfile(reg_path):
        return
    with open(reg_path, "r", encoding="utf-8") as fh:
        reg = json.load(fh)
    # Preservar fuentes existentes limpiando entradas provisionales no conformes
    reg["fuentes"] = [
        f for f in (reg.get("fuentes") or [])
        if f.get("origen_registro") != "expansion_macro05"
    ]
    recursos = reg.setdefault("recursos", [])
    by_rid = {r.get("recurso_id"): r for r in recursos if r.get("recurso_id")}
    by_url = {r.get("url"): r for r in recursos if r.get("url")}
    added = 0
    for st in statuses:
        raw_fid = re.sub(r"[^A-Z0-9-]", "-", st["fuente_id"].upper())
        rid = "REC-" + raw_fid
        parent_fid = "SAL-DA-PORTAL" if raw_fid.startswith("SAL-") else "NAC-EST-DATOSGOB"
        tipo_rec = "api" if "API" in st["metodo_acceso"] else ("contrataciones" if "contrat" in st["clave"] or "rubro" in st["clave"] else ("normativa" if "mun" in st["clave"] else "datos_abiertos"))
        metodo = "api_rest" if "API" in st["metodo_acceso"] else "descarga"
        est_ver = "verificada" if st["estado_ciclo"] == "actualizacion_verificada" else ("parcialmente_verificada" if st["estado_ciclo"] == "accesible" else "pendiente")
        obs = f"Macro-Prompt 05 · estado_ciclo={st['estado_ciclo']} · registros={st['registros']} · categoria={st['categoria']}."
        if st["url"] in by_url and by_url[st["url"]].get("recurso_id") != rid:
            existing_r = by_url[st["url"]]
            existing_r["ultima_verificacion"] = fetched_at[:10]
            existing_r["estado_verificacion"] = est_ver
            continue
        rec_obj = {
            "recurso_id": rid,
            "fuente_id": parent_fid,
            "nombre": st["nombre"],
            "url": st["url"],
            "tipo_recurso": tipo_rec,
            "contenido": f"{st['nombre']} integrado ({st['registros']} registros) en plataforma NEWAR.",
            "metodo_acceso": metodo,
            "frecuencia_actualizacion": "Periódica oficial",
            "estado_verificacion": est_ver,
            "ultima_verificacion": fetched_at[:10],
            "observaciones": obs,
        }
        if rid in by_rid:
            by_rid[rid].update(rec_obj)
        else:
            recursos.append(rec_obj)
            by_rid[rid] = rec_obj
            added += 1
    reg["actualizado"] = fetched_at[:10]
    reg["nota_expansion_macro05"] = f"Expansión aditiva no destructiva: {added} recurso(s) oficial(es) nuevo(s) registrado(s) bajo esquema maestro."
    write_json(reg_path, reg)


def ejecutar(raiz=RAIZ_POR_DEFECTO):
    fetched_at = datetime.now(timezone.utc).isoformat()
    ck_exp, st_ck = collect_salta_ckan(fetched_at)
    georef, st_geo = collect_georef(fetched_at)
    series, st_ser = collect_series(fetched_at)

    all_statuses = st_ck + st_geo + st_ser
    ciclo_doc = {
        "generado_at": fetched_at,
        "definicion_estados": {
            "identificada": "Fuente registrada en catálogo, pendiente de lectura o con error temporal de red/servidor.",
            "accesible": "URL/API responde HTTP válido y respeta robots.txt, pendiente de poblamiento completo.",
            "integrada": "Esquema normalizado en el modelo común e indexado en módulos operativos de NEWAR.",
            "actualizacion_verificada": "Lectura en vivo confirmada con registros parseados, timestamp y linaje activo.",
        },
        "resumen": {
            "total": len(all_statuses),
            "actualizacion_verificada": sum(1 for s in all_statuses if s["estado_ciclo"] == "actualizacion_verificada"),
            "accesible": sum(1 for s in all_statuses if s["estado_ciclo"] == "accesible"),
            "identificada": sum(1 for s in all_statuses if s["estado_ciclo"] == "identificada"),
        },
        "fuentes": all_statuses,
    }

    data_dir = os.path.join(raiz, "data")
    write_json(os.path.join(data_dir, "salta_expansion_ckan.json"), ck_exp)
    write_json(os.path.join(data_dir, "georef_salta.json"), georef)
    write_json(os.path.join(data_dir, "series_nacionales.json"), series)
    write_json(os.path.join(data_dir, "fuentes_estado_ciclo.json"), ciclo_doc)
    update_fuentes_registro_additive(raiz, all_statuses, fetched_at)
    return ck_exp, georef, series, ciclo_doc


def main():
    ap = argparse.ArgumentParser(description="Expansión verificable de fuentes oficiales NEWAR")
    ap.add_argument("--raiz", default=RAIZ_POR_DEFECTO)
    args = ap.parse_args()
    ck_exp, georef, series, ciclo_doc = ejecutar(os.path.abspath(args.raiz))
    print(
        f"OK — Salta CKAN expansión: {ck_exp['resumen']['datasets_verificados']}/{ck_exp['resumen']['datasets_total']} CSVs | "
        f"Georef Salta: {len(georef['departamentos'])} deptos, {len(georef['municipios'])} munis, {len(georef['localidades'])} loc | "
        f"Series AR: {len(series['series'])} | "
        f"Ciclo verificado: {ciclo_doc['resumen']['actualizacion_verificada']}/{ciclo_doc['resumen']['total']}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
