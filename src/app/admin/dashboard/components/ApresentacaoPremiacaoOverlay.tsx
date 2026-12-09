'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Film,
  ListOrdered,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  CardPodioJornalistico,
  DadosPodioJornalistico,
  EtapaRevelacaoPodio,
} from '@/components/eventos/CardPodioJornalistico';
import {
  gerarSequenciaCenas,
  ModoIntervaloCerimonia,
  PodioCerimoniaItem,
} from '@/lib/premiacao-cerimonia';

interface ApresentacaoPremiacaoOverlayProps {
  podios: PodioCerimoniaItem[];
  podioInicialId?: string | null;
  modoIntervalo: ModoIntervaloCerimonia;
  siglaEvento?: string;
  nomeEvento?: string;
  onFechar: () => void;
}

const VIDEOS_CERIMONIA = ['/segundo-video-banner.mp4', '/video-jegd.mp4'];

export function ApresentacaoPremiacaoOverlay({
  podios,
  podioInicialId,
  modoIntervalo,
  siglaEvento = 'JEGDS 2026',
  nomeEvento = 'Jogos Escolares de Gonçalves Dias',
  onFechar,
}: ApresentacaoPremiacaoOverlayProps) {
  const ativos = useMemo(() => podios.filter((p) => p.incluido), [podios]);
  const cenas = useMemo(() => gerarSequenciaCenas(ativos), [ativos]);

  const indiceInicial = useMemo(() => {
    if (!podioInicialId || cenas.length === 0) return 0;
    const pIdx = ativos.findIndex((p) => p.id === podioInicialId);
    if (pIdx <= 0) return 0;
    const cenaIdx = cenas.findIndex((c) => c.podioIdx === pIdx && c.etapa === 'VINHETA');
    return cenaIdx >= 0 ? cenaIdx : 0;
  }, [ativos, cenas, podioInicialId]);

  const [cenaIdx, setCenaIdx] = useState(indiceInicial);
  const [whooshAtivo, setWhooshAtivo] = useState(false);
  const [autoAtivo, setAutoAtivo] = useState(false);
  const [segundosAuto, setSegundosAuto] = useState(5);
  const [hudVisivel, setHudVisivel] = useState(true);
  const [mostrarIndice, setMostrarIndice] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mostrarProximoAviso, setMostrarProximoAviso] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const whooshLockRef = useRef(false);
  const ultimoOuroDisparadoRef = useRef<string>('');

  const cenaAtual = cenas[Math.min(cenaIdx, Math.max(0, cenas.length - 1))];
  const podioAtual = cenaAtual ? ativos[cenaAtual.podioIdx] : undefined;

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      const target = stageRef.current || document.documentElement;
      target.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  // Dispara confetes exatamente quando revela o 1º lugar (OURO)
  useEffect(() => {
    if (!cenaAtual || !podioAtual || cenaAtual.etapa !== 'OURO') return;
    const chaveOuro = `${podioAtual.id}-${cenaAtual.indiceCena}`;
    if (ultimoOuroDisparadoRef.current === chaveOuro) return;
    ultimoOuroDisparadoRef.current = chaveOuro;

    try {
      confetti({
        particleCount: 95,
        spread: 85,
        origin: { y: 0.6 },
        colors: ['#F0B627', '#00A878', '#E11D25', '#FFFFFF'],
      });
      setTimeout(() => {
        confetti({
          particleCount: 55,
          angle: 60,
          spread: 60,
          origin: { x: 0.12, y: 0.68 },
          colors: ['#F0B627', '#00A878', '#FFFFFF'],
        });
        confetti({
          particleCount: 55,
          angle: 120,
          spread: 60,
          origin: { x: 0.88, y: 0.68 },
          colors: ['#F0B627', '#E11D25', '#FFFFFF'],
        });
      }, 280);
    } catch {}
  }, [cenaAtual, podioAtual]);

  const irParaCena = useCallback(
    (destinoIdx: number, comWhoosh = false) => {
      if (cenas.length === 0) return;
      const clamped = Math.max(0, Math.min(cenas.length - 1, destinoIdx));
      if (!comWhoosh) {
        setCenaIdx(clamped);
        return;
      }
      if (whooshLockRef.current) return;
      whooshLockRef.current = true;
      setWhooshAtivo(true);
      setTimeout(() => setCenaIdx(clamped), 340);
      setTimeout(() => {
        setWhooshAtivo(false);
        whooshLockRef.current = false;
      }, 780);
    },
    [cenas.length]
  );

  const avancar = useCallback(() => {
    if (!cenaAtual || cenaIdx >= cenas.length - 1) return;
    const prox = cenas[cenaIdx + 1];
    const precisaWhoosh = cenaAtual.etapa === 'VINHETA' || prox.etapa === 'VINHETA';
    irParaCena(cenaIdx + 1, precisaWhoosh);
  }, [cenaAtual, cenaIdx, cenas, irParaCena]);

  const voltar = useCallback(() => {
    if (cenaIdx <= 0) return;
    irParaCena(cenaIdx - 1, false);
  }, [cenaIdx, irParaCena]);

  // Avanço automático opcional
  useEffect(() => {
    if (!autoAtivo || !cenaAtual) return;
    if (cenaIdx >= cenas.length - 1) {
      setAutoAtivo(false);
      return;
    }
    const tempoMs =
      cenaAtual.etapa === 'VINHETA'
        ? Math.max(segundosAuto, 6) * 1000
        : cenaAtual.etapa === 'OURO'
        ? (segundosAuto + 2) * 1000
        : segundosAuto * 1000;
    const timer = setTimeout(() => {
      avancar();
    }, tempoMs);
    return () => clearTimeout(timer);
  }, [autoAtivo, cenaAtual, cenaIdx, cenas.length, segundosAuto, avancar]);

  // Teclado e passador de slides
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        avancar();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        voltar();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setHudVisivel((v) => !v);
      } else if (e.key === 'Escape') {
        if (mostrarIndice) {
          setMostrarIndice(false);
        } else {
          if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
          }
          onFechar();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [avancar, voltar, toggleFullscreen, mostrarIndice, onFechar]);

  const dadosPodioVisual: DadosPodioJornalistico | null = useMemo(() => {
    if (!podioAtual) return null;
    const campNome = (podioAtual.ouro.atletaNome || podioAtual.ouro.escolaSigla || podioAtual.ouro.escolaNome).toUpperCase();
    return {
      selo: podioAtual.selo || 'PÓDIO OFICIAL',
      modalidadeNome: podioAtual.modalidadeNome,
      categoria: podioAtual.categoria,
      sexo: podioAtual.sexo,
      prova: podioAtual.prova,
      manchete: `${campNome} — ${podioAtual.modalidadeNome} ${podioAtual.categoria}`,
      resumo: '',
      ouro: podioAtual.ouro,
      prata: podioAtual.prata,
      bronze: podioAtual.bronze,
    };
  }, [podioAtual]);

  const mostrarVideoNaVinheta =
    cenaAtual?.etapa === 'VINHETA' &&
    (modoIntervalo === 'VIDEO' || (modoIntervalo === 'MISTO' && cenaAtual.vinhetaIdx % 2 === 0));

  const videoAtualSrc = VIDEOS_CERIMONIA[(cenaAtual?.vinhetaIdx || 0) % VIDEOS_CERIMONIA.length];

  const labelEtapa = !cenaAtual
    ? 'Sem pódios'
    : cenaAtual.etapa === 'VINHETA'
    ? cenaAtual.ehEncerramento
      ? 'Encerramento da Premiação'
      : `Intervalo • Próximo Pódio #${cenaAtual.podioIdx + 1}`
    : cenaAtual.etapa === 'MISTERIO'
    ? '1/4 • Chamada da Prova (Mistério)'
    : cenaAtual.etapa === 'BRONZE'
    ? '2/4 • 3º Lugar (Bronze)'
    : cenaAtual.etapa === 'PRATA'
    ? '3/4 • 2º Lugar (Prata)'
    : '4/4 • 1º Lugar (Ouro!)';

  return (
    <div
      ref={stageRef}
      className="fixed inset-0 z-[120] bg-[#06140D] text-white flex flex-col overflow-hidden select-none"
    >
      {/* Keyframes específicos da vinheta e whoosh */}
      <style>{`
        @keyframes cerWhooshR1 {
          0% { transform: translateX(-115%) skewX(-18deg); }
          46% { transform: translateX(-6%) skewX(-18deg); }
          100% { transform: translateX(115%) skewX(-18deg); }
        }
        @keyframes cerWhooshLogo {
          0% { opacity: 0; transform: scale(0.72); }
          35%, 68% { opacity: 1; transform: scale(1.04); }
          100% { opacity: 0; transform: scale(1.15); }
        }
        @keyframes cerRibbonDrift {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(-2%, 2%) scale(1.03); }
        }
        .cer-whoosh-r1 { animation: cerWhooshR1 760ms cubic-bezier(0.76,0,0.24,1) forwards; }
        .cer-whoosh-r2 { animation: cerWhooshR1 760ms cubic-bezier(0.76,0,0.24,1) 50ms forwards; }
        .cer-whoosh-logo { animation: cerWhooshLogo 740ms cubic-bezier(0.22,1,0.36,1) forwards; }
        .cer-ribbon-drift { animation: cerRibbonDrift 14s ease-in-out infinite; }
      `}</style>

      {/* OVERLAY WHOOSH */}
      {whooshAtivo && (
        <div className="fixed inset-0 z-[150] pointer-events-none flex items-center justify-center overflow-hidden">
          <div className="absolute inset-y-0 -left-[25%] w-[150%] bg-gradient-to-r from-[#8B1D2C] via-[#D41720] to-[#F59E0B] cer-whoosh-r1 shadow-2xl" />
          <div className="absolute inset-y-0 -left-[25%] w-[142%] bg-gradient-to-r from-[#064E3B] via-[#00A878] to-[#087A5B] cer-whoosh-r2 shadow-2xl" />
          <div className="relative z-10 flex flex-col items-center gap-2 px-10 py-6 rounded-3xl bg-[#06140D]/80 border border-white/25 shadow-2xl cer-whoosh-logo">
            <span className="text-3xl sm:text-5xl font-black italic tracking-wide text-white">
              {siglaEvento}
            </span>
            <span className="text-xs sm:text-sm font-black uppercase tracking-[0.28em] text-emerald-300">
              CERIMÔNIA OFICIAL DE PREMIAÇÃO
            </span>
          </div>
        </div>
      )}

      {/* PALCO PRINCIPAL */}
      {ativos.length === 0 || !cenaAtual ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
          <Trophy className="w-16 h-16 text-amber-400" />
          <h2 className="text-2xl font-black">Nenhum pódio ativo na fila</h2>
          <p className="text-sm text-slate-300 max-w-md">
            Marque pelo menos um pódio na fila da cerimônia para iniciar a apresentação.
          </p>
          <button
            onClick={onFechar}
            className="px-5 py-2.5 rounded-xl bg-[#00A878] font-bold text-sm"
          >
            Voltar ao Editor
          </button>
        </div>
      ) : cenaAtual.etapa === 'VINHETA' ? (
        /* ============================================================== */
        /* TELA DE INTERVALO / MISTÉRIO ENTRE PÓDIOS                      */
        /* ============================================================== */
        <div
          onClick={avancar}
          className="relative flex-1 flex flex-col items-center justify-center p-6 sm:p-12 overflow-hidden cursor-pointer bg-[radial-gradient(circle_at_center,#0F3B26_0%,#071E13_58%,#040F0A_100%)]"
        >
          {/* Faixas diagonais animadas de fundo */}
          <div
            className="absolute -inset-24 opacity-25 pointer-events-none cer-ribbon-drift"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-28deg, rgba(0,168,120,0.45) 0px, rgba(0,168,120,0.45) 18px, transparent 18px, transparent 92px), repeating-linear-gradient(28deg, rgba(200,18,25,0.35) 0px, rgba(200,18,25,0.35) 12px, transparent 12px, transparent 114px)',
            }}
          />

          {/* Vídeo vinheta de fundo quando selecionado */}
          {mostrarVideoNaVinheta && (
            <video
              key={videoAtualSrc + '-' + cenaAtual.vinhetaIdx}
              src={videoAtualSrc}
              autoPlay
              loop
              muted
              playsInline
              className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
            />
          )}

          {/* Conteúdo cerimonial sem vazar os vencedores */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-4xl">
            <div className="w-32 h-32 sm:w-44 sm:h-44 rounded-full bg-gradient-to-br from-amber-300/25 via-emerald-500/15 to-rose-500/15 border-2 border-white/20 shadow-[0_0_90px_rgba(240,182,39,0.28)] flex items-center justify-center mb-6 animate-pulse">
              <Trophy className="w-16 h-16 sm:w-24 sm:h-24 text-amber-300 drop-shadow-lg" />
            </div>

            <span className="px-5 py-1.5 rounded-full bg-gradient-to-r from-[#A50B12] to-[#E11D25] text-white text-xs sm:text-sm font-black uppercase tracking-[0.26em] shadow-lg">
              {siglaEvento} • CERIMÔNIA DE PREMIAÇÃO
            </span>

            <h1 className="mt-5 text-3xl sm:text-5xl lg:text-6xl font-black italic tracking-tight text-white drop-shadow-lg">
              {cenaAtual.ehEncerramento
                ? 'Parabéns aos Campeões e Medalhistas!'
                : 'Momento da Entrega de Medalhas'}
            </h1>

            <p className="mt-3 text-base sm:text-2xl font-semibold text-emerald-200/95">
              {cenaAtual.ehEncerramento
                ? `${nomeEvento} — Encerramento Oficial da Cerimônia`
                : mostrarProximoAviso && podioAtual
                ? `A seguir: ${podioAtual.modalidadeNome} • ${podioAtual.categoria} (${podioAtual.sexo === 'FEMININO' ? 'F' : 'M'})${podioAtual.prova ? ` — ${podioAtual.prova}` : ''}`
                : `Preparando próximo pódio oficial (${cenaAtual.podioIdx + 1} de ${ativos.length})...`}
            </p>

            <div className="mt-7 flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-amber-400 animate-bounce" />
              <span className="w-3 h-3 rounded-full bg-emerald-400 animate-bounce [animation-delay:150ms]" />
              <span className="w-3 h-3 rounded-full bg-rose-500 animate-bounce [animation-delay:300ms]" />
            </div>
          </div>
        </div>
      ) : (
        /* ============================================================== */
        /* PALCO DO PÓDIO OFICIAL PROGRESSIVO (MISTÉRIO -> 3º -> 2º -> 1º) */
        /* ============================================================== */
        <div
          onClick={avancar}
          className="relative flex-1 flex flex-col items-center justify-center p-4 sm:p-8 lg:p-10 bg-gradient-to-b from-slate-200 via-slate-100 to-slate-200 cursor-pointer overflow-hidden"
        >
          {dadosPodioVisual && (
            <div className="w-full max-w-6xl h-full max-h-[820px] flex flex-col">
              <CardPodioJornalistico
                dados={dadosPodioVisual}
                modo="TELAO"
                etapaRevelacao={cenaAtual.etapa as EtapaRevelacaoPodio}
              />
            </div>
          )}
        </div>
      )}

      {/* BARRA DE CONTROLES FLUTUANTE DO APRESENTADOR */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[140] transition-all duration-300 ${
          hudVisivel ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6 pointer-events-none'
        }`}
      >
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-full bg-slate-950/90 backdrop-blur-md border border-white/15 shadow-2xl text-xs">
          <button
            onClick={(e) => {
              e.stopPropagation();
              voltar();
            }}
            disabled={cenaIdx <= 0}
            className="px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 font-bold flex items-center gap-1 cursor-pointer"
            title="Voltar passo (Seta Esquerda)"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Anterior</span>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              avancar();
            }}
            disabled={cenaIdx >= cenas.length - 1}
            className="px-3.5 py-1.5 rounded-full bg-[#00A878] hover:bg-[#087A5B] disabled:opacity-40 font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
            title="Próximo passo (Seta Direita ou Espaço)"
          >
            <span>
              {cenaAtual?.etapa === 'VINHETA'
                ? 'Chamar Pódio'
                : cenaAtual?.etapa === 'MISTERIO'
                ? 'Revelar 3º'
                : cenaAtual?.etapa === 'BRONZE'
                ? 'Revelar 2º'
                : cenaAtual?.etapa === 'PRATA'
                ? 'Revelar 1º'
                : 'Próxima Vinheta'}
            </span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <span className="px-2.5 py-1 rounded-full bg-white/5 text-slate-200 font-bold whitespace-nowrap">
            {labelEtapa}
          </span>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setAutoAtivo((v) => !v);
            }}
            className={`px-2.5 py-1.5 rounded-full font-bold flex items-center gap-1 cursor-pointer ${
              autoAtivo ? 'bg-amber-500 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
            title="Alternar modo automático"
          >
            {autoAtivo ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{autoAtivo ? `Auto (${segundosAuto}s)` : 'Manual'}</span>
          </button>

          {autoAtivo && (
            <select
              value={segundosAuto}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setSegundosAuto(Number(e.target.value))}
              className="px-2 py-1 rounded-full bg-slate-900 border border-white/20 text-white font-bold"
              title="Tempo por etapa no modo automático"
            >
              <option value={3}>3s</option>
              <option value={5}>5s</option>
              <option value={8}>8s</option>
              <option value={12}>12s</option>
            </select>
          )}

          {cenaAtual?.etapa === 'VINHETA' && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setMostrarProximoAviso((v) => !v);
              }}
              className={`px-2.5 py-1.5 rounded-full font-bold flex items-center gap-1 cursor-pointer ${
                mostrarProximoAviso ? 'bg-emerald-700 text-white' : 'bg-white/10 hover:bg-white/20'
              }`}
              title="Mostrar/ocultar o nome da próxima prova durante a vinheta (sem revelar ganhadores)"
            >
              <Film className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {mostrarProximoAviso ? 'Chamada Visível' : 'Mistério Total'}
              </span>
            </button>
          )}

          <button
            onClick={(e) => {
              e.stopPropagation();
              setMostrarIndice((v) => !v);
            }}
            className="px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 font-bold flex items-center gap-1 cursor-pointer"
            title="Escolher qualquer pódio da lista"
          >
            <ListOrdered className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Fila</span>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleFullscreen();
            }}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            title="Tela cheia (F)"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setHudVisivel(false);
            }}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            title="Ocultar barra (H para mostrar de novo)"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              if (document.fullscreenElement) {
                document.exitFullscreen?.().catch(() => {});
              }
              onFechar();
            }}
            className="px-2.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 font-bold flex items-center gap-1 cursor-pointer"
            title="Sair da apresentação (Esc)"
          >
            <X className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      {/* Botão discreto para reexibir HUD quando oculto */}
      {!hudVisivel && (
        <button
          onClick={() => setHudVisivel(true)}
          className="fixed bottom-3 right-3 z-[140] p-2 rounded-full bg-black/55 hover:bg-black/80 text-white/75 hover:text-white border border-white/15 cursor-pointer"
          title="Mostrar controles (ou aperte H)"
        >
          <Eye className="w-4 h-4" />
        </button>
      )}

      {/* DRAWER DE SALTO RÁPIDO PARA QUALQUER PÓDIO */}
      {mostrarIndice && (
        <div
          onClick={() => setMostrarIndice(false)}
          className="fixed inset-0 z-[145] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[80vh] bg-slate-900 border border-white/15 rounded-2xl p-4 flex flex-col gap-3 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-black uppercase">Pular para Pódio na Fila</h3>
              </div>
              <button
                onClick={() => setMostrarIndice(false)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-1.5 pr-1">
              {ativos.map((p, idx) => {
                const atual = cenaAtual?.podioIdx === idx;
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      const cIdx = cenas.findIndex(
                        (c) => c.podioIdx === idx && c.etapa === 'VINHETA'
                      );
                      if (cIdx >= 0) irParaCena(cIdx, false);
                      setMostrarIndice(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition ${
                      atual
                        ? 'bg-[#00A878]/25 border-[#00A878] text-white'
                        : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-black text-amber-300 mr-1.5">#{idx + 1}</span>
                      <span className="font-bold">
                        {p.modalidadeNome} • {p.categoria} ({p.sexo === 'FEMININO' ? 'F' : 'M'})
                        {p.prova ? ` — ${p.prova}` : ''}
                      </span>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        🥇 {p.ouro.atletaNome || p.ouro.escolaSigla}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-bold shrink-0">
                      Ir
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
