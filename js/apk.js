// Download protegido do APK via Supabase Edge Function (zero segredos no cliente).
// Nenhuma credencial ou sessão é persistida em localStorage/sessionStorage/cookie.
import { node } from "./shared.js";

const CLOUD_BASE = "https://ajwdjwqtvufhbyjxutni.supabase.co";
const CLOUD_PUB = "sb_publishable_db4ND3JAxWyvv6cayjcE-Q_5CljYO1_";
const SIGNED_PREFIX = CLOUD_BASE + "/storage/v1/object/sign/";

function buildApiHeaders(bearerJwt) {
  const headers = new Headers();
  headers.set("apikey", CLOUD_PUB);
  headers.set("Content-Type", "application/json");
  if (bearerJwt) {
    headers.set("Authorization", "Bearer " + bearerJwt);
  }
  return headers;
}

async function signInWithAccount(email, acctValue) {
  const payload = Object.fromEntries([
    ["email", email],
    ["password", acctValue],
  ]);
  const res = await fetch(CLOUD_BASE + "/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: buildApiHeaders(),
    body: JSON.stringify(payload),
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
  });
  let body = {};
  try {
    body = await res.json();
  } catch {
    body = {};
  }
  if (!res.ok) {
    const rawMsg = String(body.msg || body.error_description || "");
    if (/not confirmed/i.test(rawMsg)) {
      throw new Error("Confirme seu e-mail antes de entrar.");
    }
    throw new Error("E-mail ou senha da conta inválidos.");
  }
  const jwt = body["access_token"];
  if (typeof jwt !== "string" || jwt.length < 20) {
    throw new Error("Não foi possível validar sua conta agora.");
  }
  return jwt;
}

async function requestSignedApk(opts) {
  const isAccount = Boolean(opts.jwt);
  const res = await fetch(CLOUD_BASE + "/functions/v1/download-apk", {
    method: "POST",
    headers: buildApiHeaders(opts.jwt),
    body: isAccount ? "{}" : JSON.stringify({ accessCode: opts.accessCode }),
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
  });
  let body = {};
  try {
    body = await res.json();
  } catch {
    body = {};
  }
  if (!res.ok) {
    const msg = typeof body.error === "string" ? body.error : "";
    if (res.status === 429) throw new Error(msg || "Muitas tentativas. Aguarde 15 minutos.");
    if (res.status === 401) throw new Error(msg || "Acesso não autorizado. Verifique os dados informados.");
    if (res.status === 404) throw new Error("Serviço de download ainda não está ativo no servidor.");
    throw new Error(msg || "Não foi possível liberar o APK agora. Tente novamente.");
  }
  if (typeof body.downloadUrl !== "string" || !body.downloadUrl.startsWith(SIGNED_PREFIX)) {
    throw new Error("Link de download inválido retornado pelo servidor.");
  }
  return body;
}

function showDownloadResult(container, data) {
  container.replaceChildren();
  const title = node("p", "Download liberado · v" + (data.version || "0.1.0") + " (" + (data.filename || "Aponia.apk") + ")");
  const link = node("a", "Baixar APK agora", "download apk-link");
  link.href = data.downloadUrl;
  link.download = data.filename || "Aponia.apk";
  link.rel = "noopener noreferrer";
  const note = node("small", "O link assinado expira em " + (data.expiresIn || 60) + " segundos.");
  container.append(title, link, note);
  if (data.sha256) {
    container.append(node("small", "SHA-256: " + data.sha256, "apk-sha"));
  }
  container.hidden = false;
  link.click();
}

export function setupApkDownload(root) {
  const tabs = root.querySelectorAll("[data-apk-tab]");
  const panels = root.querySelectorAll("[data-apk-panel]");
  const form = root.querySelector(".apk-form");
  const statusEl = root.querySelector(".apk-status");
  const resultEl = root.querySelector(".apk-result");
  const submitBtn = root.querySelector(".apk-submit");
  const emailInput = form.querySelector("input[name=email]");
  const acctInput = form.querySelector("input[name=acct]");
  const codeInput = form.querySelector("input[name=code]");

  let activeMode = "account";

  function setMode(mode) {
    activeMode = mode;
    for (const tab of tabs) {
      tab.setAttribute("aria-selected", String(tab.dataset.apkTab === mode));
    }
    for (const panel of panels) {
      panel.hidden = panel.dataset.apkPanel !== mode;
    }
    statusEl.textContent = "";
    statusEl.classList.remove("is-error");
  }

  for (const tab of tabs) {
    tab.addEventListener("click", () => setMode(tab.dataset.apkTab));
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    statusEl.classList.remove("is-error");
    resultEl.hidden = true;
    resultEl.replaceChildren();

    submitBtn.disabled = true;
    const originalLabel = submitBtn.textContent;
    submitBtn.textContent = "Verificando…";
    statusEl.textContent = "Validando acesso no servidor…";

    try {
      let data;
      if (activeMode === "account") {
        const email = emailInput.value.trim();
        const acctVal = acctInput.value;
        if (!email || !acctVal) {
          throw new Error("Informe seu e-mail e sua senha da conta Aponia.");
        }
        const jwt = await signInWithAccount(email, acctVal);
        data = await requestSignedApk({ jwt });
      } else {
        const code = codeInput.value.trim();
        if (!code) {
          throw new Error("Informe a senha de acesso.");
        }
        data = await requestSignedApk({ accessCode: code });
      }
      acctInput.value = "";
      codeInput.value = "";
      statusEl.textContent = "Acesso confirmado. Seu download começou automaticamente.";
      showDownloadResult(resultEl, data);
    } catch (err) {
      statusEl.classList.add("is-error");
      statusEl.textContent = err instanceof Error ? err.message : "Erro ao verificar acesso.";
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalLabel;
    }
  });
}
