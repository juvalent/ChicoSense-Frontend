import { useEffect, useMemo, useState, useRef } from "react";

import {
  Activity,
  Clock3,
  FlaskConical,
  Info,
  Leaf,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";

import Card from "@/shared/components/UI/Card";

import {
  criarAnaliseEtileno,
  listarAnalisesEtileno,
  obterAnaliseEtileno,
} from "@/modules/etileno/etilenoService";

import useIncrementalList from "@/shared/hooks/useIncrementalList";
import { sessionList } from "@/shared/services/pagedLists";
import ListProgress from "@/shared/components/UI/ListProgress";
import useViagemCargas from "@/shared/hooks/useViagemCargas";
import { capabilities } from "@/shared/services/capabilities";

import "./EtilenoVisual.css";


// ==========================================
// FORMATAÇÃO DOS DADOS
// ==========================================

function formatarData(valor) {
  if (!valor) return "—";

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) return "—";

  return data.toLocaleString("pt-BR");
}


function formatarNumero(valor) {
  if (
    valor === null ||
    valor === undefined ||
    valor === ""
  ) {
    return "—";
  }

  const numero = Number(valor);

  if (!Number.isFinite(numero)) {
    return String(valor);
  }

  return numero.toLocaleString("pt-BR", {
    maximumFractionDigits: 4,
  });
}


function formatarStatus(valor) {
  const status = {
    SEM_ESTIMATIVA: "Estimativa indisponível",
    NAO_AVALIADO: "Não avaliado",
    DADOS_INSUFICIENTES: "Dados insuficientes",
    COBERTURA_INSUFICIENTE: "Cobertura insuficiente",
    MODO_RESTRITO: "Modo restrito",
  };

  return status[valor] || valor || "Não informado";
}


function numeroValido(valor) {
  return (
    (
      typeof valor === "number" ||
      (
        typeof valor === "string" &&
        valor.trim() !== ""
      )
    ) &&
    Number.isFinite(Number(valor))
  );
}


function formatarVolume(valor, unidade = "µL") {
  if (!numeroValido(valor)) {
    return "Não estimado";
  }

  return `${formatarNumero(valor)} ${unidade}`;
}


function formatarCobertura(valor) {
  if (
    !numeroValido(valor) ||
    Number(valor) < 0 ||
    Number(valor) > 100
  ) {
    return "Não informada";
  }

  return `${formatarNumero(valor)}%`;
}


// ==========================================
// TRATAMENTO DE ERROS
// ==========================================

function formatarErro(error) {
  if (typeof error === "string") {
    return error;
  }

  const detalhe = error?.response?.data?.detail;

  if (typeof detalhe === "string") {
    return detalhe;
  }

  if (Array.isArray(detalhe)) {
    return detalhe
      .map((item) => item.msg || "Campo inválido")
      .join("; ");
  }

  const status = error?.response?.status;

  if (status === 401) {
    return "Sua sessão expirou. Faça login novamente.";
  }

  if (status === 403) {
    return "Você não tem permissão para realizar esta operação.";
  }

  if (status === 404) {
    return "O registro solicitado não foi encontrado.";
  }

  if (status === 409) {
    return "A operação apresentou um conflito de estado ou integridade.";
  }

  if (status === 422) {
    return "Os parâmetros da análise são inválidos.";
  }

  if (status === 503) {
    return "O servidor não conseguiu persistir a análise. Consulte o histórico antes de tentar novamente.";
  }

  return (
    error?.message ||
    "Não foi possível concluir a operação."
  );
}


// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================

function paraISO(valor) {
  if (!valor) return undefined;

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return undefined;
  }

  return data.toISOString();
}


function formatarInputData(valor) {
  if (!valor) return "";

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return "";
  }

  const local = new Date(
    data.getTime() -
    data.getTimezoneOffset() * 60000
  );

  return local.toISOString().slice(0, 16);
}


function identificar(item, alternativas = []) {
  for (const chave of alternativas) {
    const valor = item?.[chave];

    if (
      valor !== undefined &&
      valor !== null &&
      valor !== ""
    ) {
      return String(valor);
    }
  }

  return "";
}


function extrairLista(valor, campos = []) {
  if (Array.isArray(valor)) {
    return valor;
  }

  for (const campo of campos) {
    if (Array.isArray(valor?.[campo])) {
      return valor[campo];
    }
  }

  return [];
}


// ==========================================
// COMPONENTE: BARRA DE COBERTURA
// ==========================================

function BarraCobertura({ valor }) {
  const valido =
    numeroValido(valor) &&
    Number(valor) >= 0 &&
    Number(valor) <= 100;

  return (
    <div className="etileno-cobertura">

      <strong>
        {formatarCobertura(valor)}
      </strong>

      {valido && (
        <div
          className="etileno-cobertura__trilho"
          role="progressbar"
          aria-label="Cobertura dos dados"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Number(valor)}
        >
          <div
            className="etileno-cobertura__preenchimento"
            style={{
              width: `${Number(valor)}%`,
            }}
          />
        </div>
      )}

    </div>
  );
}


// ==========================================
// COMPONENTE: CARD DE RESUMO
// ==========================================

function ResumoCard({
  titulo,
  valor,
  descricao,
  Icone,
  destaque,
}) {
  return (
    <Card>
      <div
        className={`etileno-resumo ${
          destaque
            ? "etileno-resumo--destaque"
            : ""
        }`}
      >

        <div className="etileno-resumo__topo">

          <span>{titulo}</span>

          <span className="etileno-resumo__icone">
            <Icone size={19} />
          </span>

        </div>

        <strong className="etileno-resumo__valor">
          {valor}
        </strong>

        <p className="etileno-resumo__descricao">
          {descricao}
        </p>

      </div>
    </Card>
  );
}


// ==========================================
// PÁGINA PRINCIPAL
// ==========================================

export default function Etileno({
  trips = [],
  user,
}) {

  const permissoes = capabilities(user);

  const [viagemId, setViagemId] = useState("");
  const [cargaId, setCargaId] = useState("");
  const [sessaoId, setSessaoId] = useState("");


  // ========================================
  // SESSÕES DE MONITORAMENTO
  // ========================================

  const sessionsPage = useIncrementalList(
    cargaId,
    sessionList
  );

  const sessoes = sessionsPage.records;

  const carregandoSessoes = sessionsPage.loading;

  const erroSessoes = sessionsPage.error;


  // ========================================
  // PAGINAÇÃO
  // ========================================

  const [analysisPage, setAnalysisPage] = useState({
    id: null,
    offset: 0,
  });

  const analysisOffset =
    analysisPage.id === sessaoId
      ? analysisPage.offset
      : 0;


  // ========================================
  // HISTÓRICO DE ANÁLISES
  // ========================================

  const [analises, setAnalises] = useState([]);

  const [totalAnalises, setTotalAnalises] =
    useState(0);

  const [carregandoAnalises, setCarregandoAnalises] =
    useState(false);

  const [erroAnalises, setErroAnalises] =
    useState("");


  // ========================================
  // DETALHES DA ANÁLISE
  // ========================================

  const [analiseDetalhada, setAnaliseDetalhada] =
    useState(null);

  const [carregandoDetalhes, setCarregandoDetalhes] =
    useState(false);

  const [erroDetalhes, setErroDetalhes] =
    useState("");

  const requisicaoDetalhes = useRef(0);


  // ========================================
  // MODAL DE NOVA ANÁLISE
  // ========================================

  const [modalAberto, setModalAberto] =
    useState(false);

  const [salvando, setSalvando] =
    useState(false);

  const [erroCriacao, setErroCriacao] =
    useState("");

  const [atualizacao, setAtualizacao] =
    useState(0);

  const [formulario, setFormulario] = useState({
    inicio: "",
    fim: "",
    corte_aquisicao: "",
    revisao_aquisicao: "",
    modo: "MODO_RESTRITO",
    intervalo_maximo_s: "60",
  });

  // Preserva a chave caso a requisição falhe.
  // Evita duplicidade ao repetir o mesmo envio.

  const [chavePendente, setChavePendente] =
    useState("");


  // ========================================
  // VIAGENS E CARGAS
  // ========================================

  const cargoPage = useViagemCargas(viagemId);

  const {
    loads,
    loading: carregandoCargas,
    error: erroCargas,
  } = cargoPage;

  const viagens = useMemo(
    () =>
      extrairLista(trips, [
        "viagens",
        "items",
        "dados",
      ]),
    [trips]
  );

  const cargas = useMemo(
    () =>
      extrairLista(loads, [
        "cargas",
        "items",
        "dados",
      ]),
    [loads]
  );

  const sessaoSelecionada = sessoes.find(
    (item) =>
      String(item.id) === String(sessaoId)
  );


  // ========================================
  // CARREGAMENTO DAS ANÁLISES
  // ========================================

  useEffect(() => {
    setSessaoId("");
  }, [cargaId]);


  useEffect(() => {
    let ativo = true;

    requisicaoDetalhes.current += 1;

    setAnalises([]);
    setTotalAnalises(0);
    setErroAnalises("");

    setAnaliseDetalhada(null);
    setErroDetalhes("");
    setCarregandoDetalhes(false);

    if (!sessaoId) {
      setCarregandoAnalises(false);
      return;
    }

    setCarregandoAnalises(true);

    listarAnalisesEtileno(sessaoId, {
      limit: 20,
      offset: analysisOffset,
    })

      .then((dados) => {
        if (!ativo) return;

        setAnalises(dados.analises || []);
        setTotalAnalises(dados.total || 0);
      })

      .catch((error) => {
        if (ativo) {
          setErroAnalises(
            formatarErro(error)
          );
        }
      })

      .finally(() => {
        if (ativo) {
          setCarregandoAnalises(false);
        }
      });

    return () => {
      ativo = false;
      requisicaoDetalhes.current += 1;
    };

  }, [
    sessaoId,
    atualizacao,
    analysisOffset,
  ]);


  // ========================================
  // ANÁLISE MAIS RECENTE
  // ========================================

  const ultimaAnalise = useMemo(() => {
    return [...analises].sort(
      (a, b) =>
        new Date(
          b.executada_em || b.created_at
        ) -
        new Date(
          a.executada_em || a.created_at
        )
    )[0];
  }, [analises]);


  // ========================================
  // SELEÇÃO DE VIAGEM, CARGA E SESSÃO
  // ========================================

  function fecharDetalhes() {
    requisicaoDetalhes.current += 1;

    setAnaliseDetalhada(null);
    setErroDetalhes("");
    setCarregandoDetalhes(false);
  }


  function selecionarViagem(event) {
    fecharDetalhes();

    setViagemId(event.target.value);
    setCargaId("");
    setSessaoId("");

    setAnalysisPage({
      id: null,
      offset: 0,
    });
  }


  function selecionarCarga(event) {
    fecharDetalhes();

    setCargaId(event.target.value);
    setSessaoId("");

    setAnalysisPage({
      id: null,
      offset: 0,
    });
  }


  function selecionarSessao(event) {
    fecharDetalhes();

    const id = event.target.value;

    setSessaoId(id);

    setAnalysisPage({
      id,
      offset: 0,
    });
  }


  function atualizarHistorico() {
    setAtualizacao(
      (anterior) => anterior + 1
    );
  }


  // ========================================
  // NOVA ANÁLISE
  // ========================================

  function abrirNovaAnalise() {
    if (
      !sessaoId ||
      !permissoes.operate ||
      sessaoSelecionada?.estado === "CANCELADA"
    ) {
      return;
    }

    setErroCriacao("");
    setChavePendente("");

    setFormulario({
      inicio: formatarInputData(
        sessaoSelecionada?.inicio
      ),

      fim: formatarInputData(
        sessaoSelecionada?.fim
      ),

      corte_aquisicao: "",
      revisao_aquisicao: "",
      modo: "MODO_RESTRITO",
      intervalo_maximo_s: "60",
    });

    setModalAberto(true);
  }


  function atualizarCampo(campo, valor) {
    setFormulario((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));

    // Alterações no payload exigem nova chave.
    setChavePendente("");
  }


  async function solicitarAnalise(event) {
    event.preventDefault();

    if (
      !sessaoId ||
      salvando ||
      !permissoes.operate ||
      sessaoSelecionada?.estado === "CANCELADA"
    ) {
      return;
    }

    setErroCriacao("");

    const inicio = paraISO(
      formulario.inicio
    );

    const fim = paraISO(
      formulario.fim
    );

    const corte = paraISO(
      formulario.corte_aquisicao
    );


    // Validação do período

    if (!inicio || !fim) {
      setErroCriacao(
        "Informe o início e o fim da análise."
      );

      return;
    }

    if (new Date(inicio) >= new Date(fim)) {
      setErroCriacao(
        "O fim deve ser posterior ao início."
      );

      return;
    }


    // Validação do corte de aquisição

    if (
      formulario.corte_aquisicao &&
      !corte
    ) {
      setErroCriacao(
        "Informe um corte de aquisição válido."
      );

      return;
    }

    if (
      sessaoSelecionada?.estado === "ATIVA" &&
      !corte
    ) {
      setErroCriacao(
        "Sessões ativas exigem corte de aquisição explícito."
      );

      return;
    }


    // Validação do intervalo

    const intervalo = Number(
      formulario.intervalo_maximo_s
    );

    if (
      !Number.isSafeInteger(intervalo) ||
      intervalo <= 0
    ) {
      setErroCriacao(
        "Informe um intervalo máximo válido."
      );

      return;
    }


    // Validação da revisão

    const revisao = Number(
      formulario.revisao_aquisicao
    );

    if (
      formulario.revisao_aquisicao !== "" &&
      (
        !Number.isSafeInteger(revisao) ||
        revisao < 0
      )
    ) {
      setErroCriacao(
        "A revisão deve ser um número inteiro não negativo."
      );

      return;
    }


    // Chave de idempotência

    const chave =
      chavePendente || crypto.randomUUID();

    setChavePendente(chave);
    setSalvando(true);

    try {
      await criarAnaliseEtileno(sessaoId, {
        chave_idempotencia: chave,

        modo: formulario.modo,

        intervalo_maximo_s: intervalo,

        inicio,
        fim,

        ...(corte
          ? {
              corte_aquisicao: corte,
            }
          : {}),

        ...(formulario.revisao_aquisicao !== ""
          ? {
              revisao_aquisicao: revisao,
            }
          : {}),
      });

      setModalAberto(false);
      setChavePendente("");

      setAnalysisPage({
        id: sessaoId,
        offset: 0,
      });

      atualizarHistorico();

    } catch (error) {
      setErroCriacao(
        formatarErro(error)
      );

    } finally {
      setSalvando(false);
    }
  }


  // ========================================
  // CONSULTAR DETALHES
  // ========================================

  async function visualizarAnalise(analiseId) {
    if (!sessaoId || !analiseId) {
      return;
    }

    const requisicao =
      ++requisicaoDetalhes.current;

    setErroDetalhes("");
    setAnaliseDetalhada(null);
    setCarregandoDetalhes(true);

    try {
      const dados = await obterAnaliseEtileno(
        sessaoId,
        analiseId
      );

      if (
        requisicao !==
        requisicaoDetalhes.current
      ) {
        return;
      }

      setAnaliseDetalhada(dados);

    } catch (error) {
      if (
        requisicao ===
        requisicaoDetalhes.current
      ) {
        setErroDetalhes(
          formatarErro(error)
        );
      }

    } finally {
      if (
        requisicao ===
        requisicaoDetalhes.current
      ) {
        setCarregandoDetalhes(false);
      }
    }
  }


  // ========================================
  // DADOS DO RESUMO
  // ========================================

  const resultadoUltima =
    ultimaAnalise?.resultado;

  const unidadeVolume =
    resultadoUltima?.unidade_volume || "µL";

  const volumeMin =
    resultadoUltima?.volume_janela_min_ul;

  const volumeMax =
    resultadoUltima?.volume_janela_max_ul;

  const possuiEstimativa =
    numeroValido(volumeMin) &&
    numeroValido(volumeMax);


  // ========================================
  // INTERFACE
  // ========================================

  return (
    <div className="etileno-page">


      {/* CABEÇALHO */}

      <header className="etileno-page__cabecalho">

        <div>
          <span className="etileno-page__eyebrow">
            Conservação pós-colheita · Manga do Vale do São Francisco
          </span>

          <h1 className="page-title">
            Análises de Etileno
          </h1>

          <p className="etileno-page__descricao">
            Consulte as estimativas de produção potencial
            de etileno calculadas a partir das leituras
            da sessão selecionada.
          </p>
        </div>

        {permissoes.operate && (
          <button
            type="button"
            className="button button--primary"
            onClick={abrirNovaAnalise}
            disabled={
              !sessaoId ||
              salvando ||
              sessaoSelecionada?.estado === "CANCELADA"
            }
          >
            <Plus size={17} />
            Nova análise
          </button>
        )}

      </header>


      {/* AVISO CIENTÍFICO */}

      <div className="etileno-aviso">

        <Info size={18} />

        <span>
          Estimativa científica, não leitura direta
          de sensor. Os resultados não representam
          concentração real de etileno nem uma
          previsão de liberação.
        </span>

      </div>


      {/* SELEÇÃO DE MONITORAMENTO */}

      <Card>
        <div className="etileno-selecao">

          <h2>Sessão de monitoramento</h2>

          <p>
            Selecione a viagem, a carga e a sessão
            para consultar ou solicitar análises
            de etileno.
          </p>

          <div className="etileno-selecao__campos">


            {/* VIAGEM */}

            <label className="etileno-campo">

              <span>Viagem</span>

              <select
                value={viagemId}
                onChange={selecionarViagem}
                disabled={salvando || modalAberto}
              >

                <option value="">
                  Selecione uma viagem
                </option>

                {viagens.map((viagem) => (
                  <option
                    key={viagem.id}
                    value={viagem.id}
                  >
                    {identificar(viagem, [
                      "code",
                      "codigo",
                      "nome",
                      "id",
                    ])}
                  </option>
                ))}

              </select>

            </label>


            {/* CARGA */}

            <label className="etileno-campo">

              <span>Carga</span>

              <select
                value={cargaId}
                onChange={selecionarCarga}
                disabled={
                  !viagemId ||
                  carregandoCargas ||
                  salvando ||
                  modalAberto
                }
              >

                <option value="">
                  {carregandoCargas
                    ? "Carregando cargas..."
                    : "Selecione uma carga"}
                </option>

                {cargas.map((carga) => (
                  <option
                    key={carga.id}
                    value={carga.id}
                  >
                    {identificar(carga, [
                      "code",
                      "codigo",
                      "nome",
                      "id",
                    ])}
                  </option>
                ))}

              </select>

            </label>


            {/* SESSÃO */}

            <label className="etileno-campo">

              <span>Sessão</span>

              <select
                value={sessaoId}
                onChange={selecionarSessao}
                disabled={
                  !cargaId ||
                  carregandoSessoes ||
                  salvando ||
                  modalAberto
                }
              >

                <option value="">
                  {carregandoSessoes
                    ? "Carregando sessões..."
                    : "Selecione uma sessão"}
                </option>

                {sessoes.map((sessao) => (
                  <option
                    key={sessao.id}
                    value={sessao.id}
                  >

                    {identificar(sessao, [
                      "produto_identificado",
                      "id",
                    ])}

                    {" · "}

                    {sessao.estado || "Sem estado"}

                  </option>
                ))}

              </select>

            </label>

          </div>


          {/* PAGINAÇÃO DE CARGAS E SESSÕES */}

          {viagemId && (
            <ListProgress
              list={cargoPage}
              label="cargas da análise"
              disabled={salvando || modalAberto}
            />
          )}

          {cargaId && (
            <ListProgress
              list={sessionsPage}
              label="sessões da análise"
              disabled={salvando || modalAberto}
            />
          )}


          {/* ERROS DE CARREGAMENTO */}

          {(erroCargas || erroSessoes) && (
            <p
              className="etileno-erro"
              role="alert"
            >
              {formatarErro(
                erroCargas || erroSessoes
              )}
            </p>
          )}

        </div>
      </Card>


      {/* CARDS DE RESUMO */}

      <div className="etileno-resumos">

        <ResumoCard
          titulo="Total de análises"
          valor={
            sessaoId
              ? totalAnalises
              : "—"
          }
          descricao="Registros preservados nesta sessão"
          Icone={FlaskConical}
        />


        <ResumoCard
          titulo="Análise mais recente nesta página"
          valor={
            ultimaAnalise
              ? `ET-${ultimaAnalise.id.slice(0, 8)}`
              : "—"
          }
          descricao={
            ultimaAnalise
              ? `Executada em ${formatarData(
                  ultimaAnalise.executada_em
                )}`
              : "Nenhuma análise selecionada"
          }
          Icone={Clock3}
        />


        <ResumoCard
          titulo="Produção potencial estimada"
          valor={
            possuiEstimativa
              ? `${formatarNumero(
                  volumeMin
                )} a ${formatarNumero(
                  volumeMax
                )} ${unidadeVolume}`
              : ultimaAnalise
                ? "Não estimado"
                : "—"
          }
          descricao={
            resultadoUltima
              ? `Cobertura: ${formatarCobertura(
                  resultadoUltima.percentual_cobertura
                )}`
              : "Disponível após análise válida"
          }
          Icone={Leaf}
          destaque
        />

      </div>


      {/* HISTÓRICO DE ANÁLISES */}

      <Card>
        <div className="etileno-historico">

          <div className="etileno-historico__cabecalho">

            <div>

              <h2>
                Histórico de análises da sessão
              </h2>

              <p>
                Consulte análises anteriores sem
                recalcular nem alterar entradas fixadas.
              </p>

            </div>

            <button
              type="button"
              className="button button--secondary"
              onClick={atualizarHistorico}
              disabled={
                !sessaoId ||
                carregandoAnalises ||
                salvando
              }
            >
              <RefreshCw size={16} />
              Atualizar
            </button>

          </div>


          {erroAnalises && (
            <p
              className="etileno-erro"
              role="alert"
            >
              {erroAnalises}
            </p>
          )}


          {carregandoAnalises ? (

            <p className="etileno-mensagem">
              Carregando análises...
            </p>

          ) : !sessaoId ? (

            <p className="etileno-mensagem">
              Selecione uma sessão para consultar
              o histórico.
            </p>

          ) : analises.length === 0 ? (

            <p className="etileno-mensagem">
              {erroAnalises
                ? "Histórico indisponível."
                : "Nenhuma análise encontrada para esta sessão."}
            </p>

          ) : (

            <div className="etileno-tabela__scroll">

              <table className="etileno-tabela">

                <thead>
                  <tr>
                    <th>Análise</th>
                    <th>Data de execução</th>
                    <th>Status do cálculo</th>
                    <th>Volume estimado</th>
                    <th>Ação</th>
                  </tr>
                </thead>

                <tbody>

                  {analises.map((analise) => {

                    const resultado =
                      analise.resultado;

                    const minimo =
                      resultado?.volume_janela_min_ul;

                    const maximo =
                      resultado?.volume_janela_max_ul;

                    const unidade =
                      resultado?.unidade_volume || "µL";

                    const semEstimativa =
                      analise.status_calculo ===
                      "SEM_ESTIMATIVA";

                    return (
                      <tr key={analise.id}>

                        <td>
                          <strong>
                            ET-{analise.id.slice(0, 8)}
                          </strong>
                        </td>

                        <td>
                          {formatarData(
                            analise.executada_em
                          )}
                        </td>

                        <td>

                          <span
                            className={
                              semEstimativa
                                ? "etileno-status--atencao"
                                : ""
                            }
                          >
                            {formatarStatus(
                              analise.status_calculo
                            )}
                          </span>

                        </td>

                        <td>
                          {
                            numeroValido(minimo) &&
                            numeroValido(maximo)

                              ? `${formatarNumero(
                                  minimo
                                )} a ${formatarNumero(
                                  maximo
                                )} ${unidade}`

                              : "Não estimado"
                          }
                        </td>

                        <td>

                          <button
                            type="button"
                            className="button button--secondary"
                            onClick={() =>
                              visualizarAnalise(
                                analise.id
                              )
                            }
                          >
                            Visualizar
                          </button>

                        </td>

                      </tr>
                    );
                  })}

                </tbody>

              </table>

            </div>

          )}


          {/* PAGINAÇÃO DO HISTÓRICO */}

          {sessaoId && (
            <nav
              className="logistics-actions"
              aria-label="Paginação de análises"
            >

              <button
                type="button"
                className="button button--secondary"
                disabled={
                  salvando ||
                  carregandoAnalises ||
                  analysisOffset === 0
                }
                onClick={() =>
                  setAnalysisPage({
                    id: sessaoId,

                    offset: Math.max(
                      0,
                      analysisOffset - 20
                    ),
                  })
                }
              >
                Análises anteriores
              </button>

              <span>
                Página {analysisOffset / 20 + 1}
              </span>

              <button
                type="button"
                className="button button--secondary"
                disabled={
                  salvando ||
                  carregandoAnalises ||
                  analysisOffset + 20 >= totalAnalises
                }
                onClick={() =>
                  setAnalysisPage({
                    id: sessaoId,
                    offset: analysisOffset + 20,
                  })
                }
              >
                Próximas análises
              </button>

            </nav>
          )}


          {totalAnalises > analises.length &&
            analises.length > 0 && (

              <p className="etileno-mensagem">

                Exibindo {analysisOffset + 1}
                –
                {analysisOffset + analises.length}
                {" de "}
                {totalAnalises} análises.

              </p>

          )}

        </div>
      </Card>


      {/* DETALHES DA ANÁLISE */}

      {(
        carregandoDetalhes ||
        analiseDetalhada ||
        erroDetalhes
      ) && (

        <Card>
          <div className="etileno-detalhes">

            <div className="etileno-detalhes__cabecalho">

              <h2>Detalhes da análise</h2>

              <button
                type="button"
                className="button button--secondary"
                onClick={fecharDetalhes}
              >
                <X size={16} />
                Fechar
              </button>

            </div>


            {carregandoDetalhes && (
              <p>
                Carregando resultado...
              </p>
            )}


            {erroDetalhes && (
              <p
                className="etileno-erro"
                role="alert"
              >
                {erroDetalhes}
              </p>
            )}


            {analiseDetalhada && (
              <>

                {/* GRADE DE INFORMAÇÕES */}

                <div className="etileno-detalhes__grid">


                  {/* STATUS */}

                  <div>

                    <span>Status da análise</span>

                    <strong
                      className={
                        analiseDetalhada.status_calculo ===
                        "SEM_ESTIMATIVA"

                          ? "etileno-status--atencao"
                          : ""
                      }
                    >
                      {formatarStatus(
                        analiseDetalhada.status_calculo
                      )}
                    </strong>

                  </div>


                  {/* MODELO */}

                  <div>

                    <span>Modelo científico</span>

                    <strong>
                      {
                        analiseDetalhada.versao_modelo ||
                        "Não informado"
                      }
                    </strong>

                  </div>


                  {/* INÍCIO */}

                  <div>

                    <span>Início da análise</span>

                    <strong>
                      {formatarData(
                        analiseDetalhada.inicio
                      )}
                    </strong>

                  </div>


                  {/* FIM */}

                  <div>

                    <span>Fim da análise</span>

                    <strong>
                      {formatarData(
                        analiseDetalhada.fim
                      )}
                    </strong>

                  </div>


                  {/* VOLUME MÍNIMO */}

                  <div>

                    <span>
                      Volume mínimo da janela
                    </span>

                    <strong>
                      {formatarVolume(
                        analiseDetalhada.resultado
                          ?.volume_janela_min_ul
                      )}
                    </strong>

                  </div>


                  {/* VOLUME MÁXIMO */}

                  <div>

                    <span>
                      Volume máximo da janela
                    </span>

                    <strong>
                      {formatarVolume(
                        analiseDetalhada.resultado
                          ?.volume_janela_max_ul
                      )}
                    </strong>

                  </div>


                  {/* COBERTURA */}

                  <div>

                    <span>
                      Cobertura dos dados
                    </span>

                    <BarraCobertura
                      valor={
                        analiseDetalhada.resultado
                          ?.percentual_cobertura
                      }
                    />

                  </div>


                  {/* RISCO DE ETILENO */}

                  <div>

                    <span>Risco de etileno</span>

                    <strong>
                      {formatarStatus(
                        analiseDetalhada
                          .classificacao_risco_etileno
                      )}
                    </strong>

                  </div>

                </div>


                {/* AVISO DE ESTIMATIVA INDISPONÍVEL */}

                {analiseDetalhada.status_calculo ===
                  "SEM_ESTIMATIVA" && (

                  <div className="etileno-estimativa-aviso">

                    <Info size={21} />

                    <div>

                      <strong>
                        Estimativa indisponível
                      </strong>

                      <p>
                        O modelo não apresentou uma
                        estimativa para o período
                        selecionado. Consulte os
                        motivos e as limitações
                        da análise.
                      </p>

                      <p>
                        A ausência de estimativa
                        não significa ausência de
                        etileno ou normalidade
                        ambiental.
                      </p>

                    </div>

                  </div>

                )}


                {/* MOTIVOS INFORMADOS PELO MODELO */}

                {Boolean(
                  analiseDetalhada.resultado
                    ?.motivos?.length
                ) && (

                  <div className="etileno-detalhes__observacoes">

                    <h3>
                      Motivos informados pelo modelo
                    </h3>

                    <ul>

                      {analiseDetalhada.resultado.motivos.map(
                        (motivo, index) => (

                          <li key={index}>
                            {motivo}
                          </li>

                        )
                      )}

                    </ul>

                  </div>

                )}


                {/* LIMITAÇÕES CIENTÍFICAS */}

                {Boolean(
                  analiseDetalhada.resultado
                    ?.limitacoes?.length
                ) && (

                  <div className="etileno-detalhes__observacoes">

                    <h3>Limitações</h3>

                    <ul>

                      {analiseDetalhada.resultado.limitacoes.map(
                        (limitacao, index) => (

                          <li key={index}>
                            {limitacao}
                          </li>

                        )
                      )}

                    </ul>

                  </div>

                )}

              </>
            )}

          </div>
        </Card>

      )}


      {/* MODAL DE NOVA ANÁLISE */}

      {modalAberto && (

        <div className="etileno-modal__overlay">

          <div
            className="etileno-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="etileno-modal-titulo"
          >


            {/* CABEÇALHO DO MODAL */}

            <div className="etileno-modal__cabecalho">

              <div>

                <h2 id="etileno-modal-titulo">
                  Nova análise de etileno
                </h2>

                <p>
                  Informe os parâmetros exigidos
                  pelo motor científico do backend.
                </p>

              </div>

              <button
                type="button"
                className="button button--ghost"
                onClick={() =>
                  setModalAberto(false)
                }
                disabled={salvando}
                aria-label="Fechar"
              >
                <X size={20} />
              </button>

            </div>


            {/* FORMULÁRIO */}

            <form
              className="etileno-modal__formulario"
              onSubmit={solicitarAnalise}
            >


              {/* INÍCIO DA JANELA */}

              <label className="etileno-campo">

                <span>Início da janela</span>

                <input
                  type="datetime-local"
                  required
                  disabled={salvando}
                  value={formulario.inicio}
                  onChange={(event) =>
                    atualizarCampo(
                      "inicio",
                      event.target.value
                    )
                  }
                />

              </label>


              {/* FIM DA JANELA */}

              <label className="etileno-campo">

                <span>Fim da janela</span>

                <input
                  type="datetime-local"
                  required
                  disabled={salvando}
                  value={formulario.fim}
                  onChange={(event) =>
                    atualizarCampo(
                      "fim",
                      event.target.value
                    )
                  }
                />

              </label>


              {/* CORTE DE AQUISIÇÃO */}

              <label className="etileno-campo">

                <span>Corte de aquisição</span>

                <input
                  type="datetime-local"
                  disabled={salvando}
                  required={
                    sessaoSelecionada?.estado ===
                    "ATIVA"
                  }
                  value={
                    formulario.corte_aquisicao
                  }
                  onChange={(event) =>
                    atualizarCampo(
                      "corte_aquisicao",
                      event.target.value
                    )
                  }
                />

              </label>


              {/* REVISÃO DE AQUISIÇÃO */}

              <label className="etileno-campo">

                <span>Revisão de aquisição</span>

                <input
                  type="number"
                  min="0"
                  step="1"
                  disabled={salvando}
                  value={
                    formulario.revisao_aquisicao
                  }
                  onChange={(event) =>
                    atualizarCampo(
                      "revisao_aquisicao",
                      event.target.value
                    )
                  }
                />

              </label>


              {/* MODO */}

              <label className="etileno-campo">

                <span>Modo</span>

                <select
                  value={formulario.modo}
                  disabled={salvando}
                  onChange={(event) =>
                    atualizarCampo(
                      "modo",
                      event.target.value
                    )
                  }
                >

                  <option value="MODO_RESTRITO">
                    Modo restrito
                  </option>

                </select>

              </label>


              {/* INTERVALO MÁXIMO */}

              <label className="etileno-campo">

                <span>
                  Intervalo máximo (segundos)
                </span>

                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  disabled={salvando}
                  value={
                    formulario.intervalo_maximo_s
                  }
                  onChange={(event) =>
                    atualizarCampo(
                      "intervalo_maximo_s",
                      event.target.value
                    )
                  }
                />

              </label>


              {/* AVISO */}

              <p className="etileno-modal__aviso">

                <Activity size={16} />

                A análise será calculada e persistida
                pelo backend. Uma sessão cancelada
                não permite novos cálculos.

              </p>


              {/* ERRO DE CRIAÇÃO */}

              {erroCriacao && (

                <p
                  className="etileno-erro"
                  role="alert"
                >
                  {erroCriacao}
                </p>

              )}


              {/* AÇÕES DO MODAL */}

              <div className="etileno-modal__acoes">

                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() =>
                    setModalAberto(false)
                  }
                  disabled={salvando}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="button button--primary"
                  disabled={salvando}
                >

                  <FlaskConical size={17} />

                  {salvando
                    ? "Calculando..."
                    : "Solicitar análise"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}