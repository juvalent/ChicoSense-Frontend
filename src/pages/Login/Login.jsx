import { useEffect, useRef, useState } from "react";

import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Radio,
  Database,
  BrainCircuit,
  Activity,
  Info,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";

import LogoIntro from "../../components/LogoIntro/LogoIntro";

import useLoginMfa from "./useLoginMfa";

import "./LoginVisual.css";


// ==========================================
// GRÁFICO DECORATIVO GLOBAL
// ==========================================

function LoginBackgroundChart() {
  const chartPath = `
    M 0 810
    C 60 810 85 760 140 775
    S 230 800 285 745
    S 370 775 425 725
    S 510 755 565 705
    S 650 735 700 680
    C 745 630 805 660 865 590
    S 950 465 1030 425
    S 1140 390 1220 300
    S 1340 210 1410 130
    S 1540 65 1600 0
  `;

  return (
    <div
      className="chico-login__global-chart"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="none"
        focusable="false"
      >
        <defs>
          <linearGradient
            id="login-global-chart-fill"
            x1="0%"
            y1="0%"
            x2="0%"
            y2="100%"
          >
            <stop
              offset="0%"
              stopColor="#C5F51B"
              stopOpacity="0.16"
            />

            <stop
              offset="100%"
              stopColor="#C5F51B"
              stopOpacity="0"
            />
          </linearGradient>
        </defs>

        {/* ÁREA ABAIXO DA LINHA */}

        <path
          d={`${chartPath} V 900 H 0 Z`}
          fill="url(#login-global-chart-fill)"
        />

        {/* LINHA PRINCIPAL */}

        <path
          className="chico-login__global-chart-line"
          d={chartPath}
          pathLength="1"
          vectorEffect="non-scaling-stroke"
        />

        {/* PONTO DE DESTAQUE */}

        <circle
          cx="565"
          cy="705"
          r="5"
          fill="#C5F51B"
        />

        <circle
          cx="565"
          cy="705"
          r="12"
          fill="none"
          stroke="#C5F51B"
          opacity=".35"
        />
      </svg>
    </div>
  );
}


// ==========================================
// COMPONENTE LOGIN
// ==========================================

export default function Login({ onContinue }) {

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const { challenge, qrCode, code, setCode, loading, error, blocked, submit, cancel } =
    useLoginMfa(onContinue);
  const step = challenge?.step;
  const setup = step === "mfa_setup";
  const showCode = step === "mfa_verify" || (setup && qrCode);
  const titleRef = useRef(null);
  const previousStep = useRef(step);

  useEffect(() => {
    if (previousStep.current !== step) titleRef.current?.focus();
    previousStep.current = step;
  }, [step]);

  function handleSubmit(event) {
    event.preventDefault();
    submit({
      email,
      password,
      clearPassword() {
        setPassword("");
        setShowPassword(false);
      },
    });
  }

  const title = setup
    ? "Configure a autenticação de dois fatores"
    : step ? "Verificação de segurança" : "Acesse sua conta";
  let buttonLabel = "Entrar na plataforma";
  if (setup) buttonLabel = qrCode ? "Ativar autenticação" : "Carregar QR Code";
  if (step === "mfa_verify") buttonLabel = "Verificar código";

  // ==========================================
  // INTERFACE
  // ==========================================

  return (

    <main className="chico-login">

      {/* GRÁFICO GLOBAL */}

      <LoginBackgroundChart />


      {/* =====================================
          PAINEL DE APRESENTAÇÃO
      ===================================== */}

      <section className="chico-login__presentation">

        {/* ELEMENTOS DECORATIVOS */}

        <div
          className="chico-login__grid"
          aria-hidden="true"
        />

        <div
          className="chico-login__glow"
          aria-hidden="true"
        />

        <div
          className="chico-login__orbit chico-login__orbit--one"
          aria-hidden="true"
        />

        <div
          className="chico-login__orbit chico-login__orbit--two"
          aria-hidden="true"
        />


        {/* LOGOTIPO */}

        <header className="chico-login__brand">

          <LogoIntro />

        </header>


        {/* APRESENTAÇÃO DO SISTEMA */}

        <div className="chico-login__message">

          <div className="chico-login__tag">

            <span className="chico-login__tag-dot" />

            INTELIGÊNCIA NO TRANSPORTE

          </div>

          <h1>
            Do campo ao destino,
            <br />
            cada detalhe{" "}
            <span>importa.</span>
          </h1>

          <p>
            Tecnologia que conecta dados, monitoramento
            e decisões para preservar a qualidade das
            frutas durante o transporte.
          </p>


          {/* RECURSOS DA PLATAFORMA */}

          <div className="chico-login__features">

            <div className="chico-login__feature">
              <Radio size={19} />
              <span>IoT</span>
            </div>

            <div className="chico-login__feature">
              <Database size={19} />
              <span>Dados</span>
            </div>

            <div className="chico-login__feature">
              <BrainCircuit size={19} />
              <span>IA</span>
            </div>

            <div className="chico-login__feature">
              <Activity size={19} />
              <span>Decisão</span>
            </div>

          </div>

        </div>


        {/* RODAPÉ DO PAINEL */}

        <footer className="chico-login__footnote">

          <Info size={17} />

          <p>
            Monitoramento complementar. O ChicoSense
            não controla a refrigeração do veículo.
          </p>

        </footer>

      </section>


      {/* =====================================
          ÁREA DE AUTENTICAÇÃO
      ===================================== */}

      <section
        className="chico-login__form-area"
        aria-labelledby="login-title"
      >

        <div className="chico-login__form-wrapper">

          <form
            className="chico-login__form"
            onSubmit={handleSubmit}
          >

            {/* CABEÇALHO */}

            <div className="chico-login__form-header">

              <div className="chico-login__security-icon">

                <ShieldCheck
                  size={27}
                  strokeWidth={1.8}
                />

              </div>

              {!step && (
                <span className="chico-login__eyebrow">BEM-VINDO DE VOLTA</span>
              )}

              <h2 id="login-title" ref={titleRef} tabIndex={-1}>{title}</h2>

              <p>
                {setup && (
                  "Adicione uma camada de segurança à sua conta. No Microsoft Authenticator ou Google Authenticator, adicione uma conta e escaneie o QR Code."
                )}
                {step === "mfa_verify" && "Abra seu aplicativo autenticador e informe o código de seis dígitos do ChicoSense."}
                {!step && "Entre com suas credenciais para continuar no ChicoSense."}
              </p>
            </div>

            {step ? (
              <>
                {qrCode && (
                  <img className="chico-login__qr" src={qrCode} alt="QR Code para configurar o autenticador" />
                )}
                <p className="chico-login__mfa-expiry">
                  Esta etapa expira às {new Date(challenge.expiresAt).toLocaleTimeString("pt-BR")}.
                </p>
                {showCode && (
                  <div className="chico-login__field">
                    <label htmlFor="login-code">Código de seis dígitos</label>
                    <div className="chico-login__input-wrapper">
                      <LockKeyhole className="chico-login__input-icon" size={19} aria-hidden="true" />
                      <input
                        id="login-code"
                        name="codigo"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={code}
                        onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                        disabled={loading}
                        required
                      />
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                {/* E-MAIL */}

                <div className="chico-login__field">

                  <label htmlFor="login-email">
                    E-mail
                  </label>

                  <div className="chico-login__input-wrapper">

                    <Mail
                      className="chico-login__input-icon"
                      size={19}
                      aria-hidden="true"
                    />

                    <input
                      id="login-email"
                      name="email"
                      type="email"
                      placeholder="nome@empresa.com.br"
                      autoComplete="email"
                      value={email}
                      onChange={(event) =>
                        setEmail(event.target.value)
                      }
                      disabled={loading}
                      required
                    />

                  </div>

                </div>


                {/* SENHA */}

                <div className="chico-login__field">

                  <label htmlFor="login-password">
                    Senha
                  </label>

                  <div className="chico-login__input-wrapper">

                    <LockKeyhole
                      className="chico-login__input-icon"
                      size={19}
                      aria-hidden="true"
                    />

                    <input
                      id="login-password"
                      name="password"
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      placeholder="Digite sua senha"
                      autoComplete="current-password"
                      maxLength={128}
                      value={password}
                      onChange={(event) =>
                        setPassword(event.target.value)
                      }
                      disabled={loading}
                      required
                    />

                    <button
                      type="button"
                      className="chico-login__password-toggle"
                      onClick={() =>
                        setShowPassword((current) => !current)
                      }
                      disabled={loading}
                      aria-label={
                        showPassword
                          ? "Ocultar senha"
                          : "Mostrar senha"
                      }
                    >

                      {showPassword
                        ? <EyeOff size={19} />
                        : <Eye size={19} />
                      }

                    </button>

                  </div>

                </div>
              </>
            )}

            {/* MENSAGEM DE ERRO */}

            {error && (

              <div
                className="chico-login__error"
                role="alert"
              >

                <AlertCircle size={20} />

                <p>{error}</p>

              </div>

            )}


            {/* BOTÃO ENTRAR */}

            <button
              type="submit"
              className="chico-login__submit"
              disabled={loading || blocked}
            >

              {loading ? (

                <>
                  <LoaderCircle
                    size={20}
                    className="chico-login__spinner"
                  />

                  <span role="status">Autenticando...</span>
                </>

              ) : (

                <>
                  {buttonLabel}
                  <ArrowRight size={20} />
                </>

              )}

            </button>


            {step && (
              <button type="button" className="chico-login__cancel" onClick={() => cancel()}>
                Voltar ao login
              </button>
            )}

            {/* INFORMAÇÃO DE SEGURANÇA */}

            <div className="chico-login__secure">

              <ShieldCheck size={16} />

              <span>
                Acesso restrito a usuários autorizados
              </span>

            </div>

          </form>


          {/* COPYRIGHT */}

          <p className="chico-login__copyright">

            © {new Date().getFullYear()} ChicoSense.
            Todos os direitos reservados.

          </p>

        </div>

      </section>

    </main>

  );
}