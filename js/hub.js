const find = selector => document.querySelector(selector);
const search = find("input");
const category = find("select");
const results = find("#results");
const status = find("[role=status]");
const dialog = find("dialog");
const body = find("#body");
const types = document.querySelectorAll("[data-type]");
let items = [];
let request;

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

async function json(url, signal) {
  const response = await fetch(url, { signal, mode: "same-origin" });
  if (!response.ok) throw new Error("HTTP " + response.status);
  return response.json();
}

function openPanel(title) {
  find("#title").textContent = title;
  body.replaceChildren();
  dialog.showModal();
  dialog.scrollTop = 0;
}

find("#guide").onclick = () => {
  openPanel("Como importar no Aponia");
  body.append(find("#help").content.cloneNode(true));
};
dialog.onclose = () => { if (!dialog.open) request?.abort(); };

function counts(cards, quizzes) {
  return cards + (cards === 1 ? " card" : " cards") + " · " +
    quizzes + (quizzes === 1 ? " questão" : " questões");
}

const PREVIEW_LIMIT = 20;

function modulePreview(module) {
  const { cards = [], quizzes = [] } = module;
  const details = node("details");
  details.append(node("summary", module.titulo + " · " + counts(cards.length, quizzes.length)));
  const numbers = new Map(cards.map((card, i) => [card.id, i + 1]));
  const fronts = node("ol");
  for (const card of cards.slice(0, PREVIEW_LIMIT)) fronts.append(node("li", card.frente));
  const questions = node("ol");
  for (const quiz of quizzes.slice(0, PREVIEW_LIMIT)) {
    const row = node("li", quiz.enunciado);
    const links = quiz.cardIds?.map(id => numbers.get(id)).filter(Boolean);
    row.append(node("small", links?.length ? "Cards relacionados · " + links.join(", ") : "Ordem sequencial"));
    questions.append(row);
  }
  if (cards.length) {
    details.append(node("b", "Cards"), fronts);
    if (cards.length > PREVIEW_LIMIT) {
      details.append(node("small", `Mostrando ${PREVIEW_LIMIT} de ${cards.length} cards (todos estão no JSON).`));
    }
  }
  if (quizzes.length) {
    details.append(node("b", "Questões"), questions);
    if (quizzes.length > PREVIEW_LIMIT) {
      details.append(node("small", `Mostrando ${PREVIEW_LIMIT} de ${quizzes.length} questões (todas estão no JSON).`));
    }
  }
  return details;
}

async function preview(item) {
  openPanel(item.name);
  body.textContent = "Carregando prévia…";
  request?.abort();
  request = new AbortController();
  const { signal } = request;
  try {
    const data = await json(item.downloadUrl, signal);
    if (signal.aborted) return;
    if (data.sourceId !== item.id || data.contentVersion !== item.version ||
        data.format !== "aponia." + item.type || data.schemaVersion !== 1) {
      throw new Error("Pacote divergente");
    }
    const subjects = item.type === "material" ? [data.subject] : data.subjects;
    const download = node("a", "Baixar JSON ↓");
    download.href = item.downloadUrl;
    download.download = item.id + ".aponia.json";
    const tree = document.createDocumentFragment();
    for (const subject of subjects) {
      tree.append(node("h3", subject.nome));
      for (const module of subject.modulos) tree.append(modulePreview(module));
    }
    body.replaceChildren(
      node("p", data.sourceId + " · v" + data.contentVersion + " · " +
        (data.metadata.license || "Licença não informada")),
      download, tree);
  } catch {
    if (!signal.aborted) body.textContent = "Não foi possível ler o pacote. Feche a prévia e tente novamente.";
  }
}

function card(item) {
  const article = node("article", undefined, item.type);
  const label = node("div", undefined, "label");
  label.append(node("b", item.type === "material" ? "Material" : "Perfil completo"), node("span", item.category));
  const subjects = node("ul");
  for (const subject of item.subjects) {
    const row = node("li");
    row.append(node("b", subject.nome), subject.modules.join(" · "));
    subjects.append(row);
  }
  const button = node("button", "Ver prévia →");
  button.setAttribute("aria-label", "Ver prévia de " + item.name);
  button.onclick = () => preview(item);
  const footer = node("footer");
  footer.append(node("span", counts(item.cardsCount, item.quizzesCount)), button);
  article.append(label, node("h2", item.name), node("p", item.description),
    node("small", item.author + " · v" + item.version + " · Aponia " + item.minAppVersion + "+"),
    subjects, footer);
  return article;
}

const normalize = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function render() {
  const query = normalize(search.value.trim());
  const type = find("[aria-pressed=true]").dataset.type;
  const matches = items.filter(({ item, index }) => (!type || item.type === type) &&
    (!category.value || item.category === category.value) && index.includes(query));
  results.replaceChildren(...matches.map(({ item }) => card(item)));
  status.textContent = matches.length ? matches.length + (matches.length === 1 ? " pacote" : " pacotes") :
    "Nenhum pacote encontrado. Tente outro termo ou ajuste os filtros.";
}

function indexItem(item) {
  if (!["material", "profile"].includes(item.type) || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(item.id) ||
      item.downloadUrl !== item.type + "s/" + item.id + "/" + item.type + ".json") {
    throw new Error("Caminho inválido");
  }
  const index = normalize([item.name, item.category, item.author, ...item.tags,
    ...item.subjects.flatMap(s => [s.nome, s.sigla, ...s.modules])].join(" "));
  return { item, index };
}

async function load() {
  try {
    const catalog = await json("./catalog.json");
    if (catalog.format !== "aponia.catalog" || catalog.schemaVersion !== 1) throw new Error();
    items = catalog.items.map(indexItem);
    for (const name of catalog.categories) category.add(new Option(name, name));
    search.oninput = category.onchange = render;
    for (const button of types) {
      button.onclick = () => {
        for (const option of types) option.setAttribute("aria-pressed", option === button);
        render();
      };
    }
    render();
  } catch {
    status.textContent = "Não foi possível abrir o catálogo. Verifique a conexão e recarregue a página.";
  }
}

// Curvas de uma família de funções, desenhadas sem recursos externos.
for (let i = 0; i < 17; i++) {
  const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
  line.setAttribute("d", "M2 " + (76 - i * 3) + " C110 " + (-110 + i * 17) +
    " 175 " + (215 - i * 18) + " 298 " + (34 + i * 3));
  line.setAttribute("opacity", .3 + i / 30);
  find("#waves").append(line);
}
load();
