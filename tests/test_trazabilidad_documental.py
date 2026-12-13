#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Pruebas unitarias e integrales de la Etapa 4/10: Trazabilidad Documental, Representaciones, Observaciones y Evidencias."""
import json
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


class TestTrazabilidadDocumental(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.indice = fidx.cargar_indice(raiz=RAIZ)
        cls.store_real = td.cargar_trazabilidad(raiz=RAIZ)

    def _base_store_con_doc(self, *, doc_id="DOC-TEST-1", fuente_id="SAL-BO-PROV", disponibilidad="disponible", fecha_pub="2026-12-01"):
        store = td.crear_store_vacio(fuentes_index=self.indice)
        td.registrar_documento(
            store,
            documento_id=doc_id,
            fuente_id=fuente_id,
            recurso_id=None,
            titulo="Documento de prueba institucional",
            tipo_documental="Boletín Oficial",
            url_original="https://boletinoficialsalta.gob.ar/boletindigital/2026/22322.pdf",
            organismo_emisor="Boletín Oficial de Salta",
            fecha_publicacion=fecha_pub,
            fecha_documento=fecha_pub,
            fecha_incorporacion="2026-12-02T10:00:00+00:00",
            formato="pdf",
            identificador_externo=None,
            hash_sha256=None,
            estado_disponibilidad=disponibilidad,
        )
        return store

    # 1. Creación válida de DOCUMENT y REPRESENTATION
    def test_01_creacion_valida_document_y_representation(self):
        store = self._base_store_con_doc()
        rep = td.registrar_representacion(
            store,
            representacion_id="REP-TEST-PDF",
            documento_id="DOC-TEST-1",
            tipo_representacion="pdf",
            formato="pdf",
            ubicacion_o_referencia="https://boletinoficialsalta.gob.ar/boletindigital/2026/22322.pdf",
            fecha_generacion="2026-12-02",
            metodo_extraccion="edicion_pdf",
            estado_procesamiento="ok",
            es_original=True,
        )
        self.assertEqual(store["documents"]["DOC-TEST-1"]["documento_id"], "DOC-TEST-1")
        self.assertEqual(rep["documento_id"], "DOC-TEST-1")
        self.assertTrue(td.validar_trazabilidad(store, fuentes_index=self.indice, raiz=RAIZ)["valido"])

    # 2. Vinculación correcta entre DOCUMENT y SOURCE (fuente_id / recurso_id del catálogo maestro)
    def test_02_vinculacion_document_y_source(self):
        store = td.crear_store_vacio(fuentes_index=self.indice)
        td.registrar_documento(
            store,
            documento_id="DOC-SRC-OK",
            fuente_id="SAL-EJ-PORTAL",
            recurso_id="REC-SAL-EJ-GOBERNACION",
            titulo="Gobernación de Salta",
            tipo_documental="Página institucional",
            url_original="https://www.salta.gob.ar/organismos/gobernacion-1",
            estado_disponibilidad="disponible",
        )
        self.assertTrue(td.validar_trazabilidad(store, fuentes_index=self.indice, raiz=RAIZ)["valido"])

        # Fuente inexistente debe fallar validación
        store["documents"]["DOC-SRC-OK"]["fuente_id"] = "FUENTE-INEXISTENTE"
        res = td.validar_trazabilidad(store, fuentes_index=self.indice, raiz=RAIZ)
        self.assertFalse(res["valido"])
        self.assertTrue(any("fuente_id inexistente" in e for e in res["errores"]))

    # 3. Distinción entre documento original y representación derivada
    def test_03_distincion_original_vs_derivada(self):
        store = self._base_store_con_doc()
        orig = td.registrar_representacion(
            store,
            representacion_id="REP-ORIG",
            documento_id="DOC-TEST-1",
            tipo_representacion="pdf",
            es_original=True,
        )
        deriv = td.registrar_representacion(
            store,
            representacion_id="REP-TXT",
            documento_id="DOC-TEST-1",
            tipo_representacion="texto_extraido",
            es_original=False,
            advertencias_extraccion=["Extracción de texto; no sustituye el PDF original."],
        )
        self.assertTrue(orig["es_original"])
        self.assertFalse(deriv["es_original"])

        # Una extracción de texto/OCR no puede marcarse como original
        with self.assertRaises(ValueError):
            td.registrar_representacion(
                store,
                representacion_id="REP-OCR-MAL",
                documento_id="DOC-TEST-1",
                tipo_representacion="ocr",
                es_original=True,
            )

    # 4. Asociación correcta entre OBSERVATION y REPRESENTATION/DOCUMENT (y observación directa desde SOURCE)
    def test_04_asociacion_observation_representation_document_y_source(self):
        store = self._base_store_con_doc()
        td.registrar_representacion(
            store,
            representacion_id="REP-1",
            documento_id="DOC-TEST-1",
            tipo_representacion="texto_extraido",
            es_original=False,
        )
        obs_doc = td.registrar_observacion(
            store,
            observacion_id="OBS-DOC",
            fuente_id="SAL-BO-PROV",
            documento_id="DOC-TEST-1",
            representacion_id="REP-1",
            que_se_observo="Texto observado en pág. 1",
            de_donde_se_obtuvo="REP-1",
            fecha_observacion="2026-12-02",
            fecha_publicacion_documento="2026-12-01",
            fuentes_index=self.indice,
        )
        self.assertEqual(obs_doc["documento_id"], "DOC-TEST-1")
        self.assertEqual(obs_doc["representacion_id"], "REP-1")

        # Observación directa a nivel SOURCE sin DOCUMENT intermedio
        obs_directa = td.registrar_observacion(
            store,
            observacion_id="OBS-DIRECTA",
            fuente_id="SAL-EJ-PORTAL",
            documento_id=None,
            representacion_id=None,
            que_se_observo="Portal operativo verificado",
            de_donde_se_obtuvo="SAL-EJ-PORTAL",
            fecha_observacion="2026-12-02",
            fuentes_index=self.indice,
        )
        self.assertIsNone(obs_directa["documento_id"])
        self.assertTrue(td.validar_trazabilidad(store, fuentes_index=self.indice, raiz=RAIZ)["valido"])

    # 5. Creación de EVIDENCE a partir de OBSERVATION
    def test_05_creacion_evidence_desde_observation(self):
        store = self._base_store_con_doc()
        td.registrar_representacion(store, representacion_id="REP-1", documento_id="DOC-TEST-1", tipo_representacion="pdf", es_original=True)
        td.registrar_observacion(
            store,
            observacion_id="OBS-1",
            fuente_id="SAL-BO-PROV",
            documento_id="DOC-TEST-1",
            representacion_id="REP-1",
            que_se_observo="Decreto N° 100",
            de_donde_se_obtuvo="pág. 2",
            fecha_observacion="2026-12-02",
            fecha_publicacion_documento="2026-12-01",
            fuentes_index=self.indice,
        )
        td.registrar_afirmacion(
            store,
            afirmacion_id="ASSERT-1",
            entidad_o_sujeto="decreto-100",
            tipo_afirmacion="norma_publicada",
            contenido_afirmacion="El Decreto N° 100 fue publicado el 01/12/2026.",
        )
        ev = td.registrar_evidencia(
            store,
            evidencia_id="EV-1",
            observacion_id="OBS-1",
            afirmacion_id="ASSERT-1",
            caracter="respaldo",
            cita_o_referencia_textual="Decreto N° 100/2026",
            es_cita_textual=True,
            tipo_referencia="textual",
            ubicacion_precisa={"pagina": 2, "seccion": "Decretos"},
            nivel_precision="exacta",
        )
        self.assertEqual(ev["observacion_id"], "OBS-1")
        with self.assertRaises(ValueError):
            td.registrar_evidencia(
                store,
                evidencia_id="EV-ORPHAN",
                observacion_id="OBS-NO-EXISTE",
                afirmacion_id="ASSERT-1",
            )

    # 6. Vinculación de EVIDENCE con ASSERTION
    def test_06_vinculacion_evidence_con_assertion(self):
        store = self._base_store_con_doc()
        td.registrar_representacion(store, representacion_id="REP-1", documento_id="DOC-TEST-1", tipo_representacion="pdf", es_original=True)
        td.registrar_observacion(
            store,
            observacion_id="OBS-1",
            fuente_id="SAL-BO-PROV",
            documento_id="DOC-TEST-1",
            representacion_id="REP-1",
            que_se_observo="Decreto N° 100",
            de_donde_se_obtuvo="pág. 2",
            fecha_observacion="2026-12-02",
            fecha_publicacion_documento="2026-12-01",
            fuentes_index=self.indice,
        )
        td.registrar_afirmacion(
            store,
            afirmacion_id="ASSERT-1",
            entidad_o_sujeto="decreto-100",
            tipo_afirmacion="norma_publicada",
            contenido_afirmacion="El Decreto N° 100 fue publicado el 01/12/2026.",
        )
        ev = td.registrar_evidencia(
            store,
            evidencia_id="EV-1",
            observacion_id="OBS-1",
            afirmacion_id="ASSERT-1",
            caracter="respaldo",
        )
        self.assertEqual(ev["afirmacion_id"], "ASSERT-1")
        rec = td.reconstruir_recorrido(store, "ASSERT-1", fuentes_index=self.indice)
        self.assertEqual(rec["evidencias_respaldo"][0]["evidencia_id"], "EV-1")
        self.assertTrue(td.validar_trazabilidad(store, fuentes_index=self.indice, raiz=RAIZ)["valido"])

    # 7. Soporte de OBSERVATION que no genera ASSERTION
    def test_07_observation_sin_assertion(self):
        store = self._base_store_con_doc()
        td.registrar_observacion(
            store,
            observacion_id="OBS-SIN-ASSERTION",
            fuente_id="SAL-BO-PROV",
            documento_id="DOC-TEST-1",
            que_se_observo="Nota informativa registrada sin conclusión todavía",
            de_donde_se_obtuvo="DOC-TEST-1",
            fecha_observacion="2026-12-02",
            fecha_publicacion_documento="2026-12-01",
            fuentes_index=self.indice,
        )
        res = td.validar_trazabilidad(store, fuentes_index=self.indice, raiz=RAIZ)
        self.assertTrue(res["valido"])
        self.assertEqual(res["resumen"]["observations_sin_afirmacion"], 1)
        self.assertGreater(self.store_real["estadisticas"]["observations_sin_afirmacion"], 0)

    # 8. Soporte de ruta con INFERENCE (toda inferencia produce una ASSERTION)
    def test_08_ruta_con_inference(self):
        rec = td.reconstruir_recorrido(
            self.store_real,
            "ASSERT-SALTA-VARIACION-INTERCENSAL-2022",
            fuentes_index=self.indice,
        )
        self.assertIsNotNone(rec)
        self.assertEqual(rec["afirmacion"]["origen_tipo"], "inferencia")
        self.assertEqual(len(rec["inferencias"]), 1)
        self.assertEqual(rec["inferencias"][0]["produce_assertion_id"], "ASSERT-SALTA-VARIACION-INTERCENSAL-2022")

        # Una inferencia no puede apuntar a una afirmación marcada como observacion_directa
        store = self._base_store_con_doc()
        td.registrar_observacion(
            store,
            observacion_id="OBS-INF",
            fuente_id="SAL-BO-PROV",
            documento_id="DOC-TEST-1",
            que_se_observo="Dato base",
            de_donde_se_obtuvo="DOC-TEST-1",
            fecha_observacion="2026-12-02",
            fecha_publicacion_documento="2026-12-01",
            fuentes_index=self.indice,
        )
        td.registrar_afirmacion(
            store,
            afirmacion_id="ASSERT-DIR",
            entidad_o_sujeto="x",
            tipo_afirmacion="t",
            contenido_afirmacion="c",
            origen_tipo="observacion_directa",
        )
        with self.assertRaises(ValueError):
            td.registrar_inferencia(
                store,
                inferencia_id="INF-BAD",
                observacion_ids=["OBS-INF"],
                afirmacion_id="ASSERT-DIR",
                regla_o_criterio="r",
                descripcion="d",
                fecha_inferencia="2026-12-02",
            )

    # 9. Conservación de ASSERTION_DECISION en modo append-only
    def test_09_assertion_decision_append_only(self):
        store = self._base_store_con_doc()
        td.registrar_afirmacion(store, afirmacion_id="ASSERT-DEC", entidad_o_sujeto="persona-1", tipo_afirmacion="cargo", contenido_afirmacion="Cargo X")
        d1 = td.registrar_decision(
            store,
            decision_id="DEC-1",
            afirmacion_id="ASSERT-DEC",
            estado_canonico_resultante="ninguno",
            estado_epistemico_resultante="pendiente",
            fecha_decision="2026-12-01",
            motivo="Alta inicial pendiente",
            responsable_o_regla="sistema",
        )
        d2 = td.registrar_decision(
            store,
            decision_id="DEC-2",
            afirmacion_id="ASSERT-DEC",
            estado_canonico_resultante="vigente",
            estado_epistemico_resultante="aceptada",
            vigente_desde="2026-12-01",
            fecha_decision="2026-12-02",
            motivo="Confirmado",
            responsable_o_regla="revision",
        )
        d3 = td.registrar_decision(
            store,
            decision_id="DEC-3",
            afirmacion_id="ASSERT-DEC",
            estado_canonico_resultante="historica",
            estado_epistemico_resultante="aceptada",
            vigente_desde="2026-12-01",
            vigente_hasta="2026-12-05",
            fecha_decision="2026-12-06",
            motivo="Fin de mandato",
            responsable_o_regla="revision",
        )
        self.assertIsNone(d1["decision_anterior_id"])
        self.assertEqual(d2["decision_anterior_id"], "DEC-1")
        self.assertEqual(d3["decision_anterior_id"], "DEC-2")
        self.assertEqual(len(store["decisions"]), 3)
        # Sobrescribir un decision_id existente está prohibido
        with self.assertRaises(ValueError):
            td.registrar_decision(
                store,
                decision_id="DEC-2",
                afirmacion_id="ASSERT-DEC",
                estado_canonico_resultante="rechazada" if False else "vigente",
                estado_epistemico_resultante="aceptada",
                fecha_decision="2026-12-07",
                motivo="Intento de sobrescritura",
                responsable_o_regla="test",
            )

    # 10. Preservación de estado_canonico y estado_epistemico existentes
    def test_10_preservacion_estados_canonico_y_epistemico(self):
        store = self._base_store_con_doc()
        for ec in ("ninguno", "vigente", "historica", "reemplazada"):
            td.registrar_afirmacion(
                store,
                afirmacion_id=f"AF-CAN-{ec}",
                entidad_o_sujeto="entidad",
                tipo_afirmacion="tipo",
                contenido_afirmacion="contenido",
                estado_canonico=ec,
                estado_epistemico="pendiente",
            )
        for ee in ("pendiente", "en_conflicto", "aceptada", "rechazada"):
            td.registrar_afirmacion(
                store,
                afirmacion_id=f"AF-EPI-{ee}",
                entidad_o_sujeto="entidad",
                tipo_afirmacion="tipo",
                contenido_afirmacion="contenido",
                estado_canonico="ninguno",
                estado_epistemico=ee,
            )
        self.assertTrue(td.validar_trazabilidad(store, fuentes_index=self.indice, raiz=RAIZ)["valido"])

        with self.assertRaises(ValueError):
            td.registrar_afirmacion(
                store,
                afirmacion_id="AF-INV-CAN",
                entidad_o_sujeto="e",
                tipo_afirmacion="t",
                contenido_afirmacion="c",
                estado_canonico="activo",
            )
        with self.assertRaises(ValueError):
            td.registrar_afirmacion(
                store,
                afirmacion_id="AF-INV-EPI",
                entidad_o_sujeto="e",
                tipo_afirmacion="t",
                contenido_afirmacion="c",
                estado_epistemico="verificado_parcial",
            )

    # 11. Preservación de vigente_desde y vigente_hasta
    def test_11_preservacion_vigente_desde_y_vigente_hasta(self):
        rec_vig = td.reconstruir_recorrido(self.store_real, "ASSERT-GUSTAVO-SAENZ-GOBERNADOR", fuentes_index=self.indice)
        self.assertEqual(rec_vig["afirmacion"]["vigente_desde"], "2019-12-10")
        self.assertIsNone(rec_vig["afirmacion"]["vigente_hasta"])

        rec_hist = td.reconstruir_recorrido(self.store_real, "ASSERT-GUSTAVO-SAENZ-EX-INTENDENTE", fuentes_index=self.indice)
        self.assertEqual(rec_hist["afirmacion"]["estado_canonico"], "historica")
        self.assertEqual(rec_hist["afirmacion"]["vigente_hasta"], "2019-12-10")

    # 12. Distinción entre fecha de publicación del documento y fecha de observación
    def test_12_distincion_fecha_publicacion_y_fecha_observacion(self):
        rec = td.reconstruir_recorrido(self.store_real, "ASSERT-SALTA-POBLACION-2022-DEFINITIVA", fuentes_index=self.indice)
        obs_censo = next(o for o in rec["observaciones"] if o["observacion_id"] == "OBS-CENSO-SALTA-CONTEOS")
        self.assertEqual(obs_censo["fecha_publicacion_documento"], "2023-11-21")
        self.assertEqual(obs_censo["fecha_observacion"], "2026-10-01")
        self.assertNotEqual(obs_censo["fecha_publicacion_documento"], obs_censo["fecha_observacion"])

    # 13. Coexistencia de evidencias contradictorias sin borrar historial
    def test_13_evidencias_contradictorias_coexisten_sin_borrarse(self):
        rec = td.reconstruir_recorrido(self.store_real, "ASSERT-SALTA-POBLACION-2022-DEFINITIVA", fuentes_index=self.indice)
        self.assertEqual(len(rec["evidencias_respaldo"]), 1)
        self.assertEqual(len(rec["evidencias_contradiccion"]), 1)
        self.assertEqual(len(rec["decisiones"]), 2)
        self.assertEqual(rec["decisiones"][0]["estado_epistemico_resultante"], "en_conflicto")
        self.assertEqual(rec["decisiones"][1]["estado_epistemico_resultante"], "aceptada")
        # La contradicción permanece intacta tras la resolución
        self.assertEqual(rec["evidencias_contradiccion"][0]["evidencia_id"], "EV-SALTA-POB-PROVISORIA-D")

    # 14. Soporte para documento sin fecha o con fallo de extracción
    def test_14_documento_sin_fecha_o_con_fallo_extraccion(self):
        store = self._base_store_con_doc(fecha_pub=None)
        rep_err = td.registrar_representacion(
            store,
            representacion_id="REP-ERR",
            documento_id="DOC-TEST-1",
            tipo_representacion="texto_extraido",
            estado_procesamiento="error_extraccion",
            advertencias_extraccion=["Timeout al leer PDF"],
            es_original=False,
        )
        self.assertIsNone(store["documents"]["DOC-TEST-1"]["fecha_publicacion"])
        self.assertEqual(rep_err["estado_procesamiento"], "error_extraccion")
        self.assertTrue(td.validar_trazabilidad(store, fuentes_index=self.indice, raiz=RAIZ)["valido"])

    # 15. Conservación de null en campos desconocidos
    def test_15_conservacion_de_null_en_campos_desconocidos(self):
        store = self._base_store_con_doc(fecha_pub=None)
        doc = store["documents"]["DOC-TEST-1"]
        self.assertIsNone(doc["fecha_publicacion"])
        self.assertIsNone(doc["fecha_documento"])
        self.assertIsNone(doc["hash_sha256"])
        self.assertIsNone(doc["identificador_externo"])
        self.assertIsNone(doc["actualiza_a_documento_id"])
        self.assertIsNone(doc["reemplazado_por_documento_id"])
        self.assertGreater(self.store_real["estadisticas"]["documents_sin_fecha_publicacion"], 0)

    # 16. Reconstrucción completa del recorrido de trazabilidad desde ASSERTION hasta SOURCE
    def test_16_reconstruccion_completa_assertion_hasta_source(self):
        rec = td.reconstruir_recorrido(self.store_real, "ASSERT-GUSTAVO-SAENZ-GOBERNADOR", fuentes_index=self.indice)
        self.assertIsNotNone(rec)
        self.assertIn("SAL-BO-PROV", rec["fuente_ids"])
        self.assertIn("SAL-EJ-PORTAL", rec["fuente_ids"])
        self.assertIn("SAL-BO-PROV", rec["fuentes_maestras"])
        self.assertGreaterEqual(len(rec["documentos"]), 2)
        self.assertGreaterEqual(len(rec["representaciones"]), 2)
        self.assertGreaterEqual(len(rec["observaciones"]), 2)
        self.assertGreaterEqual(len(rec["evidencias_respaldo"]), 2)
        self.assertGreaterEqual(len(rec["decisiones"]), 2)

        inv_doc = td.consultar_por_documento(self.store_real, "DOC-OF-BO-SALTA-22322")
        self.assertEqual(len(inv_doc["afirmaciones"]), 2)
        inv_src = td.consultar_por_fuente(self.store_real, "SAL-BO-PROV")
        self.assertIn("ASSERT-GUSTAVO-SAENZ-GOBERNADOR", inv_src["afirmacion_ids"])

    # 17. Detección de duplicados y relaciones de versión/sustitución
    def test_17_deteccion_duplicados_y_versiones(self):
        store = td.crear_store_vacio(fuentes_index=self.indice)
        h1 = "a" * 64
        h2 = "b" * 64
        td.registrar_documento(
            store,
            documento_id="DOC-V1",
            fuente_id="SAL-BO-PROV",
            titulo="Resolución Presupuestaria Anual",
            tipo_documental="Resolución",
            url_original="https://boletinoficialsalta.gob.ar/res/1.pdf",
            organismo_emisor="Ministerio de Economía",
            hash_sha256=h1,
            estado_disponibilidad="disponible",
            reemplazado_por_documento_id="DOC-V2",
            version_documental=1,
            urls_historicas=["https://boletinoficialsalta.gob.ar/viejo/1.pdf"],
        )
        td.registrar_documento(
            store,
            documento_id="DOC-V2",
            fuente_id="SAL-BO-PROV",
            titulo="Resolución Presupuestaria Anual",
            tipo_documental="Resolución",
            url_original="https://boletinoficialsalta.gob.ar/res/1.pdf",
            organismo_emisor="Ministerio de Economía",
            hash_sha256=h2,
            estado_disponibilidad="disponible",
            actualiza_a_documento_id="DOC-V1",
            version_documental=2,
        )
        dup = td.detectar_duplicados_y_versiones(store)
        self.assertTrue(dup["urls_canonicas_repetidas"])
        self.assertEqual(len(dup["mismo_titulo_distinto_hash"]), 1)
        self.assertEqual(len(dup["cadenas_version"]), 2)
        self.assertEqual(len(dup["urls_historicas_registradas"]), 1)
        self.assertTrue(td.validar_trazabilidad(store, fuentes_index=self.indice, raiz=RAIZ)["valido"])

    # 18. Manejo seguro de URLs, rutas locales e identificadores
    def test_18_seguridad_urls_rutas_hashes_e_identificadores(self):
        store = td.crear_store_vacio(fuentes_index=self.indice)
        with self.assertRaises(ValueError):
            td.registrar_documento(
                store,
                documento_id="../escape",
                fuente_id="SAL-BO-PROV",
                titulo="Mal ID",
                tipo_documental="Test",
            )
        with self.assertRaises(ValueError):
            td.registrar_documento(
                store,
                documento_id="DOC-JS",
                fuente_id="SAL-BO-PROV",
                titulo="URL peligrosa",
                tipo_documental="Test",
                url_original="javascript:alert(1)",
            )
        with self.assertRaises(ValueError):
            td.registrar_documento(
                store,
                documento_id="DOC-HASH-BAD",
                fuente_id="SAL-BO-PROV",
                titulo="Hash inválido",
                tipo_documental="Test",
                hash_sha256="no-es-sha256",
            )
        td.registrar_documento(
            store,
            documento_id="DOC-SAFE",
            fuente_id="SAL-BO-PROV",
            titulo="Doc válido",
            tipo_documental="Test",
            estado_disponibilidad="disponible",
        )
        with self.assertRaises(ValueError):
            td.registrar_representacion(
                store,
                representacion_id="REP-TRAV",
                documento_id="DOC-SAFE",
                tipo_representacion="archivo_descargado",
                ubicacion_o_referencia="../../etc/passwd",
                es_original=True,
            )

    # 19. Validación de integridad referencial entre entidades
    def test_19_integridad_referencial(self):
        store = self._base_store_con_doc()
        # Corromper referencia de documento en representación directamente
        store["representations"]["REP-HUERFANA"] = {
            "representacion_id": "REP-HUERFANA",
            "documento_id": "DOC-FANTASMA",
            "tipo_representacion": "pdf",
            "es_original": True,
            "estado_procesamiento": "ok",
            "advertencias_extraccion": [],
        }
        res = td.validar_trazabilidad(store, fuentes_index=self.indice, raiz=RAIZ)
        self.assertFalse(res["valido"])
        self.assertTrue(any("DOC-FANTASMA" in e for e in res["errores"]))

    # 20. Documentos inaccesibles o representaciones defectuosas no marcan verificaciones falsas
    def test_20_documentos_inaccesibles_no_generan_verificacion_falsa(self):
        store = self._base_store_con_doc(disponibilidad="bloqueado_o_inaccesible")
        td.registrar_representacion(
            store,
            representacion_id="REP-INACC",
            documento_id="DOC-TEST-1",
            tipo_representacion="html",
            estado_procesamiento="inaccesible",
            es_original=True,
        )
        td.registrar_observacion(
            store,
            observacion_id="OBS-INACC",
            fuente_id="SAL-BO-PROV",
            documento_id="DOC-TEST-1",
            representacion_id="REP-INACC",
            que_se_observo="Intento bloqueado",
            de_donde_se_obtuvo="REP-INACC",
            fecha_observacion="2026-12-02",
            fecha_publicacion_documento="2026-12-01",
            fuentes_index=self.indice,
        )
        td.registrar_afirmacion(
            store,
            afirmacion_id="ASSERT-FALSA-VERIF",
            entidad_o_sujeto="x",
            tipo_afirmacion="t",
            contenido_afirmacion="c",
            estado_canonico="vigente",
            estado_epistemico="aceptada",
        )
        td.registrar_evidencia(
            store,
            evidencia_id="EV-INACC",
            observacion_id="OBS-INACC",
            afirmacion_id="ASSERT-FALSA-VERIF",
            caracter="respaldo",
        )
        res = td.validar_trazabilidad(store, fuentes_index=self.indice, raiz=RAIZ)
        self.assertFalse(res["valido"])
        self.assertTrue(any("inaccesibles o representaciones fallidas" in e for e in res["errores"]))

    # 21. Preservación de la clasificación de confiabilidad de la fuente (A/B/C/D)
    def test_21_preservacion_confiabilidad_fuente_ABCD(self):
        store = self._base_store_con_doc(fuente_id="SEC-COL-WIKIPEDIA")
        # Intentar elevar Wikipedia (D) a confiabilidad A debe ser rechazado
        with self.assertRaises(ValueError):
            td.registrar_observacion(
                store,
                observacion_id="OBS-WIKI-ELEVADA",
                fuente_id="SEC-COL-WIKIPEDIA",
                documento_id="DOC-TEST-1",
                que_se_observo="Dato secundario",
                de_donde_se_obtuvo="DOC-TEST-1",
                fecha_observacion="2026-12-02",
                fecha_publicacion_documento="2026-12-01",
                estado_confiabilidad_origen="A",
                fuentes_index=self.indice,
            )
        obs_d = td.registrar_observacion(
            store,
            observacion_id="OBS-WIKI-D",
            fuente_id="SEC-COL-WIKIPEDIA",
            documento_id="DOC-TEST-1",
            que_se_observo="Dato secundario conservado como D",
            de_donde_se_obtuvo="DOC-TEST-1",
            fecha_observacion="2026-12-02",
            fecha_publicacion_documento="2026-12-01",
            fuentes_index=self.indice,
        )
        self.assertEqual(obs_d["estado_confiabilidad_origen"], "D")

    # 22. Determinismo completo con datos reales + validación de archivo generado y no alteración de datos
    def test_22_determinismo_y_auditoria_store_real(self):
        res_val = td.validar_trazabilidad(self.store_real, fuentes_index=self.indice, raiz=RAIZ)
        self.assertTrue(res_val["valido"], msg=f"Errores en trazabilidad real: {res_val['errores']}")

        store_reconstruido_1 = td.construir_trazabilidad_desde_repo(raiz=RAIZ)
        store_reconstruido_2 = td.construir_trazabilidad_desde_repo(raiz=RAIZ)
        sha_disk = fidx.sha256_canonico(self.store_real)
        sha_1 = fidx.sha256_canonico(store_reconstruido_1)
        sha_2 = fidx.sha256_canonico(store_reconstruido_2)
        self.assertEqual(sha_1, sha_2)
        self.assertEqual(sha_disk, sha_1)

        # Verificar que auditoria_seguridad no detecte código peligroso en data/trazabilidad_documental.json
        self.assertIsNone(td.contiene_codigo_peligroso(self.store_real))


if __name__ == "__main__":
    unittest.main()
