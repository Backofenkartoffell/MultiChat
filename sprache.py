"""Texte der App. Im Code stehen sie auf Deutsch, web/en.json enthaelt die englische Fassung."""
import json
import sys
from pathlib import Path

LANGS = ("en", "de")
lang = "en"
EN = json.loads((Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent)) / "web" / "en.json").read_text("utf-8"))


def tr(text, *values):
    """Text in der eingestellten Sprache, {0}, {1} ... werden durch die Werte ersetzt."""
    if lang == "en":
        text = EN.get(text, text)
    for i, v in enumerate(values):
        text = text.replace("{%d}" % i, str(v))
    return text
