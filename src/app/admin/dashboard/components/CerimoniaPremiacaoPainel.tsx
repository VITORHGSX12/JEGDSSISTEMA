'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Edit2,
  FileText,
  Film,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { Atleta, Escola } from '@/types/jegd';
import { MedalhaEventoItem } from '@/types/eventos';
import {
  CATEGORIAS_EVENTOS,
  MODALIDADES_EVENTOS_OPCOES,
  formatarDataBR,
} from '@/lib/eventos-service';
import {
  construirFilaPodiosCerimonia,
  degrauTemConteudo,
  gerarArquivoHtmlCerimonia,
  gerarPdfRoteiroCerimonia,
  ModoIntervaloCerimonia,
  PodioCerimoniaItem,
} from '@/lib/premiacao-cerimonia';
import { DegrauPodio } from '@/components/eventos/CardPodioJornalistico';
import { ApresentacaoPremiacaoOverlay } from './ApresentacaoPremiacaoOverlay';

interface CerimoniaPremiacaoPainelProps {
  municipioId?: string;
  siglaEvento?: string;
  nomeEvento?: string;
  medalhas: MedalhaEventoItem[];
  escolas: Escola[];
  atletas: Atleta[];
}

export function CerimoniaPremiacaoPainel({
  municipioId,
  siglaEvento = 'JEGDS 2026',
  nomeEvento = 'Jogos Escolares de Gonçalves Dias',
  medalhas,
  escolas,
  atletas,
}: CerimoniaPremiacaoPainelProps) {
  const storageKey = `jegds_cerimonia_fila_v1_${municipioId || 'default'}`;

  const [fila, setFila] = useState<PodioCerimoniaItem[]>([]);
  const [modoIntervalo, setModoIntervalo] = useState<ModoIntervaloCerimonia>('MISTO');
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [rascunho, setRascunho] = useState<PodioCerimoniaItem | null>(null);
  const [apresentando, setApresentando] = useState(false);
  const [podioInicialId, setPodioInicialId] = useState<string | null>(null);
  const [filtroData, setFiltroData] = useState<string>('TODAS');
  const [expandido, setExpandido] = useState<boolean>(true);
  const [queueCustomizada, setQueueCustomizada] = useState(false);

  const escolasOrdenadas = useMemo(
    () => [...escolas].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [escolas]
  );

  const filaDoBanco = useMemo(
    () => construirFilaPodiosCerimonia(medalhas, atletas),
    [medalhas, atletas]
  );

  // Carrega fila salva ou sincroniza automaticamente com o banco quando ainda não editada
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Mescla automaticamente novos pódios lançados depois no banco que ainda não existam pelo prefixo da chave
          const chavesExistentes = new Set(
            parsed.map(
              (p: PodioCerimoniaItem) =>
                `${p.modalidadeNome.toLowerCase()}__${p.categoria}__${p.sexo}__${(p.prova || '').toLowerCase()}`
            )
          );
          const novos = filaDoBanco.filter(
            (b) =>
              !chavesExistentes.has(
                `${b.modalidadeNome.toLowerCase()}__${b.categoria}__${b.sexo}__${(b.prova || '').toLowerCase()}`
              )
          );
          const combinada = novos.length > 0 ? [...parsed, ...novos] : parsed;
          setFila(combinada);
          setQueueCustomizada(true);
          return;
        }
      }
    } catch {}
    setFila(filaDoBanco);
    setQueueCustomizada(false);
  }, [storageKey, filaDoBanco]);

  const salvarFila = (novaFila: PodioCerimoniaItem[], custom = true) => {
    setFila(novaFila);
    setQueueCustomizada(custom);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, JSON.stringify(novaFila));
      } catch {}
    }
  };

  const handleRecarregarDoBanco = () => {
    if (
      queueCustomizada &&
      !confirm(
        'Recarregar os pódios direto da lista atual de Medalhas do banco? Suas edições e ordenação personalizadas da fila serão substituídas.'
      )
    ) {
      return;
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem(storageKey);
    }
    setEditandoId(null);
    setRascunho(null);
    setFila(filaDoBanco);
    setQueueCustomizada(false);
  };

  const datasDisponiveis = useMemo(() => {
    const s = new Set<string>();
    fila.forEach((p) => {
      if (p.dataRef) s.add(p.dataRef);
    });
    return Array.from(s).sort();
  }, [fila]);

  const ativosCount = useMemo(() => fila.filter((p) => p.incluido).length, [fila]);

  const toggleIncluido = (id: string) => {
    salvarFila(fila.map((p) => (p.id === id ? { ...p, incluido: !p.incluido } : p)));
  };

  const marcarTodos = (valor: boolean) => {
    salvarFila(fila.map((p) => ({ ...p, incluido: valor })));
  };

  const moverItem = (idx: number, delta: -1 | 1) => {
    const dest = idx + delta;
    if (dest < 0 || dest >= fila.length) return;
    const copia = [...fila];
    const [item] = copia.splice(idx, 1);
    copia.splice(dest, 0, item);
    salvarFila(copia);
  };

  const removerDaFila = (id: string) => {
    salvarFila(fila.filter((p) => p.id !== id));
    if (editandoId === id) {
      setEditandoId(null);
      setRascunho(null);
    }
  };

  const iniciarEdicao = (item: PodioCerimoniaItem) => {
    setEditandoId(item.id);
    setRascunho(JSON.parse(JSON.stringify(item)));
  };

  const cancelarEdicao = () => {
    setEditandoId(null);
    setRascunho(null);
  };

  const salvarEdicao = () => {
    if (!rascunho) return;
    salvarFila(fila.map((p) => (p.id === rascunho.id ? rascunho : p)));
    setEditandoId(null);
    setRascunho(null);
  };

  const adicionarPodioManual = () => {
    const novo: PodioCerimoniaItem = {
      id: `cer-manual-${Date.now()}`,
      ordemOriginal: fila.length + 1,
      incluido: true,
      dataRef: new Date().toISOString().slice(0, 10),
      modalidadeCodigo: 'atletismo',
      modalidadeNome: 'Atletismo',
      categoria: 'INFANTIL',
      sexo: 'MASCULINO',
      prova: '',
      selo: 'PÓDIO OFICIAL',
      ouro: {
        escolaNome: 'Escola Campeã',
        escolaSigla: 'OURO',
        atletaNome: '',
      },
      prata: null,
      bronze: null,
    };
    const novaFila = [...fila, novo];
    salvarFila(novaFila);
    iniciarEdicao(novo);
    setFiltroData('TODAS');
  };

  const atualizarDegrauRascunho = (
    pos: 'ouro' | 'prata' | 'bronze',
    patch: Partial<DegrauPodio> | null
  ) => {
    if (!rascunho) return;
    if (patch === null) {
      setRascunho({ ...rascunho, [pos]: null });
      return;
    }
    const atual: DegrauPodio = rascunho[pos] || {
      escolaNome: '',
      escolaSigla: '',
      atletaNome: '',
    };
    const next = { ...atual, ...patch };
    if (patch.escolaId) {
      const esc = escolas.find((e) => e.id === patch.escolaId);
      if (esc) {
        next.escolaNome = esc.nome;
        next.escolaSigla = esc.sigla || esc.nome;
      }
    }
    setRascunho({ ...rascunho, [pos]: next });
  };

  const fmtResumoDegrau = (d?: DegrauPodio | null) => {
    if (!degrauTemConteudo(d)) return '—';
    const atleta = (d?.atletaNome || '').trim();
    const esc = (d?.escolaSigla || d?.escolaNome || '').trim();
    return atleta ? `${atleta} (${esc})` : esc;
  };

  return (
    <div className="bg-white border-2 border-[#00A878]/30 rounded-2xl p-5 shadow-xs space-y-4">
      {/* CABEÇALHO DE AÇÕES DA CERIMÔNIA */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-[#8B1D2C] text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Cerimônia de Premiação
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#087A5B] text-[10px] font-black uppercase">
              {ativosCount} de {fila.length} pódios ativos
            </span>
            {queueCustomizada && (
              <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                Fila editada localmente
              </span>
            )}
          </div>
          <h3 className="text-base sm:text-lg font-black text-[#0F2540]">
            Apresentação Progressiva dos Pódios (Mistério → 3º → 2º → 1º)
          </h3>
          <p className="text-xs text-slate-500">
            Organizado na ordem das medalhas lançadas no sistema. Você pode editar nomes, reordenar (↑/↓),
            marcar quais entram hoje e baixar o arquivo offline ou iniciar a premiação ao vivo.
          </p>
        </div>

        {/* BOTÕES PRINCIPAIS */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={ativosCount === 0}
            onClick={() => {
              setPodioInicialId(null);
              setApresentando(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00A878] to-[#087A5B] hover:brightness-110 disabled:opacity-45 text-white text-xs font-black uppercase tracking-wide flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Iniciar Premiação</span>
          </button>

          <button
            type="button"
            disabled={ativosCount === 0}
            onClick={() =>
              gerarArquivoHtmlCerimonia(fila, {
                nomeEvento,
                siglaEvento,
              })
            }
            className="px-3.5 py-2.5 rounded-xl bg-[#0F2540] hover:bg-[#1E3A5F] disabled:opacity-45 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer"
            title="Baixar 1 arquivo HTML completo que funciona 100% sem internet no telão/palco"
          >
            <Download className="w-4 h-4" />
            <span>Gerar Arquivo (.html)</span>
          </button>

          <button
            type="button"
            disabled={ativosCount === 0}
            onClick={() => gerarPdfRoteiroCerimonia(fila, siglaEvento)}
            className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-45 text-[#0F2540] border border-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            title="Gerar PDF com a sequência para o locutor/cerimonialista ler no microfone"
          >
            <FileText className="w-4 h-4 text-[#8B1D2C]" />
            <span>Roteiro PDF</span>
          </button>
        </div>
      </div>

      {/* BARRA DE CONFIGURAÇÃO & FERRAMENTAS DA FILA */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/90 border border-slate-200/70 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <Film className="w-3.5 h-3.5 text-[#00A878]" />
            <span className="font-bold text-slate-600">Entre pódios:</span>
            <select
              value={modoIntervalo}
              onChange={(e) => setModoIntervalo(e.target.value as ModoIntervaloCerimonia)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#0F2540]"
            >
              <option value="MISTO">Vídeos JEGDS + Animação Mistério</option>
              <option value="VIDEO">Vídeos Vinheta MP4</option>
              <option value="ANIMACAO">Apenas Animação Gráfica Mistério</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-bold text-slate-600">Filtrar dia:</span>
            <select
              value={filtroData}
              onChange={(e) => setFiltroData(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#0F2540]"
            >
              <option value="TODAS">Todos os dias ({fila.length})</option>
              {datasDisponiveis.map((d) => (
                <option key={d} value={d}>
                  {formatarDataBR(d)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => marcarTodos(true)}
            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
          >
            Marcar Todos
          </button>
          <button
            type="button"
            onClick={() => marcarTodos(false)}
            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
          >
            Desmarcar
          </button>
          <button
            type="button"
            onClick={adicionarPodioManual}
            className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-bold text-[#087A5B] flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Novo Pódio
          </button>
          <button
            type="button"
            onClick={handleRecarregarDoBanco}
            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
            title="Reconstrói a fila exatamente como está agora na tabela Medalhas do banco"
          >
            <RefreshCw className="w-3 h-3" /> Recarregar do Banco
          </button>
          <button
            type="button"
            onClick={() => setExpandido((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
          >
            {expandido ? 'Recolher Fila' : `Ver Fila (${fila.length})`}
          </button>
        </div>
      </div>

      {/* LISTA EDITÁVEL DA FILA DE PÓDIOS */}
      {expandido && (
        <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
          {fila.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              Nenhuma medalha lançada para montar pódios ainda. Lance medalhas abaixo ou clique em &quot;+ Novo Pódio&quot;.
            </p>
          ) : (
            fila.map((item, idx) => {
              if (filtroData !== 'TODAS' && item.dataRef !== filtroData) return null;
              const emEdicao = editandoId === item.id && rascunho;

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3 transition ${
                    item.incluido
                      ? 'bg-white border-slate-200 hover:border-[#00A878]/50'
                      : 'bg-slate-50/70 border-slate-200/60 opacity-65'
                  }`}
                >
                  {emEdicao && rascunho ? (
                    /* FORMULÁRIO INLINE DE EDIÇÃO DO PÓDIO */
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <span className="text-xs font-black uppercase text-[#087A5B] flex items-center gap-1.5">
                          <Trophy className="w-3.5 h-3.5" /> Editando Pódio #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={salvarEdicao}
                            className="px-3 py-1 rounded-lg bg-[#00A878] hover:bg-[#087A5B] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Salvar na Fila
                          </button>
                          <button
                            type="button"
                            onClick={cancelarEdicao}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" /> Cancelar
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                            Modalidade
                          </label>
                          <select
                            value={rascunho.modalidadeNome}
                            onChange={(e) => {
                              const found = MODALIDADES_EVENTOS_OPCOES.find(
                                (m) => m.nome === e.target.value
                              );
                              setRascunho({
                                ...rascunho,
                                modalidadeNome: e.target.value,
                                modalidadeCodigo: found?.codigo || rascunho.modalidadeCodigo,
                              });
                            }}
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                          >
                            {MODALIDADES_EVENTOS_OPCOES.map((m) => (
                              <option key={m.codigo} value={m.nome}>
                                {m.nome}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                            Categoria
                          </label>
                          <select
                            value={rascunho.categoria}
                            onChange={(e) =>
                              setRascunho({ ...rascunho, categoria: e.target.value })
                            }
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                          >
                            {CATEGORIAS_EVENTOS.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                            Naipe
                          </label>
                          <select
                            value={rascunho.sexo}
                            onChange={(e) => setRascunho({ ...rascunho, sexo: e.target.value })}
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                          >
                            <option value="MASCULINO">Masculino</option>
                            <option value="FEMININO">Feminino</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                            Prova / Distância
                          </label>
                          <input
                            type="text"
                            value={rascunho.prova || ''}
                            onChange={(e) =>
                              setRascunho({ ...rascunho, prova: e.target.value })
                            }
                            placeholder="Ex.: 100m, 400m, Salto"
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-0.5">
                            Data ref.
                          </label>
                          <input
                            type="date"
                            value={rascunho.dataRef}
                            onChange={(e) =>
                              setRascunho({ ...rascunho, dataRef: e.target.value })
                            }
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                          />
                        </div>
                      </div>

                      {/* Edição 3º, 2º, 1º */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        {(
                          [
                            { key: 'ouro', label: '🥇 1º Lugar (Ouro)', cor: 'border-amber-200 bg-amber-50/40' },
                            { key: 'prata', label: '🥈 2º Lugar (Prata)', cor: 'border-slate-200 bg-slate-50/60' },
                            { key: 'bronze', label: '🥉 3º Lugar (Bronze)', cor: 'border-orange-200 bg-orange-50/40' },
                          ] as const
                        ).map((cfg) => {
                          const deg = rascunho[cfg.key];
                          return (
                            <div
                              key={cfg.key}
                              className={`rounded-xl border p-2.5 space-y-1.5 ${cfg.cor}`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-black text-[#0F2540]">
                                  {cfg.label}
                                </span>
                                {cfg.key !== 'ouro' && deg && (
                                  <button
                                    type="button"
                                    onClick={() => atualizarDegrauRascunho(cfg.key, null)}
                                    className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                                  >
                                    Remover posição
                                  </button>
                                )}
                              </div>

                              <select
                                value={deg?.escolaId || ''}
                                onChange={(e) =>
                                  atualizarDegrauRascunho(cfg.key, {
                                    escolaId: e.target.value,
                                  })
                                }
                                className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold"
                              >
                                <option value="">Selecionar escola...</option>
                                {escolasOrdenadas.map((esc) => (
                                  <option key={esc.id} value={esc.id}>
                                    {esc.nome} ({esc.sigla})
                                  </option>
                                ))}
                              </select>

                              <input
                                type="text"
                                value={deg?.escolaSigla || ''}
                                onChange={(e) =>
                                  atualizarDegrauRascunho(cfg.key, {
                                    escolaSigla: e.target.value,
                                    escolaNome: deg?.escolaNome || e.target.value,
                                  })
                                }
                                placeholder="Nome/Sigla da escola exibida"
                                className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px]"
                              />

                              <input
                                type="text"
                                value={deg?.atletaNome || ''}
                                onChange={(e) =>
                                  atualizarDegrauRascunho(cfg.key, {
                                    atletaNome: e.target.value,
                                  })
                                }
                                placeholder="Nome do atleta (vazio se coletiva)"
                                className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold"
                              />

                              <input
                                type="text"
                                value={deg?.marca || ''}
                                onChange={(e) =>
                                  atualizarDegrauRascunho(cfg.key, {
                                    marca: e.target.value,
                                  })
                                }
                                placeholder="Marca/tempo opcional (ex: 12.4s)"
                                className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px]"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    /* VISUALIZAÇÃO COMPACTA NA FILA */
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={item.incluido}
                          onChange={() => toggleIncluido(item.id)}
                          className="mt-1 w-4 h-4 accent-[#00A878] cursor-pointer shrink-0"
                          title="Incluir ou ocultar este pódio na apresentação"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[#0F2540] font-black text-[10px]">
                              #{idx + 1}
                            </span>
                            <span className="text-xs font-black text-[#0F2540]">
                              {item.modalidadeNome} • {item.categoria} (
                              {item.sexo === 'FEMININO' ? 'F' : 'M'})
                              {item.prova ? ` — ${item.prova}` : ''}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-400">
                              {formatarDataBR(item.dataRef)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5">
                            <span>
                              <strong className="text-amber-700">🥇</strong>{' '}
                              {fmtResumoDegrau(item.ouro)}
                            </span>
                            {degrauTemConteudo(item.prata) && (
                              <span>
                                <strong className="text-slate-600">🥈</strong>{' '}
                                {fmtResumoDegrau(item.prata)}
                              </span>
                            )}
                            {degrauTemConteudo(item.bronze) && (
                              <span>
                                <strong className="text-orange-700">🥉</strong>{' '}
                                {fmtResumoDegrau(item.bronze)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => moverItem(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                          title="Subir na ordem"
                        >
                          <ArrowUp className="w-3.5 h-3.5 text-slate-600" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moverItem(idx, 1)}
                          disabled={idx === fila.length - 1}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                          title="Descer na ordem"
                        >
                          <ArrowDown className="w-3.5 h-3.5 text-slate-600" />
                        </button>
                        <button
                          type="button"
                          onClick={() => iniciarEdicao(item)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-amber-50 text-[11px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                          title="Editar nomes, escola, prova ou posições deste pódio"
                        >
                          <Edit2 className="w-3 h-3 text-amber-600" /> Editar
                        </button>
                        {item.incluido && (
                          <button
                            type="button"
                            onClick={() => {
                              setPodioInicialId(item.id);
                              setApresentando(true);
                            }}
                            className="px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-bold text-[#087A5B] flex items-center gap-1 cursor-pointer"
                            title="Iniciar apresentação exatamente a partir deste pódio"
                          >
                            <Play className="w-3 h-3 fill-current" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removerDaFila(item.id)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                          title="Remover apenas desta fila de apresentação (não apaga do banco)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* APRESENTADOR FULLSCREEN */}
      {apresentando && (
        <ApresentacaoPremiacaoOverlay
          podios={fila}
          podioInicialId={podioInicialId}
          modoIntervalo={modoIntervalo}
          siglaEvento={siglaEvento}
          nomeEvento={nomeEvento}
          onFechar={() => setApresentando(false)}
        />
      )}
    </div>
  );
}
