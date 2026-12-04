import { useEffect, useRef, useState } from "react";
import {
  buscarUsuario, confirmarMfa, fazerLogin, iniciarMfa, loginErrorMessage, retryAfterDeadline,
} from "../../services/authService";
import { validateUser } from "../../services/authProfile";
import { clearSessionToken, setSessionToken } from "../../services/session";

const EXPIRED = "A etapa de autenticação expirou. Entre novamente.";
export const TOTP_PATTERN = /^[0-9]{6}$/;

export default function useLoginMfa(onContinue) {
  const request = useRef(null);
  const blockedUntil = useRef(0);
  const [blocked, setBlocked] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [qrCode, setQrCode] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function cancel(message = "") {
    request.current?.abort();
    request.current = null;
    setChallenge(null);
    setQrCode("");
    setCode("");
    setLoading(false);
    setError(message);
  }

  useEffect(() => () => request.current?.abort(), []);

  const expiresAt = challenge?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const timeout = setTimeout(() => cancel(EXPIRED), Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timeout);
  }, [expiresAt]);

  useEffect(() => {
    if (!blocked) return;
    const timeout = setTimeout(() => setBlocked(false), Math.max(0, blockedUntil.current - Date.now()));
    return () => clearTimeout(timeout);
  }, [blocked]);

  async function submit({ email, password, clearPassword }) {
    if (request.current || Date.now() < blockedUntil.current) return;

    let current = challenge;
    function isCurrent() {
      if (controller.signal.aborted) return false;
      if (current && Date.now() >= current.expiresAt) {
        cancel(EXPIRED);
        return false;
      }
      return true;
    }

    const controller = new AbortController();
    if (!isCurrent()) return;
    request.current = controller;
    const { signal } = controller;

    let stage = current ? "mfa" : "login";
    setError("");
    setLoading(true);

    try {
      if (!current) {
        clearSessionToken();
        const data = await fazerLogin(email, password, signal);
        if (!isCurrent()) return;
        clearPassword();
        current = {
          token: data.mfa_token,
          step: data.next_step,
          expiresAt: Date.now() + data.expires_in * 1000,
        };
        setChallenge(current);
        if (current.step === "mfa_verify") return;
      }

      if (current.step === "mfa_setup" && !qrCode) {
        stage = "setup";
        const image = await iniciarMfa(current.token, signal);
        if (isCurrent()) setQrCode(image);
        return;
      }

      if (!TOTP_PATTERN.test(code)) {
        setError("Digite o código de seis dígitos do aplicativo autenticador.");
        return;
      }

      const token = await confirmarMfa(current.step, current.token, code, signal);
      if (!isCurrent()) return;
      setCode("");
      setQrCode("");
      stage = "usuario";
      const identity = await buscarUsuario(token, signal);
      if (!isCurrent()) return;
      const user = validateUser(identity);
      setSessionToken(token);
      onContinue(user);
      cancel();
    } catch (err) {
      if (!isCurrent()) return;
      if (err.response?.status === 429) {
        blockedUntil.current = retryAfterDeadline(err.response.headers);
        setBlocked(Date.now() < blockedUntil.current);
      }
      const message = loginErrorMessage(err, stage);
      if (stage === "setup" && err.response?.status === 401) {
        cancel("O desafio expirou ou não é mais válido. Entre novamente.");
        return;
      }
      if (err.response?.status === 409 && stage === "mfa" && current?.step === "mfa_setup") {
        try {
          const image = await iniciarMfa(current.token, signal);
          if (!isCurrent()) return;
          setQrCode(image);
          setCode("");
          setError("A configuração foi reiniciada. Escaneie o QR Code e informe o código atual.");
        } catch (setupError) {
          if (!isCurrent()) return;
          if (setupError.response?.status === 401) {
            cancel("O desafio expirou ou não é mais válido. Entre novamente.");
            return;
          }
          setError(loginErrorMessage(setupError, "setup"));
        }
        return;
      }
      if (stage === "usuario") {
        clearSessionToken();
        cancel(message);
      } else {
        setError(message);
      }
    } finally {
      if (request.current === controller && !signal.aborted) {
        if (stage === "login") clearPassword();
        request.current = null;
        setLoading(false);
      }
    }
  }

  return { challenge, qrCode, code, setCode, loading, error, blocked, submit, cancel };
}
