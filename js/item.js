import { node, count, counts, scope, label } from "./shared.js";
import { richText } from "./rich-text.js";

function paragraph(text) {
  const p = node("div", undefined, "rich");
  p.append(richText(text));
  return p;
}

function cardView(card) {
  const row = node("li");
  row.append(paragraph(card.frente), paragraph(card.verso));
  if (card.graficoFrente || card.graficoVerso) row.append(node("small", "Gráfico disponível no Aponia"));
  return row;
}

function quizView(quiz, numbers) {
  const row = node("li");
  const links = quiz.cardIds?.map(id => numbers.get(id));
  row.append(paragraph(quiz.enunciado), node("small", links?.length ?
    "Cards relacionados · " + links.join(", ") : "Ordem sequencial"));
  const options = node("ol");
  options.type = "A";
  for (const answer of quiz.alternativas) {
    const entry = node("li");
    entry.append(paragraph(answer));
    options.append(entry);
  }
  const answer = node("details", undefined, "answer");
  answer.append(node("summary", "Ver resposta"), node("b", "Alternativa " + "ABCD"[quiz.correta]));
  if (quiz.explicacao) answer.append(paragraph(quiz.explicacao));
  row.append(options, answer);
  if (quiz.grafico || quiz.graficoExplicacao) row.append(node("small", "Gráfico disponível no Aponia"));
  return row;
}

function sample(title, entries, view) {
  const section = node("section", undefined, "sample");
  const list = node("ol");
  const more = node("button", "Ver mais " + title.toLowerCase());
  let position = 0;
  function next() {
    const end = Math.min(position + 8, entries.length);
    for (; position < end; position++) list.append(view(entries[position]));
    more.hidden = position === entries.length;
  }
  more.onclick = next;
  section.append(node("h4", title), list, more);
  next();
  return section;
}

function moduleView(module) {
  const { cards = [], quizzes = [] } = module;
  const details = node("details", undefined, "module");
  const title = node("summary", module.titulo);
  title.append(node("small", counts(cards.length, quizzes.length)));
  details.append(title);
  details.ontoggle = () => {
    if (!details.open || details.childElementCount > 1) return;
    if (cards.length) details.append(sample("Cards", cards, cardView));
    if (quizzes.length) {
      const numbers = new Map(cards.map((card, i) => [card.id, i + 1]));
      details.append(sample("Questões", quizzes, q => quizView(q, numbers)));
    }
  };
  return details;
}

function subjectView(subject, profile) {
  const section = node(profile ? "details" : "section", undefined, "subject");
  const title = node(profile ? "summary" : "h2", subject.nome);
  const modules = subject.modulos;
  const total = key => modules.reduce((sum, mod) => sum + (mod[key]?.length || 0), 0);
  if (profile) title.append(node("small", count(modules.length, "módulo") + " · " +
    counts(total("cards"), total("quizzes"))));
  title.append(node("small", "Meta de " + count(subject.metaNovosDia ?? 10, "card") +
    " por dia · Limite de Provação " + (subject.limiteProvacao ?? 20)));
  section.append(title, ...modules.map(moduleView));
  return section;
}

export function detailPage(item, data) {
  const page = node("article");
  const heading = node("h1", item.name);
  heading.tabIndex = -1;
  const download = node("a", "Baixar JSON ↓", "download");
  download.href = item.downloadUrl;
  download.download = item.id + ".aponia.json";
  const author = [item.author, "v" + item.version, "Aponia " + item.minAppVersion + "+",
    data.metadata.license || "Licença não informada"].join(" · ");
  const intro = node("div", undefined, "heading");
  intro.append(label(item), heading, node("p", author), download);
  page.append(intro, node("p", scope(item), "totals"));
  if (item.type === "profile") {
    const settings = data.initialSettings || {};
    const plan = node("section", undefined, "plan");
    plan.append(node("h2", data.profile.nome + (data.profile.sigla ? " · " + data.profile.sigla : "")),
      node("p", data.profile.descricao || item.description),
      node("p", "Tema " + (settings.tema || "padrão") + " · Acento " +
        (settings.acento === "padrao" ? "padrão" : settings.acento || "padrão")),
      node("b", "A nova coleção começa com progresso zerado."));
    page.append(plan, node("h2", "Disciplinas"), ...data.subjects.map(s => subjectView(s, true)));
  } else {
    page.append(node("p", item.description), subjectView(data.subject, false));
  }
  page.append(node("small", "Identificador · " + data.sourceId));
  return page;
}
