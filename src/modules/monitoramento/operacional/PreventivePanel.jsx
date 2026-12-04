import { useState } from "react";
import { FileDown } from "lucide-react";

import Card from "@/shared/components/UI/Card";
import Button from "@/shared/components/UI/Button";
import Select from "@/shared/components/UI/Select";

import {
  OperationalForm,
  OperationalPage,
  Evidence,
} from "./OperationalWidgets";

import {
  alertActions,
  configurationPayload,
  evaluationPayload,
  justification,
  operationalWriter,
  postOperational,
  readOperationalDetail,
} from "@/modules/alertas/preventiveService";

import {
  lifecycleError,
} from "@/modules/monitoramento/monitoringLifecycleService";

import { baixarConfiguracaoAmbiental, baixarAvaliacaoPreventiva, formatarRotulo, formatarValor, formatarData } from "@/shared/utils/pdf/relatorioAmbiental";

import "./PreventivePanel.css";

const configurationFields = [
  ["temperatura_min_c", "Temperatura mínima (°C)"],
  ["temperatura_max_c", "Temperatura máxima (°C)"],
  ["umidade_min_percentual", "Umidade mínima (%)"],
  ["umidade_max_percentual", "Umidade máxima (%)"],
  ["intervalo_maximo_s", "Intervalo máximo operacional (s)"],
  ["cobertura_min_percentual", "Cobertura mínima (%)"],
  ["exposicao_continua_s", "Exposição contínua opcional (s)"],
].map(([name, label]) => ({ name, label }));

function DadosAmbientais({ dados }) {
  if (dados === null || dados === undefined) {
    return <p>Não informado</p>;
  }

  if (typeof dados !== "object") {
    return <span>{formatarValor(dados)}</span>;
  }

  if (Array.isArray(dados)) {
    return dados.length ? (
      <ul className="ambiental-lista">
        {dados.map((item, index) => (
          <li key={index}>
            <DadosAmbientais dados={item} />
          </li>
        ))}
      </ul>
    ) : (
      <span>Nenhum registro</span>
    );
  }

  const campos = Object.entries(dados);

  if (!campos.length) {
    return <p>Nenhum registro</p>;
  }

  return (
    <dl className="ambiental-grid">
      {campos.map(([chave, valor]) => {
        const expandido =
          (valor !== null && typeof valor === "object") ||
          ["justificativa", "referencias", "motivos",
            "limitacoes"].includes(chave) ||
          (typeof valor === "string" && valor.length > 80);

        return (
          <div
            key={chave}
            className={`ambiental-campo ${
              expandido ? "ambiental-campo--full" : ""
            }`}
          >
            <dt>{formatarRotulo(chave)}</dt>

            <dd>
              {valor !== null && typeof valor === "object" ? (
                <DadosAmbientais dados={valor} />
              ) : (
                formatarValor(valor)
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export default function PreventivePanel(props) {
  const [open, setOpen] = useState(false);

  return (
    <Card title="Avaliação preventiva e alertas">
      <div className="ambiental-aviso">
        Avaliação ambiental operacional. Risco científico
        de etileno: não avaliado. Decisões humanas não
        comprovam normalização do gás.
      </div>

      {!open ? (
        <Button
          disabled={props.busy}
          onClick={() => setOpen(true)}
        >
          Abrir avaliação preventiva e alertas
        </Button>
      ) : (
        <PreventiveWorkspace {...props} />
      )}
    </Card>
  );
}

function PreventiveWorkspace({
  session,
  trip,
  user,
  busy,
  onBusy,
}) {
  const [refresh, setRefresh] = useState(0);
  const [form, setForm] = useState(null);
  const [attempts, setAttempts] = useState({});
  const [selection, setSelection] = useState(null);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [exportandoPDF, setExportandoPDF] = useState(null);

  const writer = operationalWriter(user, trip, session);

  const mutable =
    writer && session.estado !== "CANCELADA";

  const bloqueado = busy || Boolean(exportandoPDF);

  const saved = () => {
    setForm(null);
    setSelection(null);
    setRefresh((n) => n + 1);
  };

  async function inspect(kind, record) {
    setError("");
    setSelection(null);
    onBusy(true);

    try {
      const data = await readOperationalDetail(
        session.id,
        `${kind}/${record.id}`,
        record.id
      );

      setSelection({ kind, data });
    } catch (failure) {
      setError(lifecycleError(failure));
    } finally {
      onBusy(false);
    }
  }

  async function exportarPDF(tipo, registro) {
    if (bloqueado) return;

    setExportandoPDF(`${tipo}:${registro.id}`);
    setError("");

    try {
      if (tipo === "configuracao") {
        await baixarConfiguracaoAmbiental({
          configuracao: registro,
          session,
          trip,
        });
      } else if (tipo === "avaliacao") {
        await baixarAvaliacaoPreventiva({
          avaliacao: registro,
          session,
          trip,
        });
      }
    } catch (failure) {
      console.error("Erro ao gerar PDF:", failure);

      setError(
        "Não foi possível gerar o relatório PDF. Tente novamente."
      );
    } finally {
      setExportandoPDF(null);
    }
  }

  const config = (row) => (
    <div className="ambiental-registro">
      <div className="ambiental-config-header">
        <div>
          <h3>Configuração ambiental</h3>

          <span className="ambiental-versao">
            Versão {row.versao}
          </span>

          <p>
            Registrada em: {formatarData(row.registrada_em)}
          </p>
        </div>

        <Button
          variant="secondary"
          className="ambiental-download"
          disabled={bloqueado}
          onClick={() => exportarPDF("configuracao", row)}
        >
          <FileDown size={17} />

          {exportandoPDF === `configuracao:${row.id}`
            ? "Gerando PDF..."
            : "Baixar PDF"}
        </Button>
      </div>

      <DadosAmbientais dados={row.parametros} />

      {mutable && (
        <div className="logistics-actions">
          <Button
            disabled={bloqueado}
            onClick={() =>
              setForm({
                kind: "evaluation",
                config: row,
              })
            }
          >
            Avaliar com versão {row.versao}
          </Button>
        </div>
      )}
    </div>
  );

  let fields, build, path, target;

  if (form?.kind === "configuration") {
    fields = [
      ...configurationFields,
      {
        name: "fundamento",
        label: "Fundamento",
        options: ["OPERACIONAL", "EXPERIMENTAL"],
      },
      {
        name: "prioridade",
        label: "Prioridade operacional",
        options: ["INFORMATIVO", "ATENCAO"],
      },
      {
        name: "justificativa",
        label: "Justificativa",
        multiline: true,
      },
      {
        name: "referencias",
        label: "Referências (uma por linha, até dez)",
        multiline: true,
      },
    ];

    path = "configuracoes-ambientais";

    build = (v, key) =>
      configurationPayload(v, session, key);

  } else if (form?.kind === "evaluation") {
    fields = [
      "inicio",
      "fim",
      "corte_aquisicao",
    ].map((name) => ({
      name,
      label: {
        inicio: "Início da avaliação",
        fim: "Fim da avaliação",
        corte_aquisicao: "Corte de aquisição",
      }[name],
      type: "datetime-local",
    }));

    fields.push({
      name: "revisao",
      label:
        "Revisão (vazio: última consolidada no corte; zero: sem aquisição)",
    });

    path = "avaliacoes-preventivas";

    build = (v, key) =>
      evaluationPayload(
        {
          ...v,
          configuracao_id: form.config?.id || "",
        },
        session,
        key
      );

  } else if (form?.kind === "decision") {
    fields = [
      {
        name: "justificativa",
        label: "Justificativa",
        multiline: true,
      },
    ];

    path = `alertas/${form.alert.id}/decisoes`;

    target = {
      field: "alerta_id",
      id: form.alert.id,
    };

    build = (v, key) => ({
      chave_idempotencia: key,
      acao: form.action,
      justificativa: justification(v.justificativa),
    });
  }

  const attemptKey = form
    ? `${form.kind}:${form.config?.id || form.alert?.id || "none"}:${form.action || ""}`
    : "";

  return (
    <div className="ambiental-workspace">

      <div className="ambiental-contexto">
        <p>
          Parâmetros operacionais, sem calibração
          para Tommy Atkins.
        </p>

        <DadosAmbientais
          dados={{
            ambiente: session.ambiente_aquisicao,
            maturacao: session.maturacao,
          }}
        />

        <p>
          Aplicação explícita na nova configuração.
        </p>
      </div>

      {error && (
        <p role="alert" className="ambiental-erro">
          {error}
        </p>
      )}

      <div className="logistics-actions">
        {mutable &&
          ["ADMIN", "GESTOR"].includes(user.perfil) && (
            <Button
              disabled={bloqueado}
              onClick={() =>
                setForm({ kind: "configuration" })
              }
            >
              Registrar configuração ambiental
            </Button>
          )}

        {mutable && (
          <Button
            disabled={bloqueado}
            onClick={() =>
              setForm({ kind: "evaluation" })
            }
          >
            Avaliar sem configuração
          </Button>
        )}
      </div>

      {form && (
        <OperationalForm
          key={attemptKey}
          title={
            form.kind === "configuration"
              ? "configuração ambiental"
              : form.kind === "evaluation"
                ? "avaliação preventiva"
                : `${form.action} alerta`
          }
          fields={fields}
          build={build}
          send={(payload) =>
            postOperational(
              session.id,
              path,
              payload,
              target
            )
          }
          attempt={attempts[attemptKey]}
          setAttempt={(value) =>
            setAttempts((old) => ({
              ...old,
              [attemptKey]: value,
            }))
          }
          busy={bloqueado}
          onBusy={onBusy}
          onSaved={saved}
          onCancel={() => setForm(null)}
        />
      )}

      <OperationalPage
        sessionId={session.id}
        path="configuracoes-ambientais"
        collection="configuracoes"
        title="Configurações ambientais"
        refresh={refresh}
        busy={bloqueado}
        renderRecord={config}
      />

      <OperationalPage
        sessionId={session.id}
        path="avaliacoes-preventivas"
        collection="avaliacoes"
        title="Avaliações preventivas"
        refresh={refresh}
        busy={bloqueado}
        renderRecord={(row) => (
          <div className="ambiental-registro">
            <DadosAmbientais
              dados={{
                executada_em: row.executada_em,
                revisao: row.revisao,
                status: row.resultado?.status,
              }}
            />

            <Button
              disabled={bloqueado}
              onClick={() =>
                inspect("avaliacoes-preventivas", row)
              }
            >
              Consultar avaliação
            </Button>
          </div>
        )}
      />

      <Select
        label="Situação dos alertas"
        value={statusFilter}
        disabled={bloqueado}
        onChange={(event) =>
          setStatusFilter(event.target.value)
        }
        options={[
          { value: "", label: "Todas" },
          ...[
            "ABERTO",
            "EM_ANALISE",
            "RESOLVIDO",
            "DESCARTADO",
          ].map((value) => ({
            value,
            label: formatarValor(value),
          })),
        ]}
      />

      <OperationalPage
        key={statusFilter}
        sessionId={session.id}
        path={`alertas${statusFilter ? `?status=${statusFilter}` : ""}`}
        collection="alertas"
        title="Alertas da sessão"
        refresh={refresh}
        busy={bloqueado}
        renderRecord={(row) => (
          <div className="ambiental-registro">
            <DadosAmbientais
              dados={{
                tipo: row.tipo,
                nivel: row.nivel,
                status: row.status,
              }}
            />

            <Button
              disabled={bloqueado}
              onClick={() => inspect("alertas", row)}
            >
              Consultar alerta
            </Button>
          </div>
        )}
      />

      {selection?.kind === "avaliacoes-preventivas" && (
        <Card title="Avaliação preventiva">
          <div className="ambiental-config-header">
            <div>
              <h3>Resultado da avaliação</h3>

              <p>
                Revisão {selection.data.revisao}
              </p>
            </div>

            <Button
              variant="secondary"
              className="ambiental-download"
              disabled={bloqueado}
              onClick={() =>
                exportarPDF("avaliacao", selection.data)
              }
            >
              <FileDown size={17} />

              {exportandoPDF ===
                `avaliacao:${selection.data.id}`
                ? "Gerando PDF..."
                : "Baixar PDF"}
            </Button>
          </div>

          <DadosAmbientais
            dados={{
              inicio: selection.data.inicio,
              fim: selection.data.fim,
              corte_aquisicao:
                selection.data.corte_aquisicao,
              revisao: selection.data.revisao,
            }}
          />

          <h4 className="ambiental-subtitulo">
            Resultado operacional
          </h4>

          <DadosAmbientais
            dados={selection.data.resultado}
          />

          <details className="ambiental-detalhes">
            <summary>
              Dados utilizados na avaliação
            </summary>

            <DadosAmbientais
              dados={selection.data.entrada_snapshot}
            />
          </details>
        </Card>
      )}

      {selection?.kind === "alertas" && (
        <Card title="Decisão e evidências do alerta">

          <DadosAmbientais
            dados={{
              tipo: selection.data.tipo,
              status: selection.data.status,
              risco_etileno: "NAO_AVALIADO",
            }}
          />

          <div className="logistics-actions">
            {writer &&
              alertActions(selection.data.status).map(
                (action) => (
                  <Button
                    key={action}
                    disabled={bloqueado}
                    onClick={() =>
                      setForm({
                        kind: "decision",
                        action,
                        alert: selection.data,
                      })
                    }
                  >
                    {action}
                  </Button>
                )
              )}
          </div>

          <OperationalPage
            key={`${selection.data.id}:decisions`}
            sessionId={session.id}
            path={`alertas/${selection.data.id}/decisoes`}
            collection="decisoes"
            title="Decisões humanas"
            busy={bloqueado}
            renderRecord={(row) => (
              <>
                <p>
                  {row.acao} · {row.estado_anterior}
                  {" → "}
                  {row.estado_posterior}
                </p>

                <p>
                  {formatarData(row.registrada_em)}
                  {" · Autor "}
                  {row.usuario_id}
                </p>

                <p>{row.justificativa}</p>
              </>
            )}
          />

          <OperationalPage
            key={`${selection.data.id}:evidence`}
            sessionId={session.id}
            path={`alertas/${selection.data.id}/evidencias`}
            collection="evidencias"
            title="Evidências do alerta"
            busy={bloqueado}
            renderRecord={(row) => (
              <>
                <p>Avaliação {row.avaliacao_id}</p>
                <Evidence value={row.evidencia} />
              </>
            )}
          />

        </Card>
      )}

    </div>
  );
}