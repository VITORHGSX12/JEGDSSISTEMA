import { ChaveamentoEventoItem, PartidaEventoItem } from '@/types/eventos';
import {
  ByeEntradaFase,
  EstruturaXadrez,
  FaseAtletismo,
  GrupoChaveamento,
  ORDEM_FASES_MATA_MATA,
  ProvaAtletismoBalizamento,
  analisarByesMataMata,
  calcularClassificacaoXadrez,
  formatarPlacarComPenaltis,
  ordenarFasesPorArvoreMataMata,
} from '@/lib/chaveamento-service';
import { FASES_LABEL, formatarDataBR } from '@/lib/eventos-service';
import { criarDocumentoA4, abrirPdfNovaGuia } from './pdf-types';

const FORMATO_LABEL: Record<string, string> = {
  GRUPOS_MATA_MATA: 'Grupos (Berger) + Mata-Mata Oficial (CBDE/JEBs)',
  MATA_MATA: 'Eliminatória Simples / Mata-Mata Direto (CBDE)',
  BERGER_UNICO: 'Grupo Único — Tabela de Berger (Todos contra Todos)',
  FINAL_DIRETA: 'Final Direta (2 participantes)',
  BALIZAMENTO_ATLETISMO: 'Mata-Mata Olímpico em Raias — 5 atletas por bateria (CBAt/JEGDS)',
  SUICO_XADREZ: 'Torneio de Xadrez — Sistema Suíço / Berger (FIDE/CBX)',
  GRUPOS_TENIS_MESA: 'Tênis de Mesa — Grupos + Mata-Mata (CBTM/ITTF)',
};

export function gerarPdfChaveamentoOficial(
  chaveamento: ChaveamentoEventoItem,
  partidas: PartidaEventoItem[]
): void {
  const doc = criarDocumentoA4();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  let y = 14;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      y = 16;
    }
  };

  // Cabeçalho Oficial
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(margin, y, pageWidth - margin * 2, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('JEGDS 2026 — TABELA OFICIAL DE JOGOS & CHAVEAMENTO', margin + 5, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `${chaveamento.modalidadeNome.toUpperCase()} • ${chaveamento.categoria} • ${chaveamento.sexo}`,
    margin + 5,
    y + 14
  );
  doc.setFontSize(7.5);
  doc.setTextColor(167, 243, 208); // emerald-200
  doc.text(
    FORMATO_LABEL[chaveamento.formato] || chaveamento.formato,
    margin + 5,
    y + 19
  );
  y += 26;

  // Selo de Auditoria do Congresso Técnico
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 13, 2, 2, 'FD');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(`SELO DE AUDITORIA: ${chaveamento.status}`, margin + 4, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  const emitidoEm = new Date(chaveamento.createdAt).toLocaleString('pt-BR');
  doc.text(
    `Semente (Seed): ${chaveamento.seed}   |   Operador: ${chaveamento.criadoPor}   |   Gerado em: ${emitidoEm}`,
    margin + 4,
    y + 10
  );
  y += 18;

  let estrutura: any = null;
  try {
    estrutura = chaveamento.estruturaJson ? JSON.parse(chaveamento.estruturaJson) : null;
  } catch {
    estrutura = null;
  }

  // ---- MODO 1: ATLETISMO (BALIZAMENTO OLÍMPICO POR PROVA / FASE / BATERIA / RAIA) ----
  if (chaveamento.formato === 'BALIZAMENTO_ATLETISMO' && Array.isArray(estrutura?.provas)) {
    const provas: ProvaAtletismoBalizamento[] = estrutura.provas;
    for (const pr of provas) {
      ensureSpace(22);
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(167, 243, 208);
      doc.rect(margin, y, pageWidth - margin * 2, 7, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(6, 95, 70);
      doc.text(`PROVA: ${pr.prova.toUpperCase()}`, margin + 3, y + 5);
      y += 9;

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

      for (const fase of fases) {
        ensureSpace(14);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(11, 79, 53);
        const regraFase =
          fase.tipo === 'ELIMINATORIA'
            ? fase.vagasPorTempo && fase.vagasPorTempo > 0
              ? ` (Passam por colocação + ${fase.vagasPorTempo} por melhor marca)`
              : ' (Regra proporcional: 5 raias, passam 3)'
            : '';
        doc.text(`${fase.numero}ª FASE: ${fase.nome.toUpperCase()}${regraFase}`, margin, y + 4);
        y += 6;

        for (const serie of fase.series) {
          ensureSpace(16);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(51, 65, 85);
          const subVagas =
            fase.tipo === 'ELIMINATORIA' && serie.vagasDiretas
              ? ` — Passam ${serie.vagasDiretas} direto(s)`
              : '';
          doc.text(`${serie.nome}${subVagas}`, margin, y + 4);
          y += 6;

          // Cabeçalho da tabela de raias
          doc.setFillColor(241, 245, 249);
          doc.rect(margin, y, pageWidth - margin * 2, 6, 'F');
          doc.setFontSize(7.5);
          doc.setTextColor(30, 41, 59);
          doc.text(pr.provaEmRaias === false ? 'ORD.' : 'RAIA', margin + 2, y + 4.2);
          doc.text('ATLETA', margin + 15, y + 4.2);
          doc.text('ESCOLA REPRESENTADA', margin + 88, y + 4.2);
          doc.text('MARCA / TEMPO', margin + 138, y + 4.2);
          doc.text('POS.', margin + 168, y + 4.2);
          y += 6;

          doc.setFont('helvetica', 'normal');
          for (const r of serie.raias) {
            ensureSpace(7);
            doc.setDrawColor(226, 232, 240);
            doc.line(margin, y + 6, pageWidth - margin, y + 6);
            doc.text(String(r.raia), margin + 4, y + 4.2);
            doc.text(r.atletaNome.slice(0, 38), margin + 15, y + 4.2);
            doc.text((r.escolaNome || r.escolaSigla).slice(0, 26), margin + 88, y + 4.2);
            doc.text(r.marca || '__________', margin + 138, y + 4.2);
            const posTxt = r.posicao
              ? `${r.posicao}º${r.classificado ? ` (${r.tipoClassificacao || 'Q'})` : ''}`
              : r.classificado
              ? `(${r.tipoClassificacao || 'Q'})`
              : '____';
            doc.text(posTxt, margin + 168, y + 4.2);
            y += 6;
          }
          y += 4;
        }
      }

      // Espaço dedicado na ficha de pista para registrar os finalistas e pódio (1º, 2º, 3º)
      const jaTemFinal = fases.some((f) => f.tipo === 'FINAL');
      if (!jaTemFinal || !pr.finalizada) {
        ensureSpace(26);
        doc.setFillColor(255, 251, 235);
        doc.setDrawColor(252, 211, 77);
        doc.roundedRect(margin, y, pageWidth - margin * 2, 22, 1.5, 1.5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(146, 64, 14);
        doc.text(
          !jaTemFinal
            ? 'FICHA DE PISTA — FINALISTAS CLASSIFICADOS & PÓDIO DA PROVA:'
            : 'FICHA DE PISTA — RESULTADO FINAL & PÓDIO OFICIAL:',
          margin + 3,
          y + 5
        );
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);
        doc.setTextColor(51, 65, 85);
        if (!jaTemFinal) {
          doc.text(
            'Finalistas: (1) ______________________ (2) ______________________ (3) ______________________ (4) ______________________ (5) ______________________',
            margin + 3,
            y + 11.5
          );
        } else {
          doc.text(
            `Finalistas definidos: ${fases[fases.length - 1].series
              .flatMap((s) => s.raias.map((r) => `R${r.raia} ${r.atletaNome.split(' ')[0]} (${r.escolaSigla})`))
              .join('  •  ')}`.slice(0, 125),
            margin + 3,
            y + 11.5
          );
        }
        doc.setFont('helvetica', 'bold');
        doc.text(
          'PÓDIO:   1º (Ouro): _____________________________   |   2º (Prata): _____________________________   |   3º (Bronze): _____________________________',
          margin + 3,
          y + 18
        );
        y += 26;
      }
    }
  }
  // ---- MODO 2: XADREZ (SUÍÇO / BERGER + BUCHHOLZ) ----
  else if (chaveamento.formato === 'SUICO_XADREZ' && estrutura?.rodadas) {
    const estXadrez: EstruturaXadrez = estrutura;
    const classif = calcularClassificacaoXadrez(estXadrez);

    for (const rod of estXadrez.rodadas) {
      ensureSpace(18);
      doc.setFillColor(236, 253, 245);
      doc.rect(margin, y, pageWidth - margin * 2, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(6, 95, 70);
      doc.text(`${rod.numero}ª RODADA (${estXadrez.sistema})`, margin + 3, y + 5);
      y += 8;

      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y, pageWidth - margin * 2, 6, 'F');
      doc.setFontSize(7.5);
      doc.setTextColor(30, 41, 59);
      doc.text('MESA', margin + 2, y + 4.2);
      doc.text('BRANCAS', margin + 16, y + 4.2);
      doc.text('PRETAS', margin + 96, y + 4.2);
      doc.text('RESULTADO', margin + 160, y + 4.2);
      y += 6;

      doc.setFont('helvetica', 'normal');
      for (const m of rod.mesas) {
        ensureSpace(7);
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, y + 6, pageWidth - margin, y + 6);
        doc.text(String(m.mesa), margin + 4, y + 4.2);
        doc.text(`${m.brancasNome.slice(0, 28)} (${m.brancasSigla})`, margin + 16, y + 4.2);
        doc.text(
          m.pretasId === 'BYE' ? 'BYE (1 pt)' : `${m.pretasNome.slice(0, 28)} (${m.pretasSigla})`,
          margin + 96,
          y + 4.2
        );
        doc.text(m.resultado === 'PENDENTE' ? '____' : m.resultado, margin + 162, y + 4.2);
        y += 6;
      }
      y += 4;
    }

    // Classificação Xadrez com Buchholz
    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('CLASSIFICAÇÃO PARCIAL / FINAL (CRITÉRIO FIDE: PONTOS → BUCHHOLZ)', margin, y + 4);
    y += 7;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, pageWidth - margin * 2, 6, 'F');
    doc.setFontSize(7.5);
    doc.text('#', margin + 2, y + 4.2);
    doc.text('ENXADRISTA', margin + 12, y + 4.2);
    doc.text('ESCOLA', margin + 95, y + 4.2);
    doc.text('J', margin + 135, y + 4.2);
    doc.text('PTS', margin + 148, y + 4.2);
    doc.text('BUCHHOLZ', margin + 163, y + 4.2);
    y += 6;

    doc.setFont('helvetica', 'normal');
    classif.forEach((c, idx) => {
      ensureSpace(7);
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 6, pageWidth - margin, y + 6);
      doc.text(`${idx + 1}º`, margin + 2, y + 4.2);
      doc.text(c.nome.slice(0, 38), margin + 12, y + 4.2);
      doc.text(c.sigla.slice(0, 20), margin + 95, y + 4.2);
      doc.text(String(c.jogos), margin + 135, y + 4.2);
      doc.setFont('helvetica', 'bold');
      doc.text(c.pontos.toFixed(1), margin + 148, y + 4.2);
      doc.setFont('helvetica', 'normal');
      doc.text(c.buchholz.toFixed(1), margin + 165, y + 4.2);
      y += 6;
    });
  }
  // ---- MODO 3: COLETIVAS, XADREZ MATA-MATA & TÊNIS DE MESA (CONFRONTOS COMPLETOS) ----
  else {
    const grupos: GrupoChaveamento[] = Array.isArray(estrutura?.grupos) ? estrutura.grupos : [];
    const mostrarGrupos =
      grupos.length > 0 &&
      chaveamento.formato !== 'MATA_MATA' &&
      chaveamento.formato !== 'FINAL_DIRETA';

    if (mostrarGrupos) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('COMPOSIÇÃO OFICIAL DOS GRUPOS / CHAVES', margin, y + 4);
      y += 7;

      for (const g of grupos) {
        ensureSpace(12 + g.participantes.length * 5);
        doc.setFillColor(236, 253, 245);
        doc.rect(margin, y, pageWidth - margin * 2, 6, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(6, 95, 70);
        doc.text(`${g.nome.toUpperCase()} (${g.participantes.length})`, margin + 3, y + 4.3);
        y += 6.5;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
        g.participantes.forEach((p, idx) => {
          doc.text(`${idx + 1}. ${p.nome} (${p.sigla})`, margin + 5, y + 3.8);
          y += 5;
        });
        y += 2;
      }
      y += 3;
    }

    // Tabela de Confrontos agrupada por Fase e ordenada por número do jogo
    const partidasOrdenadas = [...partidas].sort((a, b) => (a.numeroJogo || 0) - (b.numeroJogo || 0));
    const concluidos = partidasOrdenadas.filter((p) => p.status === 'ENCERRADO' || p.status === 'WO').length;

    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `TABELA OFICIAL DE CONFRONTOS (${partidasOrdenadas.length} JOGOS · ${concluidos} CONCLUÍDO(S))`,
      margin,
      y + 4
    );
    y += 7;

    const ORDEM_BLOCOS = ['GRUPOS', 'PRELIMINAR', 'OITAVAS', 'QUARTAS', 'SEMIFINAL', 'TERCEIRO_LUGAR', 'FINAL'];
    const fasesPresentes = Array.from(new Set(partidasOrdenadas.map((p) => p.fase || 'GRUPOS'))).sort((a, b) => {
      const ia = ORDEM_BLOCOS.indexOf(a);
      const ib = ORDEM_BLOCOS.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    const desenharHeaderConfrontos = () => {
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y, pageWidth - margin * 2, 6.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(30, 41, 59);
      doc.text('JOGO', margin + 2, y + 4.4);
      doc.text('DATA / HORA / LOCAL', margin + 15, y + 4.4);
      doc.text('CONFRONTO (JOGADOR / EQUIPE A  ×  JOGADOR / EQUIPE B)', margin + 54, y + 4.4);
      doc.text('PLACAR / SITUAÇÃO', pageWidth - margin - 2, y + 4.4, { align: 'right' });
      y += 6.5;
    };

    for (const fase of fasesPresentes) {
      const jogosDaFase = partidasOrdenadas.filter((p) => (p.fase || 'GRUPOS') === fase);
      if (jogosDaFase.length === 0) continue;

      ensureSpace(22);
      doc.setFillColor(232, 247, 241);
      doc.rect(margin, y, pageWidth - margin * 2, 6.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(11, 79, 53);
      const labelFase = fase === 'FINAL' ? 'GRANDE FINAL' : (FASES_LABEL[fase] || fase).toUpperCase();
      doc.text(`${labelFase} (${jogosDaFase.length} jogo(s))`, margin + 3, y + 4.3);
      y += 6.5;

      desenharHeaderConfrontos();

      for (const p of jogosDaFase) {
        const rowH = 11.5;
        if (y + rowH > pageHeight - 16) {
          doc.addPage();
          y = 16;
          desenharHeaderConfrontos();
        }

        const encerrado = p.status === 'ENCERRADO' || p.status === 'WO';
        const venceuA =
          encerrado && (p.vencedorEscolaId === p.escolaAId || (!p.vencedorEscolaId && p.placarA > p.placarB));
        const venceuB =
          encerrado && (p.vencedorEscolaId === p.escolaBId || (!p.vencedorEscolaId && p.placarB > p.placarA));

        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.25);
        doc.line(margin, y + rowH, pageWidth - margin, y + rowH);

        // Número do Jogo
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 37, 64);
        doc.text(`J${p.numeroJogo || '-'}`, margin + 2, y + 6.5);

        // Data / Hora / Local
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(30, 41, 59);
        doc.text(`${formatarDataBR(p.dataEvento).slice(0, 5)} · ${p.horario}`, margin + 15, y + 4.6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        const subMeta = [p.grupo, p.local].filter(Boolean).join(' · ') || '-';
        doc.text(subMeta.slice(0, 24), margin + 15, y + 9.2);

        // Confronto completo em 2 linhas (Jogador/Equipe A e Jogador/Equipe B — sem cortar!)
        const nomeA = (p.escolaASigla || p.escolaANome || 'A definir').trim();
        const nomeB = (p.escolaBSigla || p.escolaBNome || 'A definir').trim();

        doc.setFont('helvetica', venceuA ? 'bold' : 'normal');
        doc.setFontSize(7.5);
        if (venceuA) doc.setTextColor(11, 79, 53);
        else doc.setTextColor(15, 23, 42);
        doc.text(`A: ${nomeA.slice(0, 56)}${venceuA ? '  [VENC.]' : ''}`, margin + 54, y + 4.6);

        doc.setFont('helvetica', venceuB ? 'bold' : 'normal');
        doc.setFontSize(7.5);
        if (venceuB) doc.setTextColor(11, 79, 53);
        else doc.setTextColor(15, 23, 42);
        doc.text(`B: ${nomeB.slice(0, 56)}${venceuB ? '  [VENC.]' : ''}`, margin + 54, y + 9.4);

        // Placar e Status
        const placarStr = encerrado
          ? `${formatarPlacarComPenaltis(p.placarA, p.placarB, p.detalhesPlacar)}${p.status === 'WO' ? ' (W.O.)' : ''}`
          : p.status === 'AO_VIVO'
            ? `${p.placarA} × ${p.placarB}`
            : '___ × ___';

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.setTextColor(encerrado ? 11 : 15, encerrado ? 79 : 23, encerrado ? 53 : 42);
        doc.text(placarStr, pageWidth - margin - 2, y + 5, { align: 'right' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.3);
        doc.setTextColor(100, 116, 139);
        const statusLabel =
          p.status === 'ENCERRADO'
            ? 'Encerrado'
            : p.status === 'WO'
              ? 'W.O.'
              : p.status === 'AO_VIVO'
                ? 'Ao Vivo'
                : 'Agendado';
        doc.text(statusLabel, pageWidth - margin - 2, y + 9.4, { align: 'right' });

        y += rowH;
      }
      y += 4;
    }
  }

  // Rodapé de assinatura do Congresso Técnico
  ensureSpace(18);
  y += 8;
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, y + 8, margin + 75, y + 8);
  doc.line(pageWidth - margin - 75, y + 8, pageWidth - margin, y + 8);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Coordenação Geral SEMED / JEGDS 2026', margin, y + 12);
  doc.text('Representante das Escolas (Congresso Técnico)', pageWidth - margin - 75, y + 12);

  abrirPdfNovaGuia(
    doc,
    `tabela-oficial-${chaveamento.modalidadeCodigo}-${chaveamento.categoria}-${chaveamento.sexo}.pdf`
  );
}

// ============================================================
// MODELO 2: PDF CHAVEAMENTO VISUAL EM ÁRVORE (PAISAGEM A4)
// ============================================================

function iniciaisEquipePdf(sigla?: string | null): string {
  if (!sigla) return '?';
  const clean = sigla.replace(/[^A-Za-zÀ-ÿ0-9\s]/g, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase() || '?';
}

function isTbdPdf(id?: string | null): boolean {
  return !id || id.startsWith('TBD_');
}

function normalizarNomeEquipeCardPdf(nome: string): string {
  return (nome || '')
    .replace(/\(\s*Equipe\s+(\d+)\s*\)/gi, '(Eq. $1)')
    .replace(/\s+/g, ' ')
    .trim();
}

function ajustarTextoEquipePdf(
  doc: ReturnType<typeof criarDocumentoA4>,
  nomeRaw: string,
  maxWidthMm: number,
  isBold: boolean
): { texto: string; fontSize: number } {
  const nome = normalizarNomeEquipeCardPdf(nomeRaw);
  const tamanhos = [7.2, 6.8, 6.3];
  doc.setFont('helvetica', isBold ? 'bold' : 'normal');

  for (const sz of tamanhos) {
    doc.setFontSize(sz);
    if (doc.getTextWidth(nome) <= maxWidthMm) {
      return { texto: nome, fontSize: sz };
    }
  }

  // Preserva sufixos como "(Eq. 1)" / "(Eq. 2)" ao abreviar o nome da escola
  doc.setFontSize(6.2);
  const matchSufixo = nome.match(/^(.*?)(\s*\(Eq\.\s*\d+\))$/i);
  const sufixo = matchSufixo ? matchSufixo[2] : '';
  let base = matchSufixo ? matchSufixo[1].trim() : nome;

  while (base.length > 4 && doc.getTextWidth(`${base}…${sufixo}`) > maxWidthMm) {
    base = base.slice(0, -1).trimEnd();
  }
  return { texto: `${base}…${sufixo}`, fontSize: 6.2 };
}

export function gerarPdfChaveamentoVisual(
  chaveamento: ChaveamentoEventoItem,
  partidas: PartidaEventoItem[]
): void {
  const doc = criarDocumentoA4('landscape');
  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const margin = 12;

  const partidasOrd = [...partidas].sort((a, b) => (a.numeroJogo || 0) - (b.numeroJogo || 0));
  const equipesSet = new Set<string>();
  partidasOrd.forEach((p) => {
    if (!isTbdPdf(p.escolaAId)) equipesSet.add(p.escolaAId);
    if (!isTbdPdf(p.escolaBId)) equipesSet.add(p.escolaBId);
  });
  const totalEquipes = equipesSet.size;
  const totalPartidas = partidasOrd.length;
  const concluidas = partidasOrd.filter((p) => p.status === 'ENCERRADO' || p.status === 'WO').length;
  const pendentes = totalPartidas - concluidas;

  const ORDEM_FASES = ORDEM_FASES_MATA_MATA;
  const fasesMataMata = ORDEM_FASES.map((fase) => ({
    fase,
    label: fase === 'FINAL' ? 'GRANDE FINAL' : (FASES_LABEL[fase] || fase).toUpperCase(),
    jogos: partidasOrd.filter((p) => p.fase === fase),
  })).filter((f) => f.jogos.length > 0);
  const analiseByes = analisarByesMataMata(fasesMataMata);

  const jogoTerceiro = partidasOrd.find((p) => p.fase === 'TERCEIRO_LUGAR') || null;
  const jogosGrupos = partidasOrd.filter((p) => p.fase === 'GRUPOS');
  const faseAtualLabel =
    fasesMataMata[0]?.label || (jogosGrupos.length > 0 ? 'FASE DE GRUPOS' : 'CHAVEAMENTO OFICIAL');

  const sexoLabel = chaveamento.sexo === 'MASCULINO' ? 'Masculino' : 'Feminino';

  const desenharCabecalho = (subtituloExtra?: string) => {
    // Card cabeçalho (estilo limpo igual à interface)
    doc.setFillColor(244, 246, 248);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(margin, 10, pageWidth - margin * 2, 22, 3, 3, 'FD');

    // Tag superior verde esmeralda
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(0, 168, 120);
    doc.text(
      `JEGDS 2026 • ${subtituloExtra || faseAtualLabel} • ${chaveamento.categoria} · ${sexoLabel}`,
      margin + 6,
      17
    );

    // Título principal
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(15, 37, 64);
    doc.text(chaveamento.modalidadeNome, margin + 6, 26.5);

    // Métricas à direita
    const metricas = [
      { label: 'EQUIPES', valor: String(totalEquipes), cor: [15, 37, 64] as [number, number, number] },
      { label: 'PARTIDAS', valor: String(totalPartidas), cor: [15, 37, 64] as [number, number, number] },
      { label: 'CONCLUÍDAS', valor: String(concluidas), cor: [0, 168, 120] as [number, number, number] },
      { label: 'PENDENTES', valor: String(pendentes), cor: [71, 85, 105] as [number, number, number] },
    ];
    let mx = pageWidth - margin - 108;
    metricas.forEach((m, idx) => {
      if (idx > 0) {
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.25);
        doc.line(mx - 4, 15, mx - 4, 27);
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(148, 163, 184);
      doc.text(m.label, mx, 17.5);
      doc.setFontSize(12);
      doc.setTextColor(...m.cor);
      doc.text(m.valor, mx, 26);
      mx += 27;
    });
  };

  const desenharRodape = () => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      'JEGDS 2026 • Secretaria Municipal de Educação (SEMED) • Chaveamento Oficial Visual',
      margin,
      pageHeight - 6
    );
    const emitido = new Date().toLocaleString('pt-BR');
    doc.text(
      `Seed: ${chaveamento.seed} • Emitido em ${emitido}`,
      pageWidth - margin,
      pageHeight - 6,
      { align: 'right' }
    );
  };

  const desenharCardBye = (
    bye: ByeEntradaFase,
    x: number,
    y: number,
    w: number,
    h: number
  ) => {
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(110, 231, 183);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, w, h, 1.8, 1.8, 'FD');

    const nome = bye.escolaSigla || bye.escolaNome;
    const estreito = w < 46;
    const cy = y + h / 2;
    if (!estreito) {
      const cx = x + 5.2;
      doc.setFillColor(0, 168, 120);
      doc.circle(cx, cy, 2.3, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(4.6);
      doc.setTextColor(255, 255, 255);
      doc.text(iniciaisEquipePdf(nome), cx, cy + 1.4, { align: 'center' });
    }

    const pillW = estreito ? 7.2 : 9.5;
    const pillH = Math.min(4.2, h - 2.2);
    const pillX = x + w - pillW - (estreito ? 1.5 : 2.2);
    const pillY = cy - pillH / 2;
    doc.setFillColor(0, 168, 120);
    doc.roundedRect(pillX, pillY, pillW, pillH, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(estreito ? 4.4 : 5);
    doc.setTextColor(255, 255, 255);
    doc.text('BYE', pillX + pillW / 2, cy + 1.5, { align: 'center' });

    const textX = estreito ? x + 2.6 : x + 9.2;
    const maxNameWidth = Math.max(12, pillX - 1.2 - textX);
    const { texto, fontSize } = ajustarTextoEquipePdf(doc, nome, maxNameWidth, true);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(Math.min(estreito ? 5.6 : 6.6, fontSize));
    doc.setTextColor(15, 37, 64);
    doc.text(texto, textX, cy + 0.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(estreito ? 4.0 : 4.6);
    doc.setTextColor(8, 122, 91);
    doc.text(estreito ? 'AVANÇO AUTO' : 'AVANÇO AUTOMÁTICO', textX, cy + 2.9);
  };

  const desenharCardPartida = (
    p: PartidaEventoItem,
    x: number,
    y: number,
    w: number,
    h: number,
    isFinal = false,
    byeIds?: Set<string>
  ) => {
    const encerrado = p.status === 'ENCERRADO' || p.status === 'WO';
    const tbdA = isTbdPdf(p.escolaAId);
    const tbdB = isTbdPdf(p.escolaBId);
    const venceuA =
      encerrado && (p.vencedorEscolaId === p.escolaAId || (!p.vencedorEscolaId && p.placarA > p.placarB));
    const venceuB =
      encerrado && (p.vencedorEscolaId === p.escolaBId || (!p.vencedorEscolaId && p.placarB > p.placarA));

    // Card branco com borda dourada na Final
    doc.setFillColor(255, 255, 255);
    if (isFinal) {
      doc.setDrawColor(245, 158, 11);
      doc.setLineWidth(0.6);
    } else {
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
    }
    doc.roundedRect(x, y, w, h, 2.5, 2.5, 'FD');

    const estreito = w < 46;

    // Cabeçalho do card: J1 · 28/11 08:30 · Quadra 01 | Status
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(estreito ? 5.0 : 6.2);
    doc.setTextColor(148, 163, 184);
    const dataCurta = formatarDataBR(p.dataEvento).slice(0, 5);
    const localCurto = p.local ? ` · ${p.local.slice(0, 12)}` : '';
    const cabecalhoTxt = estreito
      ? `J${p.numeroJogo || '-'} · ${p.horario}`
      : `J${p.numeroJogo || '-'} · ${dataCurta} ${p.horario}${localCurto}`;
    doc.text(cabecalhoTxt, x + (estreito ? 2.2 : 3), y + 4.5);

    const statusTxt = estreito
      ? p.status === 'ENCERRADO'
        ? 'Enc.'
        : p.status === 'WO'
          ? 'W.O.'
          : p.status === 'AO_VIVO'
            ? 'Vivo'
            : 'Agend.'
      : p.status === 'ENCERRADO'
        ? 'Encerrada'
        : p.status === 'WO'
          ? 'W.O.'
          : p.status === 'AO_VIVO'
            ? 'Ao Vivo'
            : 'Agendada';
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(
      p.status === 'AO_VIVO' ? 0 : encerrado ? 15 : 100,
      p.status === 'AO_VIVO' ? 168 : encerrado ? 37 : 116,
      p.status === 'AO_VIVO' ? 120 : encerrado ? 64 : 139
    );
    doc.text(statusTxt, x + w - (estreito ? 2.2 : 3), y + 4.5, { align: 'right' });

    // Duas linhas de equipe
    const compacto = h < 20;
    const topOffset = compacto ? 5.6 : 6.6;
    const gapLinhas = compacto ? 1.0 : 1.5;
    const bottomPad = encerrado && p.detalhesPlacar ? 3.5 : 1.8;
    const rowH = Math.min(8.8, Math.max(4.4, (h - topOffset - gapLinhas - bottomPad) / 2));
    const drawTeamRow = (
      ry: number,
      teamId: string,
      nome: string,
      placar: number,
      tbd: boolean,
      venceu: boolean,
      perdeu: boolean
    ) => {
      const isBye = Boolean(byeIds && !tbd && byeIds.has(teamId));
      if (venceu) {
        doc.setFillColor(236, 253, 245);
      } else {
        doc.setFillColor(248, 250, 252);
      }
      doc.roundedRect(x + 2.2, ry, w - 4.4, rowH, 1.4, 1.4, 'F');

      // Barra lateral colorida
      if (venceu) doc.setFillColor(0, 168, 120);
      else if (perdeu) doc.setFillColor(251, 113, 133);
      else doc.setFillColor(203, 213, 225);
      doc.rect(x + 2.2, ry, 1.0, rowH, 'F');

      let textX = x + (estreito ? 4.0 : 4.8);
      if (!tbd && !estreito) {
        const cr = Math.min(2.6, rowH * 0.34);
        const cx = x + 6.4;
        const cy = ry + rowH / 2;
        if (venceu) doc.setFillColor(0, 168, 120);
        else doc.setFillColor(226, 232, 240);
        doc.circle(cx, cy, cr, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(compacto ? 4.8 : 5.2);
        if (venceu) doc.setTextColor(255, 255, 255);
        else doc.setTextColor(15, 37, 64);
        doc.text(iniciaisEquipePdf(nome), cx, cy + (compacto ? 1.5 : 1.7), { align: 'center' });
        textX = x + 10.4;
      }

      const byeReserve = isBye ? (estreito ? 6.5 : 8.5) : 0;
      const rightScorePad = estreito ? 7.0 : 9.0;
      const maxNameWidth = Math.max(12, x + w - rightScorePad - byeReserve - textX);
      const { texto: nomeAjustado, fontSize } = ajustarTextoEquipePdf(doc, nome, maxNameWidth, venceu);
      doc.setFont('helvetica', venceu ? 'bold' : 'normal');
      doc.setFontSize(estreito ? Math.min(5.9, fontSize) : fontSize);
      if (tbd || perdeu) doc.setTextColor(148, 163, 184);
      else doc.setTextColor(15, 37, 64);
      doc.text(nomeAjustado, textX, ry + rowH / 2 + fontSize * 0.28);

      if (isBye) {
        const bW = estreito ? 5.6 : 7.4;
        const bH = Math.min(3.8, rowH - 1.4);
        const bX = x + w - rightScorePad + 0.5 - bW;
        const bY = ry + (rowH - bH) / 2;
        doc.setFillColor(236, 253, 245);
        doc.setDrawColor(110, 231, 183);
        doc.setLineWidth(0.2);
        doc.roundedRect(bX, bY, bW, bH, 0.8, 0.8, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(estreito ? 3.8 : 4.4);
        doc.setTextColor(8, 122, 91);
        doc.text('BYE', bX + bW / 2, ry + rowH / 2 + 1.2, { align: 'center' });
      }

      // Placar à direita
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(estreito ? 6.5 : compacto ? 7.5 : 8.2);
      doc.setTextColor(venceu ? 0 : 15, venceu ? 168 : 37, venceu ? 120 : 64);
      const placarStr = encerrado || p.status === 'AO_VIVO' ? String(placar) : '—';
      doc.text(placarStr, x + w - (estreito ? 2.6 : 3.8), ry + rowH / 2 + 2.1, { align: 'right' });
    };

    const row1Y = y + topOffset;
    const row2Y = row1Y + rowH + gapLinhas;
    drawTeamRow(row1Y, p.escolaAId, p.escolaASigla || p.escolaANome, p.placarA, tbdA, venceuA, venceuB);
    drawTeamRow(row2Y, p.escolaBId, p.escolaBSigla || p.escolaBNome, p.placarB, tbdB, venceuB, venceuA);

    // Parciais ou pênaltis se houver
    if (encerrado && p.detalhesPlacar) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(100, 116, 139);
      doc.text(p.detalhesPlacar.slice(0, 32), x + w / 2, y + h - 1.5, { align: 'center' });
    }
  };

  // ============================================================
  // PÁGINA 1: ÁRVORE VISUAL DO CHAVEAMENTO (OU GRADE DE JOGOS)
  // ============================================================
  desenharCabecalho();

  const canvasX = margin;
  const canvasY = 36;
  const canvasW = pageWidth - margin * 2;
  const canvasH = pageHeight - canvasY - 12;

  doc.setFillColor(244, 246, 248);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(canvasX, canvasY, canvasW, canvasH, 3, 3, 'FD');

  const jogoFinalPdf = partidasOrd.find((p) => p.fase === 'FINAL') || null;
  const temLadoEsqPdf = partidasOrd.some((p) => p.grupo === 'Lado Esquerdo');
  const temLadoDirPdf = partidasOrd.some((p) => p.grupo === 'Lado Direito');
  const fasesEsqPdf =
    temLadoEsqPdf && temLadoDirPdf
      ? ORDEM_FASES.filter((f) => f !== 'FINAL')
          .map((fase) => ({
            fase,
            label: (FASES_LABEL[fase] || fase).toUpperCase(),
            jogos: partidasOrd.filter((p) => p.fase === fase && p.grupo === 'Lado Esquerdo'),
          }))
          .filter((f) => f.jogos.length > 0)
      : [];
  const fasesDirPdf =
    temLadoEsqPdf && temLadoDirPdf
      ? ORDEM_FASES.filter((f) => f !== 'FINAL')
          .map((fase) => ({
            fase,
            label: (FASES_LABEL[fase] || fase).toUpperCase(),
            jogos: partidasOrd.filter((p) => p.fase === fase && p.grupo === 'Lado Direito'),
          }))
          .filter((f) => f.jogos.length > 0)
      : [];
  const ehLadosOpostos = Boolean(jogoFinalPdf && fasesEsqPdf.length > 0 && fasesDirPdf.length > 0);

  if (fasesMataMata.length > 0) {
    type CardPos = {
      tipo: 'JOGO' | 'BYE';
      jogo?: PartidaEventoItem;
      bye?: ByeEntradaFase;
      colX: number;
      colIdxVisual: number;
      cardY: number;
      cardHAtual: number;
      leftX: number;
      rightX: number;
      midY: number;
      escolaAId: string;
      escolaBId: string;
    };

    const calcularColunasLado = (
      fasesInput: typeof fasesMataMata,
      analiseInput: ReturnType<typeof analisarByesMataMata>,
      colW: number,
      gapX: number,
      treeTop: number,
      treeH: number,
      cardH: number,
      minGapY: number,
      resolverColX: (cIdx: number) => number,
      direcao: 'ESQ' | 'DIR',
      jogosRaizExtras: PartidaEventoItem[] = []
    ) => {
      const treeBottom = treeTop + treeH;
      const { fasesOrdenadas } = ordenarFasesPorArvoreMataMata(fasesInput, jogosRaizExtras);
      const analiseReal = analisarByesMataMata(fasesOrdenadas);
      const centros: CardPos[][] = new Array(fasesOrdenadas.length);
      const posPorJogoId = new Map<string, CardPos>();
      const byePosPorEscolaId = new Map<string, CardPos>();

      // Coluna 0: combina BYEs (se houver) + jogos já ordenados pela árvore
      const col0 = fasesOrdenadas[0];
      const col0X = resolverColX(0);
      const byesPorJogoVenc = new Map<string, ByeEntradaFase[]>();
      const byesRestantes: ByeEntradaFase[] = [];

      if (analiseReal.totalByesPrimeiraFase > 0 && fasesOrdenadas.length > 1) {
        analiseReal.entradasPrimeiraFasePorAlvo.forEach((entradas) => {
          const byesEnt = entradas.filter((e): e is ByeEntradaFase => e.tipo === 'BYE');
          const jogoEnt = entradas.find((e) => e.tipo === 'JOGO');
          if (byesEnt.length > 0) {
            if (jogoEnt && jogoEnt.tipo === 'JOGO') {
              byesPorJogoVenc.set(jogoEnt.partida.id, [...(byesPorJogoVenc.get(jogoEnt.partida.id) || []), ...byesEnt]);
            } else {
              byesRestantes.push(...byesEnt);
            }
          }
        });
      }

      const itensCol0: Array<{ tipo: 'JOGO' | 'BYE'; jogo?: PartidaEventoItem; bye?: ByeEntradaFase }> = [];
      col0.jogos.forEach((j) => {
        const linkedByes = byesPorJogoVenc.get(j.id);
        if (linkedByes) {
          linkedByes.forEach((b) => itensCol0.push({ tipo: 'BYE', bye: b }));
        }
        itensCol0.push({ tipo: 'JOGO', jogo: j });
      });
      byesRestantes.forEach((b) => itensCol0.push({ tipo: 'BYE', bye: b }));

      const qtdJogos0 = col0.jogos.length;
      const qtdByes0 = itensCol0.length - qtdJogos0;
      const gap0 = itensCol0.length > 4 ? Math.min(minGapY, 3.2) : minGapY;
      const byeH = 8.4;
      const espacoJogos0 = treeH - qtdByes0 * byeH - Math.max(0, itensCol0.length - 1) * gap0;
      const jogo0H = Math.min(cardH, Math.max(13, espacoJogos0 / Math.max(1, qtdJogos0)));
      const heights0 = itensCol0.map((it) => (it.tipo === 'BYE' ? byeH : jogo0H));
      const totalUsed0 = heights0.reduce((s, h) => s + h, 0) + Math.max(0, itensCol0.length - 1) * gap0;
      let curY = treeTop + Math.max(0, (treeH - totalUsed0) / 2);

      centros[0] = itensCol0.map((it, idx) => {
        const hh = heights0[idx];
        const pos: CardPos = {
          tipo: it.tipo,
          jogo: it.jogo,
          bye: it.bye,
          colX: col0X,
          colIdxVisual: 0,
          cardY: curY,
          cardHAtual: hh,
          leftX: col0X,
          rightX: col0X + colW,
          midY: curY + hh / 2,
          escolaAId: it.jogo?.escolaAId || it.bye?.escolaId || '',
          escolaBId: it.jogo?.escolaBId || '',
        };
        if (it.jogo) posPorJogoId.set(it.jogo.id, pos);
        if (it.bye) byePosPorEscolaId.set(it.bye.escolaId, pos);
        curY += hh + gap0;
        return pos;
      });

      const buscarFeedersReais = (escolaAId: string, escolaBId: string): CardPos[] => {
        const lista: CardPos[] = [];
        const resolverRef = (refId: string) => {
          const m = typeof refId === 'string' ? refId.match(/^TBD_VENCEDOR[_\s]J(\d+)$/i) : null;
          if (m) {
            const num = parseInt(m[1], 10);
            for (const p of posPorJogoId.values()) {
              if (p.jogo?.numeroJogo === num) {
                lista.push(p);
                return;
              }
            }
          } else if (refId && byePosPorEscolaId.has(refId)) {
            lista.push(byePosPorEscolaId.get(refId)!);
          }
        };
        resolverRef(escolaAId);
        resolverRef(escolaBId);
        return lista;
      };

      // Colunas c = 1 .. N-1: posicionadas exatamente no ponto médio de seus alimentadores reais!
      for (let c = 1; c < fasesOrdenadas.length; c++) {
        const col = fasesOrdenadas[c];
        const colX = resolverColX(c);
        const count = col.jogos.length;
        const slotH = treeH / Math.max(1, count);

        const prelim = col.jogos.map((jogo, jIdx) => {
          const feeders = buscarFeedersReais(jogo.escolaAId, jogo.escolaBId);
          let targetMidY = treeTop + (jIdx + 0.5) * slotH;
          if (feeders.length === 1) {
            targetMidY = feeders[0].midY;
          } else if (feeders.length >= 2) {
            const ys = feeders.map((f) => f.midY);
            targetMidY = (Math.min(...ys) + Math.max(...ys)) / 2;
          }
          return { jogo, desiredY: targetMidY - cardH / 2 };
        });

        for (let i = 0; i < prelim.length; i++) {
          const minY = i === 0 ? treeTop : prelim[i - 1].desiredY + cardH + minGapY;
          if (prelim[i].desiredY < minY) prelim[i].desiredY = minY;
        }
        for (let i = prelim.length - 1; i >= 0; i--) {
          const maxY = i === prelim.length - 1 ? treeBottom - cardH : prelim[i + 1].desiredY - cardH - minGapY;
          if (prelim[i].desiredY > maxY) prelim[i].desiredY = Math.max(treeTop, maxY);
        }

        centros[c] = prelim.map((item) => {
          const pos: CardPos = {
            tipo: 'JOGO',
            jogo: item.jogo,
            colX,
            colIdxVisual: c,
            cardY: item.desiredY,
            cardHAtual: cardH,
            leftX: colX,
            rightX: colX + colW,
            midY: item.desiredY + cardH / 2,
            escolaAId: item.jogo.escolaAId,
            escolaBId: item.jogo.escolaBId,
          };
          posPorJogoId.set(item.jogo.id, pos);
          return pos;
        });
      }

      const desenharLigacaoParaAlvo = (target: CardPos, feeders: CardPos[]) => {
        if (feeders.length === 0) return;
        const saidaX = (p: CardPos) => (direcao === 'ESQ' ? p.rightX : p.leftX);
        const entradaTarget = direcao === 'ESQ' ? target.leftX : target.rightX;

        if (feeders.length === 1) {
          const f = feeders[0];
          const midX = direcao === 'ESQ' ? entradaTarget - gapX / 2 : entradaTarget + gapX / 2;
          doc.line(saidaX(f), f.midY, midX, f.midY);
          if (Math.abs(f.midY - target.midY) > 0.2) {
            doc.line(midX, f.midY, midX, target.midY);
          }
          doc.line(midX, target.midY, entradaTarget, target.midY);
          return;
        }

        // Se todos os feeders vieram de 2+ colunas atrás (pularam coluna vazia, ex.: J77+J78 -> J81),
        // une-os em U logo após a coluna de origem e segue em linha horizontal limpa até o destino
        const colsFeeders = feeders.map((f) => f.colIdxVisual);
        const maxColFeeder = Math.max(...colsFeeders);
        const minColFeeder = Math.min(...colsFeeders);
        const todosPulam = maxColFeeder === minColFeeder && maxColFeeder < target.colIdxVisual - 1;

        const joinX = todosPulam
          ? direcao === 'ESQ'
            ? saidaX(feeders[0]) + gapX / 2
            : saidaX(feeders[0]) - gapX / 2
          : direcao === 'ESQ'
            ? entradaTarget - gapX / 2
            : entradaTarget + gapX / 2;

        feeders.forEach((f) => {
          doc.line(saidaX(f), f.midY, joinX, f.midY);
        });
        const ys = [...feeders.map((f) => f.midY), target.midY];
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        if (maxY - minY > 0.2) {
          doc.line(joinX, minY, joinX, maxY);
        }
        doc.line(joinX, target.midY, entradaTarget, target.midY);
      };

      return { fasesOrdenadas, analiseReal, centros, posPorJogoId, buscarFeedersReais, desenharLigacaoParaAlvo };
    };

    if (ehLadosOpostos && jogoFinalPdf) {
      const analiseEsq = analisarByesMataMata(fasesEsqPdf);
      const analiseDir = analisarByesMataMata(fasesDirPdf);
      const totalCols = fasesEsqPdf.length + 1 + fasesDirPdf.length;
      const padX = 5.5;
      const padTop = 13;
      const padBottom = 6;
      const gapX = totalCols >= 6 ? 4.2 : 7.0;
      const colW = (canvasW - padX * 2 - gapX * (totalCols - 1)) / totalCols;

      const terceiroBandH = jogoTerceiro ? 31 : 0;
      const treeTop = canvasY + padTop;
      const treeH = canvasH - padTop - padBottom - terceiroBandH;
      const treeBottom = treeTop + treeH;

      const maxCountInCol = Math.max(
        ...fasesEsqPdf.map((c) => c.jogos.length),
        ...fasesDirPdf.map((c) => c.jogos.length),
        1
      );
      const minGapY = maxCountInCol > 3 ? 2.4 : 4.2;
      const cardH = Math.min(28, Math.max(13, (treeH - (maxCountInCol - 1) * minGapY) / maxCountInCol));
      const centerColIdx = fasesEsqPdf.length;
      const finalColX = canvasX + padX + centerColIdx * (colW + gapX);

      const layoutEsq = calcularColunasLado(
        fasesEsqPdf,
        analiseEsq,
        colW,
        gapX,
        treeTop,
        treeH,
        cardH,
        minGapY,
        (c) => canvasX + padX + c * (colW + gapX),
        'ESQ',
        [jogoFinalPdf]
      );
      const layoutDir = calcularColunasLado(
        fasesDirPdf,
        analiseDir,
        colW,
        gapX,
        treeTop,
        treeH,
        cardH,
        minGapY,
        (c) => canvasX + padX + (centerColIdx + (fasesDirPdf.length - c)) * (colW + gapX),
        'DIR',
        [jogoFinalPdf]
      );

      const lastEsq = layoutEsq.centros[layoutEsq.centros.length - 1]?.[0];
      const lastDir = layoutDir.centros[layoutDir.centros.length - 1]?.[0];
      const finalMidYDes =
        lastEsq && lastDir ? (lastEsq.midY + lastDir.midY) / 2 : treeTop + treeH / 2;
      const finalCardY = Math.max(treeTop, Math.min(treeBottom - cardH, finalMidYDes - cardH / 2));
      const finalPos: CardPos = {
        tipo: 'JOGO',
        jogo: jogoFinalPdf,
        colX: finalColX,
        colIdxVisual: centerColIdx,
        cardY: finalCardY,
        cardHAtual: cardH,
        leftX: finalColX,
        rightX: finalColX + colW,
        midY: finalCardY + cardH / 2,
        escolaAId: jogoFinalPdf.escolaAId,
        escolaBId: jogoFinalPdf.escolaBId,
      };

      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.45);
      for (let c = 1; c < layoutEsq.centros.length; c++) {
        layoutEsq.centros[c].forEach((pos) => {
          layoutEsq.desenharLigacaoParaAlvo(pos, layoutEsq.buscarFeedersReais(pos.escolaAId, pos.escolaBId));
        });
      }
      for (let c = 1; c < layoutDir.centros.length; c++) {
        layoutDir.centros[c].forEach((pos) => {
          layoutDir.desenharLigacaoParaAlvo(pos, layoutDir.buscarFeedersReais(pos.escolaAId, pos.escolaBId));
        });
      }
      if (lastEsq) {
        layoutEsq.desenharLigacaoParaAlvo({ ...finalPos, colIdxVisual: layoutEsq.centros.length }, [lastEsq]);
      }
      if (lastDir) {
        layoutDir.desenharLigacaoParaAlvo({ ...finalPos, colIdxVisual: layoutDir.centros.length }, [lastDir]);
      }

      const desenharColunaSidePdf = (
        layoutSide: typeof layoutEsq,
        colIdx: number
      ) => {
        const col = layoutSide.fasesOrdenadas[colIdx];
        const posicoes = layoutSide.centros[colIdx];
        const colX = posicoes[0]?.colX ?? finalColX;
        const temByesNaPrimeira = colIdx === 0 && layoutSide.analiseReal.totalByesPrimeiraFase > 0;
        const byeIdsCol =
          colIdx === 1 && layoutSide.analiseReal.totalByesPrimeiraFase > 0
            ? layoutSide.analiseReal.byeIdsSegundaFase
            : undefined;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(totalCols >= 6 ? 6.4 : 7.5);
        doc.setTextColor(15, 37, 64);
        doc.text(col.label, colX, canvasY + 8.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(totalCols >= 6 ? 5.2 : 6.2);
        doc.setTextColor(148, 163, 184);
        const countLabel = temByesNaPrimeira
          ? `${col.jogos.length}j · ${layoutSide.analiseReal.totalByesPrimeiraFase} BYE`
          : `${col.jogos.length}j`;
        doc.text(countLabel, colX + colW, canvasY + 8.5, { align: 'right' });

        posicoes.forEach((pos) => {
          if (pos.tipo === 'BYE' && pos.bye) {
            desenharCardBye(pos.bye, pos.colX, pos.cardY, colW, pos.cardHAtual);
          } else if (pos.jogo) {
            desenharCardPartida(pos.jogo, pos.colX, pos.cardY, colW, pos.cardHAtual, false, byeIdsCol);
          }
        });
      };

      layoutEsq.fasesOrdenadas.forEach((_, cIdx) => desenharColunaSidePdf(layoutEsq, cIdx));
      layoutDir.fasesOrdenadas.forEach((_, cIdx) => desenharColunaSidePdf(layoutDir, cIdx));

      // Centro: Grande Final + Disputa de 3º Lugar abaixo
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(totalCols >= 6 ? 6.6 : 7.5);
      doc.setTextColor(180, 83, 9);
      doc.text('GRANDE FINAL', finalColX + colW / 2, canvasY + 8.5, { align: 'center' });
      desenharCardPartida(jogoFinalPdf, finalPos.colX, finalPos.cardY, colW, finalPos.cardHAtual, true);

      if (jogoTerceiro) {
        const sepY = treeBottom + 3.5;
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.25);
        doc.line(finalColX, sepY, finalColX + colW, sepY);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.2);
        doc.setTextColor(71, 85, 105);
        doc.text('3º LUGAR', finalColX + colW / 2, sepY + 4.8, { align: 'center' });

        const card3Y = sepY + 6.5;
        const card3H = Math.min(22, canvasY + canvasH - padBottom - card3Y);
        desenharCardPartida(jogoTerceiro, finalColX, card3Y, colW, card3H, false);
      }
    } else {
      const numCols = fasesMataMata.length;
      const padX = 8;
      const padTop = 13;
      const padBottom = 6;
      const gapX = numCols <= 3 ? 12 : 9.0;
      const colW = (canvasW - padX * 2 - gapX * (numCols - 1)) / numCols;

      const terceiroBandH = jogoTerceiro ? 31 : 0;
      const treeTop = canvasY + padTop;
      const treeH = canvasH - padTop - padBottom - terceiroBandH;
      const treeBottom = treeTop + treeH;

      const maxCountInCol = Math.max(...fasesMataMata.map((c) => c.jogos.length), 1);
      const minGapY = maxCountInCol > 4 ? 2.4 : 4.2;
      const cardH = Math.min(28, Math.max(12.5, (treeH - (maxCountInCol - 1) * minGapY) / maxCountInCol));

      const layoutGeral = calcularColunasLado(
        fasesMataMata,
        analiseByes,
        colW,
        gapX,
        treeTop,
        treeH,
        cardH,
        minGapY,
        (c) => canvasX + padX + c * (colW + gapX),
        'ESQ'
      );

      // Conectores ortogonais reais (só ligam alimentadores reais ao seu jogo de destino)
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.45);
      for (let c = 1; c < layoutGeral.centros.length; c++) {
        layoutGeral.centros[c].forEach((pos) => {
          layoutGeral.desenharLigacaoParaAlvo(pos, layoutGeral.buscarFeedersReais(pos.escolaAId, pos.escolaBId));
        });
      }

      layoutGeral.fasesOrdenadas.forEach((col, colIdx) => {
        const colX = canvasX + padX + colIdx * (colW + gapX);
        const isFinalCol = col.fase === 'FINAL';
        const temByesNaPrimeira = colIdx === 0 && layoutGeral.analiseReal.totalByesPrimeiraFase > 0;
        const byeIdsCol =
          colIdx === 1 && layoutGeral.analiseReal.totalByesPrimeiraFase > 0
            ? layoutGeral.analiseReal.byeIdsSegundaFase
            : undefined;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 37, 64);
        doc.text(col.label, colX, canvasY + 8.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(148, 163, 184);
        const countLabel = temByesNaPrimeira
          ? `${col.jogos.length} jogo(s) · ${layoutGeral.analiseReal.totalByesPrimeiraFase} BYE`
          : `${col.jogos.length} jogo(s)`;
        doc.text(countLabel, colX + colW, canvasY + 8.5, { align: 'right' });

        layoutGeral.centros[colIdx].forEach((pos) => {
          if (pos.tipo === 'BYE' && pos.bye) {
            desenharCardBye(pos.bye, pos.colX, pos.cardY, colW, pos.cardHAtual);
          } else if (pos.jogo) {
            desenharCardPartida(pos.jogo, pos.colX, pos.cardY, colW, pos.cardHAtual, isFinalCol, byeIdsCol);
          }
        });

        if (isFinalCol && jogoTerceiro) {
          const sepY = treeBottom + 3.5;
          doc.setDrawColor(203, 213, 225);
          doc.setLineWidth(0.25);
          doc.line(colX, sepY, colX + colW, sepY);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.2);
          doc.setTextColor(71, 85, 105);
          doc.text('DISPUTA DE 3º LUGAR', colX, sepY + 5);

          const card3Y = sepY + 7;
          const card3H = Math.min(23, canvasY + canvasH - padBottom - card3Y);
          desenharCardPartida(jogoTerceiro, colX, card3Y, colW, card3H, false);
        }
      });
    }
  } else {
    // Fallback para Pontos Corridos (grade visual de cards 3 por linha)
    const cols = 3;
    const padX = 8;
    const gap = 6;
    const cardW = (canvasW - padX * 2 - gap * (cols - 1)) / cols;
    const cardH = 30;
    let cx = canvasX + padX;
    let cy = canvasY + 10;

    partidasOrd.slice(0, 12).forEach((p, idx) => {
      desenharCardPartida(p, cx, cy, cardW, cardH, false);
      if ((idx + 1) % cols === 0) {
        cx = canvasX + padX;
        cy += cardH + 6;
      } else {
        cx += cardW + gap;
      }
    });
  }

  desenharRodape();

  // ============================================================
  // PÁGINA 2 (SE HOUVER FASE DE GRUPOS): CONFRONTOS DOS GRUPOS
  // ============================================================
  if (fasesMataMata.length > 0 && jogosGrupos.length > 0) {
    doc.addPage('a4', 'landscape');
    desenharCabecalho('FASE DE GRUPOS');

    doc.setFillColor(244, 246, 248);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(canvasX, canvasY, canvasW, canvasH, 3, 3, 'FD');

    const cols = 3;
    const padX = 8;
    const gap = 5.5;
    const cardW = (canvasW - padX * 2 - gap * (cols - 1)) / cols;
    const cardH = 29;
    let cx = canvasX + padX;
    let cy = canvasY + 9;

    jogosGrupos.forEach((p, idx) => {
      if (cy + cardH > canvasY + canvasH - 4) {
        desenharRodape();
        doc.addPage('a4', 'landscape');
        desenharCabecalho('FASE DE GRUPOS (CONT.)');
        doc.setFillColor(244, 246, 248);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(canvasX, canvasY, canvasW, canvasH, 3, 3, 'FD');
        cx = canvasX + padX;
        cy = canvasY + 9;
      }
      desenharCardPartida(p, cx, cy, cardW, cardH, false);
      if ((idx + 1) % cols === 0) {
        cx = canvasX + padX;
        cy += cardH + 5.5;
      } else {
        cx += cardW + gap;
      }
    });

    desenharRodape();
  }

  abrirPdfNovaGuia(
    doc,
    `chaveamento-visual-${chaveamento.modalidadeCodigo}-${chaveamento.categoria}-${chaveamento.sexo}.pdf`
  );
}
