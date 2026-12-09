import { StrictMode } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AxiosError } from "axios";
import App from "@/app/App";
import Login from "@/modules/auth/pages/Login";
import api from "@/shared/services/api";
import { getSessionToken } from "@/shared/services/session";
import { reply, user } from "./helpers";

const QR = "data:image/png;base64,Y29kZQ==";
const batchId = "b011173a-5084-4aa1-abea-a09a871cf079";
const codes = Array.from({ length: 10 }, (_, index) => "Ab_cD-12345678901234" + String(index).padStart(2, "0"));
const batch = { recovery_batch_id: batchId, recovery_codes: codes };
const finalToken = { access_token: "final-token", expires_in: 1800, token_type: "bearer" };
const challenge = (step = "mfa_verify", token = "password-challenge", expires = 300) =>
  ({ mfa_token: token, expires_in: expires, token_type: "bearer", next_step: step });

const button = (name) => screen.getByRole("button", { name });
const click = (name) => fireEvent.click(button(name));
const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const sent = (request) => JSON.parse(request.data);
const authorization = (request) => request.headers.get("Authorization");
const warning = () => new Event("beforeunload", { cancelable: true });

function mockApi(overrides = {}) {
  const handlers = {
    "/login": (r) => reply(r, challenge()),
    "/mfa/setup": (r) => reply(r, { qr_code: QR }),
    "/mfa/activate": (r) => reply(r, { ...finalToken, ...batch }),
    "/mfa/recovery": (r) => reply(r, challenge("mfa_setup", "re-enrollment-challenge")),
    "/mfa/recovery-codes": (r) => reply(r, batch),
    "/mfa/recovery-codes/ack": (r) => reply(r, undefined, 204),
    "/mfa/verify": (r) => reply(r, finalToken),
    "/me": (r) => reply(r, user("ADMIN")),
    ...overrides,
  };
  const calls = vi.fn(async (request) => {
    const handler = handlers[request.url.replace(/^\/api\/v1\/auth/, "")];
    if (handler) return handler(request);
    return reply(request, {});
  });
  api.defaults.adapter = calls;
  return (endpoint) => calls.mock.calls.map(([r]) => r).filter((r) => r.url === "/api/v1/auth" + endpoint);
}

function enterPassword() {
  fill("E-mail", "tester@example.invalid");
  fill("Senha", "fixture-password");
  click("Entrar na plataforma");
}

async function useTotp(action, value = "012345") {
  await screen.findByLabelText("Código de seis dígitos");
  fill("Código de seis dígitos", value);
  click(action);
}

async function showBatch() {
  return screen.findByRole("region", { name: "Códigos de recuperação" });
}

describe("recuperação de MFA no frontend", () => {
  it("mostra os dez códigos, copia e baixa o texto sob demanda, e confirma antes de abrir a sessão", async () => {
    const calls = mockApi({ "/login": (r) => reply(r, challenge("mfa_setup")) });
    const onContinue = vi.fn();
    render(<StrictMode><Login onContinue={onContinue} /></StrictMode>);
    enterPassword();
    await useTotp("Ativar autenticação");
    const panel = await showBatch();
    expect(within(panel).getAllByRole("listitem").map((item) => item.textContent)).toEqual(codes);
    expect(within(panel).getByText(/uma única vez/)).toBeTruthy();
    expect(button("Confirmar armazenamento").disabled).toBe(true);
    expect(calls("/mfa/recovery-codes/ack")).toHaveLength(0);
    expect(calls("/me")).toHaveLength(0);
    expect(sessionStorage.length).toBe(0);
    expect(localStorage.length).toBe(0);
    expect(window.dispatchEvent(warning())).toBe(false);

    const clipboard = vi.fn().mockResolvedValue(undefined);
    const browserNavigator = vi.spyOn(window, "navigator", "get").mockReturnValue({ clipboard: { writeText: clipboard } });
    const anchor = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () {
      expect(this.download).toBe("chicosense-codigos-de-recuperacao.txt");
      expect(this.href).toBe("blob:https://fixture.invalid/download");
    });
    const exportFile = vi.fn(() => "blob:https://fixture.invalid/download");
    const revoke = vi.fn();
    class DownloadURL extends URL {}
    DownloadURL.createObjectURL = exportFile;
    DownloadURL.revokeObjectURL = revoke;
    vi.stubGlobal("URL", DownloadURL);
    try {
      click("Copiar códigos");
      await screen.findByText("Códigos copiados.");
      expect(clipboard).toHaveBeenCalledWith(codes.join("\n") + "\n");
      click("Baixar arquivo .txt");
      expect(anchor).toHaveBeenCalledOnce();
      const file = exportFile.mock.calls[0][0];
      expect(file.type).toBe("text/plain;charset=utf-8");
      expect(await file.text()).toBe(codes.join("\n") + "\n");
    } finally {
      vi.unstubAllGlobals();
      browserNavigator.mockRestore();
    }

    fireEvent.click(screen.getByLabelText("Guardei os códigos em local seguro"));
    click("Confirmar armazenamento");
    await waitFor(() => expect(onContinue).toHaveBeenCalledOnce());
    expect(authorization(calls("/mfa/recovery-codes/ack")[0])).toBe("Bearer final-token");
    expect(sent(calls("/mfa/recovery-codes/ack")[0])).toEqual({ recovery_batch_id: batchId });
    expect(authorization(calls("/me")[0])).toBe("Bearer final-token");
    expect(getSessionToken()).toBe("final-token");
    expect(screen.queryByRole("region", { name: "Códigos de recuperação" })).toBeNull();
    expect(window.dispatchEvent(warning())).toBe(true);
    expect(JSON.stringify(console.error.mock.calls)).not.toContain(codes[0]);
    expect(JSON.stringify(sessionStorage)).not.toContain(codes[0]);
    expect(localStorage.length).toBe(0);
  });

  it("recupera por código salvo, reinscreve com o novo desafio e protege o dashboard até confirmar o lote", async () => {
    const calls = mockApi();
    render(<MemoryRouter initialEntries={["/dashboard"]}><App /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Acesse sua conta" });
    enterPassword();
    await screen.findByRole("heading", { name: "Verificação de segurança" });
    click("Não tenho acesso ao autenticador");
    fill("Código de recuperação", " " + codes[0] + " ");
    click("Recuperar acesso");
    expect(await screen.findByRole("heading", { name: "Configure seu novo autenticador" })).toBeTruthy();
    expect((await screen.findByRole("img", { name: /QR Code/ })).getAttribute("src")).toBe(QR);
    expect(authorization(calls("/mfa/recovery")[0])).toBe("Bearer password-challenge");
    expect(sent(calls("/mfa/recovery")[0])).toEqual({ codigo: codes[0] });
    expect(authorization(calls("/mfa/setup")[0])).toBe("Bearer re-enrollment-challenge");
    expect(getSessionToken()).toBeNull();
    expect(calls("/me")).toHaveLength(0);
    await useTotp("Ativar autenticação");
    await showBatch();
    expect(authorization(calls("/mfa/activate")[0])).toBe("Bearer re-enrollment-challenge");
    expect(screen.queryByRole("heading", { name: /Olá, Tester/ })).toBeNull();
    expect(getSessionToken()).toBeNull();
    fireEvent.click(screen.getByLabelText("Guardei os códigos em local seguro"));
    click("Confirmar armazenamento");
    await waitFor(() => expect(getSessionToken()).toBe("final-token"));
  });

  it("mantém o lote visível no erro de rede e repete a confirmação do mesmo lote", async () => {
    let attempts = 0;
    const calls = mockApi({
      "/login": (r) => reply(r, challenge("mfa_setup")),
      "/mfa/recovery-codes/ack": (r) => {
        if (++attempts === 1) throw new AxiosError("Network Error", "ERR_NETWORK", r);
        return reply(r, undefined, 204);
      },
    });
    const onContinue = vi.fn();
    render(<Login onContinue={onContinue} />);
    enterPassword();
    await useTotp("Ativar autenticação");
    await showBatch();
    fireEvent.click(screen.getByLabelText("Guardei os códigos em local seguro"));
    click("Confirmar armazenamento");
    expect((await screen.findByRole("alert")).textContent).toMatch(/códigos continuam nesta tela/);
    expect(getSessionToken()).toBeNull();
    expect(screen.getByText(codes[9])).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Voltar ao login" })).toBeNull();
    click("Confirmar armazenamento");
    await waitFor(() => expect(onContinue).toHaveBeenCalledOnce());
    expect(calls("/mfa/recovery-codes/ack").map(sent)).toEqual([
      { recovery_batch_id: batchId }, { recovery_batch_id: batchId },
    ]);
  });

  it("após recarregar, volta à senha e gera outro lote com TOTP antes de confirmar com o JWT", async () => {
    let enrollment = true;
    const replacementId = "d064efbc-4658-4461-bcc1-b2b5e3188261";
    const replacement = { recovery_batch_id: replacementId, recovery_codes: codes.map((code) => "F" + code.slice(1)) };
    const calls = mockApi({
      "/login": (r) => reply(r, challenge(enrollment ? "mfa_setup" : "mfa_verify")),
      "/mfa/recovery-codes": (r) => reply(r, replacement),
    });
    const onContinue = vi.fn();
    const view = render(<Login onContinue={onContinue} />);
    enterPassword();
    await useTotp("Ativar autenticação");
    await showBatch();
    expect(window.dispatchEvent(warning())).toBe(false);
    view.unmount();

    enrollment = false;
    render(<Login onContinue={onContinue} />);
    expect(screen.queryByText(codes[0])).toBeNull();
    expect(getSessionToken()).toBeNull();
    enterPassword();
    await screen.findByRole("heading", { name: "Verificação de segurança" });
    click("Gerar novos códigos de recuperação");
    await useTotp("Gerar novos códigos");
    await showBatch();
    expect(screen.getByText(replacement.recovery_codes[0])).toBeTruthy();
    expect(screen.queryByText(codes[0])).toBeNull();
    expect(authorization(calls("/mfa/recovery-codes")[0])).toBe("Bearer password-challenge");
    expect(sent(calls("/mfa/recovery-codes")[0])).toEqual({ codigo: "012345" });
    expect(calls("/mfa/verify")).toHaveLength(0);
    expect(calls("/mfa/recovery-codes/ack")).toHaveLength(0);
    fireEvent.click(screen.getByLabelText("Guardei os códigos em local seguro"));
    await useTotp("Verificar e confirmar armazenamento", "123456");
    await waitFor(() => expect(onContinue).toHaveBeenCalledOnce());
    expect(sent(calls("/mfa/verify")[0])).toEqual({ codigo: "123456" });
    expect(authorization(calls("/mfa/recovery-codes/ack")[0])).toBe("Bearer final-token");
    expect(sent(calls("/mfa/recovery-codes/ack")[0])).toEqual({ recovery_batch_id: replacementId });
  });

  it.each([401, 422, 503, 429])("trata HTTP %s na recuperação sem exibir detalhes sensíveis", async (status) => {
    mockApi({
      "/mfa/recovery": (r) => {
        try {
          return reply(r, { detail: [{ msg: codes[0] }] }, status);
        } catch (error) {
          error.response.headers["retry-after"] = "30";
          throw error;
        }
      },
    });
    render(<Login onContinue={vi.fn()} />);
    enterPassword();
    await screen.findByRole("heading", { name: "Verificação de segurança" });
    click("Não tenho acesso ao autenticador");
    fill("Código de recuperação", codes[0]);
    click("Recuperar acesso");
    const alert = (await screen.findByRole("alert")).textContent;
    expect(alert).toMatch({
      401: /inválido ou já utilizado, ou desafio expirado/,
      422: /Verifique os dados/,
      503: /temporariamente indisponível/,
      429: /Excesso de tentativas/,
    }[status]);
    expect(alert).not.toContain(codes[0]);
    expect(getSessionToken()).toBeNull();
    if (status === 429) expect(button("Recuperar acesso").disabled).toBe(true);
  });

  it("avisa sobre novo código quando o desafio de reinscrição é expirado ou recusado", async () => {
    mockApi({ "/mfa/setup": (r) => reply(r, {}, 401) });
    render(<Login onContinue={vi.fn()} />);
    enterPassword();
    await screen.findByRole("heading", { name: "Verificação de segurança" });
    click("Não tenho acesso ao autenticador");
    fill("Código de recuperação", codes[0]);
    click("Recuperar acesso");
    expect((await screen.findByRole("alert")).textContent).toMatch(/reinscrição expirou.*outro código/);
    expect(screen.getByLabelText("Senha")).toBeTruthy();
    expect(getSessionToken()).toBeNull();
  });

  it.each([401, 409])("trata HTTP %s ao confirmar armazenamento", async (status) => {
    mockApi({
      "/login": (r) => reply(r, challenge("mfa_setup")),
      "/mfa/recovery-codes/ack": (r) => reply(r, {}, status),
    });
    render(<Login onContinue={vi.fn()} />);
    enterPassword();
    await useTotp("Ativar autenticação");
    await showBatch();
    fireEvent.click(screen.getByLabelText("Guardei os códigos em local seguro"));
    click("Confirmar armazenamento");
    expect((await screen.findByRole("alert")).textContent).toMatch(status === 401 ? /Entre novamente/ : /lote foi substituído/);
    expect(getSessionToken()).toBeNull();
    if (status === 401) {
      expect(screen.getByText(codes[0])).toBeTruthy();
      expect(screen.getByLabelText("E-mail").readOnly).toBe(true);
    } else {
      expect(screen.queryByText(codes[0])).toBeNull();
      click("Voltar ao login");
      expect(screen.getByLabelText("Senha")).toBeTruthy();
    }
  });

  it("aceita o lote retornado por uma ativação em andamento depois do prazo local", async () => {
    const now = vi.spyOn(Date, "now");
    const start = Date.now();
    let complete;
    const activation = new Promise((resolve) => { complete = resolve; });
    const calls = mockApi({
      "/login": (r) => reply(r, challenge("mfa_setup")),
      "/mfa/activate": async (r) => {
        await activation;
        return reply(r, { ...finalToken, ...batch });
      },
    });
    render(<Login onContinue={vi.fn()} />);
    enterPassword();
    await useTotp("Ativar autenticação");
    await waitFor(() => expect(calls("/mfa/activate")).toHaveLength(1));
    expect(window.dispatchEvent(warning())).toBe(false);
    now.mockReturnValue(start + 301_000);
    await act(async () => complete());
    expect(await showBatch()).toBeTruthy();
  });
});
