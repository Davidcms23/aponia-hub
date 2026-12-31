import { setupApkDownload } from "./apk.js";
import { detailPage } from "./item.js";
import { node, scope, label } from "./shared.js";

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
find("#apk-btn").onclick = () => {
  openPanel("Baixar Aponia (Android)");
  body.append(find("#apk-modal").content.cloneNode(true));
  setupApkDownload(body);
};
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
    window.addEventListener("hashchange", route);
    route();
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

function card(item) {
  const link = node("a", undefined, "entry " + item.type);
  link.href = "#/item/" + item.id;
  const cover = node("span", undefined, "cover");
  cover.setAttribute("aria-hidden", "true");
  const isProfile = item.type === "profile";
  const drawing = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  drawing.setAttribute("viewBox", "0 0 60 80");
  // Folhas sobrepostas para coleções, linhas de caderno para materiais.
  for (let i = 0; i < 5; i++) {
    const stroke = document.createElementNS(drawing.namespaceURI, "path");
    const y = 24 + i * 7;
    stroke.setAttribute("d", isProfile ? "M10 " + y + " l21 -10 21 10 -21 10z" :
      "M12 " + y + " q10 -6 20 1 q10 7 20 1");
    drawing.append(stroke);
  }
  cover.append(drawing);
  const title = node("div");
  title.append(label(item), node("h2", item.name));
  link.append(cover, title, node("span", scope(item), "scope"), node("span", "→", "arrow"));
  return link;
}

async function route() {
  request?.abort();
  dialog.close();
  const id = location.hash.match(/^#\/item\/(.+)$/)?.[1];
  const page = find("#page");
  find("#catalog").hidden = Boolean(id);
  find("#item").hidden = !id;
  page.replaceChildren();
  window.scrollTo(0, 0);
  document.title = "Biblioteca Aponia";
  if (!id) return;
  const item = items.find(entry => entry.item.id === id)?.item;
  if (!item) {
    page.textContent = "Este pacote não está no acervo.";
    return;
  }
  document.title = item.name + " · Biblioteca Aponia";
  page.textContent = "Abrindo " + item.name + "…";
  request = new AbortController();
  const { signal } = request;
  try {
    const data = await json(item.downloadUrl, signal);
    if (signal.aborted) return;
    if (data.sourceId !== item.id || data.contentVersion !== item.version ||
        data.format !== "aponia." + item.type || data.schemaVersion !== 1) {
      throw new Error("Pacote divergente");
    }
    page.replaceChildren(detailPage(item, data));
    page.querySelector("h1").focus({ preventScroll: true });
  } catch {
    if (!signal.aborted) page.textContent = "Não foi possível ler o pacote. Recarregue a página para tentar novamente.";
  }
}
