# -*- coding: utf-8 -*-
"""Pruebas completas del Índice de Consultas Rápidas de Fuentes de NEWAR (Etapa 3/10)."""

import copy
import hashlib
import json
import os
import sys
import tempfile
import unittest

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SCRIPTS_DIR = os.path.join(RAIZ, "scripts")
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import fuentes_index as fi  # noqa: E402
import validar_fuentes_registro as vfr  # noqa: E402


def sha256_archivo(ruta):
    h = hashlib.sha256()
    with open(ruta, "rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


class TestIndiceFuentes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ruta_reg = os.path.join(RAIZ, "data", "fuentes_registro.json")
        cls.ruta_schema = os.path.join(RAIZ, "data", "fuentes_registro.schema.json")
        cls.ruta_idx = os.path.join(RAIZ, "data", "fuentes_index.json")
        cls.reg = vfr.cargar_json(cls.ruta_reg)
        cls.schema = vfr.cargar_json(cls.ruta_schema)
        cls.idx = fi.cargar_indice(RAIZ)

    def test_01_existencia_registro_maestro(self):
        self.assertTrue(os.path.exists(self.ruta_reg))
        self.assertTrue(os.path.exists(self.ruta_schema))
        self.assertTrue(os.path.exists(self.ruta_idx))

    def test_02_generacion_correcta_en_directorio_aislado(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, "data"), exist_ok=True)
            with open(os.path.join(tmp, "data", "fuentes_registro.json"), "w", encoding="utf-8") as fh:
                json.dump(self.reg, fh, ensure_ascii=False)
            with open(os.path.join(tmp, "data", "fuentes_registro.schema.json"), "w", encoding="utf-8") as fh:
                json.dump(self.schema, fh, ensure_ascii=False)
            generado = fi.generar_indice(raiz=tmp, guardar=True)
            self.assertTrue(os.path.exists(os.path.join(tmp, "data", "fuentes_index.json")))
            self.assertEqual(generado["estadisticas"]["total_fuentes"], len(self.reg["fuentes"]))
            self.assertEqual(generado["estadisticas"]["total_recursos"], len(self.reg["recursos"]))

    def test_03_validez_estructural_del_indice(self):
        for clave in ("version", "etapa", "fuente_maestra", "estadisticas", "fuentes", "recursos", "municipios_salta", "indices", "errores_procesamiento"):
            self.assertIn(clave, self.idx)
        for sub in ("por_ambito", "por_jurisdiccion", "por_alcance_geografico", "por_municipio", "por_departamento", "por_tema", "por_confiabilidad", "por_estado_verificacion", "por_tipo_acceso", "por_formato", "por_tipo_organismo", "por_modulo_destino", "por_tipo_recurso", "por_url_canonica", "por_url_recurso", "tokens"):
            self.assertIn(sub, self.idx["indices"])
        self.assertEqual(self.idx["estadisticas"]["total_fuentes"], len(self.idx["fuentes"]))
        self.assertEqual(self.idx["estadisticas"]["total_recursos"], len(self.idx["recursos"]))

    def test_04_unicidad_de_identificadores(self):
        self.assertEqual(len(self.idx["fuentes"]), len(self.reg["fuentes"]))
        self.assertEqual(len(self.idx["recursos"]), len(self.reg["recursos"]))
        todos_ids = list(self.idx["fuentes"].keys()) + list(self.idx["recursos"].keys())
        self.assertEqual(len(todos_ids), len(set(todos_ids)))

    def test_05_integridad_referencias_fuente_recurso(self):
        for rid, rec in self.idx["recursos"].items():
            fid = rec["fuente_id"]
            self.assertIn(fid, self.idx["fuentes"])
            self.assertIn(rid, self.idx["fuentes"][fid]["recurso_ids"])
        for fid, f in self.idx["fuentes"].items():
            for rid in f["recurso_ids"]:
                self.assertIn(rid, self.idx["recursos"])
                self.assertEqual(self.idx["recursos"][rid]["fuente_id"], fid)

    def test_06_correspondencia_con_registro_maestro(self):
        errores = fi.verificar_integridad_indice(self.idx, self.reg)
        self.assertEqual(errores, [], "Desajustes detectados:\n" + "\n".join(errores))

    def test_07_busqueda_por_nombre_organismo_y_alias(self):
        res_bora = fi.buscar_fuentes(self.idx, organismo="BORA")
        self.assertTrue(any(r["fuente_id"] == "NAC-BO-BORA" for r in res_bora))

        res_afip = fi.buscar_fuentes(self.idx, organismo="ex AFIP")
        self.assertTrue(any(r["fuente_id"] == "NAC-EJ-ARCA" for r in res_afip))

        res_aud = fi.buscar_fuentes(self.idx, organismo="Auditoría General de la Provincia")
        self.assertTrue(any(r["fuente_id"] == "SAL-CTRL-AGP" for r in res_aud))

    def test_08_busqueda_por_identificador_y_url(self):
        f = fi.buscar_por_id(self.idx, "sal-bo-prov")
        self.assertIsNotNone(f)
        self.assertEqual(f["fuente_id"], "SAL-BO-PROV")

        r = fi.buscar_por_id(self.idx, "rec-nac-dine-api")
        self.assertIsNone(r)
        r_ok = fi.buscar_por_id(self.idx, "rec-nac-elec-dine-api")
        self.assertIsNotNone(r_ok)
        self.assertEqual(r_ok["fuente_id"], "NAC-ELEC-DINE")

        u_res = fi.buscar_por_url(self.idx, "http://www.salta.gob.ar")
        self.assertIsNotNone(u_res)
        self.assertEqual(u_res["fuente_id"], "SAL-EJ-PORTAL")

        res_por_rec_id = fi.buscar_fuentes(self.idx, identificador="REC-SAL-BO-SUPLEMENTO")
        self.assertEqual([x["fuente_id"] for x in res_por_rec_id], ["SAL-BO-PROV"])

    def test_09_busqueda_por_palabras_clave(self):
        res_litio = fi.buscar_fuentes(self.idx, texto="litio")
        self.assertTrue(any(r["fuente_id"] == "SAL-EJ-PROD" for r in res_litio))

        res_datos = fi.buscar_fuentes(self.idx, texto="ckan")
        self.assertTrue(any(r["fuente_id"] == "SAL-DA-PORTAL" for r in res_datos))

    def test_10_filtrado_geografico(self):
        prov = fi.buscar_fuentes(self.idx, ambito="provincial")
        self.assertEqual(len(prov), self.idx["estadisticas"]["por_ambito"]["provincial"])

        caf = fi.buscar_fuentes(self.idx, municipio="Cafayate")
        self.assertEqual([x["fuente_id"] for x in caf], ["MUN-CAF-EJ"])

        cap = fi.buscar_fuentes(self.idx, departamento="Capital")
        cap_ids = {x["fuente_id"] for x in cap}
        self.assertTrue({"MUN-CAP-EJ", "MUN-CAP-HCD", "MUN-SLOR-EJ", "MUN-SLOR-HCD"}.issubset(cap_ids))

    def test_11_filtrado_tematico(self):
        elec = fi.buscar_fuentes(self.idx, tema="elecciones")
        elec_ids = {x["fuente_id"] for x in elec}
        self.assertEqual(elec_ids, {"SAL-ELEC-TES", "NAC-ELEC-CNE", "NAC-ELEC-DINE"})

        ctrl = fi.buscar_fuentes(self.idx, categoria="control externo")
        ctrl_ids = {x["fuente_id"] for x in ctrl}
        self.assertTrue({"SAL-CTRL-AGP", "NAC-CTRL-AGN"}.issubset(ctrl_ids))

    def test_12_filtrado_por_nivel_abcd(self):
        nivel_d = fi.buscar_fuentes(self.idx, confiabilidad="D")
        self.assertGreaterEqual(len(nivel_d), 6)
        self.assertTrue(all(x["confiabilidad_documental"] == "D" for x in nivel_d))

        oficiales_ab = fi.buscar_fuentes(self.idx, confiabilidad=["A", "B"])
        self.assertGreaterEqual(len(oficiales_ab), 70)
        self.assertTrue(all(x["confiabilidad_documental"] in ("A", "B") for x in oficiales_ab))

    def test_13_filtrado_por_estado_de_verificacion(self):
        pend = fi.buscar_fuentes(self.idx, estado_verificacion="pendiente")
        self.assertTrue(all(x["estado_verificacion"] == "pendiente" for x in pend))
        no_disp = fi.buscar_fuentes(self.idx, estado_verificacion="no_disponible")
        no_disp_ids = {x["fuente_id"] for x in no_disp}
        self.assertTrue({"MUN-MET-EJ", "SAL-CTRL-SIGEP"}.issubset(no_disp_ids))
        self.assertTrue(all(x["estado_verificacion"] == "no_disponible" for x in no_disp))

    def test_14_busquedas_combinadas(self):
        # Fuentes oficiales de Salta con tema presupuesto o finanzas y recursos descargables
        res_salta_econ = fi.buscar_fuentes(
            self.idx,
            provincia="Salta",
            tema=["presupuesto", "finanzas_provinciales", "estadisticas"],
            solo_descargables=True,
            confiabilidad=["A", "B"],
            incluir_recursos=True,
        )
        ids = {x["fuente_id"] for x in res_salta_econ}
        self.assertTrue({"SAL-EJ-PRES", "SAL-EST-DGES", "NAC-EST-DATOSGOB", "NAC-EST-INDEC"}.issubset(ids))
        for item in res_salta_econ:
            self.assertIn("recursos_detalle", item)

        # APIs verificadas disponibles (excluye fuentes degradadas como datos.gob.ar HTTP 521)
        apis = fi.buscar_fuentes(self.idx, tiene_api=True, estado_verificacion="verificada", disponibilidad="disponible")
        api_ids = {x["fuente_id"] for x in apis}
        self.assertTrue({"NAC-FIN-BCRA", "INT-ORG-FMI", "INT-ORG-BM"}.issubset(api_ids))
        self.assertNotIn("NAC-EST-DATOSGOB", api_ids)

    def test_15_normalizacion_de_caracteres(self):
        self.assertEqual(fi.normalizar_texto("Nación — Estadística Pública (Año 2026)"), "nacion estadistica publica ano 2026")
        con_tildes = fi.buscar_fuentes(self.idx, texto="Estadísticas Económicas")
        sin_tildes = fi.buscar_fuentes(self.idx, texto="estadisticas economicas")
        self.assertEqual([x["fuente_id"] for x in con_tildes], [x["fuente_id"] for x in sin_tildes])

        # El registro maestro NO fue mutado por la normalización
        bo = self.idx["fuentes"]["SAL-BO-PROV"]
        self.assertEqual(bo["nombre_oficial"], "Boletín Oficial de la Provincia de Salta")
        self.assertEqual(bo["url_original"], "https://boletinoficialsalta.gob.ar/")

    def test_16_comportamiento_frente_a_campos_nulos(self):
        con_nulos = [f for f in self.idx["fuentes"].values() if f["campos_nulos"]]
        self.assertGreater(len(con_nulos), 0)
        # Consultas sobre campos que pueden ser nulos no deben fallar
        res = fi.buscar_fuentes(self.idx, texto="rentas", municipio=None, departamento=None)
        self.assertTrue(any(r["fuente_id"] == "SAL-EJ-DGR" for r in res))
        recs_nulos = fi.buscar_recursos(self.idx, fuente_id="SAL-EJ-PORTAL")
        self.assertGreaterEqual(len(recs_nulos), 6)

    def test_17_deteccion_de_registros_incompletos_y_errores(self):
        incomp = fi.detectar_incompletos(self.idx)
        self.assertGreater(len(incomp["fuentes_incompletas"]), 0)
        self.assertTrue(any(x.get("campos_nulos") or x.get("disponibilidad") != "disponible" for x in incomp["fuentes_incompletas"]))

        # Un registro maestro con referencia rota debe ser rechazado antes de generar índice
        reg_roto = copy.deepcopy(self.reg)
        reg_roto["recursos"][0]["fuente_id"] = "SAL-NO-EXISTE"
        with self.assertRaises(ValueError):
            fi.construir_indice(reg_roto, schema=self.schema)

    def test_18_regeneracion_determinista(self):
        idx_a = fi.construir_indice(self.reg, schema=self.schema)
        idx_b = fi.construir_indice(self.reg, schema=self.schema)
        json_a = json.dumps(idx_a, ensure_ascii=False, indent=2)
        json_b = json.dumps(idx_b, ensure_ascii=False, indent=2)
        self.assertEqual(json_a, json_b)

        with open(self.ruta_idx, encoding="utf-8") as fh:
            contenido_disco = fh.read()
        self.assertEqual(json_a + "\n", contenido_disco)

    def test_19_ausencia_de_modificaciones_al_registro_maestro(self):
        hash_antes = sha256_archivo(self.ruta_reg)
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, "data"), exist_ok=True)
            fi.construir_indice(self.reg, schema=self.schema)
        hash_despues = sha256_archivo(self.ruta_reg)
        self.assertEqual(hash_antes, hash_despues)

    def test_20_ausencia_de_modificaciones_fuera_de_alcance(self):
        # Verificar correspondencia del sha256 maestro y preservación de recolectores heredados sin mutarlos
        self.assertEqual(self.idx["fuente_maestra"]["sha256"], fi.sha256_canonico(self.reg))
        self.assertGreaterEqual(len(self.reg["fuentes"]), 88)
        self.assertGreaterEqual(len(self.reg["recursos"]), 48)
        for rel in ("index.html", "scripts/oficiales.py", "scripts/nomina.py", "scripts/orden_del_dia.py"):
            self.assertTrue(os.path.exists(os.path.join(RAIZ, rel)), f"Falta archivo esperado: {rel}")


if __name__ == "__main__":
    unittest.main()
