import { Escola, Atleta, MembroComissao, InscricaoEquipe } from '@/types/jegd';
import { FichaInscricaoService } from './pdf/ficha-inscricao';
import { SumulaChamadaService } from './pdf/sumula-chamada';
import { CrachaDobravelService } from './pdf/cracha-dobravel';
import { RelatorioDelegacaoService } from './pdf/relatorio-delegacao';

export {
  FichaInscricaoService,
  SumulaChamadaService,
  CrachaDobravelService,
  RelatorioDelegacaoService
};

/**
 * Fachada Central de Geração de PDFs JEGDS 2026
 * Preserva 100% de compatibilidade com todos os módulos e páginas do sistema
 */
export class JegdPdfGenerator {
  /**
   * Gera a Ficha Oficial de Inscrição da Equipe / Modalidade
   */
  public static async gerarFichaInscricao(
    escola: Escola,
    inscricao: InscricaoEquipe,
    atletas: Atleta[],
    comissao: MembroComissao[] = []
  ): Promise<void> {
    return FichaInscricaoService.gerarFichaInscricao(escola, inscricao, atletas, comissao);
  }

  /**
   * Gera a Lista de Chamada Oficial do Comitê Organizador (Súmula de Check-in e WxO)
   */
  public static async gerarListaChamadaOficial(
    modalidadeNome: string,
    categoria: string,
    sexo: string,
    dataJogo: string,
    atletasComEscola: { atleta: Atleta; escola: Escola; provas?: string[]; equipeId?: string; equipeLabel?: string }[]
  ): Promise<void> {
    return SumulaChamadaService.gerarListaChamadaOficial(
      modalidadeNome,
      categoria,
      sexo,
      dataJogo,
      atletasComEscola
    );
  }

  /**
   * Gera o Caderno Completo de uma Modalidade (Todas as Categorias em 1 só PDF)
   */
  public static async gerarCadernoModalidadeCompleto(
    modalidade: any,
    categoriasData: any[],
    options?: any
  ): Promise<void> {
    return SumulaChamadaService.gerarCadernoModalidadeCompleto(modalidade, categoriasData, options);
  }

  /**
   * Gera o Caderno Geral de Arbitragem com todas as modalidades reunidas em 1 PDF
   */
  public static async gerarCadernoGeralArbitragem(
    modalidadesCompletas: any[],
    options?: any
  ): Promise<void> {
    return SumulaChamadaService.gerarCadernoGeralArbitragem(modalidadesCompletas, options);
  }

  /**
   * Gera Caderno Exclusivo de Finais para uma Modalidade (Semifinais, 3º Lugar e Final)
   */
  public static async gerarCadernoFinaisModalidade(
    modalidade: any,
    categoriasData: any[],
    partidasFinais?: any[]
  ): Promise<void> {
    return SumulaChamadaService.gerarCadernoFinaisModalidade(modalidade, categoriasData, partidasFinais);
  }

  /**
   * Gera Caderno Geral de Finais com todas as modalidades reunidas em 1 PDF
   */
  public static async gerarCadernoGeralFinais(
    modalidadesCompletas: any[],
    partidasFinais?: any[]
  ): Promise<void> {
    return SumulaChamadaService.gerarCadernoGeralFinais(modalidadesCompletas, partidasFinais);
  }

  /**
   * Gera Caderno Oficial de Pista & Raias do Atletismo (Mirim -> Júnior, Raias + Folha Próxima Etapa + Final)
   */
  public static async gerarCadernoPistaAtletismo(params: {
    modalidade: any;
    categoriasData: any[];
    chaveamentosAtletismo?: any[];
    maxRaias?: number;
    filtroPares?: string[];
    provasFiltro?: string[];
    tituloEtapaPersonalizado?: string;
  }): Promise<void> {
    return SumulaChamadaService.gerarCadernoPistaAtletismo(params);
  }

  /**
   * Gera Súmula Individual Oficial filtrada para uma única Escola
   */
  public static async gerarSumulaEscolaIndividual(
    modalidadeNome: string,
    categoria: string,
    sexo: string,
    dataJogo: string,
    atletasComEscola: { atleta: Atleta; escola: Escola; provas?: string[] }[],
    escola: Escola,
    equipeLabel?: string
  ): Promise<void> {
    return SumulaChamadaService.gerarSumulaEscolaIndividual(
      modalidadeNome,
      categoria,
      sexo,
      dataJogo,
      atletasComEscola,
      escola,
      equipeLabel
    );
  }

  /**
   * Gera o Caderno Completo de Súmulas da Escola (todas as categorias em que a escola participa em 1 PDF)
   */
  public static async gerarCadernoSumulasEscola(
    escola: Escola,
    modalidadesCompletas: any[]
  ): Promise<void> {
    return SumulaChamadaService.gerarCadernoSumulasEscola(escola, modalidadesCompletas);
  }

  /**
   * Gera o Modelo Oficial Universal em Branco para preenchimento manual em campo/quadra
   */
  public static async gerarModeloManualUniversal(): Promise<void> {
    return SumulaChamadaService.gerarModeloManualUniversal();
  }

  /**
   * Gera o Modelo Oficial em Branco pré-formatado para uma Modalidade específica
   */
  public static async gerarModeloManualModalidade(
    modalidadeNome: string,
    categoria?: string,
    sexo?: string,
    dataJogo?: string
  ): Promise<void> {
    return SumulaChamadaService.gerarModeloManualModalidade(modalidadeNome, categoria, sexo, dataJogo);
  }

  /**
   * Gera Crachá Individual em PDF (Formato Dobrável Frente e Verso)
   */
  public static async gerarCrachaIndividual(
    atleta: Atleta,
    escola: Escola,
    professorNome?: string
  ): Promise<void> {
    return CrachaDobravelService.gerarCrachaIndividual(atleta, escola, professorNome);
  }

  /**
   * Gera Crachás Oficiais em Lote por Escola (4 Crachás Dobráveis Grandes por Folha A4 Paisagem)
   */
  public static async gerarCrachasEmLote(
    escola: Escola,
    atletas: Atleta[],
    modalidadeNome?: string,
    categoria?: string
  ): Promise<void> {
    return CrachaDobravelService.gerarCrachasEmLote(escola, atletas, modalidadeNome, categoria);
  }

  /**
   * Gera Todos os Crachás de Todas as Escolas (ou filtrados por modalidade/categoria)
   */
  public static async gerarTodosCrachasGeral(
    escolas: Escola[],
    atletas: Atleta[],
    opcoes?: {
      tituloLote?: string;
      nomeArquivo?: string;
      modalidadeNome?: string;
      categoria?: string;
    }
  ): Promise<void> {
    return CrachaDobravelService.gerarTodosCrachasGeral(escolas, atletas, opcoes);
  }

  /**
   * Gera Relatório Oficial em PDF do Lote (Geral ou Filtrado por Modalidade/Categoria/Naipe)
   */
  public static async gerarLoteCompletoEscola(
    escola: Escola,
    atletas: Atleta[],
    inscricoes: InscricaoEquipe[] = [],
    filtroModalidade?: string,
    filtroCategoria?: string,
    filtroSexo?: string
  ): Promise<void> {
    return RelatorioDelegacaoService.gerarLoteCompletoEscola(
      escola,
      atletas,
      inscricoes,
      filtroModalidade,
      filtroCategoria,
      filtroSexo
    );
  }
}
