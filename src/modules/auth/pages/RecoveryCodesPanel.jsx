import { useState } from "react";

export default function RecoveryCodesPanel({ codes, confirmed, onConfirm, loading }) {
  const [feedback, setFeedback] = useState(null);
  const contents = codes.join("\n") + "\n";

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(contents);
      setFeedback({ text: "Códigos copiados." });
    } catch {
      setFeedback({ error: true, text: "Não foi possível copiar. Baixe o arquivo ou selecione os códigos na tela." });
    }
  }

  function downloadCodes() {
    try {
      const urlApi = URL;
      const url = urlApi.createObjectURL(new Blob([contents], { type: "text/plain;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "chicosense-codigos-de-recuperacao.txt";
      try {
        link.click();
        setFeedback({ text: "Download solicitado." });
      } finally {
        setTimeout(() => urlApi.revokeObjectURL(url), 1000);
      }
    } catch {
      setFeedback({ error: true, text: "Não foi possível baixar. Copie ou selecione os códigos na tela." });
    }
  }

  return (
    <section className="chico-login__recovery" aria-label="Códigos de recuperação">
      <p>Cada código funciona uma única vez. Guarde esta lista em local seguro para recuperar o acesso se perder o autenticador.</p>
      <ol className="chico-login__recovery-list">
        {codes.map((code) => <li key={code}><code>{code}</code></li>)}
      </ol>
      <div className="chico-login__mfa-actions">
        <button type="button" className="chico-login__cancel" onClick={copyCodes}>Copiar códigos</button>
        <button type="button" className="chico-login__cancel" onClick={downloadCodes}>Baixar arquivo .txt</button>
      </div>
      {feedback && <p role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
      <p>Se perder a lista ao sair desta tela, entre com sua senha e use o autenticador para gerar novos códigos.</p>
      <label className="chico-login__recovery-confirm">
        <input type="checkbox" checked={confirmed} disabled={loading} onChange={(event) => onConfirm(event.target.checked)} />
        Guardei os códigos em local seguro
      </label>
    </section>
  );
}
