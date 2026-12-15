#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Motor Operativo de Actualización Continua OSINT de NEWAR (Macro-Prompt 07, costo $0).

Orquesta el ciclo de actualización de fuentes públicas gratuitas, detecta cambios reales
de contenido mediante hashes SHA-256 canónicos (distinguiendo cambios reales de simples
recapturas temporales), registra el historial append-only de cambios en actores,
financiamientos, convocatorias y estadísticas, y sincroniza los índices maestros
(`fuentes_index.json` y `trazabilidad_documental.json`).

Uso:
    python3 scripts/actualizar_osint.py                 # Recolecta en vivo + ciclo diff + índices
    python3 scripts/actualizar_osint.py --solo-ciclo    # Evalúa hashes/diffs sobre data/ sin red
"""
import argparse
import hashlib
import json
import os
import sys
from datetime import datetime, timedelta, timezone

RAIZ_POR_DEFECTO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import expandir_atlas_osint as exp_osint  # noqa: E402
import fuentes_index as fidx  # noqa: E402
import trazabilidad_documental as tdoc  # noqa: E402

CAMPOS_EFIMEROS_HASH = frozenset({
    "fecha_verificacion",
    "verificado_en",
    "ultima_comprobacion",
    "generado_at",
    "fetched_at",
})

FRECUENCIAS_RECOMENDADAS = {
    "INT-FIN-GRANTSGOV": ("diaria", 1),
    "INT-ORG-BM": ("semanal", 7),
    "INT-ORG-BID-DATA": ("semanal", 7),
    "INT-COOP-IATI": ("semanal", 7),
    "INT-ORG-ROR": ("mensual", 30),
    "INT-EMP-GLEIF": ("mensual", 30),
    "INT-CON-CROSSREF": ("mensual", 30),
    "INT-WD-SPARQL": ("semanal", 7),
    "INT-EST-WB-WDI": ("mensual", 30),
    "INT-EST-UN-SDG": ("mensual", 30),
    "SAL-CKAN-SOJA": ("mensual", 30),
    "SAL-CKAN-AZUCAR": ("mensual", 30),
}


def limpiar_campos_efimeros(obj):
    """Elimina marcas temporales de captura para calcular hashes puros de contenido."""
    if isinstance(obj, dict):
        return {
            k: limpiar_campos_efimeros(v)
            for k, v in sorted(obj.items())
            if k not in CAMPOS_EFIMEROS_HASH
        }
    if isinstance(obj, list):
        return [limpiar_campos_efimeros(x) for x in obj]
    return obj


def sha256_contenido(obj):
    limpio = limpiar_campos_efimeros(obj)
    raw = json.dumps(limpio, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _cargar_json(ruta, default):
    if not os.path.exists(ruta):
        return default
    try:
        with open(ruta, encoding="utf-8") as fh:
            return json.load(fh)
    except Exception:
        return default


def _guardar_json_atomico(ruta, data, pretty=False):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    tmp = ruta + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        if pretty:
            json.dump(data, fh, ensure_ascii=False, indent=2)
            fh.write("\n")
        else:
            json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, ruta)


def _index_colecciones_por_fuente(atlas):
    por_fuente = {}

    def add_item(fid, bucket, item):
        f = fid or "OTRAS"
        d = por_fuente.setdefault(f, {"actores": [], "financiamientos": [], "convocatorias": [], "indicadores": [], "extra": []})
        d[bucket].append(item)

    for a in atlas.get("actores") or []:
        add_item(a.get("fuente_id"), "actores", a)
    for fn in atlas.get("financiamientos") or []:
        add_item(fn.get("fuente_id"), "financiamientos", fn)
    for c in atlas.get("convocatorias") or []:
        add_item(c.get("fuente_id"), "convocatorias", c)
    for st in atlas.get("estadisticas_globales") or []:
        add_item(st.get("fuente_id"), "indicadores", st)

    extra = atlas.get("sectores_datos_extra") or {}
    if extra.get("salta_soja"):
        por_fuente.setdefault("SAL-CKAN-SOJA", {"actores": [], "financiamientos": [], "convocatorias": [], "indicadores": [], "extra": []})["extra"] = extra["salta_soja"]
    if extra.get("salta_azucar_alcohol"):
        por_fuente.setdefault("SAL-CKAN-AZUCAR", {"actores": [], "financiamientos": [], "convocatorias": [], "convocatorias_alt": [], "indicadores": [], "extra": []})["extra"] = extra["salta_azucar_alcohol"]

    return por_fuente


def _huellas_entidades(atlas):
    actores = {}
    for a in atlas.get("actores") or []:
        aid = a.get("id")
        if aid:
            actores[aid] = {
                "hash": sha256_contenido(a),
                "nombre": a.get("nombre"),
                "sector": a.get("sector"),
                "estado_actividad": a.get("estado_actividad"),
                "macro_categoria": a.get("macro_categoria"),
                "provincia_region": a.get("provincia_region"),
                "fuente_id": a.get("fuente_id"),
            }
    financiamientos = {}
    for f in atlas.get("financiamientos") or []:
        fid = f.get("id")
        if fid:
            financiamientos[fid] = {
                "hash": sha256_contenido(f),
                "programa": f.get("programa"),
                "estado_fondo": f.get("estado_fondo"),
                "monto_aprobado": f.get("monto_aprobado"),
                "monto_comprometido": f.get("monto_comprometido"),
                "monto_ejecutado": f.get("monto_ejecutado"),
                "fuente_id": f.get("fuente_id"),
            }
    convocatorias = {}
    for c in atlas.get("convocatorias") or []:
        cid = c.get("id")
        if cid:
            convocatorias[cid] = {
                "hash": sha256_contenido(c),
                "titulo": c.get("titulo"),
                "estado": c.get("estado"),
                "abierta": bool(c.get("abierta")),
                "fecha_cierre": c.get("fecha_cierre"),
                "fuente_id": c.get("fuente_id"),
            }
    indicadores = {}
    for s in atlas.get("estadisticas_globales") or []:
        sid = s.get("id")
        if sid:
            indicadores[sid] = {"hash": sha256_contenido(s), "nombre": s.get("nombre"), "fuente_id": s.get("fuente_id")}
    return {
        "actores": actores,
        "financiamientos": financiamientos,
        "convocatorias": convocatorias,
        "indicadores": indicadores,
    }


def _diff_mapas(prev_map, curr_map, campos_detalle):
    prev_k = set(prev_map.keys())
    curr_k = set(curr_map.keys())
    nuevos = sorted(curr_k - prev_k)
    removidos = sorted(prev_k - curr_k)
    modificados = []
    for k in sorted(prev_k & curr_k):
        if prev_map[k].get("hash") != curr_map[k].get("hash"):
            cambiados = []
            prev_vals = {}
            new_vals = {}
            for c in campos_detalle:
                if prev_map[k].get(c) != curr_map[k].get(c):
                    cambiados.append(c)
                    prev_vals[c] = prev_map[k].get(c)
                    new_vals[c] = curr_map[k].get(c)
            modificados.append({
                "id": k,
                "nombre": curr_map[k].get("nombre") or curr_map[k].get("programa") or curr_map[k].get("titulo") or k,
                "campos_modificados": cambiados or ["contenido"],
                "valores_previos": prev_vals,
                "valores_nuevos": new_vals,
                "fuente_id": curr_map[k].get("fuente_id"),
            })
    return {"nuevos": nuevos, "removidos": removidos, "modificados": modificados}


def ejecutar_ciclo_osint(raiz=RAIZ_POR_DEFECTO, recolectar=True, ahora_iso=None):
    raiz = os.path.abspath(raiz)
    data_dir = os.path.join(raiz, "data")
    now_dt = datetime.fromisoformat(ahora_iso.replace("Z", "+00:00")) if ahora_iso else datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()
    today_iso = now_dt.strftime("%Y-%m-%d")

    if recolectar:
        exp_osint.main()
        act_est.ejecutar(raiz=raiz, offline=False)

    atlas = _cargar_json(os.path.join(data_dir, "atlas_osint.json"), {})
    fciclo = _cargar_json(os.path.join(data_dir, "fuentes_estado_ciclo.json"), {"fuentes": []})
    hist_path = os.path.join(data_dir, "osint_snapshots_hist.json")
    hist = _cargar_json(hist_path, {
        "version": "1.0.0",
        "aviso_epistemologico": "Historial append-only de cambios reales en fuentes OSINT. Distingue variación de contenido real vs recaptura temporal.",
        "snapshots": [],
        "ultimas_huellas": {},
        "perfiles_historial": {},
    })
    prev_ciclo_path = os.path.join(data_dir, "osint_ciclo_actualizacion.json")
    prev_ciclo = _cargar_json(prev_ciclo_path, {"fuentes": []})
    prev_fuentes_by_id = {f.get("fuente_id"): f for f in prev_ciclo.get("fuentes", []) if f.get("fuente_id")}

    por_fuente_data = _index_colecciones_por_fuente(atlas)
    huellas_actuales = _huellas_entidades(atlas)
    huellas_previas = hist.get("ultimas_huellas") or {}
    es_primer_ciclo = not bool(huellas_previas)

    # 1. Diff por entidad para alertas e historial de cambios
    if es_primer_ciclo:
        diff_actores = {"nuevos": [], "removidos": [], "modificados": []}
        diff_fin = {"nuevos": [], "removidos": [], "modificados": []}
        diff_conv = {"nuevos": [], "removidos": [], "modificados": []}
        diff_ind = {"nuevos": [], "removidos": [], "modificados": []}
    else:
        diff_actores = _diff_mapas(huellas_previas.get("actores") or {}, huellas_actuales["actores"], ["nombre", "sector", "estado_actividad", "macro_categoria", "provincia_region"])
        diff_fin = _diff_mapas(huellas_previas.get("financiamientos") or {}, huellas_actuales["financiamientos"], ["programa", "estado_fondo", "monto_aprobado", "monto_comprometido", "monto_ejecutado"])
        diff_conv = _diff_mapas(huellas_previas.get("convocatorias") or {}, huellas_actuales["convocatorias"], ["titulo", "estado", "abierta", "fecha_cierre"])
        diff_ind = _diff_mapas(huellas_previas.get("indicadores") or {}, huellas_actuales["indicadores"], ["nombre"])

    perfiles_hist = dict(hist.get("perfiles_historial") or {})
    for aid in diff_actores["nuevos"]:
        ent = huellas_actuales["actores"][aid]
        perfiles_hist.setdefault(aid, []).insert(0, {
            "fecha": today_iso,
            "tipo_cambio": "incorporacion_nueva",
            "campos_modificados": ["registro_completo"],
            "detalle": f"Incorporado desde {ent.get('fuente_id')}",
            "fuente_id": ent.get("fuente_id"),
        })
        perfiles_hist[aid] = perfiles_hist[aid][:12]
    for mod in diff_actores["modificados"]:
        perfiles_hist.setdefault(mod["id"], []).insert(0, {
            "fecha": today_iso,
            "tipo_cambio": "actualizacion_campos",
            "campos_modificados": mod["campos_modificados"],
            "valores_previos": mod["valores_previos"],
            "valores_nuevos": mod["valores_nuevos"],
            "fuente_id": mod["fuente_id"],
        })
        perfiles_hist[mod["id"]] = perfiles_hist[mod["id"]][:12]
    for aid in diff_actores["removidos"]:
        ent_p = (huellas_previas.get("actores") or {}).get(aid) or {}
        perfiles_hist.setdefault(aid, []).insert(0, {
            "fecha": today_iso,
            "tipo_cambio": "ausente_en_ultima_captura",
            "campos_modificados": ["presencia_fuente"],
            "detalle": f"No presente en la captura reciente de {ent_p.get('fuente_id', 'fuente')}; historial conservado",
            "fuente_id": ent_p.get("fuente_id"),
        })
        perfiles_hist[aid] = perfiles_hist[aid][:12]

    # 2. Estado de recolección & detección de cambios por fuente
    fuentes_ciclo_out = []
    vistas_fid = set()
    for f in fciclo.get("fuentes") or []:
        fid = f.get("fuente_id") or f.get("clave")
        if not fid or fid in vistas_fid:
            continue
        vistas_fid.add(fid)

        prev_f = prev_fuentes_by_id.get(fid) or {}
        frec_rec, dias_cad = FRECUENCIAS_RECOMENDADAS.get(fid, ("semanal" if f.get("estado_ciclo") == "actualizacion_verificada" else "manual_revision", 7))
        es_atlas = fid in por_fuente_data or any(a.get("fuente_id") == fid for a in (atlas.get("fuentes_atlas") or []))
        frec_conf = "semanal" if (es_atlas and f.get("estado_ciclo") == "actualizacion_verificada") else ("semanal_local" if f.get("estado_ciclo") == "actualizacion_verificada" else "deshabilitada_manual")
        prox_iso = (now_dt + timedelta(days=7 if "semanal" in frec_conf else dias_cad)).strftime("%Y-%m-%d")

        col_data = por_fuente_data.get(fid)
        hash_actual = sha256_contenido(col_data) if col_data else sha256_contenido({
            "registros": f.get("registros"),
            "estado_ciclo": f.get("estado_ciclo"),
            "http_status": f.get("http_status"),
            "error": f.get("error"),
        })
        hash_anterior = prev_f.get("hash_contenido_actual")

        ok_run = f.get("estado_ciclo") == "actualizacion_verificada" and not f.get("error")
        err_list = [f["error"]] if f.get("error") else []
        estado_rec = "operativo" if ok_run else ("degradado_o_bloqueado" if f.get("http_status") in (403, 404, 429, 500) else "pendiente_api_o_revision")

        if hash_anterior is None:
            tipo_cambio = "primer_snapshot" if ok_run else "error_o_sin_datos"
            cambio_real = False
            ultima_act_detectada = now_iso if ok_run else prev_f.get("ultima_actualizacion_detectada")
        elif hash_actual != hash_anterior:
            tipo_cambio = "actualizacion_real_datos"
            cambio_real = True
            ultima_act_detectada = now_iso
        else:
            tipo_cambio = "sin_cambios_recaptura" if ok_run else "error_persistente"
            cambio_real = False
            ultima_act_detectada = prev_f.get("ultima_actualizacion_detectada") or (f.get("fecha_verificacion") if ok_run else None)

        reg_act = int(f.get("registros") or 0)
        reg_ant = prev_f.get("registros_actuales")
        inc_count = max(0, reg_act - int(reg_ant)) if (reg_ant is not None) else reg_act

        fuentes_ciclo_out.append({
            "fuente_id": fid,
            "clave": f.get("clave") or fid,
            "nombre": f.get("nombre") or fid,
            "categoria": f.get("categoria") or "General",
            "frecuencia_recomendada": frec_rec,
            "frecuencia_configurada": frec_conf,
            "ultima_ejecucion": f.get("fecha_verificacion") or now_iso,
            "ultima_ejecucion_exitosa": (f.get("fecha_verificacion") or now_iso) if ok_run else prev_f.get("ultima_ejecucion_exitosa"),
            "ultima_actualizacion_detectada": ultima_act_detectada,
            "proxima_ejecucion_prevista": prox_iso if ok_run else "pendiente_correccion_fuente",
            "estado_recolector": estado_rec,
            "http_status": f.get("http_status"),
            "errores": err_list,
            "registros_actuales": reg_act,
            "registros_anteriores": reg_ant,
            "datos_incorporados_count": inc_count,
            "hash_contenido_anterior": hash_anterior,
            "hash_contenido_actual": hash_actual,
            "cambio_contenido_real": cambio_real,
            "tipo_cambio": tipo_cambio,
            "uso_comercial": f.get("uso_comercial", "no_determinado"),
        })

    resumen_ciclo = {
        "total_fuentes": len(fuentes_ciclo_out),
        "operativas": sum(1 for x in fuentes_ciclo_out if x["estado_recolector"] == "operativo"),
        "degradadas_o_bloqueadas": sum(1 for x in fuentes_ciclo_out if x["estado_recolector"] == "degradado_o_bloqueado"),
        "con_cambio_real_contenido": sum(1 for x in fuentes_ciclo_out if x["cambio_contenido_real"]),
        "recaptura_sin_cambios": sum(1 for x in fuentes_ciclo_out if x["tipo_cambio"] == "sin_cambios_recaptura"),
        "actores_nuevos": len(diff_actores["nuevos"]),
        "actores_modificados": len(diff_actores["modificados"]),
        "actores_removidos_captura": len(diff_actores["removidos"]),
        "financiamientos_nuevos": len(diff_fin["nuevos"]),
        "financiamientos_modificados": len(diff_fin["modificados"]),
        "convocatorias_nuevas": len(diff_conv["nuevos"]),
        "convocatorias_modificadas": len(diff_conv["modificados"]),
        "indicadores_nuevos_o_actualizados": len(diff_ind["nuevos"]) + len(diff_ind["modificados"]),
    }

    ciclo_doc = {
        "version": "1.0.0",
        "ejecutado_at": now_iso,
        "modo_ejecucion": "recoleccion_viva_y_diff" if recolectar else "solo_verificacion_hash",
        "cadencia_automatizada": "GitHub Actions semanal (domingos 06:00 UTC) + disparo manual (costo $0); NO monitoreo push 24/7 en vivo.",
        "aviso_deteccion": "Solo se reporta cambio real cuando difiere el SHA-256 canónico de contenido (excluyendo marcas temporales de recaptura).",
        "resumen": resumen_ciclo,
        "diffs": {
            "actores": diff_actores,
            "financiamientos": diff_fin,
            "convocatorias": diff_conv,
            "indicadores": diff_ind,
        },
        "fuentes": fuentes_ciclo_out,
    }

    # Actualizar historial append-only de snapshots (evitar duplicar si el hash global no cambió salvo primer snapshot)
    hash_global = sha256_contenido({
        "resumen": atlas.get("resumen_coleccion"),
        "actores": len(huellas_actuales["actores"]),
        "financiamientos": len(huellas_actuales["financiamientos"]),
        "convocatorias": len(huellas_actuales["convocatorias"]),
        "indicadores": len(huellas_actuales["indicadores"]),
    })
    snaps = list(hist.get("snapshots") or [])
    if not snaps or snaps[0].get("hash_global_contenido") != hash_global:
        snaps.insert(0, {
            "snapshot_id": f"snap-{today_iso}-{hash_global[:8]}",
            "fecha": now_iso,
            "hash_global_contenido": hash_global,
            "totales": {
                "actores": len(huellas_actuales["actores"]),
                "financiamientos": len(huellas_actuales["financiamientos"]),
                "convocatorias": len(huellas_actuales["convocatorias"]),
                "indicadores": len(huellas_actuales["indicadores"]),
                "fuentes_operativas": resumen_ciclo["operativas"],
            },
            "cambios_vs_previo": resumen_ciclo,
        })
    hist_out = {
        "version": "1.0.0",
        "actualizado_at": now_iso,
        "aviso_epistemologico": hist.get("aviso_epistemologico"),
        "snapshots": snaps[:24],
        "ultimas_huellas": huellas_actuales,
        "perfiles_historial": perfiles_hist,
    }

    _guardar_json_atomico(prev_ciclo_path, ciclo_doc, pretty=False)
    _guardar_json_atomico(hist_path, hist_out, pretty=False)

    # Sincronizar índice maestro de fuentes y trazabilidad documental si existen en el repo
    if os.path.exists(os.path.join(data_dir, "fuentes_registro.json")):
        fidx.generar_indice(raiz=raiz, guardar=True)
    if os.path.exists(os.path.join(data_dir, "trazabilidad_documental.json")):
        tdoc.generar_y_validar(raiz=raiz, guardar=True)

    return ciclo_doc, hist_out


def main():
    ap = argparse.ArgumentParser(description="Actualizador OSINT continuo y detector de cambios de NEWAR")
    ap.add_argument("--raiz", default=RAIZ_POR_DEFECTO)
    ap.add_argument("--solo-ciclo", action="store_true", help="No descarga de red; recalcula hashes y diffs sobre data/ actual")
    args = ap.parse_args()

    ciclo, _ = ejecutar_ciclo_osint(raiz=args.raiz, recolectar=not args.solo_ciclo)
    r = ciclo["resumen"]
    print(
        f"OK -> Ciclo OSINT ({r['operativas']}/{r['total_fuentes']} operativas | "
        f"cambios contenido={r['con_cambio_real_contenido']} | "
        f"actores nuevos={r['actores_nuevos']} mod={r['actores_modificados']})"
    )


if __name__ == "__main__":
    main()
