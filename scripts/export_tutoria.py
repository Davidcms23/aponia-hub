"""Converte a pasta data da Tutoria. Grave a saída em arquivo temporário para revisão."""
import json
from pathlib import Path
import sys

SIGLAS = {"algoritmos": "APC", "estatistica-descritiva": "ED",
          "calculo-1": "CDI1", "geometria-analitica": "GAV"}


def read(path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else []


def unit(path, slug, order):
    cards = []
    for index, src in enumerate(read(path / "cards.json")):
        cards.append(dict(id="tutoria-" + src["id"], numero=index + 1, ordem=index,
                          frente=src["frente"], verso=src["verso"],
                          tags=src.get("tags", src.get("anki", {}).get("tags", [])),
                          graficoFrente=src.get("graficoFrente"), graficoVerso=src.get("graficoVerso")))
    quizzes = []
    for index, src in enumerate(read(path / "quiz.json")):
        quizzes.append(dict(id="tutoria-" + src["id"], ordem=index, cardIds=[],
                            enunciado=src["enunciado"], alternativas=src["alternativas"],
                            correta=src["correta"], explicacao=src.get("explicacao", ""),
                            grafico=src.get("grafico")))
    number = int(path.name.split("-")[-1])
    return dict(id=f"{slug}-{path.name}", titulo=f"Unidade {number}", numero=number,
                ordem=order, cards=cards, quizzes=quizzes)


def export(root):
    subjects = []
    catalog = read(root / "disciplinas.json")
    for semester in sorted(catalog, key=int):
        for entry in sorted(catalog[semester]["disciplinas"], key=lambda d: int(d["ordem"])):
            key = entry["id"]
            slug = "tutoria-" + key
            folder = root / f"semestre-{semester}" / key
            modules = []
            for path in sorted(folder.glob("unidade-*"), key=lambda p: int(p.name.split("-")[-1])):
                module = unit(path, slug, len(modules))
                if module["cards"] or module["quizzes"]:
                    modules.append(module)
            if modules:
                subjects.append(dict(id=slug, sourceId=slug, contentVersion="1.0.0",
                                     nome=entry["nome"], sigla=SIGLAS[key], metaNovosDia=10,
                                     limiteProvacao=20, modulos=modules))
    if not subjects:
        raise ValueError("Nenhuma disciplina encontrada")
    title = "Tutoria · 1º semestre"
    description = catalog["1"]["descricao"]
    return dict(format="aponia.profile", schemaVersion=1, sourceId="tutoria",
                contentVersion="1.0.0", minAppVersion="0.1.0",
                metadata=dict(title=title, description=description, category="Graduação",
                              author="Projeto Tutoria", language="pt-BR", tags=["tutoria", "graduação"]),
                profile=dict(nome=title, sigla="TUT", descricao=description),
                initialSettings=dict(tema="grafite", acento="padrao"), subjects=subjects)


if __name__ == "__main__":
    print(json.dumps(export(Path(sys.argv[1])), ensure_ascii=False, indent=2))
