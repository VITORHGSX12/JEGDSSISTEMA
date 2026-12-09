import { Atleta } from '@/types/jegd';
import { MedalhaEventoItem } from '@/types/eventos';
import { DegrauPodio } from '@/components/eventos/CardPodioJornalistico';
import { criarDocumentoA4, CORES_JEGD, abrirPdfNovaGuia } from '@/lib/pdf/pdf-types';

export interface PodioCerimoniaItem {
  id: string;
  ordemOriginal: number;
  incluido: boolean;
  dataRef: string; // YYYY-MM-DD (data local do lançamento)
  modalidadeCodigo: string;
  modalidadeNome: string;
  categoria: string;
  sexo: 'MASCULINO' | 'FEMININO' | string;
  prova?: string;
  selo: string;
  ouro: DegrauPodio;
  prata?: DegrauPodio | null;
  bronze?: DegrauPodio | null;
}

export type EtapaCenaCerimonia = 'VINHETA' | 'MISTERIO' | 'BRONZE' | 'PRATA' | 'OURO';

export interface CenaCerimonia {
  indiceCena: number;
  etapa: EtapaCenaCerimonia;
  podioIdx: number; // índice do pódio correspondente na lista filtrada (para VINHETA = próximo pódio, ou último se fim)
  ehEncerramento?: boolean;
  vinhetaIdx: number;
}

export type ModoIntervaloCerimonia = 'MISTO' | 'ANIMACAO' | 'VIDEO';

const TIPOS_MEDALHA_VALIDOS = new Set(['OURO', 'PRATA', 'BRONZE']);

function normalizarTextoChave(v?: string | null): string {
  return (v || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/-/g, '_')
    .replace(/\s+/g, ' ');
}

function extrairDataLocalIso(createdAt?: string): string {
  if (!createdAt) return '2026-12-05';
  const d = new Date(createdAt);
  if (isNaN(d.getTime())) return createdAt.slice(0, 10) || '2026-12-05';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function degrauTemConteudo(d?: DegrauPodio | null): boolean {
  if (!d) return false;
  return Boolean((d.atletaNome || '').trim() || (d.escolaNome || '').trim() || (d.escolaSigla || '').trim());
}

/**
 * Agrupa medalhas lançadas no banco na ordem cronológica de lançamento (createdAt ASC),
 * ignorando apenas registros corrompidos que não sejam OURO/PRATA/BRONZE (sem apagar nada do banco).
 */
export function construirFilaPodiosCerimonia(
  medalhas: MedalhaEventoItem[],
  atletas: Atleta[] = []
): PodioCerimoniaItem[] {
  const validas = [...medalhas]
    .filter((m) => TIPOS_MEDALHA_VALIDOS.has((m.tipo || '').trim().toUpperCase()))
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const grupos = new Map<
    string,
    {
      chave: string;
      dataRef: string;
      modalidadeCodigo: string;
      modalidadeNome: string;
      categoria: string;
      sexo: string;
      prova?: string;
      ouro?: MedalhaEventoItem;
      prata?: MedalhaEventoItem;
      bronze?: MedalhaEventoItem;
    }
  >();

  for (const m of validas) {
    const modNorm = normalizarTextoChave(m.modalidadeCodigo || m.modalidadeNome);
    const catNorm = normalizarTextoChave(m.categoria).replace(/\s+/g, '_');
    const sexoNorm = normalizarTextoChave(m.sexo);
    const provaNorm = normalizarTextoChave(m.prova);
    const chave = `${modNorm}__${catNorm}__${sexoNorm}__${provaNorm}`;

    let grp = grupos.get(chave);
    if (!grp) {
      grp = {
        chave,
        dataRef: extrairDataLocalIso(m.createdAt),
        modalidadeCodigo: m.modalidadeCodigo,
        modalidadeNome: m.modalidadeNome,
        categoria: (m.categoria || 'INFANTIL').toUpperCase().trim(),
        sexo: (m.sexo || 'MASCULINO').toUpperCase().trim(),
        prova: m.prova?.trim() || undefined,
      };
      grupos.set(chave, grp);
    }

    const tipo = m.tipo.trim().toUpperCase();
    if (tipo === 'OURO' && !grp.ouro) grp.ouro = m;
    else if (tipo === 'PRATA' && !grp.prata) grp.prata = m;
    else if (tipo === 'BRONZE' && !grp.bronze) grp.bronze = m;
  }

  const buscarFoto = (escolaId: string, atletaNome?: string | null): string | null => {
    const nome = (atletaNome || '').trim().toLowerCase();
    if (!nome) return null;
    const match = atletas.find(
      (a) => a.escolaId === escolaId && a.nomeCompleto.trim().toLowerCase().includes(nome)
    );
    return match?.documentos?.foto3x4 || match?.fotoUrl || null;
  };

  const toDegrau = (m?: MedalhaEventoItem): DegrauPodio | null => {
    if (!m) return null;
    return {
      escolaId: m.escolaId,
      escolaNome: m.escolaNome,
      escolaSigla: m.escolaSigla || m.escolaNome,
      atletaNome: m.atletaNome?.trim() || undefined,
      fotoUrl: buscarFoto(m.escolaId, m.atletaNome),
    };
  };

  const resultado: PodioCerimoniaItem[] = [];
  let idx = 0;
  for (const grp of grupos.values()) {
    const ouro = toDegrau(grp.ouro) || {
      escolaNome: 'A Definir',
      escolaSigla: 'OURO',
    };
    const prata = toDegrau(grp.prata);
    const bronze = toDegrau(grp.bronze);

    resultado.push({
      id: `cer-${grp.chave}-${idx}`,
      ordemOriginal: idx + 1,
      incluido: true,
      dataRef: grp.dataRef,
      modalidadeCodigo: grp.modalidadeCodigo,
      modalidadeNome: grp.modalidadeNome,
      categoria: grp.categoria,
      sexo: grp.sexo,
      prova: grp.prova,
      selo: 'PÓDIO OFICIAL',
      ouro,
      prata,
      bronze,
    });
    idx++;
  }

  return resultado;
}

/**
 * Gera a linha do tempo completa de cenas da apresentação:
 * Vinheta -> Mistério (título + ???) -> 3º Bronze -> 2º Prata -> 1º Ouro -> Vinheta -> ...
 */
export function gerarSequenciaCenas(podios: PodioCerimoniaItem[]): CenaCerimonia[] {
  const ativos = podios.filter((p) => p.incluido);
  if (ativos.length === 0) return [];

  const cenas: CenaCerimonia[] = [];
  let vinhetaCounter = 0;

  ativos.forEach((podio, pIdx) => {
    cenas.push({
      indiceCena: cenas.length,
      etapa: 'VINHETA',
      podioIdx: pIdx,
      vinhetaIdx: vinhetaCounter++,
    });
    cenas.push({
      indiceCena: cenas.length,
      etapa: 'MISTERIO',
      podioIdx: pIdx,
      vinhetaIdx: vinhetaCounter,
    });
    if (degrauTemConteudo(podio.bronze)) {
      cenas.push({
        indiceCena: cenas.length,
        etapa: 'BRONZE',
        podioIdx: pIdx,
        vinhetaIdx: vinhetaCounter,
      });
    }
    if (degrauTemConteudo(podio.prata)) {
      cenas.push({
        indiceCena: cenas.length,
        etapa: 'PRATA',
        podioIdx: pIdx,
        vinhetaIdx: vinhetaCounter,
      });
    }
    cenas.push({
      indiceCena: cenas.length,
      etapa: 'OURO',
      podioIdx: pIdx,
      vinhetaIdx: vinhetaCounter,
    });
  });

  // Vinheta final de encerramento após o último ouro
  cenas.push({
    indiceCena: cenas.length,
    etapa: 'VINHETA',
    podioIdx: ativos.length - 1,
    ehEncerramento: true,
    vinhetaIdx: vinhetaCounter++,
  });

  return cenas;
}

/**
 * Gera o Roteiro do Cerimonial em PDF (ordem exata do locutor: 3º -> 2º -> 1º).
 */
export function gerarPdfRoteiroCerimonia(
  podios: PodioCerimoniaItem[],
  nomeEvento = 'JEGDS 2026'
): void {
  const ativos = podios.filter((p) => p.incluido);
  const doc = criarDocumentoA4('portrait');
  const pageW = 210;
  const margin = 14;
  let y = 16;

  const desenharCabecalho = () => {
    doc.setFillColor(...CORES_JEGD.secundariaEscura);
    doc.rect(0, 0, pageW, 24, 'F');
    doc.setFillColor(...CORES_JEGD.primaria);
    doc.rect(0, 24, pageW, 2.5, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(`ROTEIRO OFICIAL DE PREMIAÇÃO — ${nomeEvento.toUpperCase()}`, margin, 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `Ordem do Cerimonial (3º -> 2º -> 1º Lugar) • ${ativos.length} pódios selecionados • Gerado em ${new Date().toLocaleDateString('pt-BR')}`,
      margin,
      18
    );
    y = 33;
  };

  desenharCabecalho();

  const fmtDegrau = (d?: DegrauPodio | null) => {
    if (!degrauTemConteudo(d)) return '—';
    const atleta = (d?.atletaNome || '').trim();
    const escola = (d?.escolaNome || d?.escolaSigla || '').trim();
    const marca = (d?.marca || '').trim();
    const base = atleta ? `${atleta.toUpperCase()} (${escola})` : escola.toUpperCase();
    return marca ? `${base} [${marca}]` : base;
  };

  ativos.forEach((p, idx) => {
    const linhasBlock = 36;
    if (y + linhasBlock > 282) {
      doc.addPage();
      desenharCabecalho();
    }

    // Faixa do pódio
    doc.setFillColor(...CORES_JEGD.fundoZebra);
    doc.roundedRect(margin, y, pageW - margin * 2, 8.5, 1.5, 1.5, 'F');
    doc.setDrawColor(...CORES_JEGD.borda);
    doc.roundedRect(margin, y, pageW - margin * 2, 32, 1.5, 1.5, 'S');

    doc.setTextColor(...CORES_JEGD.secundariaEscura);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    const naipeTxt = p.sexo === 'FEMININO' ? 'FEMININO' : 'MASCULINO';
    const provaTxt = p.prova ? ` — ${p.prova.toUpperCase()}` : '';
    const titulo = `${idx + 1}. ${p.modalidadeNome.toUpperCase()} • ${p.categoria} (${naipeTxt})${provaTxt}`;
    doc.text(titulo, margin + 3, y + 5.7);

    // Linhas 3º -> 2º -> 1º
    doc.setFontSize(8.5);
    let ly = y + 14;

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(154, 52, 18);
    doc.text('3º BRONZE:', margin + 4, ly);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...CORES_JEGD.escuro);
    doc.text(fmtDegrau(p.bronze), margin + 28, ly, { maxWidth: pageW - margin * 2 - 32 });

    ly += 6.5;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('2º PRATA:', margin + 4, ly);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...CORES_JEGD.escuro);
    doc.text(fmtDegrau(p.prata), margin + 28, ly, { maxWidth: pageW - margin * 2 - 32 });

    ly += 6.5;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(180, 83, 9);
    doc.text('1º OURO:', margin + 4, ly);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...CORES_JEGD.secundariaEscura);
    doc.text(fmtDegrau(p.ouro), margin + 28, ly, { maxWidth: pageW - margin * 2 - 32 });

    y += 35.5;
  });

  abrirPdfNovaGuia(doc, 'roteiro-premiacao-jegds-2026.pdf');
}

function escapeJsonParaScriptTag(obj: unknown): string {
  return JSON.stringify(obj).replace(/<\//g, '<\\/');
}

/**
 * Gera e baixa 1 arquivo HTML único 100% offline para apresentação da premiação no dia do evento.
 * Funciona sem internet, com passador de slides/setas/Espaço/F11, vinheta animada entre pódios
 * e revelação progressiva (Mistério -> 3º -> 2º -> 1º + confete).
 */
export function gerarArquivoHtmlCerimonia(
  podios: PodioCerimoniaItem[],
  opts?: {
    nomeEvento?: string;
    siglaEvento?: string;
    nomeCidade?: string;
  }
): void {
  const ativos = podios.filter((p) => p.incluido);
  const nomeEvento = opts?.nomeEvento || 'Jogos Escolares de Gonçalves Dias';
  const siglaEvento = opts?.siglaEvento || 'JEGDS 2026';
  const nomeCidade = opts?.nomeCidade || 'GONÇALVES DIAS - MA';

  const payloadSeguro = escapeJsonParaScriptTag({
    nomeEvento,
    siglaEvento,
    nomeCidade,
    geradoEm: new Date().toLocaleString('pt-BR'),
    podios: ativos,
  });

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Premiação Oficial — ${siglaEvento}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --verde: #08592E;
    --verde-escuro: #053D1F;
    --verde-vivo: #00A878;
    --vermelho: #C81219;
    --vermelho-escuro: #8F0A10;
    --ouro: #F0B627;
  }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
    background: #06140D; color: #084E2B; user-select: none;
  }
  #app {
    position: relative; width: 100vw; height: 100vh;
    display: flex; flex-direction: column; overflow: hidden;
  }
  #confetti-canvas {
    position: fixed; inset: 0; width: 100%; height: 100%;
    pointer-events: none; z-index: 60;
  }

  /* WHOOSH TRANSITION */
  #whoosh-overlay {
    position: fixed; inset: 0; z-index: 80; pointer-events: none;
    display: none; align-items: center; justify-content: center; overflow: hidden;
  }
  #whoosh-overlay.ativo { display: flex; }
  .whoosh-r1, .whoosh-r2 {
    position: absolute; top: 0; bottom: 0; left: -30%; width: 160%;
    transform: translateX(-110%) skewX(-18deg);
  }
  .whoosh-r1 {
    background: linear-gradient(90deg, #8B1D2C, #D41720, #F59E0B);
    animation: whooshSweep 780ms cubic-bezier(0.76,0,0.24,1) forwards;
  }
  .whoosh-r2 {
    width: 148%;
    background: linear-gradient(90deg, #064E3B, #00A878, #087A5B);
    animation: whooshSweep 780ms cubic-bezier(0.76,0,0.24,1) 50ms forwards;
  }
  .whoosh-badge {
    position: relative; z-index: 5; text-align: center; color: #fff;
    padding: 22px 44px; border-radius: 24px;
    background: rgba(6, 20, 13, 0.72); border: 2px solid rgba(255,255,255,0.28);
    box-shadow: 0 24px 60px rgba(0,0,0,0.45);
    animation: whooshPop 760ms ease forwards;
  }
  .whoosh-badge h2 { font-size: clamp(24px, 4vw, 48px); font-weight: 900; font-style: italic; letter-spacing: 0.04em; }
  .whoosh-badge p { font-size: clamp(12px, 1.4vw, 18px); font-weight: 700; color: #A7F3D0; letter-spacing: 0.22em; text-transform: uppercase; margin-top: 6px; }
  @keyframes whooshSweep {
    0% { transform: translateX(-115%) skewX(-18deg); }
    45% { transform: translateX(-8%) skewX(-18deg); }
    100% { transform: translateX(115%) skewX(-18deg); }
  }
  @keyframes whooshPop {
    0% { opacity: 0; transform: scale(0.7); }
    35%, 68% { opacity: 1; transform: scale(1.04); }
    100% { opacity: 0; transform: scale(1.16); }
  }

  /* VINHETA / INTERVALO DE MISTÉRIO */
  #vinheta-stage {
    position: relative; flex: 1; display: none; flex-direction: column;
    align-items: center; justify-content: center; text-align: center;
    background: radial-gradient(circle at 50% 42%, #0F3B26 0%, #071E13 55%, #040F0A 100%);
    color: #fff; overflow: hidden; padding: 32px;
  }
  #vinheta-stage.ativo { display: flex; }
  .vinheta-ribbons {
    position: absolute; inset: -30%; opacity: 0.26; pointer-events: none;
    background:
      repeating-linear-gradient(-28deg, rgba(0,168,120,0.45) 0 18px, transparent 18px 90px),
      repeating-linear-gradient(28deg, rgba(200,18,25,0.35) 0 12px, transparent 12px 110px);
    animation: bgDrift 18s linear infinite;
  }
  @keyframes bgDrift {
    0% { transform: translate(0, 0); }
    50% { transform: translate(-3%, 2%); }
    100% { transform: translate(0, 0); }
  }
  .vinheta-halo {
    position: relative; width: clamp(140px, 20vw, 230px); height: clamp(140px, 20vw, 230px);
    border-radius: 999px; display: flex; align-items: center; justify-content: center;
    background: radial-gradient(circle, rgba(240,182,39,0.28), rgba(0,168,120,0.12) 60%, transparent 75%);
    border: 2px solid rgba(255,255,255,0.14);
    box-shadow: 0 0 80px rgba(240,182,39,0.24);
    animation: floatPulse 3.6s ease-in-out infinite;
    margin-bottom: 24px;
  }
  @keyframes floatPulse {
    0%, 100% { transform: translateY(0) scale(1); }
    50% { transform: translateY(-10px) scale(1.04); }
  }
  .vinheta-tag {
    position: relative; z-index: 2; padding: 8px 22px; border-radius: 999px;
    background: linear-gradient(90deg, #A50B12, #E11D25);
    font-size: clamp(12px, 1.3vw, 16px); font-weight: 900; letter-spacing: 0.24em;
    text-transform: uppercase; box-shadow: 0 10px 28px rgba(200,18,25,0.4);
  }
  .vinheta-titulo {
    position: relative; z-index: 2; margin-top: 18px;
    font-size: clamp(28px, 5vw, 62px); font-weight: 900; font-style: italic;
    letter-spacing: -0.02em; line-height: 1.08;
    text-shadow: 0 10px 30px rgba(0,0,0,0.5);
  }
  .vinheta-sub {
    position: relative; z-index: 2; margin-top: 12px;
    font-size: clamp(14px, 1.8vw, 24px); font-weight: 600; color: #A7F3D0;
    max-width: 780px;
  }
  .vinheta-loader {
    position: relative; z-index: 2; margin-top: 30px; display: flex; gap: 10px;
  }
  .vinheta-dot {
    width: 12px; height: 12px; border-radius: 999px; background: #F0B627;
    animation: dotBounce 1.3s ease-in-out infinite;
  }
  .vinheta-dot:nth-child(2) { animation-delay: 0.2s; background: #00A878; }
  .vinheta-dot:nth-child(3) { animation-delay: 0.4s; background: #E11D25; }
  @keyframes dotBounce {
    0%, 80%, 100% { transform: scale(0.75); opacity: 0.45; }
    40% { transform: scale(1.25); opacity: 1; }
  }
  #video-local-player {
    position: absolute; inset: 0; width: 100%; height: 100%;
    object-fit: cover; opacity: 0.55; display: none; z-index: 1;
  }

  /* PALCO DO PÓDIO OFICIAL */
  #podio-stage {
    position: relative; flex: 1; display: none; padding: clamp(14px, 2.2vw, 32px);
    background: linear-gradient(180deg, #E2E8F0 0%, #F8FAFC 100%);
    align-items: center; justify-content: center;
  }
  #podio-stage.ativo { display: flex; }
  .podio-card {
    position: relative; width: 100%; max-width: 1240px; height: 100%; max-height: 820px;
    border-radius: 24px; overflow: hidden; border: 1px solid #CBD5E1;
    background: linear-gradient(180deg, #FFFFFF 0%, #F9FBFD 55%, #EEF3F7 100%);
    box-shadow: 0 24px 60px rgba(15,23,42,0.16);
    display: flex; flex-direction: column; justify-content: space-between;
  }
  .bg-diagonal {
    position: absolute; inset: -40px; opacity: 0.4; pointer-events: none;
    background-image: repeating-linear-gradient(-24deg, rgba(148,163,184,0.14) 0 2px, transparent 2px 34px);
  }
  .canto-top-dir {
    position: absolute; top: 0; right: 0; width: 220px; height: 84px; overflow: hidden; z-index: 20; pointer-events: none;
  }
  .faixa-v {
    position: absolute; top: -8px; right: 64px; width: 48px; height: 110px;
    background: linear-gradient(180deg, #084E2B, #0B6B3A); transform: skewX(-34deg);
  }
  .faixa-r {
    position: absolute; top: -8px; right: 12px; width: 40px; height: 110px;
    background: linear-gradient(180deg, #D41720, #9E0B0F); transform: skewX(-34deg);
  }
  .canto-bot-dir {
    position: absolute; bottom: 0; right: 0; width: 260px; height: 140px; overflow: hidden; z-index: 0; pointer-events: none;
  }
  .tri-v {
    position: absolute; inset: 0; background: linear-gradient(45deg, #084E2B, #0E8045);
    clip-path: polygon(100% 35%, 25% 100%, 100% 100%);
  }
  .tri-r {
    position: absolute; bottom: 44px; right: 0; inset-inline: 0; height: 100%;
    background: linear-gradient(45deg, #B9121B, #E11D25);
    clip-path: polygon(100% 25%, 30% 100%, 56% 100%, 100% 54%);
  }
  .podio-header {
    position: relative; z-index: 15; background: rgba(255,255,255,0.95);
    border-bottom: 1px solid rgba(226,232,240,0.9);
    padding: 12px 140px 12px 24px; display: flex; flex-wrap: wrap; align-items: center; gap: 16px;
  }
  .pilula-podio {
    display: inline-flex; align-items: center; gap: 8px; padding: 7px 20px;
    border-radius: 6px 999px 999px 6px;
    background: linear-gradient(90deg, #A50B12, #CC141D, #E11D25);
    color: #fff; font-weight: 900; font-style: italic; font-size: clamp(13px, 1.3vw, 18px);
    transform: skewX(-12deg);
  }
  .pilula-podio > span { transform: skewX(12deg); display: inline-flex; align-items: center; gap: 8px; }
  .header-sub {
    font-weight: 800; font-style: italic; text-transform: uppercase;
    color: #084E2B; font-size: clamp(13px, 1.4vw, 20px);
  }
  .titulo-central-wrap {
    position: relative; z-index: 10; padding: 18px 32px 6px;
    display: flex; align-items: center; justify-content: center; gap: 20px;
  }
  .linhas-lat { display: flex; flex-direction: column; gap: 5px; flex: 1; max-width: 160px; }
  .linhas-lat span:first-child { height: 3.5px; border-radius: 99px; background: linear-gradient(90deg, transparent, #C81219); }
  .linhas-lat span:last-child { height: 3px; border-radius: 99px; background: linear-gradient(90deg, transparent, #08592E); }
  .linhas-lat.dir span:first-child { background: linear-gradient(270deg, transparent, #C81219); }
  .linhas-lat.dir span:last-child { background: linear-gradient(270deg, transparent, #08592E); }
  .titulo-central {
    font-size: clamp(24px, 4.2vw, 52px); font-weight: 900; font-style: italic;
    text-transform: uppercase; color: #084E2B; text-align: center; line-height: 1.02;
  }

  /* DEGRAUS */
  .degraus-wrap {
    position: relative; z-index: 10; flex: 1; display: flex; align-items: flex-end; justify-content: center;
    padding: 12px 32px 20px; max-width: 1080px; width: 100%; margin: 0 auto;
  }
  .degrau {
    display: flex; flex-direction: column; align-items: center; justify-content: flex-end; min-width: 0; flex: 1;
    transition: transform 0.65s cubic-bezier(0.22,1,0.36,1), opacity 0.55s ease;
  }
  .degrau.ouro { flex: 1.18; z-index: 20; margin: 0 -8px; }
  .medalha-box {
    position: relative; z-index: 20; display: flex; align-items: center; justify-content: center;
    transition: transform 0.7s cubic-bezier(0.34,1.56,0.64,1), opacity 0.5s ease;
  }
  .degrau.ouro .medalha-box { width: clamp(130px, 16vw, 210px); height: clamp(130px, 16vw, 210px); margin-bottom: -24px; }
  .degrau.prata .medalha-box { width: clamp(104px, 12.5vw, 165px); height: clamp(104px, 12.5vw, 165px); margin-bottom: -20px; }
  .degrau.bronze .medalha-box { width: clamp(92px, 11vw, 148px); height: clamp(92px, 11vw, 148px); margin-bottom: -18px; }
  .misterio-badge {
    width: 66%; height: 66%; border-radius: 999px;
    border: 4px dashed #CBD5E1; background: linear-gradient(135deg, #F8FAFC, #E2E8F0);
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    color: #94A3B8; font-weight: 900; font-style: italic;
    animation: pulseBadge 1.8s ease-in-out infinite;
  }
  .misterio-badge strong { font-size: clamp(28px, 3.6vw, 48px); line-height: 1; }
  .misterio-badge span { font-size: 11px; letter-spacing: 0.14em; }
  @keyframes pulseBadge { 0%, 100% { transform: scale(0.95); opacity: 0.75; } 50% { transform: scale(1.03); opacity: 1; } }

  .degrau-bloco { width: 100%; position: relative; z-index: 10; }
  .degrau-tampo {
    height: 14px; margin: 0 10px; clip-path: polygon(6% 0%, 94% 0%, 100% 100%, 0% 100%);
  }
  .degrau.ouro .degrau-tampo, .degrau.bronze .degrau-tampo { background: linear-gradient(180deg, #EC2B33, #B9121B); }
  .degrau.prata .degrau-tampo { background: linear-gradient(180deg, #179652, #085E31); }

  .degrau-corpo {
    background: linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 60%, #E9EEF3 100%);
    border-inline: 1px solid #CBD5E1; padding: 12px 14px;
    display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  }
  .degrau.ouro .degrau-corpo { min-height: 116px; }
  .degrau.prata .degrau-corpo { min-height: 88px; }
  .degrau.bronze .degrau-corpo { min-height: 74px; }

  .degrau-nome {
    font-weight: 900; font-style: italic; color: #084E2B; line-height: 1.15;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .degrau.ouro .degrau-nome { font-size: clamp(15px, 1.8vw, 24px); }
  .degrau.prata .degrau-nome, .degrau.bronze .degrau-nome { font-size: clamp(13px, 1.4vw, 19px); }
  .degrau-escola {
    margin-top: 4px; font-style: italic; font-weight: 700; color: #334155;
    font-size: clamp(11px, 1.15vw, 15px); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .degrau.oculto .degrau-nome { color: #94A3B8; letter-spacing: 0.14em; }
  .degrau.oculto .degrau-escola { color: #94A3B8; text-transform: uppercase; font-size: 11px; }
  .degrau.recem-revelado .medalha-box { animation: popReveal 680ms cubic-bezier(0.34,1.56,0.64,1); }
  @keyframes popReveal {
    0% { transform: scale(0.4) translateY(30px); opacity: 0; }
    100% { transform: scale(1) translateY(0); opacity: 1; }
  }

  .degrau-rodape {
    color: #fff; padding: 8px 16px; border-radius: 0 0 4px 4px;
    display: flex; align-items: center; justify-content: center; gap: 12px;
    font-weight: 900; font-style: italic; letter-spacing: 0.08em; text-transform: uppercase;
    box-shadow: 0 10px 24px rgba(15,23,42,0.22);
  }
  .degrau.ouro .degrau-rodape { background: linear-gradient(180deg, #D91720, #C1121A, #8F0A10); font-size: clamp(16px, 1.7vw, 22px); }
  .degrau.prata .degrau-rodape, .degrau.bronze .degrau-rodape { background: linear-gradient(180deg, #0C703C, #08592E, #053D1F); font-size: clamp(13px, 1.4vw, 18px); }
  .degrau-rodape span.linha { height: 1px; flex: 1; background: rgba(255,255,255,0.45); }

  /* BARRA DE CONTROLES DO APRESENTADOR */
  #hud {
    position: fixed; bottom: 14px; left: 50%; transform: translateX(-50%); z-index: 90;
    display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: center;
    padding: 8px 14px; border-radius: 999px;
    background: rgba(15, 23, 42, 0.88); backdrop-filter: blur(10px);
    border: 1px solid rgba(255,255,255,0.16); color: #fff; font-size: 12px;
    transition: opacity 0.3s ease;
  }
  #hud.oculto { opacity: 0; pointer-events: none; }
  .btn-hud {
    border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.1);
    color: #fff; padding: 6px 12px; border-radius: 999px; font-weight: 700; cursor: pointer;
    font-size: 12px; transition: background 0.15s;
  }
  .btn-hud:hover { background: rgba(255,255,255,0.22); }
  .btn-hud.primario { background: #00A878; border-color: #00A878; }
  .btn-hud.primario:hover { background: #087A5B; }
  .hud-info { padding: 0 8px; font-weight: 700; color: #CBD5E1; white-space: nowrap; }
</style>
</head>
<body>
<div id="app">
  <canvas id="confetti-canvas"></canvas>

  <div id="whoosh-overlay">
    <div class="whoosh-r1"></div>
    <div class="whoosh-r2"></div>
    <div class="whoosh-badge">
      <h2 id="whoosh-titulo">${siglaEvento}</h2>
      <p>CERIMÔNIA OFICIAL DE PREMIAÇÃO</p>
    </div>
  </div>

  <section id="vinheta-stage" class="ativo">
    <video id="video-local-player" autoplay loop muted playsinline></video>
    <div class="vinheta-ribbons"></div>
    <div class="vinheta-halo">
      <svg viewBox="0 0 120 120" width="66%" height="66%" aria-hidden="true">
        <defs>
          <linearGradient id="tr-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFF3B0"/>
            <stop offset="50%" stop-color="#F0B627"/>
            <stop offset="100%" stop-color="#9A6305"/>
          </linearGradient>
        </defs>
        <path d="M34 24h52v22c0 16-11 28-26 28S34 62 34 46V24z" fill="url(#tr-g)"/>
        <path d="M34 30H20c0 14 7 22 14 23M86 30h14c0 14-7 22-14 23" fill="none" stroke="#F0B627" stroke-width="6" stroke-linecap="round"/>
        <rect x="54" y="72" width="12" height="18" fill="url(#tr-g)"/>
        <rect x="38" y="90" width="44" height="10" rx="3" fill="url(#tr-g)"/>
      </svg>
    </div>
    <div class="vinheta-tag" id="vinheta-tag">${siglaEvento} • ${nomeCidade}</div>
    <h1 class="vinheta-titulo" id="vinheta-titulo">Cerimônia Oficial de Premiação</h1>
    <p class="vinheta-sub" id="vinheta-sub">Aguardando a próxima chamada ao pódio...</p>
    <div class="vinheta-loader">
      <span class="vinheta-dot"></span><span class="vinheta-dot"></span><span class="vinheta-dot"></span>
    </div>
  </section>

  <section id="podio-stage">
    <article class="podio-card">
      <div class="bg-diagonal"></div>
      <div class="canto-top-dir"><div class="faixa-v"></div><div class="faixa-r"></div></div>
      <div class="canto-bot-dir"><div class="tri-v"></div><div class="tri-r"></div></div>
      <header class="podio-header">
        <div class="pilula-podio"><span>🏆 PÓDIO OFICIAL</span></div>
        <div class="header-sub" id="podio-header-sub">MODALIDADE</div>
      </header>
      <div class="titulo-central-wrap">
        <div class="linhas-lat"><span></span><span></span></div>
        <h2 class="titulo-central" id="podio-titulo-central">PROVA</h2>
        <div class="linhas-lat dir"><span></span><span></span></div>
      </div>
      <div class="degraus-wrap" id="degraus-wrap"></div>
    </article>
  </section>

  <div id="hud">
    <button class="btn-hud" onclick="anterior()" title="Seta Esquerda">◀ Anterior</button>
    <button class="btn-hud primario" onclick="proximo()" title="Seta Direita ou Espaço">Próximo Passo ▶</button>
    <span class="hud-info" id="hud-status">Vinheta</span>
    <button class="btn-hud" id="btn-auto" onclick="toggleAuto()">Auto: OFF</button>
    <button class="btn-hud" onclick="toggleTelaCheia()">Tela Cheia (F)</button>
    <label class="btn-hud" title="Opcional: carregar um MP4 do seu computador para rodar de fundo nas vinhetas">
      Vídeo Fundo
      <input type="file" accept="video/*" style="display:none" onchange="carregarVideoLocal(this)" />
    </label>
    <button class="btn-hud" onclick="toggleHud()" title="Tecla H para mostrar/ocultar">Ocultar (H)</button>
  </div>
</div>

<script id="dados-cerimonia" type="application/json">${payloadSeguro}</script>
<script>
(function() {
  const DATA = JSON.parse(document.getElementById('dados-cerimonia').textContent);
  const PODIOS = DATA.podios || [];
  const CENAS = [];
  PODIOS.forEach((p, idx) => {
    CENAS.push({ etapa: 'VINHETA', podioIdx: idx });
    CENAS.push({ etapa: 'MISTERIO', podioIdx: idx });
    if (p.bronze && (p.bronze.atletaNome || p.bronze.escolaNome || p.bronze.escolaSigla)) {
      CENAS.push({ etapa: 'BRONZE', podioIdx: idx });
    }
    if (p.prata && (p.prata.atletaNome || p.prata.escolaNome || p.prata.escolaSigla)) {
      CENAS.push({ etapa: 'PRATA', podioIdx: idx });
    }
    CENAS.push({ etapa: 'OURO', podioIdx: idx });
  });
  if (PODIOS.length > 0) {
    CENAS.push({ etapa: 'VINHETA', podioIdx: PODIOS.length - 1, encerramento: true });
  }

  let idxCena = 0;
  let autoTimer = null;
  let autoAtivo = false;
  let lastEtapa = '';
  let whooshLock = false;

  function fmtProva(prova, modNome) {
    const raw = (prova || '').trim();
    if (!raw) return (modNome || 'PÓDIO OFICIAL').toUpperCase();
    const m = raw.toLowerCase().match(/^(\\d+)\\s*m(?:etros)?(?:\\s+rasos)?$/i);
    if (m) return m[1] + ' METROS';
    if (raw.toLowerCase() === 'salto') return 'SALTO EM DISTÂNCIA';
    return raw.toUpperCase();
  }

  function escHtml(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function svgMedalha(pos) {
    const pal = pos === 1
      ? { rl:'#FFF6BF', rm:'#F3BE33', rd:'#9A6305', fl:'#FFE98A', fm:'#F0B627', fd:'#B37409', ir:'#C4810A', ll:'#FFE885', ld:'#9E6604', tf:'#FFF8D6', ts:'#8F5A03' }
      : pos === 2
      ? { rl:'#FFFFFF', rm:'#D4DBE4', rd:'#6A7585', fl:'#F8FAFC', fm:'#CBD4DF', fd:'#8793A3', ir:'#7E8A9A', ll:'#F1F5F9', ld:'#64748B', tf:'#334155', ts:'#E2E8F0' }
      : { rl:'#FFE0C2', rm:'#D88246', rd:'#6F310C', fl:'#F5BA8C', fm:'#CA753B', fd:'#8A4215', ir:'#7A370F', ll:'#F0AF7D', ld:'#6E320E', tf:'#3B1704', ts:'#F2B88A' };
    const id = 'm' + pos + '_' + Math.random().toString(36).slice(2,7);
    const label = pos + 'º';
    const angs = [-62, -45, -28, -11, 6, 23, 40, 57];
    let folhas = '';
    angs.forEach((a, i) => {
      const t = i / (angs.length - 1);
      const cxL = (86 - Math.sin(t * 1.95) * 48).toFixed(1);
      const cxR = (134 + Math.sin(t * 1.95) * 48).toFixed(1);
      const cy = (176 - t * 120).toFixed(1);
      folhas += '<g transform="translate(' + cxL + ',' + cy + ') rotate(' + (a - 32) + ')"><ellipse cx="-8" cy="-3" rx="11" ry="4.8"/><ellipse cx="4" cy="-9" rx="9.5" ry="4.2" transform="rotate(32)"/></g>';
      folhas += '<g transform="translate(' + cxR + ',' + cy + ') rotate(' + (32 - a) + ')"><ellipse cx="8" cy="-3" rx="11" ry="4.8"/><ellipse cx="-4" cy="-9" rx="9.5" ry="4.2" transform="rotate(-32)"/></g>';
    });
    return '<svg viewBox="0 0 220 205" style="width:100%;height:100%;filter:drop-shadow(0 8px 14px rgba(15,23,42,0.24))">'
      + '<defs>'
      + '<linearGradient id="rl-' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#9A0B11"/><stop offset="50%" stop-color="#E11D25"/><stop offset="100%" stop-color="#80070B"/></linearGradient>'
      + '<linearGradient id="rr-' + id + '" x1="1" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#C81219"/><stop offset="50%" stop-color="#F02E36"/><stop offset="100%" stop-color="#7A070B"/></linearGradient>'
      + '<linearGradient id="rim-' + id + '" x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0%" stop-color="' + pal.rl + '"/><stop offset="50%" stop-color="' + pal.rm + '"/><stop offset="100%" stop-color="' + pal.rd + '"/></linearGradient>'
      + '<radialGradient id="face-' + id + '" cx="0.38" cy="0.32" r="0.72"><stop offset="0%" stop-color="' + pal.fl + '"/><stop offset="58%" stop-color="' + pal.fm + '"/><stop offset="100%" stop-color="' + pal.fd + '"/></radialGradient>'
      + '<linearGradient id="la-' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + pal.ll + '"/><stop offset="100%" stop-color="' + pal.ld + '"/></linearGradient>'
      + '</defs>'
      + '<polygon points="64,6 97,6 112,52 91,54" fill="url(#rl-' + id + ')"/>'
      + '<polygon points="156,6 123,6 108,52 129,54" fill="url(#rr-' + id + ')"/>'
      + '<rect x="97" y="42" width="26" height="14" rx="4" fill="url(#rim-' + id + ')" stroke="' + pal.rd + '" stroke-width="1.5"/>'
      + '<g fill="url(#la-' + id + ')" stroke="' + pal.ld + '" stroke-width="0.6">'
      + '<path d="M102 184C54 176 28 136 36 82c2-14 7-26 15-37" fill="none" stroke="url(#la-' + id + ')" stroke-width="3.2" stroke-linecap="round"/>'
      + '<path d="M118 184c48-8 74-48 66-102-2-14-7-26-15-37" fill="none" stroke="url(#la-' + id + ')" stroke-width="3.2" stroke-linecap="round"/>'
      + folhas + '</g>'
      + '<circle cx="110" cy="118" r="58" fill="url(#rim-' + id + ')" stroke="' + pal.rd + '" stroke-width="1.5"/>'
      + '<circle cx="110" cy="118" r="50.5" fill="url(#face-' + id + ')" stroke="' + pal.ir + '" stroke-width="2"/>'
      + '<circle cx="110" cy="118" r="46" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.1"/>'
      + '<text x="110" y="138" text-anchor="middle" font-weight="900" font-size="54" fill="' + pal.tf + '" stroke="' + pal.ts + '" stroke-width="2.2" paint-order="stroke">' + label + '</text>'
      + '</svg>';
  }

  function renderDegrauHtml(item, pos, revelado, recem) {
    const clsPos = pos === 1 ? 'ouro' : pos === 2 ? 'prata' : 'bronze';
    const labelMed = pos === 1 ? 'OURO' : pos === 2 ? 'PRATA' : 'BRONZE';
    const nome = !revelado ? '???' : (item ? ((item.atletaNome || '').trim() || item.escolaNome || item.escolaSigla).toUpperCase() : 'A DEFINIR');
    const esc = !revelado
      ? pos + 'º LUGAR • EM SUSPENSE'
      : (item ? ((item.atletaNome || '').trim() ? (item.escolaSigla || item.escolaNome) : (item.escolaSigla !== item.escolaNome ? item.escolaNome : '')) : 'Pódio Oficial');
    const medalHtml = revelado
      ? svgMedalha(pos)
      : '<div class="misterio-badge"><strong>?</strong><span>' + pos + 'º LUGAR</span></div>';

    return '<div class="degrau ' + clsPos + (revelado ? '' : ' oculto') + (recem ? ' recem-revelado' : '') + '">'
      + '<div class="medalha-box">' + medalHtml + '</div>'
      + '<div class="degrau-bloco">'
      + '<div class="degrau-tampo"></div>'
      + '<div class="degrau-corpo">'
      + '<div class="degrau-nome">' + escHtml(nome) + '</div>'
      + (esc ? '<div class="degrau-escola">' + escHtml(esc) + '</div>' : '')
      + '</div>'
      + '<div class="degrau-rodape"><span class="linha"></span><span>' + labelMed + '</span><span class="linha"></span></div>'
      + '</div></div>';
  }

  // Confete offline em Canvas puro
  const canvas = document.getElementById('confetti-canvas');
  const ctx = canvas.getContext('2d');
  let particulas = [];
  function resizeCanvas() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function dispararConfete() {
    const cores = ['#F0B627', '#00A878', '#E11D25', '#FFFFFF', '#FDE047'];
    for (let i = 0; i < 160; i++) {
      particulas.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 7,
        vy: 3 + Math.random() * 6,
        w: 6 + Math.random() * 8,
        h: 8 + Math.random() * 10,
        cor: cores[i % cores.length],
        rot: Math.random() * 360,
        vrot: (Math.random() - 0.5) * 12,
      });
    }
  }
  function animarConfete() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particulas = particulas.filter((p) => p.y < canvas.height + 40);
    particulas.forEach((p) => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.rot += p.vrot;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * Math.PI / 180);
      ctx.fillStyle = p.cor; ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h);
      ctx.restore();
    });
    requestAnimationFrame(animarConfete);
  }
  animarConfete();

  function dispararWhoosh(callbackTroca) {
    if (whooshLock) return;
    whooshLock = true;
    const w = document.getElementById('whoosh-overlay');
    w.classList.remove('ativo');
    void w.offsetWidth;
    w.classList.add('ativo');
    setTimeout(() => { callbackTroca(); }, 340);
    setTimeout(() => { w.classList.remove('ativo'); whooshLock = false; }, 820);
  }

  function render() {
    const hudStatus = document.getElementById('hud-status');
    const vStage = document.getElementById('vinheta-stage');
    const pStage = document.getElementById('podio-stage');
    if (CENAS.length === 0) {
      vStage.classList.add('ativo'); pStage.classList.remove('ativo');
      document.getElementById('vinheta-sub').textContent = 'Nenhum pódio selecionado para esta apresentação.';
      hudStatus.textContent = '0 pódios';
      return;
    }
    const cena = CENAS[idxCena];
    const p = PODIOS[cena.podioIdx];

    if (cena.etapa === 'VINHETA') {
      vStage.classList.add('ativo'); pStage.classList.remove('ativo');
      document.getElementById('vinheta-titulo').textContent = cena.encerramento
        ? 'Parabéns a Todos os Medalhistas!'
        : 'Cerimônia Oficial de Premiação';
      document.getElementById('vinheta-sub').textContent = cena.encerramento
        ? DATA.nomeEvento + ' • Encerramento da Premiação'
        : 'Aguardando a próxima chamada ao pódio (' + (cena.podioIdx + 1) + ' de ' + PODIOS.length + ')...';
      hudStatus.textContent = (cena.encerramento ? 'Encerramento' : 'Vinheta • Próximo Pódio #' + (cena.podioIdx + 1));
    } else {
      vStage.classList.remove('ativo'); pStage.classList.add('ativo');
      const naipe = p.sexo === 'FEMININO' ? '(F)' : '(M)';
      const cat = (p.categoria || '').replace(/_/g, '-').toUpperCase();
      document.getElementById('podio-header-sub').textContent = [p.modalidadeNome.toUpperCase(), cat + ' ' + naipe, p.prova ? p.prova.toUpperCase() : ''].filter(Boolean).join(' • ');
      document.getElementById('podio-titulo-central').textContent = fmtProva(p.prova, p.modalidadeNome);

      const revBronze = cena.etapa === 'BRONZE' || cena.etapa === 'PRATA' || cena.etapa === 'OURO';
      const revPrata = cena.etapa === 'PRATA' || cena.etapa === 'OURO';
      const revOuro = cena.etapa === 'OURO';

      document.getElementById('degraus-wrap').innerHTML =
        renderDegrauHtml(p.prata, 2, revPrata, cena.etapa === 'PRATA')
        + renderDegrauHtml(p.ouro, 1, revOuro, cena.etapa === 'OURO')
        + renderDegrauHtml(p.bronze, 3, revBronze, cena.etapa === 'BRONZE');

      const labelEtapa = cena.etapa === 'MISTERIO' ? 'Mistério' : cena.etapa === 'BRONZE' ? '3º Bronze' : cena.etapa === 'PRATA' ? '2º Prata' : '1º Ouro!';
      hudStatus.textContent = 'Pódio ' + (cena.podioIdx + 1) + '/' + PODIOS.length + ' • ' + labelEtapa;
      if (cena.etapa === 'OURO' && lastEtapa !== 'OURO-' + cena.podioIdx) {
        dispararConfete();
      }
    }
    lastEtapa = cena.etapa + '-' + cena.podioIdx;
  }

  window.proximo = function() {
    if (CENAS.length === 0 || idxCena >= CENAS.length - 1) return;
    const atual = CENAS[idxCena];
    const prox = CENAS[idxCena + 1];
    if (atual.etapa === 'VINHETA' || prox.etapa === 'VINHETA') {
      dispararWhoosh(() => { idxCena++; render(); });
    } else {
      idxCena++; render();
    }
  };
  window.anterior = function() {
    if (CENAS.length === 0 || idxCena <= 0) return;
    idxCena--; render();
  };
  window.toggleAuto = function() {
    autoAtivo = !autoAtivo;
    document.getElementById('btn-auto').textContent = 'Auto: ' + (autoAtivo ? 'ON' : 'OFF');
    clearInterval(autoTimer);
    if (autoAtivo) {
      autoTimer = setInterval(() => {
        if (idxCena >= CENAS.length - 1) { toggleAuto(); return; }
        window.proximo();
      }, 4200);
    }
  };
  window.toggleTelaCheia = function() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen().catch(() => {});
  };
  window.toggleHud = function() {
    document.getElementById('hud').classList.toggle('oculto');
  };
  window.carregarVideoLocal = function(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const vid = document.getElementById('video-local-player');
    vid.src = URL.createObjectURL(file);
    vid.style.display = 'block';
    vid.play().catch(() => {});
  };

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); window.proximo(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); window.anterior(); }
    else if (e.key === 'f' || e.key === 'F') { window.toggleTelaCheia(); }
    else if (e.key === 'h' || e.key === 'H') { window.toggleHud(); }
  });

  render();
})();
</script>
</body>
</html>`;

  if (typeof window === 'undefined') return;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `premiacao-podios-${siglaEvento.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
