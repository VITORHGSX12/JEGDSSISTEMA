export type CategoriaIdade = 'PRE_MIRIM' | 'MIRIM' | 'INFANTIL' | 'INFANTO' | 'JUNIOR';

export const CATEGORIAS_IDADE_LISTA: CategoriaIdade[] = ['PRE_MIRIM', 'MIRIM', 'INFANTIL', 'INFANTO', 'JUNIOR'];

export const CATEGORIA_LABEL_MAP: Record<CategoriaIdade, string> = {
  PRE_MIRIM: 'Pré-Mirim',
  MIRIM: 'Mirim',
  INFANTIL: 'Infantil',
  INFANTO: 'Infanto',
  JUNIOR: 'Júnior',
};

export const CATEGORIA_FAIXA_MAP: Record<CategoriaIdade, string> = {
  PRE_MIRIM: '6 a 8 anos',
  MIRIM: '9 a 11 anos',
  INFANTIL: '12 a 14 anos',
  INFANTO: '15 a 17 anos',
  JUNIOR: '18 a 20 anos',
};

export const CATEGORIA_ORDEM_MAP: Record<string, number> = {
  PRE_MIRIM: 1,
  MIRIM: 2,
  INFANTIL: 3,
  INFANTO: 4,
  JUNIOR: 5,
};

export function formatarNomeCategoria(categoria?: string | null): string {
  if (!categoria) return 'LIVRE';
  const key = categoria.toUpperCase() as CategoriaIdade;
  return CATEGORIA_LABEL_MAP[key] || categoria;
}

export type Genero = 'MASCULINO' | 'FEMININO';

export type TipoDocumento = 'RG' | 'CERTIDAO' | 'SEM_DOCUMENTO';

export type RedeEscolar = 'MUNICIPAL' | 'ESTADUAL' | 'PARTICULAR' | 'FEDERAL';

export type StatusInscricao = 'PENDENTE' | 'VALIDADA' | 'REJEITADA';

export const OPCOES_SERIE_TURMA = [
  'Educação Infantil (Pré-Escola)',
  '1º Ano (Fundamental)',
  '2º Ano (Fundamental)',
  '3º Ano (Fundamental)',
  '4º Ano (Fundamental)',
  '5º Ano (Fundamental)',
  '6º Ano (Fundamental)',
  '7º Ano (Fundamental)',
  '8º Ano (Fundamental)',
  '9º Ano (Fundamental)',
  '1º Ano (Ensino Médio)',
  '2º Ano (Ensino Médio)',
  '3º Ano (Ensino Médio)',
  'EJA / Regular'
] as const;

export type ModalidadeCodigo =
  | 'atletismo'
  | 'xadrez'
  | 'futsal'
  | 'queimada'
  | 'futebol_campo'
  | 'voleibol'
  | 'beach_soccer'
  | 'tenis_mesa';

export interface Municipio {
  id: string;
  nome: string;
  sigla?: string;
  uf: string;
  slug: string;
  nomeEvento: string;
  siglaEvento: string;
  logoUrl?: string;
  brasaoUrl?: string;
  contatoSemed?: string;
  dominio?: string;             // Ex: "jesal.santoantoniodoslopes.ma.gov.br" ou "sal.jegdsistem.com"
  subdominio?: string;          // Ex: "sal", "gd", "archer", "eugeniobarros"
  dominiosAdicionais?: string[]; // Ex: ["jegds-sal.vercel.app", "jesal.com.br"]
  ativo: boolean;
  createdAt: string;
}

export interface ModalidadeConfig {
  id: string;
  municipioId?: string;
  codigo: ModalidadeCodigo;
  nome: string;
  tipo: 'COLETIVA' | 'INDIVIDUAL';
  dataEvento: string; // YYYY-MM-DD
  prazoInscricao: string; // YYYY-MM-DD (7 dias antes)
  categoriasPermitidas: CategoriaIdade[];
  sexosPermitidos: Genero[];
  minAtletas: number;
  maxAtletas: number;
  maxProvasPorAtleta: number;
  provasDisponiveis?: string[];
  descricao: string;
  localPadrao?: string;
}

export type PapelUsuario = 'SUPERADMIN' | 'COORDENADOR' | 'PROFESSOR' | 'MESARIO' | 'APOIO' | 'ARBITRO';

export type TipoRegistroControle =
  | 'ELEGIBILIDADE'
  | 'AGUA'
  | 'LANCHE'
  | 'TRANSPORTE_IDA'
  | 'TRANSPORTE_VOLTA'
  | 'CREDENCIAMENTO';

export interface RegistroControle {
  id: string;
  municipioId?: string;
  atletaId: string;
  tipo: TipoRegistroControle;
  timestamp: string; // ISO 8601
  registradoPor: string; // Nome ou ID do operador
  papelOperador?: PapelUsuario;
  escolaId?: string;
  detalhes?: string;
}

export interface Usuario {
  id: string;
  municipioId?: string | null;
  nome: string;
  email: string;
  cpf?: string;
  senhaHash?: string;
  telefone: string;
  papel: PapelUsuario;
  escolaId?: string | null;
  createdAt: string;
}

export interface DocumentosAluno {
  semDocumento?: boolean;
  foto3x4?: string; // Data URL / Base64
  documentoIdentidade?: string; // RG ou Certidão
  comprovanteMatricula?: string;
  autorizacaoPais?: string;
}

export interface Atleta {
  id: string;
  municipioId?: string;
  escolaId: string;
  nomeCompleto: string;
  dataNascimento: string; // YYYY-MM-DD
  sexo: Genero;
  semDocumento?: boolean;
  documentoTipo: TipoDocumento;
  documentoNumero: string;
  matricula: string;
  serieTurma: string;
  nomeMae?: string;
  telefoneContato: string;
  tipoSanguineo?: string;
  consentimentoResponsavel: boolean;
  cadastradoPor?: string; // Nome ou ID do professor
  categoriaCalculada?: CategoriaIdade;
  crachaToken?: string; // Token único criptografado/curto para leitura via QR Code
  modalidadesInscritas?: {
    modalidadeCodigo: ModalidadeCodigo;
    modalidadeNome: string;
    provas?: string[];
    status?: string;
  }[];
  conferidoPeloCoordenador?: boolean;
  observacaoCoordenador?: string;
  documentos: DocumentosAluno;
  fotoUrl?: string;
  documentoUrl?: string;
  ativo: boolean;
  createdAt: string;
}

export interface MembroComissao {
  id: string;
  municipioId?: string;
  escolaId: string;
  nomeCompleto: string;
  funcao: 'TECNICO' | 'AUXILIAR' | 'DELEGADO' | 'MASSAGISTA_FISIO';
  registroProfissional?: string; // CREF
  cpf: string;
  telefone: string;
  email: string;
}

export interface Escola {
  id: string;
  municipioId?: string;
  nome: string;
  sigla: string;
  inep: string;
  rede: RedeEscolar;
  bairro: string;
  endereco: string;
  responsavelNome: string;
  responsavelTelefone: string;
  loginEmail: string;
  senhaHash?: string;
  createdAt: string;
}

export interface InscricaoEquipe {
  id: string;
  municipioId?: string;
  escolaId: string;
  modalidadeCodigo: ModalidadeCodigo;
  modalidadeNome: string;
  categoria: CategoriaIdade;
  sexo: Genero;
  nomeEquipe?: string; // Nome personalizado para diferenciar equipes da mesma escola (ex: "Sulamita SEDE A")
  logoUrl?: string; // Logo / Escudo da equipe
  numeroEquipe?: number; // 1 ou 2 para Futebol e Futsal
  atletaIds: string[];
  provasPorAtleta?: Record<string, string[]>; // Para atletismo: atletaId -> ["100m", "salto"]
  comissaoIds: string[];
  status: StatusInscricao;
  motivoRejeicao?: string;
  parecerComite?: string;
  dataInscricao: string;
  dataHomologacao?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ComunicadoAviso {
  id: string;
  municipioId?: string;
  titulo: string;
  conteudo: string;
  categoria: 'REGULAMENTO' | 'CRONOGRAMA' | 'ALERTA' | 'RESULTADOS';
  dataPublicacao: string;
  urgente: boolean;
  autor: string;
}

export interface ProfessorPerfil {
  id: string;
  escolaId: string;
  nome: string;
  telefone?: string;
  createdAt: string;
}

export interface PerfilAtivoEscola {
  tipo: 'DIRECAO' | 'PROFESSOR';
  nome: string;
  id?: string;
}

export interface HomologacaoDirecao {
  homologado: boolean;
  dataHomologacao?: string;
  responsavelNome?: string;
  observacoes?: string;
}

