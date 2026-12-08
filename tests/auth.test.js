import { describe, expect, it, vi } from "vitest";
import { AxiosError } from "axios";
import api from "@/shared/services/api";
import { buscarUsuario, confirmarMfa, fazerLogin, loginErrorMessage, retryAfterDeadline } from "@/modules/auth/authService";
import { validateUser } from "@/modules/auth/authProfile";
import { canAccessRoute, capabilities } from "@/shared/services/capabilities";
import { getSessionToken, setSessionToken } from "@/shared/services/session";
import { reply, user } from "./helpers";

describe("contrato e papéis reais", () => {
  it.each(["ADMIN", "GESTOR", "OPERADOR", "CONSULTA"])("aceita %s sem traduzir para tipo de empresa", async (role) => {
    const calls = [];
    api.defaults.adapter = async (config) => {
      calls.push(config);
      return config.url.endsWith("/login")
        ? reply(config, { mfa_token: "fixture-mfa", token_type: "bearer", next_step: "mfa_verify", expires_in: 300 })
        : config.url.endsWith("/verify")
          ? reply(config, { access_token: "fixture-candidate", token_type: "bearer", expires_in: 1800 })
          : reply(config, user(role));
    };
    const challenge = await fazerLogin(" tester@example.invalid ", "fixture-password");
    const { accessToken: token } = await confirmarMfa(challenge.next_step, challenge.mfa_token, "012345");
    const identity = validateUser(await buscarUsuario(token));
    expect(identity.perfil).toBe(role);
    expect(identity.name).toBe("Tester local");
    expect(calls.map((c) => c.url)).toEqual(["/api/v1/auth/login", "/api/v1/auth/mfa/verify", "/api/v1/auth/me"]);
    expect(JSON.parse(calls[0].data)).toEqual({ email: "tester@example.invalid", senha: "fixture-password" });
    expect(calls[0].headers.has("Authorization")).toBe(false);
    expect(calls[1].headers.get("Authorization")).toBe("Bearer fixture-mfa");
    expect(JSON.parse(calls[1].data)).toEqual({ codigo: "012345" });
    expect(calls[2].headers.get("Authorization")).toBe("Bearer fixture-candidate");
    expect(getSessionToken()).toBeNull(); // Service returns validated data; UI owns storage.
  });

  it.each(["produtor", "logistica", "cliente", "GESTOR_ADMIN", "admin"])("rejeita perfil sem contrato %s", (role) => {
    expect(() => validateUser(user(role))).toThrow(/Perfil de acesso não reconhecido/);
  });

  it("preserva identidade e vínculos com perfil nulo sem conceder permissões", () => {
    const companies = [{ id: "company-1", tipo: "TRANSPORTADORA", ativo: true }];
    const identity = validateUser(user(null, { perfil_id: null, empresas: companies }));
    expect(identity.perfil).toBeNull();
    expect(identity.perfil_id).toBeNull();
    expect(identity.empresas).toBe(companies);
    expect(capabilities(identity).admin).toBe(false);
    expect(capabilities(identity).operate).toBe(false);
    expect(canAccessRoute(identity, "/dashboard")).toBe(false);
  });

  it.each([false, "true", 1, undefined])( "exige ativo booleano true (%s)", (ativo) => {
    expect(() => validateUser(user("GESTOR", { ativo }))).toThrow(/inativa/);
  });

  it("não consulta /me quando o token está ausente", async () => {
    const adapter = vi.fn(async (config) => reply(config, { token_type: "bearer" }));
    api.defaults.adapter = adapter;
    await expect(fazerLogin("tester@example.invalid", "fixture-password")).rejects.toThrow(/desafio MFA válido/);
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it("separa credenciais inválidas de token recusado por /me", async () => {
    api.defaults.adapter = async (config) => reply(config, {}, 401);
    const loginError = await fazerLogin("tester@example.invalid", "fixture-password").catch((e) => e);
    expect(loginErrorMessage(loginError, "login")).toBe("E-mail ou senha incorretos.");
    const meError = await buscarUsuario("fixture-candidate").catch((e) => e);
    expect(loginErrorMessage(meError, "usuario")).toMatch(/API recusou a consulta do usuário/);
  });

  it("distingue falha de conexão de senha incorreta", async () => {
    api.defaults.adapter = async (config) => { throw new AxiosError("Network Error", "ERR_NETWORK", config); };
    const error = await fazerLogin("tester@example.invalid", "fixture-password").catch((e) => e);
    expect(loginErrorMessage(error)).toMatch(/conectar à API/);
    expect(getSessionToken()).toBeNull();
  });

  it("interpreta Retry-After em segundos ou como data HTTP", () => {
    const now = Date.parse("Thu, 03 Dec 2026 23:00:00 GMT");
    expect(retryAfterDeadline({ "retry-after": "15" }, now)).toBe(now + 15_000);
    expect(retryAfterDeadline({ "retry-after": "Thu, 03 Dec 2026 23:00:30 GMT" }, now)).toBe(now + 30_000);
    expect(retryAfterDeadline({}, now)).toBe(now + 60_000);
  });

  it("usa os detalhes de campo informados em respostas 422", () => {
    expect(loginErrorMessage({
      response: { status: 422, data: { detail: [{ loc: ["body", "codigo"], msg: "Formato inválido" }] } },
    }, "mfa")).toBe("body.codigo: Formato inválido");
  });

  it("preserva host HTTPS e exatamente um prefixo API", () => {
    expect(api.defaults.baseURL).toBe("https://chico-sense-back.onrender.com");
    expect(api.getUri({ url: "/api/v1/auth/login" })).toBe("https://chico-sense-back.onrender.com/api/v1/auth/login");
  });
});

describe("sessão e concorrência HTTP", () => {
  it.each(["/health", "/api/v1/auth/login"])("não envia Bearer nem expira sessão em rota pública %s", async (path) => {
    setSessionToken("fixture-session");
    const expired = vi.fn();
    window.addEventListener("auth:expired", expired);
    api.defaults.adapter = async (config) => {
      expect(config.headers.has("Authorization")).toBe(false);
      return reply(config, {}, 401);
    };
    await api.get(path, { headers: { Authorization: "Bearer fixture-unwanted" } }).catch(() => {});
    expect(getSessionToken()).toBe("fixture-session");
    expect(expired).not.toHaveBeenCalled();
    window.removeEventListener("auth:expired", expired);
  });

  it("duas rejeições 401 da sessão atual geram uma única expiração", async () => {
    setSessionToken("fixture-session");
    const expired = vi.fn();
    window.addEventListener("auth:expired", expired);
    api.defaults.adapter = async (config) => reply(config, {}, 401);
    await Promise.allSettled([api.get("/api/v1/viagens"), api.get("/api/v1/cargas/fixture")]);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(getSessionToken()).toBeNull();
    window.removeEventListener("auth:expired", expired);
  });

  it("401 tardio de token antigo não encerra login novo", async () => {
    setSessionToken("fixture-old");
    let rejectOld;
    let configOld;
    let started;
    const ready = new Promise((resolve) => { started = resolve; });
    api.defaults.adapter = (config) => new Promise((_, reject) => {
      configOld = config; rejectOld = reject; started();
    });
    const pending = api.get("/api/v1/viagens").catch((e) => e);
    await ready;
    setSessionToken("fixture-new");
    rejectOld(new AxiosError("Expired", "ERR_BAD_REQUEST", configOld, {}, { status: 401, data: {}, config: configOld }));
    await pending;
    expect(getSessionToken()).toBe("fixture-new");
  });

  it("401 de token candidato no /me não invalida outra sessão", async () => {
    setSessionToken("fixture-existing");
    api.defaults.adapter = async (config) => reply(config, {}, 401);
    await buscarUsuario("fixture-candidate").catch(() => {});
    expect(getSessionToken()).toBe("fixture-existing");
  });
});

it("envia o token do MFA e isola suas respostas 401 da sessão", async () => {
  setSessionToken("fixture-session");
  api.defaults.adapter = async (config) => {
    expect(config.headers.get("Authorization")).toBe("Bearer fixture-mfa");
    return reply(config, {}, 401);
  };
  await expect(confirmarMfa("mfa_verify", "fixture-mfa", "012345")).rejects.toMatchObject({ response: { status: 401 } });
  expect(getSessionToken()).toBe("fixture-session");

  api.defaults.adapter = async (config) => reply(config, {}, 401);
  await expect(confirmarMfa("mfa_verify", "fixture-session", "012345")).rejects.toMatchObject({ response: { status: 401 } });
  expect(getSessionToken()).toBe("fixture-session");
});
