"""Auditoria offline dos arquivos públicos da Biblioteca Aponia."""
import base64
import hashlib
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile, BadZipFile

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://davidcms23.github.io/aponia-hub"
PRIVATE = re.compile(r"nota|fsrs_?states|revlog|password|senha|.*token|api_?key|secret|private_?key|credentials?", re.I)
UNSAFE = re.compile(
    r"aponia-backup-|(^|/)(\.env|secrets?|id_rsa)(\.|$)|"
    r"\.(pem|key|jks|keystore|p12|pfx|db(-wal|-shm)?|sqlite3?|apk|aab|deb|rpm|appimage|exe|secret)$", re.I)
CREDENTIAL_PATTERN = re.compile(
    rb"-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[\w]{20,}|github_pat_[\w]{20,}|"
    rb"sk-[\w-]{20,}|AKIA[A-Z0-9]{16}|Bearer\s+[\w.-]{12,}|"
    rb"""(?<![-\w])(?:token|api_?key|secret|password|senha)["']?\s*[:=]\s*["']?[\w./+-]{6,}(?=$|[\s"\x27,}])""", re.I)


def check(ok, message):
    if not ok:
        raise ValueError(message)


def audit(name, data):
    check(not UNSAFE.search(name), f"arquivo proibido: {name}")
    check(not CREDENTIAL_PATTERN.search(data), f"possível credencial em {name}")
    check(not data.startswith((b"SQLite format 3", b"\x7fELF", b"MZ", b"!<arch>")), name)


def invalid_number(value):
    raise ValueError(f"número JSON inválido: {value}")


def safe_object(pairs):
    obj = {}
    for key, value in pairs:
        check(key not in obj, f"campo duplicado: {key}")
        check(not PRIVATE.fullmatch(key), f"campo privado: {key}")
        obj[key] = value
    check(obj.get("format") != "aponia.backup" and "versao" not in obj, "backup pessoal")
    return obj


def read(path, kind):
    try:
        data = json.loads(path.read_text(encoding="utf8"), object_pairs_hook=safe_object,
                          parse_constant=invalid_number)
        check(isinstance(data, dict) and data.get("format") == "aponia." + kind, "format")
        check(type(data.get("schemaVersion")) is int and data["schemaVersion"] == 1, "schemaVersion")
        return data
    except ValueError as error:
        raise ValueError(f"{path}: {error}") from error


def fields(obj, names):
    check(isinstance(obj, dict), "objeto esperado")
    for key in names.split():
        check(isinstance(obj.get(key), str) and obj[key].strip(), key)


def optional_text(obj, keys):
    check(isinstance(obj, dict), "objeto esperado")
    for key in keys.split():
        check(isinstance(obj.get(key, ""), str), key)


def strings(values, key):
    check(isinstance(values, list) and all(isinstance(v, str) and v.strip() for v in values), key)


def integer(n, key, low=0, high=2**63-1):
    check(type(n) is int and low <= n <= high, key)


def version(value):
    number = r"(?:0|[1-9][0-9]*)"
    pre = rf"(?:{number}|[0-9]*[a-zA-Z-][a-zA-Z0-9-]*)"
    build = r"[a-zA-Z0-9-]+"
    pattern = rf"{number}\.{number}\.{number}(-{pre}(\.{pre})*)?(\+{build}(\.{build})*)?"
    check(isinstance(value, str) and re.fullmatch(pattern, value), "versão")


def register(obj, seen):
    fields(obj, "id")
    key = obj["id"].strip()
    check(key not in seen and key == obj["id"], f"id duplicado ou com espaços: {key}")
    seen.add(key)
    for field in ("numero", "ordem"):
        integer(obj.get(field, 0), field)
    for field in ("grafico", "graficoExplicacao", "graficoFrente", "graficoVerso"):
        graph = obj.get(field)
        if graph is not None:
            check(isinstance(graph, dict) and graph.get("tipo") in {
                "funcao", "barras", "histograma", "boxplot", "dispersao", "vetores", "imagem"}, field)


def module_counts(module, seen):
    register(module, seen)
    fields(module, "titulo")
    cards, quizzes = module.get("cards", []), module.get("quizzes", [])
    check(isinstance(cards, list) and isinstance(quizzes, list), "cards/quizzes")
    ids = set()
    for card in cards:
        register(card, seen)
        fields(card, "frente verso")
        strings(card.get("tags", []), "tags")
        ids.add(card["id"])
    for quiz in quizzes:
        register(quiz, seen)
        fields(quiz, "enunciado")
        answers = quiz["alternativas"]
        strings(answers, "alternativas")
        check(2 <= len(answers) <= 4, "alternativas")
        integer(quiz["correta"], "correta", 0, len(answers)-1)
        links = quiz.get("cardIds", [])
        strings(links, "cardIds")
        check(set(links) <= ids, f"cardIds fora do módulo em {quiz['id']}")
        check(isinstance(quiz.get("explicacao", ""), str), "explicacao")
    return len(cards), len(quizzes)


def package(data, item):
    check(data["sourceId"] == item["id"], "sourceId")
    check(data["contentVersion"] == item["version"], "contentVersion")
    check(data.get("minAppVersion", "0.1.0") == item["minAppVersion"], "minAppVersion")
    meta = data["metadata"]
    fields(meta, "title")
    strings(meta.get("tags", []), "tags")
    optional_text(meta, "description author category language license")
    optional_text(data, "exportedAt")
    if item["type"] == "profile":
        fields(data["profile"], "nome")
        optional_text(data["profile"], "sigla descricao")
        settings = data.get("initialSettings", {})
        check(isinstance(settings, dict), "initialSettings")
        for key in ("tema", "acento"):
            check(settings.get(key) is None or isinstance(settings[key], str), key)
        subjects = data["subjects"]
    else:
        subjects = [data["subject"]]
    check(isinstance(subjects, list) and subjects, "subjects")
    seen, sources, summary = set(), set(), []
    cards = quizzes = 0
    for subject in subjects:
        register(subject, seen)
        fields(subject, "nome")
        optional_text(subject, "sourceId contentVersion nomeCurto sigla termoWiki")
        sigla = subject.get("sigla")
        check(not sigla or (len(sigla) <= 5 and sigla.isalnum()), "sigla")
        source = subject.get("sourceId") or subject["id"]
        check(source not in sources, "sourceId duplicado")
        sources.add(source)
        strings(subject.get("aliases", []), "aliases")
        integer(subject.get("metaNovosDia", 10), "metaNovosDia", 1, 100)
        integer(subject.get("limiteProvacao", 20), "limiteProvacao", 1, 200)
        modules = subject["modulos"]
        check(isinstance(modules, list) and modules, "modulos")
        for module in modules:
            c, q = module_counts(module, seen)
            cards += c
            quizzes += q
        summary.append(dict(nome=subject["nome"], sigla=subject.get("sigla", ""),
                            modules=[m["titulo"] for m in modules]))
    check(summary == item["subjects"], "subjects divergentes")
    for key, count in (("cardsCount", cards), ("quizzesCount", quizzes)):
        integer(item[key], key)
        check(count == item[key], f"{key} divergente")


def bundle(path):
    check(path.stat().st_size <= 25*1024**2, "ZIP excessivo")
    with ZipFile(path) as archive:
        entries = archive.infolist()
        check(len(entries) <= 2000 and sum(e.file_size for e in entries) <= 64*1024**2, "limites OTA")
        check("index.html" in archive.namelist(), "index.html ausente")
        for entry in entries:
            name = entry.filename
            hidden = any(part.startswith(".") for part in name.split("/"))
            check(not name.startswith("/") and "\\" not in name and not hidden
                  and entry.external_attr >> 28 != 10, "caminho ZIP inseguro")
            payload = archive.read(entry)
            audit(name, payload)
            check(not payload.startswith(b"PK\x03\x04"), "arquivo ZIP aninhado")
            if name.lower().endswith(".json"):
                json.loads(payload, object_pairs_hook=safe_object,
                          parse_constant=invalid_number)


def ota(folder):
    manifest = folder / "manifest.json"
    signature = folder / "manifest.sig"
    if not manifest.exists():
        check(not signature.exists() and not list(folder.rglob("*.zip")), "OTA sem manifesto")
        return
    check(manifest.stat().st_size <= 128*1024, "manifesto excessivo")
    data = read(manifest, "ota")
    fields(data, "webVersion bundleUrl sha256 minAppVersion")
    optional_text(data, "releasedAt notes")
    version(data["minAppVersion"])
    integer(data["nativeApiVersion"], "nativeApiVersion", 2, 2)
    web = data["webVersion"]
    check(re.fullmatch(r"[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,47}", web) and ".." not in web, "webVersion")
    rel = f"bundles/ui-{web}.zip"
    check(data["bundleUrl"] == f"{BASE}/ota/{rel}", "bundleUrl")
    raw = signature.read_bytes()
    check(len(raw) <= 1024 and len(base64.b64decode(raw.strip(), validate=True)) == 64, "manifest.sig")
    payload = (folder / rel).read_bytes()
    integer(data["sizeBytes"], "sizeBytes", 1, 25*1024**2)
    check(data["sizeBytes"] == len(payload), "sizeBytes")
    check(hashlib.sha256(payload).hexdigest() == data["sha256"], "sha256")


def validate(root=ROOT):
    files = set()
    for path in root.rglob("*"):
        rel = path.relative_to(root)
        if rel.parts[0] == ".git":
            continue
        check(not path.is_symlink(), f"link simbólico: {rel}")
        if not path.is_file():
            continue
        name = rel.as_posix()
        if rel.parts[0] == "ota":
            check(re.fullmatch(r"ota/(\.gitkeep|manifest\.(json|sig)|bundles/ui-[\w.-]+\.zip)", name), name)
        if path.suffix.lower() == ".zip":
            check(name.startswith("ota/bundles/"), name)
            bundle(path)
        else:
            audit(name, path.read_bytes())
        if rel.parts[0] in ("materials", "profiles"):
            files.add(name)
        elif path.suffix.lower() == ".json":
            check(name in ("catalog.json", "ota/manifest.json"), f"JSON desconhecido: {name}")

    catalog = read(root / "catalog.json", "catalog")
    fields(catalog, "generatedAt baseUrl")
    check(catalog["baseUrl"] == BASE, "baseUrl")
    strings(catalog["categories"], "categories")
    check(isinstance(catalog["items"], list), "items")
    seen = set()
    for item in catalog["items"]:
        fields(item, "id type name description category author version updatedAt minAppVersion downloadUrl")
        slug, kind = item["id"], item["type"]
        check(re.fullmatch(r"[a-z0-9][a-z0-9._-]{0,79}", slug) and slug not in seen, "id do catálogo")
        seen.add(slug)
        check(kind in ("material", "profile"), "type")
        check(item["category"] in catalog["categories"], "category")
        strings(item["tags"], "tags")
        version(item["version"])
        version(item["minAppVersion"])
        name = f"{kind}s/{slug}/{kind}.json"
        check(item["downloadUrl"] == name and name in files, f"downloadUrl de {slug}")
        files.remove(name)
        try:
            package(read(root / name, kind), item)
        except (ValueError, KeyError, TypeError) as error:
            raise ValueError(f"{name}: {error}") from error
    check(not files, f"arquivos fora do catálogo: {sorted(files)}")
    ota(root / "ota")
    print(f"OK · {len(seen)} pacotes · catálogo, arquivos públicos e canal OTA")


if __name__ == "__main__":
    try:
        validate()
    except (ValueError, OSError, TypeError, KeyError, BadZipFile, RuntimeError) as error:
        sys.exit(f"Falha: {error}")
