// Delimitadores do Aponia. Código e matemática são tratados como blocos opacos.
const token = /(\x60{3}[\s\S]+?\x60{3}|\x60[^\x60\n]+\x60)|(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])|(\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\\\n])+?(?<!\s)\$)|(\*\*|__|\*)(?!\s)([\s\S]+?)(?<!\s)\4/g;

export function richText(text, depth = 0) {
  const fragment = document.createDocumentFragment();
  let cursor = 0;
  for (const match of text.matchAll(token)) {
    const [raw, code, block, inline, mark, content] = match;
    fragment.append(text.slice(cursor, match.index));
    cursor = match.index + raw.length;
    if (code) {
      const fenced = code.startsWith("\x60\x60\x60");
      const el = document.createElement(fenced ? "pre" : "code");
      el.textContent = fenced ? code.slice(3, -3) : code.slice(1, -1);
      fragment.append(el);
    } else if (block || inline) {
      const el = document.createElement("span");
      const width = inline?.startsWith("$") ? 1 : 2;
      try {
        // KaTeX exige uma base para o expoente de graus após espaço fino.
        const tex = raw.slice(width, -width).replaceAll("\\,^{\\circ}", "\\,{}^{\\circ}");
        window.katex.render(tex, el, {
          displayMode: Boolean(block), trust: false, throwOnError: false,
          strict: "ignore", maxSize: 20, maxExpand: 1000
        });
      } catch {
        el.textContent = raw;
      }
      fragment.append(el);
    } else {
      const el = document.createElement(mark === "*" ? "em" : "strong");
      el.append(depth < 2 ? richText(content, depth + 1) : content);
      fragment.append(el);
    }
  }
  fragment.append(text.slice(cursor));
  return fragment;
}
