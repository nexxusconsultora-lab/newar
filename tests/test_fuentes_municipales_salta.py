#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Pruebas integrales de la Etapa 6/10: Relevamiento de Fuentes Oficiales de los 60 Municipios de Salta."""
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

CATEGORIAS_MUNICIPALES_A_H = (
    "A_gobierno_municipal",
    "B_concejo_deliberante",
    "C_normativa_municipal",
    "D_economia_administracion",
    "E_obras_servicios_publicos",
    "F_transparencia_control",
    "G_redes_canales_oficiales",
    "H_organismos_descentralizados",
)


def _norm_dep(nombre):
    s = unicodedata.normalize("NFD", str(nombre or ""))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower().strip()
    if s == "general jose de san martin":
        return "san martin"
    if s == "general guemes":
        return "guemes"
    return s


class TestFuentesMunicipalesSalta(unittest.TestCase):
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
        cls.municipios = cls.reg["cobertura_municipal_salta"]["municipios_registrados"]
        cls.por_mun = {m["municipio"]: m for m in cls.municipios}

    # 1. Cumplimiento estructural, esquemático y semver de la Etapa 6
    def test_01_cumplimiento_esquema_etapa6(self):
        err_esq, av_esq = vfr.validar_esquema_y_registro(self.reg, self.schema)
        err_epi, av_epi = vfr.validar_coherencia_epistemologica(self.reg)
        self.assertEqual(err_esq, [], f"Errores de esquema: {err_esq}")
        self.assertEqual(err_epi, [], f"Errores epistemológicos: {err_epi}")
        self.assertEqual(av_esq + av_epi, [], f"Avisos inesperados: {av_esq + av_epi}")
        ver_tuple = tuple(int(x) for x in self.reg["version"].split("."))
        self.assertGreaterEqual(ver_tuple, (1, 2, 0))
        self.assertIn("Etapa ", self.reg["etapa"])

    # 2. Preservación completa de las 113 fuentes y 87 recursos previos de Etapas 2-5
    def test_02_preservacion_fuentes_y_recursos_previos(self):
        fuentes_previas_clave = {
            "SAL-EJ-PORTAL", "SAL-EJ-SALUD", "SAL-EJ-CONT", "SAL-EJ-TESOR",
            "SAL-COMP-SALTACOMPRA", "SAL-GEO-IDESA", "SAL-BO-PROV", "SAL-ELEC-TES",
            "MUN-CAP-EJ", "MUN-CAP-HCD", "MUN-ORAN-EJ", "MUN-TART-EJ", "MUN-CAF-EJ",
            "MUN-CERR-EJ", "MUN-SLOR-EJ", "MUN-SLOR-HCD", "MUN-MET-EJ", "MUN-RF-HCD",
            "MUN-LCAL-EJ", "MUN-QUIJ-EJ", "MUN-MOSC-EJ", "MUN-TOLA-EJ",
            "MUN-CHIC-TUR", "MUN-CACH-TUR", "NAC-BO-BORA", "NAC-EST-INDEC",
        }
        self.assertTrue(fuentes_previas_clave.issubset(set(self.fuentes.keys())))
        self.assertGreaterEqual(len(self.reg["fuentes"]), 136)
        self.assertGreaterEqual(len(self.reg["recursos"]), 236)

    # 3. Unicidad de IDs y cero URLs canónicas o recursos duplicados
    def test_03_unicidad_ids_y_urls_canonicas(self):
        dups = vfr.detectar_duplicados(self.reg)
        for clave in ("urls_canonicas_duplicadas", "urls_originales_duplicadas", "endpoints_duplicados", "recursos_url_duplicada"):
            self.assertEqual(dups[clave], {}, f"Duplicados detectados en {clave}: {dups[clave]}")

    # 4. Integridad referencial completa en fuentes, recursos y cobertura municipal
    def test_04_integridad_referencial_completa(self):
        err_ref = vfr.validar_integridad_referencial(self.reg)
        self.assertEqual(err_ref, [], f"Errores referenciales: {err_ref}")
        for m in self.municipios:
            self.assertIn(m["fuente_id"], self.fuentes)
            if m["hcd_fuente_id"]:
                self.assertIn(m["hcd_fuente_id"], self.fuentes)
            for fid_rel in m.get("fuentes_relacionadas_ids", []):
                self.assertIn(fid_rel, self.fuentes, f"{m['municipio']} referencia fuente inexistente {fid_rel}")

    # 5. Cobertura nominativa exacta de 60 municipios en 23 departamentos
    def test_05_60_municipios_en_23_departamentos(self):
        cob = self.reg["cobertura_municipal_salta"]
        self.assertEqual(cob["total_municipios_provincia"], 60)
        self.assertEqual(len(self.municipios), 60)
        self.assertFalse(any(m["municipio"].lower().startswith("restantes ") for m in self.municipios))
        ids = [m["municipio_id"] for m in self.municipios]
        nombres = [m["municipio"] for m in self.municipios]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(len(nombres), len(set(nombres)))
        deps_reg = {_norm_dep(m["departamento"]) for m in self.municipios}
        deps_censo = set(self.censo["deptos"].keys())
        self.assertEqual(deps_reg, deps_censo)

    # 6. Presencia completa de categorías A-H en cada uno de los 60 municipios
    def test_06_categorias_A_a_H_completas_en_todos_los_municipios(self):
        for m in self.municipios:
            cats = m.get("categorias_A_a_H")
            self.assertIsInstance(cats, dict, msg=m["municipio"])
            for cat in CATEGORIAS_MUNICIPALES_A_H:
                self.assertIn(cat, cats, msg=f"{m['municipio']} sin categoría {cat}")
                self.assertIn("estado", cats[cat], msg=f"{m['municipio']}.{cat} sin estado")
                self.assertIsInstance(cats[cat].get("urls"), list, msg=f"{m['municipio']}.{cat}.urls debe ser lista")
            # Todo municipio debe tener al menos cobertura normativa verificada en BO Salta
            self.assertTrue(len(cats["C_normativa_municipal"]["urls"]) >= 1, msg=m["municipio"])

    # 7. Separación estricta de naturaleza de origen y portales ejecutivos propios vs micrositios vs centralizados
    def test_07_distincion_propia_vs_micrositio_vs_centralizada(self):
        clas_counts = Counter(m["clasificacion_origen_fuente"] for m in self.municipios)
        self.assertEqual(clas_counts["propia_municipal"], 12)
        self.assertEqual(clas_counts["compartida_provincial_con_micrositio_propio"], 6)
        self.assertEqual(clas_counts["propia_caida_con_respaldo_centralizado"], 1)
        self.assertEqual(clas_counts["solo_centralizada_provincial_o_nacional"], 41)

        # Nuevos ejecutivos propios verificados en Etapa 6
        self.assertEqual(self.fuentes["MUN-ABLA-EJ"]["url_original"], "https://muniaguasblancas.com.ar/")
        self.assertEqual(self.fuentes["MUN-ABLA-EJ"]["estado_verificacion"], "verificada")
        self.assertEqual(self.fuentes["MUN-HYR-EJ"]["url_original"], "https://www.hipolitoyrigoyen.gob.ar/")
        self.assertEqual(self.fuentes["MUN-HYR-EJ"]["estado_verificacion"], "verificada")
        self.assertEqual(self.fuentes["MUN-HYR-HCD"]["url_original"], "https://concejodeliberantehy.blogspot.com/")

        # Micrositios provinciales activos
        for fid in ("MUN-GGUE-EJ", "MUN-EMB-EJ", "MUN-PICH-EJ", "MUN-LVIN-EJ", "MUN-GUAC-EJ", "MUN-LAJ-EJ"):
            self.assertTrue(self.fuentes[fid]["url_original"].startswith("https://municipios.salta.gob.ar/"), msg=fid)

    # 8. Portales turísticos sectoriales nunca inflados como ejecutivos propios
    def test_08_turisticos_sectoriales_no_confundidos_con_ejecutivos(self):
        for mun_nom in ("Chicoana", "Cachi", "Seclantás", "La Poma", "San Antonio de los Cobres"):
            m = self.por_mun[mun_nom]
            self.assertEqual(m["clasificacion_origen_fuente"], "solo_centralizada_provincial_o_nacional", msg=mun_nom)
            self.assertEqual(m["estado_digital"], "portal_provincial_centralizado", msg=mun_nom)
            self.assertEqual(m["categorias_A_a_H"]["A_gobierno_municipal"]["urls"], [], msg=mun_nom)
            self.assertTrue(len(m["categorias_A_a_H"]["H_organismos_descentralizados"]["urls"]) >= 1, msg=mun_nom)
        for fid in ("MUN-CHIC-TUR", "MUN-CACH-TUR", "MUN-LCAL-TUR", "MUN-SECL-TUR", "MUN-LPOM-TUR", "MUN-SAC-TUR"):
            self.assertIn(fid, self.fuentes)

    # 9. Cobertura oficial transversal: 60/60 BO Salta, 26 Cartas Orgánicas, DGR, AGPS y Legislaturas Conectadas
    def test_09_cobertura_boletin_cartas_dgr_agps_legislaturas(self):
        bo_muns = [r for r in self.reg["recursos"] if r["recurso_id"].startswith("REC-SAL-BO-MUN-")]
        co_pdfs = [r for r in self.reg["recursos"] if r["recurso_id"].startswith("REC-SAL-CO-")]
        self.assertEqual(len(bo_muns), 60)
        self.assertEqual(len(co_pdfs), 26)
        self.assertIn("SAL-BO-MUN", self.fuentes)
        self.assertIn("SAL-BO-CARTAS", self.fuentes)
        self.assertIn("SAL-DGR-MUN", self.fuentes)
        self.assertIn("SAL-CTRL-AGPS-MUN", self.fuentes)
        self.assertEqual(self.fuentes["SAL-CTRL-AGPS-MUN"]["url_original"], "https://agps.salta.gob.ar/municipios")
        self.assertIn("NAC-LEG-CONECTADAS", self.fuentes)
        for rid in ("REC-NAC-LC-SALTA", "REC-NAC-LC-AGUARAY", "REC-NAC-LC-GUEMES", "REC-NAC-LC-CACHI"):
            self.assertIn(rid, self.recursos)

    # 10. Manejo honesto de fallas: Las Lajitas SEO spam, Metán DNS NXDOMAIN, Electoral 404 con reemplazo
    def test_10_manejo_honesto_spam_caidos_y_404(self):
        self.assertEqual(self.fuentes["MUN-LAJ-EJ"]["disponibilidad"], "degradada")
        self.assertEqual(self.fuentes["MUN-LAJ-EJ"]["estado_verificacion"], "parcialmente_verificada")
        self.assertEqual(self.por_mun["San José de Metán"]["estado_digital"], "sin_portal_verificado")
        self.assertEqual(self.fuentes["MUN-MET-EJ"]["estado_verificacion"], "no_disponible")
        self.assertEqual(self.recursos["REC-SAL-ELEC-RESULT-MUN"]["estado_verificacion"], "no_disponible")
        self.assertEqual(self.recursos["REC-SAL-ELEC-ESC-2025-XLSX"]["estado_verificacion"], "verificada")
        self.assertEqual(self.recursos["REC-SAL-ELEC-ESC-RBN-2025"]["estado_verificacion"], "verificada")

    # 11. Exclusión estricta de homonimias interprovinciales y dominios privados/parqueados
    def test_11_exclusion_homonimias_y_privados(self):
        urls_registradas = {f["url_original"] for f in self.reg["fuentes"] if f["url_original"]}
        prohibidas = (
            "https://www.generalguemes.gob.ar/",
            "https://sanlorenzo.gob.ar/",
            "https://generalviamonte.gob.ar/",
            "https://cmoldes.com.ar/",
            "https://metan.com.ar/",
            "https://vaqueros.com.ar/",
            "https://rosariodelerma.com.ar/",
        )
        for u in prohibidas:
            self.assertNotIn(u, urls_registradas)
        self.assertIn("HAL-MUN-HOMONIMIAS-01", self.hallazgos)

    # 12. No registro de las 11 plantillas vacías 2022 de municipios.salta.gob.ar como fuentes propias activas
    def test_12_no_registro_plantillas_vacias_2022(self):
        urls_registradas = {f["url_original"] for f in self.reg["fuentes"] if f["url_original"]}
        for slug in ("cachi", "lamerced", "chicoana", "elcarril", "camposanto",
                     "aguaray", "ballivian", "tartagal", "lacaldera", "rosariodelerma", "moldes"):
            self.assertNotIn(f"https://municipios.salta.gob.ar/{slug}/", urls_registradas)
        self.assertIn("HAL-MUN-PLANTILLAS-2022", self.hallazgos)

    # 13. Respeto explícito de robots.txt en fuentes municipales restringidas
    def test_13_robots_txt_municipales(self):
        for fid in ("MUN-TART-EJ", "MUN-LPOM-TUR", "MUN-SAC-TUR"):
            self.assertEqual(self.fuentes[fid]["respeta_robots"], "verificado_restringido", msg=fid)

    # 14. Conservación de null en desconocidos y prohibición de placeholders
    def test_14_null_en_desconocidos_sin_placeholders(self):
        self.assertTrue(any(f["frecuencia_actualizacion"] is None for f in self.reg["fuentes"]))
        for f in self.reg["fuentes"]:
            self.assertNotIn("https://...", f["url_original"] or "")
            for ep in f["endpoints"]:
                self.assertNotIn("https://...", ep)

    # 15. Correspondencia exacta 1:1 con el índice de Etapa 3
    def test_15_compatibilidad_exacta_indice_etapa3(self):
        errores = fidx.verificar_integridad_indice(self.indice, self.reg)
        self.assertEqual(errores, [], f"Desajuste índice-registro: {errores}")
        self.assertEqual(self.indice["estadisticas"]["total_municipios_registrados"], 60)

    # 16. Búsquedas reales de municipios de Salta en el índice
    def test_16_busquedas_municipios_en_indice(self):
        res_hyr = fidx.buscar_fuentes(self.indice, municipio="Hipolito Yrigoyen")
        self.assertEqual(sorted(r["fuente_id"] for r in res_hyr), ["MUN-HYR-EJ", "MUN-HYR-HCD"])

        res_abla = fidx.buscar_fuentes(self.indice, municipio="Aguas Blancas")
        self.assertEqual([r["fuente_id"] for r in res_abla], ["MUN-ABLA-EJ"])

        res_ggue = fidx.buscar_fuentes(self.indice, municipio="General Guemes")
        self.assertEqual([r["fuente_id"] for r in res_ggue], ["MUN-GGUE-EJ"])

        res_iruya = fidx.buscar_fuentes(self.indice, municipio="Iruya")
        self.assertEqual([r["fuente_id"] for r in res_iruya], ["SAL-BO-MUN"])

        res_rf = fidx.buscar_fuentes(self.indice, municipio="Rosario de la Frontera")
        self.assertEqual(sorted(r["fuente_id"] for r in res_rf), ["MUN-RF-HCD", "SAL-BO-MUN"])

    # 17. Compatibilidad estricta con Trazabilidad Documental (Etapa 4)
    def test_17_compatibilidad_trazabilidad_etapa4(self):
        res = td.validar_trazabilidad(self.traza, fuentes_index=self.indice, raiz=RAIZ)
        self.assertTrue(res["valido"], f"Trazabilidad inválida: {res['errores']}")
        self.assertEqual(self.traza["marco_fuentes"]["total_fuentes_indexadas"], len(self.reg["fuentes"]))
        self.assertEqual(self.traza["marco_fuentes"]["registro_maestro_sha256"], self.indice["fuente_maestra"]["sha256"])

    # 18. Preservación de hallazgos históricos y nuevos hallazgos de Etapa 6
    def test_18_hallazgos_etapa6_y_previos(self):
        esperados = (
            "HAL-DUP-01", "HAL-SEC-01", "HAL-ACC-01", "HAL-SALUD-01", "HAL-ROB-01", "HAL-SSL-01",
            "HAL-MUN-HOMONIMIAS-01", "HAL-MUN-PLANTILLAS-2022", "HAL-MUN-SPAM-LAJITAS", "HAL-MUN-ELEC-404-01",
        )
        for hid in esperados:
            self.assertIn(hid, self.hallazgos)
            self.assertTrue(self.hallazgos[hid].get("conserva_historico"))

    # 19. Auditoría de seguridad sobre datos, URLs y guía de Etapa 6
    def test_19_seguridad_datos_y_archivos(self):
        self.assertIsNone(td.contiene_codigo_peligroso(self.reg))
        self.assertIsNone(td.contiene_codigo_peligroso(self.indice))
        for r_rel in ("data/fuentes_registro.json", "data/fuentes_index.json", "data/trazabilidad_documental.json"):
            doc = vfr.cargar_json(os.path.join(RAIZ, r_rel))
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
            "GUIA_FUENTES_MUNICIPALES_SALTA.md",
            "tests/test_fuentes_municipales_salta.py",
        ):
            texto = aseg.leer(os.path.join(RAIZ, archivo_rel)) or ""
            for nombre_pat, rx in aseg.PATRONES_SECRETOS:
                self.assertIsNone(rx.search(texto), f"{archivo_rel}: coincidencia de {nombre_pat}")

    # 20. Preservación de archivos fuera de alcance y compatibilidad legacy
    def test_20_preservacion_archivos_fuera_de_alcance(self):
        for rel in ("index.html", "js/app.js"):
            ruta = os.path.join(RAIZ, rel)
            if os.path.exists(ruta):
                with open(ruta, encoding="utf-8") as fh:
                    txt = fh.read()
                self.assertNotIn("fuentes_registro", txt)
                self.assertNotIn("trazabilidad_documental", txt)
        err_comp, _, _ = vfr.auditar_compatibilidad_repo(RAIZ, self.reg)
        err_reales = [e for e in err_comp if "fuentes_index.json no debe crearse" not in e]
        self.assertEqual(err_reales, [], f"Errores de cobertura legacy: {err_reales}")


if __name__ == "__main__":
    unittest.main()
