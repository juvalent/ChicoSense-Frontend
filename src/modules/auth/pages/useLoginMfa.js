import { useEffect, useRef, useState } from "react";
import {
  buscarUsuario, confirmarArmazenamento, confirmarMfa, fazerLogin, gerarCodigosRecuperacao,
  iniciarMfa, loginErrorMessage, recuperarMfa, RECOVERY_CODE_PATTERN, retryAfterDeadline,
} from "../authService";
import { validateUser } from "../authProfile";
import { clearSessionToken, setSessionToken } from "@/shared/services/session";

const EXPIRED = "A etapa de autenticação expirou. Entre novamente.";
const REENROLL_EXPIRED = "A reinscrição expirou. Entre novamente e use outro código de recuperação ainda válido.";
const BATCH_REAUTH = "Entre novamente para confirmar o armazenamento. Os códigos continuam nesta tela.";
const TOTP_PATTERN = /^[0-9]{6}$/;

function readStep(data, recovering = false) {
  return { token: data.mfa_token, step: data.next_step, expiresAt: Date.now() + data.expires_in * 1000, recovering };
}

export default function useLoginMfa(onContinue) {
  const request = useRef(null);
  const blockedUntil = useRef(0);
  const [blocked, setBlocked] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [mode, setMode] = useState("totp");
  const [batch, setBatch] = useState(null);
  const [storageConfirmed, setStorageConfirmed] = useState(false);
  const [qrCode, setQrCode] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const oneTimeAction = loading && (mode !== "totp" || (challenge?.step === "mfa_setup" && Boolean(qrCode)));

  function resetChallenge(message = "") {
    setChallenge(null);
    setQrCode("");
    setCode("");
    setMode("totp");
    setError(message);
  }

  function cancel() {
    if (oneTimeAction || (batch && !batch.invalid)) return;
    request.current?.abort();
    request.current = null;
    setLoading(false);
    setBatch(null);
    setStorageConfirmed(false);
    resetChallenge(challenge?.recovering
      ? "A reinscrição foi interrompida. Entre novamente e use outro código de recuperação ainda válido."
      : "");
  }

  function changeMode(next) {
    if (request.current) return;
    setMode(next);
    setCode("");
    setError("");
  }

  useEffect(() => () => request.current?.abort(), []);

  const expiresAt = challenge?.expiresAt;
  const expiryMessage = batch ? BATCH_REAUTH : challenge?.recovering ? REENROLL_EXPIRED : EXPIRED;
  useEffect(() => {
    // Let a request already accepted by the server return its one-time codes.
    if (!expiresAt || loading) return;
    const timeout = setTimeout(() => resetChallenge(expiryMessage), Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timeout);
  }, [expiresAt, expiryMessage, loading]);

  useEffect(() => {
    if ((!batch || batch.invalid) && !oneTimeAction) return;
    function warnBeforeLeaving(event) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [batch, oneTimeAction]);

  useEffect(() => {
    if (!blocked) return;
    const timeout = setTimeout(() => setBlocked(false), Math.max(0, blockedUntil.current - Date.now()));
    return () => clearTimeout(timeout);
  }, [blocked]);

  async function submit({ email, password, clearPassword }) {
    if (request.current || Date.now() < blockedUntil.current || (batch && (!storageConfirmed || batch.invalid))) return;

    let current = challenge;
    if (current && !batch?.accessToken && Date.now() >= current.expiresAt) {
      resetChallenge(expiryMessage);
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    let stage = "login";
    setError("");
    setLoading(true);

    async function loadQr(token) {
      const image = await iniciarMfa(token, signal);
      if (!signal.aborted) setQrCode(image);
    }

    async function finishLogin(token) {
      if (batch) {
        stage = "ack";
        await confirmarArmazenamento(token, batch.id, signal);
        if (signal.aborted) return;
      }
      stage = "usuario";
      const identity = await buscarUsuario(token, signal);
      if (signal.aborted) return;
      const user = validateUser(identity);
      setSessionToken(token);
      setBatch(null);
      setStorageConfirmed(false);
      resetChallenge();
      onContinue(user);
    }

    try {
      if (batch?.accessToken) {
        await finishLogin(batch.accessToken);
        return;
      }

      if (!current) {
        clearSessionToken();
        const data = await fazerLogin(email, password, signal);
        if (signal.aborted) return;
        clearPassword();
        current = readStep(data);
        if (batch && current.step !== "mfa_verify") {
          setBatch({ ...batch, invalid: true });
          setError("O autenticador precisa ser configurado de novo. Volte ao login para iniciar a configuração e receber outro lote.");
          return;
        }
        setChallenge(current);
        if (current.step === "mfa_verify") return;
      }

      if (mode === "recover") {
        stage = "recovery";
        const recoveryCode = code.trim();
        if (!RECOVERY_CODE_PATTERN.test(recoveryCode)) {
          setError("Informe os 22 caracteres do código de recuperação.");
          return;
        }
        const data = await recuperarMfa(current.token, recoveryCode, signal);
        if (signal.aborted) return;
        clearSessionToken();
        current = readStep(data, true);
        setChallenge(current);
        setCode("");
        setMode("totp");
        setQrCode("");
        stage = "setup";
        await loadQr(current.token);
        return;
      }

      if (current.step === "mfa_setup" && !qrCode) {
        stage = "setup";
        await loadQr(current.token);
        return;
      }

      if (!TOTP_PATTERN.test(code)) {
        setError("Digite o código de seis dígitos do aplicativo autenticador.");
        return;
      }

      if (mode === "rotate") {
        stage = "rotate";
        const newBatch = await gerarCodigosRecuperacao(current.token, code, signal);
        if (signal.aborted) return;
        setBatch(newBatch);
        setCode("");
        setMode("totp");
        return;
      }

      stage = current.step === "mfa_setup" ? "activate" : "mfa";
      const result = await confirmarMfa(current.step, current.token, code, signal);
      if (signal.aborted) return;
      setCode("");
      setQrCode("");
      if (current.recovering && !result.batch) {
        resetChallenge("A API não retornou os novos códigos. Entre novamente e escolha Gerar novos códigos de recuperação.");
        return;
      }
      if (result.batch) {
        setBatch({ ...result.batch, accessToken: result.accessToken });
        setChallenge(null);
        return;
      }
      if (batch) {
        setBatch({ ...batch, accessToken: result.accessToken });
        setChallenge(null);
      }
      await finishLogin(result.accessToken);
    } catch (err) {
      if (signal.aborted) return;
      const status = err.response?.status;
      if (status === 429) {
        blockedUntil.current = retryAfterDeadline(err.response.headers);
        setBlocked(Date.now() < blockedUntil.current);
      }
      const message = loginErrorMessage(err, stage);
      if (batch && stage === "ack" && status === 409) {
        setBatch({ ...batch, invalid: true, accessToken: null });
        setError("Este lote foi substituído ou está indisponível. Entre novamente para gerar novos códigos.");
      } else if (batch && status === 401 && (stage === "ack" || stage === "usuario")) {
        setBatch({ ...batch, accessToken: null });
        resetChallenge(BATCH_REAUTH);
      } else if (stage === "setup" && status === 401) {
        resetChallenge(current?.recovering ? REENROLL_EXPIRED : "O desafio expirou ou não é mais válido. Entre novamente.");
      } else if (stage === "activate" && status === 409) {
        try {
          await loadQr(current.token);
          if (!signal.aborted) {
            setCode("");
            setError("A configuração foi reiniciada. Escaneie o QR Code e informe o código atual.");
          }
        } catch (setupError) {
          if (signal.aborted) return;
          if (setupError.response?.status === 401) {
            resetChallenge(current.recovering ? REENROLL_EXPIRED : "O desafio expirou ou não é mais válido. Entre novamente.");
          } else {
            setError(loginErrorMessage(setupError, "setup"));
          }
        }
      } else if (stage === "usuario" && !batch) {
        clearSessionToken();
        resetChallenge(message);
      } else if (stage === "ack") {
        setError(`${message} Seus códigos continuam nesta tela. Tente confirmar novamente.`);
      } else if ((stage === "activate" || stage === "rotate") && (!status || status >= 500)) {
        setError(`${message} Se a operação já foi concluída, entre novamente e escolha Gerar novos códigos de recuperação.`);
      } else if (stage === "recovery" && (!status || status >= 500)) {
        setError(`${message} Se esse código já tiver sido aceito, entre novamente e use outro código ainda válido.`);
      } else {
        setError(message);
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        if (!signal.aborted) {
          if (stage === "login") clearPassword();
          setLoading(false);
        }
      }
    }
  }

  return {
    challenge, mode, changeMode, qrCode, code, setCode, batch, storageConfirmed, setStorageConfirmed,
    loading, error, blocked, submit, cancel, oneTimeAction,
  };
}
