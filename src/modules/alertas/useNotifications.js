import { useEffect, useState } from "react";

import { obterThingSpeakIA } from "@/modules/inteligencia/inteligenciaService";
import { capabilities } from "@/shared/services/capabilities";

const INTERVALO = 30000;
const LIMITE_RECENCIA = 120000;
const MAX_NOTIFICACOES = 50;

export default function useNotifications(user) {

  const userId = user?.id;

  const autorizado = Boolean(
    userId &&
    capabilities(user).readGlobalIntegration
  );

  const [estado, setEstado] = useState({
    userId: null,
    itens: [],
    erro: "",
    carregando: false,
  });

  useEffect(() => {

    setEstado({
      userId,
      itens: [],
      erro: "",
      carregando: autorizado,
    });

    if (!autorizado) return;

    let ativo = true;
    let timer;
    let bloqueado = false;

    async function consultar() {

      if (!ativo || bloqueado) return;

      try {

        const dados = await obterThingSpeakIA();

        if (!ativo) return;

        const horario = new Date(
          dados?.ultima_medicao
        ).getTime();

        const idade = Date.now() - horario;

        const recente =
          dados?.dados_recentes === true &&
          Number.isFinite(horario) &&
          idade >= 0 &&
          idade <= LIMITE_RECENCIA;

        const anomalia =
          recente &&
          dados?.resultado?.anomalia === true;

        setEstado((anterior) => {

          if (anterior.userId !== userId) {
            return anterior;
          }

          if (!anomalia) {
            return {
              ...anterior,
              carregando: false,
              erro: "",
            };
          }

          const id =
            `ia:${dados.canal ?? "global"}:${horario}`;

          const existe = anterior.itens.some(
            (item) => item.id === id
          );

          if (existe) {
            return {
              ...anterior,
              carregando: false,
              erro: "",
            };
          }

          const notificacao = {
            id,

            titulo: "Anomalia ambiental detectada",

            descricao:
              dados.resultado.recomendacao ||
              "A IA sinalizou um comportamento anômalo nas medições.",

            data: dados.ultima_medicao,

            lida: false,
          };

          return {
            ...anterior,

            carregando: false,

            erro: "",

            itens: [
              notificacao,
              ...anterior.itens,
            ].slice(0, MAX_NOTIFICACOES),
          };
        });

      } catch (error) {

        if (!ativo) return;

        const status = error?.response?.status;

        if (status === 401 || status === 403) {
          bloqueado = true;
        }

        setEstado((anterior) => ({
          ...anterior,

          carregando: false,

          itens: bloqueado
            ? []
            : anterior.itens,

          erro: bloqueado
            ? "Consulta de anomalias não autorizada."
            : "Não foi possível atualizar as notificações.",
        }));

      } finally {

        if (ativo && !bloqueado) {
          timer = setTimeout(
            consultar,
            INTERVALO
          );
        }
      }
    }

    consultar();

    return () => {
      ativo = false;
      clearTimeout(timer);
    };

  }, [userId, autorizado]);


  const notificacoes =
    autorizado && estado.userId === userId
      ? estado.itens
      : [];


  const naoLidas = notificacoes.filter(
    (item) => !item.lida
  ).length;


  function marcarComoLida(id) {

    setEstado((anterior) => ({
      ...anterior,

      itens: anterior.itens.map((item) =>
        item.id === id
          ? {
              ...item,
              lida: true,
            }
          : item
      ),
    }));
  }


  function marcarTodasComoLidas() {

    setEstado((anterior) => ({
      ...anterior,

      itens: anterior.itens.map((item) => ({
        ...item,
        lida: true,
      })),
    }));
  }


  return {

    notificacoes,

    naoLidas,

    autorizado,

    erro:
      autorizado && estado.userId === userId
        ? estado.erro
        : "",

    carregando:
      autorizado && estado.userId === userId
        ? estado.carregando
        : false,

    marcarComoLida,

    marcarTodasComoLidas,
  };
}