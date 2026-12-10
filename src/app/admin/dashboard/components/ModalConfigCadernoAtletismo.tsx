'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, Layers, Printer, X } from 'lucide-react';
import { Atleta, InscricaoEquipe } from '@/types/jegd';
import { ChaveamentoEventoItem } from '@/types/eventos';
import { JegdsRulesService } from '@/services/jegds-rules';

export interface OpcoesCadernoAtletismo {
  filtroPares: string[]; // Ex: ["PRE_MIRIM__MASCULINO", "MIRIM__FEMININO"]
  provasFiltro: string[]; // Vazio = todas as provas
  maxRaias: number;
  tituloEtapaPersonalizado?: string;
}

interface ModalConfigCadernoAtletismoProps {
  aberto: boolean;
  onFechar: () => void;
  atletas: Atleta[];
  inscricoes: InscricaoEquipe[];
  chaveamentosAtletismo?: ChaveamentoEventoItem[];
  raiasPadrao?: number;
  onConfirmar: (opcoes: OpcoesCadernoAtletismo) => Promise<void> | void;
}

const CATEGORIAS_ORDEM = [
  { id: 'PRE_MIRIM', label: 'Pré-Mirim', faixa: '6 a 8 anos' },
  { id: 'MIRIM', label: 'Mirim', faixa: '9 a 11 anos' },
  { id: 'INFANTIL', label: 'Infantil', faixa: '12 a 14 anos' },
  { id: 'INFANTO', label: 'Infanto', faixa: '15 a 17 anos' },
  { id: 'JUNIOR', label: 'Júnior', faixa: '18 a 20 anos' },
] as const;

const PROVAS_OPCOES = [
  { id: '75m', label: '75m' },
  { id: '100m', label: '100m' },
  { id: '200m', label: '200m' },
  { id: '400m', label: '400m' },
  { id: '1000m', label: '1000m' },
  { id: 'salto', label: 'Salto' },
] as const;

export function ModalConfigCadernoAtletismo({
  aberto,
  onFechar,
  atletas,
  inscricoes,
  chaveamentosAtletismo = [],
  raiasPadrao = 5,
  onConfirmar,
}: ModalConfigCadernoAtletismoProps) {
  const [paresSelecionados, setParesSelecionados] = useState<string[]>([]);
  const [provasSelecionadas, setProvasSelecionadas] = useState<string[]>(
    PROVAS_OPCOES.map((p) => p.id)
  );
  const [maxRaias, setMaxRaias] = useState<number>(raiasPadrao);
  const [tituloEtapa, setTituloEtapa] = useState<string>('');
  const [gerando, setGerando] = useState(false);
  const [ultimoGerado, setUltimoGerado] = useState<string | null>(null);

  // Calcula quantos atletas e provas existem por (Categoria x Naipe) no Atletismo
  const resumoPares = useMemo(() => {
    const mapa = new Map<
      string,
      { categoria: string; sexo: 'MASCULINO' | 'FEMININO'; atletasIds: Set<string>; provas: Set<string> }
    >();

    const registrar = (cat: string, sx: string, atlId: string, provas: string[] = []) => {
      if (sx !== 'MASCULINO' && sx !== 'FEMININO') return;
      const k = `${cat}__${sx}`;
      if (!mapa.has(k)) {
        mapa.set(k, { categoria: cat, sexo: sx, atletasIds: new Set(), provas: new Set() });
      }
      const item = mapa.get(k)!;
      item.atletasIds.add(atlId);
      provas.forEach((p) => {
        if (p && p.trim()) item.provas.add(p.trim());
      });
    };

    inscricoes
      .filter((i) => (i.modalidadeCodigo || '').toLowerCase().includes('atletismo'))
      .forEach((insc) => {
        (insc.atletaIds || []).forEach((atlId) => {
          registrar(insc.categoria, insc.sexo, atlId, insc.provasPorAtleta?.[atlId] || []);
        });
      });

    atletas.forEach((atl) => {
      const modAtl = (atl.modalidadesInscritas || []).find((m) =>
        (m.modalidadeCodigo || '').toLowerCase().includes('atletismo')
      );
      if (!modAtl) return;
      const cat =
        atl.categoriaCalculada || JegdsRulesService.calcularCategoria(atl.dataNascimento).categoria;
      if (!cat) return;
      registrar(cat, atl.sexo, atl.id, modAtl.provas || []);
    });

    chaveamentosAtletismo
      .filter((c) => c.formato === 'BALIZAMENTO_ATLETISMO')
      .forEach((ch) => {
        const k = `${ch.categoria}__${ch.sexo}`;
        if (!mapa.has(k) && (ch.sexo === 'MASCULINO' || ch.sexo === 'FEMININO')) {
          mapa.set(k, {
            categoria: ch.categoria,
            sexo: ch.sexo,
            atletasIds: new Set(),
            provas: new Set(),
          });
        }
      });

    return mapa;
  }, [atletas, inscricoes, chaveamentosAtletismo]);

  const todosParesDisponiveis = useMemo(() => {
    const lista: string[] = [];
    CATEGORIAS_ORDEM.forEach((cat) => {
      (['MASCULINO', 'FEMININO'] as const).forEach((sx) => {
        const k = `${cat.id}__${sx}`;
        const info = resumoPares.get(k);
        if (info && (info.atletasIds.size > 0 || chaveamentosAtletismo.some((c) => `${c.categoria}__${c.sexo}` === k))) {
          lista.push(k);
        }
      });
    });
    return lista;
  }, [resumoPares, chaveamentosAtletismo]);

  useEffect(() => {
    if (aberto) {
      setParesSelecionados(
        todosParesDisponiveis.length > 0
          ? todosParesDisponiveis
          : CATEGORIAS_ORDEM.flatMap((c) => [`${c.id}__MASCULINO`, `${c.id}__FEMININO`])
      );
      setProvasSelecionadas(PROVAS_OPCOES.map((p) => p.id));
      setMaxRaias(raiasPadrao || 5);
      setUltimoGerado(null);
    }
  }, [aberto, todosParesDisponiveis, raiasPadrao]);

  if (!aberto) return null;

  const togglePar = (chave: string) => {
    setUltimoGerado(null);
    setParesSelecionados((prev) =>
      prev.includes(chave) ? prev.filter((x) => x !== chave) : [...prev, chave]
    );
  };

  const toggleProva = (id: string) => {
    setUltimoGerado(null);
    setProvasSelecionadas((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selecionarSomenteCategoria = (catId: string, label: string) => {
    setUltimoGerado(null);
    const ambos = [`${catId}__MASCULINO`, `${catId}__FEMININO`];
    const filtrados = ambos.filter((k) => todosParesDisponiveis.includes(k));
    setParesSelecionados(filtrados.length > 0 ? filtrados : ambos);
    setTituloEtapa(`Categoria ${label}`);
  };

  const selecionarPorNaipe = (sexo?: 'MASCULINO' | 'FEMININO') => {
    setUltimoGerado(null);
    const base =
      todosParesDisponiveis.length > 0
        ? todosParesDisponiveis
        : CATEGORIAS_ORDEM.flatMap((c) => [`${c.id}__MASCULINO`, `${c.id}__FEMININO`]);
    if (!sexo) {
      setParesSelecionados(base);
      setTituloEtapa('');
    } else {
      setParesSelecionados(base.filter((k) => k.endsWith(`__${sexo}`)));
      setTituloEtapa(sexo === 'MASCULINO' ? 'Etapa Masculina' : 'Etapa Feminina');
    }
  };

  const handleGerar = async () => {
    if (paresSelecionados.length === 0) {
      alert('Selecione pelo menos uma categoria/naipe para gerar o caderno.');
      return;
    }
    if (provasSelecionadas.length === 0) {
      alert('Selecione pelo menos uma prova do Atletismo.');
      return;
    }
    try {
      setGerando(true);
      const todasProvasMarcadas = provasSelecionadas.length === PROVAS_OPCOES.length;
      await onConfirmar({
        filtroPares: paresSelecionados,
        provasFiltro: todasProvasMarcadas ? [] : provasSelecionadas,
        maxRaias: Number(maxRaias) || 5,
        tituloEtapaPersonalizado: tituloEtapa.trim() || undefined,
      });
      setUltimoGerado(
        `Caderno gerado com ${paresSelecionados.length} bloco(s) de categoria/naipe! Para imprimir outro caderno separado, altere a seleção acima e clique novamente.`
      );
    } finally {
      setGerando(false);
    }
  };

  return (
    <div
      onClick={onFechar}
      className="fixed inset-0 z-[110] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
      >
        {/* Cabeçalho */}
        <div className="bg-[#0F2540] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black tracking-tight">
                Montar Caderno de Pista / Atletismo por Etapa
              </h3>
              <p className="text-[11px] text-slate-300">
                Escolha apenas as categorias, naipes e provas que vão competir nesta etapa.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {/* Atalhos rápidos */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#0F2540] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#00A878]" />
                Atalhos Rápidos (1 clique)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => selecionarPorNaipe(undefined)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-emerald-50 text-[11px] font-bold text-[#0F2540] cursor-pointer"
                >
                  Marcar Todas
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUltimoGerado(null);
                    setParesSelecionados([]);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-rose-50 text-[11px] font-bold text-slate-600 cursor-pointer"
                >
                  Limpar
                </button>
                <button
                  type="button"
                  onClick={() => selecionarPorNaipe('MASCULINO')}
                  className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-[11px] font-bold text-blue-800 cursor-pointer"
                >
                  Só Masculino
                </button>
                <button
                  type="button"
                  onClick={() => selecionarPorNaipe('FEMININO')}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100 text-[11px] font-bold text-rose-800 cursor-pointer"
                >
                  Só Feminino
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
              <span className="text-[10px] font-bold text-slate-500 uppercase mr-1">
                Caderno separado de:
              </span>
              {CATEGORIAS_ORDEM.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => selecionarSomenteCategoria(cat.id, cat.label)}
                  className="px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:border-[#00A878] hover:text-[#087A5B] text-[11px] font-bold text-slate-700 cursor-pointer transition-colors"
                >
                  Só {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Seleção por Categoria x Naipe */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-[#0F2540]">
                Categorias & Naipes ({paresSelecionados.length} selecionadas)
              </span>
              <span className="text-[11px] text-slate-500">
                Desmarque o que já aconteceu no dia anterior
              </span>
            </div>

            <div className="space-y-2">
              {CATEGORIAS_ORDEM.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-xl border border-slate-200 p-2.5 bg-white grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <div className="sm:col-span-4">
                    <p className="text-xs font-black text-[#0F2540]">{cat.label}</p>
                    <p className="text-[10px] text-slate-400">{cat.faixa}</p>
                  </div>

                  {(['MASCULINO', 'FEMININO'] as const).map((sx) => {
                    const k = `${cat.id}__${sx}`;
                    const marcado = paresSelecionados.includes(k);
                    const info = resumoPares.get(k);
                    const qtdAtl = info?.atletasIds.size || 0;
                    const temBalizamento = chaveamentosAtletismo.some(
                      (c) => c.categoria === cat.id && c.sexo === sx
                    );

                    return (
                      <label
                        key={k}
                        className={`sm:col-span-4 flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-all ${
                          marcado
                            ? sx === 'MASCULINO'
                              ? 'bg-emerald-50/70 border-[#00A878] text-[#0F2540]'
                              : 'bg-emerald-50/70 border-[#00A878] text-[#0F2540]'
                            : 'bg-slate-50/60 border-slate-200 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={marcado}
                            onChange={() => togglePar(k)}
                            className="w-4 h-4 accent-[#00A878] cursor-pointer shrink-0"
                          />
                          <span className="font-bold truncate">
                            {sx === 'MASCULINO' ? 'Masculino' : 'Feminino'}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                            qtdAtl > 0
                              ? 'bg-white border border-slate-200 text-[#087A5B]'
                              : temBalizamento
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {qtdAtl > 0 ? `${qtdAtl} atl.` : temBalizamento ? 'Chave' : '0'}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Filtro de Provas & Configurações do Caderno */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50 border border-slate-200/80 rounded-xl p-3">
            <div className="md:col-span-6 space-y-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#0F2540] block">
                Provas incluídas ({provasSelecionadas.length}/{PROVAS_OPCOES.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PROVAS_OPCOES.map((pr) => {
                  const ativo = provasSelecionadas.includes(pr.id);
                  return (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => toggleProva(pr.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                        ativo
                          ? 'bg-[#0F2540] border-[#0F2540] text-white'
                          : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      {pr.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-4 space-y-1">
              <label className="text-[11px] font-black uppercase tracking-wider text-[#0F2540] block">
                Rótulo da Etapa (opcional)
              </label>
              <input
                type="text"
                value={tituloEtapa}
                onChange={(e) => {
                  setUltimoGerado(null);
                  setTituloEtapa(e.target.value);
                }}
                placeholder="Ex.: Dia 2 — Infanto e Júnior"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0F2540]"
              />
            </div>

            <div className="md:col-span-2 space-y-1">
              <label className="text-[11px] font-black uppercase tracking-wider text-[#0F2540] block">
                Máx. Raias
              </label>
              <input
                type="number"
                min={3}
                max={8}
                value={maxRaias}
                onChange={(e) => setMaxRaias(Math.max(3, Math.min(8, Number(e.target.value) || 5)))}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-center text-[#0F2540]"
              />
            </div>
          </div>

          {ultimoGerado && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#00A878] shrink-0" />
              <span>{ultimoGerado}</span>
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">
            Modelo oficial preservado: Índice + Baterias/Raias + Próxima Etapa + Grande Final.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onFechar}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Fechar
            </button>
            <button
              type="button"
              disabled={gerando || paresSelecionados.length === 0 || provasSelecionadas.length === 0}
              onClick={handleGerar}
              className="px-4 py-2 rounded-xl bg-[#00A878] hover:bg-[#087A5B] disabled:opacity-45 text-white text-xs font-black flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{gerando ? 'Gerando PDF...' : 'Gerar Caderno PDF'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
