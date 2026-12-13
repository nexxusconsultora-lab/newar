#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generador y motor de consultas rápidas del Índice de Fuentes de NEWAR (Etapa 3/10).

Lee exclusivamente `data/fuentes_registro.json` (fuente única de verdad), valida su
integridad estructural/referencial mediante `validar_fuentes_registro.py` y genera
de forma determinista `data/fuentes_index.json`.

No modifica el registro maestro, no consulta Internet y no altera archivos heredados.

Uso:
    python3 scripts/fuentes_index.py generar
    python3 scripts/fuentes_index.py verificar
    python3 scripts/fuentes_index.py estadisticas
    python3 scripts/fuentes_index.py buscar --provincia Salta --tema economia --descargable --estado verificada
"""
import argparse
import hashlib
import json
import os
import re
import sys
import unicodedata
from collections import defaultdict

RAIZ_POR_DEFECTO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import validar_fuentes_registro as vfr  # noqa: E402

FORMATOS_DESCARGABLES = frozenset(
    {"pdf", "json", "csv", "xlsx", "xls", "xml", "geojson", "shp", "gpkg", "txt"}
)
METODOS_DESCARGABLES = frozenset({"descarga", "pdf", "api_rest"})

MAPA_AMBITO_PREFIJO = {
    "SAL": "provincial",
    "MUN": "municipal",
    "NAC": "nacional",
    "INT": "internacional",
    "SEC": "secundaria",
}

MAPA_TIPO_ORGANISMO = {
    "EJ": "poder_ejecutivo",
    "LEG": "poder_legislativo",
    "JUD": "poder_judicial_y_mp",
    "CTRL": "organismo_control",
    "REG": "ente_regulador",
    "ELEC": "organismo_electoral",
    "EST": "organismo_estadistico",
    "DA": "portal_datos_abiertos",
    "BO": "boletin_oficial",
    "NORM": "repositorio_normativo",
    "PRES": "portal_presupuestario",
    "COMP": "portal_contrataciones",
    "GEO": "cartografia_y_geografia",
    "FIN": "autoridad_monetaria_financiera",
    "DES": "organismo_desarrollo_vivienda",
    "EMP": "empresa_publica",
    "EDU": "universidad",
    "CIEN": "organismo_cientifico",
    "MED": "medio_o_senal",
    "COL": "plataforma_colaborativa",
    "ORG": "organismo_internacional",
}

MAPA_TIPO_FUENTE = {
    "A": "primaria_oficial_normativa_o_registral",
    "B": "oficial_estadistica_o_tecnica",
    "C": "oficial_comunicacional",
    "D": "secundaria_periodistica_privada_o_colaborativa",
}

STOPWORDS_TOKENS = frozenset(
    {"de", "del", "la", "las", "el", "los", "y", "e", "en", "para", "por", "con", "sin", "sobre", "una", "uno", "al", "se"}
)

RX_PARENTESIS = re.compile(r"\(([^()]{2,50})\)")
ALIAS_GENERICOS_IGNORAR = frozenset(
    {
        "salta",
        "portal institucional",
        "empresa publica provincial",
        "agregador de noticias",
        "reempaquetado de capas ign",
        "en argentina gob ar",
        "en salta gob ar",
        "api v2",
        "datamapper",
        "series de tiempo y georef",
        "ckan",
        "proyecto cartografico de dominio publico",
        "nota periodistica sobre gabinete nacional",
        "incluye honorable concejo deliberante",
        "ministerio de gobierno y justicia",
        "secretaria legal y tecnica",
    }
)


def normalizar_texto(texto):
    """Normaliza cadenas para búsqueda: minúsculas, sin tildes/diacríticos y puntuación colapsada."""
    if texto is None:
        return ""
    s = unicodedata.normalize("NFD", str(texto))
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = s.lower()
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def normalizar_id(identificador):
    """Normaliza identificadores a mayúsculas sin alterar su formato con guiones."""
    if not identificador or not isinstance(identificador, str):
        return ""
    return identificador.strip().upper()


def tokenizar(texto, incluir_cortos=False):
    """Extrae tokens normalizados únicos en orden determinista."""
    norm = normalizar_texto(texto)
    if not norm:
        return []
    vistos = set()
    salida = []
    for tok in norm.split():
        if not incluir_cortos and (len(tok) < 2 or tok in STOPWORDS_TOKENS):
            continue
        if tok not in vistos:
            vistos.add(tok)
            salida.append(tok)
    return salida


def sha256_canonico(obj):
    """Calcula un hash SHA-256 determinista del objeto JSON canonizado."""
    raw = json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _inferir_ambito(fuente_id):
    pref = (fuente_id or "").split("-")[0]
    return MAPA_AMBITO_PREFIJO.get(pref, "otro")


def _inferir_tipo_organismo(fuente_id):
    partes = (fuente_id or "").split("-")
    if partes[0] == "MUN" and len(partes) >= 3:
        if partes[-1] == "HCD":
            return "concejo_deliberante"
        return "gobierno_municipal"
    if len(partes) >= 2:
        return MAPA_TIPO_ORGANISMO.get(partes[1], "institucion")
    return "institucion"


def _extraer_alias_existentes(fuente, recursos_vinculados):
    """Extrae únicamente siglas, ex-denominaciones y subdominios propios ya presentes en el registro maestro."""
    candidatos = []
    nombre_norm = normalizar_texto(fuente.get("nombre_oficial"))
    host_principal = vfr.host_base(fuente.get("url_original"))

    for txt in (fuente.get("nombre_oficial") or "", fuente.get("organismo_responsable") or ""):
        for grupo in RX_PARENTESIS.findall(txt):
            for parte in re.split(r"[,;/]", grupo):
                limpio = parte.strip()
                cn = normalizar_texto(limpio)
                if 2 <= len(limpio) <= 45 and cn and cn != nombre_norm and cn not in ALIAS_GENERICOS_IGNORAR:
                    candidatos.append(limpio)

    # Subdominios y dominios alternativos propios declarados en recursos vinculados
    for rec in recursos_vinculados:
        h_rec = vfr.host_base(rec.get("url"))
        if h_rec and h_rec != host_principal and not h_rec.endswith("youtube.com"):
            candidatos.append(h_rec)
        if rec.get("tipo_recurso") == "institucional":
            for grupo in RX_PARENTESIS.findall(rec.get("nombre") or ""):
                limpio = grupo.strip()
                cn = normalizar_texto(limpio)
                if 3 <= len(limpio) <= 40 and cn not in ALIAS_GENERICOS_IGNORAR:
                    candidatos.append(limpio)

    # Alias de dominio dual explicitado en observaciones (ej. mpd.gob.ar)
    obs = fuente.get("observaciones_limitaciones") or ""
    m_dual = re.search(r"uso dual de dominio\s+([a-z0-9.-]+)\s+.*?y\s+([a-z0-9.-]+)", obs, re.I)
    if m_dual:
        for dom in m_dual.groups():
            dl = dom.lower()
            if dl != host_principal:
                candidatos.append(dl)

    vistos_norm = set()
    alias = []
    for c in candidatos:
        cn = normalizar_texto(c)
        if cn and cn not in vistos_norm:
            vistos_norm.add(cn)
            alias.append(c)
    return sorted(alias, key=lambda x: (normalizar_texto(x), x))


def construir_indice(reg, schema=None):
    """Construye en memoria el índice derivado determinista a partir del registro maestro validado."""
    errores_procesamiento = []

    if schema is not None:
        err_esq, av_esq = vfr.validar_esquema_y_registro(reg, schema)
        for e in err_esq:
            errores_procesamiento.append({"nivel": "error", "origen": "esquema", "detalle": e})
        for a in av_esq:
            errores_procesamiento.append({"nivel": "aviso", "origen": "esquema", "detalle": a})

    for e in vfr.validar_integridad_referencial(reg):
        errores_procesamiento.append({"nivel": "error", "origen": "integridad_referencial", "detalle": e})

    err_epi, av_epi = vfr.validar_coherencia_epistemologica(reg)
    for e in err_epi:
        errores_procesamiento.append({"nivel": "error", "origen": "epistemologia", "detalle": e})
    for a in av_epi:
        errores_procesamiento.append({"nivel": "aviso", "origen": "epistemologia", "detalle": a})

    dups = vfr.detectar_duplicados(reg)
    for clave in ("urls_canonicas_duplicadas", "urls_originales_duplicadas", "endpoints_duplicados", "recursos_url_duplicada"):
        if dups[clave]:
            errores_procesamiento.append({"nivel": "error", "origen": "duplicados", "detalle": f"{clave}: {dups[clave]}"})

    errores_criticos = [ep for ep in errores_procesamiento if ep["nivel"] == "error"]
    if errores_criticos:
        raise ValueError("El registro maestro contiene errores críticos y no puede indexarse:\n" + "\n".join(e["detalle"] for e in errores_criticos))

    recursos_por_fuente = defaultdict(list)
    for r in reg.get("recursos", []):
        recursos_por_fuente[r["fuente_id"]].append(r)

    municipios_por_fuente = defaultdict(set)
    departamentos_por_fuente = defaultdict(set)
    municipios_lista = []
    for m in reg.get("cobertura_municipal_salta", {}).get("municipios_registrados", []):
        mun_nom = m.get("municipio")
        dep_nom = m.get("departamento")
        fid_ej = m.get("fuente_id")
        fid_hcd = m.get("hcd_fuente_id")
        municipios_lista.append(
            {
                "municipio": mun_nom,
                "municipio_norm": normalizar_texto(mun_nom),
                "departamento": dep_nom,
                "departamento_norm": normalizar_texto(dep_nom),
                "fuente_id": fid_ej,
                "hcd_fuente_id": fid_hcd,
                "estado_digital": m.get("estado_digital"),
                "observaciones": m.get("observaciones"),
            }
        )
        # Solo asociar directamente municipios concretos (evitar asignar "Restantes 49 municipios" a SAL-BO-PROV)
        if mun_nom and not mun_nom.lower().startswith("restantes "):
            for ref in (fid_ej, fid_hcd):
                if ref:
                    municipios_por_fuente[ref].add(mun_nom)
                    if dep_nom:
                        departamentos_por_fuente[ref].add(dep_nom)

    municipios_lista.sort(key=lambda x: (x["departamento_norm"], x["municipio_norm"]))

    fuentes_idx = {}
    recursos_idx = {}

    por_ambito = defaultdict(set)
    por_jurisdiccion = defaultdict(set)
    por_alcance = defaultdict(set)
    por_municipio = defaultdict(set)
    por_departamento = defaultdict(set)
    por_tema = defaultdict(set)
    por_confiabilidad = defaultdict(set)
    por_estado = defaultdict(set)
    por_disponibilidad = defaultdict(set)
    por_tipo_acceso = defaultdict(set)
    por_formato = defaultdict(set)
    por_tipo_organismo = defaultdict(set)
    por_modulo = defaultdict(set)
    por_tipo_recurso = defaultdict(set)
    por_metodo_recurso = defaultdict(set)
    por_url_canonica = {}
    por_url_recurso = {}
    por_alias_norm = defaultdict(set)
    tokens_idx = defaultdict(set)

    stats_campos_nulos = 0

    for f in sorted(reg.get("fuentes", []), key=lambda x: x["fuente_id"]):
        fid = f["fuente_id"]
        recs = sorted(recursos_por_fuente.get(fid, []), key=lambda x: x["recurso_id"])
        rec_ids = [r["recurso_id"] for r in recs]
        metodos_rec = sorted({r["metodo_acceso"] for r in recs})
        tipos_rec = sorted({r["tipo_recurso"] for r in recs})

        ambito = _inferir_ambito(fid)
        tipo_org = _inferir_tipo_organismo(fid)
        tipo_f = MAPA_TIPO_FUENTE.get(f["confiabilidad_documental"], "desconocida")
        alias = _extraer_alias_existentes(f, recs)
        muns = sorted(municipios_por_fuente.get(fid, set()))
        deps = sorted(departamentos_por_fuente.get(fid, set()))

        tiene_api = (
            f["tipo_acceso"] == "api_rest"
            or len(f.get("endpoints") or []) > 0
            or any(r["tipo_recurso"] == "api" or r["metodo_acceso"] == "api_rest" for r in recs)
        )
        es_descargable = (
            bool(set(f.get("formato") or []) & FORMATOS_DESCARGABLES)
            or f["tipo_acceso"] in METODOS_DESCARGABLES
            or any(r["metodo_acceso"] in METODOS_DESCARGABLES for r in recs)
        )
        campos_nulos = sorted(k for k, v in f.items() if v is None)
        if campos_nulos:
            stats_campos_nulos += 1

        partes_busqueda = [
            fid,
            f["nombre_oficial"],
            f["organismo_responsable"],
            f["jurisdiccion"],
            f["categoria_tematica"],
            f["contenido"],
            f["alcance_geografico"],
            f["observaciones_limitaciones"],
            " ".join(f.get("temas") or []),
            " ".join(alias),
            " ".join(muns),
            " ".join(deps),
            " ".join(r["nombre"] + " " + r["contenido"] for r in recs),
        ]
        texto_busqueda = normalizar_texto(" ".join(partes_busqueda))

        entrada_f = {
            "fuente_id": fid,
            "nombre_oficial": f["nombre_oficial"],
            "organismo_responsable": f["organismo_responsable"],
            "alias": alias,
            "ambito": ambito,
            "jurisdiccion": f["jurisdiccion"],
            "alcance_geografico": f["alcance_geografico"],
            "municipios": muns,
            "departamentos": deps,
            "tipo_organismo": tipo_org,
            "tipo_fuente": tipo_f,
            "categoria_tematica": f["categoria_tematica"],
            "temas": sorted(f.get("temas") or []),
            "confiabilidad_documental": f["confiabilidad_documental"],
            "url_original": f["url_original"],
            "url_canonica": f["url_canonica"],
            "endpoints": list(f.get("endpoints") or []),
            "tiene_api": tiene_api,
            "es_descargable": es_descargable,
            "tipo_acceso": f["tipo_acceso"],
            "formato": sorted(f.get("formato") or []),
            "autenticacion": f["autenticacion"],
            "disponibilidad": f["disponibilidad"],
            "estado_verificacion": f["estado_verificacion"],
            "frecuencia_actualizacion": f["frecuencia_actualizacion"],
            "ultima_verificacion": f["ultima_verificacion"],
            "fecha_ultima_revision": f["fecha_ultima_revision"],
            "modulo_destino": sorted(f.get("modulo_destino") or []),
            "recurso_ids": rec_ids,
            "metodos_acceso_recursos": metodos_rec,
            "tipos_recurso": tipos_rec,
            "observaciones_limitaciones": f["observaciones_limitaciones"],
            "campos_nulos": campos_nulos,
            "texto_busqueda": texto_busqueda,
        }
        fuentes_idx[fid] = entrada_f

        por_ambito[ambito].add(fid)
        por_jurisdiccion[normalizar_texto(f["jurisdiccion"])].add(fid)
        por_alcance[normalizar_texto(f["alcance_geografico"])].add(fid)
        for m_nom in muns:
            por_municipio[normalizar_texto(m_nom)].add(fid)
        for d_nom in deps:
            por_departamento[normalizar_texto(d_nom)].add(fid)
        for t in f.get("temas") or []:
            por_tema[normalizar_texto(t)].add(fid)
        por_confiabilidad[f["confiabilidad_documental"]].add(fid)
        por_estado[f["estado_verificacion"]].add(fid)
        por_disponibilidad[f["disponibilidad"]].add(fid)
        por_tipo_acceso[f["tipo_acceso"]].add(fid)
        for fmt in f.get("formato") or []:
            por_formato[fmt].add(fid)
        por_tipo_organismo[tipo_org].add(fid)
        for mod in f.get("modulo_destino") or []:
            por_modulo[normalizar_texto(mod)].add(fid)
        for tr in tipos_rec:
            por_tipo_recurso[tr].add(fid)
        for mr in metodos_rec:
            por_metodo_recurso[mr].add(fid)
        if f["url_canonica"]:
            por_url_canonica[f["url_canonica"]] = fid
        for al in alias:
            por_alias_norm[normalizar_texto(al)].add(fid)
        for tok in tokenizar(texto_busqueda):
            tokens_idx[tok].add(fid)

        for r in recs:
            rid = r["recurso_id"]
            r_url_can = vfr.normalizar_url(r["url"])
            r_tiene_api = r["tipo_recurso"] == "api" or r["metodo_acceso"] == "api_rest"
            r_descargable = r["metodo_acceso"] in METODOS_DESCARGABLES or r["url"].lower().endswith((".pdf", ".csv", ".json", ".xlsx", ".xls", ".geojson"))
            r_texto = normalizar_texto(
                " ".join([rid, fid, r["nombre"], r["contenido"], r["tipo_recurso"], r["metodo_acceso"], r["observaciones"], f["nombre_oficial"], f["jurisdiccion"]])
            )
            recursos_idx[rid] = {
                "recurso_id": rid,
                "fuente_id": fid,
                "nombre": r["nombre"],
                "url": r["url"],
                "url_canonica": r_url_can,
                "tipo_recurso": r["tipo_recurso"],
                "metodo_acceso": r["metodo_acceso"],
                "es_descargable": r_descargable,
                "tiene_api": r_tiene_api,
                "contenido": r["contenido"],
                "frecuencia_actualizacion": r["frecuencia_actualizacion"],
                "estado_verificacion": r["estado_verificacion"],
                "ultima_verificacion": r["ultima_verificacion"],
                "observaciones": r["observaciones"],
                "ambito": ambito,
                "confiabilidad_documental": f["confiabilidad_documental"],
                "campos_nulos": sorted(k for k, v in r.items() if v is None),
                "texto_busqueda": r_texto,
            }
            if r_url_can:
                por_url_recurso[r_url_can] = rid

    def _congelar(mapa):
        return {k: sorted(v) for k, v in sorted(mapa.items())}

    estadisticas = {
        "total_fuentes": len(fuentes_idx),
        "total_recursos": len(recursos_idx),
        "total_municipios_registrados": len(municipios_lista),
        "fuentes_con_campos_nulos": stats_campos_nulos,
        "por_ambito": {k: len(v) for k, v in sorted(por_ambito.items())},
        "por_confiabilidad": {k: len(v) for k, v in sorted(por_confiabilidad.items())},
        "por_estado_verificacion": {k: len(v) for k, v in sorted(por_estado.items())},
        "por_tipo_acceso": {k: len(v) for k, v in sorted(por_tipo_acceso.items())},
    }

    return {
        "version": "1.0.0",
        "etapa": "Etapa 3/10 — Índice de Consultas Rápidas de Fuentes",
        "fuente_maestra": {
            "archivo": "data/fuentes_registro.json",
            "version": reg.get("version"),
            "actualizado": reg.get("actualizado"),
            "sha256": sha256_canonico(reg),
        },
        "estadisticas": estadisticas,
        "fuentes": fuentes_idx,
        "recursos": recursos_idx,
        "municipios_salta": municipios_lista,
        "indices": {
            "por_ambito": _congelar(por_ambito),
            "por_jurisdiccion": _congelar(por_jurisdiccion),
            "por_alcance_geografico": _congelar(por_alcance),
            "por_municipio": _congelar(por_municipio),
            "por_departamento": _congelar(por_departamento),
            "por_tema": _congelar(por_tema),
            "por_confiabilidad": _congelar(por_confiabilidad),
            "por_estado_verificacion": _congelar(por_estado),
            "por_disponibilidad": _congelar(por_disponibilidad),
            "por_tipo_acceso": _congelar(por_tipo_acceso),
            "por_formato": _congelar(por_formato),
            "por_tipo_organismo": _congelar(por_tipo_organismo),
            "por_modulo_destino": _congelar(por_modulo),
            "por_tipo_recurso": _congelar(por_tipo_recurso),
            "por_metodo_acceso_recurso": _congelar(por_metodo_recurso),
            "por_url_canonica": dict(sorted(por_url_canonica.items())),
            "por_url_recurso": dict(sorted(por_url_recurso.items())),
            "por_alias_norm": _congelar(por_alias_norm),
            "tokens": _congelar(tokens_idx),
        },
        "errores_procesamiento": errores_procesamiento,
    }


def generar_indice(raiz=RAIZ_POR_DEFECTO, guardar=True):
    """Lee el registro maestro y su esquema, genera el índice determinista y opcionalmente lo persiste."""
    ruta_reg = os.path.join(raiz, "data", "fuentes_registro.json")
    ruta_schema = os.path.join(raiz, "data", "fuentes_registro.schema.json")
    if not os.path.exists(ruta_reg):
        raise FileNotFoundError(f"No existe el registro maestro: {ruta_reg}")
    reg = vfr.cargar_json(ruta_reg)
    schema = vfr.cargar_json(ruta_schema) if os.path.exists(ruta_schema) else None

    indice = construir_indice(reg, schema=schema)
    if guardar:
        ruta_salida = os.path.join(raiz, "data", "fuentes_index.json")
        ruta_tmp = ruta_salida + ".tmp"
        with open(ruta_tmp, "w", encoding="utf-8") as fh:
            json.dump(indice, fh, ensure_ascii=False, indent=2, sort_keys=False)
            fh.write("\n")
        os.replace(ruta_tmp, ruta_salida)
    return indice


def cargar_indice(raiz=RAIZ_POR_DEFECTO):
    return vfr.cargar_json(os.path.join(raiz, "data", "fuentes_index.json"))


def buscar_por_id(indice, identificador):
    """Localiza una fuente o un recurso por su ID (tolerante a mayúsculas/minúsculas)."""
    nid = normalizar_id(identificador)
    if not nid:
        return None
    if nid in indice.get("fuentes", {}):
        return indice["fuentes"][nid]
    if nid in indice.get("recursos", {}):
        return indice["recursos"][nid]
    return None


def buscar_por_url(indice, url):
    """Localiza una fuente o recurso por URL original o canónica."""
    norm = vfr.normalizar_url(url)
    if not norm:
        return None
    indices = indice.get("indices", {})
    fid = indices.get("por_url_canonica", {}).get(norm)
    if fid:
        return indice["fuentes"].get(fid)
    rid = indices.get("por_url_recurso", {}).get(norm)
    if rid:
        return indice["recursos"].get(rid)
    return None


def _aplicar_faceta(candidatos, mapa_indice, valores):
    if valores is None:
        return candidatos
    if isinstance(valores, str):
        lista = [valores]
    else:
        lista = list(valores)
    union = set()
    for val in lista:
        union.update(mapa_indice.get(val, []))
    return union if candidatos is None else (candidatos & union)


def _aplicar_faceta_norm(candidatos, mapa_indice, valores):
    if valores is None:
        return candidatos
    if isinstance(valores, str):
        lista = [valores]
    else:
        lista = list(valores)
    union = set()
    for val in lista:
        vn = normalizar_texto(val)
        union.update(mapa_indice.get(vn, []))
    return union if candidatos is None else (candidatos & union)


def buscar_fuentes(
    indice,
    *,
    texto=None,
    organismo=None,
    identificador=None,
    ambito=None,
    jurisdiccion=None,
    provincia=None,
    municipio=None,
    departamento=None,
    alcance=None,
    tema=None,
    categoria=None,
    confiabilidad=None,
    tipo_acceso=None,
    metodo_acceso=None,
    formato=None,
    tipo_organismo=None,
    tipo_fuente=None,
    tipo_recurso=None,
    estado_verificacion=None,
    disponibilidad=None,
    modulo=None,
    tiene_api=None,
    solo_descargables=None,
    incluir_recursos=False,
):
    """Ejecuta búsquedas rápidas simples o combinadas sobre el índice de fuentes."""
    fuentes = indice.get("fuentes", {})
    indices = indice.get("indices", {})

    if identificador is not None:
        nid = normalizar_id(identificador)
        if nid in fuentes:
            candidatos = {nid}
        elif nid in indice.get("recursos", {}):
            candidatos = {indice["recursos"][nid]["fuente_id"]}
        else:
            return []
    else:
        candidatos = None

    candidatos = _aplicar_faceta(candidatos, indices.get("por_ambito", {}), ambito)
    candidatos = _aplicar_faceta(candidatos, indices.get("por_confiabilidad", {}), confiabilidad)
    candidatos = _aplicar_faceta(candidatos, indices.get("por_estado_verificacion", {}), estado_verificacion)
    candidatos = _aplicar_faceta(candidatos, indices.get("por_disponibilidad", {}), disponibilidad)
    candidatos = _aplicar_faceta(candidatos, indices.get("por_tipo_acceso", {}), tipo_acceso)
    candidatos = _aplicar_faceta(candidatos, indices.get("por_formato", {}), formato)
    candidatos = _aplicar_faceta(candidatos, indices.get("por_tipo_organismo", {}), tipo_organismo)
    candidatos = _aplicar_faceta(candidatos, indices.get("por_tipo_recurso", {}), tipo_recurso)
    candidatos = _aplicar_faceta(candidatos, indices.get("por_metodo_acceso_recurso", {}), metodo_acceso)
    candidatos = _aplicar_faceta_norm(candidatos, indices.get("por_tema", {}), tema)
    candidatos = _aplicar_faceta_norm(candidatos, indices.get("por_municipio", {}), municipio)
    candidatos = _aplicar_faceta_norm(candidatos, indices.get("por_departamento", {}), departamento)
    candidatos = _aplicar_faceta_norm(candidatos, indices.get("por_modulo_destino", {}), modulo)

    if texto:
        toks = tokenizar(texto)
        if toks:
            mapa_toks = indices.get("tokens", {})
            for tk in toks:
                coinc = set(mapa_toks.get(tk, []))
                # Si no hay coincidencia exacta de token, permitir prefijo de token en el vocabulario
                if not coinc:
                    for vocab_tok, fids in mapa_toks.items():
                        if tk in vocab_tok:
                            coinc.update(fids)
                candidatos = coinc if candidatos is None else (candidatos & coinc)

    if candidatos is None:
        candidatos = set(fuentes.keys())

    prov_norm = normalizar_texto(provincia) if provincia else ""
    jur_norm = normalizar_texto(jurisdiccion) if jurisdiccion else ""
    alc_norm = normalizar_texto(alcance) if alcance else ""
    org_norm = normalizar_texto(organismo) if organismo else ""
    cat_norm = normalizar_texto(categoria) if categoria else ""
    tf_norm = normalizar_texto(tipo_fuente) if tipo_fuente else ""

    resultados = []
    for fid in sorted(candidatos):
        f = fuentes[fid]
        if prov_norm and prov_norm not in normalizar_texto(f["jurisdiccion"]) and prov_norm not in normalizar_texto(f["alcance_geografico"]):
            continue
        if jur_norm and jur_norm not in normalizar_texto(f["jurisdiccion"]):
            continue
        if alc_norm and alc_norm not in normalizar_texto(f["alcance_geografico"]):
            continue
        if org_norm:
            haystack_org = normalizar_texto(f["organismo_responsable"] + " " + f["nombre_oficial"] + " " + " ".join(f["alias"]))
            if org_norm not in haystack_org:
                continue
        if cat_norm:
            haystack_cat = normalizar_texto(f["categoria_tematica"] + " " + " ".join(f["temas"]))
            if cat_norm not in haystack_cat:
                continue
        if tf_norm and normalizar_texto(f["tipo_fuente"]) != tf_norm:
            continue
        if tiene_api is not None and bool(f["tiene_api"]) != bool(tiene_api):
            continue
        if solo_descargables is not None and bool(f["es_descargable"]) != bool(solo_descargables):
            continue

        item = dict(f)
        if incluir_recursos:
            recursos_map = indice.get("recursos", {})
            item["recursos_detalle"] = [recursos_map[rid] for rid in f["recurso_ids"] if rid in recursos_map]
        resultados.append(item)

    return resultados


def buscar_recursos(
    indice,
    *,
    texto=None,
    fuente_id=None,
    tipo_recurso=None,
    metodo_acceso=None,
    estado_verificacion=None,
    ambito=None,
    confiabilidad=None,
    tiene_api=None,
    solo_descargables=None,
):
    """Filtra recursos vinculados dentro del índice."""
    fid_norm = normalizar_id(fuente_id) if fuente_id else ""
    txt_toks = tokenizar(texto) if texto else []
    resultados = []
    for rid in sorted(indice.get("recursos", {}).keys()):
        r = indice["recursos"][rid]
        if fid_norm and r["fuente_id"] != fid_norm:
            continue
        if tipo_recurso and r["tipo_recurso"] != tipo_recurso:
            continue
        if metodo_acceso and r["metodo_acceso"] != metodo_acceso:
            continue
        if estado_verificacion and r["estado_verificacion"] != estado_verificacion:
            continue
        if ambito and r["ambito"] != ambito:
            continue
        if confiabilidad and r["confiabilidad_documental"] != confiabilidad:
            continue
        if tiene_api is not None and bool(r["tiene_api"]) != bool(tiene_api):
            continue
        if solo_descargables is not None and bool(r["es_descargable"]) != bool(solo_descargables):
            continue
        if txt_toks and not all(tk in r["texto_busqueda"] for tk in txt_toks):
            continue
        resultados.append(r)
    return resultados


def detectar_incompletos(indice):
    """Identifica fuentes y recursos con campos nulos o verificación pendiente/no disponible."""
    fuentes_incompletas = []
    for fid, f in sorted(indice.get("fuentes", {}).items()):
        if f["campos_nulos"] or f["estado_verificacion"] != "verificada":
            fuentes_incompletas.append(
                {
                    "fuente_id": fid,
                    "estado_verificacion": f["estado_verificacion"],
                    "disponibilidad": f["disponibilidad"],
                    "campos_nulos": f["campos_nulos"],
                }
            )
    recursos_incompletos = []
    for rid, r in sorted(indice.get("recursos", {}).items()):
        if r["campos_nulos"] or r["estado_verificacion"] != "verificada":
            recursos_incompletos.append(
                {
                    "recurso_id": rid,
                    "fuente_id": r["fuente_id"],
                    "estado_verificacion": r["estado_verificacion"],
                    "campos_nulos": r["campos_nulos"],
                }
            )
    return {
        "fuentes_incompletas": fuentes_incompletas,
        "recursos_incompletos": recursos_incompletos,
    }


def verificar_integridad_indice(indice, reg):
    """Comprueba correspondencia exacta 1:1 entre el índice derivado y el registro maestro."""
    errores = []
    if not isinstance(indice, dict):
        return ["El índice debe ser un objeto JSON."]

    for clave in ("version", "etapa", "fuente_maestra", "estadisticas", "fuentes", "recursos", "municipios_salta", "indices"):
        if clave not in indice:
            errores.append(f"Falta sección obligatoria en el índice: {clave}")
    if errores:
        return errores

    if indice["fuente_maestra"].get("sha256") != sha256_canonico(reg):
        errores.append("El SHA-256 del índice no coincide con data/fuentes_registro.json (índice desactualizado).")

    reg_fuentes = {f["fuente_id"]: f for f in reg.get("fuentes", [])}
    reg_recursos = {r["recurso_id"]: r for r in reg.get("recursos", [])}
    idx_fuentes = indice["fuentes"]
    idx_recursos = indice["recursos"]

    if set(reg_fuentes.keys()) != set(idx_fuentes.keys()):
        errores.append("Los fuente_id del índice no coinciden exactamente con el registro maestro.")
    if set(reg_recursos.keys()) != set(idx_recursos.keys()):
        errores.append("Los recurso_id del índice no coinciden exactamente con el registro maestro.")

    for fid, f_reg in reg_fuentes.items():
        f_idx = idx_fuentes.get(fid)
        if not f_idx:
            continue
        for campo in ("nombre_oficial", "organismo_responsable", "jurisdiccion", "url_original", "url_canonica", "confiabilidad_documental", "estado_verificacion", "disponibilidad", "tipo_acceso"):
            if f_idx.get(campo) != f_reg.get(campo):
                errores.append(f"Desajuste en {fid}.{campo}: índice != registro maestro.")
        for rid in f_idx.get("recurso_ids", []):
            if rid not in idx_recursos or idx_recursos[rid]["fuente_id"] != fid:
                errores.append(f"Referencia rota en {fid}.recurso_ids -> {rid}")

    for rid, r_reg in reg_recursos.items():
        r_idx = idx_recursos.get(rid)
        if not r_idx:
            continue
        if r_idx.get("fuente_id") not in idx_fuentes:
            errores.append(f"Recurso {rid} apunta a fuente_id inexistente {r_idx.get('fuente_id')}")
        for campo in ("nombre", "url", "tipo_recurso", "metodo_acceso", "estado_verificacion"):
            if r_idx.get(campo) != r_reg.get(campo):
                errores.append(f"Desajuste en recurso {rid}.{campo}: índice != registro maestro.")

    return errores


def main():
    ap = argparse.ArgumentParser(description="Generador y buscador del Índice de Fuentes de NEWAR (Etapa 3/10).")
    sub = ap.add_subparsers(dest="comando", required=True)

    for nombre_cmd in ("generar", "verificar", "estadisticas"):
        p = sub.add_parser(nombre_cmd)
        p.add_argument("--raiz", default=RAIZ_POR_DEFECTO)

    pb = sub.add_parser("buscar")
    pb.add_argument("--raiz", default=RAIZ_POR_DEFECTO)
    pb.add_argument("--texto")
    pb.add_argument("--id", dest="identificador")
    pb.add_argument("--organismo")
    pb.add_argument("--ambito")
    pb.add_argument("--provincia")
    pb.add_argument("--municipio")
    pb.add_argument("--departamento")
    pb.add_argument("--tema")
    pb.add_argument("--nivel", dest="confiabilidad")
    pb.add_argument("--acceso", dest="tipo_acceso")
    pb.add_argument("--estado", dest="estado_verificacion")
    pb.add_argument("--tipo-recurso")
    pb.add_argument("--api", action="store_true", default=None)
    pb.add_argument("--descargable", action="store_true", default=None)

    args = ap.parse_args()
    raiz = os.path.abspath(args.raiz)

    if args.comando == "generar":
        idx = generar_indice(raiz=raiz, guardar=True)
        est = idx["estadisticas"]
        print(f"Índice generado en data/fuentes_index.json: {est['total_fuentes']} fuentes, {est['total_recursos']} recursos, sha256={idx['fuente_maestra']['sha256'][:12]}...")
        return 0

    if args.comando == "verificar":
        reg = vfr.cargar_json(os.path.join(raiz, "data", "fuentes_registro.json"))
        idx = cargar_indice(raiz=raiz)
        errs = verificar_integridad_indice(idx, reg)
        if errs:
            for e in errs:
                print("ERROR:", e)
            return 1
        print("Verificación OK: correspondencia exacta con data/fuentes_registro.json.")
        return 0

    if args.comando == "estadisticas":
        idx = cargar_indice(raiz=raiz)
        print(json.dumps(idx["estadisticas"], ensure_ascii=False, indent=2))
        return 0

    if args.comando == "buscar":
        idx = cargar_indice(raiz=raiz)
        res = buscar_fuentes(
            idx,
            texto=args.texto,
            identificador=args.identificador,
            organismo=args.organismo,
            ambito=args.ambito,
            provincia=args.provincia,
            municipio=args.municipio,
            departamento=args.departamento,
            tema=args.tema,
            confiabilidad=args.confiabilidad,
            tipo_acceso=args.tipo_acceso,
            estado_verificacion=args.estado_verificacion,
            tipo_recurso=args.tipo_recurso,
            tiene_api=args.api,
            solo_descargables=args.descargable,
        )
        print(f"{len(res)} resultado(s):")
        for r in res:
            print(f"- [{r['confiabilidad_documental']}] {r['fuente_id']} | {r['nombre_oficial']} ({r['estado_verificacion']}) -> {r['url_canonica']}")
        return 0


if __name__ == "__main__":
    sys.exit(main())
