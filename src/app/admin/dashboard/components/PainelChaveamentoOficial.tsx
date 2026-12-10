'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Shuffle,
  Lock,
  Printer,
  Trash2,
  Plus,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Trophy,
  Table2,
  Users,
  X,
  Eye,
  Sparkles,
  Check,
  Flag,
} from 'lucide-react';
import { Atleta, Escola, InscricaoEquipe, ModalidadeConfig } from '@/types/jegd';
import {
  ArtilhariaEventoItem,
  ChaveamentoEventoItem,
  PartidaEventoItem,
} from '@/types/eventos';
import { EventosApi, CATEGORIAS_EVENTOS } from '@/lib/eventos-service';
import {
  auditarCategoriaParaChaveamento,
  descreverEstruturaMataMata,
  gerarSeedAuditavel,
  gerarChaveamentoColetivoOuTenisMesa,
  gerarBalizamentoAtletismo,
  avancarFaseAtletismo,
  calcularPodioAtletismoProva,
  coletarAtletasProvaAtletismo,
  montarFinalManualAtletismo,
  aplicarPodioManualAtletismo,
  gerarTorneioXadrezInicial,
  gerarProximaRodadaSuica,
  calcularClassificacaoXadrez,
  normalizarCodigoModalidade,
  ParticipanteChaveamento,
  ProvaAtletismoBalizamento,
  FaseAtletismo,
  EstruturaXadrez,
  FinalizacaoCampeonato,
  SubModeloMataMata,
} from '@/lib/chaveamento-service';
import { gerarPdfChaveamentoOficial, gerarPdfChaveamentoVisual } from '@/lib/pdf/tabela-jogos';
import { SumulaChamadaService, CategoriaSumulaData } from '@/lib/pdf/sumula-chamada';
import { JegdStorage } from '@/lib/storage';
import { ChaveamentoInterativo } from './ChaveamentoInterativo';
import { ModalConfigCadernoAtletismo, OpcoesCadernoAtletismo } from './ModalConfigCadernoAtletismo';

const MODALIDADES_OFICIAIS = [
  { codigo: 'futsal', nome: 'Futsal' },
  { codigo: 'futebol_campo', nome: 'Futebol de Campo' },
  { codigo: 'queimada', nome: 'Queimada' },
  { codigo: 'beach_soccer', nome: 'Beach Soccer' },
  { codigo: 'voleibol', nome: 'Voleibol' },
  { codigo: 'tenis_mesa', nome: 'Tênis de Mesa' },
  { codigo: 'atletismo', nome: 'Atletismo' },
  { codigo: 'xadrez', nome: 'Xadrez' },
];

const MODALIDADES_PONTOS_CORRIDOS = ['futsal', 'futebol_campo'];

type ModeloEscolha = 'MATA_MATA' | 'BERGER_UNICO' | 'GRUPOS_MATA_MATA' | 'SUICO_XADREZ';

interface PainelChaveamentoOficialProps {
  municipioId?: string;
  escolas: Escola[];
  atletas: Atleta[];
  inscricoes: InscricaoEquipe[];
  modalidades?: ModalidadeConfig[];
  partidas: PartidaEventoItem[];
  chaveamentos: ChaveamentoEventoItem[];
  artilharia?: ArtilhariaEventoItem[];
  onAtualizado: () => Promise<void>;
}

export function PainelChaveamentoOficial({
  municipioId,
  escolas,
  atletas,
  inscricoes,
  modalidades,
  partidas,
  chaveamentos,
  artilharia = [],
  onAtualizado,
}: PainelChaveamentoOficialProps) {
  const hojeIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Filtro simples dos chaveamentos criados
  const [filtroModLista, setFiltroModLista] = useState<string>('TODAS');
  const [chaveamentoExpandidoId, setChaveamentoExpandidoId] = useState<string | null>(
    chaveamentos[0]?.id || null
  );

  // Modal compacto "+ Novo Chaveamento"
  const [modalNovoAberto, setModalNovoAberto] = useState(false);
  const [mostrarAgenda, setMostrarAgenda] = useState(false);

  const [modCodigo, setModCodigo] = useState('futsal');
  const [categoria, setCategoria] = useState('INFANTIL');
  const [sexo, setSexo] = useState('MASCULINO');
  const [modelo, setModelo] = useState<ModeloEscolha>('MATA_MATA');
  const [subModeloMataMata, setSubModeloMataMata] = useState<SubModeloMataMata>('LADOS_OPOSTOS');
  const [incluirTerceiroLugar, setIncluirTerceiroLugar] = useState(true);
  const [dataEvento, setDataEvento] = useState(hojeIso);
  const [horaInicio, setHoraInicio] = useState('08:30');
  const [intervaloMinutos, setIntervaloMinutos] = useState(30);
  const [quadrasStr, setQuadrasStr] = useState('Quadra 01, Quadra 02');
  const [rodadasXadrez, setRodadasXadrez] = useState(5);
  const [raiasAtletismo, setRaiasAtletismo] = useState(5);
  const [excluidosIds, setExcluidosIds] = useState<string[]>([]);

  const [salvando, setSalvando] = useState(false);
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<string | null>(null);
  const [participanteInspecionado, setParticipanteInspecionado] = useState<ParticipanteChaveamento | null>(null);
  const [selecaoFinalAtletismo, setSelecaoFinalAtletismo] = useState<Record<string, string[]>>({});
  const [editorFinalistasAberto, setEditorFinalistasAberto] = useState<string | null>(null);
  const [podioRapidoAtletismo, setPodioRapidoAtletismo] = useState<
    Record<string, { ouroId: string; prataId: string; bronzeId: string }>
  >({});
  const [modalCadernoAtletismoAberto, setModalCadernoAtletismoAberto] = useState(false);

  const modObj = useMemo(
    () => MODALIDADES_OFICIAIS.find((m) => m.codigo === modCodigo) || MODALIDADES_OFICIAIS[0],
    [modCodigo]
  );

  const permitePontosCorridos = MODALIDADES_PONTOS_CORRIDOS.includes(modObj.codigo);

  // Se trocar para modalidade que não usa pontos corridos, volta para Mata-Mata
  useEffect(() => {
    if (!permitePontosCorridos && modelo === 'BERGER_UNICO') {
      setModelo('MATA_MATA');
    }
  }, [permitePontosCorridos, modelo]);

  const auditoria = useMemo(() => {
    return auditarCategoriaParaChaveamento({
      modalidadeCodigo: modObj.codigo,
      modalidadeNome: modObj.nome,
      categoria,
      sexo,
      escolas,
      atletas,
      inscricoes,
      modalidades,
    });
  }, [modObj, categoria, sexo, escolas, atletas, inscricoes, modalidades]);

  // Auto-desmarca equipes com 0 atletas ou abaixo do mínimo ao trocar categoria
  useEffect(() => {
    const irregulares = auditoria.participantes
      .filter(
        (p) =>
          (p.totalAtletas !== undefined && p.totalAtletas === 0) ||
          p.alertas.some((al) => al.includes('Abaixo do mínimo'))
      )
      .map((p) => p.id);
    setExcluidosIds(irregulares);
  }, [modObj.codigo, categoria, sexo, auditoria.participantes.length]);

  const participantesAtivos = useMemo(
    () => auditoria.participantes.filter((p) => !excluidosIds.includes(p.id)),
    [auditoria.participantes, excluidosIds]
  );

  const chaveamentoDuplicado = useMemo(
    () =>
      chaveamentos.find(
        (c) =>
          normalizarCodigoModalidade(c.modalidadeCodigo) === normalizarCodigoModalidade(modObj.codigo) &&
          c.categoria === categoria &&
          c.sexo === sexo
      ) || null,
    [chaveamentos, modObj.codigo, categoria, sexo]
  );

  const toggleParticipante = (id: string) => {
    setExcluidosIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // Modalidades que possuem chaveamentos criados (para o filtro limpo)
  const modsNosChaveamentos = useMemo(() => {
    const set = new Set<string>();
    chaveamentos.forEach((c) => set.add(normalizarCodigoModalidade(c.modalidadeCodigo)));
    return MODALIDADES_OFICIAIS.filter((m) => set.has(m.codigo));
  }, [chaveamentos]);

  const chaveamentosFiltrados = useMemo(() => {
    if (filtroModLista === 'TODAS') return chaveamentos;
    return chaveamentos.filter(
      (c) => normalizarCodigoModalidade(c.modalidadeCodigo) === filtroModLista
    );
  }, [chaveamentos, filtroModLista]);

  // 1 CLIQUE: Sortear & Criar Agora!
  const handleSortearECriarAgora = async () => {
    const norm = normalizarCodigoModalidade(modObj.codigo);
    const novaSeed = gerarSeedAuditavel();
    const currentUser = JegdStorage.getCurrentUser();
    const operador = currentUser?.nome || 'Coordenação SEMED';

    let formatoFinal: string = modelo;
    let estruturaPayload: any = {};
    let partidasGeradas: any[] = [];

    if (norm === 'atletismo') {
      if (participantesAtivos.length === 0) {
        alert('Nenhum atleta inscrito em Atletismo para esta categoria/naipe.');
        return;
      }
      formatoFinal = 'BALIZAMENTO_ATLETISMO';
      estruturaPayload = {
        provas: gerarBalizamentoAtletismo({
          participantes: participantesAtivos,
          seed: novaSeed,
          maxRaiasPorSerie: Number(raiasAtletismo) || 5,
        }),
      };
    } else if (norm === 'xadrez' && modelo === 'SUICO_XADREZ') {
      if (participantesAtivos.length < 2) {
        alert('Selecione pelo menos 2 enxadristas.');
        return;
      }
      formatoFinal = 'SUICO_XADREZ';
      estruturaPayload = gerarTorneioXadrezInicial({
        participantes: participantesAtivos,
        seed: novaSeed,
        totalRodadas: rodadasXadrez,
      });
    } else {
      if (participantesAtivos.length < 2) {
        alert('Selecione pelo menos 2 equipes/participantes.');
        return;
      }

      const formatoColetivo: 'GRUPOS_MATA_MATA' | 'MATA_MATA' | 'BERGER_UNICO' | 'FINAL_DIRETA' | 'GRUPOS_TENIS_MESA' =
        norm === 'xadrez'
          ? participantesAtivos.length === 2
            ? 'FINAL_DIRETA'
            : 'MATA_MATA'
          : modelo === 'BERGER_UNICO'
          ? 'BERGER_UNICO'
          : norm === 'tenis_mesa'
          ? modelo === 'MATA_MATA'
            ? 'MATA_MATA'
            : 'GRUPOS_TENIS_MESA'
          : participantesAtivos.length === 2
          ? 'FINAL_DIRETA'
          : modelo === 'MATA_MATA'
          ? 'MATA_MATA'
          : participantesAtivos.length <= 5
          ? 'BERGER_UNICO'
          : 'GRUPOS_MATA_MATA';

      formatoFinal = formatoColetivo;
      const maxNumExistente = partidas.reduce((max, p) => Math.max(max, p.numeroJogo || 0), 0);
      const gerado = gerarChaveamentoColetivoOuTenisMesa({
        participantes: participantesAtivos,
        modalidadeCodigo: norm,
        modalidadeNome: modObj.nome,
        categoria,
        sexo,
        formato: formatoColetivo,
        subModeloMataMata,
        seed: novaSeed,
        dataEvento,
        horaInicio,
        intervaloMinutos: Number(intervaloMinutos) || 30,
        quadras: quadrasStr.split(','),
        numeroJogoInicial: maxNumExistente + 1,
        incluirTerceiroLugar,
      });
      estruturaPayload = {
        grupos: gerado.grupos,
        ...(gerado.layoutMataMata ? { layoutMataMata: gerado.layoutMataMata } : {}),
      };
      partidasGeradas = gerado.partidas;
    }

    try {
      setSalvando(true);
      const res = await EventosApi.criar('chaveamento', {
        municipioId,
        substituirExistenteId: chaveamentoDuplicado?.id || null,
        modalidadeCodigo: norm,
        modalidadeNome: modObj.nome,
        categoria,
        sexo,
        formato: formatoFinal,
        seed: novaSeed,
        status: 'RASCUNHO',
        criadoPor: operador,
        auditoriaJson: JSON.stringify({
          semaforo: auditoria.semaforo,
          resumo: auditoria.resumo,
          geradoEm: new Date().toISOString(),
        }),
        estruturaJson: JSON.stringify(estruturaPayload),
        partidas: partidasGeradas,
      });
      setModalNovoAberto(false);
      await onAtualizado();
      if (res?.chaveamento?.id) {
        setChaveamentoExpandidoId(res.chaveamento.id);
      }
    } catch (err: any) {
      alert(err?.message || 'Erro ao criar chaveamento');
    } finally {
      setSalvando(false);
    }
  };

  // Re-sortear em 1 clique um chaveamento que ainda não teve jogos iniciados
  const handleResortearExistente = async (ch: ChaveamentoEventoItem) => {
    const norm = normalizarCodigoModalidade(ch.modalidadeCodigo);
    let estrutura: any = null;
    try {
      estrutura = ch.estruturaJson ? JSON.parse(ch.estruturaJson) : null;
    } catch {
      estrutura = null;
    }
    const participantesOriginais: ParticipanteChaveamento[] = Array.isArray(estrutura?.grupos)
      ? estrutura.grupos.flatMap((g: any) => g.participantes || [])
      : [];

    if (participantesOriginais.length < 2) {
      alert('Não foi possível identificar os participantes para re-sortear.');
      return;
    }

    const subModeloSalvo: SubModeloMataMata =
      estrutura?.layoutMataMata === 'QUARTAS_REPESCAGEM' ||
      estrutura?.layoutMataMata === 'PADRAO_BYE' ||
      estrutura?.layoutMataMata === 'LADOS_OPOSTOS'
        ? estrutura.layoutMataMata
        : 'LADOS_OPOSTOS';

    const novaSeed = gerarSeedAuditavel();
    const maxNumExistente = partidas.reduce((max, p) => Math.max(max, p.numeroJogo || 0), 0);
    const gerado = gerarChaveamentoColetivoOuTenisMesa({
      participantes: participantesOriginais,
      modalidadeCodigo: norm,
      modalidadeNome: ch.modalidadeNome,
      categoria: ch.categoria,
      sexo: ch.sexo,
      formato: ch.formato as any,
      subModeloMataMata: subModeloSalvo,
      seed: novaSeed,
      dataEvento: hojeIso,
      horaInicio,
      intervaloMinutos: Number(intervaloMinutos) || 30,
      quadras: quadrasStr.split(','),
      numeroJogoInicial: maxNumExistente + 1,
      incluirTerceiroLugar,
    });

    try {
      setSalvando(true);
      const res = await EventosApi.criar('chaveamento', {
        municipioId: municipioId || ch.municipioId,
        substituirExistenteId: ch.id,
        modalidadeCodigo: norm,
        modalidadeNome: ch.modalidadeNome,
        categoria: ch.categoria,
        sexo: ch.sexo,
        formato: ch.formato,
        seed: novaSeed,
        status: 'RASCUNHO',
        criadoPor: ch.criadoPor,
        auditoriaJson: ch.auditoriaJson,
        estruturaJson: JSON.stringify({
          grupos: gerado.grupos,
          ...(gerado.layoutMataMata ? { layoutMataMata: gerado.layoutMataMata } : {}),
        }),
        partidas: gerado.partidas,
      });
      await onAtualizado();
      if (res?.chaveamento?.id) {
        setChaveamentoExpandidoId(res.chaveamento.id);
      }
    } catch (err: any) {
      alert(err?.message || 'Erro ao re-sortear');
    } finally {
      setSalvando(false);
    }
  };

  const handleCongelarChaveamento = async (ch: ChaveamentoEventoItem) => {
    try {
      setSalvando(true);
      await EventosApi.atualizar('chaveamento', ch.id, { status: 'CONGELADO' });
      await onAtualizado();
    } catch (err: any) {
      alert(err.message || 'Erro ao congelar');
    } finally {
      setSalvando(false);
    }
  };

  const handleExcluirChaveamento = async (ch: ChaveamentoEventoItem) => {
    try {
      setSalvando(true);
      await EventosApi.excluir('chaveamento', ch.id, { excluirPartidas: '1' });
      setConfirmandoExclusaoId(null);
      if (chaveamentoExpandidoId === ch.id) setChaveamentoExpandidoId(null);
      await onAtualizado();
    } catch (err: any) {
      alert(err.message || 'Erro ao excluir');
    } finally {
      setSalvando(false);
    }
  };

  // Xadrez inline
  const handleAtualizarMesaXadrez = async (
    ch: ChaveamentoEventoItem,
    rodadaNum: number,
    mesaNum: number,
    resultado: 'PENDENTE' | '1-0' | '0-1' | '0.5-0.5' | 'BYE'
  ) => {
    try {
      const est: EstruturaXadrez = JSON.parse(ch.estruturaJson || '{}');
      const novasRodadas = est.rodadas.map((r) =>
        r.numero === rodadaNum
          ? { ...r, mesas: r.mesas.map((m) => (m.mesa === mesaNum ? { ...m, resultado } : m)) }
          : r
      );
      await EventosApi.atualizar('chaveamento', ch.id, {
        estruturaJson: JSON.stringify({ ...est, rodadas: novasRodadas }),
      });
      await onAtualizado();
    } catch (err: any) {
      alert(err.message || 'Erro ao atualizar mesa');
    }
  };

  const handleGerarProximaRodadaXadrez = async (ch: ChaveamentoEventoItem) => {
    try {
      const est: EstruturaXadrez = JSON.parse(ch.estruturaJson || '{}');
      setSalvando(true);
      const novaEst = gerarProximaRodadaSuica(est);
      await EventosApi.atualizar('chaveamento', ch.id, {
        estruturaJson: JSON.stringify(novaEst),
      });
      await onAtualizado();
    } catch (err: any) {
      alert(err.message || 'Erro ao gerar próxima rodada');
    } finally {
      setSalvando(false);
    }
  };

  const handleFinalizarXadrez = async (ch: ChaveamentoEventoItem) => {
    try {
      const est: EstruturaXadrez = JSON.parse(ch.estruturaJson || '{}');
      const ranking = calcularClassificacaoXadrez(est);
      if (ranking.length === 0) {
        alert('Não há classificação calculada para finalizar o torneio de Xadrez.');
        return;
      }

      const mapJogador = (linha?: typeof ranking[number]) => {
        if (!linha) return null;
        const jog = est.jogadores?.find((j) => j.id === linha.id);
        return {
          escolaId: jog?.escolaId || linha.id,
          nome: `${linha.nome} (${linha.sigla})`,
          sigla: linha.sigla || linha.nome,
          escolaNome: jog?.escolaNome || linha.sigla || linha.nome,
          atletaNome: linha.nome,
        };
      };

      const primeiro = mapJogador(ranking[0]);
      const segundo = mapJogador(ranking[1]);
      const terceiro = mapJogador(ranking[2]);

      const resumoPodio = [
        primeiro ? `🥇 1º: ${primeiro.nome}` : null,
        segundo ? `🥈 2º: ${segundo.nome}` : null,
        terceiro ? `🥉 3º: ${terceiro.nome}` : null,
      ]
        .filter(Boolean)
        .join('\n');

      if (!confirm(`Finalizar torneio de Xadrez e lançar medalhas oficiais?\n\n${resumoPodio}`)) {
        return;
      }

      setSalvando(true);
      const finalizacao: FinalizacaoCampeonato = {
        campeao: primeiro ? { escolaId: primeiro.escolaId, nome: primeiro.nome, sigla: primeiro.sigla } : null,
        vice: segundo ? { escolaId: segundo.escolaId, nome: segundo.nome, sigla: segundo.sigla } : null,
        terceiro: terceiro ? { escolaId: terceiro.escolaId, nome: terceiro.nome, sigla: terceiro.sigla } : null,
        finalizadoEm: new Date().toISOString(),
      };

      await EventosApi.atualizar('chaveamento', ch.id, {
        status: 'FINALIZADO',
        estruturaJson: JSON.stringify({ ...est, finalizacao }),
      });

      const podioMedalhas: Array<{ item: typeof primeiro; tipo: 'OURO' | 'PRATA' | 'BRONZE' }> = [
        { item: primeiro, tipo: 'OURO' },
        { item: segundo, tipo: 'PRATA' },
        { item: terceiro, tipo: 'BRONZE' },
      ];
      for (const p of podioMedalhas) {
        if (!p.item) continue;
        await EventosApi.criar('medalha', {
          municipioId: municipioId || ch.municipioId,
          escolaId: p.item.escolaId,
          escolaNome: p.item.escolaNome,
          escolaSigla: p.item.sigla,
          modalidadeCodigo: ch.modalidadeCodigo,
          modalidadeNome: ch.modalidadeNome,
          categoria: ch.categoria,
          sexo: ch.sexo,
          tipo: p.tipo,
          atletaNome: p.item.atletaNome,
        });
      }

      await onAtualizado();
    } catch (err: any) {
      alert(err.message || 'Erro ao finalizar torneio de Xadrez');
    } finally {
      setSalvando(false);
    }
  };

  // Atletismo inline (suporta fases olímpicas: Eliminatórias -> Semifinal -> Final)
  const handleAtualizarRaiaAtletismo = async (
    ch: ChaveamentoEventoItem,
    provaNome: string,
    faseNumero: number,
    serieNum: number,
    raiaNum: number,
    campo: 'marca' | 'posicao',
    valor: string
  ) => {
    try {
      const est: { provas: ProvaAtletismoBalizamento[] } = JSON.parse(ch.estruturaJson || '{"provas":[]}');
      const valorFinal = campo === 'posicao' ? (valor ? Number(valor) : null) : valor;

      const atualizarSerieLista = (seriesList: ProvaAtletismoBalizamento['series']) =>
        seriesList.map((s) =>
          s.numero === serieNum
            ? {
                ...s,
                raias: s.raias.map((r) =>
                  r.raia === raiaNum ? { ...r, [campo]: valorFinal } : r
                ),
              }
            : s
        );

      const novasProvas = est.provas.map((pr) => {
        if (pr.prova !== provaNome) return pr;

        const fasesAtualizadas: FaseAtletismo[] | undefined = Array.isArray(pr.fases)
          ? pr.fases.map((f) =>
              f.numero === faseNumero ? { ...f, series: atualizarSerieLista(f.series) } : f
            )
          : undefined;

        const ultimaFaseNum = fasesAtualizadas ? fasesAtualizadas[fasesAtualizadas.length - 1]?.numero : 1;
        const seriesAtivasAtualizadas =
          fasesAtualizadas && faseNumero === ultimaFaseNum
            ? fasesAtualizadas[fasesAtualizadas.length - 1].series
            : !fasesAtualizadas
            ? atualizarSerieLista(pr.series)
            : pr.series;

        return {
          ...pr,
          series: seriesAtivasAtualizadas,
          ...(fasesAtualizadas ? { fases: fasesAtualizadas } : {}),
        };
      });

      await EventosApi.atualizar('chaveamento', ch.id, {
        estruturaJson: JSON.stringify({ provas: novasProvas }),
      });
      await onAtualizado();
    } catch (err: any) {
      alert(err.message || 'Erro ao salvar marca');
    }
  };

  const getKeyProvaAtl = (chId: string, provaNome: string) => `${chId}__${provaNome}`;

  const obterSelecionadosProva = (chId: string, pr: ProvaAtletismoBalizamento): string[] => {
    const k = getKeyProvaAtl(chId, pr.prova);
    if (selecaoFinalAtletismo[k]) return selecaoFinalAtletismo[k];
    const fases = Array.isArray(pr.fases) ? pr.fases : [];
    const faseFinal = fases.find((f) => f.tipo === 'FINAL' && f.numero > 1);
    if (faseFinal) {
      return faseFinal.series.flatMap((s) => s.raias.map((r) => r.atletaId));
    }
    const marcados = fases.flatMap((f) => f.series.flatMap((s) => s.raias.filter((r) => r.classificado).map((r) => r.atletaId)));
    return Array.from(new Set(marcados));
  };

  const toggleFinalistaAtletismo = (chId: string, pr: ProvaAtletismoBalizamento, atletaId: string) => {
    const k = getKeyProvaAtl(chId, pr.prova);
    const atuais = obterSelecionadosProva(chId, pr);
    const existe = atuais.includes(atletaId);
    const proximos = existe ? atuais.filter((id) => id !== atletaId) : [...atuais, atletaId];
    setSelecaoFinalAtletismo((prev) => ({ ...prev, [k]: proximos }));
  };

  const handleMontarFinalManualAtletismo = async (
    ch: ChaveamentoEventoItem,
    pr: ProvaAtletismoBalizamento,
    idsCustom?: string[]
  ) => {
    try {
      const est: { provas: ProvaAtletismoBalizamento[] } = JSON.parse(ch.estruturaJson || '{"provas":[]}');
      const alvo = est.provas.find((p) => p.prova === pr.prova);
      if (!alvo) return;

      const selecionados = idsCustom ?? obterSelecionadosProva(ch.id, alvo);
      if (selecionados.length === 0) {
        setEditorFinalistasAberto(getKeyProvaAtl(ch.id, pr.prova));
        return;
      }

      const { provaAtualizada, mensagem } = montarFinalManualAtletismo(alvo, selecionados);
      const novasProvas = est.provas.map((p) => (p.prova === pr.prova ? provaAtualizada : p));

      setSalvando(true);
      await EventosApi.atualizar('chaveamento', ch.id, {
        estruturaJson: JSON.stringify({ ...est, provas: novasProvas }),
      });
      setEditorFinalistasAberto(null);
      await onAtualizado();
      alert(`${pr.prova}: ${mensagem}`);
    } catch (err: any) {
      alert(err.message || 'Erro ao montar Final do Atletismo');
    } finally {
      setSalvando(false);
    }
  };

  const handleConfirmarPodioRapidoAtletismo = async (ch: ChaveamentoEventoItem, provaNome: string) => {
    try {
      const est: { provas: ProvaAtletismoBalizamento[] } = JSON.parse(ch.estruturaJson || '{"provas":[]}');
      const alvo = est.provas.find((p) => p.prova === provaNome);
      if (!alvo) return;

      const k = getKeyProvaAtl(ch.id, provaNome);
      const sel = podioRapidoAtletismo[k];
      if (!sel?.ouroId) {
        alert('Selecione pelo menos o 1º lugar (🥇 Ouro) no seletor rápido.');
        return;
      }

      const { provaAtualizada, podio } = aplicarPodioManualAtletismo(alvo, sel);
      const fmtLinha = (emoji: string, pos: string, r?: typeof podio.ouro) =>
        r ? `${emoji} ${pos}: ${r.atletaNome} (${r.escolaNome || r.escolaSigla})` : null;

      const resumo = [
        fmtLinha('🥇', '1º', podio.ouro),
        fmtLinha('🥈', '2º', podio.prata),
        fmtLinha('🥉', '3º', podio.bronze),
      ]
        .filter(Boolean)
        .join('\n');

      if (!confirm(`Confirmar pódio oficial de "${provaNome}" e lançar medalhas?\n\n${resumo}`)) {
        return;
      }

      setSalvando(true);
      const novasProvas = est.provas.map((p) => (p.prova === provaNome ? provaAtualizada : p));
      const todasFinalizadas = novasProvas.every((p) => p.finalizada);

      await EventosApi.atualizar('chaveamento', ch.id, {
        ...(todasFinalizadas ? { status: 'FINALIZADO' } : {}),
        estruturaJson: JSON.stringify({ ...est, provas: novasProvas }),
      });

      const medalhas: Array<{ item?: typeof podio.ouro; tipo: 'OURO' | 'PRATA' | 'BRONZE' }> = [
        { item: podio.ouro, tipo: 'OURO' },
        { item: podio.prata, tipo: 'PRATA' },
        { item: podio.bronze, tipo: 'BRONZE' },
      ];
      for (const m of medalhas) {
        if (!m.item) continue;
        await EventosApi.criar('medalha', {
          municipioId: municipioId || ch.municipioId,
          escolaId: m.item.escolaId,
          escolaNome: m.item.escolaNome || m.item.escolaSigla,
          escolaSigla: m.item.escolaSigla,
          modalidadeCodigo: ch.modalidadeCodigo,
          modalidadeNome: ch.modalidadeNome,
          categoria: ch.categoria,
          sexo: ch.sexo,
          prova: provaNome,
          tipo: m.tipo,
          atletaNome: m.item.atletaNome,
        });
      }

      await onAtualizado();
    } catch (err: any) {
      alert(err.message || 'Erro ao lançar pódio rápido do Atletismo');
    } finally {
      setSalvando(false);
    }
  };

  const handleGerarCadernoPistaAtletismoChaveamento = async (opcoes?: OpcoesCadernoAtletismo) => {
    const modAtletismo =
      modalidades?.find((m) => normalizarCodigoModalidade(m.codigo) === 'atletismo') ||
      ({
        id: 'atletismo',
        codigo: 'atletismo',
        nome: 'Atletismo',
        tipo: 'INDIVIDUAL',
        dataEvento: hojeIso,
        prazoInscricao: hojeIso,
        minAtletas: 1,
        maxAtletas: 8,
        categoriasPermitidas: ['PRE_MIRIM', 'MIRIM', 'INFANTIL', 'INFANTO', 'JUNIOR'],
        sexosPermitidos: ['MASCULINO', 'FEMININO'],
      } as ModalidadeConfig);

    const escolaMap = new Map(escolas.map((e) => [e.id, e]));
    const atletaMap = new Map(atletas.map((a) => [a.id, a]));
    const catsMap = new Map<string, CategoriaSumulaData>();

    inscricoes
      .filter((i) => normalizarCodigoModalidade(i.modalidadeCodigo) === 'atletismo')
      .forEach((insc) => {
        const key = `${insc.categoria}__${insc.sexo}`;
        if (!catsMap.has(key)) {
          catsMap.set(key, {
            categoria: insc.categoria,
            sexo: insc.sexo,
            atletasComEscola: [],
          });
        }
        const esc = escolaMap.get(insc.escolaId);
        if (!esc) return;
        const grupo = catsMap.get(key)!;
        (insc.atletaIds || []).forEach((atlId) => {
          const atl = atletaMap.get(atlId);
          if (atl && !grupo.atletasComEscola.some((x) => x.atleta.id === atl.id)) {
            grupo.atletasComEscola.push({
              atleta: atl,
              escola: esc,
              provas: insc.provasPorAtleta?.[atlId],
            });
          }
        });
      });

    const chsAtl = chaveamentos.filter((c) => c.formato === 'BALIZAMENTO_ATLETISMO');
    await SumulaChamadaService.gerarCadernoPistaAtletismo({
      modalidade: modAtletismo,
      categoriasData: Array.from(catsMap.values()),
      chaveamentosAtletismo: chsAtl,
      maxRaias: opcoes?.maxRaias || Number(raiasAtletismo) || 5,
      filtroPares: opcoes?.filtroPares,
      provasFiltro: opcoes?.provasFiltro,
      tituloEtapaPersonalizado: opcoes?.tituloEtapaPersonalizado,
    });
  };

  const handleAvancarFaseAtletismo = async (ch: ChaveamentoEventoItem, provaNome: string) => {
    try {
      const est: { provas: ProvaAtletismoBalizamento[] } = JSON.parse(ch.estruturaJson || '{"provas":[]}');
      const alvo = est.provas.find((p) => p.prova === provaNome);
      if (!alvo) return;

      const { provaAtualizada, mensagem } = avancarFaseAtletismo(alvo);
      const novasProvas = est.provas.map((p) => (p.prova === provaNome ? provaAtualizada : p));

      setSalvando(true);
      await EventosApi.atualizar('chaveamento', ch.id, {
        estruturaJson: JSON.stringify({ provas: novasProvas }),
      });
      await onAtualizado();
      alert(`${provaNome}: ${mensagem}`);
    } catch (err: any) {
      alert(err.message || 'Erro ao avançar fase do Atletismo');
    } finally {
      setSalvando(false);
    }
  };

  const handleFinalizarProvaAtletismo = async (ch: ChaveamentoEventoItem, provaNome: string) => {
    try {
      const est: { provas: ProvaAtletismoBalizamento[] } = JSON.parse(ch.estruturaJson || '{"provas":[]}');
      const alvo = est.provas.find((p) => p.prova === provaNome);
      if (!alvo) return;

      const podio = calcularPodioAtletismoProva(alvo);
      if (!podio || !podio.ouro) {
        alert(`Lance a Posição ou Marca dos finalistas da prova "${provaNome}" antes de finalizar o pódio.`);
        return;
      }

      const fmtLinha = (emoji: string, pos: string, r?: typeof podio.ouro) =>
        r ? `${emoji} ${pos}: ${r.atletaNome} (${r.escolaNome || r.escolaSigla})` : null;

      const resumo = [
        fmtLinha('🥇', '1º', podio.ouro),
        fmtLinha('🥈', '2º', podio.prata),
        fmtLinha('🥉', '3º', podio.bronze),
      ]
        .filter(Boolean)
        .join('\n');

      if (!confirm(`Confirmar pódio oficial de "${provaNome}" e lançar medalhas?\n\n${resumo}`)) {
        return;
      }

      setSalvando(true);
      const novasProvas = est.provas.map((p) =>
        p.prova === provaNome ? { ...p, finalizada: true, podio } : p
      );
      const todasFinalizadas = novasProvas.every((p) => p.finalizada);

      await EventosApi.atualizar('chaveamento', ch.id, {
        ...(todasFinalizadas ? { status: 'FINALIZADO' } : {}),
        estruturaJson: JSON.stringify({ ...est, provas: novasProvas }),
      });

      const medalhas: Array<{ item?: typeof podio.ouro; tipo: 'OURO' | 'PRATA' | 'BRONZE' }> = [
        { item: podio.ouro, tipo: 'OURO' },
        { item: podio.prata, tipo: 'PRATA' },
        { item: podio.bronze, tipo: 'BRONZE' },
      ];
      for (const m of medalhas) {
        if (!m.item) continue;
        await EventosApi.criar('medalha', {
          municipioId: municipioId || ch.municipioId,
          escolaId: m.item.escolaId,
          escolaNome: m.item.escolaNome || m.item.escolaSigla,
          escolaSigla: m.item.escolaSigla,
          modalidadeCodigo: ch.modalidadeCodigo,
          modalidadeNome: ch.modalidadeNome,
          categoria: ch.categoria,
          sexo: ch.sexo,
          prova: provaNome,
          tipo: m.tipo,
          atletaNome: m.item.atletaNome,
        });
      }

      await onAtualizado();
    } catch (err: any) {
      alert(err.message || 'Erro ao finalizar pódio do Atletismo');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* ================================================================ */}
      {/* BARRA ULTRA-LIMPA: TÍTULO + FILTRO SIMPLES + BOTÃO "+ NOVO"      */}
      {/* ================================================================ */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <h3 className="text-base font-black text-[#0F2540] tracking-tight">
            Chaveamentos & Tabelas
          </h3>
          {modsNosChaveamentos.length > 1 && (
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => setFiltroModLista('TODAS')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                  filtroModLista === 'TODAS'
                    ? 'bg-[#0F2540] text-white'
                    : 'bg-[#F4F6F8] text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                Todas ({chaveamentos.length})
              </button>
              {modsNosChaveamentos.map((m) => (
                <button
                  key={m.codigo}
                  type="button"
                  onClick={() => setFiltroModLista(m.codigo)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                    filtroModLista === m.codigo
                      ? 'bg-[#0F2540] text-white'
                      : 'bg-[#F4F6F8] text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {m.nome}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setModalCadernoAtletismoAberto(true)}
            className="px-3.5 py-2.5 rounded-xl bg-[#0F2540] hover:bg-[#17355A] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-colors"
            title="Escolher categorias, naipes e provas para gerar o Caderno Oficial de Pista do Atletismo separado por etapa"
          >
            <Printer className="w-4 h-4 text-amber-400" />
            <span>Súmulas de Pista (Atletismo)</span>
          </button>

          <button
            type="button"
            onClick={() => setModalNovoAberto(true)}
            className="px-4 py-2.5 rounded-xl bg-[#00A878] hover:bg-[#087A5B] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Chaveamento</span>
          </button>
        </div>
      </div>

      {/* ================================================================ */}
      {/* LISTA DE CHAVEAMENTOS CRIADOS                                    */}
      {/* ================================================================ */}
      <div className="space-y-3">
        {chaveamentosFiltrados.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center space-y-3">
            <p className="text-sm font-bold text-[#0F2540]">Nenhum chaveamento criado ainda</p>
            <p className="text-xs text-slate-400">
              Clique em &quot;Novo Chaveamento&quot; para sortear e começar em segundos.
            </p>
            <button
              type="button"
              onClick={() => setModalNovoAberto(true)}
              className="px-4 py-2 rounded-xl bg-[#00A878] hover:bg-[#087A5B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Criar Primeiro Chaveamento</span>
            </button>
          </div>
        ) : (
          chaveamentosFiltrados.map((ch) => {
            const partidasDoChav = partidas.filter(
              (p) =>
                normalizarCodigoModalidade(p.modalidadeCodigo) === normalizarCodigoModalidade(ch.modalidadeCodigo) &&
                p.categoria === ch.categoria &&
                p.sexo === ch.sexo
            );
            const encerrados = partidasDoChav.filter((p) => p.status === 'ENCERRADO' || p.status === 'WO').length;
            const algumIniciado = partidasDoChav.some(
              (p) => p.status !== 'AGENDADO' || p.placarA > 0 || p.placarB > 0
            );
            const progresso = partidasDoChav.length > 0 ? Math.round((encerrados / partidasDoChav.length) * 100) : 0;
            const expandido = chaveamentoExpandidoId === ch.id;
            let estrutura: any = null;
            try {
              estrutura = ch.estruturaJson ? JSON.parse(ch.estruturaJson) : null;
            } catch {
              estrutura = null;
            }
            const fin: FinalizacaoCampeonato | null = estrutura?.finalizacao || null;
            const isTabela = ch.formato === 'BERGER_UNICO';
            const podeResortear =
              !algumIniciado &&
              ch.status === 'RASCUNHO' &&
              ch.formato !== 'BALIZAMENTO_ATLETISMO' &&
              ch.formato !== 'SUICO_XADREZ';

            return (
              <div
                key={ch.id}
                className={`bg-white border rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4 transition-all ${
                  ch.status === 'FINALIZADO'
                    ? 'border-amber-300 border-l-4 border-l-amber-400'
                    : expandido
                    ? 'border-[#00A878]/50'
                    : 'border-slate-200/80 hover:border-slate-300'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setChaveamentoExpandidoId(expandido ? null : ch.id)}
                    className="text-left flex-1 min-w-0 cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black text-[#0F2540]">
                        {ch.modalidadeNome} · {ch.categoria} · {ch.sexo === 'MASCULINO' ? 'Masculino' : 'Feminino'}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F4F6F8] text-slate-600">
                        {isTabela
                          ? 'Pontos Corridos'
                          : ch.formato === 'MATA_MATA'
                          ? 'Copinha'
                          : ch.formato === 'BALIZAMENTO_ATLETISMO'
                          ? 'Atletismo'
                          : ch.formato === 'SUICO_XADREZ'
                          ? 'Xadrez'
                          : 'Grupos + Mata-Mata'}
                      </span>
                      {ch.status === 'FINALIZADO' && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                          🏆 {fin?.campeao ? fin.campeao.sigla : 'Finalizado'}
                        </span>
                      )}
                    </div>

                    {partidasDoChav.length > 0 && (
                      <div className="flex items-center gap-2.5 max-w-xs">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#00A878] transition-all"
                            style={{ width: `${progresso}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {encerrados}/{partidasDoChav.length} jogos
                        </span>
                      </div>
                    )}
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setChaveamentoExpandidoId(expandido ? null : ch.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        expandido
                          ? 'bg-[#0F2540] text-white'
                          : 'bg-emerald-50 hover:bg-[#00A878] text-[#087A5B] hover:text-white'
                      }`}
                    >
                      {expandido ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>{expandido ? 'Fechar' : isTabela ? 'Abrir Tabela' : 'Abrir Chave'}</span>
                    </button>

                    {podeResortear && (
                      <button
                        type="button"
                        disabled={salvando}
                        onClick={() => handleResortearExistente(ch)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#F4F6F8] hover:bg-slate-200 text-[#0F2540] text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Gerar um novo sorteio para estas mesmas equipes"
                      >
                        <Shuffle className="w-3.5 h-3.5 text-[#00A878]" />
                        <span>Re-sortear</span>
                      </button>
                    )}

                    {ch.status === 'RASCUNHO' && (
                      <button
                        type="button"
                        disabled={salvando}
                        onClick={() => handleCongelarChaveamento(ch)}
                        className="p-2 rounded-xl text-slate-400 hover:text-[#00A878] hover:bg-emerald-50 cursor-pointer"
                        title="Congelar chaveamento"
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => gerarPdfChaveamentoOficial(ch, partidasDoChav)}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title="Gerar PDF em formato Tabela Oficial"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>PDF Tabela</span>
                    </button>

                    {ch.formato !== 'BALIZAMENTO_ATLETISMO' && ch.formato !== 'SUICO_XADREZ' && (
                      <button
                        type="button"
                        onClick={() => gerarPdfChaveamentoVisual(ch, partidasDoChav)}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-[#00A878] border border-emerald-200 text-[#087A5B] hover:text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                        title="Gerar PDF em formato Chaveamento Visual (Paisagem)"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>PDF Chave</span>
                      </button>
                    )}

                    {confirmandoExclusaoId === ch.id ? (
                      <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1">
                        <span className="text-[11px] font-semibold text-rose-800">Excluir?</span>
                        <button
                          type="button"
                          disabled={salvando}
                          onClick={() => handleExcluirChaveamento(ch)}
                          className="px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Sim
                        </button>
                        <button
                          type="button"
                          disabled={salvando}
                          onClick={() => setConfirmandoExclusaoId(null)}
                          className="px-2 py-0.5 rounded-lg bg-white text-slate-600 border border-slate-200 text-[11px] font-semibold cursor-pointer"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={salvando}
                        onClick={() => setConfirmandoExclusaoId(ch.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Excluir competição"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* COLETIVAS & TÊNIS DE MESA */}
                {expandido &&
                  ch.formato !== 'BALIZAMENTO_ATLETISMO' &&
                  ch.formato !== 'SUICO_XADREZ' && (
                    <ChaveamentoInterativo
                      municipioId={municipioId}
                      chaveamento={ch}
                      partidas={partidasDoChav}
                      escolas={escolas}
                      artilharia={artilharia}
                      onAtualizado={onAtualizado}
                    />
                  )}

                {/* ATLETISMO (OLÍMPICO EM RAIAS — 5 ATLETAS / PASSAM 3 PROPORCIONAL) */}
                {expandido && ch.formato === 'BALIZAMENTO_ATLETISMO' && Array.isArray(estrutura?.provas) && (
                  <div className="border-t border-slate-100 pt-4 space-y-4">
                    {(estrutura.provas as ProvaAtletismoBalizamento[]).map((pr) => {
                      const fases: FaseAtletismo[] =
                        Array.isArray(pr.fases) && pr.fases.length > 0
                          ? pr.fases
                          : [
                              {
                                numero: 1,
                                nome: pr.series.length <= 1 ? 'Final Direta' : 'Eliminatórias',
                                tipo: pr.series.length <= 1 ? 'FINAL' : 'ELIMINATORIA',
                                maxRaias: pr.maxRaias || 5,
                                vagasPorTempo: 0,
                                series: pr.series,
                              },
                            ];
                      const faseAtual = fases[fases.length - 1];

                      return (
                        <div key={pr.prova} className="bg-[#F4F6F8] rounded-2xl p-4 space-y-3 border border-slate-200/70">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-xs font-black text-[#0F2540] uppercase tracking-wide">
                                Prova: {pr.prova}
                              </p>
                              <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                                {pr.provaEmRaias === false ? 'Prova sem raias (Grupo Único)' : `Raias de até ${pr.maxRaias || 5} atletas`}
                              </span>
                              {pr.finalizada && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#087A5B] text-[10px] font-black">
                                  ✓ Pódio Lançado
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                type="button"
                                disabled={salvando}
                                onClick={() => {
                                  const k = getKeyProvaAtl(ch.id, pr.prova);
                                  setEditorFinalistasAberto((prev) => (prev === k ? null : k));
                                }}
                                className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-[#0F2540] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <Users className="w-3.5 h-3.5 text-[#00A878]" />
                                <span>{faseAtual?.tipo === 'FINAL' ? 'Editar Finalistas' : 'Escolher Finalistas'}</span>
                              </button>

                              {faseAtual?.tipo === 'ELIMINATORIA' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={salvando}
                                    onClick={() => handleMontarFinalManualAtletismo(ch, pr)}
                                    className="px-3 py-1.5 rounded-xl bg-[#0F2540] hover:bg-[#17355A] text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                    title="Pula direto para a Final com os finalistas marcados nas raias (sem exigir tempos)"
                                  >
                                    <Flag className="w-3.5 h-3.5 text-amber-400" />
                                    <span>
                                      Pular para Final ({obterSelecionadosProva(ch.id, pr).length})
                                    </span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={salvando}
                                    onClick={() => handleAvancarFaseAtletismo(ch, pr.prova)}
                                    className="px-3 py-1.5 rounded-xl bg-[#00A878] hover:bg-[#087A5B] text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                    title="Calcula automaticamente pelos tempos e posições digitados"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Avançar por Tempo/Pos.</span>
                                  </button>
                                </>
                              )}
                              {faseAtual?.tipo === 'FINAL' && (
                                <button
                                  type="button"
                                  disabled={salvando}
                                  onClick={() => handleFinalizarProvaAtletismo(ch, pr.prova)}
                                  className="px-3 py-1.5 rounded-xl bg-[#0F2540] hover:bg-[#17355A] text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                                  <span>{pr.finalizada ? 'Atualizar Pódio' : 'Finalizar por Marca/Pos.'}</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {/* PAINEL RÁPIDO PARA PULAR / ADICIONAR FINALISTAS DA FICHA */}
                          {editorFinalistasAberto === getKeyProvaAtl(ch.id, pr.prova) && (() => {
                            const k = getKeyProvaAtl(ch.id, pr.prova);
                            const todosAtlProva = coletarAtletasProvaAtletismo(pr);
                            const selecionados = obterSelecionadosProva(ch.id, pr);
                            return (
                              <div className="bg-white border-2 border-[#00A878]/40 rounded-xl p-3.5 space-y-3 shadow-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="text-xs font-black text-[#0F2540]">
                                      Selecionar Finalistas da Prova ({selecionados.length} selecionado(s))
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      Marque os atletas que passaram para a Final conforme a ficha física (não precisa digitar tempos nas baterias).
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setSelecaoFinalAtletismo((prev) => ({ ...prev, [k]: [] }))}
                                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold cursor-pointer"
                                    >
                                      Limpar
                                    </button>
                                    <button
                                      type="button"
                                      disabled={salvando || selecionados.length === 0}
                                      onClick={() => handleMontarFinalManualAtletismo(ch, pr, selecionados)}
                                      className="px-3 py-1.5 rounded-lg bg-[#00A878] hover:bg-[#087A5B] text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
                                    >
                                      ✓ Confirmar Final ({selecionados.length})
                                    </button>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                                  {todosAtlProva.map((atl) => {
                                    const ativo = selecionados.includes(atl.atletaId);
                                    return (
                                      <button
                                        key={atl.atletaId}
                                        type="button"
                                        onClick={() => toggleFinalistaAtletismo(ch.id, pr, atl.atletaId)}
                                        className={`text-left px-3 py-2 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 cursor-pointer ${
                                          ativo
                                            ? 'bg-emerald-50 border-[#00A878] text-[#0F2540]'
                                            : 'bg-[#F8FAF9] border-slate-200 text-slate-600 hover:border-slate-300'
                                        }`}
                                      >
                                        <div className="min-w-0">
                                          <p className="font-bold truncate">{atl.atletaNome}</p>
                                          <p className="text-[10px] text-slate-500 truncate">
                                            {atl.escolaSigla || atl.escolaNome}
                                          </p>
                                        </div>
                                        <span
                                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                                            ativo
                                              ? 'bg-[#00A878] border-[#00A878] text-white'
                                              : 'bg-white border-slate-300 text-transparent'
                                          }`}
                                        >
                                          <Check className="w-3.5 h-3.5" />
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}

                          {/* PÓDIO RÁPIDO DIRETO DA FICHA (QUANDO JÁ ESTÁ NA FINAL) */}
                          {faseAtual?.tipo === 'FINAL' && (() => {
                            const k = getKeyProvaAtl(ch.id, pr.prova);
                            const finalistas = faseAtual.series.flatMap((s) => s.raias);
                            const sel = podioRapidoAtletismo[k] || {
                              ouroId: pr.podio?.ouro?.atletaId || '',
                              prataId: pr.podio?.prata?.atletaId || '',
                              bronzeId: pr.podio?.bronze?.atletaId || '',
                            };
                            return (
                              <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 space-y-2">
                                <p className="text-[11px] font-black uppercase tracking-wide text-amber-900">
                                  Lançamento Rápido do Pódio da Final (Opcional — direto da ficha)
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                                  <div>
                                    <label className="text-[10px] font-bold text-amber-800 block mb-0.5">🥇 1º Lugar (Ouro)</label>
                                    <select
                                      value={sel.ouroId}
                                      onChange={(e) =>
                                        setPodioRapidoAtletismo((prev) => ({
                                          ...prev,
                                          [k]: { ...sel, ouroId: e.target.value },
                                        }))
                                      }
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold"
                                    >
                                      <option value="">Escolher 1º...</option>
                                      {finalistas.map((f) => (
                                        <option key={f.atletaId} value={f.atletaId}>
                                          {f.atletaNome} ({f.escolaSigla})
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-600 block mb-0.5">🥈 2º Lugar (Prata)</label>
                                    <select
                                      value={sel.prataId}
                                      onChange={(e) =>
                                        setPodioRapidoAtletismo((prev) => ({
                                          ...prev,
                                          [k]: { ...sel, prataId: e.target.value },
                                        }))
                                      }
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                                    >
                                      <option value="">Escolher 2º...</option>
                                      {finalistas.map((f) => (
                                        <option key={f.atletaId} value={f.atletaId}>
                                          {f.atletaNome} ({f.escolaSigla})
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="text-[10px] font-bold text-amber-900 block mb-0.5">🥉 3º Lugar (Bronze)</label>
                                    <select
                                      value={sel.bronzeId}
                                      onChange={(e) =>
                                        setPodioRapidoAtletismo((prev) => ({
                                          ...prev,
                                          [k]: { ...sel, bronzeId: e.target.value },
                                        }))
                                      }
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-orange-200 bg-white text-xs font-semibold"
                                    >
                                      <option value="">Escolher 3º...</option>
                                      {finalistas.map((f) => (
                                        <option key={f.atletaId} value={f.atletaId}>
                                          {f.atletaNome} ({f.escolaSigla})
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={salvando || !sel.ouroId}
                                    onClick={() => handleConfirmarPodioRapidoAtletismo(ch, pr.prova)}
                                    className="px-3 py-1.5 rounded-lg bg-[#00A878] hover:bg-[#087A5B] text-white text-xs font-black cursor-pointer disabled:opacity-50"
                                  >
                                    ✓ Salvar Pódio & Medalhas
                                  </button>
                                </div>
                              </div>
                            );
                          })()}

                          {pr.finalizada && pr.podio && (
                            <div className="bg-emerald-50/90 border border-emerald-200 rounded-xl px-3 py-2 flex flex-wrap gap-3 text-[11px]">
                              {pr.podio.ouro && (
                                <span className="font-bold text-[#0F2540]">
                                  🥇 {pr.podio.ouro.atletaNome} <span className="text-slate-500 font-semibold">({pr.podio.ouro.escolaSigla})</span>
                                </span>
                              )}
                              {pr.podio.prata && (
                                <span className="font-bold text-[#0F2540]">
                                  🥈 {pr.podio.prata.atletaNome} <span className="text-slate-500 font-semibold">({pr.podio.prata.escolaSigla})</span>
                                </span>
                              )}
                              {pr.podio.bronze && (
                                <span className="font-bold text-[#0F2540]">
                                  🥉 {pr.podio.bronze.atletaNome} <span className="text-slate-500 font-semibold">({pr.podio.bronze.escolaSigla})</span>
                                </span>
                              )}
                            </div>
                          )}

                          <div className="space-y-3">
                            {fases.map((fase) => (
                              <div key={fase.numero} className="space-y-2 bg-white/70 rounded-xl p-3 border border-slate-200/70">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                  <span className="text-[11px] font-black uppercase text-[#0B4F35]">
                                    {fase.numero}ª Fase · {fase.nome}
                                  </span>
                                  {fase.tipo === 'ELIMINATORIA' && (
                                    <span className="text-[10px] font-semibold text-slate-500">
                                      {fase.vagasPorTempo && fase.vagasPorTempo > 0
                                        ? `Avançam por colocação (Q) + ${fase.vagasPorTempo} melhor(es) marca(s) geral(is) (q)`
                                        : 'Regra proporcional: em bateria de 5 passam 3 (Q)'}
                                    </span>
                                  )}
                                </div>

                                {fase.series.map((s) => (
                                  <div key={s.numero} className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                      <p className="text-[11px] font-bold text-slate-600">{s.nome}</p>
                                      {fase.tipo === 'ELIMINATORIA' && s.vagasDiretas && (
                                        <span className="text-[10px] font-bold text-[#087A5B] bg-emerald-50 px-2 py-0.5 rounded-full">
                                          Passam {s.vagasDiretas} direto{s.vagasDiretas > 1 ? 's' : ''} (de {s.raias.length})
                                        </span>
                                      )}
                                    </div>
                                    {s.raias.map((r) => (
                                      <div
                                        key={r.raia}
                                        className={`grid grid-cols-12 gap-2 items-center px-3 py-2 rounded-lg text-xs border ${
                                          r.classificado
                                            ? 'bg-emerald-50/70 border-emerald-200'
                                            : 'bg-white border-slate-100'
                                        }`}
                                      >
                                        <span className="col-span-2 sm:col-span-1 font-black text-[#00A878]">
                                          {pr.provaEmRaias === false ? `#${r.raia}` : `R${r.raia}`}
                                        </span>
                                        <div
                                          className={
                                            fase.tipo === 'ELIMINATORIA'
                                              ? 'col-span-10 sm:col-span-5 min-w-0'
                                              : 'col-span-10 sm:col-span-7 min-w-0'
                                          }
                                        >
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="font-bold text-[#0F2540]">
                                              {r.atletaNome}
                                            </span>
                                            {r.classificado && (
                                              <span className="px-1.5 py-0.5 rounded bg-[#00A878] text-white text-[9px] font-black">
                                                {r.tipoClassificacao || 'Q'}
                                              </span>
                                            )}
                                          </div>
                                          <p className="text-[11px] font-medium text-slate-500">
                                            {r.escolaNome ? `${r.escolaNome} (${r.escolaSigla})` : r.escolaSigla}
                                          </p>
                                        </div>
                                        {fase.tipo === 'ELIMINATORIA' && (
                                          <div className="col-span-12 sm:col-span-2 flex justify-start sm:justify-center">
                                            <button
                                              type="button"
                                              onClick={() => toggleFinalistaAtletismo(ch.id, pr, r.atletaId)}
                                              className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer flex items-center gap-1 ${
                                                obterSelecionadosProva(ch.id, pr).includes(r.atletaId)
                                                  ? 'bg-[#00A878] border-[#00A878] text-white'
                                                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-[#00A878]'
                                              }`}
                                              title="Marcar atleta para ir direto para a Final"
                                            >
                                              <Check className="w-3 h-3" />
                                              <span>Finalista</span>
                                            </button>
                                          </div>
                                        )}
                                        <input
                                          type="text"
                                          defaultValue={r.marca}
                                          placeholder="Tempo / Marca"
                                          onBlur={(e) =>
                                            handleAtualizarRaiaAtletismo(
                                              ch,
                                              pr.prova,
                                              fase.numero,
                                              s.numero,
                                              r.raia,
                                              'marca',
                                              e.target.value
                                            )
                                          }
                                          className="col-span-6 sm:col-span-2 px-2 py-1 rounded border border-slate-200 text-xs bg-white"
                                        />
                                        <input
                                          type="number"
                                          min={1}
                                          max={30}
                                          defaultValue={r.posicao ?? ''}
                                          placeholder="Pos."
                                          onBlur={(e) =>
                                            handleAtualizarRaiaAtletismo(
                                              ch,
                                              pr.prova,
                                              fase.numero,
                                              s.numero,
                                              r.raia,
                                              'posicao',
                                              e.target.value
                                            )
                                          }
                                          className="col-span-6 sm:col-span-2 px-2 py-1 rounded border border-slate-200 text-xs bg-white"
                                        />
                                      </div>
                                    ))}
                                  </div>
                                ))}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* XADREZ */}
                {expandido && ch.formato === 'SUICO_XADREZ' && estrutura?.rodadas && (
                  <div className="border-t border-slate-100 pt-4 space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-[#0F2540]">
                          Sistema {estrutura.sistema} · {estrutura.rodadas.length}/{estrutura.totalRodadasPrevistas} rodadas
                        </span>
                        <p className="text-[11px] text-slate-500">
                          Clique em <strong>1-0</strong> (Brancas), <strong>½-½</strong> (Empate) ou <strong>0-1</strong> (Pretas) em cada mesa.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {estrutura.sistema === 'SUICO' &&
                          estrutura.rodadas.length < estrutura.totalRodadasPrevistas && (
                            <button
                              type="button"
                              disabled={salvando}
                              onClick={() => handleGerarProximaRodadaXadrez(ch)}
                              className="px-3.5 py-1.5 rounded-xl bg-[#00A878] hover:bg-[#087A5B] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Gerar {estrutura.rodadas.length + 1}ª Rodada</span>
                            </button>
                          )}
                        <button
                          type="button"
                          disabled={salvando}
                          onClick={() => handleFinalizarXadrez(ch)}
                          className="px-3.5 py-1.5 rounded-xl bg-[#0F2540] hover:bg-[#17355A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Trophy className="w-3.5 h-3.5 text-amber-400" />
                          <span>{ch.status === 'FINALIZADO' ? 'Atualizar Pódio' : 'Finalizar & Lançar Pódio'}</span>
                        </button>
                      </div>
                    </div>

                    {(estrutura as EstruturaXadrez).rodadas.map((rod) => {
                      const decididas = rod.mesas.filter((m) => m.resultado !== 'PENDENTE').length;
                      return (
                        <div key={rod.numero} className="bg-[#F4F6F8] rounded-xl p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-[#0F2540]">{rod.numero}ª Rodada</p>
                            <span className="text-[11px] font-semibold text-slate-500">
                              {decididas}/{rod.mesas.length} mesa(s) decidida(s)
                            </span>
                          </div>
                          {rod.mesas.map((m) => (
                            <div
                              key={m.mesa}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg text-xs border border-slate-100"
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-slate-400">M{m.mesa}</span>
                                <span
                                  className={
                                    m.resultado === '1-0'
                                      ? 'font-black text-[#00A878]'
                                      : m.resultado === '0-1'
                                      ? 'text-slate-400 line-through'
                                      : 'font-semibold text-[#0F2540]'
                                  }
                                >
                                  ♔ {m.brancasNome}{' '}
                                  <span className="text-[10px] font-medium text-slate-400">({m.brancasSigla})</span>
                                </span>
                                <span className="text-slate-300">×</span>
                                {m.pretasId === 'BYE' ? (
                                  <strong className="text-[#00A878]">BYE (+1.0)</strong>
                                ) : (
                                  <span
                                    className={
                                      m.resultado === '0-1'
                                        ? 'font-black text-[#00A878]'
                                        : m.resultado === '1-0'
                                        ? 'text-slate-400 line-through'
                                        : 'font-semibold text-[#0F2540]'
                                    }
                                  >
                                    ♚ {m.pretasNome}{' '}
                                    <span className="text-[10px] font-medium text-slate-400">({m.pretasSigla})</span>
                                  </span>
                                )}
                              </div>
                              {m.pretasId !== 'BYE' && (
                                <div className="inline-flex items-center gap-1 shrink-0">
                                  {(
                                    [
                                      { val: '1-0', label: '1 - 0', title: `Vitória de ${m.brancasNome}` },
                                      { val: '0.5-0.5', label: '½ - ½', title: 'Empate' },
                                      { val: '0-1', label: '0 - 1', title: `Vitória de ${m.pretasNome}` },
                                    ] as const
                                  ).map((btn) => {
                                    const ativo = m.resultado === btn.val;
                                    return (
                                      <button
                                        key={btn.val}
                                        type="button"
                                        title={ativo ? 'Clique para voltar a Pendente' : btn.title}
                                        onClick={() =>
                                          handleAtualizarMesaXadrez(
                                            ch,
                                            rod.numero,
                                            m.mesa,
                                            ativo ? 'PENDENTE' : btn.val
                                          )
                                        }
                                        className={`px-2.5 py-1 rounded-md text-[11px] font-black tabular-nums transition-colors cursor-pointer ${
                                          ativo
                                            ? 'bg-[#00A878] text-white shadow-2xs'
                                            : 'bg-slate-100 hover:bg-slate-200 text-[#0F2540]'
                                        }`}
                                      >
                                        {btn.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })}

                    <div className="bg-[#F4F6F8] rounded-xl p-3 overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="text-[10px] uppercase text-slate-400">
                          <tr>
                            <th className="px-3 py-1.5">#</th>
                            <th className="px-3 py-1.5">Enxadrista</th>
                            <th className="px-3 py-1.5">Escola</th>
                            <th className="px-3 py-1.5 text-center">J</th>
                            <th className="px-3 py-1.5 text-center">Pts</th>
                            <th className="px-3 py-1.5 text-center">Buchholz</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/70 tabular-nums">
                          {calcularClassificacaoXadrez(estrutura as EstruturaXadrez).map((c, idx) => (
                            <tr key={c.id} className="bg-white">
                              <td className="px-3 py-2 font-bold text-[#0F2540]">
                                {idx === 0 ? '🥇 1º' : idx === 1 ? '🥈 2º' : idx === 2 ? '🥉 3º' : `${idx + 1}º`}
                              </td>
                              <td className="px-3 py-2 font-semibold text-[#0F2540]">{c.nome}</td>
                              <td className="px-3 py-2 text-slate-500">{c.sigla}</td>
                              <td className="px-3 py-2 text-center text-slate-500">{c.jogos}</td>
                              <td className="px-3 py-2 text-center font-black text-[#00A878]">{c.pontos.toFixed(1)}</td>
                              <td className="px-3 py-2 text-center font-mono text-slate-500">{c.buchholz.toFixed(1)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* ================================================================ */}
      {/* MODAL RÁPIDO: NOVO CHAVEAMENTO (2 CLIQUES)                       */}
      {/* ================================================================ */}
      {modalNovoAberto && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalNovoAberto(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-black text-[#0F2540]">Novo Chaveamento</h4>
                <p className="text-xs text-slate-400">Escolha a categoria, o modelo e clique em Sortear & Abrir.</p>
              </div>
              <button
                type="button"
                onClick={() => setModalNovoAberto(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Corpo enxuto */}
            <div className="p-5 overflow-y-auto space-y-4">
              {/* Linha 1: Modalidade, Categoria e Naipe */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Modalidade</label>
                  <select
                    value={modCodigo}
                    onChange={(e) => setModCodigo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0F2540] bg-white"
                  >
                    {MODALIDADES_OFICIAIS.map((m) => (
                      <option key={m.codigo} value={m.codigo}>{m.nome}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Categoria</label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0F2540] bg-white"
                  >
                    {CATEGORIAS_EVENTOS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Naipe</label>
                  <select
                    value={sexo}
                    onChange={(e) => setSexo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#0F2540] bg-white"
                  >
                    <option value="MASCULINO">Masculino</option>
                    <option value="FEMININO">Feminino</option>
                  </select>
                </div>
              </div>

              {/* Linha 2: Modelo (seletor direto) */}
              {modObj.codigo === 'atletismo' && (
                <div className="p-3 rounded-xl border border-[#00A878]/40 bg-emerald-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-[#0F2540]">
                      Mata-Mata Olímpico em Raias (Padrão: {raiasAtletismo} raias)
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Baterias de até {raiasAtletismo} atletas · Passam 3 por bateria (proporcional se menor) até a Final.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <label className="text-[11px] font-bold text-slate-500">Raias:</label>
                    <input
                      type="number"
                      min={3}
                      max={8}
                      value={raiasAtletismo}
                      onChange={(e) => setRaiasAtletismo(Math.max(3, Math.min(8, Number(e.target.value) || 5)))}
                      className="w-16 px-2 py-1 rounded-lg border border-slate-200 bg-white text-center font-bold text-[#0F2540]"
                    />
                  </div>
                </div>
              )}

              {modObj.codigo === 'xadrez' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setModelo('MATA_MATA')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      modelo !== 'SUICO_XADREZ'
                        ? 'bg-emerald-50/70 border-[#00A878] text-[#0F2540]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Trophy className="w-4 h-4 text-[#00A878] shrink-0" />
                    <div>
                      <p className="text-xs font-bold">Mata-Mata (Copinha)</p>
                      <p className="text-[10px] text-slate-400">Eliminatória direta · Quem vence avança</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setModelo('SUICO_XADREZ')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      modelo === 'SUICO_XADREZ'
                        ? 'bg-emerald-50/70 border-[#00A878] text-[#0F2540]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Table2 className="w-4 h-4 text-[#00A878] shrink-0" />
                    <div>
                      <p className="text-xs font-bold">Rodadas (Suíço / Berger)</p>
                      <p className="text-[10px] text-slate-400">Sistema por pontos e Buchholz</p>
                    </div>
                  </button>
                </div>
              )}

              {modObj.codigo !== 'atletismo' && modObj.codigo !== 'xadrez' && (
                <div className={`grid grid-cols-1 ${permitePontosCorridos ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2`}>
                  <button
                    type="button"
                    onClick={() => setModelo('MATA_MATA')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      modelo === 'MATA_MATA'
                        ? 'bg-emerald-50/70 border-[#00A878] text-[#0F2540]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Trophy className="w-4 h-4 text-[#00A878] shrink-0" />
                    <div>
                      <p className="text-xs font-bold">Mata-Mata (Copinha)</p>
                      <p className="text-[10px] text-slate-400">Quem ganha avança</p>
                    </div>
                  </button>

                  {permitePontosCorridos && (
                    <button
                      type="button"
                      onClick={() => setModelo('BERGER_UNICO')}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                        modelo === 'BERGER_UNICO'
                          ? 'bg-emerald-50/70 border-[#00A878] text-[#0F2540]'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Table2 className="w-4 h-4 text-[#00A878] shrink-0" />
                      <div>
                        <p className="text-xs font-bold">Pontos Corridos</p>
                        <p className="text-[10px] text-slate-400">Vitória +3 pts · Brasileirão</p>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setModelo('GRUPOS_MATA_MATA')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      modelo === 'GRUPOS_MATA_MATA'
                        ? 'bg-emerald-50/70 border-[#00A878] text-[#0F2540]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Users className="w-4 h-4 text-[#00A878] shrink-0" />
                    <div>
                      <p className="text-xs font-bold">Grupos + Mata-Mata</p>
                      <p className="text-[10px] text-slate-400">Grupos e semifinais</p>
                    </div>
                  </button>
                </div>
              )}

              {/* Seletor do Formato do Mata-Mata (Lados Opostos, 3 Quartas + Repescagem ou BYE Tradicional) */}
              {modObj.codigo !== 'atletismo' && modelo === 'MATA_MATA' && participantesAtivos.length >= 4 && (
                <div className="rounded-xl bg-[#F4F6F8] border border-slate-200/80 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-[#0F2540]">
                      Distribuição das Chaves ({participantesAtivos.length} equipes)
                    </span>
                    <span className="text-[10px] font-semibold text-[#087A5B]">
                      Escolha antes de gerar
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: 'LADOS_OPOSTOS',
                          badge: 'BYE Mínimo · Pura',
                        },
                        {
                          id: 'QUARTAS_REPESCAGEM',
                          badge: '3 Quartas + 1 MP',
                        },
                        {
                          id: 'PADRAO_BYE',
                          badge: 'Chave Única',
                        },
                      ] as const
                    ).map((opt) => {
                      const info = descreverEstruturaMataMata(participantesAtivos.length, opt.id);
                      const ativo = subModeloMataMata === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSubModeloMataMata(opt.id)}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer space-y-1 ${
                            ativo
                              ? 'bg-white border-[#00A878] ring-1 ring-[#00A878]/30 shadow-2xs'
                              : 'bg-white/70 border-slate-200 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold text-[#0F2540]">{info.titulo}</span>
                            <span
                              className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase shrink-0 ${
                                ativo
                                  ? 'bg-[#E8F7F1] text-[#087A5B]'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {opt.badge}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 leading-snug">{info.resumo}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {chaveamentoDuplicado && (
                <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
                  Já existe um chaveamento para esta categoria. Ao confirmar, o atual será substituído.
                </div>
              )}

              {/* Linha 3: Equipes / Atletas (já filtrando automaticamente abaixo do mínimo) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F2540]">
                    {modObj.codigo === 'atletismo' || modObj.codigo === 'xadrez' || modObj.codigo === 'tenis_mesa'
                      ? 'Atletas no sorteio'
                      : 'Equipes no sorteio'}{' '}
                    ({participantesAtivos.length}/{auditoria.participantes.length})
                  </span>
                  {auditoria.participantes.length > 0 && (
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setExcluidosIds([])}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold cursor-pointer"
                      >
                        Todas
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExcluidosIds(
                            auditoria.participantes
                              .filter((p) => p.statusHomologacao !== 'VALIDADA')
                              .map((p) => p.id)
                          )
                        }
                        className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-[#087A5B] font-semibold cursor-pointer"
                      >
                        Só Validadas
                      </button>
                    </div>
                  )}
                </div>

                {auditoria.participantes.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#F4F6F8] text-slate-500 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Nenhum participante inscrito nesta categoria.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-1">
                      {participantesAtivos.map((p) => (
                        <div
                          key={p.id}
                          className="px-3 py-2 rounded-xl border border-slate-200/80 bg-[#F8FAFC] flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => setParticipanteInspecionado(p)}
                            className="min-w-0 flex-1 text-left cursor-pointer group"
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  p.statusHomologacao === 'VALIDADA' ? 'bg-[#00A878]' : 'bg-amber-400'
                                }`}
                              />
                              <span className="font-bold text-[#0F2540] group-hover:text-[#00A878] truncate">
                                {p.nome}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-500 pl-3.5 inline-flex items-center gap-1 truncate max-w-full">
                              {p.escolaNome && p.escolaNome !== p.nome
                                ? `${p.escolaSigla} · `
                                : ''}
                              {p.provas && p.provas.length > 0
                                ? `${p.provas.join(', ')} · `
                                : `${p.totalAtletas ?? 1} atleta(s) · `}
                              <Eye className="w-2.5 h-2.5 text-[#00A878] shrink-0" /> ver
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleParticipante(p.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Tirar do sorteio"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {excluidosIds.length > 0 && (
                      <div className="px-3 py-2 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Fora do sorteio:</span>
                        {auditoria.participantes
                          .filter((p) => excluidosIds.includes(p.id))
                          .map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => toggleParticipante(p.id)}
                              className="px-2 py-0.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 text-[11px] font-semibold text-slate-500 hover:text-[#087A5B] flex items-center gap-1 cursor-pointer"
                              title={p.alertas.join(' · ')}
                            >
                              <Plus className="w-3 h-3" />
                              <span>{p.sigla} ({p.totalAtletas ?? 0})</span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Agenda opcional recolhida */}
              <div>
                <button
                  type="button"
                  onClick={() => setMostrarAgenda((v) => !v)}
                  className="text-[11px] font-semibold text-slate-400 hover:text-[#0F2540] flex items-center gap-1.5 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>{mostrarAgenda ? 'Ocultar data, horário e quadras' : 'Configurar data, horário e quadras (opcional)'}</span>
                </button>
                {mostrarAgenda && (
                  <div className="mt-2.5 p-3 rounded-xl bg-[#F4F6F8] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    {modObj.codigo === 'xadrez' ? (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Rodadas</label>
                        <input
                          type="number"
                          min={3}
                          max={7}
                          value={rodadasXadrez}
                          onChange={(e) => setRodadasXadrez(Number(e.target.value) || 5)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                        />
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Data</label>
                          <input
                            type="date"
                            value={dataEvento}
                            onChange={(e) => setDataEvento(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Início / Min</label>
                          <div className="flex gap-1">
                            <input
                              type="time"
                              value={horaInicio}
                              onChange={(e) => setHoraInicio(e.target.value)}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                            />
                            <input
                              type="number"
                              min={10}
                              max={120}
                              value={intervaloMinutos}
                              onChange={(e) => setIntervaloMinutos(Number(e.target.value) || 30)}
                              className="w-14 px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Quadras</label>
                          <input
                            type="text"
                            value={quadrasStr}
                            onChange={(e) => setQuadrasStr(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                          />
                        </div>
                      </>
                    )}
                    {modelo !== 'BERGER_UNICO' && modObj.codigo !== 'atletismo' && modObj.codigo !== 'xadrez' && (
                      <label className="sm:col-span-3 flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={incluirTerceiroLugar}
                          onChange={(e) => setIncluirTerceiroLugar(e.target.checked)}
                          className="accent-[#00A878]"
                        />
                        <span>Incluir disputa de 3º Lugar</span>
                      </label>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Rodapé: 1 único botão direto */}
            <div className="px-5 py-3.5 border-t border-slate-100 bg-[#F8FAFC] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalNovoAberto(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-200/60 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={salvando || (modObj.codigo === 'atletismo' ? participantesAtivos.length === 0 : participantesAtivos.length < 2)}
                onClick={handleSortearECriarAgora}
                className="px-5 py-2 rounded-xl bg-[#00A878] hover:bg-[#087A5B] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs disabled:opacity-45 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {salvando
                    ? 'Criando...'
                    : chaveamentoDuplicado
                    ? 'Substituir & Abrir'
                    : 'Sortear & Abrir Agora'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL DE CONFERÊNCIA DOS ALUNOS DA EQUIPE                        */}
      {/* ================================================================ */}
      {participanteInspecionado && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setParticipanteInspecionado(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[82vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div>
                <h4 className="text-sm font-black text-[#0F2540]">{participanteInspecionado.nome}</h4>
                <p className="text-xs text-slate-400">
                  {participanteInspecionado.atletasDetalhes?.length || 0} aluno(s) inscrito(s) ·{' '}
                  {participanteInspecionado.statusHomologacao}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setParticipanteInspecionado(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-1.5">
              {!participanteInspecionado.atletasDetalhes ||
              participanteInspecionado.atletasDetalhes.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">Nenhum aluno vinculado.</p>
              ) : (
                participanteInspecionado.atletasDetalhes.map((al, idx) => (
                  <div
                    key={al.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F8FAFC] text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F2540] truncate">
                        {idx + 1}. {al.nomeCompleto}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {al.semDocumento ? (
                          <span className="text-rose-600 font-semibold">Sem documento</span>
                        ) : (
                          `${al.documentoTipo} ${al.documentoNumero}`
                        )}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        al.semDocumento ? 'bg-rose-100 text-rose-700' : 'bg-emerald-50 text-[#087A5B]'
                      }`}
                    >
                      {al.semDocumento ? 'Pendente' : 'OK'}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-100 flex justify-between">
              <button
                type="button"
                onClick={() => {
                  toggleParticipante(participanteInspecionado.id);
                  setParticipanteInspecionado(null);
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
              >
                {excluidosIds.includes(participanteInspecionado.id) ? '+ Incluir no sorteio' : 'Remover do sorteio'}
              </button>
              <button
                type="button"
                onClick={() => setParticipanteInspecionado(null)}
                className="px-4 py-1.5 rounded-xl bg-[#0F2540] text-white text-xs font-bold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      <ModalConfigCadernoAtletismo
        aberto={modalCadernoAtletismoAberto}
        onFechar={() => setModalCadernoAtletismoAberto(false)}
        atletas={atletas}
        inscricoes={inscricoes}
        chaveamentosAtletismo={chaveamentos.filter((c) => c.formato === 'BALIZAMENTO_ATLETISMO')}
        raiasPadrao={Number(raiasAtletismo) || 5}
        onConfirmar={(opcoes) => handleGerarCadernoPistaAtletismoChaveamento(opcoes)}
      />
    </div>
  );
}
