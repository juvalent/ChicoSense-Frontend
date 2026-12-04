import api from "@/shared/services/api";

export async function fazerLogin(email, senha, signal) {
  const { data } = await api.post("/api/v1/auth/login", { email: email.trim(), senha }, { signal });
  if (
    typeof data?.mfa_token !== "string" || !data.mfa_token.trim() ||
    typeof data.token_type !== "string" || data.token_type.toLowerCase() !== "bearer" ||
    !["mfa_setup", "mfa_verify"].includes(data.next_step) ||
    !Number.isFinite(data.expires_in) || data.expires_in <= 0
  ) {
    throw new Error("A API não retornou um desafio MFA válido. Tente entrar novamente.");
  }

  return data;
}

function mfaConfig(token, signal) {
  return { signal, headers: { Authorization: `Bearer ${token}` } };
}

export async function iniciarMfa(token, signal) {
  const { data } = await api.post("/api/v1/auth/mfa/setup", undefined, mfaConfig(token, signal));
  if (typeof data?.qr_code !== "string" || !data.qr_code.startsWith("data:image/png;base64,")) {
    throw new Error("Não foi possível carregar o QR Code. Tente novamente.");
  }

  return data.qr_code;
}

export async function confirmarMfa(step, token, codigo, signal) {
  const endpoint = step === "mfa_setup" ? "activate" : "verify";
  const { data } = await api.post(`/api/v1/auth/mfa/${endpoint}`, { codigo }, mfaConfig(token, signal));
  if (
    typeof data?.access_token !== "string" || !data.access_token.trim() || data.access_token === token ||
    typeof data.token_type !== "string" || data.token_type.toLowerCase() !== "bearer" ||
    !Number.isFinite(data.expires_in) || data.expires_in <= 0
  ) {
    throw new Error("A API não retornou um token de acesso válido.");
  }

  return data.access_token;
}

export async function buscarUsuario(token, signal) {
  const response = await api.get("/api/v1/auth/me", mfaConfig(token, signal));
  return response.data;
}

export function loginErrorMessage(error, stage) {
  const status = error?.response?.status;
  if (status === 401) {
    if (stage === "login") return "E-mail ou senha incorretos.";
    if (stage === "usuario") return "A API recusou a consulta do usuário. Entre novamente.";
    if (stage === "setup") return "Desafio inválido ou expirado. Tente novamente ou volte ao login.";
    return "Código inválido, expirado ou já utilizado, ou desafio inválido. Tente novamente ou volte ao login.";
  }
  if (status === 403) return "Seu usuário não tem permissão para acessar.";
  if (status === 404) return "O serviço de autenticação não foi encontrado.";
  if (status === 409) return "A configuração do MFA ainda não foi iniciada. Inicie a configuração novamente.";
  if (status === 422) {
    const details = error.response?.data?.detail;
    if (Array.isArray(details) && details.length) {
      return details.map((item) => {
        const field = Array.isArray(item.loc) ? item.loc.join(".") : "";
        return [field, item.msg || "Valor inválido"].filter(Boolean).join(": ");
      }).join("; ");
    }
    return "Verifique os dados informados.";
  }
  if (status === 429) return "Excesso de tentativas. Aguarde antes de tentar novamente.";
  if (status === 503) return "Serviço de autenticação temporariamente indisponível. Se persistir, entre em contato com o suporte.";
  if (error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT") {
    return "O servidor demorou muito para responder. Tente novamente.";
  }
  if (error?.isAxiosError) {
    return status
      ? "Não foi possível concluir a autenticação. Tente novamente."
      : "Não foi possível conectar à API. Verifique a conexão e a configuração de CORS.";
  }
  return error?.message || "Não foi possível concluir a autenticação. Tente novamente.";
}

export function retryAfterDeadline(headers, now = Date.now()) {
  const value = headers?.get?.("Retry-After") ?? headers?.["retry-after"];
  if (value && /^[0-9]+$/.test(String(value).trim())) {
    const seconds = Number(value);
    if (Number.isFinite(seconds)) return now + seconds * 1000;
  }
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(now, date) : now + 60_000;
}
