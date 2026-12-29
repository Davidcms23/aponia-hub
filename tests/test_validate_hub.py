import base64
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile

from scripts.validate_hub import BASE, ROOT, validate


class HubTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.catalog = self.root / "catalog.json"
        self.material = self.root / "materials/teste/material.json"
        self.material.parent.mkdir(parents=True)
        cards = [dict(id=key, frente="Pergunta", verso="Resposta") for key in ("a", "b")]
        quiz = dict(id="q", enunciado="Escolha", alternativas=["A", "B"], correta=0, cardIds=["a"])
        module = dict(id="m", titulo="Base", cards=cards, quizzes=[quiz])
        package = dict(format="aponia.material", schemaVersion=1, sourceId="teste",
                       contentVersion="1.0.0", metadata=dict(title="Teste"),
                       subject=dict(id="s", nome="Teste", modulos=[module]))
        item = dict(id="teste", type="material", name="Teste", description="Teste",
                    author="Autor", category="Geral", version="1.0.0", updatedAt="2026-12-29",
                    minAppVersion="0.1.0", downloadUrl="materials/teste/material.json", tags=[],
                    cardsCount=2, quizzesCount=1, subjects=[dict(nome="Teste", sigla="", modules=["Base"])])
        catalog = dict(format="aponia.catalog", schemaVersion=1, generatedAt="2026-12-29T00:00:00Z",
                       baseUrl=BASE, categories=["Geral"], items=[item])
        self.material.write_text(json.dumps(package))
        self.catalog.write_text(json.dumps(catalog))

    def change(self, path, edit, error):
        raw = path.read_text()
        self.addCleanup(path.write_text, raw)
        data = json.loads(raw)
        edit(data)
        path.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, error):
            validate(self.root)
        path.write_text(raw)

    def test_public_catalog(self):
        validate(ROOT)

    def test_fixture(self):
        validate(self.root)

    def test_links_and_answers(self):
        for key, value in (("cardIds", ["missing"]), ("correta", -1), ("correta", 4), ("correta", True)):
            with self.subTest(key=key, value=value):
                def edit(data):
                    data["subject"]["modulos"][0]["quizzes"][0][key] = value
                self.change(self.material, edit, key)

    def test_duplicates(self):
        def edit(data):
            cards = data["subject"]["modulos"][0]["cards"]
            cards[1]["id"] = cards[0]["id"]
        self.change(self.material, edit, "duplicado")

    def test_catalog(self):
        for key, value in (("cardsCount", 999999), ("quizzesCount", 999999), ("downloadUrl", "../a"),
                           ("minAppVersion", 1)):
            self.change(self.catalog, lambda data: data["items"][0].update({key: value}),
                        key)

    def test_invalid_version(self):
        self.change(self.catalog, lambda data: data["items"][0].update(version="1.0.0-01"), "versão")

    def test_privacy(self):
        for key in ("nota", "fsrs_states", "revlog", "accessToken"):
            self.change(self.material, lambda data: data["subject"].update({key: "x"}), "privado")

    def test_files(self):
        for name in ("aponia-backup-test.json", ".env.local", "a.db", "a.pem", "a.APK", "a.deb"):
            path = self.root / name
            path.touch()
            with self.assertRaisesRegex(ValueError, "proibido"):
                validate(self.root)
            path.unlink()
        (self.root / "leak.txt").write_text("ghp_" + "x"*32)
        with self.assertRaisesRegex(ValueError, "credencial"):
            validate(self.root)

    def test_ota(self):
        ota = self.root / "ota"
        (ota / "bundles").mkdir(parents=True)
        path = ota / "bundles/ui-test.zip"
        with ZipFile(path, "w") as archive:
            archive.writestr("index.html", "ok")
        manifest = ota / "manifest.json"
        manifest.write_text(json.dumps(dict(
            format="aponia.ota", schemaVersion=1, webVersion="test", nativeApiVersion=1,
            minAppVersion="0.1.0", bundleUrl=BASE + "/ota/bundles/ui-test.zip",
            sizeBytes=path.stat().st_size, sha256=hashlib.sha256(path.read_bytes()).hexdigest())))
        with self.assertRaises(FileNotFoundError):
            validate(self.root)
        (ota / "manifest.sig").write_bytes(base64.b64encode(bytes(64)))
        validate(self.root)
        for key, value in (("sha256", "0"*64), ("sizeBytes", 1), ("nativeApiVersion", 2)):
            self.change(manifest, lambda data: data.update({key: value}), key)
        with ZipFile(path, "a") as archive:
            archive.writestr(".hidden", "x")
        with self.assertRaisesRegex(ValueError, "inseguro"):
            validate(self.root)
        with ZipFile(path, "w") as archive:
            archive.writestr("index.html", "ok")
        with ZipFile(path, "a") as archive:
            archive.writestr("app.apk", "x")
        with self.assertRaisesRegex(ValueError, "proibido"):
            validate(self.root)
