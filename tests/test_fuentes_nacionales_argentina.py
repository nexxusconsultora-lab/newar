#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Pruebas integrales de la Etapa 7/10: Fuentes Oficiales Nacionales de la República Argentina."""
import os
import sys
import unittest

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SCRIPTS_DIR = os.path.join(RAIZ, "scripts")
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import auditoria_seguridad as aseg  # noqa: E402
import fuentes_index as fidx  # noqa: E402
import trazabilidad_documental as td  # noqa: E402
import validar_fuentes_registro as vfr  # noqa: E402


class TestFuentesNacionalesArgentina(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.reg = vfr.cargar_json(os.path.join(RAIZ, "data", "fuentes_registro.json"))
        cls.schema = vfr.cargar_json(os.path.join(RAIZ, "data", "fuentes_registro.schema.json"))
        cls.indice = fidx.cargar_indice(raiz=RAIZ)
        cls.traza = td.cargar_trazabilidad(raiz=RAIZ)
        cls.fuentes = {f["fuente_id"]: f for f in cls.reg["fuentes"]}
        cls.recursos = {r["recurso_id"]: r for r in cls.reg["recursos"]}
        cls.hallazgos = {h["hallazgo_id"]: h for h in cls.reg["hallazgos_y_duplicados"]}
        cls.nac_fuentes = [f for f in cls.reg["fuentes"] if f["fuente_id"].startswith("NAC-")]
        cls.nac_recursos = [r for r in cls.reg["recursos"] if r["fuente_id"].startswith("NAC-")]

    # 1. Cumplimiento estructural, esquemático y semver de Etapa 7
    def test_01_cumplimiento_esquema_etapa7(self):
        err_esq, av_esq = vfr.validar_esquema_y_registro(self.reg, self.schema)
        err_epi, av_epi = vfr.validar_coherencia_epistemologica(self.reg)
        self.assertEqual(err_esq, [], f"Errores de esquema: {err_esq}")
        self.assertEqual(err_epi, [], f"Errores epistemológicos: {err_epi}")
        self.assertEqual(av_esq, [], f"Avisos de esquema inesperados: {av_esq}")
        # Único aviso epistemológico legítimo y documentado: HCDN robots=Allow:/ con WAF 403
        av_no_hcdn = [a for a in av_epi if not a.startswith("NAC-LEG-HCDN:")]
        self.assertEqual(av_no_hcdn, [], f"Avisos epistemológicos inesperados: {av_no_hcdn}")
        ver_tuple = tuple(int(x) for x in self.reg["version"].split("."))
        self.assertGreaterEqual(ver_tuple, (1, 3, 0))
        self.assertIn("Etapa 7/10", self.reg["etapa"])
        self.assertGreaterEqual(self.reg["actualizado"], "2026-12-09")

    # 2. Preservación completa de las 136 fuentes y 236 recursos previos (Etapas 2-6)
    def test_02_preservacion_fuentes_y_recursos_previos(self):
        self.assertGreaterEqual(len(self.reg["fuentes"]), 185)
        self.assertGreaterEqual(len(self.reg["recursos"]), 311)
        self.assertGreaterEqual(len(self.nac_fuentes), 87)
        self.assertGreaterEqual(len(self.nac_recursos), 105)
        claves_etapas_previas = {
            "SAL-EJ-PORTAL", "SAL-BO-MUN", "SAL-BO-CARTAS", "SAL-EDU-UNSA",
            "MUN-CAP-EJ", "MUN-HYR-EJ", "MUN-ABLA-EJ",
            "NAC-EJ-ARG", "NAC-EJ-ARCA", "NAC-EJ-ANSES", "NAC-BO-BORA",
            "NAC-NORM-INFOLEG", "NAC-NORM-SAIJ", "NAC-PRES-PA", "NAC-LEG-HCDN",
            "NAC-LEG-SEN", "NAC-JUD-CSJN", "NAC-JUD-PJN", "NAC-EST-INDEC",
            "NAC-EST-DATOSGOB", "NAC-GEO-IGN", "NAC-FIN-BCRA", "NAC-ELEC-CNE",
            "NAC-ELEC-DINE", "INT-ORG-BM", "SEC-MED-ELTRIBUNO",
        }
        faltantes = sorted(claves_etapas_previas - set(self.fuentes.keys()))
        self.assertEqual(faltantes, [], f"Fuentes previas faltantes: {faltantes}")
        self.assertEqual(len(self.reg["cobertura_municipal_salta"]["municipios_registrados"]), 60)

    # 3. Unicidad de IDs, URLs canónicas, endpoints y recursos
    def test_03_unicidad_ids_y_urls(self):
        dups = vfr.detectar_duplicados(self.reg)
        for clave in (
            "urls_canonicas_duplicadas",
            "urls_originales_duplicadas",
            "endpoints_duplicados",
            "recursos_url_duplicada",
        ):
            self.assertEqual(dups[clave], {}, f"Duplicados detectados en {clave}: {dups[clave]}")

    # 4. Integridad referencial completa
    def test_04_integridad_referencial(self):
        err_ref = vfr.validar_integridad_referencial(self.reg)
        self.assertEqual(err_ref, [], f"Errores referenciales: {err_ref}")

    # 5. Cobertura integral del Poder Ejecutivo Nacional y estructura ministerial vigente
    def test_05_poder_ejecutivo_y_ministerios_vigentes(self):
        pen_requeridos = {
            "NAC-EJ-ARG", "NAC-EJ-PRESIDENCIA", "NAC-EJ-JEFATURA", "NAC-EJ-INTERIOR",
            "NAC-EJ-ECONOMIA", "NAC-EJ-CANCILLERIA", "NAC-EJ-CANCILL", "NAC-EJ-SEGURIDAD",
            "NAC-EJ-DEFENSA", "NAC-REG-MINJUS", "NAC-EJ-SALUD", "NAC-EJ-CAPHUMANO",
            "NAC-EJ-DESREG",
        }
        for fid in pen_requeridos:
            self.assertIn(fid, self.fuentes, msg=fid)
            self.assertEqual(self.fuentes[fid]["estado_verificacion"], "verificada" if fid != "NAC-EJ-CANCILL" else "parcialmente_verificada", msg=fid)
        # Vicejefatura de Gabinete del Interior verificada como título institucional actual
        self.assertIn("Interior", self.fuentes["NAC-EJ-INTERIOR"]["nombre_oficial"])

    # 6. Cobertura del Poder Legislativo Nacional y endpoints JSON reales del Senado
    def test_06_poder_legislativo_y_api_senado(self):
        for fid in ("NAC-LEG-CONGRESO", "NAC-LEG-HCDN", "NAC-LEG-SEN", "NAC-LEG-BCN", "NAC-LEG-CONECTADAS"):
            self.assertIn(fid, self.fuentes, msg=fid)
        sen = self.fuentes["NAC-LEG-SEN"]
        self.assertEqual(sen["estado_verificacion"], "verificada")
        self.assertEqual(sen["tipo_acceso"], "mixto")
        self.assertEqual(len(sen["endpoints"]), 5)
        self.assertIn("https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarListadoSenadores/json", sen["endpoints"])
        for rid in (
            "REC-NAC-SEN-JSON-SENADORES",
            "REC-NAC-SEN-JSON-SEN-HIST",
            "REC-NAC-SEN-JSON-COMISIONES",
            "REC-NAC-SEN-JSON-TAC",
            "REC-NAC-SEN-JSON-NORM",
            "REC-NAC-BCN-LEGISLACION",
        ):
            self.assertIn(rid, self.recursos.keys())
            self.assertEqual(self.recursos[rid]["estado_verificacion"], "verificada")

    # 7. Cobertura del Poder Judicial, Ministerio Público, BORA, InfoLEG y SAIJ
    def test_07_judicial_ministerio_publico_y_legislacion(self):
        for fid in (
            "NAC-JUD-CSJN", "NAC-JUD-PJN", "NAC-JUD-CMAG", "NAC-JUD-MPF",
            "NAC-JUD-MPD", "NAC-JUD-JUSTICIAAR", "NAC-JUD-DATOS",
            "NAC-BO-BORA", "NAC-NORM-INFOLEG", "NAC-NORM-SAIJ",
        ):
            self.assertIn(fid, self.fuentes.keys(), msg=fid)
            esperado_conf = "B" if fid in ("NAC-JUD-DATOS", "NAC-JUD-JUSTICIAAR") else "A"
            self.assertEqual(self.fuentes[fid]["confiabilidad_documental"], esperado_conf, msg=fid)
        # Respeto de robots.txt en datos.jus.gob.ar (Disallow: /api/)
        jd = self.fuentes["NAC-JUD-DATOS"]
        self.assertEqual(jd["respeta_robots"], "verificado_restringido")
        self.assertEqual(jd["tipo_acceso"], "descarga")

    # 8. Economía, Presupuesto, Hacienda, BCRA v4.0, CNV y Bancos Públicos
    def test_08_economia_presupuesto_bcra_v4_y_bancos(self):
        for fid in (
            "NAC-ECON-HACIENDA", "NAC-PRES-PA", "NAC-ECON-TGN", "NAC-ECON-FINANZAS",
            "NAC-FIN-BCRA", "NAC-REG-CNV", "NAC-FIN-BNA", "NAC-FIN-BICE",
        ):
            self.assertIn(fid, self.fuentes, msg=fid)
        bcra = self.fuentes["NAC-FIN-BCRA"]
        self.assertEqual(bcra["estado_verificacion"], "verificada")
        self.assertEqual(bcra["tipo_acceso"], "api_rest")
        self.assertIn("https://api.bcra.gob.ar/estadisticas/v4.0/monetarias", bcra["endpoints"])
        self.assertIn("https://api.bcra.gob.ar/estadisticascambiarias/v1.0/Cotizaciones", bcra["endpoints"])
        # Verificación honesta: v3.0 devuelve 410 Gone (HAL-NAC-BCRA-V4)
        self.assertNotIn("https://api.bcra.gob.ar/estadisticas/v3.0/monetarias", bcra["endpoints"])
        self.assertIn("HAL-NAC-BCRA-V4", self.hallazgos)

    # 9. Administración tributaria, seguridad social, control y contrataciones
    def test_09_tributario_previsional_control_y_contrataciones(self):
        esperados = (
            "NAC-EJ-ARCA", "NAC-EJ-ANSES", "NAC-SEG-SSSALUD", "NAC-SEG-PAMI", "NAC-SEG-SRT",
            "NAC-CTRL-AGN", "NAC-CTRL-SIGEN", "NAC-CTRL-OA", "NAC-CTRL-AAIP",
            "NAC-CTRL-PTN", "NAC-CTRL-DPN", "NAC-CTRL-UIF",
            "NAC-COMP-COMPRAR", "NAC-COMP-CONTRATAR", "NAC-COMP-ONC", "NAC-INF-MAPAINV",
        )
        for fid in esperados:
            self.assertIn(fid, self.fuentes, msg=fid)
        # Búsqueda de recursos de OA DDJJ y CGN Cuenta de Inversión
        self.assertIn("REC-NAC-OA-DDJJ", self.recursos.keys())
        self.assertIn("REC-NAC-HACIENDA-CUENTA", self.recursos.keys())

    # 10. Estadísticas, Datos Abiertos, IGN WMS, Reguladores, Ciencia, Empresas y Universidades
    def test_10_estadisticas_geo_reguladores_ciencia_empresas_universidades(self):
        esperados = (
            "NAC-EST-INDEC", "NAC-EST-DATOSGOB", "NAC-GEO-IGN", "NAC-ELEC-CNE", "NAC-ELEC-DINE",
            "NAC-REG-ENRE", "NAC-REG-ENARGAS", "NAC-REG-ENACOM", "NAC-REG-CNRT",
            "NAC-REG-ANAC", "NAC-REG-ANMAT", "NAC-REG-SENASA", "NAC-INF-VIALIDAD",
            "NAC-CIEN-CONICET", "NAC-CIEN-INTI", "NAC-CIEN-INTA", "NAC-CIEN-CNEA",
            "NAC-CIEN-CONAE", "NAC-CIEN-SMN", "NAC-CIEN-SNRD",
            "NAC-EMP-AYSA", "NAC-EMP-ARSAT", "NAC-EMP-CORREO", "NAC-EMP-AEROLINEAS",
            "NAC-EMP-ENARSA", "NAC-EMP-NASA", "NAC-EMP-TRENES", "NAC-EMP-YPF",
            "NAC-EDU-UNIV", "NAC-EDU-CIN", "NAC-EDU-UBA", "NAC-EDU-UNLP", "NAC-EDU-UNC",
            "SAL-EDU-UNSA",
        )
        for fid in esperados:
            self.assertIn(fid, self.fuentes, msg=fid)
        ign = self.fuentes["NAC-GEO-IGN"]
        self.assertIn("https://wms.ign.gob.ar/geoserver/ows?service=WMS&request=GetCapabilities", ign["endpoints"])

    # 11. Honestidad ante bloqueos WAF 403, NXDOMAIN, SSL inválido, HTTP 521 y timeouts
    def test_11_manejo_honesto_fallos_y_reemplazos(self):
        # Bloqueos 403 WAF
        self.assertEqual(self.fuentes["NAC-LEG-HCDN"]["disponibilidad"], "bloqueada_403")
        self.assertEqual(self.recursos["REC-NAC-HCDN-SIL"]["estado_verificacion"], "no_disponible")
        self.assertEqual(self.fuentes["NAC-EJ-ANSES"]["disponibilidad"], "bloqueada_403")
        # Portal caído HTTP 521 en datos.gob.ar
        self.assertEqual(self.fuentes["NAC-EST-DATOSGOB"]["disponibilidad"], "degradada")
        self.assertEqual(self.fuentes["NAC-EST-DATOSGOB"]["estado_verificacion"], "parcialmente_verificada")
        self.assertIn("HAL-NAC-DATOSGOB-521", self.hallazgos)
        # Fallas SSL en AGN, ENRE (con reemplazo ENReGE verificado) y MapaInversiones
        self.assertEqual(self.fuentes["NAC-CTRL-AGN"]["disponibilidad"], "degradada")
        self.assertEqual(self.fuentes["NAC-REG-ENRE"]["disponibilidad"], "degradada")
        self.assertEqual(self.recursos["REC-NAC-ENRE-ENREGE"]["estado_verificacion"], "verificada")
        self.assertEqual(self.fuentes["NAC-INF-MAPAINV"]["disponibilidad"], "degradada")
        # Timeouts verificados sin inflar disponibilidad
        for fid in ("NAC-COMP-COMPRAR", "NAC-COMP-CONTRATAR", "NAC-JUD-MPD", "NAC-LEG-CONGRESO", "NAC-CIEN-SNRD"):
            self.assertEqual(self.fuentes[fid]["disponibilidad"], "timeout", msg=fid)
            self.assertEqual(self.fuentes[fid]["estado_verificacion"], "no_disponible", msg=fid)
        self.assertIn("HAL-NAC-WAF-TIMEOUT-01", self.hallazgos)

    # 12. Separación estricta de fuentes autenticadas / con CAPTCHA / con token
    def test_12_separacion_autenticacion_y_acceso_publico(self):
        self.assertEqual(self.fuentes["NAC-JUD-PJN"]["disponibilidad"], "requiere_captcha")
        self.assertEqual(self.fuentes["NAC-JUD-PJN"]["autenticacion"], "captcha")
        self.assertEqual(self.fuentes["NAC-ELEC-CNE"]["autenticacion"], "captcha")
        self.assertEqual(self.fuentes["NAC-ELEC-DINE"]["disponibilidad"], "requiere_token")
        self.assertEqual(self.fuentes["NAC-ELEC-DINE"]["autenticacion"], "token_jwt")
        self.assertIn("Clave Fiscal", self.fuentes["NAC-EJ-ARCA"]["observaciones_limitaciones"])

    # 13. Criterio de confiabilidad y ausencia de placeholders o fuentes secundarias infladas
    def test_13_criterios_epistemologicos_y_sin_placeholders(self):
        for f in self.nac_fuentes:
            self.assertIn(f["confiabilidad_documental"], ("A", "B", "C"))
            self.assertNotIn("https://...", f["url_original"] or "")
            for ep in f["endpoints"]:
                self.assertNotIn("https://...", ep)
                self.assertTrue(ep.startswith("https://"), msg=ep)
        for r in self.nac_recursos:
            self.assertNotIn("https://...", r["url"])

    # 14. Compatibilidad exacta 1:1 con el índice rápido de Etapa 3
    def test_14_compatibilidad_indice_etapa3_y_busquedas_nacionales(self):
        errores = fidx.verificar_integridad_indice(self.indice, self.reg)
        self.assertEqual(errores, [], f"Desajuste índice-registro: {errores}")
        self.assertEqual(self.indice["estadisticas"]["por_ambito"]["nacional"], len(self.nac_fuentes))

        res_bcra = fidx.buscar_fuentes(self.indice, ambito="nacional", texto="BCRA")
        self.assertTrue(any(r["fuente_id"] == "NAC-FIN-BCRA" for r in res_bcra))

        res_cgn = fidx.buscar_fuentes(self.indice, ambito="nacional", texto="Cuenta de Inversion")
        self.assertEqual([r["fuente_id"] for r in res_cgn], ["NAC-ECON-HACIENDA"])

        res_apis = fidx.buscar_fuentes(self.indice, ambito="nacional", tiene_api=True)
        fids_api = {r["fuente_id"] for r in res_apis}
        self.assertTrue({"NAC-FIN-BCRA", "NAC-LEG-SEN", "NAC-GEO-IGN", "NAC-ELEC-DINE"}.issubset(fids_api))

    # 15. Compatibilidad estricta con la capa de Trazabilidad Documental (Etapa 4)
    def test_15_compatibilidad_trazabilidad_etapa4(self):
        res = td.validar_trazabilidad(self.traza, fuentes_index=self.indice, raiz=RAIZ)
        self.assertTrue(res["valido"], f"Trazabilidad inválida: {res['errores']}")
        self.assertEqual(self.traza["marco_fuentes"]["total_fuentes_indexadas"], len(self.reg["fuentes"]))
        self.assertEqual(self.traza["marco_fuentes"]["registro_maestro_sha256"], self.indice["fuente_maestra"]["sha256"])

    # 16. Auditoría de seguridad completa sobre JSON, guía y pruebas
    def test_16_seguridad_datos_y_archivos_etapa7(self):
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
            "GUIA_FUENTES_NACIONALES_ARGENTINA.md",
            "tests/test_fuentes_nacionales_argentina.py",
        ):
            texto = aseg.leer(os.path.join(RAIZ, archivo_rel)) or ""
            for nombre_pat, rx in aseg.PATRONES_SECRETOS:
                self.assertIsNone(rx.search(texto), f"{archivo_rel}: coincidencia de {nombre_pat}")

    # 17. Preservación de archivos fuera de alcance y compatibilidad legacy
    def test_17_preservacion_archivos_fuera_de_alcance(self):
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
