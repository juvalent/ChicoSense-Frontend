import { useEffect, useRef, useState } from "react";

import {
  Bell,
  Menu,
  ShieldCheck,
  AlertTriangle,
  CheckCheck,
  X,
} from "lucide-react";

import { PROFILE_LABELS } from "@/modules/auth/authProfile";

import "./NotificationBell.css";


// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================

function getInitials(name = "") {
  return (
    String(name)
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?"
  );
}


function formatarData(valor) {
  if (!valor) return "Data não informada";

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return "Data não informada";
  }

  return data.toLocaleString("pt-BR", {
    timeZone: "America/Recife",
    dateStyle: "short",
    timeStyle: "short",
  });
}


// ==========================================
// HEADER
// ==========================================

export default function Header({
  user,
  profile,
  alertCount = 0,
  notifications,
  onNotificationsClick,
  onAnomalyClick,
  onMenuClick,
  isMenuOpen = false,
  isDemo = false,
}) {

  const [painelAberto, setPainelAberto] =
    useState(false);

  const painelRef = useRef(null);

  const sinoRef = useRef(null);


  // ========================================
  // DADOS DO USUÁRIO
  // ========================================

  const profileLabel =
    PROFILE_LABELS[profile] || "Não identificado";

  const nomeUsuario =
    user?.nome ||
    user?.name ||
    "Usuário";


  // ========================================
  // DADOS DAS NOTIFICAÇÕES
  // ========================================

  const notificacoes =
    notifications?.notificacoes || [];

  const naoLidas =
    notifications?.naoLidas ?? alertCount;

  const autorizado =
    notifications?.autorizado === true;

  const carregando =
    notifications?.carregando === true;

  const erro =
    notifications?.erro || "";


  // ========================================
  // FECHAR AO CLICAR FORA
  // ========================================

  useEffect(() => {

    if (!painelAberto) return;

    function clicarFora(event) {

      if (
        painelRef.current &&
        !painelRef.current.contains(event.target)
      ) {
        setPainelAberto(false);
      }
    }

    function pressionarTecla(event) {

      if (event.key === "Escape") {
        setPainelAberto(false);
        sinoRef.current?.focus();
      }
    }

    document.addEventListener(
      "mousedown",
      clicarFora
    );

    document.addEventListener(
      "keydown",
      pressionarTecla
    );

    return () => {

      document.removeEventListener(
        "mousedown",
        clicarFora
      );

      document.removeEventListener(
        "keydown",
        pressionarTecla
      );
    };

  }, [painelAberto]);


  // ========================================
  // AÇÕES DAS NOTIFICAÇÕES
  // ========================================

  function alternarPainel() {
    setPainelAberto(
      (anterior) => !anterior
    );
  }


  function fecharPainel() {
    setPainelAberto(false);
    sinoRef.current?.focus();
  }


  function marcarTodasComoLidas() {
    notifications?.marcarTodasComoLidas?.();
  }


  function abrirNotificacao(notificacao) {

    notifications?.marcarComoLida?.(
      notificacao.id
    );

    setPainelAberto(false);

    if (onAnomalyClick) {
      onAnomalyClick(notificacao);
    }
  }


  function acessarCentralAlertas() {

    setPainelAberto(false);

    onNotificationsClick?.();
  }


  // ========================================
  // INTERFACE
  // ========================================

  return (
    <header className="header">


      {/* LADO ESQUERDO */}

      <div className="header__start">


        {/* BOTÃO DO MENU */}

        <button
          type="button"
          className="header__icon-button header__menu-button"
          aria-label={
            isMenuOpen
              ? "Fechar menu"
              : "Abrir menu"
          }
          aria-controls="main-sidebar"
          aria-expanded={isMenuOpen}
          onClick={onMenuClick}
        >
          <Menu
            size={21}
            aria-hidden="true"
          />
        </button>


        {/* PERFIL DE ACESSO */}

        <div
          className="header__profile-info"
          aria-label={
            `Perfil de acesso: ${profileLabel}`
          }
        >

          <span className="header__profile-icon">

            <ShieldCheck
              size={18}
              aria-hidden="true"
            />

          </span>

          <div className="header__profile-details">

            <span className="header__profile-caption">
              Perfil de acesso
            </span>

            <strong className="header__profile-name">
              {profileLabel}
            </strong>

          </div>

        </div>

      </div>


      {/* LADO DIREITO */}

      <div className="header__actions">


        {/* MODO DEMONSTRAÇÃO */}

        {isDemo && (

          <span className="header__demo">
            Dados de demonstração
          </span>

        )}


        {/* CENTRAL DE NOTIFICAÇÕES */}

        <div
          className="notification-bell"
          ref={painelRef}
        >


          {/* SININHO */}

          <button
            ref={sinoRef}
            type="button"
            className={`header__icon-button ${
              naoLidas > 0
                ? "notification-bell--active"
                : ""
            }`}
            onClick={alternarPainel}
            aria-expanded={painelAberto}
            aria-controls={
              painelAberto
                ? "notification-panel"
                : undefined
            }
            aria-label={
              naoLidas > 0

                ? `Notificações: ${naoLidas} não lidas`

                : "Abrir notificações"
            }
            title="Notificações"
          >

            <Bell
              size={20}
              aria-hidden="true"
            />

            {naoLidas > 0 && (

              <span
                className="notification-bell__count"
                aria-hidden="true"
              >

                {naoLidas > 99
                  ? "99+"
                  : naoLidas}

              </span>

            )}

          </button>


          {/* PAINEL DE NOTIFICAÇÕES */}

          {painelAberto && (

            <section
              id="notification-panel"
              className="notification-panel"
              aria-label="Central de notificações"
            >


              {/* CABEÇALHO DO PAINEL */}

              <div className="notification-panel__header">

                <div>

                  <h3>Notificações</h3>

                  <p>
                    {naoLidas > 0

                      ? `${naoLidas} ${
                          naoLidas === 1
                            ? "notificação não lida"
                            : "notificações não lidas"
                        }`

                      : "Nenhuma notificação não lida"}
                  </p>

                </div>

                <button
                  type="button"
                  className="notification-panel__icon"
                  onClick={fecharPainel}
                  aria-label="Fechar notificações"
                >

                  <X size={19} />

                </button>

              </div>


              {/* MARCAR TODAS COMO LIDAS */}

              {naoLidas > 0 && (

                <button
                  type="button"
                  className="notification-panel__read"
                  onClick={marcarTodasComoLidas}
                >

                  <CheckCheck size={16} />

                  Marcar todas como lidas

                </button>

              )}


              {/* CONTEÚDO DO PAINEL */}

              <div
                className="notification-panel__list"
                aria-live="polite"
              >


                {/* SEM PERMISSÃO */}

                {!autorizado ? (

                  <div className="notification-panel__empty">

                    <ShieldCheck size={30} />

                    <strong>
                      Acesso restrito
                    </strong>

                    <p>
                      Seu perfil não possui permissão
                      para consultar as notificações
                      globais de inteligência artificial.
                    </p>

                  </div>


                /* CARREGANDO */

                ) : carregando ? (

                  <div className="notification-panel__empty">

                    <Bell size={30} />

                    <strong>
                      Consultando notificações
                    </strong>

                    <p>
                      Aguarde enquanto verificamos
                      os resultados do monitoramento.
                    </p>

                  </div>


                /* ERRO SEM NOTIFICAÇÕES */

                ) : erro && notificacoes.length === 0 ? (

                  <div className="notification-panel__empty">

                    <AlertTriangle size={30} />

                    <strong>
                      Notificações indisponíveis
                    </strong>

                    <p>{erro}</p>

                  </div>


                /* NENHUMA NOTIFICAÇÃO */

                ) : notificacoes.length === 0 ? (

                  <div className="notification-panel__empty">

                    <Bell size={30} />

                    <strong>
                      Nenhuma notificação
                    </strong>

                    <p>
                      Quando uma anomalia for
                      identificada nas medições
                      recentes pela inteligência
                      artificial, ela aparecerá aqui.
                    </p>

                  </div>


                /* LISTAGEM DAS NOTIFICAÇÕES */

                ) : (

                  <>

                    {erro && (

                      <div className="notification-panel__empty">

                        <AlertTriangle size={22} />

                        <p>{erro}</p>

                      </div>

                    )}

                    {notificacoes.map((notificacao) => (

                      <button
                        key={notificacao.id}
                        type="button"
                        className={`notification-item ${
                          !notificacao.lida

                            ? "notification-item--unread"

                            : ""
                        }`}
                        onClick={() =>
                          abrirNotificacao(notificacao)
                        }
                      >


                        {/* ÍCONE DA ANOMALIA */}

                        <span className="notification-item__icon">

                          <AlertTriangle size={20} />

                        </span>


                        {/* INFORMAÇÕES */}

                        <span className="notification-item__content">

                          <strong>
                            {notificacao.titulo}
                          </strong>

                          <span>
                            {notificacao.descricao}
                          </span>

                          <small>
                            {formatarData(
                              notificacao.data
                            )}
                          </small>

                        </span>


                        {/* INDICADOR DE NÃO LIDA */}

                        {!notificacao.lida && (

                          <span
                            className="notification-item__dot"
                            aria-label="Não lida"
                          />

                        )}

                      </button>

                    ))}

                  </>

                )}

              </div>


              {/* RODAPÉ DO PAINEL */}

              {onNotificationsClick && (

                <button
                  type="button"
                  className="notification-panel__footer"
                  onClick={acessarCentralAlertas}
                >

                  Acessar central de alertas

                </button>

              )}

            </section>

          )}

        </div>


        {/* AVATAR DO USUÁRIO */}

        <span
          className="header__avatar"
          role="img"
          aria-label={`Usuário: ${nomeUsuario}`}
          title={nomeUsuario}
        >

          {getInitials(nomeUsuario)}

        </span>

      </div>

    </header>
  );
}