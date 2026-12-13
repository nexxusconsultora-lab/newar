import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class TestEtapa10Integracion(unittest.TestCase):
    def setUp(self) -> None:
        self.index_html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.consulta_core = (ROOT / "consulta_core.js").read_text(encoding="utf-8")
        self.traz_ui = (ROOT / "trazabilidad_ui.js").read_text(encoding="utf-8")
        self.etapa10_ui = (ROOT / "etapa10_ui.js").read_text(encoding="utf-8")
        self.fuentes_index = json.loads((ROOT / "data" / "fuentes_index.json").read_text(encoding="utf-8"))

    def test_scripts_y_vistas_etapa10_enlazados(self) -> None:
        self.assertIn('<script src="consulta_core.js"></script>', self.index_html)
        self.assertIn('<script src="trazabilidad_ui.js"></script>', self.index_html)
        self.assertIn('<script src="etapa10_ui.js"></script>', self.index_html)
        for vista in ["V.licitaciones", "V.organizaciones", "V.comparar", "V.documento"]:
            self.assertIn(vista, self.etapa10_ui)
        for ruta in ["'licitaciones'", "'organizaciones'", "'comparar'", "'documento'"]:
            self.assertIn(ruta, self.etapa10_ui)

    def test_src_referencia_unicamente_archivos_reales_en_data(self) -> None:
        app_core = (ROOT / "app_core.js").read_text(encoding="utf-8")
        m = re.search(r"const SRC=\{([^\n]+)\};", self.index_html + "\n" + app_core)
        self.assertIsNotNone(m, "No se encontró el registro SRC en index.html ni en app_core.js")
        entries = re.findall(r"(\w+):\['([^']+)'", m.group(1))
        self.assertGreaterEqual(len(entries), 18)
        for key, stem in entries:
            self.assertTrue(
                (ROOT / "data" / f"{stem}.json").is_file(),
                f"SRC.{key} apunta a data/{stem}.json que no existe en disco",
            )

    def test_sin_planes_comerciales_ni_etapa11(self) -> None:
        for texto in [self.etapa10_ui, self.traz_ui]:
            self.assertNotIn("Etapa 11", texto)
            self.assertNotIn("Stripe", texto)
            self.assertNotIn("MercadoPago", texto)

    def test_seguridad_csp_y_sin_inline_unsafe(self) -> None:
        csp_m = re.search(r'<meta[^>]+http-equiv=["\']Content-Security-Policy["\'][^>]+content="([^"]*)"', self.index_html, re.I)
        self.assertIsNotNone(csp_m)
        csp = csp_m.group(1)
        self.assertIn("frame-src 'none'", csp)
        self.assertIn("script-src 'self'", csp)
        self.assertNotRegex(csp, r"script-src[^;]*'unsafe-inline'")
        files_to_check = [
            "app_theme.js", "app_core.js", "app_plus.js", "app_hud.js", "app_briefing.js", "app_ux.js",
            "argentina.js", "briefing.js", "conexiones.js", "consulta_core.js", "trazabilidad_ui.js",
            "etapa10_ui.js", "envivo.js", "newar-clientes.js", "newar-inteligencia.js",
        ]
        for name in files_to_check:
            content = (ROOT / name).read_text(encoding="utf-8")
            self.assertIsNone(
                re.search(r"""\bon(?:click|change|input|keydown|keyup|submit|mouseover|mouseout)\s*=\s*["']""", content, re.I),
                f"Handler inline prohibido detectado en {name}",
            )
            self.assertNotIn("eval(", content, f"Uso de eval detectado en {name}")
            self.assertNotIn("<iframe", content.lower(), f"No usar iframe cross-origin en {name}")

    def test_desglose_municipal_60_sin_imprecision_en_ui(self) -> None:
        self.assertEqual(len(self.fuentes_index["municipios_salta"]), 60)
        # Ya no debe mostrar el texto engañoso de 13 con portal ejecutivo propio
        self.assertNotIn("13</b><span>Ejecutivo propio", self.traz_ui)
        self.assertIn("solo_hcd_propio", self.traz_ui)
        self.assertIn("ejecutivo_propio_verificado", self.consulta_core)


if __name__ == "__main__":
    unittest.main()
