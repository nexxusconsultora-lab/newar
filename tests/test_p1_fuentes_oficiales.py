import csv
import json
import os
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import bcra_oficial  # noqa: E402
import salta_datos_publicos  # noqa: E402


class TestP1FuentesOficiales(unittest.TestCase):
    def test_salta_datos_publicos_offline_fixtures_y_faltantes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            (tmp_path / "data").mkdir(parents=True, exist_ok=True)
            fx_path = tmp_path / "fixtures"
            fx_path.mkdir(parents=True, exist_ok=True)

            # 1. Procedimientos CKAN (incluye 1 oferente, 0 oferentes, sin monto, Disponible Para Adjudicar, sin CUIT)
            with open(fx_path / "01_procedimientos_contratacion_normalizado.csv", "w", newline="", encoding="utf-8") as fh:
                w = csv.DictWriter(fh, fieldnames=[
                    "id_proceso", "numero_proceso", "numero_expediente", "organismo_contratante",
                    "unidad_ejecutora", "tipo_procedimiento", "objeto", "estado", "etapa",
                    "fecha_publicacion", "fecha_apertura", "anio_publicacion", "cantidad_ofertas", "monto_preadjudicado"
                ])
                w.writeheader()
                w.writerow({
                    "id_proceso": "1001", "numero_proceso": "101-0001-ASI26", "numero_expediente": "EX-1",
                    "organismo_contratante": "Ministerio de Salud Pública", "unidad_ejecutora": "Cafayate Hospital",
                    "tipo_procedimiento": "Adjudicación Simple", "objeto": "Insumos médicos Cafayate",
                    "estado": "Disponible Para Adjudicar", "etapa": "Instancia única",
                    "fecha_publicacion": "2026-10-01", "fecha_apertura": "2026-10-05",
                    "anio_publicacion": "2026", "cantidad_ofertas": "1", "monto_preadjudicado": "1500000.50"
                })
                w.writerow({
                    "id_proceso": "1002", "numero_proceso": "101-0002-LPU26", "numero_expediente": "EX-2",
                    "organismo_contratante": "Ministerio de Economía y Servicios Públicos", "unidad_ejecutora": "DGAM",
                    "tipo_procedimiento": "Licitación Pública", "objeto": "Mobiliario escolar",
                    "estado": "Desierto", "etapa": "Instancia única",
                    "fecha_publicacion": "2026-10-02", "fecha_apertura": "2026-10-06",
                    "anio_publicacion": "2026", "cantidad_ofertas": "0", "monto_preadjudicado": ""
                })
                w.writerow({
                    "id_proceso": "1003", "numero_proceso": "101-0003-CAB26", "numero_expediente": "",
                    "organismo_contratante": "", "unidad_ejecutora": "Secretaría de Contrataciones",
                    "tipo_procedimiento": "Contratación Abreviada", "objeto": "Repuestos",
                    "estado": "Publicado", "etapa": "Instancia única",
                    "fecha_publicacion": "2026-10-03", "fecha_apertura": "2026-10-08",
                    "anio_publicacion": "2026", "cantidad_ofertas": "", "monto_preadjudicado": ""
                })

            # 2. Serie histórica
            with open(fx_path / "02_publicaciones_portal_historico_2014_2026.csv", "w", newline="", encoding="utf-8") as fh:
                w = csv.DictWriter(fh, fieldnames=["anio", "cantidad_publicaciones", "tipo_publicacion"])
                w.writeheader()
                w.writerow({"anio": "2014", "cantidad_publicaciones": "46", "tipo_publicacion": "Contratación Abreviada"})
                w.writerow({"anio": "2026", "cantidad_publicaciones": "10294", "tipo_publicacion": "Adjudicación Simple"})

            # 3. Obras públicas
            with open(fx_path / "01_obras_publicas_salta_base_normalizada.csv", "w", newline="", encoding="utf-8") as fh:
                w = csv.DictWriter(fh, fieldnames=[
                    "id", "nombre", "area_responsable", "tipo", "etapa", "porcentaje_avance",
                    "monto_contrato", "financiamiento", "jurisdiccion", "comuna", "lat", "lng",
                    "licitacion_anio", "mano_obra", "beneficiarios"
                ])
                w.writeheader()
                w.writerow({
                    "id": "10", "nombre": "Ampliación Hospital Cafayate", "area_responsable": "Salud",
                    "tipo": "ARQUITECTURA", "etapa": "En ejecución", "porcentaje_avance": "65.5",
                    "monto_contrato": "250000000", "financiamiento": "Provincial", "jurisdiccion": "Cafayate",
                    "comuna": "Cafayate", "lat": "-26.07", "lng": "-65.97",
                    "licitacion_anio": "2025", "mano_obra": "18", "beneficiarios": "1200"
                })

            # 4. Estadísticas por municipio
            with open(fx_path / "02_estadisticas_obras_por_municipio_y_departamento.csv", "w", newline="", encoding="utf-8") as fh:
                w = csv.DictWriter(fh, fieldnames=[
                    "jurisdiccion", "comuna", "total_obras", "obras_finalizadas", "obras_en_ejecucion",
                    "obras_en_licitacion", "obras_destacadas", "porcentaje_avance_promedio",
                    "monto_contrato_total", "monto_contrato_promedio", "mano_obra_total", "beneficiarios_total"
                ])
                w.writeheader()
                w.writerow({
                    "jurisdiccion": "Cafayate", "comuna": "Cafayate", "total_obras": "1",
                    "obras_finalizadas": "0", "obras_en_ejecucion": "1", "obras_en_licitacion": "0",
                    "obras_destacadas": "0", "porcentaje_avance_promedio": "65.5",
                    "monto_contrato_total": "250000000", "monto_contrato_promedio": "250000000",
                    "mano_obra_total": "18", "beneficiarios_total": "1200"
                })

            ck, ob = salta_datos_publicos.ejecutar(raiz=str(tmp_path), desde_dir=str(fx_path))
            self.assertEqual(ck["resumen"]["total_procedimientos"], 3)
            self.assertEqual(ck["resumen"]["unico_oferente_count"], 1)
            self.assertEqual(ck["resumen"]["cero_ofertas_count"], 1)
            self.assertEqual(ck["resumen"]["sin_ofertas_informadas"], 1)
            self.assertEqual(ck["resumen"]["sin_monto_preadjudicado"], 2)
            self.assertEqual(ck["cobertura_vs_boletin"]["ckan_serie_historica_publicaciones"], 10340)
            self.assertTrue(any("CUIT" in x for x in ck["faltantes"]))
            self.assertEqual(ob["resumen"]["total_obras"], 1)
            self.assertEqual(ob["cruces_municipio_contratacion"][0]["municipio"], "Cafayate")
            self.assertTrue((tmp_path / "data" / "salta_contrataciones_ckan.json").is_file())
            self.assertTrue((tmp_path / "data" / "obras_salta.json").is_file())

    def test_bcra_oficial_offline_fixtures_y_reglas_periodicidad(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            (tmp_path / "data").mkdir(parents=True, exist_ok=True)
            fx_path = tmp_path / "fx_bcra"
            fx_path.mkdir(parents=True, exist_ok=True)

            (fx_path / "monetarias.json").write_text(json.dumps({
                "results": [
                    {
                        "idVariable": 1, "descripcion": "Reservas internacionales",
                        "categoria": "Principales Variables", "tipoSerie": "Saldos",
                        "periodicidad": "D", "unidadExpresion": "En millones de USD",
                        "moneda": "ME", "primerFechaInformada": "1996-01-03",
                        "ultFechaInformada": "2026-12-04", "ultValorInformado": 49259.0
                    },
                    {
                        "idVariable": 27, "descripcion": "Inflación mensual (variación en %)",
                        "categoria": "Principales Variables", "tipoSerie": "Índices",
                        "periodicidad": "M", "unidadExpresion": "En %",
                        "moneda": "N/A", "primerFechaInformada": "2017-01-31",
                        "ultFechaInformada": "2026-10-31", "ultValorInformado": 2.4
                    },
                    {
                        "idVariable": 29, "descripcion": "REM próximos 12 meses",
                        "categoria": "Principales Variables", "tipoSerie": "Expectativas",
                        "periodicidad": "M", "unidadExpresion": "En %",
                        "moneda": "N/A", "primerFechaInformada": "2016-06-30",
                        "ultFechaInformada": "2026-11-30", "ultValorInformado": 21.0
                    }
                ]
            }), encoding="utf-8")
            (fx_path / "serie_1.json").write_text(json.dumps({
                "results": [{"detalle": [{"fecha": "2026-12-04", "valor": 49259.0}]}]
            }), encoding="utf-8")
            (fx_path / "cotizaciones.json").write_text(json.dumps({
                "results": {
                    "fecha": "2026-12-10",
                    "detalle": [{"codigoMoneda": "USD", "descripcion": "Dólar EE.UU.", "tipoPase": 1.0, "tipoCotizacion": 1020.5}]
                }
            }), encoding="utf-8")
            (fx_path / "plazos_fijos.json").write_text(json.dumps({
                "results": [{
                    "codigoEntidad": 11, "descripcionEntidad": "Banco de la Nación Argentina",
                    "nombreCorto": "PLAZO FIJO", "tasaEfectivaAnualMinima": 34.5,
                    "canalConstitucion": "Electrónico", "plazoMinimoInvertirDias": 30, "fechaInformacion": "2026-12-10"
                }]
            }), encoding="utf-8")
            (fx_path / "informe_diario.html").write_text(
                '<html><body><a href="/Pdfs/PublicacionesEstadisticas/IMD20261210.pdf">Informe Monetario Diario</a></body></html>',
                encoding="utf-8"
            )

            data = bcra_oficial.ejecutar(raiz=str(tmp_path), desde_dir=str(fx_path))
            self.assertEqual(data["fuente_id"], "NAC-FIN-BCRA")
            ipc = next(v for v in data["variables"] if v["idVariable"] == 27)
            rem = next(v for v in data["variables"] if v["idVariable"] == 29)
            self.assertFalse(ipc["es_tiempo_real"])
            self.assertFalse(ipc["es_diaria"])
            self.assertIn("no es tiempo real", ipc["frecuencia_etiqueta"].lower())
            self.assertIn("no es tiempo real", rem["frecuencia_etiqueta"].lower())
            self.assertEqual(len(data["cotizaciones"]["detalle"]), 1)
            self.assertEqual(len(data["transparencia_plazos_fijos"]["top_entidades"]), 1)
            self.assertEqual(len(data["informe_monetario_diario"]["enlaces_pdf"]), 1)

    def test_datos_reales_ckan_obras_bcra_rns_y_sin_secretos(self) -> None:
        ck = json.loads((ROOT / "data" / "salta_contrataciones_ckan.json").read_text(encoding="utf-8"))
        self.assertEqual(ck["resumen"]["total_procedimientos"], 7225)
        self.assertEqual(ck["resumen"]["sin_monto_preadjudicado"], 2949)
        self.assertEqual(ck["resumen"]["sin_ofertas_informadas"], 853)
        self.assertEqual(ck["cobertura_vs_boletin"]["ckan_serie_historica_publicaciones"], 145477)
        self.assertTrue(any("CUIT" in f for f in ck["faltantes"]))

        ob = json.loads((ROOT / "data" / "obras_salta.json").read_text(encoding="utf-8"))
        self.assertEqual(ob["resumen"]["total_obras"], 2947)
        self.assertEqual(ob["resumen"]["municipios_cubiertos"], 60)
        self.assertEqual(ob["resumen"]["departamentos_cubiertos"], 23)

        bcra = json.loads((ROOT / "data" / "bcra_oficial.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(bcra["variables"]), 10)
        self.assertGreaterEqual(len(bcra["cotizaciones"]["detalle"]), 1)
        self.assertGreaterEqual(len(bcra["transparencia_plazos_fijos"]["top_entidades"]), 1)
        self.assertGreaterEqual(len(bcra["endpoints_consulta_puntual"]), 2)
        for v in bcra["variables"]:
            self.assertFalse(v["es_tiempo_real"])
            if v["periodicidad"] in ("M", "Q", "T"):
                self.assertIn("no es tiempo real", v["frecuencia_etiqueta"].lower())

        env_ex = (ROOT / ".env.example").read_text(encoding="utf-8")
        self.assertIn("INDEC_API_TOKEN", env_ex)
        self.assertIn("DINE_TOKEN", env_ex)

        for js_name in ("app_core.js", "consulta_core.js", "etapa10_ui.js", "newar-consultoras.js", "graficos.js"):
            txt = (ROOT / js_name).read_text(encoding="utf-8")
            self.assertNotIn("Etapa 11", txt)
            self.assertIsNone(re.search(r"(?:INDEC_API_TOKEN|DINE_TOKEN)\s*=\s*['\"][A-Za-z0-9]", txt))

        reg = json.loads((ROOT / "data" / "fuentes_registro.json").read_text(encoding="utf-8"))
        idx = json.loads((ROOT / "data" / "fuentes_index.json").read_text(encoding="utf-8"))
        rns_reg = next(f for f in reg["fuentes"] if f["fuente_id"] == "NAC-JUS-RNS")
        rns_idx = idx["fuentes"]["NAC-JUS-RNS"]
        self.assertIn("13/11/2018", json.dumps(rns_reg, ensure_ascii=False))
        self.assertIn("13/11/2018", json.dumps(rns_idx, ensure_ascii=False))


if __name__ == "__main__":
    unittest.main()
