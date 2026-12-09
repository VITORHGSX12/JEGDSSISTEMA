'use client';

import React, { useEffect, useId, useState } from 'react';
import { Trophy } from 'lucide-react';

export interface DegrauPodio {
  escolaId?: string;
  escolaNome: string;
  escolaSigla: string;
  atletaNome?: string;
  fotoUrl?: string | null;
  marca?: string;
}

export interface DadosPodioJornalistico {
  selo: string; // Ex: "É OURO!", "CAMPEÃO!", "PÓDIO OFICIAL"
  modalidadeNome: string;
  categoria: string;
  sexo?: string;
  prova?: string;
  manchete: string;
  resumo: string;
  ouro: DegrauPodio;
  prata?: DegrauPodio | null;
  bronze?: DegrauPodio | null;
}

const PODIO_PREFIX = 'PODIO_JSON:';

export function serializarPodioConteudo(dados: DadosPodioJornalistico): string {
  return `${PODIO_PREFIX}${JSON.stringify(dados)}`;
}

export function parsePodioConteudo(conteudo?: string | null): DadosPodioJornalistico | null {
  if (!conteudo || !conteudo.startsWith(PODIO_PREFIX)) return null;
  try {
    const parsed = JSON.parse(conteudo.slice(PODIO_PREFIX.length));
    if (parsed && parsed.ouro && parsed.manchete) {
      return parsed as DadosPodioJornalistico;
    }
    return null;
  } catch {
    return null;
  }
}

export function formatarTituloProva(prova?: string, modalidadeNome?: string): string {
  const raw = (prova || '').trim();
  if (!raw) return (modalidadeNome || 'PÓDIO OFICIAL').toUpperCase();
  const lower = raw.toLowerCase();
  const matchMetros = lower.match(/^(\d+)\s*m(?:etros)?(?:\s+rasos)?$/i);
  if (matchMetros) {
    return `${matchMetros[1]} METROS`;
  }
  if (lower === 'salto') return 'SALTO EM DISTÂNCIA';
  return raw.toUpperCase();
}

export function formatarCategoriaNaipe(categoria: string, sexo?: string): string {
  const cat = (categoria || '').replace(/_/g, '-').toUpperCase();
  const naipe = sexo
    ? sexo.toUpperCase() === 'FEMININO'
      ? '(F)'
      : '(M)'
    : '';
  return [cat, naipe].filter(Boolean).join(' ');
}

/**
 * Medalha metálica detalhada em SVG (Ouro, Prata, Bronze) com fita vermelha,
 * argola, discos chanfrados, ramos de louros externos e colocação central.
 */
function MedalhaOlimpicaSVG({
  pos,
  className = '',
}: {
  pos: 1 | 2 | 3;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');

  const palette =
    pos === 1
      ? {
          rimLight: '#FFF6BF',
          rimMid: '#F3BE33',
          rimDark: '#9A6305',
          faceLight: '#FFE98A',
          faceMid: '#F0B627',
          faceDark: '#B37409',
          innerRing: '#C4810A',
          laurelLight: '#FFE885',
          laurelDark: '#9E6604',
          textFill: '#FFF8D6',
          textStroke: '#8F5A03',
        }
      : pos === 2
      ? {
          rimLight: '#FFFFFF',
          rimMid: '#D4DBE4',
          rimDark: '#6A7585',
          faceLight: '#F8FAFC',
          faceMid: '#CBD4DF',
          faceDark: '#8793A3',
          innerRing: '#7E8A9A',
          laurelLight: '#F1F5F9',
          laurelDark: '#64748B',
          textFill: '#334155',
          textStroke: '#E2E8F0',
        }
      : {
          rimLight: '#FFE0C2',
          rimMid: '#D88246',
          rimDark: '#6F310C',
          faceLight: '#F5BA8C',
          faceMid: '#CA753B',
          faceDark: '#8A4215',
          innerRing: '#7A370F',
          laurelLight: '#F0AF7D',
          laurelDark: '#6E320E',
          textFill: '#3B1704',
          textStroke: '#F2B88A',
        };

  const labelPos = pos === 1 ? '1º' : pos === 2 ? '2º' : '3º';

  // Gera pares simétricos de folhas de louro ao redor da medalha
  const angulosFolhas = [-62, -45, -28, -11, 6, 23, 40, 57];

  return (
    <svg
      viewBox="0 0 220 205"
      className={className}
      aria-label={`Medalha ${labelPos} lugar`}
    >
      <defs>
        <linearGradient id={`ribL-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#9A0B11" />
          <stop offset="48%" stopColor="#E11D25" />
          <stop offset="100%" stopColor="#80070B" />
        </linearGradient>
        <linearGradient id={`ribR-${uid}`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C81219" />
          <stop offset="50%" stopColor="#F02E36" />
          <stop offset="100%" stopColor="#7A070B" />
        </linearGradient>
        <linearGradient id={`rim-${uid}`} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor={palette.rimLight} />
          <stop offset="48%" stopColor={palette.rimMid} />
          <stop offset="100%" stopColor={palette.rimDark} />
        </linearGradient>
        <radialGradient id={`face-${uid}`} cx="0.38" cy="0.32" r="0.72">
          <stop offset="0%" stopColor={palette.faceLight} />
          <stop offset="58%" stopColor={palette.faceMid} />
          <stop offset="100%" stopColor={palette.faceDark} />
        </radialGradient>
        <linearGradient id={`laurel-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.laurelLight} />
          <stop offset="100%" stopColor={palette.laurelDark} />
        </linearGradient>
        <filter id={`shadow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#0F172A" floodOpacity="0.28" />
        </filter>
      </defs>

      {/* Fita vermelha em V no topo */}
      <g>
        <polygon points="64,6 97,6 112,52 91,54" fill={`url(#ribL-${uid})`} />
        <polygon points="156,6 123,6 108,52 129,54" fill={`url(#ribR-${uid})`} />
        {/* Friso fino claro nas fitas */}
        <line x1="71" y1="8" x2="96" y2="51" stroke="#FF8A8E" strokeOpacity="0.45" strokeWidth="1.4" />
        <line x1="149" y1="8" x2="124" y2="51" stroke="#FF8A8E" strokeOpacity="0.45" strokeWidth="1.4" />
        {/* Presilha / argola metálica */}
        <rect x="97" y="42" width="26" height="14" rx="4" fill={`url(#rim-${uid})`} stroke={palette.rimDark} strokeWidth="1.5" />
        <circle cx="110" cy="54" r="6" fill="none" stroke={`url(#rim-${uid})`} strokeWidth="4" />
      </g>

      {/* Ramos de louros externos esquerdo e direito */}
      <g fill={`url(#laurel-${uid})`} stroke={palette.laurelDark} strokeWidth="0.6" opacity="0.96">
        {/* Ramo esquerdo */}
        <path
          d="M 102 184 C 54 176, 28 136, 36 82 C 38 68, 43 56, 51 45"
          fill="none"
          stroke={`url(#laurel-${uid})`}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {angulosFolhas.map((ang, i) => {
          const t = i / (angulosFolhas.length - 1);
          const cx = 86 - Math.sin(t * 1.95) * 48;
          const cy = 176 - t * 120;
          return (
            <g key={`ll-${i}`} transform={`translate(${cx}, ${cy}) rotate(${ang - 32})`}>
              <ellipse cx="-8" cy="-3" rx="11" ry="4.8" />
              <ellipse cx="4" cy="-9" rx="9.5" ry="4.2" transform="rotate(32)" />
            </g>
          );
        })}

        {/* Ramo direito (espelhado) */}
        <path
          d="M 118 184 C 166 176, 192 136, 184 82 C 182 68, 177 56, 169 45"
          fill="none"
          stroke={`url(#laurel-${uid})`}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {angulosFolhas.map((ang, i) => {
          const t = i / (angulosFolhas.length - 1);
          const cx = 134 + Math.sin(t * 1.95) * 48;
          const cy = 176 - t * 120;
          return (
            <g key={`lr-${i}`} transform={`translate(${cx}, ${cy}) rotate(${32 - ang})`}>
              <ellipse cx="8" cy="-3" rx="11" ry="4.8" />
              <ellipse cx="-4" cy="-9" rx="9.5" ry="4.2" transform="rotate(-32)" />
            </g>
          );
        })}
      </g>

      {/* Disco metálico principal */}
      <g filter={`url(#shadow-${uid})`}>
        <circle cx="110" cy="118" r="58" fill={`url(#rim-${uid})`} stroke={palette.rimDark} strokeWidth="1.5" />
        <circle cx="110" cy="118" r="50.5" fill={`url(#face-${uid})`} stroke={palette.innerRing} strokeWidth="2" />
        <circle cx="110" cy="118" r="46" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" />
        {/* Reflexo diagonal de luz no metal */}
        <path
          d="M 74 86 A 48 48 0 0 1 142 82 L 94 152 A 48 48 0 0 1 74 86 Z"
          fill="#FFFFFF"
          opacity="0.16"
        />
      </g>

      {/* Coroa de louros interna discreta */}
      <path
        d="M 73 128 C 77 152, 95 161, 108 161 M 147 128 C 143 152, 125 161, 112 161"
        fill="none"
        stroke={palette.innerRing}
        strokeWidth="1.8"
        strokeDasharray="4 3"
        opacity="0.65"
      />

      {/* Número da colocação em relevo */}
      <text
        x="110"
        y="138"
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, 'Segoe UI', sans-serif"
        fontWeight="900"
        fontSize="54"
        letterSpacing="-2"
        fill={palette.textFill}
        stroke={palette.textStroke}
        strokeWidth="2.2"
        paintOrder="stroke"
      >
        {labelPos}
      </text>
    </svg>
  );
}

/**
 * Silhuetas esportivas ao fundo em transparência sutil de acordo com a modalidade.
 */
function SilhuetasModalidadeSVG({ modalidadeNome }: { modalidadeNome: string }) {
  const norm = (modalidadeNome || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const isXadrez = norm.includes('xadrez');
  const isBola =
    norm.includes('futsal') ||
    norm.includes('futebol') ||
    norm.includes('beach') ||
    norm.includes('volei') ||
    norm.includes('queimada');

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
      {/* Linhas diagonais esportivas suaves ao fundo */}
      <div
        className="absolute -inset-12 opacity-40"
        style={{
          backgroundImage:
            'repeating-linear-gradient(-24deg, rgba(148,163,184,0.14) 0px, rgba(148,163,184,0.14) 2px, transparent 2px, transparent 34px)',
        }}
      />

      {/* Silhueta esquerda */}
      <svg
        viewBox="0 0 180 220"
        className="absolute left-[2%] sm:left-[5%] bottom-[16%] w-24 sm:w-36 lg:w-44 text-slate-400/20"
        fill="currentColor"
      >
        {isXadrez ? (
          <path d="M90 24c10 0 18 8 18 18 0 7-4 13-10 16l8 16h16l-10 18 14 78H54l14-78-10-18h16l8-16c-6-3-10-9-10-16 0-10 8-18 18-18zm-48 156h96v18H42z" />
        ) : isBola ? (
          <g>
            <circle cx="96" cy="38" r="16" />
            <path d="M92 58l28 18 22-14 8 12-28 20-16-8-10 34 32 28-10 46-16-4 8-34-26-22-24 38-14-8 28-46 10-38-22 10-8-14z" />
            <circle cx="146" cy="176" r="14" opacity="0.65" />
          </g>
        ) : (
          /* Corredor em movimento (padrão olímpico / atletismo) */
          <g>
            <circle cx="114" cy="40" r="14" />
            <path d="M104 58c8 2 16 10 20 18l20 14-8 12-22-12-10 26 26 24-12 46-16-4 9-34-24-22-24 36-15-9 26-42 12-36-24 8-6-14 34-15z" />
          </g>
        )}
      </svg>

      {/* Silhueta direita (dupla de corredores/atletas) */}
      <svg
        viewBox="0 0 260 220"
        className="absolute right-[1%] sm:right-[3%] bottom-[15%] w-32 sm:w-52 lg:w-64 text-slate-400/20"
        fill="currentColor"
      >
        {isXadrez ? (
          <path d="M168 34c-18 0-34 12-40 28l-14 26 22 8-10 24c-12 8-20 22-22 38h92l-8-46c10-10 18-24 18-42 0-20-16-36-38-36zm-76 134h112v20H92z" />
        ) : isBola ? (
          <g>
            <circle cx="148" cy="44" r="15" />
            <path d="M140 64l-26 16-24-12-7 13 28 18 16-8 10 32-30 28 10 42 16-4-8-32 24-20 24 34 14-9-26-42-12-36 22 8 6-14z" />
            <circle cx="88" cy="170" r="12" opacity="0.6" />
          </g>
        ) : (
          <g>
            {/* Atleta secundário mais transparente */}
            <g opacity="0.55" transform="translate(-38, 12) scale(0.84)">
              <circle cx="118" cy="40" r="14" />
              <path d="M108 58l22 16 20 10-6 12-22-10-12 28 24 22-10 46-16-4 8-34-24-20-26 36-14-9 26-42 12-35-22 7-6-13z" />
            </g>
            {/* Atleta principal à direita */}
            <circle cx="182" cy="38" r="15" />
            <path d="M172 58c10 2 18 10 22 20l22 14-8 12-24-12-10 28 28 26-12 48-17-4 10-36-26-24-26 38-15-9 28-44 12-38-26 9-6-14 36-16z" />
          </g>
        )}
      </svg>
    </div>
  );
}

export type EtapaRevelacaoPodio = 'MISTERIO' | 'BRONZE' | 'PRATA' | 'OURO' | 'COMPLETO';

function degrauEstaRevelado(pos: 1 | 2 | 3, etapa?: EtapaRevelacaoPodio): boolean {
  if (!etapa || etapa === 'COMPLETO' || etapa === 'OURO') return true;
  if (etapa === 'MISTERIO') return false;
  if (etapa === 'BRONZE') return pos === 3;
  if (etapa === 'PRATA') return pos === 3 || pos === 2;
  return true;
}

interface CardPodioJornalisticoProps {
  dados: DadosPodioJornalistico;
  modo?: 'PREVIEW' | 'PORTAL' | 'TELAO';
  temaEscuro?: boolean;
  etapaRevelacao?: EtapaRevelacaoPodio;
  onClick?: () => void;
}

export function CardPodioJornalistico({
  dados,
  modo = 'PORTAL',
  etapaRevelacao = 'COMPLETO',
  onClick,
}: CardPodioJornalisticoProps) {
  const [animado, setAnimado] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setAnimado(true), 60);
    return () => clearTimeout(t);
  }, [dados.manchete, dados.ouro?.escolaSigla, dados.ouro?.atletaNome]);

  const isTelao = modo === 'TELAO';
  const isPreview = modo === 'PREVIEW';

  const categoriaNaipe = formatarCategoriaNaipe(dados.categoria, dados.sexo);
  const subtituloHeader = [
    dados.modalidadeNome?.toUpperCase(),
    categoriaNaipe,
    dados.prova ? dados.prova.toUpperCase() : '',
  ]
    .filter(Boolean)
    .join(' • ');

  const tituloProvaCentral = formatarTituloProva(dados.prova, dados.modalidadeNome);

  const renderDegrau = (
    item: DegrauPodio | null | undefined,
    pos: 1 | 2 | 3,
    delayMs: number
  ) => {
    const ehOuro = pos === 1;
    const ehPrata = pos === 2;
    const labelMedalha = ehOuro ? 'OURO' : ehPrata ? 'PRATA' : 'BRONZE';
    const revelado = degrauEstaRevelado(pos, etapaRevelacao);
    const delayEfetivo = etapaRevelacao && etapaRevelacao !== 'COMPLETO' ? 0 : delayMs;

    const nomePrincipal = !revelado
      ? '???'
      : item
      ? (item.atletaNome?.trim() || item.escolaNome || item.escolaSigla).toUpperCase()
      : 'A DEFINIR';
    const subtituloEscola = !revelado
      ? `${pos}º LUGAR • EM SUSPENSE`
      : item
      ? item.atletaNome?.trim()
        ? item.escolaSigla || item.escolaNome
        : item.escolaSigla !== item.escolaNome
        ? item.escolaNome
        : ''
      : 'Pódio oficial';

    // Dimensões proporcionais para reproduzir a hierarquia 2º < 1º > 3º da referência
    const medalhaSize = isTelao
      ? ehOuro
        ? 'w-32 h-32 sm:w-44 sm:h-44 lg:w-52 lg:h-52 -mb-5 sm:-mb-7'
        : ehPrata
        ? 'w-24 h-24 sm:w-32 sm:h-32 lg:w-40 lg:h-40 -mb-4 sm:-mb-5'
        : 'w-20 h-20 sm:w-28 sm:h-28 lg:w-36 lg:h-36 -mb-3 sm:-mb-5'
      : isPreview
      ? ehOuro
        ? 'w-24 h-24 sm:w-28 sm:h-28 -mb-4'
        : ehPrata
        ? 'w-18 h-18 sm:w-22 sm:h-22 -mb-3'
        : 'w-16 h-16 sm:w-20 sm:h-20 -mb-3'
      : ehOuro
      ? 'w-28 h-28 sm:w-36 sm:h-36 -mb-4 sm:-mb-5'
      : ehPrata
      ? 'w-20 h-20 sm:w-28 sm:h-28 -mb-3 sm:-mb-4'
      : 'w-18 h-18 sm:w-24 sm:h-24 -mb-3 sm:-mb-4';

    const corpoAltura = isTelao
      ? ehOuro
        ? 'min-h-[86px] sm:min-h-[108px]'
        : ehPrata
        ? 'min-h-[68px] sm:min-h-[84px]'
        : 'min-h-[58px] sm:min-h-[72px]'
      : isPreview
      ? ehOuro
        ? 'min-h-[62px] sm:min-h-[70px]'
        : ehPrata
        ? 'min-h-[50px] sm:min-h-[56px]'
        : 'min-h-[44px] sm:min-h-[50px]'
      : ehOuro
      ? 'min-h-[70px] sm:min-h-[86px]'
      : ehPrata
      ? 'min-h-[56px] sm:min-h-[68px]'
      : 'min-h-[50px] sm:min-h-[60px]';

    const topoCor = ehPrata
      ? 'bg-gradient-to-b from-[#179652] to-[#085E31]'
      : 'bg-gradient-to-b from-[#EC2B33] to-[#B9121B]';

    const rodapeCor = ehOuro
      ? 'bg-gradient-to-b from-[#D91720] via-[#C1121A] to-[#8F0A10]'
      : 'bg-gradient-to-b from-[#0C703C] via-[#08592E] to-[#053D1F]';

    const reflexoCor = ehOuro ? 'text-[#C4161C]/20' : 'text-[#08592E]/20';

    return (
      <div
        style={{ transitionDelay: `${delayEfetivo}ms` }}
        className={`flex flex-col items-center justify-end min-w-0 transition-all duration-700 ease-out ${
          ehOuro ? 'flex-[1.18] z-20 -mx-1 sm:-mx-2' : 'flex-1 z-10'
        } ${animado ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}
      >
        {/* Medalha metálica grande apoiada no degrau (ou emblema misterioso antes da revelação) */}
        <div
          className={`relative z-20 flex items-center justify-center transition-all duration-700 ${medalhaSize} ${
            revelado ? 'scale-100 opacity-100' : 'scale-90 opacity-75'
          }`}
        >
          {/* Brilho discreto atrás da medalha */}
          <div
            className={`absolute inset-3 rounded-full blur-xl transition-opacity duration-700 ${
              revelado ? 'opacity-65' : 'opacity-25 animate-pulse'
            } ${
              ehOuro ? 'bg-amber-300/70' : ehPrata ? 'bg-slate-200/80' : 'bg-orange-300/55'
            }`}
          />
          {revelado ? (
            <MedalhaOlimpicaSVG pos={pos} className="relative w-full h-full drop-shadow-md" />
          ) : (
            <div className="relative w-[68%] h-[68%] rounded-full border-4 border-dashed border-slate-300/90 bg-gradient-to-br from-slate-100 via-white to-slate-200 shadow-inner flex flex-col items-center justify-center">
              <span className="font-black italic text-slate-400 text-2xl sm:text-4xl leading-none animate-pulse">
                ?
              </span>
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-slate-400 mt-0.5">
                {pos}º
              </span>
            </div>
          )}
        </div>

        {/* Bloco 3D do Degrau (Tampo chanfrado + Painel Branco + Base OURO/PRATA/BRONZE) */}
        <div className="w-full relative z-10">
          {/* Tampo superior em perspectiva */}
          <div
            className={`h-3 sm:h-4 mx-1.5 sm:mx-2.5 ${topoCor} shadow-inner`}
            style={{ clipPath: 'polygon(6% 0%, 94% 0%, 100% 100%, 0% 100%)' }}
          />

          {/* Corpo branco com nome do atleta e escola */}
          <div
            className={`bg-gradient-to-b from-white via-[#F8FAFC] to-[#E9EEF3] border-x border-slate-200/90 px-1.5 sm:px-3 py-2 flex flex-col items-center justify-center text-center shadow-sm ${corpoAltura}`}
          >
            <p
              className={`font-black italic leading-tight tracking-tight line-clamp-2 w-full transition-all duration-500 ${
                revelado ? 'text-[#084E2B]' : 'text-slate-400 tracking-widest'
              } ${
                isTelao
                  ? ehOuro
                    ? 'text-xs sm:text-lg lg:text-xl'
                    : 'text-[10px] sm:text-sm lg:text-base'
                  : isPreview
                  ? ehOuro
                    ? 'text-[11px] sm:text-xs'
                    : 'text-[9px] sm:text-[11px]'
                  : ehOuro
                  ? 'text-xs sm:text-sm md:text-base'
                  : 'text-[10px] sm:text-xs'
              }`}
              title={nomePrincipal}
            >
              {nomePrincipal}
            </p>

            {subtituloEscola && (
              <p
                className={`mt-0.5 italic font-bold truncate max-w-full transition-all duration-500 ${
                  revelado ? 'text-slate-700' : 'text-slate-400 uppercase tracking-wider'
                } ${
                  isTelao
                    ? ehOuro
                      ? 'text-[10px] sm:text-sm'
                      : 'text-[9px] sm:text-xs'
                    : 'text-[9px] sm:text-[11px]'
                }`}
                title={subtituloEscola}
              >
                {subtituloEscola}
              </p>
            )}

            {revelado && item?.marca && (
              <span className="mt-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[#084E2B] font-mono font-black text-[9px] sm:text-[10px]">
                {item.marca}
              </span>
            )}
          </div>

          {/* Rodapé colorido do degrau (OURO / PRATA / BRONZE) */}
          <div
            className={`${rodapeCor} text-white px-2 sm:px-4 py-1.5 sm:py-2 rounded-b-sm shadow-lg flex items-center justify-center gap-2 sm:gap-3`}
          >
            <span className="hidden sm:block h-px flex-1 bg-white/45" />
            <span
              className={`font-black italic tracking-wider uppercase ${
                isTelao
                  ? ehOuro
                    ? 'text-sm sm:text-xl'
                    : 'text-xs sm:text-base'
                  : 'text-[10px] sm:text-sm'
              }`}
            >
              {labelMedalha}
            </span>
            <span className="hidden sm:block h-px flex-1 bg-white/45" />
          </div>

          {/* Reflexo suave no piso */}
          <div
            aria-hidden="true"
            className="h-4 sm:h-6 overflow-hidden select-none pointer-events-none flex items-start justify-center opacity-50"
            style={{
              maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.45), transparent)',
              WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.45), transparent)',
            }}
          >
            <span
              className={`font-black italic tracking-wider uppercase scale-y-[-1] blur-[0.7px] ${reflexoCor} ${
                isTelao ? 'text-sm sm:text-lg' : 'text-[10px] sm:text-xs'
              }`}
            >
              {labelMedalha}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <article
      onClick={onClick}
      className={`relative rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-b from-white via-[#F9FBFD] to-[#EEF3F7] text-[#084E2B] shadow-md transition-all select-none ${
        onClick ? 'cursor-pointer hover:shadow-xl' : ''
      } ${
        isTelao
          ? 'w-full max-w-6xl h-full flex flex-col justify-between'
          : 'w-full flex flex-col justify-between'
      }`}
    >
      {/* Fundo esportivo com linhas diagonais e silhuetas em transparência */}
      <SilhuetasModalidadeSVG modalidadeNome={dados.modalidadeNome} />

      {/* Detalhes geométricos diagonais verde e vermelho no canto superior direito e inferior direito */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 w-40 sm:w-56 h-16 sm:h-20 overflow-hidden z-20"
      >
        <div className="absolute -top-2 right-12 sm:right-16 w-9 sm:w-12 h-24 bg-gradient-to-b from-[#084E2B] to-[#0B6B3A] transform skew-x-[-34deg] shadow-sm" />
        <div className="absolute -top-2 right-1 sm:right-3 w-8 sm:w-10 h-24 bg-gradient-to-b from-[#D41720] to-[#9E0B0F] transform skew-x-[-34deg] shadow-sm" />
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 w-36 sm:w-64 h-24 sm:h-36 overflow-hidden z-0"
      >
        <div
          className="absolute bottom-0 right-0 w-full h-full bg-gradient-to-tr from-[#084E2B] via-[#0B6B3A] to-[#0E8045]"
          style={{ clipPath: 'polygon(100% 35%, 25% 100%, 100% 100%)' }}
        />
        <div
          className="absolute bottom-8 sm:bottom-12 right-0 w-full h-full bg-gradient-to-tr from-[#B9121B] to-[#E11D25]"
          style={{ clipPath: 'polygon(100% 25%, 30% 100%, 56% 100%, 100% 54%)' }}
        />
      </div>

      {/* ============================================================ */}
      {/* 1. CABEÇALHO OFICIAL (FAIXA PÓDIO OFICIAL + MODALIDADE/PROVA) */}
      {/* ============================================================ */}
      <header className="relative z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200/90 shadow-2xs pr-20 sm:pr-32">
        <div className="flex flex-wrap items-center gap-2 sm:gap-4 px-3 sm:px-5 py-2 sm:py-2.5">
          {/* Pílula vermelha inclinada com Troféu */}
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-1 sm:py-1.5 rounded-r-full rounded-l-md bg-gradient-to-r from-[#A50B12] via-[#CC141D] to-[#E11D25] text-white shadow-sm transform -skew-x-12">
            <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white skew-x-12 shrink-0" />
            <span className="font-black italic uppercase tracking-wide text-[11px] sm:text-sm md:text-base skew-x-12 whitespace-nowrap">
              PÓDIO OFICIAL
            </span>
          </div>

          <span className="hidden sm:inline-block h-5 w-[1.5px] bg-slate-300" />

          <p
            className={`font-extrabold italic uppercase tracking-wide text-[#084E2B] truncate ${
              isTelao ? 'text-xs sm:text-base lg:text-lg' : 'text-[11px] sm:text-xs md:text-sm'
            }`}
          >
            {subtituloHeader}
          </p>
        </div>
      </header>

      {/* ============================================================ */}
      {/* 2. TÍTULO CENTRAL DA PROVA COM LINHAS VERMELHA & VERDE       */}
      {/* ============================================================ */}
      <div className={`relative z-10 px-4 sm:px-8 ${isTelao ? 'pt-3 sm:pt-5' : 'pt-3 sm:pt-4'}`}>
        <div className="flex items-center justify-center gap-2.5 sm:gap-5 max-w-4xl mx-auto">
          <div className="flex flex-col gap-1 flex-1 max-w-[48px] sm:max-w-[150px]">
            <span className="h-[3px] w-full bg-gradient-to-r from-transparent to-[#C81219] rounded-full" />
            <span className="h-[2.5px] w-full bg-gradient-to-r from-transparent to-[#08592E] rounded-full" />
          </div>

          <h2
            className={`text-center font-black italic uppercase tracking-tight text-[#084E2B] drop-shadow-2xs leading-none shrink-0 max-w-[75%] ${
              isTelao
                ? 'text-2xl sm:text-4xl lg:text-5xl'
                : isPreview
                ? 'text-lg sm:text-2xl'
                : 'text-xl sm:text-3xl'
            }`}
          >
            {tituloProvaCentral}
          </h2>

          <div className="flex flex-col gap-1 flex-1 max-w-[48px] sm:max-w-[150px]">
            <span className="h-[3px] w-full bg-gradient-to-l from-transparent to-[#C81219] rounded-full" />
            <span className="h-[2.5px] w-full bg-gradient-to-l from-transparent to-[#08592E] rounded-full" />
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 3. PALCO DO PÓDIO (2º À ESQUERDA · 1º AO CENTRO · 3º À DIR.) */}
      {/* ============================================================ */}
      <div
        className={`relative z-10 px-2.5 sm:px-8 ${
          isTelao
            ? 'pt-2 sm:pt-4 pb-2 flex-1 flex items-end justify-center'
            : isPreview
            ? 'pt-3 pb-2'
            : 'pt-4 pb-3'
        }`}
      >
        <div
          className={`flex items-end justify-center mx-auto w-full ${
            isTelao ? 'max-w-5xl' : 'max-w-3xl'
          }`}
        >
          {renderDegrau(dados.prata, 2, 180)}
          {renderDegrau(dados.ouro, 1, 360)}
          {renderDegrau(dados.bronze, 3, 60)}
        </div>
      </div>

      {/* Faixa inferior sutil apenas no modo Portal/Preview se houver manchete jornalística complementar */}
      {!isTelao && dados.manchete && (
        <div className="relative z-20 bg-white/90 border-t border-slate-200/80 px-4 py-2 flex items-center justify-between gap-3 text-[11px] text-slate-600">
          <span className="font-bold text-[#084E2B] truncate">{dados.manchete}</span>
          {dados.selo && (
            <span className="px-2 py-0.5 rounded bg-[#C81219] text-white text-[10px] font-black uppercase shrink-0">
              {dados.selo}
            </span>
          )}
        </div>
      )}
    </article>
  );
}
