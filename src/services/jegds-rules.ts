export type CategoriaEtariaJEGDS = 'PRE_MIRIM' | 'MIRIM' | 'INFANTIL' | 'INFANTO' | 'JUNIOR';
export type SexoJEGDS = 'MASCULINO' | 'FEMININO';
export type ModalidadeCodigoJEGDS =
  | 'atletismo'
  | 'xadrez'
  | 'futsal'
  | 'queimada'
  | 'futebol_campo'
  | 'voleibol'
  | 'beach_soccer'
  | 'tenis_mesa';

export interface ModalidadeInfo {
  codigo: ModalidadeCodigoJEGDS;
  nome: string;
  tipo: 'INDIVIDUAL' | 'COLETIVA';
  dataEvento: string; // YYYY-MM-DD
  prazoInscricaoPadrao: string; // YYYY-MM-DD
  limiteMaxElenco?: number;
  limiteMinElenco?: number;
}

export const MODALIDADES_JEGDS: Record<ModalidadeCodigoJEGDS, ModalidadeInfo> = {
  queimada: {
    codigo: 'queimada',
    nome: 'Queimada',
    tipo: 'COLETIVA',
    dataEvento: '2026-12-05',
    prazoInscricaoPadrao: '2026-11-28',
    limiteMinElenco: 8,
    limiteMaxElenco: 8
  },
  tenis_mesa: {
    codigo: 'tenis_mesa',
    nome: 'Tênis de Mesa',
    tipo: 'INDIVIDUAL',
    dataEvento: '2026-11-28',
    prazoInscricaoPadrao: '2026-11-21',
    limiteMaxElenco: 4
  },
  atletismo: {
    codigo: 'atletismo',
    nome: 'Atletismo',
    tipo: 'INDIVIDUAL',
    dataEvento: '2026-12-05',
    prazoInscricaoPadrao: '2026-11-28',
    limiteMaxElenco: 8
  },
  beach_soccer: {
    codigo: 'beach_soccer',
    nome: 'Beach Soccer',
    tipo: 'COLETIVA',
    dataEvento: '2026-12-05',
    prazoInscricaoPadrao: '2026-11-28',
    limiteMinElenco: 5,
    limiteMaxElenco: 10
  },
  futsal: {
    codigo: 'futsal',
    nome: 'Futsal',
    tipo: 'COLETIVA',
    dataEvento: '2026-12-12',
    prazoInscricaoPadrao: '2026-12-05',
    limiteMaxElenco: 10
  },
  xadrez: {
    codigo: 'xadrez',
    nome: 'Xadrez',
    tipo: 'INDIVIDUAL',
    dataEvento: '2026-11-28',
    prazoInscricaoPadrao: '2026-11-21',
    limiteMaxElenco: 4
  },
  futebol_campo: {
    codigo: 'futebol_campo',
    nome: 'Futebol de Campo',
    tipo: 'COLETIVA',
    dataEvento: '2026-12-05',
    prazoInscricaoPadrao: '2026-11-28',
    limiteMinElenco: 12,
    limiteMaxElenco: 22
  },
  voleibol: {
    codigo: 'voleibol',
    nome: 'Voleibol',
    tipo: 'COLETIVA',
    dataEvento: '2026-12-12',
    prazoInscricaoPadrao: '2026-12-05',
    limiteMaxElenco: 12
  }
};

export const PROVAS_ATLETISMO_POR_CATEGORIA: Record<CategoriaEtariaJEGDS, string[]> = {
  PRE_MIRIM: ['75m', '100m'],
  MIRIM: ['75m', '100m'],
  INFANTIL: ['75m', '100m', '200m', 'salto'],
  INFANTO: ['100m', '200m', '400m', '1000m', 'salto'],
  JUNIOR: ['100m', '200m', '400m', '1000m', 'salto']
};

export class JegdsRulesService {
  /**
   * Calcula a categoria etária exata a partir da data de nascimento.
   * Data de referência oficial: 31/12/2026.
   */
  public static calcularCategoria(
    dataNascimento: Date | string,
    dataReferencia: Date = new Date('2026-12-31T23:59:59Z')
  ): { categoria: CategoriaEtariaJEGDS | null; idade: number; mensagem: string } {
    const dataNasc = typeof dataNascimento === 'string' ? new Date(dataNascimento) : dataNascimento;

    if (isNaN(dataNasc.getTime())) {
      return { categoria: null, idade: 0, mensagem: 'Data de nascimento inválida.' };
    }

    // Cálculo da idade completada até 31/12/2026
    let idade = dataReferencia.getUTCFullYear() - dataNasc.getUTCFullYear();
    const mesRef = dataReferencia.getUTCMonth();
    const diaRef = dataReferencia.getUTCDate();
    const mesNasc = dataNasc.getUTCMonth();
    const diaNasc = dataNasc.getUTCDate();

    if (mesRef < mesNasc || (mesRef === mesNasc && diaRef < diaNasc)) {
      idade--;
    }

    if (idade >= 6 && idade <= 8) {
      return { categoria: 'PRE_MIRIM', idade, mensagem: `Pré-Mirim (${idade} anos em 31/12/2026)` };
    } else if (idade >= 9 && idade <= 11) {
      return { categoria: 'MIRIM', idade, mensagem: `Mirim (${idade} anos em 31/12/2026)` };
    } else if (idade >= 12 && idade <= 14) {
      return { categoria: 'INFANTIL', idade, mensagem: `Infantil (${idade} anos em 31/12/2026)` };
    } else if (idade >= 15 && idade <= 17) {
      return { categoria: 'INFANTO', idade, mensagem: `Infanto (${idade} anos em 31/12/2026)` };
    } else if (idade >= 18 && idade <= 20) {
      return { categoria: 'JUNIOR', idade, mensagem: `Junior (${idade} anos em 31/12/2026)` };
    } else {
      return {
        categoria: null,
        idade,
        mensagem: `Idade (${idade} anos) fora da faixa permitida pelo JEGDS 2026 (6 a 20 anos).`
      };
    }
  }

  /**
   * Valida a Matriz Oficial Modalidade x Categoria x Sexo
   * Lança erro ou retorna objeto de validação se for inválido.
   */
  public static validarMatriz(
    modalidade: ModalidadeCodigoJEGDS,
    categoria: CategoriaEtariaJEGDS,
    sexo: SexoJEGDS
  ): { valido: boolean; erro?: string } {
    // Regra 1: Modalidades que não existem para as categorias Pré-Mirim e Mirim
    const modalidadesSemPreMirimOuMirim: ModalidadeCodigoJEGDS[] = ['voleibol', 'beach_soccer', 'tenis_mesa'];
    if ((categoria === 'PRE_MIRIM' || categoria === 'MIRIM') && modalidadesSemPreMirimOuMirim.includes(modalidade)) {
      const nomeMod = MODALIDADES_JEGDS[modalidade]?.nome || modalidade;
      const nomeCat = categoria === 'PRE_MIRIM' ? 'Pré-Mirim' : 'Mirim';
      return {
        valido: false,
        erro: `A modalidade ${nomeMod} não existe para a categoria ${nomeCat}. É permitida apenas a partir do Infantil (12 anos).`
      };
    }

    // Regra 2: Modalidades que são exclusivamente MASCULINAS
    const modalidadesApenasMasculino: ModalidadeCodigoJEGDS[] = [
      'voleibol',
      'beach_soccer',
      'tenis_mesa'
    ];
    if (sexo === 'FEMININO' && modalidadesApenasMasculino.includes(modalidade)) {
      const nomeMod = MODALIDADES_JEGDS[modalidade]?.nome || modalidade;
      return {
        valido: false,
        erro: `A modalidade ${nomeMod} é disputada exclusivamente no naipe Masculino no JEGDS 2026.`
      };
    }

    // Regra 3: Modalidades em ambos os sexos permitidas (Masc e Fem)
    const modalidadesMascFem: ModalidadeCodigoJEGDS[] = ['atletismo', 'xadrez', 'futsal', 'queimada', 'futebol_campo'];
    if (modalidadesMascFem.includes(modalidade)) {
      return { valido: true };
    }

    // Se passou pelas validações acima para esportes apenas masc
    if (modalidadesApenasMasculino.includes(modalidade) && sexo === 'MASCULINO') {
      return { valido: true };
    }

    return { valido: false, erro: 'Combinação de modalidade, categoria e sexo inválida.' };
  }

  /**
   * Validação de provas de Atletismo
   * Máximo 2 provas por atleta e provas compatíveis com a categoria.
   */
  public static validarProvasAtletismo(
    categoria: CategoriaEtariaJEGDS,
    provas: string[]
  ): { valido: boolean; erro?: string } {
    if (!provas || provas.length === 0) {
      return { valido: false, erro: 'Selecione ao menos 1 prova de atletismo.' };
    }

    if (provas.length > 2) {
      return {
        valido: false,
        erro: `No Atletismo, cada atleta pode se inscrever em no máximo 2 provas. Você selecionou ${provas.length} provas.`
      };
    }

    const provasPermitidas = PROVAS_ATLETISMO_POR_CATEGORIA[categoria] || [];
    for (const p of provas) {
      const pNorm = p.toLowerCase().trim();
      const permitida = provasPermitidas.some(pp => pp.toLowerCase() === pNorm);
      if (!permitida) {
        return {
          valido: false,
          erro: `A prova "${p}" não está disponível para a categoria ${categoria}. Provas permitidas: ${provasPermitidas.join(', ')}.`
        };
      }
    }

    return { valido: true };
  }

  /**
   * Validação de limites de elenco por equipe
   */
  public static validarLimiteElenco(
    modalidade: ModalidadeCodigoJEGDS,
    quantidadeAtletas: number
  ): { valido: boolean; erro?: string } {
    const config = MODALIDADES_JEGDS[modalidade];
    if (!config) return { valido: true };

    if (config.limiteMaxElenco && quantidadeAtletas > config.limiteMaxElenco) {
      return {
        valido: false,
        erro: `O limite máximo de atletas para ${config.nome} é de ${config.limiteMaxElenco} atletas. Total selecionado: ${quantidadeAtletas}.`
      };
    }

    if (config.limiteMinElenco && quantidadeAtletas < config.limiteMinElenco) {
      return {
        valido: false,
        erro: `A modalidade ${config.nome} exige no mínimo ${config.limiteMinElenco} atletas no elenco. Total selecionado: ${quantidadeAtletas}.`
      };
    }

    return { valido: true };
  }

  /**
   * Validação do Art. 13 do Regulamento:
   * Cada estudante-atleta pode participar de no máximo 03 modalidades,
   * sendo até 02 modalidades individuais e 01 coletiva.
   */
  public static validarLimiteModalidadesAtleta(
    modalidadesCodigos: ModalidadeCodigoJEGDS[]
  ): { valido: boolean; erro?: string } {
    const unicas = Array.from(new Set(modalidadesCodigos));
    let coletivas = 0;
    let individuais = 0;

    for (const codigo of unicas) {
      const info = MODALIDADES_JEGDS[codigo];
      if (!info) continue;
      if (info.tipo === 'COLETIVA') coletivas++;
      else if (info.tipo === 'INDIVIDUAL') individuais++;
    }

    if (coletivas > 1) {
      return {
        valido: false,
        erro: 'Regra do Edital (Art. 13): cada estudante-atleta pode participar de no máximo 01 (uma) modalidade coletiva.'
      };
    }

    if (individuais > 2) {
      return {
        valido: false,
        erro: 'Regra do Edital (Art. 13): cada estudante-atleta pode participar de no máximo 02 (duas) modalidades individuais.'
      };
    }

    if (unicas.length > 3) {
      return {
        valido: false,
        erro: 'Regra do Edital (Art. 13): cada estudante-atleta pode participar de no máximo 03 (três) modalidades no total.'
      };
    }

    return { valido: true };
  }

  /**
   * Validação de Documento Obrigatório (RG ou Certidão)
   */
  public static validarDocumento(
    tipo: 'RG' | 'CERTIDAO',
    numero: string
  ): { valido: boolean; erro?: string } {
    if (!numero || numero.trim().length < 3) {
      return {
        valido: false,
        erro: 'O número do documento (RG ou Certidão de Nascimento) é obrigatório para homologação.'
      };
    }
    return { valido: true };
  }

  /**
   * Verifica se o prazo de inscrição de uma modalidade está expirado
   */
  public static isPrazoExpirado(
    prazoInscricao: Date | string,
    dataAtual: Date = new Date()
  ): boolean {
    const prazo = typeof prazoInscricao === 'string' ? new Date(`${prazoInscricao}T23:59:59`) : prazoInscricao;
    return dataAtual.getTime() > prazo.getTime();
  }

  /**
   * Retorna o número máximo de equipes permitidas por escola para uma modalidade
   * Futebol e Futsal permitem até 2 equipes por categoria e sexo.
   */
  public static getMaxEquipesPorModalidade(modalidade: ModalidadeCodigoJEGDS): number {
    if (modalidade === 'futsal' || modalidade === 'futebol_campo') {
      return 2;
    }
    return 1;
  }

  /**
   * Normaliza códigos de modalidade (aceita hífen ou underscore).
   */
  public static normalizarCodigoModalidade(codigo: string): string {
    return (codigo || '').trim().toLowerCase().replace(/-/g, '_');
  }

  /**
   * Retorna a etapa oficial do regulamento em que a modalidade é disputada.
   */
  public static getEtapaPorModalidade(modalidade: ModalidadeCodigoJEGDS | string): {
    etapa: number;
    etapaNome: string;
    dataEvento: string;
    prazoInscricao: string;
    descricao: string;
  } {
    const modNorm = this.normalizarCodigoModalidade(modalidade);
    if (modNorm === 'tenis_mesa' || modNorm === 'xadrez') {
      return {
        etapa: 1,
        etapaNome: '1ª ETAPA OFICIAL',
        dataEvento: '28/11/2026',
        prazoInscricao: '21/11/2026',
        descricao: 'Tênis de Mesa (até 4 atletas) e Xadrez (até 4 atletas)'
      };
    }
    if (
      modNorm === 'futebol_campo' ||
      modNorm === 'atletismo' ||
      modNorm === 'beach_soccer' ||
      modNorm === 'queimada'
    ) {
      return {
        etapa: 2,
        etapaNome: '2ª ETAPA OFICIAL',
        dataEvento: '05/12/2026',
        prazoInscricao: '28/11/2026',
        descricao: 'Futebol de Campo (até 2 times), Atletismo (até 8 atletas), Beach Soccer (5 a 10 atletas) e Queimada (8 atletas)'
      };
    }
    return {
      etapa: 3,
      etapaNome: '3ª ETAPA OFICIAL',
      dataEvento: '12/12/2026',
      prazoInscricao: '05/12/2026',
      descricao: 'Futsal (até 2 times) e Voleibol'
    };
  }

  /**
   * Validação de limite de equipes por escola para uma modalidade, categoria e sexo.
   * - Futsal e Futebol de Campo: até 2 equipes por categoria e sexo (Equipe 1 e Equipe 2).
   * - Todas as demais modalidades: no máximo 1 equipe por categoria e sexo.
   */
  public static validarLimiteEquipesEscola(
    modalidade: ModalidadeCodigoJEGDS,
    categoria: CategoriaEtariaJEGDS,
    sexo: SexoJEGDS,
    equipesExistentesEscola: { modalidadeCodigo: string; categoria: string; sexo: string; id: string; numeroEquipe?: number }[],
    equipeAtualId?: string | null
  ): { permitido: boolean; maxPermitidas: number; totalExistentes: number; erro?: string } {
    const maxPermitidas = this.getMaxEquipesPorModalidade(modalidade);
    const outrasEquipes = equipesExistentesEscola.filter(
      e =>
        e.modalidadeCodigo === modalidade &&
        e.categoria === categoria &&
        e.sexo === sexo &&
        e.id !== equipeAtualId
    );

    const totalExistentes = outrasEquipes.length;
    if (totalExistentes >= maxPermitidas) {
      const nomeMod = MODALIDADES_JEGDS[modalidade]?.nome || modalidade;
      const etapaInfo = this.getEtapaPorModalidade(modalidade);
      return {
        permitido: false,
        maxPermitidas,
        totalExistentes,
        erro: `Limite do Regulamento Atingido: A escola já possui ${totalExistentes} equipe(s) em ${nomeMod} ${categoria} (${sexo}). O regulamento oficial (${etapaInfo.etapaNome}) permite no máximo ${maxPermitidas} equipe(s) por categoria/sexo nesta modalidade.`
      };
    }

    return { permitido: true, maxPermitidas, totalExistentes };
  }

  /**
   * Normaliza texto para comparação sem acentos, pontuação e maiúsculas
   */
  public static normalizarTexto(texto: string): string {
    if (!texto) return '';
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Normaliza documento removendo pontuação
   */
  public static normalizarDocumento(doc: string): string {
    if (!doc) return '';
    return doc.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().trim();
  }

  /**
   * Identifica se o valor de matrícula é um Código de Atleta gerado automaticamente pelo sistema
   * (ex: JEGDS-2026-0589, JEGD-2026-0001, MAT-2026-001). Códigos automáticos não representam
   * identidade pessoal do aluno e nunca devem acusar duplicidade entre escolas.
   */
  public static isCodigoSistema(codigo?: string): boolean {
    if (!codigo) return false;
    const trimmed = codigo.trim().toUpperCase();
    return /^(?:[A-Z]{2,10}-\d{4}-\d{3,}|MAT-\d+)$/.test(trimmed);
  }

  /**
   * Avalia duplicidade de cadastro de estudante entre atletas cadastrados
   */
  public static compararDuplicidade(
    novo: { nomeCompleto: string; dataNascimento: string; documentoNumero?: string; matricula?: string; semDocumento?: boolean; escolaId?: string },
    existente: { id: string; nomeCompleto: string; dataNascimento: string; documentoNumero?: string; matricula?: string; escolaId: string; semDocumento?: boolean }
  ): { duplicado: boolean; motivo?: 'DOCUMENTO' | 'NOME_DATA_NASC' | 'MATRICULA'; descricao?: string } {
    const isDocSemDoc = (doc?: string, semDoc?: boolean) => {
      if (semDoc) return true;
      if (!doc) return true;
      const clean = doc.replace(/[^a-zA-Z0-9]/g, '').toLowerCase().trim();
      return !clean || clean === 'semdocumento' || clean === 'semdoc' || clean === 'pendente' || clean === 'naoinformado';
    };

    const docNovo = this.normalizarDocumento(novo.documentoNumero || '');
    const docExistente = this.normalizarDocumento(existente.documentoNumero || '');

    // 1. Coincidência estrita por Documento (RG / CPF / Certidão) — ignorando alunos declarados sem documento
    if (
      !isDocSemDoc(novo.documentoNumero, novo.semDocumento) &&
      !isDocSemDoc(existente.documentoNumero, existente.semDocumento) &&
      docNovo &&
      docExistente &&
      docNovo.length >= 4 &&
      docNovo === docExistente
    ) {
      return {
        duplicado: true,
        motivo: 'DOCUMENTO',
        descricao: `Documento idêntico já cadastrado (${existente.documentoNumero}).`
      };
    }

    // 2. Coincidência por Nome Completo + Data de Nascimento
    const nomeNovo = this.normalizarTexto(novo.nomeCompleto);
    const nomeExistente = this.normalizarTexto(existente.nomeCompleto);

    if (
      nomeNovo &&
      nomeExistente &&
      nomeNovo === nomeExistente &&
      novo.dataNascimento &&
      existente.dataNascimento &&
      novo.dataNascimento === existente.dataNascimento
    ) {
      return {
        duplicado: true,
        motivo: 'NOME_DATA_NASC',
        descricao: `Nome completo e Data de Nascimento idênticos (${existente.nomeCompleto} - ${existente.dataNascimento}).`
      };
    }

    // 3. Coincidência por Matrícula escolar manual (somente na mesma escola e ignorando código automático do sistema)
    const mesmaEscola = Boolean(novo.escolaId && existente.escolaId && novo.escolaId === existente.escolaId);
    const matNovo = this.normalizarTexto(novo.matricula || '');
    const matExistente = this.normalizarTexto(existente.matricula || '');
    if (
      mesmaEscola &&
      !this.isCodigoSistema(novo.matricula) &&
      !this.isCodigoSistema(existente.matricula) &&
      matNovo &&
      matExistente &&
      matNovo.length >= 3 &&
      matNovo === matExistente
    ) {
      return {
        duplicado: true,
        motivo: 'MATRICULA',
        descricao: `Número de matrícula escolar idêntico (${existente.matricula}).`
      };
    }

    return { duplicado: false };
  }
}

