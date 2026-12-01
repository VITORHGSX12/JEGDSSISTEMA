import { jsPDF } from 'jspdf';
import { Escola, Atleta, InscricaoEquipe } from '@/types/jegd';
import { criarDocumentoA4, CORES_JEGD, carregarImagemBase64, abrirPdfNovaGuia } from './pdf-types';

export class RelatorioDelegacaoService {
  private static logoCache: string | null = null;
  private static brasaoCache: string | null = null;

  private static async getLogoBase64(): Promise<string | null> {
    if (this.logoCache) return this.logoCache;
    this.logoCache = await carregarImagemBase64('/logo-jegd.png');
    return this.logoCache;
  }

  private static async getBrasaoBase64(): Promise<string | null> {
    if (this.brasaoCache) return this.brasaoCache;
    this.brasaoCache = await carregarImagemBase64('/logos/prefeitura-goncalves-dias.png');
    return this.brasaoCache;
  }

  /**
   * Gera Relatório Oficial em PDF do Lote da Delegação Escolar
   */
  public static async gerarLoteCompletoEscola(
    escola: Escola,
    atletas: Atleta[],
    inscricoes: InscricaoEquipe[] = [],
    filtroModalidade?: string,
    filtroCategoria?: string,
    filtroSexo?: string
  ): Promise<void> {
    const doc = criarDocumentoA4('portrait');
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 12;
    const contentWidth = pageWidth - margin * 2;

    const logoBase64 = await this.getLogoBase64();
    const brasaoBase64 = await this.getBrasaoBase64();

    // Filtros aplicados
    let atletasFiltrados = [...atletas];
    if (filtroModalidade && filtroModalidade !== 'TODAS') {
      atletasFiltrados = atletasFiltrados.filter(a => 
        a.modalidadesInscritas?.some(m => m.modalidadeNome.toLowerCase().includes(filtroModalidade.toLowerCase()) || m.modalidadeCodigo === filtroModalidade)
      );
    }
    if (filtroCategoria && filtroCategoria !== 'TODAS') {
      atletasFiltrados = atletasFiltrados.filter(a => a.categoriaCalculada === filtroCategoria);
    }
    if (filtroSexo && filtroSexo !== 'TODOS') {
      atletasFiltrados = atletasFiltrados.filter(a => a.sexo === filtroSexo);
    }

    // Mapear Equipe A / Equipe B a partir das inscrições reais (quando escola tem 2+ equipes na mesma mod/cat/sexo)
    const qtdEquipesPorChave = new Map<string, number>();
    inscricoes.forEach((insc) => {
      if (insc.escolaId !== escola.id) return;
      const k = `${(insc.modalidadeCodigo || insc.modalidadeNome || '').toLowerCase()}__${insc.categoria}__${insc.sexo}`;
      qtdEquipesPorChave.set(k, (qtdEquipesPorChave.get(k) || 0) + 1);
    });

    const equipePorAtletaMod = new Map<string, string>();
    const equipePrincipalAtleta = new Map<string, string>();
    inscricoes.forEach((insc) => {
      if (insc.escolaId !== escola.id) return;
      const modKey = (insc.modalidadeCodigo || insc.modalidadeNome || '').toLowerCase();
      const k = `${modKey}__${insc.categoria}__${insc.sexo}`;
      if ((qtdEquipesPorChave.get(k) || 1) <= 1) return;
      const isEqB = insc.numeroEquipe === 2 || /(-B|-eq2|__eq2|_2)$/i.test(insc.id);
      const label = isEqB ? 'Equipe B' : 'Equipe A';
      (insc.atletaIds || []).forEach((atlId) => {
        equipePorAtletaMod.set(`${atlId}__${modKey}`, label);
        if (!filtroModalidade || filtroModalidade === 'TODAS' || (insc.modalidadeNome || '').toLowerCase().includes(filtroModalidade.toLowerCase()) || modKey === filtroModalidade.toLowerCase()) {
          equipePrincipalAtleta.set(atlId, label);
        }
      });
    });

    const temSeparacaoPorEquipe = Boolean(
      filtroModalidade && filtroModalidade !== 'TODAS' && equipePrincipalAtleta.size > 0
    );

    // Ordenação e agrupamento estrito por Categoria, Naipe, (Equipe A/B quando filtrado) e Ordem Alfabética
    const ordemCat: Record<string, number> = { PRE_MIRIM: 1, MIRIM: 2, INFANTIL: 3, INFANTO: 4, JUNIOR: 5 };
    atletasFiltrados.sort((a, b) => {
      const cA = ordemCat[a.categoriaCalculada || ''] || 99;
      const cB = ordemCat[b.categoriaCalculada || ''] || 99;
      if (cA !== cB) return cA - cB;

      if (a.sexo !== b.sexo) {
        return a.sexo === 'FEMININO' ? -1 : 1;
      }

      if (temSeparacaoPorEquipe) {
        const eqA = equipePrincipalAtleta.get(a.id) || 'Equipe';
        const eqB = equipePrincipalAtleta.get(b.id) || 'Equipe';
        if (eqA !== eqB) return eqA.localeCompare(eqB, 'pt-BR');
      }

      return a.nomeCompleto.localeCompare(b.nomeCompleto);
    });

    const totalMasc = atletasFiltrados.filter(a => a.sexo === 'MASCULINO').length;
    const totalFem = atletasFiltrados.filter(a => a.sexo === 'FEMININO').length;
    const totalHomologados = atletasFiltrados.filter(a => a.conferidoPeloCoordenador).length;

    // ============================================================
    // 1. CABEÇALHO GOVERNAMENTAL
    // ============================================================
    doc.setFillColor(...CORES_JEGD.primaria);
    doc.rect(margin, 10, contentWidth, 24, 'F');
    doc.setFillColor(...CORES_JEGD.destaqueOuro);
    doc.rect(margin, 33.3, contentWidth, 0.7, 'F');

    if (logoBase64) {
      try {
        doc.addImage(logoBase64, 'PNG', margin + 3, 11, 21, 21);
      } catch {}
    }

    if (brasaoBase64) {
      try {
        doc.addImage(brasaoBase64, 'PNG', pageWidth - margin - 24, 11, 21, 21);
      } catch {}
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text('ESTADO DO MARANHÃO • PREFEITURA DE GONÇALVES DIAS', pageWidth / 2, 16, { align: 'center' });

    doc.setFontSize(7.8);
    doc.setFont('helvetica', 'normal');
    doc.text('SECRETARIA MUNICIPAL DE EDUCAÇÃO (SEMED) • COMITÊ GERAL DO JEGDS 2026', pageWidth / 2, 21.5, { align: 'center' });

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('RELATÓRIO OFICIAL DE HOMOLOGAÇÃO DA DELEGAÇÃO ESCOLAR', pageWidth / 2, 28, { align: 'center' });

    // ============================================================
    // 2. QUADRO DA ESCOLA & MÉTRICAS EXECUTIVAS
    // ============================================================
    let currentY = 36.5;

    doc.setFillColor(...CORES_JEGD.fundoCinza);
    doc.roundedRect(margin, currentY, contentWidth, 24, 1.5, 1.5, 'FD');
    doc.setDrawColor(...CORES_JEGD.borda);
    doc.setLineWidth(0.25);
    doc.roundedRect(margin, currentY, contentWidth, 24, 1.5, 1.5, 'S');

    // Dados da Escola (Lado Esquerdo)
    doc.setTextColor(...CORES_JEGD.escuro);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`UNIDADE DE ENSINO: ${escola.nome.toUpperCase()} (${escola.sigla})`, margin + 4, currentY + 6);

    doc.setFontSize(7.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...CORES_JEGD.grafite);
    doc.text(`INEP: ${escola.inep || 'N/A'} • Rede: ${escola.rede} • Bairro/Povoado: ${escola.bairro || 'Sede'}`, margin + 4, currentY + 11);
    doc.text(`Responsável: ${escola.responsavelNome} • Contato: ${escola.responsavelTelefone || 'N/A'}`, margin + 4, currentY + 16);
    
    const filtroTexto = `Filtros Aplicados: Modalidade: ${filtroModalidade || 'Todas'} | Categoria: ${filtroCategoria || 'Todas'} | Sexo: ${filtroSexo || 'Todos'}`;
    doc.text(filtroTexto, margin + 4, currentY + 21);

    // Ribbon de Métricas (Lado Direito)
    const metricW = 22;
    const startMetricX = pageWidth - margin - (metricW * 3 + 4);
    const metricLabels = [
      { titulo: 'TOTAL LOTE', valor: atletasFiltrados.length, cor: CORES_JEGD.primaria },
      { titulo: 'MASC / FEM', valor: `${totalMasc}/${totalFem}`, cor: CORES_JEGD.secundariaEscura },
      { titulo: 'HOMOLOG.', valor: totalHomologados, cor: CORES_JEGD.destaqueOuro }
    ];

    metricLabels.forEach((m, idx) => {
      const mX = startMetricX + idx * (metricW + 1.5);
      doc.setFillColor(...CORES_JEGD.fundoZebra);
      doc.roundedRect(mX, currentY + 3, metricW, 18, 1, 1, 'FD');
      doc.setDrawColor(...CORES_JEGD.bordaSuave);
      doc.roundedRect(mX, currentY + 3, metricW, 18, 1, 1, 'S');

      doc.setTextColor(...m.cor);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(m.valor.toString(), mX + metricW / 2, currentY + 11.5, { align: 'center' });

      doc.setTextColor(...CORES_JEGD.textoMuted);
      doc.setFontSize(5.5);
      doc.text(m.titulo, mX + metricW / 2, currentY + 17, { align: 'center' });
    });

    currentY += 27;

    // ============================================================
    // 3. TABELA OFICIAL DE ATLETAS DA DELEGAÇÃO
    // ============================================================
    const cabecalhoTabela = () => {
      doc.setFillColor(...CORES_JEGD.escuro);
      doc.rect(margin, currentY, contentWidth, 6.5, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(6.5);
      doc.setFont('helvetica', 'bold');

      doc.text('Nº', margin + 2, currentY + 4.5);
      doc.text('NOME COMPLETO DO ATLETA', margin + 9, currentY + 4.5);
      doc.text('FILIAÇÃO (MÃE)', margin + 65, currentY + 4.5);
      doc.text('NASCIMENTO', margin + 104, currentY + 4.5);
      doc.text('CAT / N.', margin + 125, currentY + 4.5);
      doc.text('DOCUMENTO', margin + 142, currentY + 4.5);
      doc.text('MODALIDADE(S)', margin + 163, currentY + 4.5);

      currentY += 6.5;
    };

    cabecalhoTabela();

    let ultimoGrupoDelegacao = '';
    atletasFiltrados.forEach((atleta, index) => {
      const eqTag = temSeparacaoPorEquipe ? equipePrincipalAtleta.get(atleta.id) : undefined;
      const grupoChave = `${atleta.categoriaCalculada || 'LIVRE'} • ${atleta.sexo || 'MISTO'}${eqTag ? ` • ${eqTag}` : ''}`;
      const mudouGrupo = grupoChave !== ultimoGrupoDelegacao;

      if (mudouGrupo) {
        ultimoGrupoDelegacao = grupoChave;
        if (currentY > pageHeight - 45) {
          doc.addPage();
          currentY = 15;
          cabecalhoTabela();
        }

        // Faixa de Separação de Categoria, Naipe e Equipe
        doc.setFillColor(241, 245, 249);
        doc.rect(margin, currentY, contentWidth, 5.5, 'F');
        doc.setDrawColor(...CORES_JEGD.bordaSuave);
        doc.line(margin, currentY + 5.5, margin + contentWidth, currentY + 5.5);

        doc.setFontSize(6.2);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...CORES_JEGD.escuro);
        const grupoLabel = `DIVISÃO: ${(atleta.categoriaCalculada || 'LIVRE').toUpperCase()} • NAIPE: ${(atleta.sexo || 'MISTO').toUpperCase()}${eqTag ? ` • ${eqTag.toUpperCase()}` : ''}`;
        doc.text(grupoLabel, margin + 4, currentY + 3.8);

        currentY += 5.5;
      }

      if (currentY > pageHeight - 40) {
        doc.addPage();
        currentY = 15;
        cabecalhoTabela();
      }

      const rowH = 6.2;
      if (index % 2 === 0) {
        doc.setFillColor(...CORES_JEGD.fundoZebra);
        doc.rect(margin, currentY, contentWidth, rowH, 'F');
      }

      doc.setDrawColor(...CORES_JEGD.bordaSuave);
      doc.setLineWidth(0.2);
      doc.line(margin, currentY + rowH, margin + contentWidth, currentY + rowH);

      doc.setTextColor(...CORES_JEGD.escuro);
      doc.setFontSize(6.5);
      doc.setFont('helvetica', 'normal');

      // Nº
      const numStr = (index + 1).toString().padStart(2, '0');
      doc.text(numStr, margin + 2, currentY + 4.2);

      // Nome do Atleta
      doc.setFont('helvetica', 'bold');
      const nomeAtl = atleta.nomeCompleto.toUpperCase();
      doc.text(nomeAtl.slice(0, 32), margin + 9, currentY + 4.2);

      // Nome da Mãe
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...CORES_JEGD.grafite);
      const mae = atleta.nomeMae ? atleta.nomeMae.toUpperCase() : 'DECLARADA NA ESCOLA';
      doc.text(mae.slice(0, 22), margin + 65, currentY + 4.2);

      // Nascimento
      const dataNascStr = new Date(atleta.dataNascimento).toLocaleDateString('pt-BR');
      doc.text(dataNascStr, margin + 104, currentY + 4.2);

      // Categoria & Naipe
      const catRaw = atleta.categoriaCalculada || 'LIVRE';
      const cat = catRaw === 'PRE_MIRIM' ? 'P.MIR' : catRaw.slice(0, 4);
      const sexo = atleta.sexo === 'FEMININO' ? 'F' : 'M';
      doc.text(`${cat} (${sexo})`, margin + 125, currentY + 4.2);

      // Documento
      const docStr = (atleta.semDocumento || atleta.documentoTipo === 'SEM_DOCUMENTO' || atleta.documentoNumero === 'SEM DOCUMENTO')
        ? 'SEM DOC'
        : `${(atleta.documentoTipo || 'DOC').slice(0, 3)}: ${atleta.documentoNumero}`;
      doc.text(docStr.slice(0, 13), margin + 142, currentY + 4.2);

      // Modalidades (com identificação de Eq. A / Eq. B quando houver 2 equipes)
      const modsStr = atleta.modalidadesInscritas && atleta.modalidadesInscritas.length > 0
        ? atleta.modalidadesInscritas
            .map((m) => {
              const modKey = (m.modalidadeCodigo || m.modalidadeNome || '').toLowerCase();
              const eqLabel = equipePorAtletaMod.get(`${atleta.id}__${modKey}`);
              return eqLabel ? `${m.modalidadeNome} (${eqLabel.replace('Equipe ', 'Eq. ')})` : m.modalidadeNome;
            })
            .join(', ')
        : 'DELEGAÇÃO';
      doc.text(modsStr.slice(0, 22), margin + 163, currentY + 4.2);

      currentY += rowH;
    });

    // ============================================================
    // 4. BLOCO DE HOMOLOGAÇÃO & ASSINATURAS
    // ============================================================
    currentY += 8;
    if (currentY > pageHeight - 35) {
      doc.addPage();
      currentY = 20;
    }

    const colAssW = (contentWidth - 6) / 2;

    // Assinatura 1: Direção da Escola
    doc.setDrawColor(...CORES_JEGD.grafite);
    doc.setLineWidth(0.3);
    doc.line(margin + 10, currentY + 12, margin + colAssW - 10, currentY + 12);
    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...CORES_JEGD.escuro);
    doc.text('DIREÇÃO / SECRETARIA DA UNIDADE ESCOLAR', margin + colAssW / 2, currentY + 15.5, { align: 'center' });
    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...CORES_JEGD.textoMuted);
    doc.text('Assinatura e Carimbo Oficial da Instituição', margin + colAssW / 2, currentY + 18.5, { align: 'center' });

    // Assinatura 2: Coordenação SEMED
    const xSemed = margin + colAssW + 6;
    doc.line(xSemed + 10, currentY + 12, xSemed + colAssW - 10, currentY + 12);
    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...CORES_JEGD.escuro);
    doc.text('COORDENAÇÃO GERAL SEMED / JEGDS 2026', xSemed + colAssW / 2, currentY + 15.5, { align: 'center' });
    doc.setFontSize(5.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...CORES_JEGD.secundariaEscura);
    doc.text('Visto de Homologação da Delegação', xSemed + colAssW / 2, currentY + 18.5, { align: 'center' });

    const nomeArquivo = `Relatorio_Delegacao_JEGDS_${escola.sigla.replace(/\s+/g, '_')}${filtroModalidade && filtroModalidade !== 'TODAS' ? `_${filtroModalidade}` : ''}${filtroCategoria && filtroCategoria !== 'TODAS' ? `_${filtroCategoria}` : ''}.pdf`;
    abrirPdfNovaGuia(doc, nomeArquivo);
  }

  /**
   * Gera Relatório Geral Consolidado de Todos os Alunos Inscritos no Município
   * Agrupado por Etapa / Categoria, Modalidade e Naipe com Métricas Executivas
   */
  public static async gerarRelatorioGeralAtletas(
    escolas: Escola[],
    atletas: Atleta[],
    filtros?: {
      busca?: string;
      modalidade?: string;
      categoria?: string;
      sexo?: string;
      escolaId?: string;
    }
  ): Promise<void> {
    const doc = criarDocumentoA4('portrait');
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 12;
    const contentWidth = pageWidth - margin * 2;

    const logoBase64 = await this.getLogoBase64();
    const brasaoBase64 = await this.getBrasaoBase64();

    // Filtros
    let lista = [...atletas];
    if (filtros?.busca) {
      const q = filtros.busca.toLowerCase();
      lista = lista.filter(a => {
        const esc = escolas.find(e => e.id === a.escolaId);
        return a.nomeCompleto.toLowerCase().includes(q) ||
          (a.documentoNumero && a.documentoNumero.toLowerCase().includes(q)) ||
          (esc && esc.nome.toLowerCase().includes(q)) ||
          (esc && esc.sigla.toLowerCase().includes(q));
      });
    }
    if (filtros?.categoria && filtros.categoria !== 'TODAS') {
      lista = lista.filter(a => a.categoriaCalculada === filtros.categoria);
    }
    if (filtros?.sexo && filtros.sexo !== 'TODOS') {
      lista = lista.filter(a => a.sexo === filtros.sexo);
    }
    if (filtros?.escolaId && filtros.escolaId !== 'TODAS') {
      lista = lista.filter(a => a.escolaId === filtros.escolaId);
    }
    if (filtros?.modalidade && filtros.modalidade !== 'TODAS') {
      lista = lista.filter(a =>
        a.modalidadesInscritas?.some(m =>
          m.modalidadeNome.toLowerCase().includes(filtros.modalidade!.toLowerCase()) ||
          m.modalidadeCodigo === filtros.modalidade
        )
      );
    }

    // Ordenação: Categoria -> Modalidade -> Naipe -> Nome
    const ordemCat: Record<string, number> = { PRE_MIRIM: 1, MIRIM: 2, INFANTIL: 3, INFANTO: 4, JUNIOR: 5 };
    lista.sort((a, b) => {
      const cA = ordemCat[a.categoriaCalculada || ''] || 99;
      const cB = ordemCat[b.categoriaCalculada || ''] || 99;
      if (cA !== cB) return cA - cB;
      if (a.sexo !== b.sexo) return a.sexo === 'FEMININO' ? -1 : 1;
      return a.nomeCompleto.localeCompare(b.nomeCompleto);
    });

    const totalAlunos = lista.length;
    const totalMasc = lista.filter(a => a.sexo === 'MASCULINO').length;
    const totalFem = lista.filter(a => a.sexo === 'FEMININO').length;
    const totalSemDoc = lista.filter(a => a.semDocumento || a.documentoTipo === 'SEM_DOCUMENTO' || a.documentoNumero === 'SEM DOCUMENTO').length;
    const totalHomologados = lista.filter(a => a.conferidoPeloCoordenador).length;

    // Cabeçalho
    doc.setFillColor(...CORES_JEGD.primaria);
    doc.rect(margin, 10, contentWidth, 24, 'F');
    doc.setFillColor(...CORES_JEGD.destaqueOuro);
    doc.rect(margin, 33.3, contentWidth, 0.7, 'F');

    if (logoBase64) {
      try { doc.addImage(logoBase64, 'PNG', margin + 3, 11, 21, 21); } catch {}
    }
    if (brasaoBase64) {
      try { doc.addImage(brasaoBase64, 'PNG', pageWidth - margin - 24, 11, 21, 21); } catch {}
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('PREFEITURA DE GONÇALVES DIAS • SECRETARIA MUNICIPAL DE EDUCAÇÃO', pageWidth / 2, 16, { align: 'center' });

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.text('COMITÊ ORGANIZADOR OFICIAL • JOGOS ESCOLARES DE GONÇALVES DIAS - JEGDS 2026', pageWidth / 2, 21.5, { align: 'center' });

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.text('RELAÇÃO GERAL CONSOLIDADA DE ESTUDANTES-ATLETAS INSCRITOS', pageWidth / 2, 28, { align: 'center' });

    let currentY = 36.5;

    // Métricas Resumidas
    doc.setFillColor(...CORES_JEGD.fundoCinza);
    doc.roundedRect(margin, currentY, contentWidth, 18, 1.5, 1.5, 'FD');
    doc.setDrawColor(...CORES_JEGD.borda);
    doc.setLineWidth(0.25);
    doc.roundedRect(margin, currentY, contentWidth, 18, 1.5, 1.5, 'S');

    doc.setTextColor(...CORES_JEGD.escuro);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text(`TOTAL DE ALUNOS: ${totalAlunos}`, margin + 5, currentY + 6.5);
    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...CORES_JEGD.grafite);
    doc.text(`Masculino: ${totalMasc} | Feminino: ${totalFem} | Em Regularização: ${totalSemDoc} | Homologados: ${totalHomologados}`, margin + 5, currentY + 11.5);
    doc.text(`Data de Emissão: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')} • Sistema Oficial JEGDS`, margin + 5, currentY + 15.5);

    currentY += 21;

    const cabecalhoTabela = () => {
      doc.setFillColor(...CORES_JEGD.escuro);
      doc.rect(margin, currentY, contentWidth, 6, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(6);
      doc.setFont('helvetica', 'bold');

      doc.text('Nº', margin + 2, currentY + 4.2);
      doc.text('NOME COMPLETO DO ATLETA', margin + 8, currentY + 4.2);
      doc.text('ESCOLA', margin + 68, currentY + 4.2);
      doc.text('ETAPA / NAIPE', margin + 110, currentY + 4.2);
      doc.text('DOCUMENTO', margin + 138, currentY + 4.2);
      doc.text('MODALIDADE(S)', margin + 163, currentY + 4.2);

      currentY += 6;
    };

    cabecalhoTabela();

    let etapaAtual = '';

    for (let i = 0; i < lista.length; i++) {
      const a = lista[i];
      const esc = escolas.find(e => e.id === a.escolaId);
      const etapa = a.categoriaCalculada || 'LIVRE';

      // Quebra de página
      if (currentY + 8 > pageHeight - 20) {
        doc.addPage();
        currentY = 15;
        cabecalhoTabela();
      }

      // Separador de Etapa
      if (etapa !== etapaAtual) {
        etapaAtual = etapa;
        doc.setFillColor(...CORES_JEGD.fundoZebra);
        doc.rect(margin, currentY, contentWidth, 5.5, 'F');
        doc.setFontSize(6.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...CORES_JEGD.primaria);
        doc.text(`ETAPA ${etapa} • ${lista.filter(x => (x.categoriaCalculada || 'LIVRE') === etapa).length} ATLETAS`, margin + 4, currentY + 3.8);
        currentY += 5.5;
      }

      // Linha do atleta
      if (i % 2 === 0) {
        doc.setFillColor(250, 250, 250);
        doc.rect(margin, currentY, contentWidth, 5.2, 'F');
      }

      doc.setFontSize(5.8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...CORES_JEGD.escuro);

      doc.text((i + 1).toString().padStart(3, '0'), margin + 2, currentY + 3.6);
      doc.setFont('helvetica', 'bold');
      doc.text(a.nomeCompleto.toUpperCase().slice(0, 36), margin + 8, currentY + 3.6);
      doc.setFont('helvetica', 'normal');
      doc.text((esc?.sigla || esc?.nome || 'N/A').toUpperCase().slice(0, 22), margin + 68, currentY + 3.6);
      doc.text(`${a.categoriaCalculada || 'LIVRE'} (${a.sexo === 'FEMININO' ? 'FEM' : 'MASC'})`, margin + 110, currentY + 3.6);

      const isSemDoc = a.semDocumento || a.documentoTipo === 'SEM_DOCUMENTO' || a.documentoNumero === 'SEM DOCUMENTO';
      if (isSemDoc) {
        doc.setTextColor(180, 83, 9); // amber-700
        doc.setFont('helvetica', 'bold');
        doc.text('REGULARIZAÇÃO', margin + 138, currentY + 3.6);
      } else {
        doc.setTextColor(...CORES_JEGD.escuro);
        doc.text(`${a.documentoTipo || 'DOC'}: ${a.documentoNumero || 'N/A'}`.slice(0, 16), margin + 138, currentY + 3.6);
      }

      doc.setTextColor(...CORES_JEGD.grafite);
      const mods = a.modalidadesInscritas && a.modalidadesInscritas.length > 0
        ? a.modalidadesInscritas.map(m => m.modalidadeNome).join(', ')
        : 'Geral';
      doc.text(mods.slice(0, 22), margin + 163, currentY + 3.6);

      currentY += 5.2;
    }

    abrirPdfNovaGuia(doc, `Relatorio_Geral_Alunos_JEGDS_2026.pdf`);
  }

  /**
   * Gera Relatório Executivo Geral Consolidado com TODAS as Escolas,
   * distribuição por Categoria/Naipe, Pendências e Resumo por Modalidade.
   */
  public static async gerarRelatorioGeralTodasEscolas(
    escolas: Escola[],
    atletas: Atleta[],
    inscricoes: InscricaoEquipe[]
  ): Promise<void> {
    const doc = criarDocumentoA4('portrait');
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 12;
    const contentWidth = pageWidth - margin * 2;

    const logoBase64 = await this.getLogoBase64();
    const brasaoBase64 = await this.getBrasaoBase64();

    const escolasOrd = [...escolas].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const isSemDoc = (a: Atleta) =>
      Boolean(a.semDocumento || a.documentoTipo === 'SEM_DOCUMENTO' || a.documentoNumero === 'SEM DOCUMENTO');

    const linhasEscolas = escolasOrd.map((esc) => {
      const atls = atletas.filter((a) => a.escolaId === esc.id);
      const inscs = inscricoes.filter((i) => i.escolaId === esc.id);
      return {
        escola: esc,
        total: atls.length,
        masc: atls.filter((a) => a.sexo === 'MASCULINO').length,
        fem: atls.filter((a) => a.sexo === 'FEMININO').length,
        preMirim: atls.filter((a) => a.categoriaCalculada === 'PRE_MIRIM').length,
        mirim: atls.filter((a) => a.categoriaCalculada === 'MIRIM').length,
        infantil: atls.filter((a) => a.categoriaCalculada === 'INFANTIL').length,
        infanto: atls.filter((a) => a.categoriaCalculada === 'INFANTO').length,
        junior: atls.filter((a) => a.categoriaCalculada === 'JUNIOR').length,
        equipes: inscs.length,
        conferidos: atls.filter((a) => a.conferidoPeloCoordenador).length,
        semDoc: atls.filter(isSemDoc).length,
      };
    });

    const totais = {
      escolasAtivas: linhasEscolas.filter((l) => l.total > 0).length,
      total: atletas.length,
      masc: atletas.filter((a) => a.sexo === 'MASCULINO').length,
      fem: atletas.filter((a) => a.sexo === 'FEMININO').length,
      preMirim: atletas.filter((a) => a.categoriaCalculada === 'PRE_MIRIM').length,
      mirim: atletas.filter((a) => a.categoriaCalculada === 'MIRIM').length,
      infantil: atletas.filter((a) => a.categoriaCalculada === 'INFANTIL').length,
      infanto: atletas.filter((a) => a.categoriaCalculada === 'INFANTO').length,
      junior: atletas.filter((a) => a.categoriaCalculada === 'JUNIOR').length,
      equipes: inscricoes.length,
      conferidos: atletas.filter((a) => a.conferidoPeloCoordenador).length,
      semDoc: atletas.filter(isSemDoc).length,
    };

    // Cabeçalho oficial
    doc.setFillColor(...CORES_JEGD.primaria);
    doc.rect(margin, 10, contentWidth, 24, 'F');
    doc.setFillColor(...CORES_JEGD.destaqueOuro);
    doc.rect(margin, 33.3, contentWidth, 0.7, 'F');

    if (logoBase64) {
      try { doc.addImage(logoBase64, 'PNG', margin + 3, 11, 21, 21); } catch {}
    }
    if (brasaoBase64) {
      try { doc.addImage(brasaoBase64, 'PNG', pageWidth - margin - 24, 11, 21, 21); } catch {}
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('SECRETARIA MUNICIPAL DE EDUCAÇÃO • COMITÊ GERAL JEGDS 2026', pageWidth / 2, 16, { align: 'center' });
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.text('RELATÓRIO EXECUTIVO CONSOLIDADO — TODAS AS ESCOLAS PARTICIPANTES', pageWidth / 2, 22, { align: 'center' });
    doc.setFontSize(7);
    doc.text(
      `Emitido em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`,
      pageWidth / 2,
      28.5,
      { align: 'center' }
    );

    let y = 37;

    // Resumo Executivo (4 blocos)
    const boxW = (contentWidth - 6) / 4;
    const kpis = [
      { label: 'ESCOLAS ATIVAS', val: `${totais.escolasAtivas}/${escolas.length}` },
      { label: 'TOTAL DE ALUNOS', val: `${totais.total} (${totais.masc}M/${totais.fem}F)` },
      { label: 'EQUIPES FORMADAS', val: `${totais.equipes}` },
      { label: 'CONFERIDOS / SEM DOC', val: `${totais.conferidos} / ${totais.semDoc}` },
    ];
    kpis.forEach((k, idx) => {
      const x = margin + idx * (boxW + 2);
      doc.setFillColor(...CORES_JEGD.fundoCinza);
      doc.setDrawColor(...CORES_JEGD.borda);
      doc.roundedRect(x, y, boxW, 14, 1.5, 1.5, 'FD');
      doc.setFontSize(5.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...CORES_JEGD.textoMuted);
      doc.text(k.label, x + boxW / 2, y + 4.8, { align: 'center' });
      doc.setFontSize(8.5);
      doc.setTextColor(...CORES_JEGD.escuro);
      doc.text(k.val, x + boxW / 2, y + 11, { align: 'center' });
    });
    y += 18;

    // Tabela 1: Resumo por Escola
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...CORES_JEGD.escuro);
    doc.text('1. QUADRO COMPARATIVO POR ESCOLA', margin, y + 3);
    y += 5.5;

    const drawHeaderEscolas = () => {
      doc.setFillColor(...CORES_JEGD.escuro);
      doc.rect(margin, y, contentWidth, 6, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(6);
      doc.setFont('helvetica', 'bold');
      doc.text('ESCOLA', margin + 2, y + 4.1);
      doc.text('ALUNOS', margin + 66, y + 4.1, { align: 'center' });
      doc.text('M / F', margin + 80, y + 4.1, { align: 'center' });
      doc.text('P.M', margin + 93, y + 4.1, { align: 'center' });
      doc.text('MIR', margin + 103, y + 4.1, { align: 'center' });
      doc.text('INF', margin + 113, y + 4.1, { align: 'center' });
      doc.text('INFT', margin + 124, y + 4.1, { align: 'center' });
      doc.text('JUN', margin + 135, y + 4.1, { align: 'center' });
      doc.text('EQ.', margin + 147, y + 4.1, { align: 'center' });
      doc.text('CONF.', margin + 160, y + 4.1, { align: 'center' });
      doc.text('S/DOC', margin + 175, y + 4.1, { align: 'center' });
      y += 6;
    };

    drawHeaderEscolas();

    linhasEscolas.forEach((l, idx) => {
      if (y > pageHeight - 25) {
        doc.addPage();
        y = 15;
        drawHeaderEscolas();
      }
      if (idx % 2 === 0) {
        doc.setFillColor(...CORES_JEGD.fundoZebra);
        doc.rect(margin, y, contentWidth, 5.8, 'F');
      }
      doc.setDrawColor(...CORES_JEGD.bordaSuave);
      doc.line(margin, y + 5.8, margin + contentWidth, y + 5.8);

      doc.setFontSize(6.2);
      doc.setTextColor(...CORES_JEGD.escuro);
      doc.setFont('helvetica', 'bold');
      doc.text((l.escola.sigla || l.escola.nome).toUpperCase().slice(0, 30), margin + 2, y + 4);
      doc.text(String(l.total), margin + 66, y + 4, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.text(`${l.masc}/${l.fem}`, margin + 80, y + 4, { align: 'center' });
      doc.text(String(l.preMirim), margin + 93, y + 4, { align: 'center' });
      doc.text(String(l.mirim), margin + 103, y + 4, { align: 'center' });
      doc.text(String(l.infantil), margin + 113, y + 4, { align: 'center' });
      doc.text(String(l.infanto), margin + 124, y + 4, { align: 'center' });
      doc.text(String(l.junior), margin + 135, y + 4, { align: 'center' });
      doc.text(String(l.equipes), margin + 147, y + 4, { align: 'center' });
      doc.setTextColor(...CORES_JEGD.secundariaEscura);
      doc.text(String(l.conferidos), margin + 160, y + 4, { align: 'center' });
      doc.setTextColor(l.semDoc > 0 ? 185 : 100, l.semDoc > 0 ? 28 : 116, l.semDoc > 0 ? 28 : 139);
      doc.text(String(l.semDoc), margin + 175, y + 4, { align: 'center' });
      y += 5.8;
    });

    // Linha TOTAL GERAL
    doc.setFillColor(226, 232, 240);
    doc.rect(margin, y, contentWidth, 6.5, 'F');
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...CORES_JEGD.escuro);
    doc.text('TOTAL GERAL DO MUNICÍPIO', margin + 2, y + 4.4);
    doc.text(String(totais.total), margin + 66, y + 4.4, { align: 'center' });
    doc.text(`${totais.masc}/${totais.fem}`, margin + 80, y + 4.4, { align: 'center' });
    doc.text(String(totais.preMirim), margin + 93, y + 4.4, { align: 'center' });
    doc.text(String(totais.mirim), margin + 103, y + 4.4, { align: 'center' });
    doc.text(String(totais.infantil), margin + 113, y + 4.4, { align: 'center' });
    doc.text(String(totais.infanto), margin + 124, y + 4.4, { align: 'center' });
    doc.text(String(totais.junior), margin + 135, y + 4.4, { align: 'center' });
    doc.text(String(totais.equipes), margin + 147, y + 4.4, { align: 'center' });
    doc.text(String(totais.conferidos), margin + 160, y + 4.4, { align: 'center' });
    doc.text(String(totais.semDoc), margin + 175, y + 4.4, { align: 'center' });
    y += 12;

    // Tabela 2: Resumo por Modalidade
    const modMap = new Map<string, { nome: string; alunos: Set<string>; escolas: Set<string>; equipes: number }>();
    atletas.forEach((a) => {
      (a.modalidadesInscritas || []).forEach((m) => {
        const key = m.modalidadeCodigo || m.modalidadeNome;
        if (!modMap.has(key)) {
          modMap.set(key, { nome: m.modalidadeNome || key, alunos: new Set(), escolas: new Set(), equipes: 0 });
        }
        modMap.get(key)!.alunos.add(a.id);
        modMap.get(key)!.escolas.add(a.escolaId);
      });
    });
    inscricoes.forEach((i) => {
      const key = i.modalidadeCodigo || i.modalidadeNome;
      if (modMap.has(key)) modMap.get(key)!.equipes += 1;
    });

    const linhasMod = Array.from(modMap.values()).sort((a, b) => b.alunos.size - a.alunos.size);

    if (y > pageHeight - 40) {
      doc.addPage();
      y = 15;
    }

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...CORES_JEGD.escuro);
    doc.text('2. RESUMO POR MODALIDADE ESPORTIVA', margin, y + 3);
    y += 5.5;

    doc.setFillColor(...CORES_JEGD.escuro);
    doc.rect(margin, y, contentWidth, 6, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(6.2);
    doc.text('MODALIDADE', margin + 3, y + 4.1);
    doc.text('ESCOLAS PARTICIPANTES', margin + 95, y + 4.1, { align: 'center' });
    doc.text('EQUIPES', margin + 135, y + 4.1, { align: 'center' });
    doc.text('ATLETAS INSCRITOS', margin + 170, y + 4.1, { align: 'center' });
    y += 6;

    linhasMod.forEach((m, idx) => {
      if (y > pageHeight - 20) {
        doc.addPage();
        y = 15;
      }
      if (idx % 2 === 0) {
        doc.setFillColor(...CORES_JEGD.fundoZebra);
        doc.rect(margin, y, contentWidth, 5.8, 'F');
      }
      doc.setDrawColor(...CORES_JEGD.bordaSuave);
      doc.line(margin, y + 5.8, margin + contentWidth, y + 5.8);
      doc.setFontSize(6.5);
      doc.setTextColor(...CORES_JEGD.escuro);
      doc.setFont('helvetica', 'bold');
      doc.text(m.nome.toUpperCase(), margin + 3, y + 4);
      doc.setFont('helvetica', 'normal');
      doc.text(String(m.escolas.size), margin + 95, y + 4, { align: 'center' });
      doc.text(String(m.equipes), margin + 135, y + 4, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text(String(m.alunos.size), margin + 170, y + 4, { align: 'center' });
      y += 5.8;
    });

    abrirPdfNovaGuia(doc, `Relatorio_Geral_Todas_Escolas_JEGDS_2026.pdf`);
  }
}
