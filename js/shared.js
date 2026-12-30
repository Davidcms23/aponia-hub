export function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

export function count(n, name, plural = name + "s") {
  return n.toLocaleString("pt-BR") + " " + (n === 1 ? name : plural);
}

export function counts(cards, quizzes) {
  return count(cards, "card") + " · " + count(quizzes, "questão", "questões");
}

export function scope(item) {
  const size = item.type === "profile" ? count(item.subjects.length, "disciplina") :
    count(item.subjects[0].modules.length, "módulo");
  return size + " · " + counts(item.cardsCount, item.quizzesCount);
}

export function label(item) {
  const label = node("div", undefined, "label " + item.type);
  label.append(node("b", item.type === "profile" ? "Coleção completa" : "Material"),
    node("span", item.category));
  return label;
}
