# -*- coding: utf-8 -*-
"""Pruebas estructurales, referenciales, epistemológicas y de compatibilidad del Registro Maestro de Fuentes (NEWAR — Etapa 2/10)."""

import copy
import json
import os
import sys
import unittest

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SCRIPTS_DIR = os.path.join(RAIZ, "scripts")
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import validar_fuentes_registro as vfr  # noqa: E402


class TestRegistroMaestroFuentes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.reg = vfr.cargar_json(os.path.join(RAIZ, "data", "fuentes_registro.json"))
        cls.schema = vfr.cargar_json(os.path.join(RAIZ, "data", "fuentes_registro.schema.json"))

    def test_01_validez_contra_schema_y_campos_obligatorios(self):
        errores, _ = vfr.validar_esquema_y_registro(self.reg, self.schema)
        self.assertEqual(errores, [], "Errores de esquema o campos obligatorios:\n" + "\n".join(errores))

        req_fuente = set(self.schema["$defs"]["fuente"]["required"])
        self.assertEqual(len(req_fuente), 27)
        for f in self.reg["fuentes"]:
            self.assertTrue(req_fuente.issubset(f.keys()), f"Faltan campos en {f.get('fuente_id')}")

        req_rec = set(self.schema["$defs"]["recurso"]["required"])
        self.assertEqual(len(req_rec), 11)
        for r in self.reg["recursos"]:
            self.assertTrue(req_rec.issubset(r.keys()), f"Faltan campos en {r.get('recurso_id')}")

    def test_02_unicidad_de_ids_y_relaciones_sin_referencias_rotas(self):
        f_ids = [f["fuente_id"] for f in self.reg["fuentes"]]
        self.assertEqual(len(f_ids), len(set(f_ids)), "Hay fuente_id duplicados")

        r_ids = [r["recurso_id"] for r in self.reg["recursos"]]
        self.assertEqual(len(r_ids), len(set(r_ids)), "Hay recurso_id duplicados")

        h_ids = [h["hallazgo_id"] for h in self.reg["hallazgos_y_duplicados"]]
        self.assertEqual(len(h_ids), len(set(h_ids)), "Hay hallazgo_id duplicados")

        errores_ref = vfr.validar_integridad_referencial(self.reg)
        self.assertEqual(errores_ref, [], "Referencias rotas detectadas:\n" + "\n".join(errores_ref))

    def test_03_urls_validas_y_canonicas_coherentes(self):
        for f in self.reg["fuentes"]:
            if f["url_original"] is not None:
                self.assertRegex(f["url_original"], r"^https?://.+")
                self.assertEqual(
                    vfr.normalizar_url(f["url_original"]),
                    f["url_canonica"],
                    f"URL canónica inconsistente en {f['fuente_id']}",
                )
        for r in self.reg["recursos"]:
            self.assertRegex(r["url"], r"^https?://.+")

    def test_04_estados_de_verificacion_y_clasificacion_documental(self):
        estados_validos = {"verificada", "parcialmente_verificada", "pendiente", "no_disponible"}
        clasif_validas = {"A", "B", "C", "D"}
        for f in self.reg["fuentes"]:
            self.assertIn(f["estado_verificacion"], estados_validos)
            self.assertIn(f["confiabilidad_documental"], clasif_validas)
        for r in self.reg["recursos"]:
            self.assertIn(r["estado_verificacion"], estados_validos)

        err_epi, _ = vfr.validar_coherencia_epistemologica(self.reg)
        self.assertEqual(err_epi, [], "Errores epistemológicos:\n" + "\n".join(err_epi))

        # Verificación explícita sobre Wikipedia, medios periodísticos y espejo comunitario
        por_id = {f["fuente_id"]: f for f in self.reg["fuentes"]}
        for fid_sec in ("SEC-COL-WIKIPEDIA", "SEC-MED-ELLITORAL", "SEC-MED-ELTRIBUNO", "SEC-MED-GNEWS", "SEC-GEO-MGAITAN", "SAL-EDU-UCASAL"):
            self.assertIn(fid_sec, por_id)
            self.assertEqual(por_id[fid_sec]["confiabilidad_documental"], "D")

    def test_05_sin_duplicados_en_catalogo_real(self):
        dups = vfr.detectar_duplicados(self.reg)
        self.assertEqual(dups["urls_canonicas_duplicadas"], {})
        self.assertEqual(dups["urls_originales_duplicadas"], {})
        self.assertEqual(dups["endpoints_duplicados"], {})
        self.assertEqual(dups["recursos_url_duplicada"], {})

    def test_06_detector_captura_duplicados_y_referencias_rotas_sinteticas(self):
        copia = copy.deepcopy(self.reg)
        clon = copy.deepcopy(copia["fuentes"][0])
        clon["fuente_id"] = "TEST-DUP-01"
        copia["fuentes"].append(clon)
        dups = vfr.detectar_duplicados(copia)
        self.assertIn(clon["url_canonica"], dups["urls_canonicas_duplicadas"])

        copia_ref = copy.deepcopy(self.reg)
        copia_ref["recursos"][0]["fuente_id"] = "INEXISTENTE-99"
        err_ref = vfr.validar_integridad_referencial(copia_ref)
        self.assertTrue(any("INEXISTENTE-99" in e for e in err_ref))

        copia_epi = copy.deepcopy(self.reg)
        for f in copia_epi["fuentes"]:
            if f["fuente_id"] == "SEC-COL-WIKIPEDIA":
                f["confiabilidad_documental"] = "A"
        err_epi, _ = vfr.validar_coherencia_epistemologica(copia_epi)
        self.assertTrue(len(err_epi) > 0)

    def test_07_cobertura_municipal_salta_integra(self):
        cob = self.reg["cobertura_municipal_salta"]
        self.assertEqual(cob["total_municipios_provincia"], 60)
        self.assertGreaterEqual(len(cob["municipios_registrados"]), 10)
        fuente_ids = {f["fuente_id"] for f in self.reg["fuentes"]}
        for m in cob["municipios_registrados"]:
            if m["fuente_id"] is not None:
                self.assertIn(m["fuente_id"], fuente_ids)
            if m.get("hcd_fuente_id") is not None:
                self.assertIn(m["hcd_fuente_id"], fuente_ids)

    def test_08_compatibilidad_repo_y_limites_etapa_2(self):
        self.assertTrue(
            os.path.exists(os.path.join(RAIZ, "data", "fuentes_index.json")),
            "data/fuentes_index.json debe existir tras la Etapa 3.",
        )
        res = vfr.ejecutar_validacion(RAIZ)
        err_reales = [e for e in res["errores"] if "fuentes_index.json no debe crearse" not in e]
        self.assertEqual(err_reales, [], f"Validación integral falló: {err_reales}")
        self.assertGreaterEqual(res["total_fuentes"], 50)
        self.assertGreaterEqual(res["total_recursos"], 40)


if __name__ == "__main__":
    unittest.main()
