'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Users,
  User,
  MapPin,
  Calendar,
  Layers,
  Activity,
  Flame,
  Zap,
  Grid,
  CircleDot,
  ArrowRight,
  ShieldCheck,
  Clock
} from 'lucide-react';
import { JegdStorage } from '@/lib/storage';
import { JegdsRulesService } from '@/services/jegds-rules';
import { ModalidadeConfig } from '@/types/jegd';

/**
 * Mapeamento Centralizado de Assets e Acessibilidade das Modalidades
 * Permite substituir URLs ou imagens facilmente em um único ponto.
 */
const MODALIDADES_ASSETS: Record<string, { img: string; alt: string }> = {
  queimada: {
    img: '/assets/modalidades/queimada.jpg',
    alt: 'Estudantes jogando partida de queimada em ginásio esportivo'
  },
  tenis_mesa: {
    img: '/assets/modalidades/tenis-mesa.jpg',
    alt: 'Partida oficial de tênis de mesa com raquete, bola e mesa azul'
  },
  atletismo: {
    img: '/assets/modalidades/atletismo.jpg',
    alt: 'Atletas correndo em pista sintética de atletismo escolar'
  },
  beach_soccer: {
    img: '/assets/modalidades/beach-soccer.jpg',
    alt: 'Jogadores disputando partida de futebol de areia na praia'
  },
  futsal: {
    img: '/assets/modalidades/futsal.jpg',
    alt: 'Partida dinâmica de futsal com bola em direção ao gol'
  },
  xadrez: {
    img: '/assets/modalidades/xadrez.jpg',
    alt: 'Tabuleiro de xadrez com peças em madeira de alto acabamento'
  },
  futebol_campo: {
    img: '/assets/modalidades/futebol-campo.jpg',
    alt: 'Disputa de bola em partida de futebol de campo em estádio'
  },
  voleibol: {
    img: '/assets/modalidades/voleibol.jpg',
    alt: 'Atletas saltando no bloqueio em partida de voleibol'
  }
};

export default function ModalidadesPage() {
  const [modalidades, setModalidades] = useState<ModalidadeConfig[]>([]);
  const [filtroTipo, setFiltroTipo] = useState<'TODOS' | 'COLETIVA' | 'INDIVIDUAL'>('TODOS');
  const [filtroEtapa, setFiltroEtapa] = useState<number | 'TODAS'>('TODAS');
  const [siglaEvento, setSiglaEvento] = useState('JEGD 2026');

  useEffect(() => {
    JegdStorage.init();
    setModalidades(JegdStorage.getModalidades());
    const curMun = JegdStorage.getCurrentMunicipio();
    if (curMun) setSiglaEvento(curMun.siglaEvento);
  }, []);

  // Helper oficial das Etapas (fonte única de verdade em JegdsRulesService)
  const getEtapaInfo = (modCodigo: string) => {
    const info = JegdsRulesService.getEtapaPorModalidade(modCodigo);
    const badgePorEtapa: Record<number, string> = {
      1: 'bg-emerald-50 text-emerald-800 border-emerald-300',
      2: 'bg-cyan-50 text-cyan-800 border-cyan-300',
      3: 'bg-amber-50 text-amber-800 border-amber-300',
    };
    return {
      etapa: info.etapa,
      rotulo: `${info.etapa}ª ETAPA`,
      data: info.dataEvento,
      badge: badgePorEtapa[info.etapa] || badgePorEtapa[3],
    };
  };

  const modalidadesFiltradas = modalidades.filter(m => {
    const atendeTipo = filtroTipo === 'TODOS' || m.tipo === filtroTipo;
    const etapaInfo = getEtapaInfo(m.codigo);
    const atendeEtapa = filtroEtapa === 'TODAS' || etapaInfo.etapa === filtroEtapa;
    return atendeTipo && atendeEtapa;
  });

  return (
    <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8 sm:space-y-10">
      
      {/* Cabeçalho da Página */}
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <h1 className="text-3xl sm:text-5xl font-black text-[#17221D] tracking-tight">
          Modalidades Esportivas
        </h1>
        <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed font-normal max-w-2xl mx-auto">
          Consulte categorias, limites de atletas por equipe, faixas etárias e regras de participação do {siglaEvento}.
        </p>
      </div>

      {/* Filtros por Etapa do Calendário & Tipo */}
      <div className="space-y-3 max-w-2xl mx-auto">
        {/* Seletor de Etapas */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setFiltroEtapa('TODAS')}
            className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-black transition-all border cursor-pointer ${
              filtroEtapa === 'TODAS'
                ? 'bg-[#17221D] text-white border-[#17221D] shadow-xs'
                : 'bg-white border-[#E2EAE5] text-[#4B5563] hover:bg-[#F7F9F8]'
            }`}
          >
            Todas as Etapas
          </button>
          <button
            type="button"
            onClick={() => setFiltroEtapa(1)}
            className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-black transition-all border cursor-pointer flex items-center gap-1.5 ${
              filtroEtapa === 1
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-white border-[#E2EAE5] text-emerald-800 hover:bg-emerald-50'
            }`}
          >
            <span>1ª Etapa (28/11)</span>
          </button>
          <button
            type="button"
            onClick={() => setFiltroEtapa(2)}
            className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-black transition-all border cursor-pointer flex items-center gap-1.5 ${
              filtroEtapa === 2
                ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                : 'bg-white border-[#E2EAE5] text-cyan-800 hover:bg-cyan-50'
            }`}
          >
            <span>2ª Etapa (05/12)</span>
          </button>
          <button
            type="button"
            onClick={() => setFiltroEtapa(3)}
            className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-black transition-all border cursor-pointer flex items-center gap-1.5 ${
              filtroEtapa === 3
                ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                : 'bg-white border-[#E2EAE5] text-amber-800 hover:bg-amber-50'
            }`}
          >
            <span>3ª Etapa (12/12)</span>
          </button>
        </div>

        {/* Filtros por Tipo de Modalidade */}
        <div className="flex flex-wrap items-center justify-center gap-2 w-full max-w-sm mx-auto">
          <button
            type="button"
            onClick={() => setFiltroTipo('TODOS')}
            className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border text-center cursor-pointer ${
              filtroTipo === 'TODOS'
                ? 'bg-[#00A878] text-white border-[#00A878] shadow-xs'
                : 'bg-white border-[#E2EAE5] text-[#4B5563] hover:bg-[#F7F9F8]'
            }`}
          >
            Todas ({modalidades.length})
          </button>
          <button
            type="button"
            onClick={() => setFiltroTipo('COLETIVA')}
            className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border text-center cursor-pointer ${
              filtroTipo === 'COLETIVA'
                ? 'bg-[#00A878] text-white border-[#00A878] shadow-xs'
                : 'bg-white border-[#E2EAE5] text-[#4B5563] hover:bg-[#F7F9F8]'
            }`}
          >
            Coletivas
          </button>
          <button
            type="button"
            onClick={() => setFiltroTipo('INDIVIDUAL')}
            className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border text-center cursor-pointer ${
              filtroTipo === 'INDIVIDUAL'
                ? 'bg-[#00A878] text-white border-[#00A878] shadow-xs'
                : 'bg-white border-[#E2EAE5] text-[#4B5563] hover:bg-[#F7F9F8]'
            }`}
          >
            Individuais
          </button>
        </div>
      </div>

      {/* Grid de Cards das Modalidades (3 cols desktop, 2 cols tablet, 1 col mobile) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
        {modalidadesFiltradas.map((mod) => {
          const asset = MODALIDADES_ASSETS[mod.codigo] || {
            img: '/banner-jegd.png',
            alt: `Modalidade esportiva ${mod.nome}`
          };

          const isColetiva = mod.tipo === 'COLETIVA';
          const generoTexto = mod.sexosPermitidos?.join(' / ') || 'MASCULINO / FEMININO';
          const etapaInfo = getEtapaInfo(mod.codigo);

          return (
            <div
              key={mod.id}
              className="group bg-white border border-[#E2EAE5] hover:border-[#CBD5E1] rounded-3xl p-5 sm:p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-[0_12px_30px_rgba(0,0,0,0.08)] transition-all duration-300 relative overflow-hidden flex flex-col justify-between min-h-[220px] hover:-translate-y-1"
            >
              {/* FOTOGRAFIA INTEGRADA COM FUSÃO SUAVE NO TOPO / DIREITA (SEM CORTE RETANGULAR) */}
              <div className="absolute top-0 right-0 w-3/5 sm:w-2/3 h-32 sm:h-36 overflow-hidden pointer-events-none rounded-tr-3xl">
                <img
                  src={asset.img}
                  alt={asset.alt}
                  className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                  loading="lazy"
                />
                {/* Gradientes de Fusão Suave: Esquerda e Base */}
                <div className="absolute inset-0 bg-gradient-to-r from-white via-white/50 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-t from-white via-white/40 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent" />
              </div>

              {/* CONTEÚDO PRINCIPAL FLUTUANTE */}
              <div className="relative z-10 space-y-3.5">
                
                {/* 1. Badge Tipo de Modalidade & Etapa do Calendário (Top-Left) */}
                <div className="flex items-center gap-2">
                  <span
                    className="text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider border border-[#E5E7EB] shadow-2xs bg-[#F3F4F6] text-[#6B7280]"
                  >
                    {mod.tipo}
                  </span>
                  <span
                    className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider border ${etapaInfo.badge}`}
                  >
                    {etapaInfo.rotulo} • {etapaInfo.data}
                  </span>
                </div>

                {/* 2. Nome da Modalidade + Quantidade de Atletas na Mesma Linha */}
                <div className="flex items-baseline justify-between gap-2 pt-1">
                  <h3 className="text-xl sm:text-2xl font-black text-[#17221D] transition-colors leading-tight">
                    {mod.nome}
                  </h3>

                  <div className="flex items-center gap-1.5 text-xs font-black text-[#374151] shrink-0">
                    {isColetiva ? (
                      <Users className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <User className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {mod.minAtletas} a {mod.maxAtletas} atletas
                    </span>
                  </div>
                </div>

                {/* 3. Descrição das Regras */}
                <p className="text-xs sm:text-[13px] text-[#4B5563] leading-relaxed line-clamp-2 font-medium">
                  {mod.descricao}
                </p>
              </div>

              {/* 4. RODAPÉ INFERIOR: CATEGORIAS + GÊNERO + BOTÃO INSCREVER COM QUERY PARAM */}
              <div className="relative z-10 pt-4 mt-3 border-t border-[#E2EAE5]/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  {/* Categorias Permitidas (Pills Claras) */}
                  <div className="flex flex-wrap gap-1.5 items-center">
                    {mod.categoriasPermitidas?.map((cat) => (
                      <span
                        key={cat}
                        className="text-[10px] sm:text-[11px] font-black px-2.5 py-0.5 rounded-lg bg-[#EFF6FF] text-[#475569] border border-[#DBEAFE]/70 uppercase tracking-wider"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>

                  {/* Sexo / Gênero Permitido */}
                  <span className="text-[11px] sm:text-xs font-black text-[#374151] uppercase tracking-wider text-right shrink-0">
                    {generoTexto}
                  </span>
                </div>
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
}
