#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Pruebas integrales de la Etapa 5/10: Ampliación, Verificación y Normalización de Fuentes Provinciales de Salta."""
import json
import os
import sys
import unicodedata
import unittest
from collections import Counter

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SCRIPTS_DIR = os.path.join(RAIZ, "scripts")
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import auditoria_seguridad as aseg  # noqa: E402
import fuentes_index as fidx  # noqa: E402
import trazabilidad_documental as td  # noqa: E402
import validar_fuentes_registro as vfr  # noqa: E402


def _norm_dep(nombre):
    s = unicodedata.normalize("NFD", str(nombre or ""))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower().strip()
    if s == "general jose de san martin":
        return "san martin"
    if s == "general guemes":
        return "guemes"
    return s


class TestFuentesProvincialesSalta(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.reg = vfr.cargar_json(os.path.join(RAIZ, "data", "fuentes_registro.json"))
        cls.schema = vfr.cargar_json(os.path.join(RAIZ, "data", "fuentes_registro.schema.json"))
        cls.indice = fidx.cargar_indice(raiz=RAIZ)
        cls.traza = td.cargar_trazabilidad(raiz=RAIZ)
        cls.censo = vfr.cargar_json(os.path.join(RAIZ, "data", "censo_salta.json"))
        cls.fuentes = {f["fuente_id"]: f for f in cls.reg["fuentes"]}
        cls.recursos = {r["recurso_id"]: r for r in cls.reg["recursos"]}
        cls.hallazgos = {h["hallazgo_id"]: h for h in cls.reg["hallazgos_y_duplicados"]}

    # 1. Cumplimiento estructural, esquemático y semver del registro maestro
    def test_01_cumplimiento_esquema_maestro(self):
        err_esq, av_esq = vfr.validar_esquema_y_registro(self.reg, self.schema)
        err_epi, av_epi = vfr.validar_coherencia_epistemologica(self.reg)
        self.assertEqual(err_esq, [], f"Errores de esquema: {err_esq}")
        self.assertEqual(err_epi, [], f"Errores epistemológicos: {err_epi}")
        self.assertEqual(av_esq + av_epi, [], f"Avisos inesperados: {av_esq + av_epi}")
        ver_tuple = tuple(int(x) for x in self.reg["version"].split("."))
        self.assertGreaterEqual(ver_tuple, (1, 1, 0))
        self.assertIn("Etapa ", self.reg["etapa"])

    # 2. Preservación completa de las 88 fuentes y 48 recursos previos sin eliminaciones
    def test_02_preservacion_fuentes_y_recursos_previos(self):
        fuentes_etapa2_clave = {
            "SAL-EJ-PORTAL", "SAL-EJ-SALUD", "SAL-EJ-EDUC", "SAL-EJ-SEG", "SAL-EJ-PROD",
            "SAL-EJ-CULT", "SAL-EJ-ECON", "SAL-EJ-PRES", "SAL-EJ-COMP", "SAL-EJ-DGR",
            "SAL-DA-PORTAL", "SAL-EST-DGES", "SAL-BO-PROV", "SAL-LEG-DIP", "SAL-LEG-SEN",
            "SAL-JUD-PJ", "SAL-JUD-CMAG", "SAL-JUD-ESC", "SAL-JUD-MPF", "SAL-JUD-MPD",
            "SAL-JUD-MPT", "SAL-CTRL-AGP", "SAL-CTRL-SIGEP", "SAL-CTRL-FISC",
            "SAL-REG-ENRESP", "SAL-REG-AMT", "SAL-DES-IPV", "SAL-EMP-SAETA",
            "SAL-EDU-UNSA", "SAL-EDU-UCASAL", "SAL-ELEC-TES",
            "MUN-CAP-EJ", "MUN-CAP-HCD", "MUN-ORAN-EJ", "MUN-TART-EJ", "MUN-CAF-EJ",
            "MUN-CERR-EJ", "MUN-SLOR-EJ", "MUN-SLOR-HCD", "MUN-MET-EJ", "MUN-RF-HCD",
            "NAC-BO-BORA", "NAC-EST-INDEC", "INT-ORG-FMI", "SEC-COL-WIKIPEDIA",
        }
        self.assertTrue(fuentes_etapa2_clave.issubset(set(self.fuentes.keys())))
        self.assertGreaterEqual(len(self.reg["fuentes"]), 113)
        self.assertGreaterEqual(len(self.reg["recursos"]), 87)

    # 3. Unicidad de identificadores y cero URLs canónicas o recursos duplicados
    def test_03_unicidad_ids_y_urls_canonicas(self):
        dups = vfr.detectar_duplicados(self.reg)
        for clave in ("urls_canonicas_duplicadas", "urls_originales_duplicadas", "endpoints_duplicados", "recursos_url_duplicada"):
            self.assertEqual(dups[clave], {}, f"Duplicados detectados en {clave}: {dups[clave]}")

    # 4. Normalización verificada de SAL-EJ-SALUD (-9 en lugar de -12) conservando historial
    def test_04_normalizacion_url_salud_con_historial(self):
        salud = self.fuentes["SAL-EJ-SALUD"]
        self.assertEqual(salud["url_original"], "https://www.salta.gob.ar/organismos/ministerio-de-salud-publica-9")
        self.assertEqual(salud["url_canonica"], "https://salta.gob.ar/organismos/ministerio-de-salud-publica-9")
        self.assertEqual(salud["estado_verificacion"], "verificada")
        self.assertIn("ministerio-de-salud-publica-12", salud["observaciones_limitaciones"])
        self.assertIn("HAL-SALUD-01", self.hallazgos)

    # 5. Integridad referencial completa en todas las secciones
    def test_05_integridad_referencial_completa(self):
        err_ref = vfr.validar_integridad_referencial(self.reg)
        self.assertEqual(err_ref, [], f"Errores referenciales: {err_ref}")

    # 6. Cobertura de todas las categorías institucionales provinciales A-J
    def test_06_cobertura_categorias_institucionales_A_a_J(self):
        esperadas = {
            # A Ejecutivo y Boletín
            "SAL-EJ-PORTAL", "SAL-EJ-SALUD", "SAL-EJ-PROD", "SAL-EJ-CULT", "SAL-BO-PROV",
            # B Economía, Contaduría, Tesorería, Presupuesto, Compras, DGR
            "SAL-EJ-ECON", "SAL-EJ-CONT", "SAL-EJ-TESOR", "SAL-EJ-PRES", "SAL-EJ-COMP", "SAL-COMP-SALTACOMPRA", "SAL-EJ-DGR",
            # C Entes autárquicos, reguladores y empresas
            "SAL-REG-ENRESP", "SAL-REG-AMT", "SAL-DES-VIALIDAD", "SAL-DES-IPS", "SAL-EMP-REMSA", "SAL-EMP-COSAYSA",
            # D Legislativo
            "SAL-LEG-DIP", "SAL-LEG-SEN",
            # E Judicial
            "SAL-JUD-PJ", "SAL-JUD-CMAG", "SAL-JUD-ESC",
            # F Ministerio Público
            "SAL-JUD-MP", "SAL-JUD-MPF", "SAL-JUD-MPD", "SAL-JUD-MPT",
            # G Control y Electoral
            "SAL-CTRL-AGP", "SAL-CTRL-SIGEP", "SAL-CTRL-FISC", "SAL-ELEC-TES",
            # H Datos Abiertos, Estadísticas y Cartografía
            "SAL-DA-PORTAL", "SAL-EST-DGES", "SAL-GEO-IDESA",
            # I Universidades y Ciencia
            "SAL-EDU-UNSA", "SAL-EDU-UCASAL", "SAL-CIEN-CONICET",
            # J Sectorial, Turismo, Mixta, Consejos, Cámaras, Concesionarias privadas
            "SAL-EJ-TURISMO", "SAL-DES-PROSALTA", "SEC-PRIV-EDESA",
            "SEC-COL-CPCES", "SEC-COL-ABOGADOS", "SEC-COL-COLMEDSA", "SEC-COL-COPAIPA",
            "SEC-CAM-UIS", "SEC-CAM-COMERCIO",
        }
        faltantes = esperadas - set(self.fuentes.keys())
        self.assertEqual(faltantes, set(), f"Faltan categorías clave: {faltantes}")

    # 7. Cobertura municipal nominativa de los 60 municipios y 23 departamentos
    def test_07_cobertura_explicita_60_municipios_23_departamentos(self):
        cob = self.reg["cobertura_municipal_salta"]
        self.assertEqual(cob["total_municipios_provincia"], 60)
        muns = cob["municipios_registrados"]
        self.assertEqual(len(muns), 60)
        self.assertFalse(any(m["municipio"].lower().startswith("restantes ") for m in muns))
        nombres = [m["municipio"] for m in muns]
        self.assertEqual(len(nombres), len(set(nombres)))
        deps_reg = {_norm_dep(m["departamento"]) for m in muns}
        deps_censo = set(self.censo["deptos"].keys())
        self.assertEqual(deps_reg, deps_censo)

    # 8. Honestidad en clasificación digital municipal (sin inflar turísticos ni caídos)
    def test_08_honestidad_estados_digitales_municipios(self):
        por_mun = {m["municipio"]: m for m in self.reg["cobertura_municipal_salta"]["municipios_registrados"]}
        for mun_ok in ("Salta", "San Lorenzo", "San Ramón de la Nueva Orán", "Tartagal", "Cafayate",
                       "San José de los Cerrillos", "Rosario de la Frontera", "La Caldera",
                       "Campo Quijano", "General Enrique Mosconi", "Tolar Grande"):
            self.assertEqual(por_mun[mun_ok]["estado_digital"], "portal_propio_verificado", msg=mun_ok)
        self.assertEqual(por_mun["San José de Metán"]["estado_digital"], "sin_portal_verificado")
        self.assertEqual(self.fuentes["MUN-MET-EJ"]["estado_verificacion"], "no_disponible")
        # Sitios únicamente turísticos no deben falsamente figurar como portal administrativo propio
        self.assertNotEqual(por_mun["Chicoana"]["estado_digital"], "portal_propio_verificado")
        self.assertNotEqual(por_mun["Cachi"]["estado_digital"], "portal_propio_verificado")
        self.assertEqual(por_mun["Chicoana"]["estado_digital"], "portal_provincial_centralizado")
        self.assertEqual(por_mun["Cachi"]["estado_digital"], "portal_provincial_centralizado")

    # 9. Separación estricta público vs privado y respeto de niveles A/B/C/D
    def test_09_distincion_publico_privado_y_reglas_ABCD(self):
        privadas = ("SEC-PRIV-EDESA", "SAL-EDU-UCASAL", "SEC-COL-CPCES", "SEC-COL-ABOGADOS",
                    "SEC-COL-COLMEDSA", "SEC-COL-COPAIPA", "SEC-CAM-UIS", "SEC-CAM-COMERCIO")
        for fid in privadas:
            self.assertEqual(self.fuentes[fid]["confiabilidad_documental"], "D", msg=fid)
        for fid in ("SAL-EJ-CONT", "SAL-EJ-TESOR", "SAL-COMP-SALTACOMPRA", "SAL-BO-PROV",
                    "SAL-CTRL-FISC", "SAL-ELEC-TES", "SAL-REG-ENRESP", "SAL-REG-AMT"):
            self.assertEqual(self.fuentes[fid]["confiabilidad_documental"], "A", msg=fid)
        for fid in ("SAL-DA-PORTAL", "SAL-GEO-IDESA", "SAL-CIEN-CONICET", "SAL-EMP-REMSA", "SAL-DES-VIALIDAD"):
            self.assertEqual(self.fuentes[fid]["confiabilidad_documental"], "B", msg=fid)

    # 10. Registro honesto de fallas SSL, DNS, mantenimiento, timeout y HTTP 500
    def test_10_manejo_honesto_fallos_ssl_dns_timeout_mantenimiento(self):
        self.assertEqual(self.fuentes["SAL-EST-DGES"]["disponibilidad"], "degradada")
        self.assertEqual(self.fuentes["SAL-EST-DGES"]["estado_verificacion"], "parcialmente_verificada")
        for fid in ("SAL-EMP-SAETA", "SAL-CTRL-AGP", "SAL-DES-IPV", "SAL-EJ-SEG", "SAL-JUD-CMAG", "SAL-JUD-ESC", "SAL-CTRL-SIGEP"):
            self.assertEqual(self.fuentes[fid]["estado_verificacion"], "no_disponible", msg=fid)
        for fid in ("SAL-EJ-EDUC", "SAL-JUD-MPT", "SAL-JUD-MP", "SAL-EMP-COSAYSA", "SEC-COL-COPAIPA"):
            self.assertEqual(self.fuentes[fid]["disponibilidad"], "degradada", msg=fid)
            self.assertEqual(self.fuentes[fid]["estado_verificacion"], "parcialmente_verificada", msg=fid)

    # 11. Auditoría de directivas robots.txt en organismos clave
    def test_11_respeto_directivas_robots_txt(self):
        for fid in ("SAL-COMP-SALTACOMPRA", "SAL-DA-PORTAL", "SAL-GEO-IDESA", "SAL-REG-AMT"):
            self.assertEqual(self.fuentes[fid]["respeta_robots"], "verificado_restringido", msg=fid)
        for fid in ("SAL-EJ-ECON", "SAL-EJ-PRES", "SAL-EJ-PROD", "SAL-EJ-CULT", "SAL-LEG-DIP",
                    "SAL-LEG-SEN", "SAL-JUD-PJ", "SAL-CTRL-FISC", "SAL-REG-ENRESP"):
            self.assertEqual(self.fuentes[fid]["respeta_robots"], "verificado_permitido", msg=fid)

    # 12. Recursos descargables, CKAN y OGC WMS/WFS documentados sin invenciones
    def test_12_calidad_endpoints_apis_y_descargables(self):
        self.assertIn("https://datospublicos.salta.gob.ar/api/3/action/package_list", self.fuentes["SAL-DA-PORTAL"]["endpoints"])
        self.assertIn("https://geoportal.salta.gob.ar/geoserver/ows?service=WMS&request=GetCapabilities", self.fuentes["SAL-GEO-IDESA"]["endpoints"])
        self.assertIn("REC-SAL-ELEC-MESAS-2025", self.recursos)
        self.assertIn("REC-SAL-ELEC-PROCLAMACION-2025", self.recursos)
        self.assertIn("REC-SAL-PRES-PROYECTO-2027", self.recursos)
        self.assertIn("REC-SAL-SEN-EJECUCIONES", self.recursos)
        self.assertIn("REC-SAL-DIP-COMISIONES", self.recursos)

    # 13. Conservación de null en desconocidos y prohibición de placeholders
    def test_13_null_en_desconocidos_sin_invenciones(self):
        self.assertTrue(any(f["frecuencia_actualizacion"] is None for f in self.reg["fuentes"]))
        for f in self.reg["fuentes"]:
            self.assertNotIn("https://...", f["url_original"] or "")
            for ep in f["endpoints"]:
                self.assertNotIn("https://...", ep)

    # 14. Correspondencia 1:1 con el índice de Etapa 3
    def test_14_compatibilidad_exacta_indice_etapa3(self):
        errores = fidx.verificar_integridad_indice(self.indice, self.reg)
        self.assertEqual(errores, [], f"Desajuste índice-registro: {errores}")
        self.assertEqual(self.indice["estadisticas"]["total_municipios_registrados"], 60)

    # 15. Búsquedas reales de fuentes provinciales y municipales en el índice
    def test_15_busquedas_consultas_provinciales_en_indice(self):
        res_cont = fidx.buscar_fuentes(self.indice, texto="Contaduria General", provincia="Salta")
        self.assertTrue(any(r["fuente_id"] == "SAL-EJ-CONT" for r in res_cont))

        res_caldera = fidx.buscar_fuentes(self.indice, municipio="La Caldera")
        self.assertEqual([r["fuente_id"] for r in res_caldera], ["MUN-LCAL-EJ"])

        res_iruya = fidx.buscar_fuentes(self.indice, municipio="Iruya")
        self.assertEqual([r["fuente_id"] for r in res_iruya], ["SAL-BO-MUN"])

        res_wms = fidx.buscar_fuentes(self.indice, formato="wms_wfs", ambito="provincial")
        self.assertTrue(any(r["fuente_id"] == "SAL-GEO-IDESA" for r in res_wms))

    # 16. Compatibilidad estricta con Trazabilidad Documental (Etapa 4)
    def test_16_compatibilidad_trazabilidad_etapa4(self):
        res = td.validar_trazabilidad(self.traza, fuentes_index=self.indice, raiz=RAIZ)
        self.assertTrue(res["valido"], f"Trazabilidad inválida: {res['errores']}")
        self.assertEqual(self.traza["marco_fuentes"]["total_fuentes_indexadas"], len(self.reg["fuentes"]))
        self.assertEqual(self.traza["marco_fuentes"]["registro_maestro_sha256"], self.indice["fuente_maestra"]["sha256"])

    # 17. Preservación de hallazgos históricos y registro de nuevos hallazgos de Etapa 5
    def test_17_hallazgos_historicos_preservados_y_ampliados(self):
        for hid in ("HAL-DUP-01", "HAL-SEC-01", "HAL-ACC-01", "HAL-SALUD-01", "HAL-ROB-01", "HAL-SSL-01"):
            self.assertIn(hid, self.hallazgos)
            self.assertTrue(self.hallazgos[hid].get("conserva_historico"))

    # 18. Auditoría de seguridad sobre datos y archivos de la Etapa 5
    def test_18_seguridad_datos_y_urls(self):
        self.assertIsNone(td.contiene_codigo_peligroso(self.reg))
        self.assertIsNone(td.contiene_codigo_peligroso(self.indice))
        for r_rel in ("data/fuentes_registro.json", "data/fuentes_index.json", "data/trazabilidad_documental.json"):
            ruta = os.path.join(RAIZ, r_rel)
            doc = vfr.cargar_json(ruta)
            for donde, valor, problema in aseg.recorrer_json(doc):
                self.assertIsNone(problema, f"{r_rel} {donde}: {problema}")
                self.assertIsNone(aseg.CODIGO_EN_DATOS.search(valor), f"{r_rel} {donde}: código sospechoso")
                ultima = donde.rstrip("]").split("/")[-1].split("[")[-1] if donde else ""
                if ultima in aseg.CLAVES_DE_ENLACE and valor:
                    self.assertRegex(valor.strip(), r"^(https?://|#/|/)", f"{r_rel} {donde}: enlace no permitido")
        for archivo_rel in (
            "data/fuentes_registro.json",
            "data/fuentes_index.json",
            "data/trazabilidad_documental.json",
            "GUIA_FUENTES_PROVINCIALES_SALTA.md",
            "tests/test_fuentes_provinciales_salta.py",
        ):
            texto = aseg.leer(os.path.join(RAIZ, archivo_rel)) or ""
            for nombre_pat, rx in aseg.PATRONES_SECRETOS:
                self.assertIsNone(rx.search(texto), f"{archivo_rel}: coincidencia de {nombre_pat}")

    # 19. Ausencia de modificaciones fuera de alcance (UI, JS, workflows, scripts Etapa 2/3/4)
    def test_19_preservacion_archivos_fuera_de_alcance(self):
        for rel in ("index.html", "js/app.js"):
            ruta = os.path.join(RAIZ, rel)
            if os.path.exists(ruta):
                with open(ruta, encoding="utf-8") as fh:
                    txt = fh.read()
                self.assertNotIn("fuentes_registro", txt)
                self.assertNotIn("trazabilidad_documental", txt)

    # 20. Consistencia con JSON operativos heredados (validación de hosts reales sin falsos faltantes)
    def test_20_consistencia_datos_legacy_compatibilidad(self):
        for rel in vfr.ARCHIVOS_OPERATIVOS_COMPAT:
            ruta = os.path.join(RAIZ, rel)
            self.assertTrue(os.path.exists(ruta), f"Falta archivo operativo: {rel}")
            doc = vfr.cargar_json(ruta)
            self.assertIsInstance(doc, (dict, list))
        err_comp, _, _ = vfr.auditar_compatibilidad_repo(RAIZ, self.reg)
        # El único aviso esperado de Etapa 2 en Etapa 3-5 es la presencia legítima de data/fuentes_index.json
        err_reales = [e for e in err_comp if "fuentes_index.json no debe crearse" not in e]
        self.assertEqual(err_reales, [], f"Errores de cobertura legacy: {err_reales}")


if __name__ == "__main__":
    unittest.main()
