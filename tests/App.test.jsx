import { StrictMode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AxiosError } from "axios";
import App from "@/app/App";
import api from "@/shared/services/api";
import { getSessionToken, setSessionToken } from "@/shared/services/session";
import { reply, user } from "./helpers";

function mount(path = "/login") {
  return render(<StrictMode><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></StrictMode>);
}

const QR_FIXTURE = "data:image/png;base64,cXItZml4dHVyZQ==";

function adapterFor(currentUser = user(), { loginStatus = 200, meStatus = 200, missingToken = false, step = "mfa_verify", expiresIn = 300 } = {}) {
  api.defaults.adapter = async (config) => {
    if (config.url === "/health") return reply(config, { status: "ok" });
    if (config.url === "/api/v1/auth/login") return reply(config, missingToken ? {} : { mfa_token: "fixture-mfa", token_type: "bearer", next_step: step, expires_in: expiresIn }, loginStatus);
    if (config.url === "/api/v1/auth/mfa/setup") return reply(config, { qr_code: QR_FIXTURE });
    if (["/api/v1/auth/mfa/verify", "/api/v1/auth/mfa/activate"].includes(config.url)) {
      return reply(config, { access_token: "fixture-session", token_type: "bearer", expires_in: 1800 });
    }
    if (config.url === "/api/v1/auth/me") return reply(config, currentUser, meStatus);
    if (config.url === "/api/v1/viagens") return reply(config, []);
    if (config.url === "/api/v1/monitoramento/resumo") return reply(config, { consultado_em: "2026-11-24T10:00:00Z", viagens_total: 0, viagens_em_transito: 0, cargas_total: 0, cargas_monitoradas: 0, sessoes_ativas: 0, alertas_abertos: 0 });
    // Reject unhandled calls locally: never let a test call the real server.
    return reply(config, { detail: "Unhandled local mock" }, 404);
  };
}

function submit() {
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "tester@example.invalid" } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "fixture-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar na plataforma" }));
}

async function enterCode(button = "Verificar código") {
  const input = await screen.findByLabelText("Código de seis dígitos");
  fireEvent.change(input, { target: { value: "012345" } });
  fireEvent.click(screen.getByRole("button", { name: button }));
}

describe("login e navegação reais com HTTP mockado", () => {
  it.each(["ADMIN", "GESTOR", "OPERADOR", "CONSULTA"])("login %s alcança dashboard mantendo o papel", async (role) => {
    adapterFor(user(role)); mount(); submit();
    await enterCode();
    expect(await screen.findByRole("heading", { name: /Olá, Tester/ }, { timeout: 5000 })).toBeTruthy();
    expect(getSessionToken()).toBe("fixture-session");
    expect(screen.getByLabelText(/Perfil de acesso:/).textContent).toContain({ ADMIN: "Administrador", GESTOR: "Gestor", OPERADOR: "Operador", CONSULTA: "Consulta" }[role]);
    fireEvent.click(screen.getByRole("link", { name: "Viagens", exact: true }));
    expect(await screen.findByRole("heading", { name: "Viagens", exact: true, level: 1 }, { timeout: 5000 })).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Configurações", exact: true }));
    expect(await screen.findByRole("heading", { name: "Configurações", exact: true }, { timeout: 5000 })).toBeTruthy();
  }, 20000);

  it.each([
    ["senha inválida", user(), { loginStatus: 401 }, /E-mail ou senha incorretos/],
    ["falha no me", user(), { meStatus: 401 }, /API recusou a consulta do usuário/],
    ["perfil desconhecido", user("logistica"), {}, /Perfil de acesso não reconhecido/],
    ["inativo", user("GESTOR", { ativo: false }), {}, /conta está inativa/],
    ["token ausente", user(), { missingToken: true }, /desafio MFA válido/],
  ])("%s não armazena sessão nem acessa dashboard", async (_, currentUser, options, message) => {
    adapterFor(currentUser, options); mount(); submit();
    if (!options.loginStatus && !options.missingToken) await enterCode();
    expect((await screen.findByRole("alert")).textContent).toMatch(message);
    expect(getSessionToken()).toBeNull();
    expect(screen.queryByRole("heading", { name: /Olá, Tester/ })).toBeNull();
    expect(screen.getByLabelText("Senha").value).toBe("");
  });

  it("sem token redireciona rota protegida ao login", async () => {
    adapterFor(); mount("/dashboard");
    expect(await screen.findByRole("heading", { name: "Acesse sua conta" })).toBeTruthy();
  });

  it("reload revalida me e mantém dashboard, sem novo POST de login", async () => {
    const methods = [];
    adapterFor();
    const adapter = api.defaults.adapter;
    api.defaults.adapter = async (config) => { methods.push(config.url); return adapter(config); };
    setSessionToken("fixture-session"); mount("/dashboard");
    expect(await screen.findByRole("heading", { name: /Olá, Tester/ })).toBeTruthy();
    expect(methods).toContain("/api/v1/auth/me");
    expect(methods).not.toContain("/api/v1/auth/login");
  });

  it("aceita /me com perfil nulo sem abrir páginas nem conceder acesso", async () => {
    adapterFor(user(null, { perfil_id: null }));
    mount();
    submit();
    await enterCode();
    expect(await screen.findByRole("heading", { name: "Acesso não configurado" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /Olá, Tester/ })).toBeNull();
    expect(getSessionToken()).toBe("fixture-session");
    fireEvent.click(screen.getByRole("button", { name: "Sair da conta" }));
    expect(await screen.findByRole("heading", { name: "Acesse sua conta" })).toBeTruthy();
    expect(getSessionToken()).toBeNull();
  });

  it("sessão expirada no bootstrap limpa token e retorna ao login", async () => {
    adapterFor(user(), { meStatus: 401 });
    setSessionToken("fixture-session"); mount("/dashboard");
    expect(await screen.findByRole("heading", { name: "Acesse sua conta" })).toBeTruthy();
    expect(getSessionToken()).toBeNull();
  });

  it("rede indisponível no bootstrap permite retry sem mostrar conteúdo privado", async () => {
    api.defaults.adapter = async (config) => {
      if (config.url === "/health") return reply(config, {});
      throw new AxiosError("Network Error", "ERR_NETWORK", config);
    };
    setSessionToken("fixture-session"); mount("/dashboard");
    expect((await screen.findByRole("alert")).textContent).toMatch(/verificar a sessão/);
    expect(screen.queryByRole("heading", { name: /Olá, Tester/ })).toBeNull();
    expect(getSessionToken()).toBe("fixture-session");
    adapterFor();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("heading", { name: /Olá, Tester/ })).toBeTruthy();
  });

  it("evento auth:expired encerra a sessão já autenticada", async () => {
    adapterFor(); setSessionToken("fixture-session"); mount("/dashboard");
    await screen.findByRole("heading", { name: /Olá, Tester/ });
    act(() => window.dispatchEvent(new Event("auth:expired")));
    await waitFor(() => expect(getSessionToken()).toBeNull());
    expect(await screen.findByRole("heading", { name: "Acesse sua conta" })).toBeTruthy();
  });
});

describe("desafio obrigatório de MFA", () => {
  it("configura via QR da API e só grava o JWT após validar /me", async () => {
    adapterFor(user(), { step: "mfa_setup" });
    const adapter = api.defaults.adapter;
    let finishMe;
    const pendingMe = new Promise((resolve) => { finishMe = resolve; });
    const calls = vi.fn(async (config) => {
      if (config.url.endsWith("/me")) await pendingMe;
      return adapter(config);
    });
    api.defaults.adapter = calls;

    mount("/dashboard");
    await screen.findByRole("heading", { name: "Acesse sua conta" });
    submit();
    const image = await screen.findByRole("img", { name: /QR Code para configurar/ });
    expect(image.getAttribute("src")).toBe(QR_FIXTURE);
    expect(screen.getByRole("heading", { name: "Configure a autenticação de dois fatores" })).toBeTruthy();
    expect(screen.queryByLabelText("Senha")).toBeNull();
    expect(sessionStorage.length).toBe(0);
    expect(localStorage.length).toBe(0);
    expect(screen.queryByRole("heading", { name: /Olá, Tester/ })).toBeNull();

    const setup = calls.mock.calls.map(([config]) => config).find((config) => config.url.endsWith("/setup"));
    expect(setup.headers.get("Authorization")).toBe("Bearer fixture-mfa");
    expect(setup.data).toBeUndefined();

    await enterCode("Ativar autenticação");
    await waitFor(() => expect(calls.mock.calls.some(([config]) => config.url.endsWith("/me"))).toBe(true));
    const activation = calls.mock.calls.map(([config]) => config).find((config) => config.url.endsWith("/activate"));
    expect(activation.headers.get("Authorization")).toBe("Bearer fixture-mfa");
    expect(JSON.parse(activation.data)).toEqual({ codigo: "012345" });
    expect(getSessionToken()).toBeNull();
    expect(screen.queryByRole("heading", { name: /Olá, Tester/ })).toBeNull();

    finishMe();
    await screen.findByRole("heading", { name: /Olá, Tester/ });
    expect(getSessionToken()).toBe("fixture-session");
    expect(screen.queryByRole("img", { name: /QR Code para configurar/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Sair da conta" }));
    await screen.findByRole("heading", { name: "Acesse sua conta" });
    expect(getSessionToken()).toBeNull();
  });

  it("permite corrigir um código 401 na etapa de verificação", async () => {
    adapterFor();
    const adapter = api.defaults.adapter;
    let attempts = 0;
    api.defaults.adapter = async (config) => {
      if (config.url.endsWith("/verify") && ++attempts === 1) return reply(config, {}, 401);
      return adapter(config);
    };
    mount();
    submit();

    await screen.findByRole("heading", { name: "Verificação de segurança" });
    expect(screen.queryByRole("img", { name: /QR Code para configurar/ })).toBeNull();
    expect(getSessionToken()).toBeNull();
    await enterCode();
    expect((await screen.findByRole("alert")).textContent).toMatch(/Código inválido/);
    expect(getSessionToken()).toBeNull();

    await enterCode();
    await screen.findByRole("heading", { name: /Olá, Tester/ });
    expect(attempts).toBe(2);
  });

  it("refaz setup automaticamente quando ativação responde 409", async () => {
    adapterFor(user(), { step: "mfa_setup" });
    const adapter = api.defaults.adapter;
    let activations = 0;
    let setups = 0;
    api.defaults.adapter = async (config) => {
      if (config.url.endsWith("/setup")) setups += 1;
      if (config.url.endsWith("/activate") && ++activations === 1) return reply(config, {}, 409);
      return adapter(config);
    };
    mount();
    submit();
    await screen.findByRole("img", { name: /QR Code para configurar/ });
    await enterCode("Ativar autenticação");
    expect(await screen.findByText(/configuração foi reiniciada/)).toBeTruthy();
    expect(screen.getByRole("img", { name: /QR Code para configurar/ }).getAttribute("src")).toBe(QR_FIXTURE);
    expect(setups).toBe(2);
    expect(activations).toBe(1);
  });

  it("expira pelo prazo da API e retorna ao login", async () => {
    vi.useFakeTimers();
    try {
      adapterFor(user(), { expiresIn: 2 });
      mount();
      await act(async () => submit());
      expect(screen.getByRole("heading", { name: "Verificação de segurança" })).toBeTruthy();
      await act(async () => vi.advanceTimersByTimeAsync(2000));
      expect(screen.getByRole("alert").textContent).toMatch(/expirou/);
      expect(screen.getByLabelText("Senha").value).toBe("");
      expect(screen.queryByLabelText("Código de seis dígitos")).toBeNull();
      expect(getSessionToken()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("bloqueia novas tentativas pelo Retry-After e libera sem reenvio automático", async () => {
    vi.useFakeTimers();
    try {
      adapterFor();
      const adapter = api.defaults.adapter;
      const verify = vi.fn((config) => {
        throw new AxiosError("Rate limit", "ERR_BAD_REQUEST", config, {}, {
          status: 429, data: {}, headers: { "retry-after": "3" }, config,
        });
      });
      api.defaults.adapter = async (config) => config.url.endsWith("/verify") ? verify(config) : adapter(config);
      mount();
      await act(async () => submit());
      const input = screen.getByLabelText("Código de seis dígitos");
      fireEvent.change(input, { target: { value: "012345" } });
      await act(async () => fireEvent.submit(input.form));
      expect(screen.getByRole("alert").textContent).toMatch(/Excesso de tentativas/);
      expect(screen.getByRole("button", { name: "Verificar código" }).disabled).toBe(true);
      await act(async () => fireEvent.submit(input.form));
      expect(verify).toHaveBeenCalledTimes(1);
      await act(async () => vi.advanceTimersByTimeAsync(3000));
      expect(screen.getByRole("button", { name: "Verificar código" }).disabled).toBe(false);
      expect(verify).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(["setup", "verify", "me"])("descarta resposta tardia de %s após cancelar", async (stage) => {
    adapterFor(user(), { step: stage === "setup" ? "mfa_setup" : "mfa_verify" });
    const adapter = api.defaults.adapter;
    let finish;
    let signal;
    const calls = vi.fn(async (config) => {
      if (config.url.endsWith(`/${stage}`)) {
        signal = config.signal;
        await new Promise((resolve) => { finish = resolve; });
      }
      return adapter(config);
    });
    api.defaults.adapter = calls;
    mount();
    submit();
    if (stage !== "setup") await enterCode();
    await waitFor(() => expect(finish).toBeTypeOf("function"));

    const form = screen.getByRole("button", { name: "Voltar ao login" }).form;
    fireEvent.submit(form);
    expect(calls.mock.calls.filter(([config]) => config.url.endsWith(`/${stage}`))).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao login" }));
    expect(signal.aborted).toBe(true);
    await act(async () => finish());

    expect(screen.getByRole("heading", { name: "Acesse sua conta" })).toBeTruthy();
    expect(screen.getByLabelText("Senha").value).toBe("");
    expect(screen.queryByLabelText("Código de seis dígitos")).toBeNull();
    expect(screen.queryByRole("img", { name: /QR Code para configurar/ })).toBeNull();
    expect(getSessionToken()).toBeNull();
  });

  it("recusa resposta de login antiga contendo somente o JWT", async () => {
    adapterFor();
    const adapter = api.defaults.adapter;
    const calls = vi.fn(async (config) => config.url.endsWith("/login")
      ? reply(config, { access_token: "fixture-legacy" })
      : adapter(config));
    api.defaults.adapter = calls;
    mount();
    submit();
    expect((await screen.findByRole("alert")).textContent).toMatch(/desafio MFA válido/);
    expect(calls.mock.calls.some(([config]) => config.url.endsWith("/me"))).toBe(false);
    expect(getSessionToken()).toBeNull();
  });
});
