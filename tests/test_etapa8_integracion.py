# -*- coding: utf-8 -*-
"""Pruebas unitarias y de integración de la Etapa 8/10 (offline, sin red externa)."""

import json
import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

RAIZ = Path(__file__).resolve().parent.parent
SCRIPTS = RAIZ / "scripts"
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

import integracion_fuentes as intf  # noqa: E402
import nomina  # noqa: E402
import oficiales  # noqa: E402
import orden_del_dia  # noqa: E402
import actualizar_indec  # noqa: E402
import actualizar_autoridades  # noqa: E402
import elecciones  # noqa: E402
import elecciones_noticias  # noqa: E402
import consultoras  # noqa: E402
import macro  # noqa: E402


class TestPuenteIntegracion(unittest.TestCase):
    def setUp(self):
        intf.limpiar_cache()

    def tearDown(self):
        intf.limpiar_cache()

    def test_01_resolucion_por_id_alias_url_y_subdominio(self):
        r_alias = intf.resolver_fuente(alias="senado-nacion", raiz=RAIZ)
        self.assertIsNotNone(r_alias)
        self.assertEqual(r_alias["fuente_id"], "NAC-LEG-SEN")
        self.assertEqual(r_alias["recurso_id"], "REC-NAC-SEN-JSON-SENADORES")
        self.assertEqual(r_alias["confiabilidad_documental"], "A")

        r_odd = intf.resolver_fuente(alias="odd:senado-nacion:orden", raiz=RAIZ)
        self.assertIsNotNone(r_odd)
        self.assertEqual(r_odd["fuente_id"], "NAC-LEG-SEN")
        self.assertEqual(r_odd["recurso_id"], "REC-NAC-SEN-ORDEN-DIA")

        r_sub = intf.resolver_fuente(url="https://mesa.cdsalta.gob.ar/acta/12", raiz=RAIZ)
        self.assertIsNotNone(r_sub)
        self.assertEqual(r_sub["fuente_id"], "MUN-CAP-HCD")

        r_elec = intf.resolver_fuente(url="https://www.electoralsalta.gov.ar/", raiz=RAIZ)
        self.assertIsNotNone(r_elec)
        self.assertEqual(r_elec["fuente_id"], "SAL-ELEC-TES")

    def test_02_fallback_sin_indice_o_indice_corrupto(self):
        with tempfile.TemporaryDirectory() as tmp:
            t = Path(tmp)
            self.assertIsNone(intf.cargar_indice_rapido(raiz=t, forzar=True))
            self.assertIsNone(intf.resolver_fuente(alias="bora-primera", raiz=t))

            (t / "data").mkdir(parents=True)
            (t / "data" / "fuentes_index.json").write_text("{json roto", encoding="utf-8")
            self.assertIsNone(intf.cargar_indice_rapido(raiz=t, forzar=True))

    def test_03_validacion_urls_y_tope_descarga(self):
        url_cred = "https://" + "usr" + ":" + "pwd" + "@salta.gob.ar/"
        for mala in (
            None,
            "",
            "javascript:alert(1)",
            "file:///etc/passwd",
            "ftp://ejemplo.gob.ar/a",
            url_cred,
            "https://salta.gob.ar/<script>",
            "https://salta.gob.ar/" + ("a" * 2005),
        ):
            self.assertFalse(intf.validar_url_segura(mala), f"Debía rechazar {mala!r}")

        self.assertTrue(intf.validar_url_segura("https://www.senado.gob.ar/micrositios/DatosAbiertos/ExportarListadoSenadores/json"))

        with self.assertRaises(ValueError):
            intf.descargar_bytes_seguros("javascript:alert(1)")

        class FakeResp:
            status = 200
            headers = {"Content-Type": "application/json"}

            def __init__(self, payload):
                self._payload = payload

            def read(self, n=-1):
                return self._payload[:n] if n >= 0 else self._payload

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        with mock.patch("urllib.request.urlopen", return_value=FakeResp(b"0123456789ABCDEF")):
            with self.assertRaises(ValueError):
                intf.descargar_bytes_seguros("https://salta.gob.ar/grande.json", max_bytes=8)

        with mock.patch("urllib.request.urlopen", return_value=FakeResp(b"ok")):
            st, hdrs, body = intf.descargar_bytes_seguros("https://salta.gob.ar/chico.json", max_bytes=16)
            self.assertEqual(st, 200)
            self.assertEqual(hdrs["content-type"], "application/json")
            self.assertEqual(body, b"ok")

    def test_04_robots_txt_y_escritura_atomica(self):
        class FakeRobots:
            status = 200

            def read(self, _n=-1):
                return b"User-agent: *\nDisallow: /privado/\nAllow: /publico/\n"

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        cache = {}
        with mock.patch("urllib.request.urlopen", return_value=FakeRobots()) as m_open:
            self.assertFalse(intf.robots_permite_url("https://senadosalta.gob.ar/privado/doc", cache=cache))
            self.assertTrue(intf.robots_permite_url("https://senadosalta.gob.ar/publico/doc", cache=cache))
            # Debe cachear por host y hacer un solo GET de /robots.txt
            self.assertEqual(m_open.call_count, 1)

        with tempfile.TemporaryDirectory() as tmp:
            destino = Path(tmp) / "estado.json"
            intf.escribir_json_atomico(destino, {"v": 1, "texto": "Salta"})
            self.assertEqual(json.loads(destino.read_text(encoding="utf-8")), {"v": 1, "texto": "Salta"})
            self.assertEqual(list(Path(tmp).glob("*.tmp")), [])

            with self.assertRaises(TypeError):
                intf.escribir_json_atomico(destino, {"mal": object()})
            # El archivo previo permanece intacto ante un fallo de serialización
            self.assertEqual(json.loads(destino.read_text(encoding="utf-8")), {"v": 1, "texto": "Salta"})
            self.assertEqual(list(Path(tmp).glob("*.tmp")), [])

    def test_05_epistemologia_y_trazabilidad_no_destructiva(self):
        meta = intf.resolver_fuente(alias="bo-salta", raiz=RAIZ)
        proc = intf.construir_procedencia(
            meta,
            url_origen="https://boletinoficialsalta.gob.ar/boletin_suplemento.php",
            fecha_publicacion=None,
            fecha_observacion="2026-12-09T10:00:00+00:00",
            estado_disponibilidad="disponible",
        )
        self.assertEqual(proc["fuente_id"], "SAL-BO-PROV")
        self.assertIsNone(proc["fecha_publicacion"])
        self.assertEqual(proc["fecha_observacion"], "2026-12-09T10:00:00+00:00")

        reg = {"fuente_id": "CUSTOM-ID", "titulo": "Existente"}
        intf.enriquecer_registro_aditivo(reg, alias="bo-salta", fecha_observacion="2026-12-09T10:00:00+00:00", raiz=RAIZ)
        self.assertEqual(reg["fuente_id"], "CUSTOM-ID")
        self.assertEqual(reg["confiabilidad_documental"], "A")

        with tempfile.TemporaryDirectory() as tmp:
            ev = intf.registrar_trazabilidad_recolector(
                recolector="oficiales",
                fuente_id="SAL-BO-PROV",
                recurso_id="REC-SAL-BO-SUPLEMENTO",
                url_original="https://boletinoficialsalta.gob.ar/boletin_suplemento.php",
                que_se_observo="Lectura de suplemento oficial",
                fecha_observacion="2026-12-09T10:00:00+00:00",
                fecha_publicacion=None,
                estado_disponibilidad="disponible",
                confiabilidad_documental="A",
                raiz=tmp,
            )
            self.assertTrue(ev["observacion_id"].startswith("OBS-REC-"))
            self.assertFalse((Path(tmp) / "data" / "trazabilidad_documental.json").exists())
            bitacora = json.loads((Path(tmp) / "data" / "trazabilidad_recolectores.json").read_text(encoding="utf-8"))
            self.assertEqual(bitacora["modelo"], "SOURCE -> DOCUMENT -> REPRESENTATION -> OBSERVATION")
            self.assertEqual(bitacora["total_eventos"], 1)
            self.assertIsNone(bitacora["eventos"][0]["documento"]["fecha_publicacion"])


class TestPrioridadA(unittest.TestCase):
    def setUp(self):
        intf.limpiar_cache()

    def test_06_nomina_senado_nacion_y_fallback_no_destructivo(self):
        por_id = {f["id"]: f for f in nomina.FUENTES}
        self.assertIn("senado-nacion", por_id)
        self.assertEqual(por_id["senado-nacion"]["fuente_id"], "NAC-LEG-SEN")
        self.assertEqual(por_id["senado-nacion"]["recurso_id"], "REC-NAC-SEN-JSON-SENADORES")

        payload = json.dumps({
            "table": {
                "rows": [
                    {"NOMBRE": "Juan Carlos", "APELLIDO": "Romero", "PROVINCIA": "Salta", "BLOQUE": "Cambio Federal", "MANDATO": "2019-2025"},
                    {"NOMBRE": "Otro", "APELLIDO": "Senador", "PROVINCIA": "Córdoba", "BLOQUE": "UCR"},
                ]
            }
        })
        filas = nomina.entradas_senado_nacion_json(payload)
        self.assertEqual(len(filas), 1)
        self.assertEqual(filas[0]["apellido_nombre"], "Romero, Juan Carlos")
        self.assertEqual(filas[0]["bloque"], "Cambio Federal")

        # Fallback no destructivo cuando falla una fuente de nómina
        with tempfile.TemporaryDirectory() as tmp:
            pol_path = Path(tmp) / "politicians.json"
            est_path = Path(tmp) / "nomina_status.json"
            pol_inicial = [
                {
                    "id": "sn1",
                    "name": "Juan Carlos Romero",
                    "chamber": "Senado de la Nación",
                    "cargo": "Senador de la Nación por Salta",
                    "vigencia": "vigente",
                    "source_url": "https://www.senado.gob.ar/senadores/senador/331",
                },
                {
                    "id": "ex1",
                    "name": "Ex Diputado Histórico",
                    "chamber": "Diputados",
                    "vigencia": "ex",
                    "ex_desde": "2024-01-01",
                },
            ]
            pol_path.write_text(json.dumps(pol_inicial, ensure_ascii=False), encoding="utf-8")

            with mock.patch.object(nomina, "POLITICIANS_PATH", pol_path), \
                 mock.patch.object(nomina, "STATUS_PATH", est_path), \
                 mock.patch.object(nomina, "FUENTES", [por_id["senado-nacion"]]), \
                 mock.patch.object(nomina, "descargar", side_effect=RuntimeError("timeout simulado")):
                rc = nomina.main()
            self.assertEqual(rc, 0)
            pol_final = json.loads(pol_path.read_text(encoding="utf-8"))
            self.assertEqual(pol_final[0]["vigencia"], "vigente")
            self.assertEqual(pol_final[1]["vigencia"], "ex")
            est = json.loads(est_path.read_text(encoding="utf-8"))
            sn = est["sources"]["senado-nacion"]
            self.assertEqual(sn["state"], "error")
            self.assertEqual(sn["fuente_id"], "NAC-LEG-SEN")
            self.assertEqual(sn["estado_disponibilidad"], "no_disponible")

    def test_07_oficiales_enlaces_seguros_robots_y_procedencia(self):
        fuente = {
            "id": "bo-salta",
            "name": "Boletín Oficial de Salta",
            "jurisdiction": "Salta",
            "type": "Boletín",
            "url": "https://boletinoficialsalta.gob.ar/boletin_suplemento.php",
            "link_pattern": r"/doc/",
        }
        enlace = {"href": "/ver/100.pdf", "texto_enlace": "Decreto 100/2026 designación", "texto_bloque": ""}
        item = oficiales.armar_item(
            fuente,
            enlace,
            "https://boletinoficialsalta.gob.ar/ver/100.pdf",
            [],
        )
        self.assertIsNotNone(item)
        self.assertEqual(item["fuente_id"], "SAL-BO-PROV")
        self.assertEqual(item["recurso_id"], "REC-SAL-BO-SUPLEMENTO")
        self.assertEqual(item["confiabilidad_documental"], "A")
        self.assertIsNone(item["fecha_publicacion"])
        self.assertTrue(item["fecha_observacion"])

        with mock.patch.object(oficiales, "robots_permite", return_value=False):
            estado, items = oficiales.procesar_fuente(fuente, [], set(), {"usado": 0, "tope": 0})
        self.assertEqual(items, [])
        self.assertEqual(estado["state"], "bloqueada")
        self.assertEqual(estado["estado_disponibilidad"], "bloqueada_por_waf")
        self.assertEqual(estado["fuente_id"], "SAL-BO-PROV")

        html = '<a href="javascript:alert(1)">Malo</a><a href="/doc/ok">Decreto 200</a>'
        with mock.patch.object(oficiales, "robots_permite", return_value=True), \
             mock.patch.object(oficiales, "descargar_con_reintentos", return_value=html):
            estado, items = oficiales.procesar_fuente(fuente, [], set(), {"usado": 0, "tope": 0})
        self.assertEqual(estado["state"], "ok")
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["url"], "https://boletinoficialsalta.gob.ar/doc/ok")

    def test_08_orden_del_dia_config_y_procesamiento(self):
        cfg = json.loads((RAIZ / "data" / "fuentes_orden_del_dia.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(cfg["camaras"]), 4)
        sen = next(c for c in cfg["camaras"] if c["id"] == "senado-nacion")
        self.assertEqual(sen["fuente_id"], "NAC-LEG-SEN")
        self.assertIn("https://www.senado.gob.ar/parlamentario/parlamentaria/ordenDelDia", [p["url"] for p in sen["paginas"]])

        self.assertFalse(orden_del_dia.url_segura("javascript:void(0)"))
        self.assertTrue(orden_del_dia.url_segura("https://www.senado.gob.ar/parlamentario/parlamentaria/ordenDelDia"))

        html_actas = '<html><body><a href="/parlamentario/parlamentaria/acta-10.pdf/download">Acta 10</a></body></html>'
        html_od = '<html><body><a href="/parlamentario/verOrden/123">Orden del Día Nº 123/26</a></body></html>'
        with tempfile.TemporaryDirectory() as tmp:
            cfg_path = Path(tmp) / "fuentes_orden_del_dia.json"
            items_path = Path(tmp) / "orden_del_dia.json"
            status_path = Path(tmp) / "orden_del_dia_status.json"
            cfg_min = {k: v for k, v in cfg.items() if k != "camaras"}
            cfg_min["camaras"] = [sen]
            cfg_path.write_text(json.dumps(cfg_min, ensure_ascii=False), encoding="utf-8")

            with mock.patch.object(orden_del_dia, "FUENTES", cfg_path), \
                 mock.patch.object(orden_del_dia, "ITEMS", items_path), \
                 mock.patch.object(orden_del_dia, "STATUS", status_path), \
                 mock.patch.object(orden_del_dia.of, "cargar_politicos", return_value=[]), \
                 mock.patch.object(orden_del_dia.of, "robots_permite", return_value=True), \
                 mock.patch.object(orden_del_dia.of, "descargar_con_reintentos", side_effect=[html_actas, html_od]), \
                 mock.patch.object(orden_del_dia, "analizar"), \
                 mock.patch.object(sys, "argv", ["orden_del_dia.py"]):
                rc = orden_del_dia.main()
            self.assertEqual(rc, 0)
            st_doc = json.loads(status_path.read_text(encoding="utf-8"))
            p_od = st_doc["paginas"]["senado-nacion|https://www.senado.gob.ar/parlamentario/parlamentaria/ordenDelDia"]
            self.assertEqual(p_od["fuente_id"], "NAC-LEG-SEN")
            self.assertEqual(p_od["recurso_id"], "REC-NAC-SEN-ORDEN-DIA")
            self.assertEqual(p_od["estado_disponibilidad"], "disponible")
            it_doc = json.loads(items_path.read_text(encoding="utf-8"))
            self.assertEqual(len(it_doc["items"]), 2)
            self.assertTrue(all(it["fuente_id"] == "NAC-LEG-SEN" for it in it_doc["items"]))
            self.assertTrue(all(it["confiabilidad_documental"] == "A" for it in it_doc["items"]))

    def test_09_actualizar_indec_preserva_datos_y_procedencia(self):
        with tempfile.TemporaryDirectory() as tmp:
            sal = Path(tmp) / "indec_salta.json"
            previo = {
                "actualizado": "2026-12-01T00:00:00Z",
                "fuente": "INDEC",
                "indicadores": [
                    {
                        "clave": "pobreza_personas",
                        "id": "pobreza_personas",
                        "titulo": "Pobreza",
                        "unidad": "%",
                        "enlace": "https://www.argentina.gob.ar/indec",
                        "ultimo": {"fecha": "2025-10-01", "periodo": "2.º sem. 2025", "valor": 40.0},
                        "serie": [],
                    }
                ],
            }
            sal.write_text(json.dumps(previo, ensure_ascii=False), encoding="utf-8")

            with mock.patch.object(actualizar_indec, "SALIDA", str(sal)), \
                 mock.patch.object(actualizar_indec, "pedir", side_effect=RuntimeError("HTTP 521")):
                actualizar_indec.main()
            res = json.loads(sal.read_text(encoding="utf-8"))
            self.assertEqual(res["fuente_id"], "NAC-EST-DATOSGOB")
            self.assertEqual(res["recurso_id"], "REC-NAC-DATOSGOB-SERIES")
            self.assertEqual(res["confiabilidad_documental"], "B")
            self.assertEqual(res["estado_disponibilidad"], "no_disponible")
            self.assertEqual(res["indicadores"][0]["ultimo"]["valor"], 40.0)
            self.assertEqual(len(res["no_actualizados"]), 4)

    def test_10_actualizar_autoridades_robots_y_parseo(self):
        with tempfile.TemporaryDirectory() as tmp:
            f_aut = Path(tmp) / "autoridades.json"
            f_pol = Path(tmp) / "politicians.json"
            f_est = Path(tmp) / "autoridades_status.json"
            f_aut.write_text(json.dumps({"autoridades": [{"camara": "Senado", "cargo": "Vicepresidente 1°", "nombre": "Previo", "fuente": actualizar_autoridades.URL}]}), encoding="utf-8")
            f_pol.write_text("[]", encoding="utf-8")

            with mock.patch.object(actualizar_autoridades, "F_AUT", str(f_aut)), \
                 mock.patch.object(actualizar_autoridades, "F_POL", str(f_pol)), \
                 mock.patch.object(actualizar_autoridades, "F_EST", str(f_est)), \
                 mock.patch.object(actualizar_autoridades, "descargar", side_effect=PermissionError("Disallow")):
                actualizar_autoridades.main()
            est = json.loads(f_est.read_text(encoding="utf-8"))
            self.assertFalse(est["ok"])
            self.assertEqual(est["estado_disponibilidad"], "bloqueada_por_waf")
            self.assertEqual(est["fuente_id"], "SAL-LEG-SEN")
            self.assertEqual(est["recurso_id"], "REC-SAL-SEN-AUTORIDADES")
            self.assertEqual(json.loads(f_aut.read_text(encoding="utf-8"))["autoridades"][0]["nombre"], "Previo")


class TestPrioridadBYFrontend(unittest.TestCase):
    def setUp(self):
        intf.limpiar_cache()

    def test_11_elecciones_y_elecciones_noticias_procedencia(self):
        self.assertIn("https://www.electoralsalta.gov.ar/", elecciones.DIAG_URLS)
        with tempfile.TemporaryDirectory() as tmp:
            diag = Path(tmp) / "elecciones_diagnostico.json"
            with mock.patch.object(elecciones, "DIAG", str(diag)), \
                 mock.patch.object(elecciones, "permitido", return_value=False), \
                 mock.patch.object(elecciones, "probar_dine", return_value={"url": "https://resultados.mininterior.gob.ar/api", "estado": 200, "fuente_id": "NAC-ELEC-DINE"}):
                elecciones.diagnosticar()
            doc = json.loads(diag.read_text(encoding="utf-8"))
            por_url = {p["url"]: p for p in doc["sitios"]}
            self.assertEqual(por_url["https://www.electoralsalta.gov.ar/"]["fuente_id"], "SAL-ELEC-TES")
            self.assertEqual(por_url["https://resultados.mininterior.gob.ar/"]["fuente_id"], "NAC-ELEC-DINE")

        of_items = [
            {
                "id": "of1",
                "titulo": "Convócase al cuerpo electoral provincial para elecciones provinciales el 11 de mayo de 2027",
                "url": "https://boletinoficialsalta.gob.ar/doc/1",
                "fuente": "Boletín Oficial de Salta",
                "jurisdiccion": "Salta",
                "fecha_publicacion": "2026-12-08",
                "fuente_id": "SAL-BO-PROV",
                "confiabilidad_documental": "A",
            }
        ]
        res = elecciones_noticias.construir([], of_items, elecciones_noticias.datetime(2026, 12, 9, tzinfo=elecciones_noticias.timezone.utc))
        self.assertEqual(len(res["oficiales"]), 1)
        self.assertEqual(res["oficiales"][0]["fuente_id"], "SAL-BO-PROV")
        self.assertEqual(res["oficiales"][0]["confiabilidad_documental"], "A")
        self.assertEqual(len(res["convocatorias"]), 1)

    def test_12_verificar_fuentes_consultoras_y_macro(self):
        cruce_of = intf.cruzar_dominio_con_indice("salta.gob.ar", raiz=RAIZ)
        self.assertTrue(cruce_of["en_registro"])
        self.assertEqual(cruce_of["fuente_id"], "SAL-EJ-PORTAL")

        cruce_cand = intf.cruzar_dominio_con_indice("medio-inexistente-salta.example", raiz=RAIZ)
        self.assertFalse(cruce_cand["en_registro"])
        self.assertIsNone(cruce_cand["fuente_id"])

        # consultoras.py: fuentes multilaterales/oficiales se enlazan, consultoras privadas quedan sin fuente_id inventado
        with tempfile.TemporaryDirectory() as tmp:
            in_c = Path(tmp) / "consultoras.json"
            out_c = Path(tmp) / "consultoras_news.json"
            in_c.write_text(json.dumps({
                "fuentes": [
                    {"id": "fmi", "nombre": "FMI", "rss": ["https://www.imf.org/rss"], "alias": ["FMI"]},
                    {"id": "synopsis", "nombre": "Synopsis", "busca": "Synopsis encuesta", "alias": ["Synopsis"]},
                ]
            }, ensure_ascii=False), encoding="utf-8")
            entrada_rss = [{"link": "https://www.imf.org/news/1", "title": "FMI proyecta crecimiento en 2026"}]
            with mock.patch.object(consultoras, "IN", str(in_c)), \
                 mock.patch.object(consultoras, "OUT", str(out_c)), \
                 mock.patch.object(consultoras, "leer", side_effect=lambda u: (entrada_rss, None) if "imf.org" in u else ([], None)):
                consultoras.main()
            c_doc = json.loads(out_c.read_text(encoding="utf-8"))
            self.assertEqual(c_doc["estado"]["fmi"]["fuente_id"], "INT-ORG-FMI")
            self.assertNotIn("fuente_id", c_doc["estado"]["synopsis"])
            self.assertEqual(c_doc["items"][0]["fuente_id"], "INT-ORG-FMI")

        # macro.py: procedencia FMI / Banco Mundial sin romper estructura existente
        with tempfile.TemporaryDirectory() as tmp:
            out_macro = Path(tmp) / "macro_mundo.json"
            with mock.patch.object(macro, "OUT", str(out_macro)), \
                 mock.patch.object(macro, "pide", return_value=({"ARG": {"2024": 3.5}}, None)), \
                 mock.patch.object(macro, "pide_wb", return_value=({}, "no usado")):
                macro.main()
            m_doc = json.loads(out_macro.read_text(encoding="utf-8"))
            self.assertIn("INT-ORG-FMI", [x["fuente_id"] for x in m_doc["fuentes_maestras"]])
            first_st = next(iter(m_doc["estado"].values()))
            self.assertEqual(first_st["fuente_id"], "INT-ORG-FMI")

    def test_13_frontend_fuentes_seguro_y_preserva_identidad(self):
        html = (RAIZ / "index.html").read_text(encoding="utf-8") + "\n" + (RAIZ / "app_core.js").read_text(encoding="utf-8")
        self.assertIn("V.fuentes=", html)
        self.assertIn("Portales oficiales", html)
        self.assertIn("Catálogo maestro de fuentes oficiales", html)
        self.assertIn("leer('fuentes_index')", html)
        self.assertIn('id="fcat"', html)
        m = re.search(r"const FIDX=\{.*?\nconst SINO=", html, re.S)
        self.assertIsNotNone(m)
        bloque = m.group(0)
        self.assertNotRegex(bloque, r"\bon(?:click|input|change)=")
        self.assertIn("esc(safe(", bloque)
        self.assertIn('rel="noopener noreferrer"', bloque)


if __name__ == "__main__":
    unittest.main()
