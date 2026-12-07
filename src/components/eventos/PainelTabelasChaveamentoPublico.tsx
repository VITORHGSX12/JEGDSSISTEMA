'use client';

import React, { useMemo, useState } from 'react';
import {
  Trophy,
  GitBranch,
  BarChart3,
  ListOrdered,
  Calendar,
  MapPin,
  Filter,
  Swords,
  Layers,
} from 'lucide-react';
import {
  ChaveamentoEventoItem,
  PartidaEventoItem,
  LinhaClassificacao,
} from '@/types/eventos';
import {
  FASES_LABEL,
  formatarDataBR,
} from '@/lib/eventos-service';
import {
  ByeEntradaFase,
  DestinoDiretoJogo,
  EstruturaXadrez,
  FaseAtletismo,
  ORDEM_FASES_MATA_MATA,
  ProvaAtletismoBalizamento,
  analisarByesMataMata,
  calcularClassificacaoXadrez,
  formatarPlacarComPenaltis,
  normalizarCodigoModalidade,
  obterConfigColunasModalidade,
  ordenarFasesPorArvoreMataMata,
} from '@/lib/chaveamento-service';

interface ClassificacaoGrupo {
  chave: string;
  modalidadeNome: string;
  modalidadeCodigo: string;
  categoria: string;
  sexo: string;
  grupo: string;
  linhas: LinhaClassificacao[];
}

interface PainelTabelasChaveamentoPublicoProps {
  partidas: PartidaEventoItem[];
  classificacoes: ClassificacaoGrupo[];
  chaveamentos: ChaveamentoEventoItem[];
}

const ORDEM_FASES = ORDEM_FASES_MATA_MATA;
const ORDEM_CATS: Record<string, number> = {
  PRE_MIRIM: 1,
  MIRIM: 2,
  INFANTIL: 3,
  INFANTO: 4,
  JUNIOR: 5,
};

function isTbd(id?: string | null): boolean {
  return !id || id.startsWith('TBD_');
}

function iniciais(sigla?: string | null): string {
  if (!sigla) return '?';
  const clean = sigla.replace(/[^A-Za-zÀ-ÿ0-9\s]/g, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase() || '?';
}

interface CompeticaoAgrupada {
  chave: string;
  modalidadeCodigo: string;
  modalidadeNome: string;
  categoria: string;
  sexo: string;
  partidas: PartidaEventoItem[];
  mataMata: PartidaEventoItem[];
  gruposPartidas: PartidaEventoItem[];
  tabelas: ClassificacaoGrupo[];
  chaveamento?: ChaveamentoEventoItem;
}

export function PainelTabelasChaveamentoPublico({
  partidas,
  classificacoes,
  chaveamentos,
}: PainelTabelasChaveamentoPublicoProps) {
  const [filtroMod, setFiltroMod] = useState<string>('TODAS');
  const [filtroCat, setFiltroCat] = useState<string>('TODAS');
  const [filtroSexo, setFiltroSexo] = useState<string>('TODOS');
  const [subAbaPorComp, setSubAbaPorComp] = useState<Record<string, 'CHAVEAMENTO' | 'RESULTADOS' | 'CLASSIFICACAO'>>({});

  // Agrupa competições reais (partidas coletivas/tênis de mesa + classificações)
  const competicoes = useMemo<CompeticaoAgrupada[]>(() => {
    const mapa = new Map<string, CompeticaoAgrupada>();

    const garantir = (cod: string, nome: string, cat: string, sexo: string) => {
      const codNorm = normalizarCodigoModalidade(cod);
      const chave = `${codNorm}|${cat}|${sexo}`;
      if (!mapa.has(chave)) {
        mapa.set(chave, {
          chave,
          modalidadeCodigo: codNorm,
          modalidadeNome: nome,
          categoria: cat,
          sexo,
          partidas: [],
          mataMata: [],
          gruposPartidas: [],
          tabelas: [],
        });
      }
      return mapa.get(chave)!;
    };

    partidas.forEach((p) => {
      const comp = garantir(p.modalidadeCodigo, p.modalidadeNome, p.categoria, p.sexo);
      comp.partidas.push(p);
      if (p.fase === 'GRUPOS') comp.gruposPartidas.push(p);
      else comp.mataMata.push(p);
    });

    classificacoes.forEach((t) => {
      const comp = garantir(t.modalidadeCodigo, t.modalidadeNome, t.categoria, t.sexo);
      comp.tabelas.push(t);
    });

    chaveamentos.forEach((ch) => {
      if (ch.formato === 'BALIZAMENTO_ATLETISMO' || ch.formato === 'SUICO_XADREZ') return;
      const comp = garantir(ch.modalidadeCodigo, ch.modalidadeNome, ch.categoria, ch.sexo);
      comp.chaveamento = ch;
    });

    return Array.from(mapa.values())
      .map((c) => ({
        ...c,
        partidas: [...c.partidas].sort((a, b) => (a.numeroJogo || 0) - (b.numeroJogo || 0)),
        mataMata: [...c.mataMata].sort((a, b) => (a.numeroJogo || 0) - (b.numeroJogo || 0)),
        gruposPartidas: [...c.gruposPartidas].sort((a, b) => (a.numeroJogo || 0) - (b.numeroJogo || 0)),
      }))
      .sort((a, b) => {
        const cmpMod = a.modalidadeNome.localeCompare(b.modalidadeNome, 'pt-BR');
        if (cmpMod !== 0) return cmpMod;
        const cmpCat = (ORDEM_CATS[a.categoria] || 9) - (ORDEM_CATS[b.categoria] || 9);
        if (cmpCat !== 0) return cmpCat;
        return a.sexo.localeCompare(b.sexo);
      });
  }, [partidas, classificacoes, chaveamentos]);

  const chaveamentosIndividuais = useMemo(
    () =>
      chaveamentos.filter(
        (c) => c.formato === 'BALIZAMENTO_ATLETISMO' || c.formato === 'SUICO_XADREZ'
      ),
    [chaveamentos]
  );

  // Lista real de modalidades disponíveis para a barra lateral
  const modalidadesSidebar = useMemo(() => {
    const map = new Map<string, { codigo: string; nome: string; count: number }>();
    competicoes.forEach((c) => {
      const cur = map.get(c.modalidadeCodigo);
      if (cur) cur.count += 1;
      else map.set(c.modalidadeCodigo, { codigo: c.modalidadeCodigo, nome: c.modalidadeNome, count: 1 });
    });
    chaveamentosIndividuais.forEach((ch) => {
      const cod = normalizarCodigoModalidade(ch.modalidadeCodigo);
      const cur = map.get(cod);
      if (cur) cur.count += 1;
      else map.set(cod, { codigo: cod, nome: ch.modalidadeNome, count: 1 });
    });
    return Array.from(map.values()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [competicoes, chaveamentosIndividuais]);

  const competicoesFiltradas = useMemo(() => {
    return competicoes.filter((c) => {
      if (filtroMod !== 'TODAS' && c.modalidadeCodigo !== filtroMod) return false;
      if (filtroCat !== 'TODAS' && c.categoria !== filtroCat) return false;
      if (filtroSexo !== 'TODOS' && c.sexo !== filtroSexo) return false;
      return true;
    });
  }, [competicoes, filtroMod, filtroCat, filtroSexo]);

  const individuaisFiltrados = useMemo(() => {
    return chaveamentosIndividuais.filter((ch) => {
      const cod = normalizarCodigoModalidade(ch.modalidadeCodigo);
      if (filtroMod !== 'TODAS' && cod !== filtroMod) return false;
      if (filtroCat !== 'TODAS' && ch.categoria !== filtroCat) return false;
      if (filtroSexo !== 'TODOS' && ch.sexo !== filtroSexo) return false;
      return true;
    });
  }, [chaveamentosIndividuais, filtroMod, filtroCat, filtroSexo]);

  const semDados = competicoes.length === 0 && chaveamentosIndividuais.length === 0;

  if (semDados) {
    return (
      <div className="bg-white border border-[#E2EAE5] rounded-2xl p-12 text-center space-y-2 shadow-2xs">
        <Trophy className="w-8 h-8 text-[#00A878]/50 mx-auto" />
        <p className="text-sm font-semibold text-[#17221D]">
          Nenhum chaveamento ou tabela publicado ainda.
        </p>
        <p className="text-xs text-slate-500">
          As tabelas de classificação e chaveamentos aparecem automaticamente conforme os jogos são cadastrados pela SEMED.
        </p>
      </div>
    );
  }

  const renderCardByePublico = (bye: ByeEntradaFase, keyStr: string) => (
    <div
      key={keyStr}
      className="bg-[#ECFDF5]/80 rounded-xl border border-dashed border-[#00A878]/50 px-3 py-2 flex items-center justify-between gap-2"
      title={`${bye.escolaNome} — Classificada automaticamente (BYE)`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span className="w-6 h-6 rounded-full bg-[#0B4F35] text-white text-[10px] font-black flex items-center justify-center shrink-0">
          {iniciais(bye.escolaSigla || bye.escolaNome)}
        </span>
        <div className="min-w-0 flex-1">
          <span className="text-[11px] font-bold text-[#17221D] block truncate">
            {bye.escolaSigla || bye.escolaNome}
          </span>
          <span className="text-[9px] font-bold uppercase tracking-wider text-[#087A5B] block">
            Classificada automaticamente
          </span>
        </div>
      </div>
      <span className="px-2 py-0.5 rounded-md bg-[#00A878] text-white text-[9px] font-black uppercase tracking-wider shrink-0">
        BYE
      </span>
    </div>
  );

  const renderCardBracketFifa = (
    p: PartidaEventoItem,
    isFinal = false,
    byeIds?: Set<string>,
    destinoDireto?: DestinoDiretoJogo
  ) => {
    const encerrado = p.status === 'ENCERRADO' || p.status === 'WO';
    const aoVivo = p.status === 'AO_VIVO';
    const tbdA = isTbd(p.escolaAId);
    const tbdB = isTbd(p.escolaBId);
    const venceuA =
      encerrado && (p.vencedorEscolaId === p.escolaAId || (!p.vencedorEscolaId && p.placarA > p.placarB));
    const venceuB =
      encerrado && (p.vencedorEscolaId === p.escolaBId || (!p.vencedorEscolaId && p.placarB > p.placarA));

    return (
      <div
        key={p.id}
        className={`bg-white rounded-xl border overflow-hidden transition-all shadow-[0_1px_3px_rgba(11,79,53,0.06)] ${
          isFinal
            ? 'border-[#0B4F35]/40 ring-2 ring-[#00A878]/15'
            : aoVivo
            ? 'border-rose-300 ring-1 ring-rose-200'
            : 'border-[#DCE5DF]'
        }`}
      >
        {/* Linha meta sutil */}
        <div className="px-3 py-1.5 bg-[#F7F9F8] border-b border-[#E8EFEA] flex items-center justify-between text-[10px] text-slate-500">
          <span className="font-mono font-semibold text-slate-500">
            J{p.numeroJogo || '-'} · {formatarDataBR(p.dataEvento).slice(0, 5)} {p.horario}
          </span>
          <span
            className={`font-bold uppercase ${
              aoVivo ? 'text-rose-600' : encerrado ? 'text-[#0B4F35]' : 'text-slate-400'
            }`}
          >
            {aoVivo ? '● Ao vivo' : p.status === 'WO' ? 'W.O.' : encerrado ? 'Encerrado' : 'Agendado'}
          </span>
        </div>

        {/* Equipe A */}
        <div
          className={`flex items-stretch justify-between border-b border-[#EDF2EE] ${
            venceuA ? 'bg-[#F2FBF6]' : 'bg-white'
          }`}
        >
          <div className="flex items-center gap-2.5 px-3 py-2.5 min-w-0 flex-1">
            {!tbdA && (
              <span
                className={`w-6 h-6 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                  venceuA ? 'bg-[#0B4F35] text-white' : 'bg-[#EEF3F0] text-[#17221D]'
                }`}
              >
                {iniciais(p.escolaASigla || p.escolaANome)}
              </span>
            )}
            <span
              className={`text-xs truncate ${
                venceuA
                  ? 'font-black text-[#0B4F35]'
                  : venceuB
                  ? 'font-medium text-slate-400'
                  : tbdA
                  ? 'font-medium text-slate-400 italic'
                  : 'font-bold text-[#17221D]'
              }`}
            >
              {p.escolaASigla || p.escolaANome}
            </span>
            {byeIds && !tbdA && byeIds.has(p.escolaAId) && (
              <span className="px-1.5 py-0.2 rounded bg-emerald-50 border border-emerald-200 text-[9px] font-black text-[#087A5B] uppercase shrink-0">
                BYE
              </span>
            )}
          </div>
          <div
            className={`w-10 flex items-center justify-center text-sm font-black tabular-nums border-l border-[#EDF2EE] shrink-0 ${
              venceuA
                ? 'bg-[#D7F3E5] text-[#0B4F35]'
                : 'bg-[#F8FAF9] text-[#17221D]'
            }`}
          >
            {p.status === 'AGENDADO' ? '–' : p.placarA}
          </div>
        </div>

        {/* Equipe B */}
        <div
          className={`flex items-stretch justify-between ${
            venceuB ? 'bg-[#F2FBF6]' : 'bg-white'
          }`}
        >
          <div className="flex items-center gap-2.5 px-3 py-2.5 min-w-0 flex-1">
            {!tbdB && (
              <span
                className={`w-6 h-6 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                  venceuB ? 'bg-[#0B4F35] text-white' : 'bg-[#EEF3F0] text-[#17221D]'
                }`}
              >
                {iniciais(p.escolaBSigla || p.escolaBNome)}
              </span>
            )}
            <span
              className={`text-xs truncate ${
                venceuB
                  ? 'font-black text-[#0B4F35]'
                  : venceuA
                  ? 'font-medium text-slate-400'
                  : tbdB
                  ? 'font-medium text-slate-400 italic'
                  : 'font-bold text-[#17221D]'
              }`}
            >
              {p.escolaBSigla || p.escolaBNome}
            </span>
            {byeIds && !tbdB && byeIds.has(p.escolaBId) && (
              <span className="px-1.5 py-0.2 rounded bg-emerald-50 border border-emerald-200 text-[9px] font-black text-[#087A5B] uppercase shrink-0">
                BYE
              </span>
            )}
          </div>
          <div
            className={`w-10 flex items-center justify-center text-sm font-black tabular-nums border-l border-[#EDF2EE] shrink-0 ${
              venceuB
                ? 'bg-[#D7F3E5] text-[#0B4F35]'
                : 'bg-[#F8FAF9] text-[#17221D]'
            }`}
          >
            {p.status === 'AGENDADO' ? '–' : p.placarB}
          </div>
        </div>

        {encerrado && p.detalhesPlacar && (
          <div className="px-3 py-1 bg-[#F7F9F8] border-t border-[#EDF2EE] text-[10px] text-center font-semibold text-slate-500">
            {p.detalhesPlacar}
          </div>
        )}
        {destinoDireto?.pulaColuna && (
          <div className="px-3 py-1 bg-[#ECFDF5] border-t border-[#D1FAE5] text-[10px] text-center font-bold text-[#087A5B]">
            Avança direto p/ {FASES_LABEL[destinoDireto.targetFase] || destinoDireto.targetFase}
            {destinoDireto.targetNumeroJogo ? ` (J${destinoDireto.targetNumeroJogo})` : ''} →
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* ============================================================ */}
      {/* BARRA LATERAL ESQUERDA: MODALIDADES + CATEGORIAS             */}
      {/* ============================================================ */}
      <aside className="w-full lg:w-60 shrink-0 space-y-4">
        {/* Card Modalidades */}
        <div className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-4 py-3 bg-[#0B4F35] text-white flex items-center justify-between">
            <span className="text-sm font-bold tracking-tight">Modalidades</span>
            <span className="text-[11px] font-semibold bg-white/15 px-2 py-0.5 rounded-full tabular-nums">
              {modalidadesSidebar.length}
            </span>
          </div>
          <div className="p-1.5 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible">
            <button
              type="button"
              onClick={() => setFiltroMod('TODAS')}
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                filtroMod === 'TODAS'
                  ? 'bg-[#E8F7F1] text-[#0B4F35] font-bold border-l-4 border-l-[#0B4F35]'
                  : 'text-slate-600 hover:bg-[#F7F9F8] hover:text-[#17221D]'
              }`}
            >
              <span className="flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Todas</span>
              </span>
              <span className="text-[10px] tabular-nums opacity-70">
                {competicoes.length + chaveamentosIndividuais.length}
              </span>
            </button>

            {modalidadesSidebar.map((m) => {
              const ativa = filtroMod === m.codigo;
              return (
                <button
                  key={m.codigo}
                  type="button"
                  onClick={() => setFiltroMod(m.codigo)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                    ativa
                      ? 'bg-[#E8F7F1] text-[#0B4F35] font-bold border-l-4 border-l-[#0B4F35]'
                      : 'text-slate-600 hover:bg-[#F7F9F8] hover:text-[#17221D]'
                  }`}
                >
                  <span className="truncate">{m.nome}</span>
                  <span className="text-[10px] tabular-nums opacity-70">{m.count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Card Categorias & Naipe */}
        <div className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden shadow-2xs">
          <div className="px-4 py-3 bg-[#0B4F35] text-white flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 opacity-90" />
            <span className="text-sm font-bold tracking-tight">Categorias</span>
          </div>
          <div className="p-3 space-y-2.5">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Faixa Etária
              </label>
              <select
                value={filtroCat}
                onChange={(e) => setFiltroCat(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F7F9F8] border border-[#DCE5DF] text-xs font-semibold text-[#17221D] focus:outline-none focus:border-[#0B4F35]"
              >
                <option value="TODAS">Todas as Categorias</option>
                <option value="PRE_MIRIM">Pré-Mirim (6–8 anos)</option>
                <option value="MIRIM">Mirim (9–11 anos)</option>
                <option value="INFANTIL">Infantil (12–14 anos)</option>
                <option value="INFANTO">Infanto (15–17 anos)</option>
                <option value="JUNIOR">Júnior (18–20 anos)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Naipe
              </label>
              <select
                value={filtroSexo}
                onChange={(e) => setFiltroSexo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F7F9F8] border border-[#DCE5DF] text-xs font-semibold text-[#17221D] focus:outline-none focus:border-[#0B4F35]"
              >
                <option value="TODOS">Todos os Naipes</option>
                <option value="FEMININO">Feminino</option>
                <option value="MASCULINO">Masculino</option>
              </select>
            </div>
            {(filtroMod !== 'TODAS' || filtroCat !== 'TODAS' || filtroSexo !== 'TODOS') && (
              <button
                type="button"
                onClick={() => {
                  setFiltroMod('TODAS');
                  setFiltroCat('TODAS');
                  setFiltroSexo('TODOS');
                }}
                className="w-full py-1.5 rounded-lg text-[11px] font-bold text-[#0B4F35] bg-[#E8F7F1] hover:bg-[#D7F3E5] transition-colors cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* ============================================================ */}
      {/* ÁREA PRINCIPAL: CHAVEAMENTOS FIFA/NCAA + CLASSIFICAÇÕES      */}
      {/* ============================================================ */}
      <div className="flex-1 min-w-0 space-y-6 w-full">
        {competicoesFiltradas.length === 0 && individuaisFiltrados.length === 0 ? (
          <div className="bg-white border border-[#DCE5DF] rounded-2xl p-10 text-center text-sm text-slate-500">
            Nenhuma competição encontrada para o filtro selecionado.
          </div>
        ) : (
          <>
            {competicoesFiltradas.map((comp) => {
              const temMataMata = comp.mataMata.length > 0;
              const temTabelas = comp.tabelas.length > 0;
              const defaultSub = temMataMata ? 'CHAVEAMENTO' : temTabelas ? 'CLASSIFICACAO' : 'RESULTADOS';
              const subAtiva = subAbaPorComp[comp.chave] || defaultSub;
              const sexoLabel = comp.sexo === 'FEMININO' ? 'Feminino' : 'Masculino';
              const configCol = obterConfigColunasModalidade(comp.modalidadeCodigo);

              const arvoreComp = ordenarFasesPorArvoreMataMata(
                ORDEM_FASES.map((fase) => ({
                  fase,
                  label: fase === 'FINAL' ? 'Final' : FASES_LABEL[fase] || fase,
                  jogos: comp.mataMata.filter((p) => p.fase === fase),
                })).filter((col) => col.jogos.length > 0)
              );
              const fasesCols = arvoreComp.fasesOrdenadas;
              const analiseByesComp = analisarByesMataMata(fasesCols);
              const jogoTerceiro = comp.mataMata.find((p) => p.fase === 'TERCEIRO_LUGAR') || null;
              const jogoFinalComp = comp.mataMata.find((p) => p.fase === 'FINAL') || null;
              const ladosOpostosComp = (() => {
                const temEsq = comp.mataMata.some((p) => p.grupo === 'Lado Esquerdo');
                const temDir = comp.mataMata.some((p) => p.grupo === 'Lado Direito');
                if (!temEsq || !temDir || !jogoFinalComp) return null;

                const fasesBase = ORDEM_FASES.filter((f) => f !== 'FINAL');
                const extrasRaiz = [jogoFinalComp];
                const ordEsq = ordenarFasesPorArvoreMataMata(
                  fasesBase
                    .map((fase) => ({
                      fase,
                      label: FASES_LABEL[fase] || fase,
                      jogos: comp.mataMata.filter((p) => p.fase === fase && p.grupo === 'Lado Esquerdo'),
                    }))
                    .filter((col) => col.jogos.length > 0),
                  extrasRaiz
                );
                const ordDir = ordenarFasesPorArvoreMataMata(
                  fasesBase
                    .map((fase) => ({
                      fase,
                      label: FASES_LABEL[fase] || fase,
                      jogos: comp.mataMata.filter((p) => p.fase === fase && p.grupo === 'Lado Direito'),
                    }))
                    .filter((col) => col.jogos.length > 0),
                  extrasRaiz
                );
                if (ordEsq.fasesOrdenadas.length === 0 || ordDir.fasesOrdenadas.length === 0) return null;

                return {
                  fasesEsq: ordEsq.fasesOrdenadas,
                  fasesDir: ordDir.fasesOrdenadas,
                  analiseEsq: analisarByesMataMata(ordEsq.fasesOrdenadas),
                  analiseDir: analisarByesMataMata(ordDir.fasesOrdenadas),
                  destinoPorJogoId: { ...ordEsq.destinoPorJogoId, ...ordDir.destinoPorJogoId },
                };
              })();
              const destinoCompPorJogoId = ladosOpostosComp?.destinoPorJogoId || arvoreComp.destinoPorJogoId;

              const faseBadge = temMataMata && temTabelas
                ? 'Grupos + Eliminatória'
                : temMataMata
                ? 'Fase: Eliminatória'
                : 'Fase de Grupos';

              return (
                <div key={comp.chave} className="space-y-5">
                  {/* CARD PRINCIPAL DA COMPETIÇÃO */}
                  <div className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden shadow-2xs">
                    {/* Cabeçalho Institucional Verde */}
                    <div className="px-5 py-3.5 bg-[#0B4F35] text-white flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Trophy className="w-4 h-4 text-[#A7F3D0] shrink-0" />
                        <h3 className="text-sm sm:text-base font-bold tracking-tight truncate">
                          {comp.modalidadeNome} – {comp.categoria.charAt(0) + comp.categoria.slice(1).toLowerCase()} {sexoLabel}
                        </h3>
                      </div>
                      <span className="text-[11px] font-semibold bg-white/15 px-3 py-1 rounded-full whitespace-nowrap">
                        {faseBadge}
                      </span>
                    </div>

                    {/* Sub-abas da Competição */}
                    <div className="px-5 border-b border-[#E8EFEA] bg-white flex items-center gap-5 overflow-x-auto">
                      {temMataMata && (
                        <button
                          type="button"
                          onClick={() => setSubAbaPorComp((prev) => ({ ...prev, [comp.chave]: 'CHAVEAMENTO' }))}
                          className={`py-3 text-xs font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                            subAtiva === 'CHAVEAMENTO'
                              ? 'border-[#0B4F35] text-[#0B4F35]'
                              : 'border-transparent text-slate-500 hover:text-[#17221D]'
                          }`}
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          <span>Chaveamento</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSubAbaPorComp((prev) => ({ ...prev, [comp.chave]: 'RESULTADOS' }))}
                        className={`py-3 text-xs font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                          subAtiva === 'RESULTADOS'
                            ? 'border-[#0B4F35] text-[#0B4F35]'
                            : 'border-transparent text-slate-500 hover:text-[#17221D]'
                        }`}
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Resultados ({comp.partidas.length})</span>
                      </button>
                      {temTabelas && (
                        <button
                          type="button"
                          onClick={() => setSubAbaPorComp((prev) => ({ ...prev, [comp.chave]: 'CLASSIFICACAO' }))}
                          className={`py-3 text-xs font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                            subAtiva === 'CLASSIFICACAO'
                              ? 'border-[#0B4F35] text-[#0B4F35]'
                              : 'border-transparent text-slate-500 hover:text-[#17221D]'
                          }`}
                        >
                          <ListOrdered className="w-3.5 h-3.5" />
                          <span>Classificação</span>
                        </button>
                      )}
                    </div>

                    {/* CONTEÚDO: CHAVEAMENTO VISUAL FIFA/NCAA */}
                    {subAtiva === 'CHAVEAMENTO' && temMataMata && (
                      <div className="p-4 sm:p-6 bg-[#F7F9F8] overflow-x-auto">
                        {ladosOpostosComp && jogoFinalComp ? (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0B4F35] bg-[#E9EFEA] border border-[#C5D3CA] px-3 py-1 rounded-full">
                                Chaveamento em Lados Opostos · Lado Esquerdo → Final ← Lado Direito
                              </span>
                            </div>
                            <div className="flex items-stretch gap-6 min-w-max">
                              {(() => {
                                const renderColunaSide = (
                                  fasesSide: typeof ladosOpostosComp.fasesEsq,
                                  analiseSide: typeof ladosOpostosComp.analiseEsq,
                                  colIdx: number,
                                  direcao: 'ESQ' | 'DIR'
                                ) => {
                                  const col = fasesSide[colIdx];
                                  const proxCol =
                                    colIdx < fasesSide.length - 1
                                      ? fasesSide[colIdx + 1]
                                      : { fase: 'FINAL', label: 'Final', jogos: [jogoFinalComp] };
                                  const temByesNaPrimeira = colIdx === 0 && analiseSide.totalByesPrimeiraFase > 0;
                                  const diretosDaCol0 = temByesNaPrimeira
                                    ? col.jogos.filter((j) => destinoCompPorJogoId[j.id]?.pulaColuna)
                                    : [];
                                  const diretosIdsCol0 = new Set(diretosDaCol0.map((j) => j.id));
                                  const byeIdsCol =
                                    colIdx === 1 && analiseSide.totalByesPrimeiraFase > 0
                                      ? analiseSide.byeIdsSegundaFase
                                      : undefined;
                                  const gruposPorAlvo =
                                    !temByesNaPrimeira && col.jogos.length < proxCol.jogos.length * 2
                                      ? (() => {
                                          const buckets = proxCol.jogos.map(() => [] as typeof col.jogos);
                                          col.jogos.forEach((orig, idx) => {
                                            const refTag = orig.numeroJogo ? `TBD_VENCEDOR_J${orig.numeroJogo}` : null;
                                            let tIdx = refTag
                                              ? proxCol.jogos.findIndex((t) => t.escolaAId === refTag || t.escolaBId === refTag)
                                              : -1;
                                            if (tIdx === -1) tIdx = Math.min(idx, proxCol.jogos.length - 1);
                                            buckets[tIdx].push(orig);
                                          });
                                          return buckets;
                                        })()
                                      : null;
                                  const connClass =
                                    direcao === 'ESQ'
                                      ? 'hidden sm:block absolute top-1/2 -right-6 w-6 h-px bg-[#C5D3CA]'
                                      : 'hidden sm:block absolute top-1/2 -left-6 w-6 h-px bg-[#C5D3CA]';

                                  return (
                                    <div key={`${direcao}-${col.fase}`} className="w-[230px] flex flex-col">
                                      <div className="mb-4 px-3 py-1.5 rounded-lg bg-[#E9EFEA] flex items-center justify-between gap-2">
                                        <span className="text-xs font-bold text-[#17221D]">{col.label}</span>
                                        <span className="text-[10px] font-semibold text-slate-500">
                                          {temByesNaPrimeira
                                            ? `${col.jogos.length} jogo(s) · ${analiseSide.totalByesPrimeiraFase} BYE`
                                            : `${col.jogos.length} jogo(s)`}
                                        </span>
                                      </div>

                                      <div className="flex-1 flex flex-col justify-around gap-5">
                                        {temByesNaPrimeira
                                          ? (
                                              <>
                                                {analiseSide.entradasPrimeiraFasePorAlvo.map((entradas, bIdx) => {
                                                  const filtradas = entradas.filter(
                                                    (ent) => ent.tipo === 'BYE' || !diretosIdsCol0.has(ent.partida.id)
                                                  );
                                                  if (filtradas.length === 0) return null;
                                                  return (
                                                    <div key={`bye-slot-${direcao}-${bIdx}`} className="flex-1 flex flex-col justify-center gap-2">
                                                      {filtradas.map((ent, eIdx) =>
                                                        ent.tipo === 'JOGO' ? (
                                                          <div key={ent.partida.id} className="relative">
                                                            {renderCardBracketFifa(ent.partida, false, undefined, destinoCompPorJogoId[ent.partida.id])}
                                                            <span aria-hidden="true" className={connClass} />
                                                          </div>
                                                        ) : (
                                                          <div key={`bye-${direcao}-${bIdx}-${eIdx}-${ent.escolaId}`} className="relative">
                                                            {renderCardByePublico(ent, `card-bye-${direcao}-${bIdx}-${eIdx}-${ent.escolaId}`)}
                                                            <span aria-hidden="true" className={connClass} />
                                                          </div>
                                                        )
                                                      )}
                                                    </div>
                                                  );
                                                })}
                                                {diretosDaCol0.length > 0 && (
                                                  <div className="flex flex-col gap-2 pt-2 border-t border-dashed border-[#C5D3CA]">
                                                    {diretosDaCol0.map((j) => (
                                                      <div key={j.id} className="relative">
                                                        {renderCardBracketFifa(j, false, undefined, destinoCompPorJogoId[j.id])}
                                                      </div>
                                                    ))}
                                                  </div>
                                                )}
                                              </>
                                            )
                                          : gruposPorAlvo
                                          ? gruposPorAlvo.map((bucket, bIdx) => (
                                              <div key={`slot-${direcao}-${bIdx}`} className="flex-1 flex flex-col justify-center gap-3">
                                                {bucket.map((jogo) => (
                                                  <div key={jogo.id} className="relative">
                                                    {renderCardBracketFifa(jogo, false, byeIdsCol, destinoCompPorJogoId[jogo.id])}
                                                    {!destinoCompPorJogoId[jogo.id]?.pulaColuna && (
                                                      <span aria-hidden="true" className={connClass} />
                                                    )}
                                                  </div>
                                                ))}
                                              </div>
                                            ))
                                          : col.jogos.map((jogo) => (
                                              <div key={jogo.id} className="relative">
                                                {renderCardBracketFifa(jogo, false, byeIdsCol, destinoCompPorJogoId[jogo.id])}
                                                {!destinoCompPorJogoId[jogo.id]?.pulaColuna && (
                                                  <span aria-hidden="true" className={connClass} />
                                                )}
                                              </div>
                                            ))}
                                      </div>
                                    </div>
                                  );
                                };

                                return (
                                  <>
                                    {ladosOpostosComp.fasesEsq.map((_, colIdx) =>
                                      renderColunaSide(ladosOpostosComp.fasesEsq, ladosOpostosComp.analiseEsq, colIdx, 'ESQ')
                                    )}

                                    {/* Centro: Grande Final + 3º Lugar */}
                                    <div className="w-[240px] flex flex-col justify-center gap-6">
                                      <div>
                                        <div className="mb-3 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center gap-1.5">
                                          <Trophy className="w-3.5 h-3.5 text-amber-600" />
                                          <span className="text-xs font-bold text-[#17221D] uppercase">Grande Final</span>
                                        </div>
                                        {renderCardBracketFifa(jogoFinalComp, true)}
                                      </div>

                                      {jogoTerceiro && (
                                        <div className="pt-4 border-t border-dashed border-[#C5D3CA] space-y-2.5">
                                          <div className="px-3 py-1 rounded-lg bg-[#E9EFEA] text-center">
                                            <span className="text-[11px] font-bold text-slate-600 uppercase">
                                              Disputa de 3º Lugar
                                            </span>
                                          </div>
                                          {renderCardBracketFifa(jogoTerceiro, false)}
                                        </div>
                                      )}
                                    </div>

                                    {[...ladosOpostosComp.fasesDir.keys()]
                                      .reverse()
                                      .map((colIdx) =>
                                        renderColunaSide(ladosOpostosComp.fasesDir, ladosOpostosComp.analiseDir, colIdx, 'DIR')
                                      )}
                                  </>
                                );
                              })()}
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-stretch gap-6 min-w-max">
                              {fasesCols.map((col, colIdx) => {
                            const isFinalCol = col.fase === 'FINAL';
                            const proxCol = colIdx < fasesCols.length - 1 ? fasesCols[colIdx + 1] : null;
                            const temByesNaPrimeira = colIdx === 0 && analiseByesComp.totalByesPrimeiraFase > 0;
                            const diretosDaCol0Std = temByesNaPrimeira
                              ? col.jogos.filter((j) => destinoCompPorJogoId[j.id]?.pulaColuna)
                              : [];
                            const diretosIdsCol0Std = new Set(diretosDaCol0Std.map((j) => j.id));
                            const byeIdsCol =
                              colIdx === 1 && analiseByesComp.totalByesPrimeiraFase > 0
                                ? analiseByesComp.byeIdsSegundaFase
                                : undefined;
                            const mapaPorAlvo =
                              !temByesNaPrimeira && proxCol && col.jogos.length < proxCol.jogos.length * 2
                                ? (() => {
                                    const buckets = proxCol.jogos.map(() => [] as typeof col.jogos);
                                    const diretosProxima: typeof col.jogos = [];
                                    col.jogos.forEach((orig, idx) => {
                                      if (destinoCompPorJogoId[orig.id]?.pulaColuna) {
                                        diretosProxima.push(orig);
                                        return;
                                      }
                                      const refTag = orig.numeroJogo ? `TBD_VENCEDOR_J${orig.numeroJogo}` : null;
                                      let tIdx = refTag
                                        ? proxCol.jogos.findIndex((t) => t.escolaAId === refTag || t.escolaBId === refTag)
                                        : -1;
                                      if (tIdx === -1) tIdx = Math.min(idx, proxCol.jogos.length - 1);
                                      buckets[tIdx].push(orig);
                                    });
                                    return { buckets, diretosProxima };
                                  })()
                                : null;

                            return (
                              <div key={col.fase} className="w-[245px] flex flex-col">
                                {/* Pill de Fase */}
                                <div className="mb-4 px-3 py-1.5 rounded-lg bg-[#E9EFEA] flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-[#17221D]">
                                    {col.label}
                                  </span>
                                  <span className="text-[10px] font-semibold text-slate-500">
                                    {temByesNaPrimeira
                                      ? `${col.jogos.length} jogo(s) · ${analiseByesComp.totalByesPrimeiraFase} BYE`
                                      : `${col.jogos.length} jogo(s)`}
                                  </span>
                                </div>

                                {/* Cards centralizados com conectores */}
                                <div className="flex-1 flex flex-col justify-around gap-5">
                                  {temByesNaPrimeira
                                    ? (
                                        <>
                                          {analiseByesComp.entradasPrimeiraFasePorAlvo.map((entradas, bIdx) => {
                                            const filtradas = entradas.filter(
                                              (ent) => ent.tipo === 'BYE' || !diretosIdsCol0Std.has(ent.partida.id)
                                            );
                                            if (filtradas.length === 0) return null;
                                            return (
                                              <div key={`bye-slot-${bIdx}`} className="flex-1 flex flex-col justify-center gap-2">
                                                {filtradas.map((ent, eIdx) =>
                                                  ent.tipo === 'JOGO' ? (
                                                    <div key={ent.partida.id} className="relative">
                                                      {renderCardBracketFifa(ent.partida, false, undefined, destinoCompPorJogoId[ent.partida.id])}
                                                      <span
                                                        aria-hidden="true"
                                                        className="hidden sm:block absolute top-1/2 -right-6 w-6 h-px bg-[#C5D3CA]"
                                                      />
                                                    </div>
                                                  ) : (
                                                    <div key={`bye-${bIdx}-${eIdx}-${ent.escolaId}`} className="relative">
                                                      {renderCardByePublico(ent, `card-bye-${bIdx}-${eIdx}-${ent.escolaId}`)}
                                                      <span
                                                        aria-hidden="true"
                                                        className="hidden sm:block absolute top-1/2 -right-6 w-6 h-px bg-[#C5D3CA]"
                                                      />
                                                    </div>
                                                  )
                                                )}
                                              </div>
                                            );
                                          })}
                                          {diretosDaCol0Std.length > 0 && (
                                            <div className="flex flex-col gap-2 pt-2 border-t border-dashed border-[#C5D3CA]">
                                              {diretosDaCol0Std.map((j) => (
                                                <div key={j.id} className="relative">
                                                  {renderCardBracketFifa(j, false, undefined, destinoCompPorJogoId[j.id])}
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </>
                                      )
                                    : mapaPorAlvo
                                    ? (
                                        <>
                                          {mapaPorAlvo.buckets.map((bucket, bIdx) => (
                                            <div key={`slot-${bIdx}`} className="flex-1 flex flex-col justify-center gap-3">
                                              {bucket.map((jogo) => (
                                                <div key={jogo.id} className="relative">
                                                  {renderCardBracketFifa(jogo, isFinalCol, byeIdsCol, destinoCompPorJogoId[jogo.id])}
                                                  {colIdx < fasesCols.length - 1 && !destinoCompPorJogoId[jogo.id]?.pulaColuna && (
                                                    <span
                                                      aria-hidden="true"
                                                      className="hidden sm:block absolute top-1/2 -right-6 w-6 h-px bg-[#C5D3CA]"
                                                    />
                                                  )}
                                                  {colIdx > 0 && (
                                                    <span
                                                      aria-hidden="true"
                                                      className="hidden sm:block absolute top-1/2 -left-3 w-3 h-px bg-[#C5D3CA]"
                                                    />
                                                  )}
                                                </div>
                                              ))}
                                            </div>
                                          ))}
                                          {mapaPorAlvo.diretosProxima.length > 0 && (
                                            <div className="flex flex-col gap-3 pt-2 border-t border-dashed border-[#C5D3CA]">
                                              {mapaPorAlvo.diretosProxima.map((jogo) => (
                                                <div key={jogo.id} className="relative">
                                                  {renderCardBracketFifa(jogo, isFinalCol, byeIdsCol, destinoCompPorJogoId[jogo.id])}
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </>
                                      )
                                    : col.jogos.map((jogo) => (
                                        <div key={jogo.id} className="relative">
                                          {isFinalCol && (
                                            <div className="flex justify-center mb-2">
                                              <Trophy className="w-5 h-5 text-[#0B4F35]" />
                                            </div>
                                          )}
                                          {renderCardBracketFifa(jogo, isFinalCol, byeIdsCol, destinoCompPorJogoId[jogo.id])}
                                          {/* Conector horizontal à direita */}
                                          {colIdx < fasesCols.length - 1 && !destinoCompPorJogoId[jogo.id]?.pulaColuna && (
                                            <span
                                              aria-hidden="true"
                                              className="hidden sm:block absolute top-1/2 -right-6 w-6 h-px bg-[#C5D3CA]"
                                            />
                                          )}
                                          {/* Conector horizontal à esquerda */}
                                          {colIdx > 0 && (
                                            <span
                                              aria-hidden="true"
                                              className="hidden sm:block absolute top-1/2 -left-3 w-3 h-px bg-[#C5D3CA]"
                                            />
                                          )}
                                        </div>
                                      ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Disputa de 3º lugar abaixo da árvore para manter a Final centralizada */}
                        {jogoTerceiro && (
                          <div className="mt-5 pt-4 border-t border-dashed border-[#C5D3CA] flex justify-end min-w-max">
                            <div className="w-[245px] space-y-2.5">
                              <div className="px-3 py-1 rounded-lg bg-[#E9EFEA] text-center">
                                <span className="text-[11px] font-bold text-slate-600 uppercase">
                                  Disputa de 3º Lugar
                                </span>
                              </div>
                              {renderCardBracketFifa(jogoTerceiro, false)}
                            </div>
                          </div>
                        )}
                          </>
                        )}
                      </div>
                    )}

                    {/* CONTEÚDO: RESULTADOS / LISTA DE PARTIDAS */}
                    {subAtiva === 'RESULTADOS' && (
                      <div className="p-4 sm:p-5 bg-[#F7F9F8] space-y-2.5">
                        {comp.partidas.map((p) => {
                          const encerrado = p.status === 'ENCERRADO' || p.status === 'WO';
                          const aoVivo = p.status === 'AO_VIVO';
                          const venceuA = encerrado && (p.vencedorEscolaId === p.escolaAId || (!p.vencedorEscolaId && p.placarA > p.placarB));
                          const venceuB = encerrado && (p.vencedorEscolaId === p.escolaBId || (!p.vencedorEscolaId && p.placarB > p.placarA));
                          return (
                            <div
                              key={p.id}
                              className="bg-white border border-[#E2EAE5] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-2.5 text-[11px] text-slate-500 sm:w-48 shrink-0">
                                <span className="font-mono font-bold text-[#0B4F35]">J{p.numeroJogo || '-'}</span>
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {formatarDataBR(p.dataEvento).slice(0, 5)} · {p.horario}
                                </span>
                                {p.local && (
                                  <span className="hidden md:flex items-center gap-1 truncate">
                                    <MapPin className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{p.local}</span>
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-center gap-3 flex-1 min-w-0">
                                <span className={`text-xs sm:text-sm truncate text-right flex-1 ${venceuA ? 'font-black text-[#0B4F35]' : 'font-semibold text-[#17221D]'}`}>
                                  {p.escolaASigla || p.escolaANome}
                                </span>
                                <span className="px-3 py-1 rounded-lg bg-[#F4F7F5] border border-[#DCE5DF] text-sm font-black tabular-nums text-[#17221D] shrink-0">
                                  {p.status === 'AGENDADO' ? '×' : formatarPlacarComPenaltis(p.placarA, p.placarB, p.detalhesPlacar)}
                                </span>
                                <span className={`text-xs sm:text-sm truncate text-left flex-1 ${venceuB ? 'font-black text-[#0B4F35]' : 'font-semibold text-[#17221D]'}`}>
                                  {p.escolaBSigla || p.escolaBNome}
                                </span>
                              </div>

                              <div className="flex items-center justify-end gap-2 sm:w-36 shrink-0">
                                <span className="text-[10px] font-semibold text-slate-400 truncate">
                                  {p.grupo || FASES_LABEL[p.fase] || p.fase}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                    aoVivo
                                      ? 'bg-rose-600 text-white'
                                      : encerrado
                                      ? 'bg-[#E8F7F1] text-[#0B4F35]'
                                      : 'bg-slate-100 text-slate-500'
                                  }`}
                                >
                                  {aoVivo ? 'Ao Vivo' : p.status === 'WO' ? 'W.O.' : encerrado ? 'Fim' : 'Agend.'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* CONTEÚDO: CLASSIFICAÇÃO (QUANDO SELECIONADA NA SUB-ABA) */}
                    {subAtiva === 'CLASSIFICACAO' && temTabelas && (
                      <div className="p-4 sm:p-5 space-y-4">
                        {comp.tabelas.map((tab) => (
                          <div key={tab.chave} className="border border-[#E2EAE5] rounded-xl overflow-hidden">
                            <div className="px-4 py-2.5 bg-[#F7F9F8] border-b border-[#E2EAE5] flex items-center justify-between">
                              <span className="text-xs font-bold text-[#17221D]">{tab.grupo}</span>
                              <span className="text-[11px] text-slate-500">{configCol.notaPontuacao}</span>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs sm:text-sm text-left">
                                <thead className="bg-[#F9FBFA] text-slate-500 text-[11px] font-bold border-b border-[#E2EAE5]">
                                  <tr>
                                    <th className="py-2.5 px-3.5 w-10">#</th>
                                    <th className="py-2.5 px-3.5">Equipe</th>
                                    <th className="py-2.5 px-2.5 text-center">J</th>
                                    <th className="py-2.5 px-2.5 text-center">V</th>
                                    {configCol.permiteEmpate && <th className="py-2.5 px-2.5 text-center">E</th>}
                                    <th className="py-2.5 px-2.5 text-center">D</th>
                                    <th className="py-2.5 px-2.5 text-center">{configCol.labelPro}</th>
                                    <th className="py-2.5 px-2.5 text-center">{configCol.labelContra}</th>
                                    <th className="py-2.5 px-2.5 text-center">{configCol.labelSaldo}</th>
                                    <th className="py-2.5 px-3.5 text-center text-[#0B4F35]">Pts</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#EDF2EE] tabular-nums">
                                  {tab.linhas.map((l, i) => (
                                    <tr key={l.escolaId} className={i < 2 ? 'bg-[#F2FBF6]/70' : 'bg-white'}>
                                      <td className="py-3 px-3.5 font-bold text-slate-500">{i + 1}</td>
                                      <td className="py-3 px-3.5 font-bold text-[#17221D]">{l.escolaSigla}</td>
                                      <td className="py-3 px-2.5 text-center text-slate-600">{l.jogos}</td>
                                      <td className="py-3 px-2.5 text-center font-semibold text-[#0B4F35]">{l.vitorias}</td>
                                      {configCol.permiteEmpate && <td className="py-3 px-2.5 text-center text-slate-600">{l.empates}</td>}
                                      <td className="py-3 px-2.5 text-center text-slate-600">{l.derrotas}</td>
                                      <td className="py-3 px-2.5 text-center text-slate-600">{l.pro}</td>
                                      <td className="py-3 px-2.5 text-center text-slate-600">{l.contra}</td>
                                      <td className="py-3 px-2.5 text-center font-semibold text-slate-700">{l.saldo}</td>
                                      <td className="py-3 px-3.5 text-center font-black text-[#0B4F35]">{l.pontos}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* CARD DE CLASSIFICAÇÕES LOGO ABAIXO DO CHAVEAMENTO (COMO NA REFERÊNCIA) */}
                  {subAtiva === 'CHAVEAMENTO' && temTabelas && (
                    <div className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden shadow-2xs">
                      <div className="px-5 py-3 bg-[#0B4F35] text-white flex items-center justify-between gap-2">
                        <span className="text-sm font-bold flex items-center gap-2">
                          <BarChart3 className="w-4 h-4 text-[#A7F3D0]" />
                          <span>Classificações — {comp.modalidadeNome} ({comp.categoria})</span>
                        </span>
                        <span className="text-[11px] opacity-85">{comp.tabelas.length} grupo(s)</span>
                      </div>
                      <div className="divide-y divide-[#E8EFEA]">
                        {comp.tabelas.map((tab) => (
                          <div key={tab.chave} className="overflow-x-auto">
                            {comp.tabelas.length > 1 && (
                              <div className="px-4 py-2 bg-[#F7F9F8] text-xs font-bold text-[#0B4F35]">
                                {tab.grupo}
                              </div>
                            )}
                            <table className="w-full text-xs sm:text-sm text-left">
                              <thead className="bg-[#F9FBFA] text-slate-500 text-[11px] font-bold border-b border-[#E2EAE5]">
                                <tr>
                                  <th className="py-2.5 px-4 w-10">#</th>
                                  <th className="py-2.5 px-4">Equipe</th>
                                  <th className="py-2.5 px-2.5 text-center">J</th>
                                  <th className="py-2.5 px-2.5 text-center">V</th>
                                  {configCol.permiteEmpate && <th className="py-2.5 px-2.5 text-center">E</th>}
                                  <th className="py-2.5 px-2.5 text-center">D</th>
                                  <th className="py-2.5 px-2.5 text-center">{configCol.labelPro}</th>
                                  <th className="py-2.5 px-2.5 text-center">{configCol.labelContra}</th>
                                  <th className="py-2.5 px-2.5 text-center">{configCol.labelSaldo}</th>
                                  <th className="py-2.5 px-4 text-center text-[#0B4F35]">Pts</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#EDF2EE] tabular-nums">
                                {tab.linhas.map((l, i) => (
                                  <tr key={l.escolaId} className={i < 2 ? 'bg-[#F2FBF6]/70' : 'bg-white'}>
                                    <td className="py-3 px-4 font-bold text-slate-500">{i + 1}</td>
                                    <td className="py-3 px-4 font-bold text-[#17221D]">{l.escolaSigla}</td>
                                    <td className="py-3 px-2.5 text-center text-slate-600">{l.jogos}</td>
                                    <td className="py-3 px-2.5 text-center font-semibold text-[#0B4F35]">{l.vitorias}</td>
                                    {configCol.permiteEmpate && <td className="py-3 px-2.5 text-center text-slate-600">{l.empates}</td>}
                                    <td className="py-3 px-2.5 text-center text-slate-600">{l.derrotas}</td>
                                    <td className="py-3 px-2.5 text-center text-slate-600">{l.pro}</td>
                                    <td className="py-3 px-2.5 text-center text-slate-600">{l.contra}</td>
                                    <td className="py-3 px-2.5 text-center font-semibold text-slate-700">{l.saldo}</td>
                                    <td className="py-3 px-4 text-center font-black text-[#0B4F35]">{l.pontos}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* MODALIDADES INDIVIDUAIS: ATLETISMO E XADREZ */}
            {individuaisFiltrados.map((ch) => {
              let est: any = null;
              try {
                est = ch.estruturaJson ? JSON.parse(ch.estruturaJson) : null;
              } catch {
                est = null;
              }
              if (!est) return null;

              const sexoLabel = ch.sexo === 'FEMININO' ? 'Feminino' : 'Masculino';

              if (ch.formato === 'BALIZAMENTO_ATLETISMO' && Array.isArray(est.provas)) {
                return (
                  <div key={ch.id} className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden shadow-2xs">
                    <div className="px-5 py-3.5 bg-[#0B4F35] text-white flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
                        <Swords className="w-4 h-4 text-[#A7F3D0]" />
                        <span>{ch.modalidadeNome} – {ch.categoria} {sexoLabel}</span>
                      </h3>
                      <span className="text-[11px] font-semibold bg-white/15 px-3 py-1 rounded-full">
                        Mata-Mata Olímpico em Raias
                      </span>
                    </div>
                    <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#F7F9F8]">
                      {(est.provas as ProvaAtletismoBalizamento[]).map((pr) => {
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

                        return (
                          <div key={pr.prova} className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
                            <div className="px-4 py-2.5 bg-[#E8F7F1] border-b border-[#DCE5DF] flex items-center justify-between gap-2">
                              <span className="font-bold text-xs text-[#0B4F35] uppercase">
                                Prova: {pr.prova}
                              </span>
                              <span className="text-[10px] font-semibold text-[#0B4F35]/80">
                                {pr.provaEmRaias === false ? 'Grupo Único' : `Até ${pr.maxRaias || 5} raias`}
                              </span>
                            </div>
                            <div className="p-3 space-y-3">
                              {pr.finalizada && pr.podio && (
                                <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-[11px] space-y-0.5">
                                  <p className="font-black text-[#0B4F35] uppercase text-[10px]">Pódio Oficial</p>
                                  {pr.podio.ouro && (
                                    <p className="font-semibold text-[#17221D]">
                                      🥇 {pr.podio.ouro.atletaNome} <span className="text-slate-500">({pr.podio.ouro.escolaNome || pr.podio.ouro.escolaSigla})</span>
                                    </p>
                                  )}
                                  {pr.podio.prata && (
                                    <p className="font-semibold text-[#17221D]">
                                      🥈 {pr.podio.prata.atletaNome} <span className="text-slate-500">({pr.podio.prata.escolaNome || pr.podio.prata.escolaSigla})</span>
                                    </p>
                                  )}
                                  {pr.podio.bronze && (
                                    <p className="font-semibold text-[#17221D]">
                                      🥉 {pr.podio.bronze.atletaNome} <span className="text-slate-500">({pr.podio.bronze.escolaNome || pr.podio.bronze.escolaSigla})</span>
                                    </p>
                                  )}
                                </div>
                              )}

                              {fases.map((fase) => {
                                const ehFaseInicial = fase.numero === 1 && fase.tipo === 'ELIMINATORIA';
                                const ehFaseFinal = fase.tipo === 'FINAL';
                                const tagMomento = ehFaseFinal
                                  ? 'FINALISTAS (CHEGARAM NA FINAL)'
                                  : ehFaseInicial
                                  ? 'LARGADA INICIAL (QUEM COMEÇA)'
                                  : 'FASE CLASSIFICATÓRIA';

                                return (
                                <div
                                  key={fase.numero}
                                  className={`space-y-2 rounded-xl p-2.5 border ${
                                    ehFaseFinal
                                      ? 'bg-amber-50/50 border-amber-200/80'
                                      : 'bg-white border-slate-100'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <p className="text-[11px] font-black uppercase text-[#0B4F35]">
                                        {fase.numero}ª Fase · {fase.nome}
                                      </p>
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                          ehFaseFinal
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-[#E8F7F1] text-[#0B4F35]'
                                        }`}
                                      >
                                        {tagMomento}
                                      </span>
                                    </div>
                                    {fase.tipo === 'ELIMINATORIA' && (
                                      <span className="text-[10px] font-semibold text-slate-400">
                                        {fase.vagasPorTempo && fase.vagasPorTempo > 0
                                          ? `Q + ${fase.vagasPorTempo}q`
                                          : 'Proporcional (3/5)'}
                                      </span>
                                    )}
                                  </div>

                                  {fase.series.map((s) => (
                                    <div key={s.numero} className="space-y-1 bg-[#F8FAF9] rounded-lg p-2">
                                      <div className="flex items-center justify-between gap-2">
                                        <p className="text-[11px] font-bold text-slate-600">{s.nome}</p>
                                        {fase.tipo === 'ELIMINATORIA' && s.vagasDiretas && (
                                          <span className="text-[10px] font-bold text-[#0B4F35]">
                                            Passam {s.vagasDiretas}
                                          </span>
                                        )}
                                      </div>
                                      {s.raias.map((r) => (
                                        <div
                                          key={r.raia}
                                          className={`flex items-center justify-between gap-2 text-xs py-1.5 px-2 rounded border-b border-slate-100 last:border-0 ${
                                            r.classificado ? 'bg-emerald-50/80' : ''
                                          }`}
                                        >
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <strong className="text-[#0B4F35]">
                                                {pr.provaEmRaias === false ? `#${r.raia}` : `R${r.raia}`}
                                              </strong>
                                              <span className="font-bold text-[#17221D]">{r.atletaNome}</span>
                                              {r.classificado && (
                                                <span className="px-1.5 py-0.5 rounded bg-[#00A878] text-white text-[9px] font-black">
                                                  {r.tipoClassificacao === 'q' ? 'Finalista (q)' : 'Finalista'}
                                                </span>
                                              )}
                                            </div>
                                            <p className="text-[11px] text-slate-500 pl-6">
                                              {r.escolaNome ? `${r.escolaNome} (${r.escolaSigla})` : r.escolaSigla}
                                            </p>
                                          </div>
                                          <span className="font-mono font-bold text-[#0B4F35] shrink-0">
                                            {r.posicao ? `${r.posicao}º ` : ''}
                                            {r.marca || '–'}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  ))}
                                </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              if (ch.formato === 'SUICO_XADREZ' && est.rodadas) {
                const estruturaXadrez = est as EstruturaXadrez;
                const classifXadrez = calcularClassificacaoXadrez(estruturaXadrez);
                const jogadorPorId = new Map(
                  (estruturaXadrez.jogadores || []).map((j) => [j.id, j])
                );
                const totalMesas = estruturaXadrez.rodadas.reduce((acc, r) => acc + r.mesas.length, 0);
                const subXadrez = subAbaPorComp[ch.id] || 'CHAVEAMENTO';

                return (
                  <div key={ch.id} className="space-y-4">
                    <div className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden shadow-2xs">
                      <div className="px-5 py-3.5 bg-[#0B4F35] text-white flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
                          <Trophy className="w-4 h-4 text-[#A7F3D0]" />
                          <span>Xadrez – {ch.categoria} {sexoLabel}</span>
                        </h3>
                        <span className="text-[11px] font-semibold bg-white/15 px-3 py-1 rounded-full">
                          {estruturaXadrez.sistema} · {estruturaXadrez.rodadas.length}/{estruturaXadrez.totalRodadasPrevistas} rodadas
                        </span>
                      </div>

                      {/* Sub-abas Xadrez: Confrontos & Rodadas | Classificação */}
                      <div className="px-5 border-b border-[#E8EFEA] bg-white flex items-center gap-5 overflow-x-auto">
                        <button
                          type="button"
                          onClick={() => setSubAbaPorComp((prev) => ({ ...prev, [ch.id]: 'CHAVEAMENTO' }))}
                          className={`py-3 text-xs font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                            subXadrez === 'CHAVEAMENTO'
                              ? 'border-[#0B4F35] text-[#0B4F35]'
                              : 'border-transparent text-slate-500 hover:text-[#17221D]'
                          }`}
                        >
                          <Swords className="w-3.5 h-3.5" />
                          <span>Jogos & Confrontos ({totalMesas})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubAbaPorComp((prev) => ({ ...prev, [ch.id]: 'CLASSIFICACAO' }))}
                          className={`py-3 text-xs font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                            subXadrez === 'CLASSIFICACAO'
                              ? 'border-[#0B4F35] text-[#0B4F35]'
                              : 'border-transparent text-slate-500 hover:text-[#17221D]'
                          }`}
                        >
                          <ListOrdered className="w-3.5 h-3.5" />
                          <span>Classificação ({classifXadrez.length})</span>
                        </button>
                      </div>

                      {/* CONFRONTOS POR RODADA */}
                      {subXadrez === 'CHAVEAMENTO' && (
                        <div className="p-4 sm:p-5 bg-[#F7F9F8] space-y-4">
                          {estruturaXadrez.rodadas.map((rod) => {
                            const decididas = rod.mesas.filter((m) => m.resultado !== 'PENDENTE').length;
                            return (
                              <div key={rod.numero} className="space-y-2">
                                <div className="flex items-center justify-between px-1">
                                  <span className="px-2.5 py-1 rounded-lg bg-[#E9EFEA] text-xs font-bold text-[#17221D]">
                                    {rod.numero}ª Rodada
                                  </span>
                                  <span className="text-[11px] font-semibold text-slate-500">
                                    {decididas}/{rod.mesas.length} mesa(s) concluída(s)
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  {rod.mesas.map((m) => {
                                    const escBrancas = jogadorPorId.get(m.brancasId)?.escolaSigla;
                                    const escPretas = m.pretasId !== 'BYE' ? jogadorPorId.get(m.pretasId)?.escolaSigla : undefined;
                                    const venceuBrancas = m.resultado === '1-0' || m.resultado === 'BYE';
                                    const venceuPretas = m.resultado === '0-1';
                                    const empate = m.resultado === '0.5-0.5';
                                    const pendente = m.resultado === 'PENDENTE';

                                    return (
                                      <div
                                        key={`${rod.numero}-${m.mesa}`}
                                        className="bg-white rounded-xl border border-[#DCE5DF] overflow-hidden shadow-[0_1px_2px_rgba(11,79,53,0.05)]"
                                      >
                                        <div className="px-3 py-1.5 bg-[#F7F9F8] border-b border-[#E8EFEA] flex items-center justify-between text-[10px]">
                                          <span className="font-mono font-bold text-[#0B4F35]">
                                            Mesa {m.mesa}
                                          </span>
                                          <span
                                            className={`font-bold uppercase ${
                                              pendente ? 'text-slate-400' : 'text-[#0B4F35]'
                                            }`}
                                          >
                                            {pendente
                                              ? 'Agendada'
                                              : m.resultado === 'BYE'
                                              ? 'BYE (+1.0)'
                                              : empate
                                              ? 'Empate (½ - ½)'
                                              : `Resultado: ${m.resultado}`}
                                          </span>
                                        </div>

                                        {/* Brancas */}
                                        <div
                                          className={`flex items-stretch justify-between border-b border-[#EDF2EE] ${
                                            venceuBrancas ? 'bg-[#F2FBF6]' : 'bg-white'
                                          }`}
                                        >
                                          <div className="px-3 py-2 min-w-0 flex-1">
                                            <p
                                              className={`text-xs truncate ${
                                                venceuBrancas
                                                  ? 'font-black text-[#0B4F35]'
                                                  : venceuPretas
                                                  ? 'font-medium text-slate-400'
                                                  : 'font-bold text-[#17221D]'
                                              }`}
                                            >
                                              ♔ {m.brancasNome}
                                            </p>
                                            {escBrancas && (
                                              <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                                {escBrancas}
                                              </p>
                                            )}
                                          </div>
                                          <div
                                            className={`w-11 flex items-center justify-center text-xs font-black tabular-nums border-l border-[#EDF2EE] shrink-0 ${
                                              venceuBrancas
                                                ? 'bg-[#D7F3E5] text-[#0B4F35]'
                                                : 'bg-[#F8FAF9] text-[#17221D]'
                                            }`}
                                          >
                                            {pendente ? '–' : venceuBrancas ? '1' : empate ? '½' : '0'}
                                          </div>
                                        </div>

                                        {/* Pretas */}
                                        <div
                                          className={`flex items-stretch justify-between ${
                                            venceuPretas ? 'bg-[#F2FBF6]' : 'bg-white'
                                          }`}
                                        >
                                          <div className="px-3 py-2 min-w-0 flex-1">
                                            <p
                                              className={`text-xs truncate ${
                                                m.pretasId === 'BYE'
                                                  ? 'font-bold text-[#0B4F35] italic'
                                                  : venceuPretas
                                                  ? 'font-black text-[#0B4F35]'
                                                  : venceuBrancas
                                                  ? 'font-medium text-slate-400'
                                                  : 'font-bold text-[#17221D]'
                                              }`}
                                            >
                                              {m.pretasId === 'BYE' ? 'BYE (Folga)' : `♚ ${m.pretasNome}`}
                                            </p>
                                            {escPretas && (
                                              <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                                {escPretas}
                                              </p>
                                            )}
                                          </div>
                                          <div
                                            className={`w-11 flex items-center justify-center text-xs font-black tabular-nums border-l border-[#EDF2EE] shrink-0 ${
                                              venceuPretas
                                                ? 'bg-[#D7F3E5] text-[#0B4F35]'
                                                : 'bg-[#F8FAF9] text-[#17221D]'
                                            }`}
                                          >
                                            {pendente || m.pretasId === 'BYE' ? '–' : venceuPretas ? '1' : empate ? '½' : '0'}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* CLASSIFICAÇÃO NA SUB-ABA */}
                      {subXadrez === 'CLASSIFICACAO' && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs sm:text-sm text-left">
                            <thead className="bg-[#F9FBFA] text-slate-500 text-[11px] font-bold border-b border-[#E2EAE5]">
                              <tr>
                                <th className="py-2.5 px-4 w-12">#</th>
                                <th className="py-2.5 px-4">Enxadrista</th>
                                <th className="py-2.5 px-4">Escola</th>
                                <th className="py-2.5 px-3 text-center">J</th>
                                <th className="py-2.5 px-3 text-center text-[#0B4F35]">Pts</th>
                                <th className="py-2.5 px-4 text-center">Buchholz</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EDF2EE] tabular-nums">
                              {classifXadrez.map((c, idx) => (
                                <tr key={c.id} className={idx < 3 ? 'bg-[#F2FBF6]/70' : 'bg-white'}>
                                  <td className="py-3 px-4 font-bold text-slate-500">{idx + 1}º</td>
                                  <td className="py-3 px-4 font-bold text-[#17221D]">{c.nome}</td>
                                  <td className="py-3 px-4 text-slate-600">{c.sigla}</td>
                                  <td className="py-3 px-3 text-center text-slate-600">{c.jogos}</td>
                                  <td className="py-3 px-3 text-center font-black text-[#0B4F35]">{c.pontos.toFixed(1)}</td>
                                  <td className="py-3 px-4 text-center font-mono text-slate-600">{c.buchholz.toFixed(1)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* CLASSIFICAÇÃO LOGO ABAIXO DOS CONFRONTOS (QUANDO EM JOGOS & CONFRONTOS) */}
                    {subXadrez === 'CHAVEAMENTO' && (
                      <div className="bg-white border border-[#DCE5DF] rounded-2xl overflow-hidden shadow-2xs">
                        <div className="px-5 py-2.5 bg-[#F7F9F8] border-b border-[#E2EAE5] flex items-center justify-between">
                          <span className="text-xs font-bold text-[#0B4F35] flex items-center gap-1.5">
                            <BarChart3 className="w-3.5 h-3.5" />
                            <span>Classificação — Xadrez ({ch.categoria} {sexoLabel})</span>
                          </span>
                          <span className="text-[11px] text-slate-500">Critério: Pontos → Buchholz</span>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs sm:text-sm text-left">
                            <thead className="bg-[#F9FBFA] text-slate-500 text-[11px] font-bold border-b border-[#E2EAE5]">
                              <tr>
                                <th className="py-2.5 px-4 w-12">#</th>
                                <th className="py-2.5 px-4">Enxadrista</th>
                                <th className="py-2.5 px-4">Escola</th>
                                <th className="py-2.5 px-3 text-center">J</th>
                                <th className="py-2.5 px-3 text-center text-[#0B4F35]">Pts</th>
                                <th className="py-2.5 px-4 text-center">Buchholz</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EDF2EE] tabular-nums">
                              {classifXadrez.map((c, idx) => (
                                <tr key={c.id} className={idx < 3 ? 'bg-[#F2FBF6]/70' : 'bg-white'}>
                                  <td className="py-3 px-4 font-bold text-slate-500">{idx + 1}º</td>
                                  <td className="py-3 px-4 font-bold text-[#17221D]">{c.nome}</td>
                                  <td className="py-3 px-4 text-slate-600">{c.sigla}</td>
                                  <td className="py-3 px-3 text-center text-slate-600">{c.jogos}</td>
                                  <td className="py-3 px-3 text-center font-black text-[#0B4F35]">{c.pontos.toFixed(1)}</td>
                                  <td className="py-3 px-4 text-center font-mono text-slate-600">{c.buchholz.toFixed(1)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              }

              return null;
            })}
          </>
        )}
      </div>
    </div>
  );
}
