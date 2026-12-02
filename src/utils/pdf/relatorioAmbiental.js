import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import logoChicoSense from "../../assets/chicosense-branco-250x80.png";

const CORES = {
  escuro: [41, 51, 67],
  verde: [197, 245, 27],
  cinza: [100, 116, 139],
  fundo: [241, 245, 249],
  branco: [255, 255, 255],
};

const ROTULOS = {
  id: "Identificador",
  ambiente: "Ambiente",
  ambiente_aquisicao: "Ambiente de aquisição",
  fundamento: "Fundamento",
  prioridade: "Prioridade operacional",
  maturacao: "Maturação",
  justificativa: "Justificativa",
  referencias: "Referências",
  temperatura_min_c: "Temperatura mínima (°C)",
  temperatura_max_c: "Temperatura máxima (°C)",
  umidade_min_percentual: "Umidade mínima (%)",
  umidade_max_percentual: "Umidade máxima (%)",
  intervalo_maximo_s: "Intervalo máximo operacional (s)",
  cobertura_min_percentual: "Cobertura mínima (%)",
  exposicao_continua_s: "Exposição contínua (s)",
  cobertura_percentual: "Cobertura (%)",
  risco_etileno: "Risco de etileno",
  configuracao_id: "Configuração ambiental",
  registrada_em: "Data de registro",
  executada_em: "Data da avaliação",
  corte_aquisicao: "Corte de aquisição",
  inicio: "Início",
  fim: "Fim",
  revisao: "Revisão",
  status: "Situação",
  motivos: "Motivos",
  limitacoes: "Limitações",
  versao: "Versão",
};

const VALORES = {
  LABORATORIO: "Laboratório",
  TRANSPORTE_REFRIGERADO: "Transporte refrigerado",
  EXPERIMENTAL: "Experimental",
  OPERACIONAL: "Operacional",
  INFORMATIVO: "Informativo",
  ATENCAO: "Atenção",
  CRITICO: "Crítico",
  MISTA: "Mista",
  NAO_AVALIADO: "Não avaliado",
  SEM_ESTIMATIVA: "Sem estimativa",
  DADOS_INSUFICIENTES: "Dados insuficientes",
  COBERTURA_INSUFICIENTE: "Cobertura insuficiente",
  ABERTO: "Aberto",
  EM_ANALISE: "Em análise",
  RESOLVIDO: "Resolvido",
  DESCARTADO: "Descartado",
};

export function formatarRotulo(chave) {
  const texto = String(chave);

  return (
    ROTULOS[texto] ||
    texto
      .replace(/_/g, " ")
      .replace(/^./, (letra) => letra.toUpperCase())
  );
}

export function formatarData(valor) {
  if (!valor) return "Não informado";

  const data = new Date(valor);

  if (Number.isNaN(data.getTime())) {
    return String(valor);
  }

  return data.toLocaleString("pt-BR", {
    timeZone: "America/Recife",
  });
}

export function formatarValor(valor) {
  if (
    valor === null ||
    valor === undefined ||
    valor === ""
  ) {
    return "Não informado";
  }

  if (typeof valor === "boolean") {
    return valor ? "Sim" : "Não";
  }

  if (typeof valor === "number") {
    return Number.isFinite(valor)
      ? valor.toLocaleString("pt-BR", {
          maximumFractionDigits: 10,
        })
      : "Não informado";
  }

  if (typeof valor === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(valor)) {
      return formatarData(valor);
    }

    return VALORES[valor] || valor;
  }

  return String(valor);
}

function criarLinhas(valor, prefixo = "") {
  if (Array.isArray(valor)) {
    if (!valor.length) {
      return [[prefixo || "Registros", "Nenhum registro"]];
    }

    return valor.flatMap((item, index) =>
      criarLinhas(
        item,
        `${prefixo || "Item"} ${index + 1}`
      )
    );
  }

  if (valor !== null && typeof valor === "object") {
    const entradas = Object.entries(valor);

    if (!entradas.length) {
      return [[prefixo || "Informações", "Nenhum registro"]];
    }

    return entradas.flatMap(([chave, item]) => {
      const rotulo = formatarRotulo(chave);

      return criarLinhas(
        item,
        prefixo ? `${prefixo} / ${rotulo}` : rotulo
      );
    });
  }

  return [[prefixo || "Informação", formatarValor(valor)]];
}

async function carregarLogo() {
  const resposta = await fetch(logoChicoSense);

  if (!resposta.ok) {
    throw new Error("Não foi possível carregar a logo.");
  }

  const blob = await resposta.blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () =>
      reject(new Error("Erro na leitura da logo."));

    reader.readAsDataURL(blob);
  });
}

function desenharCabecalho(doc, logo, titulo) {
  const largura = doc.internal.pageSize.getWidth();

  doc.setFillColor(...CORES.escuro);
  doc.rect(0, 0, largura, 43, "F");

  doc.addImage(logo, "PNG", 14, 7, 50, 16);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...CORES.verde);

  doc.text("RELATÓRIO TÉCNICO", largura - 14, 14, {
    align: "right",
  });

  doc.setFontSize(17);
  doc.setTextColor(...CORES.branco);
  doc.text(titulo, 14, 34);

  doc.setFillColor(...CORES.verde);
  doc.rect(0, 43, largura, 2, "F");
}

function adicionarSecao(doc, titulo, dados, y) {
  const altura = doc.internal.pageSize.getHeight();

  if (y + 30 > altura - 22) {
    doc.addPage();
    y = 55;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...CORES.escuro);
  doc.text(titulo, 14, y);

  autoTable(doc, {
    startY: y + 5,

    head: [["Informação", "Descrição"]],
    body: criarLinhas(dados),

    theme: "striped",

    margin: {
      top: 55,
      bottom: 22,
      left: 14,
      right: 14,
    },

    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 4,
      overflow: "linebreak",
      valign: "top",
      textColor: CORES.escuro,
    },

    headStyles: {
      fillColor: CORES.escuro,
      textColor: CORES.branco,
      fontStyle: "bold",
    },

    alternateRowStyles: {
      fillColor: CORES.fundo,
    },

    columnStyles: {
      0: {
        cellWidth: 65,
        fontStyle: "bold",
      },
    },
  });

  return doc.lastAutoTable.finalY + 12;
}

function adicionarAviso(doc, y) {
  const largura = doc.internal.pageSize.getWidth();
  const altura = doc.internal.pageSize.getHeight();

  const aviso =
    "Documento de caráter operacional e experimental. " +
    "Não comprova deterioração da carga, concentração " +
    "de etileno ou necessidade de acionamento de exaustão.";

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  const linhas = doc.splitTextToSize(aviso, largura - 38);
  const alturaCaixa = 14 + linhas.length * 4;

  if (y + alturaCaixa > altura - 22) {
    doc.addPage();
    y = 55;
  }

  doc.setFillColor(...CORES.fundo);

  doc.roundedRect(
    14,
    y,
    largura - 28,
    alturaCaixa,
    2,
    2,
    "F"
  );

  doc.setTextColor(...CORES.escuro);
  doc.setFont("helvetica", "bold");
  doc.text("Limitações da avaliação", 19, y + 7);

  doc.setFont("helvetica", "normal");
  doc.text(linhas, 19, y + 13);
}

function identificarOperacao(session, trip) {
  return {
    "ID da sessão": session?.id,
    "ID da viagem": trip?.id ?? session?.viagem_id,
    "ID da carga": session?.carga_id,
  };
}

function finalizarDocumento(doc, logo, titulo, arquivo) {
  const total = doc.getNumberOfPages();

  for (let pagina = 1; pagina <= total; pagina++) {
    doc.setPage(pagina);

    desenharCabecalho(doc, logo, titulo);

    const largura = doc.internal.pageSize.getWidth();
    const altura = doc.internal.pageSize.getHeight();

    doc.setDrawColor(...CORES.cinza);
    doc.setLineWidth(0.2);
    doc.line(14, altura - 17, largura - 14, altura - 17);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...CORES.cinza);

    doc.text(
      "ChicoSense | Monitoramento ambiental",
      14,
      altura - 10
    );

    doc.text(
      `Página ${pagina} de ${total}`,
      largura - 14,
      altura - 10,
      { align: "right" }
    );
  }

  doc.save(arquivo);
}

export async function baixarConfiguracaoAmbiental({
  configuracao,
  session,
  trip,
}) {
  if (!configuracao?.id) {
    throw new Error("Configuração ambiental inválida.");
  }

  const logo = await carregarLogo();

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const titulo = "Configuração ambiental";

  let y = 55;

  y = adicionarSecao(
    doc,
    "01. Identificação do documento",
    {
      "ID da configuração": configuracao.id,
      "Versão": configuracao.versao,
      "Registrada em": formatarData(
        configuracao.registrada_em
      ),
      "Emitido em": formatarData(new Date()),
    },
    y
  );

  y = adicionarSecao(
    doc,
    "02. Identificação da operação",
    identificarOperacao(session, trip),
    y
  );

  y = adicionarSecao(
    doc,
    "03. Parâmetros ambientais",
    configuracao.parametros,
    y
  );

  adicionarAviso(doc, y);

  finalizarDocumento(
    doc,
    logo,
    titulo,
    `ChicoSense-Configuracao-V${configuracao.versao ?? "NA"}-${configuracao.id}.pdf`
  );
}

export async function baixarAvaliacaoPreventiva({
  avaliacao,
  session,
  trip,
}) {
  if (!avaliacao?.id) {
    throw new Error("Avaliação preventiva inválida.");
  }

  const logo = await carregarLogo();

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const titulo = "Avaliação preventiva";

  let y = 55;

  y = adicionarSecao(
    doc,
    "01. Identificação do documento",
    {
      "ID da avaliação": avaliacao.id,
      "Executada em": formatarData(avaliacao.executada_em),
      "Início": formatarData(avaliacao.inicio),
      "Fim": formatarData(avaliacao.fim),
      "Corte de aquisição": formatarData(
        avaliacao.corte_aquisicao
      ),
      "Revisão": avaliacao.revisao,
      "Emitido em": formatarData(new Date()),
    },
    y
  );

  y = adicionarSecao(
    doc,
    "02. Identificação da operação",
    identificarOperacao(session, trip),
    y
  );

  y = adicionarSecao(
    doc,
    "03. Resultado da avaliação",
    avaliacao.resultado,
    y
  );

  y = adicionarSecao(
    doc,
    "04. Dados utilizados na avaliação",
    avaliacao.entrada_snapshot,
    y
  );

  adicionarAviso(doc, y);

  finalizarDocumento(
    doc,
    logo,
    titulo,
    `ChicoSense-Avaliacao-${avaliacao.id}.pdf`
  );
}