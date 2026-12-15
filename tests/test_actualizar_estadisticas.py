# -*- coding: utf-8 -*-
"""Pruebas unitarias para el recolector y trazabilidad estadística (scripts/actualizar_estadisticas.py)."""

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

import actualizar_estadisticas as act_est  # noqa: E402


class TestActualizarEstadisticas(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="newar_est_test_")
        self.data_dir = os.path.join(self.tmp, "data")
        os.makedirs(self.data_dir, exist_ok=True)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_01_normalizacion_periodos_y_numeros(self):
        self.assertEqual(act_est._norm_period_ckan("2025.0"), "2025")
        self.assertEqual(act_est._norm_period_ckan("2025.0-03"), "2025-03")
        self.assertEqual(act_est.to_float("1.234,56"), 1234.56)
        self.assertEqual(act_est.to_float("1234.5"), 1234.5)
        self.assertIsNone(act_est.to_float("s/d"))

    def test_02_historial_append_only_detecta_nuevo_periodo_y_revision(self):
        base_ind = act_est.make_indicator_record(
            ind_id="dge:ipc-noa",
            dimension="A",
            nombre="IPC Región NOA",
            territorio="Región NOA",
            unidad="% mensual",
            frecuencia="mensual",
            naturaleza="dato_oficial",
            fuente_id="SAL-DGE-API",
            fuente_nombre="DGE Salta / INDEC",
            fuente_url="https://estadisticas.salta.gob.ar",
            serie=[{"periodo": "2026-09", "valor": 2.1}, {"periodo": "2026-10", "valor": 1.66}],
            nivel_agregacion="region",
            licencia="Acceso público oficial",
            uso_comercial="no_determinado",
            subcategoria="Precios",
            confiabilidad="A",
            fecha_actualizacion="2026-10",
        )
        doc1 = {"indicadores": [base_ind]}
        with open(os.path.join(self.data_dir, "estadisticas_inteligencia.json"), "w", encoding="utf-8") as fh:
            json.dump(doc1, fh, ensure_ascii=False)

        # Corrida 1 (offline): alta de serie + 2 brechas honestas
        res1, _ = act_est.ejecutar(raiz=self.tmp, offline=True)
        self.assertIn("gap:salta-pbg", [i["id"] for i in res1["indicadores"]])
        self.assertIn("gap:salta-establecimientos-totales", [i["id"] for i in res1["indicadores"]])

        # Corrida 2: nuevo período 2026-11 -> debe generar alerta actualizacion_serie
        doc2 = json.loads(json.dumps(doc1))
        doc2["indicadores"][0]["serie"].append({"periodo": "2026-11", "valor": 1.52})
        doc2["indicadores"][0]["ultimo_periodo"] = "2026-11"
        doc2["indicadores"][0]["ultimo_valor"] = 1.52
        with open(os.path.join(self.data_dir, "estadisticas_inteligencia.json"), "w", encoding="utf-8") as fh:
            json.dump(doc2, fh, ensure_ascii=False)

        res2, _ = act_est.ejecutar(raiz=self.tmp, offline=True)
        self.assertTrue(any(a["tipo"] == "actualizacion_serie" for a in res2["alertas_actualizacion"]))

        # Corrida 3: revisión histórica del mismo período 2026-11 -> debe generar alerta revision_dato_historico y conservar el registro previo (append-only)
        doc3 = json.loads(json.dumps(doc2))
        doc3["indicadores"][0]["ultimo_valor"] = 1.59
        doc3["indicadores"][0]["serie"][-1]["valor"] = 1.59
        with open(os.path.join(self.data_dir, "estadisticas_inteligencia.json"), "w", encoding="utf-8") as fh:
            json.dump(doc3, fh, ensure_ascii=False)

        res3, _ = act_est.ejecutar(raiz=self.tmp, offline=True)
        self.assertTrue(any(a["tipo"] == "revision_dato_historico" for a in res3["alertas_actualizacion"]))

        with open(os.path.join(self.data_dir, "estadisticas_snapshots_hist.json"), "r", encoding="utf-8") as fh:
            hist = json.load(fh)
        entries_ipc = hist["series_historial"]["dge:ipc-noa"]
        self.assertEqual(len(entries_ipc), 3)
        self.assertEqual(entries_ipc[0]["tipo"], "revision_historica")
        self.assertEqual(entries_ipc[0]["valor_revisado_desde"], 1.52)

    def test_03_separacion_unidades_en_produccion_y_combustibles(self):
        # Verificación directa sobre el artefacto compilado en data/
        data_real = os.path.join(RAIZ, "data", "estadisticas_inteligencia.json")
        with open(data_real, "r", encoding="utf-8") as fh:
            doc = json.load(fh)
        by_id = {i["id"]: i for i in doc["indicadores"]}
        self.assertIn("ckan:venta_combustibles_m3", by_id)
        self.assertIn("ckan:venta_combustibles_tn", by_id)
        self.assertNotEqual(by_id["ckan:venta_combustibles_m3"]["unidad"], by_id["ckan:venta_combustibles_tn"]["unidad"])
        self.assertIn("ckan:produccion_carbonato_litio_tn", by_id)
        self.assertIn("gap:salta-pbg", by_id)
        self.assertEqual(by_id["gap:salta-pbg"]["naturaleza"], "dato_no_disponible")


if __name__ == "__main__":
    unittest.main()
