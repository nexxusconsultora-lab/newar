# -*- coding: utf-8 -*-
"""Pruebas unitarias para el motor continuo OSINT de NEWAR (scripts/actualizar_osint.py)."""

import json
import os
import shutil
import sys
import tempfile
import unittest

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SCRIPTS_DIR = os.path.join(RAIZ, "scripts")
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import actualizar_osint as act  # noqa: E402


class TestActualizarOsint(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="newar_osint_test_")
        self.data_dir = os.path.join(self.tmp, "data")
        os.makedirs(self.data_dir, exist_ok=True)

        self.atlas_base = {
            "version": "1.0.0",
            "generado_at": "2026-12-07T06:00:00Z",
            "actores": [
                {
                    "id": "act-ror-proyungas",
                    "nombre": "Fundación ProYungas",
                    "macro_categoria": "sociedad_civil",
                    "sector": "Ambiente y Agua",
                    "estado_actividad": "active",
                    "provincia_region": "Tucumán / Salta",
                    "web_oficial": "No disponible",
                    "fuente_id": "INT-ORG-ROR",
                    "verificado_en": "2026-12-07",
                }
            ],
            "financiamientos": [
                {
                    "id": "fin-bid-1",
                    "programa": "Proyecto Agua Salta",
                    "estado_fondo": "aprobado",
                    "monto_aprobado": 5000000,
                    "monto_comprometido": None,
                    "monto_ejecutado": None,
                    "fuente_id": "INT-ORG-BID-DATA",
                    "verificado_en": "2026-12-07",
                }
            ],
            "convocatorias": [
                {
                    "id": "conv-1",
                    "titulo": "Fondo Innovación Verde",
                    "estado": "abierta",
                    "abierta": True,
                    "fecha_cierre": "2027-03-15",
                    "fuente_id": "INT-FIN-GRANTSGOV",
                    "verificado_en": "2026-12-07",
                }
            ],
            "estadisticas_globales": [],
            "fuentes_atlas": [{"fuente_id": "INT-ORG-ROR"}, {"fuente_id": "INT-ORG-BID-DATA"}],
            "resumen_coleccion": {"actores": 1},
        }
        self.fciclo_base = {
            "fuentes": [
                {
                    "fuente_id": "INT-ORG-ROR",
                    "clave": "ror",
                    "nombre": "ROR API",
                    "categoria": "Actores",
                    "estado_ciclo": "actualizacion_verificada",
                    "http_status": 200,
                    "error": None,
                    "registros": 1,
                    "fecha_verificacion": "2026-12-07T06:00:00Z",
                    "uso_comercial": "permitido",
                },
                {
                    "fuente_id": "INT-ORG-BID-DATA",
                    "clave": "bid",
                    "nombre": "BID Datos Abiertos",
                    "categoria": "Financiamiento",
                    "estado_ciclo": "actualizacion_verificada",
                    "http_status": 200,
                    "error": None,
                    "registros": 1,
                    "fecha_verificacion": "2026-12-07T06:00:00Z",
                    "uso_comercial": "no_determinado",
                },
                {
                    "fuente_id": "NAC-DATOS-CKAN",
                    "clave": "datos_ar",
                    "nombre": "Datos Argentina",
                    "categoria": "Nacional",
                    "estado_ciclo": "identificada",
                    "http_status": 500,
                    "error": "HTTP 500",
                    "registros": 0,
                    "fecha_verificacion": "2026-12-07T06:00:00Z",
                    "uso_comercial": "permitido",
                },
            ]
        }
        with open(os.path.join(self.data_dir, "atlas_osint.json"), "w", encoding="utf-8") as fh:
            json.dump(self.atlas_base, fh, ensure_ascii=False)
        with open(os.path.join(self.data_dir, "fuentes_estado_ciclo.json"), "w", encoding="utf-8") as fh:
            json.dump(self.fciclo_base, fh, ensure_ascii=False)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_01_distingue_recaptura_sin_cambios_vs_cambio_real_contenido(self):
        # 1. Primer snapshot base
        ciclo1, hist1 = act.ejecutar_ciclo_osint(raiz=self.tmp, recolectar=False, ahora_iso="2026-12-07T06:00:00Z")
        self.assertEqual(ciclo1["resumen"]["operativas"], 2)
        self.assertEqual(ciclo1["resumen"]["degradadas_o_bloqueadas"], 1)
        self.assertEqual(len(hist1["snapshots"]), 1)

        # 2. Segunda captura donde SOLO cambian marcas temporales efímeras (verificado_en, fecha_verificacion, generado_at)
        atlas2 = json.loads(json.dumps(self.atlas_base))
        atlas2["generado_at"] = "2026-12-14T06:00:00Z"
        atlas2["actores"][0]["verificado_en"] = "2026-12-14"
        fciclo2 = json.loads(json.dumps(self.fciclo_base))
        for f in fciclo2["fuentes"]:
            f["fecha_verificacion"] = "2026-12-14T06:00:00Z"
        with open(os.path.join(self.data_dir, "atlas_osint.json"), "w", encoding="utf-8") as fh:
            json.dump(atlas2, fh, ensure_ascii=False)
        with open(os.path.join(self.data_dir, "fuentes_estado_ciclo.json"), "w", encoding="utf-8") as fh:
            json.dump(fciclo2, fh, ensure_ascii=False)

        ciclo2, _ = act.ejecutar_ciclo_osint(raiz=self.tmp, recolectar=False, ahora_iso="2026-12-14T06:00:00Z")
        self.assertEqual(ciclo2["resumen"]["con_cambio_real_contenido"], 0)
        self.assertEqual(ciclo2["resumen"]["recaptura_sin_cambios"], 2)
        ror2 = next(f for f in ciclo2["fuentes"] if f["fuente_id"] == "INT-ORG-ROR")
        self.assertFalse(ror2["cambio_contenido_real"])
        self.assertEqual(ror2["tipo_cambio"], "sin_cambios_recaptura")

        # 3. Tercera captura con cambio real de contenido en un actor y un nuevo financiamiento
        atlas3 = json.loads(json.dumps(atlas2))
        atlas3["actores"][0]["web_oficial"] = "https://proyungas.org.ar"
        atlas3["actores"][0]["sector"] = "Conservación y Desarrollo"
        atlas3["financiamientos"].append({
            "id": "fin-bid-2",
            "programa": "Nuevo Programa Litio Salta",
            "estado_fondo": "comprometido",
            "monto_aprobado": None,
            "monto_comprometido": 2000000,
            "monto_ejecutado": None,
            "fuente_id": "INT-ORG-BID-DATA",
            "verificado_en": "2026-12-21",
        })
        fciclo3 = json.loads(json.dumps(fciclo2))
        fciclo3["fuentes"][1]["registros"] = 2
        with open(os.path.join(self.data_dir, "atlas_osint.json"), "w", encoding="utf-8") as fh:
            json.dump(atlas3, fh, ensure_ascii=False)
        with open(os.path.join(self.data_dir, "fuentes_estado_ciclo.json"), "w", encoding="utf-8") as fh:
            json.dump(fciclo3, fh, ensure_ascii=False)

        ciclo3, hist3 = act.ejecutar_ciclo_osint(raiz=self.tmp, recolectar=False, ahora_iso="2026-12-21T06:00:00Z")
        self.assertEqual(ciclo3["resumen"]["con_cambio_real_contenido"], 2)
        self.assertEqual(ciclo3["resumen"]["actores_modificados"], 1)
        self.assertEqual(ciclo3["resumen"]["financiamientos_nuevos"], 1)
        self.assertIn("act-ror-proyungas", hist3["perfiles_historial"])
        self.assertEqual(hist3["perfiles_historial"]["act-ror-proyungas"][0]["tipo_cambio"], "actualizacion_campos")


if __name__ == "__main__":
    unittest.main()
