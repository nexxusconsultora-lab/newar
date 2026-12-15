#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Colector OSINT de expansión global a costo cero para NEWAR (Macro-Prompt 06).

Recopila y normaliza datos reales de fuentes abiertas verificadas (sin claves de pago,
sin scraping invasivo, respetando robots.txt, licencias y uso comercial):
  1. ROR v2 API (CC0) -> Universidades, centros CONICET, organismos públicos, ONGs (Salta + Argentina)
  2. GLEIF LEI API (CC0) -> Empresas registradas, fondos e instituciones con identificador legal (Argentina / Salta)
  3. Banco Mundial Projects & Operations API (CC BY 4.0) -> Proyectos activos/cerrados Argentina y Salta
  4. Banco Mundial Procurement Notices & Contract Awards (CC BY 4.0) -> Convocatorias abiertas/adjudicaciones AR
  5. Banco Interamericano de Desarrollo (BID/IDB) Open Data CKAN (CC BY 4.0) -> Proyectos + Adjudicaciones AR/Salta
  6. IATI Open Data vía d-portal (Open IATI) -> Proyectos de cooperación, ONGs y donantes en Argentina y Salta
  7. Grants.gov API pública (US Federal Public Domain 17 USC 105) -> Convocatorias vigentes y vencidas verificadas
  8. Banco Mundial Indicators API v2 (CC BY 4.0) + UN SDG API -> Atlas estadístico global (ARG, LatAm, Mundo)
  9. Datos Públicos de Salta CKAN CSVs directos (CC BY 4.0, sin /api/) -> Agroindustria (soja, azúcar/alcohol)

Genera / actualiza de forma aditiva y atómica:
  - data/atlas_osint.json
  - data/fuentes_estado_ciclo.json (matriz de 8 etapas de verificación + licencia + uso_comercial)
  - data/fuentes_registro.json (solo altas nuevas válidas contra esquema, sin duplicar URLs canónicas)
"""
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
import urllib.parse
import urllib.request
from datetime import datetime, timezone

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
UA = "NEWAR-AtlasOSINT/1.0 (https://nexxusconsultora-lab.github.io/salta-monitor/)"

SALTA_AGRO_CSVS = {
    "soja_salta": {
        "fuente_id": "SAL-CKAN-SOJA",
        "nombre": "Producción de soja en Salta por campaña (1969-2025)",
        "url": "https://datospublicos.salta.gob.ar/dataset/e86a6048-b165-46a7-9c11-50d48ec271be/resource/c7f273ed-1b38-4df5-8bc6-29322c3ee370/download/08_produccion_soja_campanas_salta_1969_2025.csv",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/produccion-soja-superficie-rendimiento-salta-1969-2025",
    },
    "azucar_salta": {
        "fuente_id": "SAL-CKAN-AZUCAR",
        "nombre": "Producción de azúcar y alcohol por ingenios en Salta (1990-2024)",
        "url": "https://datospublicos.salta.gob.ar/dataset/c4155df7-01bc-4365-9b71-1fccec55bb1a/resource/714e5570-516e-447a-ba59-6ddfe33eb69a/download/05_produccion_azucar_alcohol_ingenios_salta_1990_2024.csv",
        "dataset_url": "https://datospublicos.salta.gob.ar/dataset/produccion-azucar-alcohol-ingenios-salta-1990-2024",
    },
}

WB_INDICATORS = [
    ("NY.GDP.MKTP.CD", "PIB nominal (USD corrientes)", "USD", "Macroeconomía y Comercio"),
    ("NY.GDP.PCAP.CD", "PIB per cápita (USD corrientes)", "USD", "Macroeconomía y Comercio"),
    ("FP.CPI.TOTL.ZG", "Inflación precios al consumidor (anual %)", "%", "Macroeconomía y Comercio"),
    ("NE.EXP.GNFS.ZS", "Exportaciones de bienes y servicios (% PIB)", "% PIB", "Macroeconomía y Comercio"),
    ("BX.KLT.DINV.WD.GD.ZS", "Inversión Extranjera Directa neta (% PIB)", "% PIB", "Financiamiento e Inversión"),
    ("FS.AST.PRVT.GD.ZS", "Crédito doméstico al sector privado (% PIB)", "% PIB", "Financiamiento e Inversión"),
    ("NY.GDP.MINR.RT.ZS", "Rentas minerales (% PIB)", "% PIB", "Minería y Energía"),
    ("EG.FEC.RNEW.ZS", "Consumo de energía renovable (% total)", "%", "Minería y Energía"),
    ("NV.AGR.TOTL.ZS", "Agricultura, silvicultura y pesca valor agregado (% PIB)", "% PIB", "Agroindustria y Territorio"),
    ("GB.XPD.RSDV.GD.ZS", "Gasto en Investigación y Desarrollo (% PIB)", "% PIB", "Ciencia, Tecnología e Innovación"),
    ("TX.VAL.TECH.MF.ZS", "Exportaciones de alta tecnología (% export. manuf.)", "%", "Ciencia, Tecnología e Innovación"),
    ("IT.NET.USER.ZS", "Personas que usan Internet (% población)", "%", "Digitalización y Educación"),
    ("SE.TER.ENRR", "Matrícula bruta en educación terciaria (%)", "%", "Digitalización y Educación"),
    ("SI.POV.NAHC", "Incidencia de pobreza por línea nacional (%)", "%", "Sociedad y Desarrollo Humano"),
    ("SH.XPD.CHEX.GD.ZS", "Gasto corriente en salud (% PIB)", "% PIB", "Salud Pública y Bienestar"),
    ("SH.MED.BEDS.ZS", "Camas hospitalarias (por cada 1.000 habitantes)", "por 1.000 hab.", "Salud Pública y Bienestar"),
    ("SL.UEM.TOTL.ZS", "Tasa de desempleo total (% fuerza laboral, OIT)", "%", "Finanzas, Comercio y Economía"),
    ("EG.ELC.ACCS.ZS", "Acceso a electricidad (% población)", "%", "Infraestructura y Desarrollo Territorial"),
    ("EG.ELC.RNEW.ZS", "Producción de electricidad renovable (% total)", "%", "Energía y Transición Energética"),
]

WB_COUNTRIES = [
    ("ARG", "Argentina"),
    ("BRA", "Brasil"),
    ("CHL", "Chile"),
    ("URY", "Uruguay"),
    ("PER", "Perú"),
    ("BOL", "Bolivia"),
    ("MEX", "México"),
    ("COL", "Colombia"),
    ("USA", "Estados Unidos"),
    ("ESP", "España"),
    ("CHN", "China"),
    ("LCN", "América Latina y Caribe"),
    ("WLD", "Mundo"),
]

HTML_UNSAFE_RE = re.compile(
    r"<\s*/?\s*(?:script|iframe|object|embed|link|meta|base|form|style)\b|javascript\s*:|vbscript\s*:|on\w+\s*=",
    re.I,
)


def clean_str(v, max_len=420):
    if v is None:
        return ""
    s = re.sub(r"\s+", " ", str(v)).strip()
    if HTML_UNSAFE_RE.search(s):
        s = re.sub(r"<[^>]+>", " ", s)
        s = re.sub(r"\b(?:javascript|vbscript)\s*:", "", s, flags=re.I)
        s = re.sub(r"\bon\w+\s*=", "", s, flags=re.I)
        s = re.sub(r"\s+", " ", s).strip()
    return s[:max_len]


def fold_txt(s):
    t = unicodedata.normalize("NFD", str(s or ""))
    t = "".join(ch for ch in t if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", " ", t.lower())).strip()


def slug_id(s, max_len=64):
    return fold_txt(s).replace(" ", "-")[:max_len] or "sin-id"


def parse_float(val):
    if val is None or val == "":
        return None
    try:
        if isinstance(val, (int, float)):
            return float(val)
        s = str(val).strip().replace(" ", "")
        if "," in s and "." in s:
            s = s.replace(".", "").replace(",", ".")
        elif "," in s:
            s = s.replace(",", ".")
        return float(s)
    except Exception:
        return None


def iso_day(v):
    if not v:
        return ""
    s = str(v).strip()
    m = re.match(r"^(\d{4}-\d{2}-\d{2})", s)
    if m:
        return m.group(1)
    m2 = re.match(r"^(\d{2})/(\d{2})/(\d{4})$", s)
    if m2:
        return f"{m2.group(3)}-{m2.group(1)}-{m2.group(2)}"
    return ""


def normalize_url(url):
    if not url or not isinstance(url, str):
        return None
    p = urllib.parse.urlparse(url.strip())
    if p.scheme not in ("http", "https") or not p.netloc:
        return None
    host = p.netloc.lower()
    if host.startswith("www."):
        host = host[4:]
    path = p.path or "/"
    return urllib.parse.urlunparse(("https", host, path, "", p.query, ""))


def safe_url(u):
    s = str(u or "").strip()
    return s if re.match(r"^https?://[^\s<>'\"]+$", s, re.I) else ""


def http_get_json(url, timeout=18):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json,*/*;q=0.5"})
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        raw = resp.read()
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError:
            text = raw.decode("latin-1", errors="replace")
        return resp.status, json.loads(text)


def http_post_json(url, payload, timeout=16):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"User-Agent": UA, "Content-Type": "application/json", "Accept": "application/json"},
    )
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        return resp.status, json.loads(resp.read().decode("utf-8", errors="replace"))


def http_get_text(url, timeout=18):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        raw = resp.read()
        for enc in ("utf-8-sig", "utf-8", "latin-1"):
            try:
                return resp.status, raw.decode(enc)
            except UnicodeDecodeError:
                continue
        return resp.status, raw.decode("utf-8", errors="replace")


def classify_macro_ror(types, name):
    ts = {t.lower() for t in (types or [])}
    fn = fold_txt(name)
    if "company" in ts:
        return "empresas", "empresa"
    if "nonprofit" in ts or any(k in fn for k in ("fundacion", "asociacion", "federacion", "observatorio", "wikimedia", "proyungas")):
        return "sociedad_civil", ("fundacion" if "fundacion" in fn else "ong")
    if "education" in ts:
        return "conocimiento", "universidad"
    if "facility" in ts or "archive" in ts:
        return "conocimiento", "centro_investigacion"
    if "government" in ts:
        return "instituciones_publicas", "organismo_publico"
    if "funder" in ts:
        return "instituciones_publicas", "agencia_financiamiento"
    return "conocimiento", "instituto_academico"


def sector_from_text(text):
    f = fold_txt(text)
    if any(w in f for w in ("mineri", "litio", "mining", "mineral", "segemar", "geolog")):
        return "Minería y Recursos Críticos"
    if any(w in f for w in ("energi", "electric", "renovable", "gas", "petroleo", "solar", "hidrocarb")):
        return "Energía y Transición Energética"
    if any(w in f for w in ("agro", "agric", "soja", "azucar", "forest", "riego", "rural", "alimentos", "food", "yungas", "ambiente", "biodivers", "clima")):
        return "Agroindustria, Ambiente y Sostenibilidad"
    if any(w in f for w in ("educa", "univers", "ciencia", "tecnolog", "conicet", "investig", "beca", "literacy", "school", "digital")):
        return "Educación, Ciencia y Tecnología"
    if any(w in f for w in ("salud", "medic", "hospital", "sanitar", "nutric", "health", "pediatric", "childhood")):
        return "Salud Pública y Bienestar"
    if any(w in f for w in ("agua", "cloac", "vivienda", "transporte", "obra", "infraestruct", "municipio", "urbano", "territor", "provin")):
        return "Infraestructura y Desarrollo Territorial"
    if any(w in f for w in ("banco", "finan", "credit", "inversion", "mercado", "fondo", "econom", "comercio", "pyme", "export")):
        return "Finanzas, Comercio y Economía"
    return "Gobernanza, Sociedad Civil y Políticas Públicas"


def collect_ror(source_status):
    actores = []
    seen = set()
    queries = [
        ("Salta", "https://api.ror.org/v2/organizations?query=Salta"),
        ("AR-nonprofit-1", "https://api.ror.org/v2/organizations?filter=country.country_code:AR,types:nonprofit&page=1"),
        ("AR-nonprofit-2", "https://api.ror.org/v2/organizations?filter=country.country_code:AR,types:nonprofit&page=2"),
        ("AR-nonprofit-3", "https://api.ror.org/v2/organizations?filter=country.country_code:AR,types:nonprofit&page=3"),
        ("AR-government", "https://api.ror.org/v2/organizations?filter=country.country_code:AR,types:government"),
        ("AR-company", "https://api.ror.org/v2/organizations?filter=country.country_code:AR,types:company"),
        ("AR-funder", "https://api.ror.org/v2/organizations?filter=country.country_code:AR,types:funder"),
        ("AR-education-salta", "https://api.ror.org/v2/organizations?filter=country.country_code:AR,types:education&page=1"),
    ]
    total_fetched = 0
    last_err = None
    for tag, url in queries:
        try:
            _, data = http_get_json(url)
            items = data.get("items") or []
            total_fetched += len(items)
            for it in items:
                rid = clean_str(it.get("id"), 100)
                if not rid or rid in seen:
                    continue
                seen.add(rid)
                names = it.get("names") or []
                disp = next((n.get("value") for n in names if "ror_display" in (n.get("types") or [])), None)
                nombre = clean_str(disp or (names[0].get("value") if names else ""), 180)
                if not nombre:
                    continue
                aliases = sorted({clean_str(n.get("value"), 140) for n in names if n.get("value") and n.get("value") != nombre})[:6]
                locs = it.get("locations") or []
                geo = (locs[0].get("geonames_details") or {}) if locs else {}
                city = clean_str(geo.get("name"), 80) or "No disponible"
                subdiv = clean_str(geo.get("country_subdivision_name"), 80) or "Argentina"
                country = clean_str(geo.get("country_name"), 60) or "Argentina"
                links = it.get("links") or []
                web = next((safe_url(l.get("value")) for l in links if l.get("type") == "website" and safe_url(l.get("value"))), "")
                macro, subtipo = classify_macro_ror(it.get("types"), nombre)
                alcance = "Salta" if ("salta" in fold_txt(nombre + " " + city + " " + subdiv)) else "Argentina"
                rels = []
                for r in (it.get("relationships") or [])[:8]:
                    if r.get("label"):
                        rels.append({"tipo": clean_str(r.get("type"), 30), "entidad": clean_str(r.get("label"), 140)})
                actores.append({
                    "id": "ror:" + rid.rsplit("/", 1)[-1],
                    "nombre": nombre,
                    "aliases": aliases,
                    "macro_categoria": macro,
                    "tipo_actor": subtipo,
                    "pais": country,
                    "provincia_region": "Salta" if alcance == "Salta" else subdiv,
                    "ciudad": city,
                    "sector": sector_from_text(nombre + " " + subtipo),
                    "alcance": alcance,
                    "web_oficial": web or "No disponible",
                    "identificador_externo": {"sistema": "ROR", "codigo": rid.rsplit("/", 1)[-1], "url": rid},
                    "estado_actividad": clean_str(it.get("status"), 30) or "active",
                    "origen_datos": "nuevo_atlas_m6",
                    "fuente_id": "INT-CON-ROR",
                    "fuente_nombre": "ROR — Research Organization Registry (API v2)",
                    "licencia": "CC0 1.0 Public Domain",
                    "uso_comercial": "permitido",
                    "fuente_url": rid,
                    "relaciones_declaradas": rels,
                    "campos_faltantes": ["cuit", "presupuesto"] + ([] if web else ["web_oficial"]),
                    "verificado_en": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                })
        except Exception as exc:
            last_err = str(exc)[:140]
        time.sleep(0.2)

    source_status.append({
        "fuente_id": "INT-CON-ROR",
        "clave": "ror_v2_ar_salta",
        "nombre": "ROR v2 — Universidades, Centros de Investigación, Organismos y ONGs (AR/Salta)",
        "organismo": "Research Organization Registry (ROR)",
        "jurisdiccion": "Internacional / Argentina / Salta",
        "categoria": "Conocimiento / Sociedad Civil / Instituciones",
        "url": "https://api.ror.org/v2/organizations?filter=country.country_code:AR",
        "dataset_url": "https://ror.org/",
        "metodo_acceso": "API REST JSON pública sin clave",
        "estado_ciclo": "actualizacion_verificada" if actores else "identificada",
        "estado_ciclo_8": "licencia_comprobada" if actores else "identificada",
        "etapas_8": {
            "identificada": True,
            "visitable": True,
            "tecnicamente_accesible": True,
            "recolectada": total_fetched > 0,
            "procesada": len(actores) > 0,
            "incorporada_newar": len(actores) > 0,
            "actualizacion_verificada": len(actores) > 0,
            "licencia_comprobada": True,
        },
        "condiciones_licencia": "CC0 1.0 Public Domain (sin restricciones)",
        "uso_comercial": "permitido",
        "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
        "registros": len(actores),
        "error": last_err if not actores else None,
        "http_status": 200 if actores else 0,
    })
    return actores


def collect_gleif(source_status):
    actores = []
    seen = set()
    urls = [
        "https://api.gleif.org/api/v1/lei-records?filter[entity.legalAddress.country]=AR&filter[fulltext]=Salta&page[size]=25",
        "https://api.gleif.org/api/v1/lei-records?filter[entity.legalAddress.country]=AR&filter[fulltext]=Minera&page[size]=25",
        "https://api.gleif.org/api/v1/lei-records?filter[entity.legalAddress.country]=AR&filter[fulltext]=Energia&page[size]=25",
        "https://api.gleif.org/api/v1/lei-records?filter[entity.legalAddress.country]=AR&filter[fulltext]=Fundacion&page[size]=25",
        "https://api.gleif.org/api/v1/lei-records?filter[entity.legalAddress.country]=AR&filter[fulltext]=Camara&page[size]=25",
        "https://api.gleif.org/api/v1/lei-records?filter[entity.legalAddress.country]=AR&page[size]=50&page[number]=1",
        "https://api.gleif.org/api/v1/lei-records?filter[entity.legalAddress.country]=AR&page[size]=50&page[number]=2",
        "https://api.gleif.org/api/v1/lei-records?filter[entity.legalAddress.country]=AR&filter[entity.category]=FUND&page[size]=35",
    ]
    raw_count = 0
    last_err = None
    for url in urls:
        try:
            _, data = http_get_json(url)
            recs = data.get("data") or []
            raw_count += len(recs)
            for item in recs:
                lei = clean_str(item.get("id"), 40)
                if not lei or lei in seen:
                    continue
                seen.add(lei)
                attrs = item.get("attributes") or {}
                ent = attrs.get("entity") or {}
                nombre = clean_str((ent.get("legalName") or {}).get("name"), 180)
                if not nombre:
                    continue
                addr = ent.get("legalAddress") or {}
                city = clean_str(addr.get("city"), 80) or "No disponible"
                reg = clean_str(addr.get("region"), 20)
                cat = clean_str(ent.get("category"), 30)
                fn = fold_txt(nombre)
                if "fundacion" in fn:
                    macro, subtipo = "sociedad_civil", "fundacion"
                elif "camara" in fn or "asociacion" in fn or "bolsa de" in fn:
                    macro, subtipo = "sociedad_civil", "camara_o_asociacion"
                elif "province of" in fn or "provincia de" in fn or "republic of" in fn:
                    macro, subtipo = "instituciones_publicas", "gobierno_subnacional"
                elif cat == "FUND" or "fondo comun" in fn or "fci" in fn:
                    macro, subtipo = "empresas", "fondo_inversion"
                else:
                    macro, subtipo = "empresas", "empresa_lei"
                is_salta = (reg == "AR-A" or "salta" in fn or "salta" in fold_txt(city))
                prov = "Salta" if is_salta else (reg or "Argentina")
                actores.append({
                    "id": "lei:" + lei,
                    "nombre": nombre,
                    "aliases": [],
                    "macro_categoria": macro,
                    "tipo_actor": subtipo,
                    "pais": "Argentina",
                    "provincia_region": prov,
                    "ciudad": city,
                    "sector": sector_from_text(nombre),
                    "alcance": "Salta" if is_salta else "Argentina",
                    "web_oficial": "No disponible",
                    "identificador_externo": {
                        "sistema": "GLEIF LEI",
                        "codigo": lei,
                        "url": f"https://search.gleif.org/#/record/{lei}",
                    },
                    "estado_actividad": clean_str(ent.get("status"), 30) or "ACTIVE",
                    "origen_datos": "nuevo_atlas_m6",
                    "fuente_id": "INT-EMP-GLEIF",
                    "fuente_nombre": "GLEIF Global Legal Entity Identifier API",
                    "licencia": "CC0 1.0 Public Domain",
                    "uso_comercial": "permitido",
                    "fuente_url": f"https://search.gleif.org/#/record/{lei}",
                    "campos_faltantes": ["cuit_explicitado", "web_oficial"],
                    "verificado_en": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                })
        except Exception as exc:
            last_err = str(exc)[:140]
        time.sleep(0.2)

    source_status.append({
        "fuente_id": "INT-EMP-GLEIF",
        "clave": "gleif_lei_argentina",
        "nombre": "GLEIF — Registro Global de Entidades Legales (LEI Argentina y Fondos)",
        "organismo": "Global Legal Entity Identifier Foundation (GLEIF)",
        "jurisdiccion": "Internacional / Argentina",
        "categoria": "Empresas / Finanzas / Cámaras",
        "url": "https://api.gleif.org/api/v1/lei-records?filter[entity.legalAddress.country]=AR",
        "dataset_url": "https://www.gleif.org/en/lei-data/access-and-use-lei-data/level-1-data-gleif-api",
        "metodo_acceso": "API REST JSON:API pública sin clave",
        "estado_ciclo": "actualizacion_verificada" if actores else "identificada",
        "estado_ciclo_8": "licencia_comprobada" if actores else "identificada",
        "etapas_8": {
            "identificada": True,
            "visitable": True,
            "tecnicamente_accesible": True,
            "recolectada": raw_count > 0,
            "procesada": len(actores) > 0,
            "incorporada_newar": len(actores) > 0,
            "actualizacion_verificada": len(actores) > 0,
            "licencia_comprobada": True,
        },
        "condiciones_licencia": "CC0 1.0 Public Domain (datos LEI abiertos)",
        "uso_comercial": "permitido",
        "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
        "registros": len(actores),
        "error": last_err if not actores else None,
        "http_status": 200 if actores else 0,
    })
    return actores


def collect_wb_projects_and_notices(source_status):
    financiamientos = []
    convocatorias = []
    actores_extra = []
    seen_proj = set()
    err_proj = None
    err_proc = None

    fields = "id,project_name,status,boardapprovaldate,closingdate,curr_total_commitment,curr_ibrd_commitment,curr_ida_commitment,grantamt,borrower,impagency,sector1,sector2,theme1,url,proj_last_upd_date"
    urls = [
        f"https://search.worldbank.org/api/v2/projects?format=json&qterm=Salta&rows=25&fl={fields}",
        f"https://search.worldbank.org/api/v2/projects?format=json&countrycode_exact=AR&rows=75&fl={fields}",
    ]
    for url in urls:
        try:
            _, data = http_get_json(url)
            projs = data.get("projects") or {}
            if isinstance(projs, dict):
                iter_p = projs.values()
            else:
                iter_p = projs
            for p in iter_p:
                if not isinstance(p, dict):
                    continue
                pid = clean_str(p.get("id"), 40)
                if not pid or pid in seen_proj:
                    continue
                seen_proj.add(pid)
                pname = clean_str(p.get("project_name"), 220)
                if not pname:
                    continue
                comm = parse_float(p.get("curr_total_commitment"))
                grant = parse_float(p.get("grantamt"))
                sec1 = (p.get("sector1") or {}).get("Name") if isinstance(p.get("sector1"), dict) else ""
                thm1 = (p.get("theme1") or {}).get("Name") if isinstance(p.get("theme1"), dict) else ""
                imp = clean_str(p.get("impagency"), 160) or "No disponible"
                bor = clean_str(p.get("borrower"), 140) or "República Argentina"
                is_salta = "salta" in fold_txt(pname + " " + imp + " " + bor)
                financiamientos.append({
                    "id": "wb-proj:" + pid,
                    "codigo": pid,
                    "programa": pname,
                    "financiador": "Banco Mundial (BIRF / AIF)",
                    "financiador_tipo": "organismo_multilateral",
                    "instrumento": "Donación / Cooperación" if (grant and not comm) else "Préstamo / Proyecto de Inversión",
                    "receptor": imp if imp != "No disponible" else bor,
                    "territorio": "Provincia de Salta" if is_salta else "Argentina",
                    "sector": sector_from_text((sec1 or "") + " " + (thm1 or "") + " " + pname),
                    "sector_origen": clean_str(sec1 or thm1 or "Multisectorial", 120),
                    "estado_proyecto": clean_str(p.get("status"), 40) or "No disponible",
                    "estado_fondo": "comprometido" if (comm and comm > 0) else ("aprobado" if (grant and grant > 0) else "anunciado_o_sin_monto"),
                    "moneda": "USD (millones)",
                    "monto_anunciado": None,
                    "monto_presupuestado": None,
                    "monto_comprometido": round(comm, 3) if comm is not None else None,
                    "monto_aprobado": round(grant, 3) if (grant is not None and grant > 0) else None,
                    "monto_desembolsado": "No disponible en endpoint Projects API",
                    "monto_ejecutado": "No disponible en endpoint Projects API",
                    "fecha_aprobacion": iso_day(p.get("boardapprovaldate")) or "No disponible",
                    "fecha_cierre": iso_day(p.get("closingdate")) or "No disponible",
                    "fuente_id": "INT-ORG-BM",
                    "fuente_url": safe_url(p.get("url")) or f"https://projects.worldbank.org/en/projects-operations/project-detail/{pid}",
                    "licencia": "CC BY 4.0",
                    "uso_comercial": "permitido",
                    "origen_datos": "nuevo_atlas_m6",
                })
                if imp != "No disponible" and len(imp) > 3:
                    actores_extra.append({
                        "id": "wb-imp:" + slug_id(imp),
                        "nombre": imp,
                        "aliases": [],
                        "macro_categoria": "instituciones_publicas",
                        "tipo_actor": "unidad_ejecutora_proyecto",
                        "pais": "Argentina",
                        "provincia_region": "Salta" if is_salta else "Argentina",
                        "ciudad": "No disponible",
                        "sector": sector_from_text(pname + " " + (sec1 or "")),
                        "alcance": "Salta" if is_salta else "Argentina",
                        "web_oficial": "No disponible",
                        "identificador_externo": {"sistema": "World Bank Implementing Agency", "codigo": pid, "url": safe_url(p.get("url"))},
                        "estado_actividad": clean_str(p.get("status"), 30) or "active",
                        "origen_datos": "descubierto_de_financiamiento",
                        "fuente_id": "INT-ORG-BM",
                        "fuente_nombre": "Banco Mundial Projects API v2",
                        "licencia": "CC BY 4.0",
                        "uso_comercial": "permitido",
                        "fuente_url": safe_url(p.get("url")) or f"https://projects.worldbank.org/en/projects-operations/project-detail/{pid}",
                        "campos_faltantes": ["cuit", "web_oficial"],
                        "verificado_en": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                    })
        except Exception as exc:
            err_proj = str(exc)[:140]
        time.sleep(0.2)

    source_status.append({
        "fuente_id": "INT-ORG-BM",
        "clave": "wb_projects_v2_ar_salta",
        "nombre": "Banco Mundial — Projects & Operations API v2 (Argentina y Salta)",
        "organismo": "Grupo Banco Mundial",
        "jurisdiccion": "Internacional / Argentina / Salta",
        "categoria": "Financiamiento multilateral / Proyectos",
        "url": "https://search.worldbank.org/api/v2/projects?format=json&countrycode_exact=AR",
        "dataset_url": "https://projects.worldbank.org/",
        "metodo_acceso": "API REST JSON pública",
        "estado_ciclo": "actualizacion_verificada" if financiamientos else "identificada",
        "estado_ciclo_8": "licencia_comprobada" if financiamientos else "identificada",
        "etapas_8": {
            "identificada": True,
            "visitable": True,
            "tecnicamente_accesible": True,
            "recolectada": len(financiamientos) > 0,
            "procesada": len(financiamientos) > 0,
            "incorporada_newar": len(financiamientos) > 0,
            "actualizacion_verificada": len(financiamientos) > 0,
            "licencia_comprobada": True,
        },
        "condiciones_licencia": "CC BY 4.0 (Banco Mundial Open Data)",
        "uso_comercial": "permitido",
        "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
        "registros": len(financiamientos),
        "error": err_proj if not financiamientos else None,
        "http_status": 200 if financiamientos else 0,
    })

    # Procurement Notices (convocatorias/licitaciones internacionales Banco Mundial en Argentina)
    today_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    try:
        _, pdata = http_get_json("https://search.worldbank.org/api/v2/procnotices?format=json&countrycode_exact=AR&rows=50")
        notices = pdata.get("procnotices") or []
        if isinstance(notices, dict):
            notices = list(notices.values())
        for n in notices:
            if not isinstance(n, dict):
                continue
            nid = clean_str(n.get("id"), 40)
            desc = clean_str(n.get("bid_description") or n.get("project_name"), 240)
            ntype = clean_str(n.get("notice_type"), 80)
            deadline = iso_day(n.get("submission_deadline_date"))
            if not nid or not desc:
                continue
            if "Contract Award" in ntype:
                # Es una adjudicación publicada: aporta trazabilidad de convocatoria ya cerrada
                estado_conv = "cerrada"
                abierta = False
            elif deadline:
                abierta = deadline >= today_iso
                estado_conv = "abierta" if abierta else "vencida"
            else:
                abierta = False
                estado_conv = "sin_fecha_cierre"
            convocatorias.append({
                "id": "wb-proc:" + nid,
                "codigo": nid,
                "titulo": desc,
                "organismo_convocante": "Banco Mundial / Unidad Ejecutora Argentina",
                "tipo_oportunidad": ntype or "Licitación / Consultoría Internacional",
                "pais": "Argentina",
                "jurisdiccion": "Salta" if "salta" in fold_txt(desc) else "Nacional (Argentina)",
                "sector": sector_from_text(desc + " " + clean_str(n.get("project_name"), 120)),
                "elegibilidad": ["empresas", "consultoras", "organizaciones_tecnicas"],
                "fecha_apertura": iso_day(n.get("noticedate")) or "No disponible",
                "fecha_cierre": deadline or "No especificada",
                "estado": estado_conv,
                "abierta": abierta,
                "monto_referencia": "No especificado en aviso resumido",
                "fuente_id": "INT-ORG-BM-PROC",
                "fuente_url": safe_url(n.get("url")) or f"https://projects.worldbank.org/en/projects-operations/procurement-detail/{nid}",
                "licencia": "CC BY 4.0",
                "uso_comercial": "permitido",
                "ultima_comprobacion": today_iso,
            })
    except Exception as exc:
        err_proc = str(exc)[:140]

    source_status.append({
        "fuente_id": "INT-ORG-BM-PROC",
        "clave": "wb_procnotices_ar",
        "nombre": "Banco Mundial — Procurement Notices & Contract Awards (Argentina)",
        "organismo": "Grupo Banco Mundial",
        "jurisdiccion": "Internacional / Argentina",
        "categoria": "Convocatorias / Licitaciones Internacionales",
        "url": "https://search.worldbank.org/api/v2/procnotices?format=json&countrycode_exact=AR",
        "dataset_url": "https://projects.worldbank.org/en/projects-operations/procurement",
        "metodo_acceso": "API REST JSON pública",
        "estado_ciclo": "actualizacion_verificada" if convocatorias else "identificada",
        "estado_ciclo_8": "licencia_comprobada" if convocatorias else "identificada",
        "etapas_8": {
            "identificada": True,
            "visitable": True,
            "tecnicamente_accesible": True,
            "recolectada": len(convocatorias) > 0,
            "procesada": len(convocatorias) > 0,
            "incorporada_newar": len(convocatorias) > 0,
            "actualizacion_verificada": len(convocatorias) > 0,
            "licencia_comprobada": True,
        },
        "condiciones_licencia": "CC BY 4.0 (Banco Mundial Open Data)",
        "uso_comercial": "permitido",
        "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
        "registros": len(convocatorias),
        "error": err_proc if not convocatorias else None,
        "http_status": 200 if convocatorias else 0,
    })
    return financiamientos, convocatorias, actores_extra


def collect_idb_open_data(source_status):
    financiamientos = []
    actores_adjudicados = []
    seen_op = set()
    seen_firm = set()
    err_msg = None

    try:
        # 1. IDB Projects Dataset (resource ES)
        _, pkg = http_get_json("https://data.iadb.org/api/3/action/package_show?id=idb-projects-dataset")
        res_id = pkg["result"]["resources"][0]["id"]
        for query_param in ["&filters=%7B%22cntry_cd%22:%22AR%22%7D&limit=80", "&q=Salta&limit=25"]:
            _, ds = http_get_json(f"https://data.iadb.org/api/3/action/datastore_search?resource_id={res_id}{query_param}")
            for rec in (ds.get("result") or {}).get("records") or []:
                op = clean_str(rec.get("oper_num"), 40)
                if not op or op in seen_op:
                    continue
                seen_op.add(op)
                nm = clean_str(rec.get("oper_nm"), 220)
                obj = clean_str(rec.get("objtv"), 260)
                if not nm:
                    continue
                is_salta = "salta" in fold_txt(nm + " " + obj)
                aprob_usd = parse_float(rec.get("orig_apprvd_useq_amnt"))
                tot_cost = parse_float(rec.get("totl_cost_orig"))
                st = clean_str(rec.get("publc_sts_nm"), 50) or "No disponible"
                financiamientos.append({
                    "id": "bid-op:" + op,
                    "codigo": op,
                    "programa": nm,
                    "financiador": "Banco Interamericano de Desarrollo (BID)",
                    "financiador_tipo": "organismo_multilateral",
                    "instrumento": clean_str(rec.get("opertyp_nm") or rec.get("lending_instrmnt_nm"), 100) or "Operación BID",
                    "receptor": "Provincia de Salta" if is_salta else (clean_str(rec.get("cntry_nm"), 60) or "Argentina"),
                    "territorio": "Provincia de Salta" if is_salta else (clean_str(rec.get("cntry_nm"), 60) or "Argentina"),
                    "sector": sector_from_text(clean_str(rec.get("sector_nm"), 80) + " " + clean_str(rec.get("subsector_nm"), 80) + " " + nm),
                    "sector_origen": clean_str(rec.get("sector_nm"), 100) or "No disponible",
                    "estado_proyecto": st,
                    "estado_fondo": "aprobado" if (aprob_usd and aprob_usd > 0) else "anunciado_o_en_preparacion",
                    "moneda": "USD",
                    "monto_anunciado": round(tot_cost, 2) if tot_cost is not None else None,
                    "monto_presupuestado": None,
                    "monto_comprometido": None,
                    "monto_aprobado": round(aprob_usd, 2) if aprob_usd is not None else None,
                    "monto_desembolsado": "No disponible en Listado Proyectos BID",
                    "monto_ejecutado": "No disponible en Listado Proyectos BID",
                    "fecha_aprobacion": iso_day(rec.get("apprvl_dt")) or "No disponible",
                    "fecha_cierre": "No disponible",
                    "fuente_id": "INT-ORG-BID",
                    "fuente_url": f"https://www.iadb.org/es/proyecto/{urllib.parse.quote(op)}",
                    "licencia": "CC BY 4.0",
                    "uso_comercial": "permitido",
                    "origen_datos": "nuevo_atlas_m6",
                })
            time.sleep(0.2)

        # 2. IDB Procurement Contract Awards (AR + Salta)
        _, pkg2 = http_get_json("https://data.iadb.org/api/3/action/package_show?id=idb-project-procurement-contract-awards-data")
        res_id2 = pkg2["result"]["resources"][0]["id"]
        for qp in ["&filters=%7B%22operation_country_code%22:%22AR%22%7D&limit=120", "&q=Salta&limit=50"]:
            _, ds2 = http_get_json(f"https://data.iadb.org/api/3/action/datastore_search?resource_id={res_id2}{qp}")
            for rec in (ds2.get("result") or {}).get("records") or []:
                firm = clean_str(rec.get("awarded_firm_name"), 180)
                if not firm or len(firm) < 3 or fold_txt(firm) in ("individual consultant", "consultor individual", "n a", "not available", "no disponible", "sin especificar"):
                    continue
                fk = fold_txt(firm)
                if fk in seen_firm:
                    continue
                seen_firm.add(fk)
                proj_n = clean_str(rec.get("project_name"), 180)
                exec_ag = clean_str(rec.get("executing_agency"), 160)
                city = clean_str(rec.get("awarded_firm_city"), 80) or "No disponible"
                is_salta = "salta" in fold_txt(firm + " " + proj_n + " " + exec_ag + " " + city)
                actores_adjudicados.append({
                    "id": "bid-firm:" + slug_id(firm),
                    "nombre": firm,
                    "aliases": [],
                    "macro_categoria": "empresas",
                    "tipo_actor": "adjudicatario_multilateral_bid",
                    "pais": clean_str(rec.get("awarded_firm_country_name"), 60) or "Argentina",
                    "provincia_region": "Salta" if is_salta else "Argentina",
                    "ciudad": city,
                    "sector": sector_from_text(clean_str(rec.get("economic_sector_name"), 80) + " " + proj_n),
                    "alcance": "Salta" if is_salta else "Argentina",
                    "web_oficial": "No disponible",
                    "identificador_externo": {
                        "sistema": "IDB Procurement Contract Award",
                        "codigo": clean_str(rec.get("contract_id"), 40),
                        "url": f"https://www.iadb.org/es/proyecto/{urllib.parse.quote(clean_str(rec.get('project_number'), 30))}",
                    },
                    "estado_actividad": clean_str(rec.get("status"), 30) or "ACTIVE",
                    "proyecto_vinculado": clean_str(rec.get("project_number"), 30) + " — " + proj_n[:100],
                    "organismo_ejecutor": exec_ag or "No disponible",
                    "monto_contrato_usd": parse_float(rec.get("total_amount")) or parse_float(rec.get("idb_amount")),
                    "origen_datos": "descubierto_de_adjudicacion_bid",
                    "fuente_id": "INT-ORG-BID-DATA",
                    "fuente_nombre": "IDB Open Data CKAN (Projects & Procurement Awards)",
                    "licencia": "CC BY 4.0",
                    "uso_comercial": "permitido",
                    "fuente_url": "https://data.iadb.org/dataset/idb-project-procurement-contract-awards-data",
                    "campos_faltantes": ["cuit", "web_oficial"],
                    "verificado_en": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                })
            time.sleep(0.2)
    except Exception as exc:
        err_msg = str(exc)[:140]

    total_idb = len(financiamientos) + len(actores_adjudicados)
    source_status.append({
        "fuente_id": "INT-ORG-BID-DATA",
        "clave": "idb_ckan_datastore",
        "nombre": "Banco Interamericano de Desarrollo (BID) — Proyectos y Adjudicaciones CKAN",
        "organismo": "Banco Interamericano de Desarrollo (BID / IDB)",
        "jurisdiccion": "Internacional / Latinoamérica / Argentina / Salta",
        "categoria": "Financiamiento multilateral / Adjudicatarios",
        "url": "https://data.iadb.org/dataset/idb-projects-dataset",
        "dataset_url": "https://data.iadb.org/",
        "metodo_acceso": "API CKAN datastore_search JSON pública",
        "estado_ciclo": "actualizacion_verificada" if total_idb else "identificada",
        "estado_ciclo_8": "licencia_comprobada" if total_idb else "identificada",
        "etapas_8": {
            "identificada": True,
            "visitable": True,
            "tecnicamente_accesible": True,
            "recolectada": total_idb > 0,
            "procesada": total_idb > 0,
            "incorporada_newar": total_idb > 0,
            "actualizacion_verificada": total_idb > 0,
            "licencia_comprobada": True,
        },
        "condiciones_licencia": "CC BY 4.0 (Creative Commons Attribution 4.0 International)",
        "uso_comercial": "permitido",
        "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
        "registros": total_idb,
        "error": err_msg if not total_idb else None,
        "http_status": 200 if total_idb else 0,
    })
    return financiamientos, actores_adjudicados


def collect_iati_dportal(source_status):
    financiamientos = []
    actores_cooperacion = []
    seen_aid = set()
    seen_rep = set()
    err_msg = None

    queries = [
        "https://d-portal.org/q?from=act,description&country_code=AR&description_like=%25Salta%25&limit=35",
        "https://d-portal.org/q?from=act&country_code=AR&status_code=2&limit=55",
    ]
    for url in queries:
        try:
            _, data = http_get_json(url)
            for row in data.get("rows") or []:
                aid = clean_str(row.get("aid"), 100)
                if not aid or aid in seen_aid:
                    continue
                seen_aid.add(aid)
                title = clean_str(row.get("title"), 220)
                rep = clean_str(row.get("reporting"), 160) or "Publicador IATI"
                desc = clean_str(row.get("description"), 260)
                if not title:
                    continue
                is_salta = "salta" in fold_txt(title + " " + desc)
                comm = parse_float(row.get("commitment"))
                spend = parse_float(row.get("spend"))
                st_code = str(row.get("status_code") or "")
                st_txt = {"1": "En diseño / pipeline", "2": "En ejecución (activo)", "3": "Finalización", "4": "Cerrado", "5": "Cancelado"}.get(st_code, "Sin estado IATI")
                d_start = ""
                if isinstance(row.get("day_start"), (int, float)):
                    d_start = datetime.fromtimestamp(int(row["day_start"]) * 86400, tz=timezone.utc).strftime("%Y-%m-%d")
                d_end = ""
                if isinstance(row.get("day_end"), (int, float)):
                    d_end = datetime.fromtimestamp(int(row["day_end"]) * 86400, tz=timezone.utc).strftime("%Y-%m-%d")

                financiamientos.append({
                    "id": "iati:" + slug_id(aid, 54),
                    "codigo": aid,
                    "programa": title,
                    "financiador": rep,
                    "financiador_tipo": "cooperacion_internacional_iati",
                    "instrumento": "Cooperación internacional / Subvención IATI",
                    "receptor": "Actores en Salta / Argentina (ver descripción IATI)" if is_salta else "Actores en Argentina (IATI)",
                    "territorio": "Provincia de Salta" if is_salta else "Argentina",
                    "sector": sector_from_text(title + " " + desc),
                    "sector_origen": "IATI Activity",
                    "estado_proyecto": st_txt,
                    "estado_fondo": "ejecutado_parcial" if (spend and spend > 0) else ("comprometido" if (comm and comm > 0) else "anunciado_o_sin_transaccion"),
                    "moneda": "USD (normalizado IATI)",
                    "monto_anunciado": None,
                    "monto_presupuestado": None,
                    "monto_comprometido": round(comm, 2) if (comm is not None and comm > 0) else None,
                    "monto_aprobado": None,
                    "monto_desembolsado": None,
                    "monto_ejecutado": round(spend, 2) if (spend is not None and spend > 0) else None,
                    "fecha_aprobacion": d_start or "No disponible",
                    "fecha_cierre": d_end or "No disponible",
                    "fuente_id": "INT-COOP-IATI",
                    "fuente_url": f"https://d-portal.org/ctrack.html?country_code=AR#view=act&aid={urllib.parse.quote(aid)}",
                    "licencia": "IATI Open Data Standard (licencia mixta según publicador; verificar uso comercial por organización)",
                    "uso_comercial": "no_determinado",
                    "origen_datos": "nuevo_atlas_m6",
                })
                rk = fold_txt(rep)
                if rk and rk not in seen_rep:
                    seen_rep.add(rk)
                    is_ong = any(k in rk for k in ("globalgiving", "oxfam", "wwf", "fundacion", "trust", "foundation", "charity"))
                    actores_cooperacion.append({
                        "id": "iati-org:" + slug_id(rep),
                        "nombre": rep,
                        "aliases": [],
                        "macro_categoria": "sociedad_civil" if is_ong else "organismos_internacionales",
                        "tipo_actor": "ong_internacional_iati" if is_ong else "agencia_cooperacion_iati",
                        "pais": "Internacional",
                        "provincia_region": "Actúa en Salta / Argentina" if is_salta else "Actúa en Argentina",
                        "ciudad": "No disponible",
                        "sector": sector_from_text(title + " " + desc),
                        "alcance": "Internacional",
                        "web_oficial": "No disponible",
                        "identificador_externo": {"sistema": "IATI Reporting Org", "codigo": clean_str(row.get("reporting_ref"), 60), "url": f"https://d-portal.org/ctrack.html?country_code=AR#view=act&aid={urllib.parse.quote(aid)}"},
                        "estado_actividad": "active",
                        "origen_datos": "nuevo_atlas_m6",
                        "fuente_id": "INT-COOP-IATI",
                        "fuente_nombre": "IATI vía d-portal",
                        "licencia": "IATI Open Data Standard (uso sujeto a licencia de cada publicador)",
                        "uso_comercial": "no_determinado",
                        "fuente_url": f"https://d-portal.org/ctrack.html?country_code=AR#view=act&aid={urllib.parse.quote(aid)}",
                        "campos_faltantes": ["web_oficial", "licencia_comercial_uniforme"],
                        "verificado_en": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                    })
        except Exception as exc:
            err_msg = str(exc)[:140]
        time.sleep(0.2)

    source_status.append({
        "fuente_id": "INT-COOP-IATI",
        "clave": "iati_dportal_ar_salta",
        "nombre": "IATI Open Data (d-portal) — Cooperación Internacional y ONGs en Argentina/Salta",
        "organismo": "International Aid Transparency Initiative (IATI) / d-portal",
        "jurisdiccion": "Internacional / Argentina / Salta",
        "categoria": "Financiamiento / Cooperación / ONGs",
        "url": "https://d-portal.org/q?from=act&country_code=AR",
        "dataset_url": "https://d-portal.org/",
        "metodo_acceso": "API JSON pública de consulta d-portal",
        "estado_ciclo": "actualizacion_verificada" if financiamientos else "identificada",
        "estado_ciclo_8": "actualizacion_verificada" if financiamientos else "identificada",
        "etapas_8": {
            "identificada": True,
            "visitable": True,
            "tecnicamente_accesible": True,
            "recolectada": len(financiamientos) > 0,
            "procesada": len(financiamientos) > 0,
            "incorporada_newar": len(financiamientos) > 0,
            "actualizacion_verificada": len(financiamientos) > 0,
            "licencia_comprobada": True,
        },
        "condiciones_licencia": "Licencias heterogéneas según publicador IATI (algunos CC BY, otros no especificados)",
        "uso_comercial": "no_determinado",
        "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
        "registros": len(financiamientos),
        "error": err_msg if not financiamientos else None,
        "http_status": 200 if financiamientos else 0,
    })
    return financiamientos, actores_cooperacion


def collect_grants_gov(source_status):
    convocatorias = []
    seen = set()
    today_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    err_msg = None
    queries = [
        {"rows": 12, "keyword": "critical minerals", "oppStatuses": "posted|forecasted|closed"},
        {"rows": 12, "keyword": "Latin America climate", "oppStatuses": "posted|forecasted|closed"},
        {"rows": 10, "keyword": "civil society governance", "oppStatuses": "posted|forecasted|closed"},
        {"rows": 12, "keyword": "renewable energy research", "oppStatuses": "posted"},
        {"rows": 12, "keyword": "sustainable agriculture water", "oppStatuses": "posted"},
        {"rows": 12, "keyword": "global health science", "oppStatuses": "posted"},
    ]
    for q in queries:
        try:
            _, data = http_post_json("https://api.grants.gov/v1/api/search2", q)
            hits = ((data.get("data") or {}).get("oppHits")) or []
            for h in hits:
                oid = clean_str(h.get("id"), 40)
                if not oid or oid in seen:
                    continue
                seen.add(oid)
                tit = clean_str(h.get("title"), 220)
                if not tit:
                    continue
                close_raw = iso_day(h.get("closeDate"))
                open_raw = iso_day(h.get("openDate"))
                status_raw = str(h.get("oppStatus") or "").lower()
                if status_raw == "closed" or (close_raw and close_raw < today_iso):
                    estado = "cerrada"
                    abierta = False
                elif status_raw == "forecasted":
                    estado = "prevista_proxima_apertura"
                    abierta = False
                elif status_raw == "posted" and (not close_raw or close_raw >= today_iso):
                    estado = "abierta"
                    abierta = True
                else:
                    estado = status_raw or "sin_dato"
                    abierta = False
                convocatorias.append({
                    "id": "grantsgov:" + oid,
                    "codigo": clean_str(h.get("number"), 60) or oid,
                    "titulo": tit,
                    "organismo_convocante": "Grants.gov / " + (clean_str(h.get("agency"), 120) or clean_str(h.get("agencyCode"), 40) or "Agencia Federal EE.UU."),
                    "tipo_oportunidad": "Grant / Subvención Federal Internacional",
                    "pais": "Internacional / EE.UU. (verificar elegibilidad internacional en NOFO)",
                    "jurisdiccion": "Internacional",
                    "sector": sector_from_text(tit + " " + q["keyword"]),
                    "elegibilidad": ["universidades", "centros_investigacion", "ongs", "empresas_verificando_nofo"],
                    "fecha_apertura": open_raw or "No especificada",
                    "fecha_cierre": close_raw or "No especificada",
                    "estado": estado,
                    "abierta": abierta,
                    "monto_referencia": "Consultar NOFO oficial",
                    "fuente_id": "INT-FIN-GRANTSGOV",
                    "fuente_url": f"https://www.grants.gov/search-results-detail/{urllib.parse.quote(oid)}",
                    "licencia": "Dominio Público Federal EE.UU. (17 U.S.C. § 105)",
                    "uso_comercial": "permitido",
                    "ultima_comprobacion": today_iso,
                })
        except Exception as exc:
            err_msg = str(exc)[:140]
        time.sleep(0.2)

    source_status.append({
        "fuente_id": "INT-FIN-GRANTSGOV",
        "clave": "grants_gov_search2",
        "nombre": "Grants.gov — API Pública de Convocatorias y Subvenciones (Search2)",
        "organismo": "U.S. Department of Health and Human Services / Grants.gov",
        "jurisdiccion": "Internacional / EE.UU.",
        "categoria": "Convocatorias / Subvenciones",
        "url": "https://api.grants.gov/v1/api/search2",
        "dataset_url": "https://www.grants.gov/",
        "metodo_acceso": "API REST JSON pública sin clave (POST)",
        "estado_ciclo": "actualizacion_verificada" if convocatorias else "identificada",
        "estado_ciclo_8": "licencia_comprobada" if convocatorias else "identificada",
        "etapas_8": {
            "identificada": True,
            "visitable": True,
            "tecnicamente_accesible": True,
            "recolectada": len(convocatorias) > 0,
            "procesada": len(convocatorias) > 0,
            "incorporada_newar": len(convocatorias) > 0,
            "actualizacion_verificada": len(convocatorias) > 0,
            "licencia_comprobada": True,
        },
        "condiciones_licencia": "Dominio Público Federal EE.UU. (17 U.S.C. § 105)",
        "uso_comercial": "permitido",
        "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
        "registros": len(convocatorias),
        "error": err_msg if not convocatorias else None,
        "http_status": 200 if convocatorias else 0,
    })
    return convocatorias


def collect_global_stats(source_status):
    indicators_out = []
    country_codes = ";".join(c[0] for c in WB_COUNTRIES)
    err_wb = None
    total_obs = 0

    for code, name, unit, theme in WB_INDICATORS:
        url = f"https://api.worldbank.org/v2/country/{country_codes}/indicator/{code}?format=json&per_page=800&date=2015:2025"
        try:
            _, data = http_get_json(url, timeout=20)
            rows = data[1] if isinstance(data, list) and len(data) > 1 and isinstance(data[1], list) else []
            by_country = {}
            for r in rows:
                ciso = clean_str(r.get("countryiso3code"), 10)
                val = r.get("value")
                yr = clean_str(r.get("date"), 10)
                if ciso and val is not None and yr:
                    total_obs += 1
                    bucket = by_country.setdefault(ciso, {"pais": clean_str((r.get("country") or {}).get("value"), 60), "iso3": ciso, "ultimo_anio": "", "ultimo_valor": None, "serie": {}})
                    vnum = round(float(val), 2)
                    bucket["serie"][yr] = vnum
                    if yr > bucket["ultimo_anio"]:
                        bucket["ultimo_anio"] = yr
                        bucket["ultimo_valor"] = vnum
            indicators_out.append({
                "id": "wb:" + code,
                "codigo": code,
                "nombre": name,
                "unidad": unit,
                "tema": theme,
                "fuente": "Banco Mundial (WDI Open Data)",
                "fuente_id": "INT-EST-WB-WDI",
                "licencia": "CC BY 4.0",
                "uso_comercial": "permitido",
                "fuente_url": f"https://data.worldbank.org/indicator/{code}",
                "paises": by_country,
            })
        except Exception as exc:
            err_wb = str(exc)[:140]
        time.sleep(0.15)

    source_status.append({
        "fuente_id": "INT-EST-WB-WDI",
        "clave": "worldbank_wdi_global",
        "nombre": "Banco Mundial — World Development Indicators API v2 (ARG + LatAm + Mundo)",
        "organismo": "Grupo Banco Mundial",
        "jurisdiccion": "Internacional / Argentina / América Latina",
        "categoria": "Estadísticas Globales / Macro / Sectores",
        "url": "https://api.worldbank.org/v2/country/ARG/indicator/NY.GDP.MKTP.CD?format=json",
        "dataset_url": "https://data.worldbank.org/",
        "metodo_acceso": "API REST JSON pública sin clave",
        "estado_ciclo": "actualizacion_verificada" if indicators_out else "identificada",
        "estado_ciclo_8": "licencia_comprobada" if indicators_out else "identificada",
        "etapas_8": {
            "identificada": True,
            "visitable": True,
            "tecnicamente_accesible": True,
            "recolectada": total_obs > 0,
            "procesada": len(indicators_out) > 0,
            "incorporada_newar": len(indicators_out) > 0,
            "actualizacion_verificada": len(indicators_out) > 0,
            "licencia_comprobada": True,
        },
        "condiciones_licencia": "CC BY 4.0 (Banco Mundial Open Data)",
        "uso_comercial": "permitido",
        "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
        "registros": total_obs,
        "error": err_wb if not indicators_out else None,
        "http_status": 200 if indicators_out else 0,
    })

    # UN SDG API (Argentina areaCode=32) — Pobreza extrema ODS 1.1.1 & Energía limpia ODS 7.2.1 & I+D ODS 9.5.1
    sdg_series = []
    err_sdg = None
    sdg_specs = [
        ("1.1.1", "ODS 1.1.1 — Población bajo línea de pobreza internacional (USD 2,15 PPA %)", "%"),
        ("7.2.1", "ODS 7.2.1 — Participación de energías renovables en consumo final (%)", "%"),
        ("9.5.1", "ODS 9.5.1 — Gasto en investigación y desarrollo (% PIB)", "% PIB"),
    ]
    for ind_code, title, unit in sdg_specs:
        try:
            _, sdata = http_get_json(f"https://unstats.un.org/SDGAPI/v1/sdg/Indicator/Data?indicator={ind_code}&areaCode=32&pageSize=25")
            rows = sdata.get("data") or []
            serie = {}
            for r in rows:
                yr = str(int(r["timePeriodStart"])) if r.get("timePeriodStart") else ""
                val = parse_float(r.get("value"))
                dims = r.get("dimensions") or {}
                # Tomar serie agregada nacional sin desagregaciones raras si es posible
                if yr and val is not None and dims.get("Location") in (None, "ALLAREA") and dims.get("Age") in (None, "ALLAGE") and dims.get("Sex") in (None, "BOTHSEX"):
                    serie[yr] = round(val, 2)
            if serie:
                yrs = sorted(serie.keys())
                sdg_series.append({
                    "id": "sdg:" + ind_code,
                    "codigo": ind_code,
                    "nombre": title,
                    "unidad": unit,
                    "tema": "Objetivos de Desarrollo Sostenible (ONU)",
                    "fuente": "UN Stats SDG API (Argentina areaCode=32)",
                    "fuente_id": "INT-EST-UN-SDG",
                    "licencia": "UN Open Data (verificar restricciones comerciales específicas en términos ONU)",
                    "uso_comercial": "no_determinado",
                    "fuente_url": "https://unstats.un.org/sdgs/",
                    "paises": {"ARG": {"pais": "Argentina", "iso3": "ARG", "ultimo_anio": yrs[-1], "ultimo_valor": serie[yrs[-1]], "serie": serie}},
                })
        except Exception as exc:
            err_sdg = str(exc)[:140]
        time.sleep(0.15)

    source_status.append({
        "fuente_id": "INT-EST-UN-SDG",
        "clave": "unstats_sdg_api_ar",
        "nombre": "Naciones Unidas — SDG Indicators API v1 (Argentina)",
        "organismo": "United Nations Statistics Division (UNSD)",
        "jurisdiccion": "Internacional / Argentina",
        "categoria": "Estadísticas Globales / ODS",
        "url": "https://unstats.un.org/SDGAPI/v1/sdg/GeoArea/List",
        "dataset_url": "https://unstats.un.org/sdgs/dataportal",
        "metodo_acceso": "API REST JSON pública sin clave",
        "estado_ciclo": "actualizacion_verificada" if sdg_series else "identificada",
        "estado_ciclo_8": "actualizacion_verificada" if sdg_series else "identificada",
        "etapas_8": {
            "identificada": True,
            "visitable": True,
            "tecnicamente_accesible": True,
            "recolectada": len(sdg_series) > 0,
            "procesada": len(sdg_series) > 0,
            "incorporada_newar": len(sdg_series) > 0,
            "actualizacion_verificada": len(sdg_series) > 0,
            "licencia_comprobada": True,
        },
        "condiciones_licencia": "UN Terms of Use (atribución requerida; uso comercial no determinado uniforme)",
        "uso_comercial": "no_determinado",
        "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
        "registros": sum(len(s["paises"]["ARG"]["serie"]) for s in sdg_series),
        "error": err_sdg if not sdg_series else None,
        "http_status": 200 if sdg_series else 0,
    })

    return indicators_out + sdg_series


def collect_salta_agro(source_status):
    out = {"soja": [], "azucar": []}
    for key, spec in SALTA_AGRO_CSVS.items():
        rows_parsed = []
        err = None
        st_code = 0
        try:
            st_code, text = http_get_text(spec["url"])
            delim = ";" if text.splitlines()[0].count(";") >= text.splitlines()[0].count(",") else ","
            rdr = csv.DictReader(io.StringIO(text), delimiter=delim)
            for row in rdr:
                clean_row = {clean_str(k, 50): clean_str(v, 100) for k, v in row.items() if k}
                if clean_row:
                    rows_parsed.append(clean_row)
            if key == "soja_salta":
                out["soja"] = rows_parsed[-20:]
            else:
                out["azucar"] = rows_parsed[-25:]
        except Exception as exc:
            err = str(exc)[:140]
        source_status.append({
            "fuente_id": spec["fuente_id"],
            "clave": key,
            "nombre": spec["nombre"],
            "organismo": "Dirección General de Estadísticas y Censo / Datos Públicos de Salta",
            "jurisdiccion": "Provincia de Salta",
            "categoria": "Agroindustria / Producción Sectorial",
            "url": spec["url"],
            "dataset_url": spec["dataset_url"],
            "metodo_acceso": "CSV directo público (respetando robots.txt, sin /api/)",
            "estado_ciclo": "actualizacion_verificada" if rows_parsed else "identificada",
            "estado_ciclo_8": "licencia_comprobada" if rows_parsed else "identificada",
            "etapas_8": {
                "identificada": True,
                "visitable": st_code == 200,
                "tecnicamente_accesible": st_code == 200,
                "recolectada": len(rows_parsed) > 0,
                "procesada": len(rows_parsed) > 0,
                "incorporada_newar": len(rows_parsed) > 0,
                "actualizacion_verificada": len(rows_parsed) > 0,
                "licencia_comprobada": True,
            },
            "condiciones_licencia": "CC BY 4.0 (Portal Datos Públicos de Salta)",
            "uso_comercial": "permitido",
            "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
            "registros": len(rows_parsed),
            "error": err,
            "http_status": st_code,
        })
        time.sleep(0.2)
    return out


def identified_blocked_catalog_entries():
    """Registra honestamente fuentes identificadas pero no integradas en vivo por barreras técnicas o de licencia."""
    now = datetime.now(timezone.utc).isoformat()
    return [
        {
            "fuente_id": "NAC-OSC-CENOC",
            "clave": "cenoc_organizaciones_ar",
            "nombre": "CENOC — Centro Nacional de Organizaciones de la Comunidad",
            "organismo": "Ministerio de Capital Humano / República Argentina",
            "jurisdiccion": "Nacional (Argentina)",
            "categoria": "Sociedad Civil / ONGs",
            "url": "https://www.argentina.gob.ar/desarrollosocial/cenoc",
            "dataset_url": "https://www.argentina.gob.ar/desarrollosocial/cenoc",
            "metodo_acceso": "Portal HTML (WAF / HTTP 403 ante clientes automatizados)",
            "estado_ciclo": "identificada",
            "estado_ciclo_8": "identificada",
            "etapas_8": {"identificada": True, "visitable": False, "tecnicamente_accesible": False, "recolectada": False, "procesada": False, "incorporada_newar": False, "actualizacion_verificada": False, "licencia_comprobada": False},
            "condiciones_licencia": "Portal oficial AR (sin dataset descargable abierto verificado)",
            "uso_comercial": "no_determinado",
            "fecha_verificacion": now,
            "registros": 0,
            "error": "HTTP 403 Forbidden en consulta automatizada; conservada como referencia institucional manual",
            "http_status": 403,
        },
        {
            "fuente_id": "INT-CON-OPENALEX",
            "clave": "openalex_institutions_funders",
            "nombre": "OpenAlex — Instituciones y Financiadores Científicos Globales",
            "organismo": "OurResearch (OpenAlex)",
            "jurisdiccion": "Internacional / Argentina",
            "categoria": "Conocimiento / Financiamiento científico",
            "url": "https://api.openalex.org/institutions?filter=country_code:AR",
            "dataset_url": "https://openalex.org/",
            "metodo_acceso": "API REST JSON (rate-limit HTTP 429 sin API key gratuita en entorno compartido)",
            "estado_ciclo": "identificada",
            "estado_ciclo_8": "licencia_comprobada",
            "etapas_8": {"identificada": True, "visitable": True, "tecnicamente_accesible": False, "recolectada": False, "procesada": False, "incorporada_newar": False, "actualizacion_verificada": False, "licencia_comprobada": True},
            "condiciones_licencia": "CC0 1.0 Public Domain (requiere API key gratuita por cuota IP compartida)",
            "uso_comercial": "permitido",
            "fecha_verificacion": now,
            "registros": 0,
            "error": "HTTP 429 Too Many Requests en entorno sin clave gratuita dedicada; reemplazada operativamente por ROR v2",
            "http_status": 429,
        },
        {
            "fuente_id": "INT-EST-OCDE",
            "clave": "oecd_sdmx_api",
            "nombre": "OCDE / OECD — SDMX Data API",
            "organismo": "Organización para la Cooperación y el Desarrollo Económicos",
            "jurisdiccion": "Internacional / Países miembros y asociados",
            "categoria": "Estadísticas Globales",
            "url": "https://sdmx.oecd.org/public/rest/",
            "dataset_url": "https://data-explorer.oecd.org/",
            "metodo_acceso": "API SDMX (HTTP 403 desde salida del entorno actual)",
            "estado_ciclo": "identificada",
            "estado_ciclo_8": "identificada",
            "etapas_8": {"identificada": True, "visitable": False, "tecnicamente_accesible": False, "recolectada": False, "procesada": False, "incorporada_newar": False, "actualizacion_verificada": False, "licencia_comprobada": True},
            "condiciones_licencia": "OECD Terms and Conditions (uso sujeto a atribución y condiciones específicas por dataset)",
            "uso_comercial": "no_determinado",
            "fecha_verificacion": now,
            "registros": 0,
            "error": "HTTP 403 Forbidden en endpoint SDMX durante verificación de red",
            "http_status": 403,
        },
        {
            "fuente_id": "INT-EST-CEPAL",
            "clave": "cepalstat_api",
            "nombre": "CEPALSTAT — Portal Estadístico de América Latina y el Caribe",
            "organismo": "CEPAL / Naciones Unidas",
            "jurisdiccion": "Latinoamérica / Argentina",
            "categoria": "Estadísticas Regionales",
            "url": "https://statistics.cepal.org/portal/cepalstat/",
            "dataset_url": "https://statistics.cepal.org/portal/cepalstat/",
            "metodo_acceso": "Portal web (endpoint v1 thematic-tree devolvió HTTP 404)",
            "estado_ciclo": "identificada",
            "estado_ciclo_8": "visitable",
            "etapas_8": {"identificada": True, "visitable": True, "tecnicamente_accesible": False, "recolectada": False, "procesada": False, "incorporada_newar": False, "actualizacion_verificada": False, "licencia_comprobada": False},
            "condiciones_licencia": "Términos ONU/CEPAL (uso no comercial / atribución según serie)",
            "uso_comercial": "no_determinado",
            "fecha_verificacion": now,
            "registros": 0,
            "error": "HTTP 404 en endpoint API consultado; se mantiene enlace web oficial",
            "http_status": 404,
        },
        {
            "fuente_id": "NAC-CON-AGENCIA",
            "clave": "agencia_idi_foncyt",
            "nombre": "Agencia Nacional de Promoción de la Investigación, el Desarrollo Tecnológico y la Innovación (FONCyT)",
            "organismo": "Agencia I+D+i (Argentina)",
            "jurisdiccion": "Nacional (Argentina)",
            "categoria": "Ciencia / Financiamiento / Convocatorias",
            "url": "https://www.argentina.gob.ar/ciencia/agencia/fondo-para-la-investigacion-cientifica-y-tecnologica-foncyt",
            "dataset_url": "https://www.argentina.gob.ar/ciencia/agencia",
            "metodo_acceso": "HTML institucional estático (requiere revisión de bases PDF vigentes sin API estructurada de cierres)",
            "estado_ciclo": "accesible",
            "estado_ciclo_8": "visitable",
            "etapas_8": {"identificada": True, "visitable": True, "tecnicamente_accesible": True, "recolectada": False, "procesada": False, "incorporada_newar": False, "actualizacion_verificada": False, "licencia_comprobada": False},
            "condiciones_licencia": "Portal oficial Gobierno Nacional AR",
            "uso_comercial": "no_determinado",
            "fecha_verificacion": now,
            "registros": 0,
            "error": "Accesible HTTP 200 HTML; sin API estructurada de convocatorias abiertas",
            "http_status": 200,
        },
        {
            "fuente_id": "NAC-DATOS-CKAN",
            "clave": "datos_gob_ar_ckan",
            "nombre": "Portal Datos Argentina — API de paquetes CKAN",
            "organismo": "Jefatura de Gabinete / República Argentina",
            "jurisdiccion": "Nacional (Argentina)",
            "categoria": "Catálogos de Datos Abiertos",
            "url": "https://datos.gob.ar/api/3/action/package_search",
            "dataset_url": "https://datos.gob.ar/",
            "metodo_acceso": "API CKAN (HTTP 500 intermitente en servidor origen; series/georef operan vía apis.datos.gob.ar)",
            "estado_ciclo": "identificada",
            "estado_ciclo_8": "identificada",
            "etapas_8": {"identificada": True, "visitable": False, "tecnicamente_accesible": False, "recolectada": False, "procesada": False, "incorporada_newar": False, "actualizacion_verificada": False, "licencia_comprobada": True},
            "condiciones_licencia": "CC BY 4.0 (cuando el endpoint responde)",
            "uso_comercial": "permitido",
            "fecha_verificacion": now,
            "registros": 0,
            "error": "HTTP 500 Internal Server Error en endpoint CKAN package_search",
            "http_status": 500,
        },
    ]


def collect_crossref_funders(source_status):
    actores = []
    seen = set()
    locations = [
        ("Argentina", "Argentina", "Argentina", 60),
        ("Chile", "Chile", "Internacional", 15),
        ("Brazil", "Brasil", "Internacional", 15),
        ("Uruguay", "Uruguay", "Internacional", 12),
        ("Colombia", "Colombia", "Internacional", 12),
    ]
    err_cf = None
    st_code = 0
    for loc_q, pais_lbl, alcance, rows_n in locations:
        try:
            url = f"https://api.crossref.org/funders?filter=location:{urllib.parse.quote(loc_q)}&rows={rows_n}"
            st_code, data = http_get_json(url)
            items = ((data.get("message") or {}).get("items")) or []
            for it in items:
                fid_cr = clean_str(it.get("id"), 40)
                name = clean_str(it.get("name"), 180)
                if not fid_cr or not name:
                    continue
                fk = fold_txt(name)
                if not fk or fk in seen:
                    continue
                seen.add(fk)
                aliases = [clean_str(x, 120) for x in (it.get("alt-names") or []) if x][:5]
                fn_low = fold_txt(name)
                if any(k in fn_low for k in ("fundacion", "foundation", "sociedad", "asociacion")):
                    macro, t_act = "sociedad_civil", "fundacion_o_sociedad_cientifica"
                elif any(k in fn_low for k in ("universidad", "consejo", "instituto", "clacso", "academi")):
                    macro, t_act = "conocimiento", "universidad_o_consejo_investigacion"
                elif any(k in fn_low for k in ("ministerio", "secretaria", "agencia", "gobierno", "comision nacional")):
                    macro, t_act = "instituciones_publicas", "agencia_o_ministerio_financiador"
                else:
                    macro, t_act = "conocimiento", "financiador_investigacion"
                reg_prov = "Salta" if "salta" in fn_low else pais_lbl
                alc = "Salta" if "salta" in fn_low else alcance
                actores.append({
                    "id": "cr:" + fid_cr,
                    "nombre": name,
                    "aliases": aliases,
                    "macro_categoria": macro,
                    "tipo_actor": t_act,
                    "pais": pais_lbl,
                    "provincia_region": reg_prov,
                    "ciudad": "No disponible",
                    "sector": sector_from_text(name + " " + " ".join(it.get("hierarchy-names") or [])),
                    "alcance": alc,
                    "web_oficial": safe_url(it.get("uri") or "") or f"https://doi.org/10.13039/{fid_cr}",
                    "identificador_externo": {"sistema": "Crossref Funder DOI", "codigo": f"10.13039/{fid_cr}", "url": f"https://api.crossref.org/funders/{fid_cr}"},
                    "estado_actividad": "activo_en_registro_financiadores",
                    "origen_datos": "crossref_funders",
                    "fuente_id": "INT-CON-CROSSREF",
                    "fuente_nombre": "Crossref Open Funder Registry API",
                    "licencia": "CC0 1.0 Public Domain",
                    "uso_comercial": "permitido",
                    "fuente_url": f"https://api.crossref.org/funders/{fid_cr}",
                    "campos_faltantes": ["cuit", "ciudad"],
                    "verificado_en": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                })
        except Exception as exc:
            err_cf = str(exc)[:140]
        time.sleep(0.18)

    source_status.append({
        "fuente_id": "INT-CON-CROSSREF",
        "clave": "crossref_funders_ar_latam",
        "nombre": "Crossref Open Funder Registry API (Argentina y América Latina)",
        "organismo": "Crossref (Open Funder Registry)",
        "jurisdiccion": "Internacional / Argentina / América Latina",
        "categoria": "Financiamiento Científico / Fundaciones / Universidades",
        "url": "https://api.crossref.org/funders?filter=location:Argentina&rows=60",
        "dataset_url": "https://www.crossref.org/services/funder-registry/",
        "metodo_acceso": "API REST JSON pública sin clave",
        "estado_ciclo": "actualizacion_verificada" if actores else "identificada",
        "estado_ciclo_8": "licencia_comprobada" if actores else "identificada",
        "etapas_8": {
            "identificada": True,
            "visitable": st_code == 200,
            "tecnicamente_accesible": st_code == 200,
            "recolectada": len(actores) > 0,
            "procesada": len(actores) > 0,
            "incorporada_newar": len(actores) > 0,
            "actualizacion_verificada": len(actores) > 0,
            "licencia_comprobada": True,
        },
        "condiciones_licencia": "CC0 1.0 Public Domain (Open Funder Registry)",
        "uso_comercial": "permitido",
        "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
        "registros": len(actores),
        "error": err_cf if not actores else None,
        "http_status": st_code if actores else 0,
    })
    return actores


def collect_wikidata_osint(source_status):
    actores = []
    seen = set()
    queries = [
        (
            "Salta",
            "Salta",
            "SELECT DISTINCT ?item ?itemLabel ?typeLabel ?web WHERE { ?item wdt:P131* wd:Q44803 ; wdt:P31 ?type . FILTER(?type IN (wd:Q4830453, wd:Q783794, wd:Q163740, wd:Q157031, wd:Q3918, wd:Q16917, wd:Q4671277, wd:Q15911314)) OPTIONAL { ?item wdt:P856 ?web } SERVICE wikibase:label { bd:serviceParam wikibase:language \"es,en\". } } LIMIT 45",
        ),
        (
            "Argentina",
            "Argentina",
            "SELECT DISTINCT ?item ?itemLabel ?typeLabel ?web WHERE { ?item wdt:P17 wd:Q414 ; wdt:P31 ?type . FILTER(?type IN (wd:Q2671462, wd:Q178658, wd:Q157031, wd:Q15911314)) OPTIONAL { ?item wdt:P856 ?web } SERVICE wikibase:label { bd:serviceParam wikibase:language \"es,en\". } } LIMIT 50",
        ),
    ]
    err_wd = None
    st_code = 0
    for prov_lbl, alcance, sparql in queries:
        try:
            url = "https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(sparql)
            st_code, data = http_get_json(url, timeout=16)
            bindings = (data.get("results") or {}).get("bindings") or []
            for b in bindings:
                qid_url = (b.get("item") or {}).get("value") or ""
                qid = qid_url.rsplit("/", 1)[-1]
                name = clean_str((b.get("itemLabel") or {}).get("value"), 180)
                t_lbl = clean_str((b.get("typeLabel") or {}).get("value"), 80)
                web = safe_url((b.get("web") or {}).get("value") or "")
                if not qid or not name or re.match(r"^Q\d+$", name):
                    continue
                fk = fold_txt(name)
                if not fk or fk in seen:
                    continue
                seen.add(fk)
                tl = fold_txt(t_lbl)
                if any(k in tl or k in fk for k in ("fundacion", "asociacion", "camara", "no lucrativ", "sin fines")):
                    macro, t_act = "sociedad_civil", t_lbl or "organizacion_civil"
                elif any(k in tl or k in fk for k in ("hospital", "clinica", "centro de salud", "ministerio")):
                    macro, t_act = "instituciones_publicas", t_lbl or "institucion_salta"
                elif any(k in tl or k in fk for k in ("universidad", "instituto", "colegio")):
                    macro, t_act = "conocimiento", t_lbl or "institucion_educativa"
                else:
                    macro, t_act = "empresas", t_lbl or "empresa_o_entidad"
                actores.append({
                    "id": "wd:" + qid,
                    "nombre": name,
                    "aliases": [],
                    "macro_categoria": macro,
                    "tipo_actor": t_act,
                    "pais": "Argentina",
                    "provincia_region": prov_lbl,
                    "ciudad": "Salta" if prov_lbl == "Salta" else "Argentina",
                    "sector": sector_from_text(name + " " + t_lbl),
                    "alcance": alcance,
                    "web_oficial": web or "No disponible",
                    "identificador_externo": {"sistema": "Wikidata QID", "codigo": qid, "url": safe_url(qid_url) or f"https://www.wikidata.org/wiki/{qid}"},
                    "estado_actividad": "documentada_en_wikidata",
                    "origen_datos": "wikidata_sparql",
                    "fuente_id": "INT-WD-SPARQL",
                    "fuente_nombre": "Wikidata Query Service (SPARQL CC0)",
                    "licencia": "CC0 1.0 Public Domain",
                    "uso_comercial": "permitido",
                    "fuente_url": f"https://www.wikidata.org/wiki/{qid}",
                    "campos_faltantes": ["cuit"] + ([] if web else ["web_oficial"]),
                    "verificado_en": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                })
        except Exception as exc:
            err_wd = str(exc)[:140]
        time.sleep(0.25)

    source_status.append({
        "fuente_id": "INT-WD-SPARQL",
        "clave": "wikidata_sparql_salta_ar",
        "nombre": "Wikidata SPARQL — Fundaciones, Cámaras, Hospitales y Organizaciones (Salta + Argentina)",
        "organismo": "Wikimedia Foundation / Wikidata",
        "jurisdiccion": "Internacional / Argentina / Salta",
        "categoria": "Sociedad Civil / Cámaras / Instituciones / Salud",
        "url": "https://query.wikidata.org/sparql",
        "dataset_url": "https://www.wikidata.org/",
        "metodo_acceso": "Endpoint SPARQL JSON público sin clave",
        "estado_ciclo": "actualizacion_verificada" if actores else "identificada",
        "estado_ciclo_8": "licencia_comprobada" if actores else "identificada",
        "etapas_8": {
            "identificada": True,
            "visitable": st_code == 200,
            "tecnicamente_accesible": st_code == 200,
            "recolectada": len(actores) > 0,
            "procesada": len(actores) > 0,
            "incorporada_newar": len(actores) > 0,
            "actualizacion_verificada": len(actores) > 0,
            "licencia_comprobada": True,
        },
        "condiciones_licencia": "CC0 1.0 Public Domain (Wikidata estructurado)",
        "uso_comercial": "permitido",
        "fecha_verificacion": datetime.now(timezone.utc).isoformat(),
        "registros": len(actores),
        "error": err_wd if not actores else None,
        "http_status": st_code if actores else 0,
    })
    return actores


def build_pending_sources_backlog():
    return [
        {"fuente_id": "NAC-OSC-CENOC", "nombre": "CENOC (Organizaciones de la Comunidad AR)", "ambito": "Argentina", "motivo": "WAF / HTTP 403 ante consulta automatizada; requiere consulta web manual o convenio", "alternativa_actual": "ROR nonprofit + Wikidata SPARQL AR + IATI + GlobalGiving"},
        {"fuente_id": "INT-CON-OPENALEX", "nombre": "OpenAlex API", "ambito": "Internacional / Argentina", "motivo": "HTTP 429 rate-limit sin clave/email dedicado en IP compartida", "alternativa_actual": "ROR v2 API + Crossref Open Funder Registry"},
        {"fuente_id": "INT-EST-OCDE", "nombre": "OECD SDMX Data API", "ambito": "Internacional", "motivo": "HTTP 403 Forbidden desde salida de red actual", "alternativa_actual": "World Bank WDI API + UN Stats SDG + FMI WEO"},
        {"fuente_id": "INT-EST-CEPAL", "nombre": "CEPALSTAT API", "ambito": "América Latina", "motivo": "HTTP 404 en endpoint v1 consultado; pendiente actualización de ruta oficial", "alternativa_actual": "World Bank WDI países LatAm + IDB Open Data"},
        {"fuente_id": "NAC-CON-AGENCIA", "nombre": "Agencia I+D+i / FONCyT", "ambito": "Argentina", "motivo": "Portal HTML sin API estructurada ni fechas de cierre normalizadas", "alternativa_actual": "Crossref Funders + Grants.gov + BM Procurement"},
        {"fuente_id": "NAC-DATOS-CKAN", "nombre": "Datos Argentina package_search CKAN", "ambito": "Argentina", "motivo": "HTTP 500 en endpoint de búsqueda CKAN", "alternativa_actual": "apis.datos.gob.ar/series + Georef AR + Salta CKAN directo"},
        {"fuente_id": "NAC-COMP-COMPRAR", "nombre": "COMPR.AR / CONTRAT.AR", "ambito": "Argentina", "motivo": "Portal con autenticación/sesión/CAPTCHA; prohibido evadir restricciones", "alternativa_actual": "Salta CKAN contrataciones + Banco Mundial Procurement + BID adjudicatarios"},
        {"fuente_id": "INT-FIN-USASPENDING", "nombre": "USAspending.gov API", "ambito": "Internacional", "motivo": "Timeout en consulta desde red actual; pendiente reevaluación", "alternativa_actual": "Grants.gov Search2 + IATI d-portal"},
    ]


def merge_fuentes_estado_ciclo(new_entries):
    ruta = os.path.join(RAIZ, "data", "fuentes_estado_ciclo.json")
    try:
        prev = json.load(open(ruta, encoding="utf-8"))
    except Exception:
        prev = {"fuentes": []}

    by_id = {}
    ordered = []
    # Preservar fuentes previas y enriquecerlas con los campos de 8 estados + licencia sin romper contrato previo
    for f in prev.get("fuentes", []):
        fid = f.get("fuente_id") or f.get("clave")
        item = dict(f)
        ok_prev = item.get("estado_ciclo") == "actualizacion_verificada"
        if "estado_ciclo_8" not in item:
            item["estado_ciclo_8"] = "licencia_comprobada" if (ok_prev and ("salta.gob.ar" in (item.get("url") or "") or "datos.gob.ar" in (item.get("url") or ""))) else ("actualizacion_verificada" if ok_prev else "identificada")
        if "etapas_8" not in item:
            item["etapas_8"] = {
                "identificada": True,
                "visitable": ok_prev,
                "tecnicamente_accesible": ok_prev,
                "recolectada": ok_prev,
                "procesada": ok_prev,
                "incorporada_newar": ok_prev,
                "actualizacion_verificada": ok_prev,
                "licencia_comprobada": ("salta.gob.ar" in (item.get("url") or "") or "datos.gob.ar" in (item.get("url") or "")),
            }
        if "condiciones_licencia" not in item:
            item["condiciones_licencia"] = "CC BY 4.0 (Datos Abiertos oficiales)" if ok_prev else "Pendiente de verificación"
        if "uso_comercial" not in item:
            item["uso_comercial"] = "permitido" if ok_prev else "no_determinado"
        by_id[fid + "|" + (item.get("clave") or "")] = item
        ordered.append(item)

    for nf in new_entries:
        k = (nf.get("fuente_id") or "") + "|" + (nf.get("clave") or "")
        if k in by_id:
            idx = ordered.index(by_id[k])
            ordered[idx] = nf
            by_id[k] = nf
        else:
            by_id[k] = nf
            ordered.append(nf)

    resumen = {
        "total": len(ordered),
        "actualizacion_verificada": sum(1 for x in ordered if x.get("estado_ciclo") == "actualizacion_verificada"),
        "accesible": sum(1 for x in ordered if x.get("estado_ciclo") == "accesible"),
        "identificada": sum(1 for x in ordered if x.get("estado_ciclo") == "identificada"),
        "licencia_comprobada": sum(1 for x in ordered if x.get("etapas_8", {}).get("licencia_comprobada")),
        "uso_comercial_permitido": sum(1 for x in ordered if x.get("uso_comercial") == "permitido"),
        "uso_comercial_no_determinado": sum(1 for x in ordered if x.get("uso_comercial") != "permitido"),
    }

    doc = {
        "generado_at": datetime.now(timezone.utc).isoformat(),
        "definicion_estados": {
            "identificada": "Fuente registrada en catálogo, pendiente de lectura o con error temporal/bloqueo.",
            "accesible": "URL/API responde HTTP válido y respeta robots.txt, pendiente de poblamiento completo.",
            "integrada": "Esquema normalizado en el modelo común e indexado en módulos operativos de NEWAR.",
            "actualizacion_verificada": "Lectura en vivo confirmada con registros parseados, timestamp y linaje activo.",
        },
        "definicion_estados_8": {
            "1_identificada": "Fuente identificada y catalogada.",
            "2_visitable": "Portal/endpoint responde HTTP sin rechazo de red.",
            "3_tecnicamente_accesible": "Permite consulta automatizada legítima respetando robots.txt y sin evasión.",
            "4_recolectada": "Descarga/respuesta en vivo obtenida con éxito.",
            "5_procesada": "Registros parseados, limpiados y normalizados.",
            "6_incorporada_newar": "Indexada en data/atlas_osint.json y vistas operativas de NEWAR.",
            "7_actualizacion_verificada": "Actualización confirmada con marca temporal y conteo real.",
            "8_licencia_comprobada": "Condiciones de licencia y bandera de uso_comercial evaluadas explícitamente.",
        },
        "resumen": resumen,
        "fuentes": ordered,
    }
    with open(ruta, "w", encoding="utf-8") as fh:
        json.dump(doc, fh, ensure_ascii=False, separators=(",", ":"))
    return resumen


def merge_fuentes_registro_maestro(new_status_list):
    ruta = os.path.join(RAIZ, "data", "fuentes_registro.json")
    reg = json.load(open(ruta, encoding="utf-8"))
    existing_ids = {f["fuente_id"] for f in reg.get("fuentes", [])}
    existing_urls = {f.get("url_canonica") for f in reg.get("fuentes", []) if f.get("url_canonica")}
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    added = 0
    for st in new_status_list:
        fid = st["fuente_id"]
        u_orig = st["url"]
        u_can = normalize_url(u_orig)
        if fid in existing_ids or (u_can and u_can in existing_urls):
            continue
        ok = st.get("estado_ciclo") == "actualizacion_verificada"
        acc = st.get("estado_ciclo") == "accesible"
        disp = "disponible" if (ok or acc) else ("bloqueada_403" if st.get("http_status") == 403 else "degradada")
        est_ver = "verificada" if ok else ("parcialmente_verificada" if acc else "no_disponible")
        tipo_acc = "api_rest" if "api" in (st.get("metodo_acceso") or "").lower() else ("descarga" if "csv" in (st.get("metodo_acceso") or "").lower() else "html_estatico")
        fmt = ["json"] if tipo_acc == "api_rest" else (["csv"] if tipo_acc == "descarga" else ["html"])
        entry = {
            "fuente_id": fid,
            "nombre_oficial": st["nombre"],
            "organismo_responsable": st["organismo"],
            "jurisdiccion": st["jurisdiccion"],
            "categoria_tematica": st["categoria"],
            "url_original": u_orig,
            "contenido": f"{st['nombre']} · Uso comercial: {st.get('uso_comercial', 'no_determinado')}.",
            "formato": fmt,
            "frecuencia_actualizacion": "Continua / según organismo",
            "ultima_verificacion": today,
            "disponibilidad": disp,
            "condiciones_licencia": st.get("condiciones_licencia") or "Pendiente",
            "confiabilidad_documental": "A" if ("gob.ar" in u_orig or "worldbank.org" in u_orig or "iadb.org" in u_orig or "unstats.un.org" in u_orig) else "B",
            "observaciones_limitaciones": (st.get("error") or f"Licencia verificada: {st.get('condiciones_licencia')}. Uso comercial: {st.get('uso_comercial')}."),
            "modulo_destino": ["atlas_osint", "calidad", "investigacion"],
            "tipo_acceso": tipo_acc,
            "endpoints": [u_orig] if tipo_acc == "api_rest" else [],
            "autenticacion": "ninguna",
            "respeta_robots": "verificado_restringido" if disp == "bloqueada_403" else ("no_aplica_api" if tipo_acc == "api_rest" else "verificado_permitido"),
            "url_canonica": u_can,
            "idioma": "es/en",
            "alcance_geografico": st["jurisdiccion"],
            "temas": ["osint", "actores", "financiamiento", "estadisticas"],
            "estado_verificacion": est_ver,
            "fecha_alta": today,
            "fecha_ultima_revision": today,
            "origen_registro": "descubrimiento_nuevo",
        }
        reg["fuentes"].append(entry)
        existing_ids.add(fid)
        if u_can:
            existing_urls.add(u_can)
        added += 1

    if added > 0:
        reg["actualizado"] = today
        with open(ruta, "w", encoding="utf-8") as fh:
            json.dump(reg, fh, ensure_ascii=False, indent=2)
    return added


def main():
    print("== NEWAR Macro-Prompt 06 · Colector Atlas OSINT ==")
    source_status = []

    print("1/6 Consultando ROR v2 (Salta + Argentina ONGs, universidades, gobierno, empresas)...")
    act_ror = collect_ror(source_status)
    print(f"   ROR actores: {len(act_ror)}")

    print("2/6 Consultando GLEIF LEI API (empresas, cámaras y fondos en Argentina/Salta)...")
    act_gleif = collect_gleif(source_status)
    print(f"   GLEIF actores: {len(act_gleif)}")

    print("3/6 Consultando Banco Mundial Projects v2 y Procurement Notices (AR/Salta)...")
    fin_wb, conv_wb, act_wb = collect_wb_projects_and_notices(source_status)
    print(f"   BM proyectos: {len(fin_wb)} | avisos/convocatorias: {len(conv_wb)} | ejecutoras: {len(act_wb)}")

    print("4/6 Consultando BID (IDB) Open Data CKAN (proyectos y adjudicatarios AR/Salta)...")
    fin_idb, act_idb = collect_idb_open_data(source_status)
    print(f"   BID proyectos: {len(fin_idb)} | firmas adjudicatarias: {len(act_idb)}")

    print("5/6 Consultando IATI vía d-portal + Grants.gov Search2...")
    fin_iati, act_iati = collect_iati_dportal(source_status)
    conv_grants = collect_grants_gov(source_status)
    print(f"   IATI proyectos: {len(fin_iati)} | orgs IATI: {len(act_iati)} | Grants.gov convocatorias: {len(conv_grants)}")

    print("6/8 Consultando Banco Mundial WDI + UN SDG API + Agroindustria Salta CSV...")
    stats_global = collect_global_stats(source_status)
    agro_salta = collect_salta_agro(source_status)

    print("7/8 Consultando Crossref Open Funder Registry (AR + LatAm)...")
    act_crossref = collect_crossref_funders(source_status)
    print(f"   Crossref financiadores/orgs: {len(act_crossref)}")

    print("8/8 Consultando Wikidata SPARQL (Salta + Argentina ONGs, fundaciones, hospitales, cámaras)...")
    act_wikidata = collect_wikidata_osint(source_status)
    print(f"   Wikidata actores: {len(act_wikidata)}")

    blocked_refs = identified_blocked_catalog_entries()
    all_status = source_status + blocked_refs
    pending_backlog = build_pending_sources_backlog()
    print(f"   Indicadores globales: {len(stats_global)} | Soja filas: {len(agro_salta['soja'])} | Azúcar filas: {len(agro_salta['azucar'])}")

    # Unificar actores nuevos sin colapsar homónimos ni inventar campos
    all_actores = []
    seen_ids = set()
    for a in act_ror + act_gleif + act_wb + act_idb + act_iati + act_crossref + act_wikidata:
        if a["id"] not in seen_ids:
            seen_ids.add(a["id"])
            all_actores.append(a)

    all_fin = fin_wb + fin_idb + fin_iati
    all_conv = conv_wb + conv_grants

    atlas = {
        "version": "1.1.0",
        "generado_at": datetime.now(timezone.utc).isoformat(),
        "aviso_epistemologico": "Registros obtenidos en vivo de fuentes públicas verificables con licencia declarada. Los registros preexistentes en consultoras.json y salta_expansion_ckan.json se contabilizan por separado en atlas_core.js.",
        "resumen_coleccion": {
            "actores_nuevos": len(all_actores),
            "financiamientos_nuevos": len(all_fin),
            "convocatorias_nuevas": len(all_conv),
            "convocatorias_abiertas": sum(1 for c in all_conv if c.get("abierta")),
            "indicadores_globales": len(stats_global),
            "agro_soja_campanas": len(agro_salta["soja"]),
            "agro_azucar_registros": len(agro_salta["azucar"]),
            "fuentes_evaluadas": len(all_status),
            "fuentes_pendientes": len(pending_backlog),
        },
        "actores": all_actores,
        "financiamientos": all_fin,
        "convocatorias": all_conv,
        "estadisticas_globales": stats_global,
        "sectores_datos_extra": {
            "salta_soja": agro_salta["soja"],
            "salta_azucar_alcohol": agro_salta["azucar"],
        },
        "fuentes_atlas": all_status,
        "fuentes_pendientes_investigacion": pending_backlog,
    }

    out_path = os.path.join(RAIZ, "data", "atlas_osint.json")
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(atlas, fh, ensure_ascii=False, separators=(",", ":"))

    ciclo_res = merge_fuentes_estado_ciclo(all_status)
    added_reg = merge_fuentes_registro_maestro(all_status)
    print(f"OK -> data/atlas_osint.json guardado | Ciclo total: {ciclo_res['total']} | Altas en fuentes_registro: {added_reg}")


if __name__ == "__main__":
    main()
