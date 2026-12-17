import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class TestEtapa9Integracion(unittest.TestCase):
    def setUp(self) -> None:
        self.index_html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.consulta_core = (ROOT / "consulta_core.js").read_text(encoding="utf-8")
        self.traz_ui = (ROOT / "trazabilidad_ui.js").read_text(encoding="utf-8")
        self.guia = (ROOT / "GUIA_INTERFAZ_CONSULTA_NEWAR.md").read_text(encoding="utf-8")
        self.fuentes_index = json.loads((ROOT / "data" / "fuentes_index.json").read_text(encoding="utf-8"))
        self.traz_doc = json.loads((ROOT / "data" / "trazabilidad_documental.json").read_text(encoding="utf-8"))

    def test_archivos_requeridos_y_scripts_enlazados(self) -> None:
        self.assertIn('<script src="consulta_core.js"></script>', self.index_html)
        self.assertIn('<script src="trazabilidad_ui.js"></script>', self.index_html)
        self.assertIn("V.trazabilidad", self.traz_ui)
        self.assertIn("['trazabilidad', 'Trazabilidad']", self.traz_ui)
        self.assertGreater(len(self.guia.strip()), 1500)

    def test_no_hay_fetch_a_archivos_inexistentes_en_ui_etapa9(self) -> None:
        # Evita errores 404 en consola cuando data/trazabilidad_recolectores.json no está en disco
        self.assertNotIn("trazabilidad_recolectores", self.traz_ui)
        self.assertNotIn("trazabilidad_recolectores", self.consulta_core)

    def test_seguridad_sin_handlers_inline_en_modulos_etapa9(self) -> None:
        for name, content in [("consulta_core.js", self.consulta_core), ("trazabilidad_ui.js", self.traz_ui)]:
            self.assertIsNone(
                re.search(r'\bon(?:click|change|input|submit)\s*=', content, re.I),
                f"Se detectó handler inline en {name}",
            )
            self.assertNotIn("eval(", content, f"Uso indebido de eval en {name}")

    def test_datos_reales_conectados_etapa9(self) -> None:
        self.assertEqual(len(self.fuentes_index["municipios_salta"]), 60)
        self.assertGreaterEqual(len(self.fuentes_index["fuentes"]), 180)
        self.assertGreaterEqual(len(self.fuentes_index["recursos"]), 300)
        self.assertGreaterEqual(len(self.traz_doc["documents"]), 19)
        self.assertEqual(len(self.traz_doc["assertions"]), 11)
        self.assertEqual(len(self.traz_doc["decisions"]), 13)
        # Existe al menos una afirmación rechazada por homonimia con contradicción explícita
        rejected = [a for a in self.traz_doc["assertions"].values() if a.get("estado_epistemico") == "rechazada"]
        self.assertGreaterEqual(len(rejected), 1)
        contras = [e for e in self.traz_doc["evidences"].values() if e.get("caracter") == "contradiccion"]
        self.assertGreaterEqual(len(contras), 2)

    def test_guia_cubre_secciones_obligatorias_etapa9(self) -> None:
        for seccion in [
            "Propósito de la Etapa 9",
            "Arquitectura",
            "Inventario real",
            "Buscador unificado",
            "Ficha de persona",
            "Territorio",
            "Limitaciones reales",
        ]:
            self.assertIn(seccion, self.guia)


if __name__ == "__main__":
    unittest.main()
