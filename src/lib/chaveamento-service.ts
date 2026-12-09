import { Atleta, Escola, InscricaoEquipe, ModalidadeConfig } from '@/types/jegd';
import { FormatoChaveamento, PartidaEventoItem } from '@/types/eventos';
import { calcularClassificacaoPorChave } from '@/lib/eventos-service';
import { JegdsRulesService } from '@/services/jegds-rules';

// ============================================================
// NORMALIZAÇÃO & HELPERS
// ============================================================

export function normalizarCodigoModalidade(codigo: string): string {
  return (codigo || '').trim().toLowerCase().replace(/-/g, '_');
}

export function isModalidadeIndividual(codigo: string): boolean {
  const norm = normalizarCodigoModalidade(codigo);
  return norm === 'atletismo' || norm === 'xadrez' || norm === 'tenis_mesa';
}

export function parsePenaltis(detalhesPlacar?: string | null): { penA: number; penB: number } | null {
  if (!detalhesPlacar) return null;
  const m = detalhesPlacar.match(/PEN:\s*(\d+)\s*[x×]\s*(\d+)/i);
  if (!m) return null;
  return { penA: parseInt(m[1], 10), penB: parseInt(m[2], 10) };
}

export function formatarDetalhesPenaltis(penA: number, penB: number): string {
  return `PEN:${penA}x${penB}`;
}

export function formatarPlacarComPenaltis(
  placarA: number,
  placarB: number,
  detalhesPlacar?: string | null
): string {
  const pen = parsePenaltis(detalhesPlacar);
  if (pen) {
    return `${placarA} (${pen.penA}) × ${placarB} (${pen.penB})`;
  }
  return `${placarA} × ${placarB}`;
}

export interface ConfigColunasModalidade {
  permiteEmpate: boolean;
  grupoEstatisticas: string; // Ex: "Gols", "Sets", "Pontos"
  labelPro: string;
  labelContra: string;
  labelSaldo: string;
  notaPontuacao: string;
}

export function obterConfigColunasModalidade(modalidadeCodigo: string): ConfigColunasModalidade {
  const norm = normalizarCodigoModalidade(modalidadeCodigo);
  if (norm.includes('volei')) {
    return {
      permiteEmpate: false,
      grupoEstatisticas: 'Sets',
      labelPro: 'SP',
      labelContra: 'SC',
      labelSaldo: 'SS',
      notaPontuacao: 'Vitória 2×0: 3 pts · Vitória 2×1: 2 pts / 1 pt',
    };
  }
  if (norm.includes('basquete')) {
    return {
      permiteEmpate: false,
      grupoEstatisticas: 'Pontos',
      labelPro: 'PM',
      labelContra: 'PS',
      labelSaldo: 'SP',
      notaPontuacao: 'Pontuação oficial da modalidade',
    };
  }
  if (norm === 'tenis_mesa') {
    return {
      permiteEmpate: false,
      grupoEstatisticas: 'Sets',
      labelPro: 'SP',
      labelContra: 'SC',
      labelSaldo: 'SS',
      notaPontuacao: 'Vitória por sets conforme regulamento CBTM/JEGDS',
    };
  }
  if (norm === 'queimada') {
    return {
      permiteEmpate: false,
      grupoEstatisticas: 'Pontos',
      labelPro: 'PP',
      labelContra: 'PC',
      labelSaldo: 'SP',
      notaPontuacao: 'Vitória: 3 pts · Derrota: 0 pt',
    };
  }
  if (norm.includes('handebol')) {
    return {
      permiteEmpate: true,
      grupoEstatisticas: 'Gols',
      labelPro: 'GP',
      labelContra: 'GC',
      labelSaldo: 'SG',
      notaPontuacao: 'Vitória: 3 pts · Empate: 1 pt · Derrota: 0 pt',
    };
  }
  // Futsal, Futebol de Campo, Beach Soccer
  return {
    permiteEmpate: true,
    grupoEstatisticas: 'Gols',
    labelPro: 'GP',
    labelContra: 'GC',
    labelSaldo: 'SG',
    notaPontuacao: 'Vitória: 3 pts · Empate: 1 pt · Derrota: 0 pt',
  };
}

export interface FinalizacaoCampeonato {
  campeao?: { escolaId: string; nome: string; sigla: string } | null;
  vice?: { escolaId: string; nome: string; sigla: string } | null;
  terceiro?: { escolaId: string; nome: string; sigla: string } | null;
  artilheiro?: { nome: string; escolaSigla?: string; gols?: number } | null;
  observacao?: string | null;
  finalizadoEm: string;
}

export function gerarSeedAuditavel(): string {
  const now = new Date();
  const data = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `JEGDS-${data}-${rand}`;
}

/**
 * PRNG determinístico (Mulberry32) alimentado pela seed do sorteio.
 * Permite reproduzir e auditar exatamente o mesmo sorteio no Congresso Técnico.
 */
function criarPrng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function embaralharComSeed<T>(lista: T[], seed: string): T[] {
  const arr = [...lista];
  const rng = criarPrng(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function somarMinutosHorario(horaHHMM: string, minutos: number): string {
  const [hStr, mStr] = (horaHHMM || '08:00').split(':');
  const total = (parseInt(hStr, 10) || 8) * 60 + (parseInt(mStr, 10) || 0) + minutos;
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

// ============================================================
// TIPOS DO MOTOR DE AUDITORIA E CHAVEAMENTO
// ============================================================

export interface AtletaResumoChaveamento {
  id: string;
  nomeCompleto: string;
  dataNascimento: string;
  documentoTipo: string;
  documentoNumero: string;
  semDocumento: boolean;
  conferido: boolean;
  fotoUrl?: string;
}

export interface ParticipanteChaveamento {
  id: string; // escolaId (coletivas) ou atletaId (individuais)
  nome: string; // Nome da escola ou nome do atleta
  sigla: string; // Sigla da escola (ou "ATLETA • SIGLA")
  escolaId: string;
  escolaNome: string;
  escolaSigla: string;
  statusHomologacao: 'VALIDADA' | 'PENDENTE' | 'REJEITADA';
  totalAtletas?: number;
  atletasDetalhes?: AtletaResumoChaveamento[];
  provas?: string[];
  alertas: string[];
}

export interface AlertaAuditoria {
  nivel: 'INFO' | 'ALERTA' | 'CRITICO';
  titulo: string;
  detalhe: string;
}

export interface RelatorioAuditoriaChaveamento {
  modalidadeCodigo: string;
  modalidadeNome: string;
  categoria: string;
  sexo: string;
  individual: boolean;
  semaforo: 'OK' | 'ALERTA' | 'CRITICO';
  participantes: ParticipanteChaveamento[];
  alertas: AlertaAuditoria[];
  resumo: {
    totalParticipantes: number;
    validados: number;
    pendentes: number;
    irregularidadeElenco: number;
    semDocumento: number;
  };
  formatoRecomendado: FormatoChaveamento;
  descricaoFormatoRecomendado: string;
}

export interface GrupoChaveamento {
  nome: string; // "Grupo A", "Grupo B", "Grupo Único"
  participantes: ParticipanteChaveamento[];
}

export interface PartidaGeradaPayload {
  numeroJogo: number;
  modalidadeCodigo: string;
  modalidadeNome: string;
  categoria: string;
  sexo: string;
  fase: string;
  grupo: string | null;
  dataEvento: string;
  horario: string;
  local: string | null;
  escolaAId: string;
  escolaANome: string;
  escolaASigla: string;
  escolaBId: string;
  escolaBNome: string;
  escolaBSigla: string;
  observacao?: string | null;
}

// --- Atletismo (Olímpico em Raias / CBAt) ---
export interface RaiaAtletismo {
  raia: number;
  atletaId: string;
  atletaNome: string;
  escolaId: string;
  escolaNome?: string;
  escolaSigla: string;
  marca: string; // ex: "12.45s" ou "4.20m"
  posicao?: number | null;
  classificado?: boolean;
  tipoClassificacao?: 'Q' | 'q' | null;
}

export interface SerieAtletismo {
  numero: number;
  nome: string; // "Bateria 1" | "Final Direta (Bateria Única)"
  fase?: string;
  vagasDiretas?: number;
  raias: RaiaAtletismo[];
}

export interface FaseAtletismo {
  numero: number;
  nome: string; // "Eliminatórias" | "Quartas de Final" | "Semifinal" | "Final" | "Final Direta"
  tipo: 'ELIMINATORIA' | 'FINAL';
  maxRaias: number;
  vagasPorTempo?: number;
  series: SerieAtletismo[];
}

export interface ProvaAtletismoBalizamento {
  prova: string;
  provaEmRaias?: boolean;
  maxRaias?: number;
  series: SerieAtletismo[]; // Fase ativa/atual para retrocompatibilidade
  fases?: FaseAtletismo[];
  finalizada?: boolean;
  podio?: {
    ouro?: RaiaAtletismo | null;
    prata?: RaiaAtletismo | null;
    bronze?: RaiaAtletismo | null;
  } | null;
}

// --- Xadrez (FIDE / CBX - Suíço ou Berger) ---
export interface MesaXadrez {
  mesa: number;
  brancasId: string;
  brancasNome: string;
  brancasSigla: string;
  pretasId: string; // 'BYE' quando ímpar
  pretasNome: string;
  pretasSigla: string;
  resultado: 'PENDENTE' | '1-0' | '0-1' | '0.5-0.5' | 'BYE';
}

export interface RodadaXadrez {
  numero: number;
  mesas: MesaXadrez[];
}

export interface EstruturaXadrez {
  sistema: 'SUICO' | 'BERGER';
  totalRodadasPrevistas: number;
  jogadores: ParticipanteChaveamento[];
  rodadas: RodadaXadrez[];
}

export interface LinhaClassificacaoXadrez {
  id: string;
  nome: string;
  sigla: string;
  jogos: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  pontos: number;
  buchholz: number;
}

// ============================================================
// 1. AUDITORIA PRÉ-CHAVEAMENTO (REAL-TIME SOBRE AS INSCRIÇÕES)
// ============================================================

export function recomendarFormatoOficial(
  modalidadeCodigo: string,
  totalParticipantes: number
): { formato: FormatoChaveamento; descricao: string } {
  const norm = normalizarCodigoModalidade(modalidadeCodigo);

  if (norm === 'atletismo') {
    return {
      formato: 'BALIZAMENTO_ATLETISMO',
      descricao: 'Mata-mata olímpico por prova em baterias de até 5 raias (3 classificam por bateria / proporcional).',
    };
  }
  if (norm === 'xadrez') {
    return {
      formato: 'SUICO_XADREZ',
      descricao:
        totalParticipantes <= 6
          ? `Sistema Berger (todos contra todos) — padrão FIDE/JEBs para até 6 enxadristas.`
          : `Sistema Suíço (5 rodadas, desempate Buchholz) — padrão FIDE/CBX/JEBs.`,
    };
  }
  if (norm === 'tenis_mesa') {
    return {
      formato: 'GRUPOS_TENIS_MESA',
      descricao: 'Grupos de 3 a 4 atletas (evitando mesma escola) + Mata-Mata (padrão CBTM/JEBs).',
    };
  }

  if (totalParticipantes <= 2) {
    return {
      formato: 'FINAL_DIRETA',
      descricao: 'Final Direta (jogo único ou ida/volta) — padrão CBDE/JEBs para 2 equipes.',
    };
  }
  if (totalParticipantes <= 5) {
    return {
      formato: 'BERGER_UNICO',
      descricao: `Grupo Único em Tabela de Berger (${totalParticipantes} equipes, todos contra todos em rodadas balanceadas).`,
    };
  }
  if (totalParticipantes === 6) {
    return {
      formato: 'GRUPOS_MATA_MATA',
      descricao: '2 Grupos de 3 (A:3, B:3) → Semifinais cruzadas (1ºA×2ºB, 1ºB×2ºA) → 3º Lugar e Final.',
    };
  }
  if (totalParticipantes === 7) {
    return {
      formato: 'GRUPOS_MATA_MATA',
      descricao: '2 Grupos (A:4, B:3) → Semifinais cruzadas (1ºA×2ºB, 1ºB×2ºA) → 3º Lugar e Final.',
    };
  }
  if (totalParticipantes === 8) {
    return {
      formato: 'GRUPOS_MATA_MATA',
      descricao: '2 Grupos de 4 (A:4, B:4) → Semifinais cruzadas → 3º Lugar e Final.',
    };
  }
  return {
    formato: 'GRUPOS_MATA_MATA',
    descricao:
      totalParticipantes <= 12
        ? `${totalParticipantes <= 10 ? 3 : 4} Grupos balanceados → Fase Eliminatória (Quartas/Semis/Final).`
        : '4 Grupos balanceados → Quartas de Final → Semifinais → 3º Lugar e Final.',
  };
}

export function auditarCategoriaParaChaveamento(params: {
  modalidadeCodigo: string;
  modalidadeNome: string;
  categoria: string;
  sexo: string;
  escolas: Escola[];
  atletas: Atleta[];
  inscricoes: InscricaoEquipe[];
  modalidades?: ModalidadeConfig[];
}): RelatorioAuditoriaChaveamento {
  const { modalidadeCodigo, modalidadeNome, categoria, sexo, escolas, atletas, inscricoes, modalidades } = params;
  const norm = normalizarCodigoModalidade(modalidadeCodigo);
  const individual = isModalidadeIndividual(norm);

  const escolaMap = new Map(escolas.map((e) => [e.id, e]));
  const modConfig = modalidades?.find((m) => normalizarCodigoModalidade(m.codigo) === norm);
  const minAtletas = modConfig?.minAtletas ?? (individual ? 1 : 5);
  const maxAtletas = modConfig?.maxAtletas ?? (norm === 'queimada' ? 8 : 12);

  const alertas: AlertaAuditoria[] = [];
  const participantes: ParticipanteChaveamento[] = [];

  let validados = 0;
  let pendentes = 0;
  let irregularidadeElenco = 0;
  let semDocumentoTotal = 0;

  if (individual) {
    // Modalidades Individuais: participantes são os ATLETAS inscritos
    const atletasDaCat = atletas.filter((a) => {
      const catAtleta = a.categoriaCalculada || JegdsRulesService.calcularCategoria(a.dataNascimento).categoria;
      if (catAtleta !== categoria || a.sexo !== sexo) return false;
      return (a.modalidadesInscritas || []).some((m) => normalizarCodigoModalidade(m.modalidadeCodigo) === norm);
    });

    for (const atl of atletasDaCat) {
      const esc = escolaMap.get(atl.escolaId);
      const escNome = esc?.nome || atl.escolaId;
      const escSigla = esc?.sigla || escNome;
      const modInfo = (atl.modalidadesInscritas || []).find(
        (m) => normalizarCodigoModalidade(m.modalidadeCodigo) === norm
      );
      const partAlertas: string[] = [];

      const isSemDoc = Boolean(
        atl.semDocumento || atl.documentoTipo === 'SEM_DOCUMENTO' || atl.documentoNumero === 'SEM DOCUMENTO'
      );
      if (isSemDoc) {
        semDocumentoTotal++;
        partAlertas.push('Sem documento (RG/Certidão pendente)');
      }
      if (norm === 'atletismo' && (!modInfo?.provas || modInfo.provas.length === 0)) {
        partAlertas.push('Sem prova de Atletismo selecionada');
      }

      const status = atl.conferidoPeloCoordenador ? 'VALIDADA' : 'PENDENTE';
      if (status === 'VALIDADA') validados++;
      else pendentes++;

      participantes.push({
        id: atl.id,
        nome: atl.nomeCompleto,
        sigla: `${atl.nomeCompleto} (${escSigla})`,
        escolaId: atl.escolaId,
        escolaNome: escNome,
        escolaSigla: escSigla,
        statusHomologacao: status,
        totalAtletas: 1,
        atletasDetalhes: [
          {
            id: atl.id,
            nomeCompleto: atl.nomeCompleto,
            dataNascimento: atl.dataNascimento,
            documentoTipo: atl.documentoTipo,
            documentoNumero: atl.documentoNumero,
            semDocumento: isSemDoc,
            conferido: Boolean(atl.conferidoPeloCoordenador),
            fotoUrl: atl.documentos?.foto3x4,
          },
        ],
        provas: modInfo?.provas || [],
        alertas: partAlertas,
      });
    }
  } else {
    // Modalidades Coletivas: cada inscrição de equipe tem seu próprio ID único
    // Ordena por escola e, dentro da mesma escola, coloca a equipe com mais atletas / validada primeiro (Equipe A, B, C...)
    const inscsDaCat = inscricoes
      .filter(
        (i) => normalizarCodigoModalidade(i.modalidadeCodigo) === norm && i.categoria === categoria && i.sexo === sexo
      )
      .sort((a, b) => {
        if (a.escolaId !== b.escolaId) return a.escolaId.localeCompare(b.escolaId);
        const aVal = a.status === 'VALIDADA' ? 0 : 1;
        const bVal = b.status === 'VALIDADA' ? 0 : 1;
        if (aVal !== bVal) return aVal - bVal;
        return (b.atletaIds?.length || 0) - (a.atletaIds?.length || 0);
      });

    // Conta quantas inscrições cada escola possui nesta categoria para nomear sequencialmente (Equipe A, B, C...)
    const totalPorEscola = new Map<string, number>();
    for (const insc of inscsDaCat) {
      totalPorEscola.set(insc.escolaId, (totalPorEscola.get(insc.escolaId) || 0) + 1);
    }
    const indicePorEscola = new Map<string, number>();
    const escolasJaIncluidas = new Set<string>();

    for (let idx = 0; idx < inscsDaCat.length; idx++) {
      const insc = inscsDaCat[idx];
      const esc = escolaMap.get(insc.escolaId);
      const escNome = esc?.nome || insc.escolaId;
      const escSigla = esc?.sigla || escNome;

      const seqEscola = (indicePorEscola.get(insc.escolaId) || 0) + 1;
      indicePorEscola.set(insc.escolaId, seqEscola);
      const temMultiplas = (totalPorEscola.get(insc.escolaId) || 1) > 1;
      const letraEquipe = String.fromCharCode(64 + seqEscola); // 1 -> A, 2 -> B, 3 -> C...
      const numEqLabel = temMultiplas ? ` (Equipe ${letraEquipe})` : '';

      const qtd = insc.atletaIds?.length || 0;
      const partAlertas: string[] = [];

      if (qtd < minAtletas) {
        irregularidadeElenco++;
        partAlertas.push(`Abaixo do mínimo (${qtd}/${minAtletas} atletas)`);
      } else if (qtd > maxAtletas) {
        irregularidadeElenco++;
        partAlertas.push(`Acima do máximo (${qtd}/${maxAtletas} atletas)`);
      }

      const atletasDaEquipe = atletas.filter((a) => insc.atletaIds?.includes(a.id));
      const semDocEq = atletasDaEquipe.filter(
        (a) => a.semDocumento || a.documentoTipo === 'SEM_DOCUMENTO' || a.documentoNumero === 'SEM DOCUMENTO'
      ).length;
      if (semDocEq > 0) {
        semDocumentoTotal += semDocEq;
        partAlertas.push(`${semDocEq} aluno(s) sem documento`);
      }

      const status: 'VALIDADA' | 'PENDENTE' | 'REJEITADA' =
        insc.status === 'VALIDADA' ? 'VALIDADA' : insc.status === 'REJEITADA' ? 'REJEITADA' : 'PENDENTE';
      if (status === 'VALIDADA') validados++;
      else pendentes++;
      if (status !== 'VALIDADA') {
        partAlertas.push(`Homologação ${status}`);
      }

      // ID garantidamente único por inscrição (nunca colide mesmo com 2+ equipes da mesma escola)
      const participanteId = insc.id ? `${insc.escolaId}__${insc.id}` : `${insc.escolaId}__eq${seqEscola}_${idx}`;
      escolasJaIncluidas.add(insc.escolaId);

      participantes.push({
        id: participanteId,
        nome: `${escNome}${numEqLabel}`,
        sigla: `${escSigla}${numEqLabel}`,
        escolaId: insc.escolaId,
        escolaNome: escNome,
        escolaSigla: escSigla,
        statusHomologacao: status,
        totalAtletas: qtd,
        atletasDetalhes: [...atletasDaEquipe]
          .sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto, 'pt-BR'))
          .map((a) => ({
            id: a.id,
            nomeCompleto: a.nomeCompleto,
            dataNascimento: a.dataNascimento,
            documentoTipo: a.documentoTipo,
            documentoNumero: a.documentoNumero,
            semDocumento: Boolean(
              a.semDocumento || a.documentoTipo === 'SEM_DOCUMENTO' || a.documentoNumero === 'SEM DOCUMENTO'
            ),
            conferido: Boolean(a.conferidoPeloCoordenador),
            fotoUrl: a.documentos?.foto3x4,
          })),
        alertas: partAlertas,
      });
    }

    // Fallback: escolas com atletas na modalidade que não têm entrada em inscricoes
    const atletasOrfaosPorEscola = new Map<string, Atleta[]>();
    for (const a of atletas) {
      const catAtleta = a.categoriaCalculada || JegdsRulesService.calcularCategoria(a.dataNascimento).categoria;
      if (catAtleta !== categoria || a.sexo !== sexo) continue;
      if (escolasJaIncluidas.has(a.escolaId)) continue;
      const temMod = (a.modalidadesInscritas || []).some(
        (m) => normalizarCodigoModalidade(m.modalidadeCodigo) === norm
      );
      if (temMod) {
        if (!atletasOrfaosPorEscola.has(a.escolaId)) atletasOrfaosPorEscola.set(a.escolaId, []);
        atletasOrfaosPorEscola.get(a.escolaId)!.push(a);
      }
    }
    for (const [escId, lista] of atletasOrfaosPorEscola.entries()) {
      const esc = escolaMap.get(escId);
      const escNome = esc?.nome || escId;
      const escSigla = esc?.sigla || escNome;
      const partAlertas = ['Inscrição PENDENTE (detectada via atletas)'];
      if (lista.length < minAtletas) {
        irregularidadeElenco++;
        partAlertas.push(`Abaixo do mínimo (${lista.length}/${minAtletas})`);
      } else if (lista.length > maxAtletas) {
        irregularidadeElenco++;
        partAlertas.push(`Acima do máximo (${lista.length}/${maxAtletas})`);
      }
      pendentes++;
      participantes.push({
        id: escId,
        nome: escNome,
        sigla: escSigla,
        escolaId: escId,
        escolaNome: escNome,
        escolaSigla: escSigla,
        statusHomologacao: 'PENDENTE',
        totalAtletas: lista.length,
        atletasDetalhes: [...lista]
          .sort((a, b) => a.nomeCompleto.localeCompare(b.nomeCompleto, 'pt-BR'))
          .map((a) => ({
            id: a.id,
            nomeCompleto: a.nomeCompleto,
            dataNascimento: a.dataNascimento,
            documentoTipo: a.documentoTipo,
            documentoNumero: a.documentoNumero,
            semDocumento: Boolean(
              a.semDocumento || a.documentoTipo === 'SEM_DOCUMENTO' || a.documentoNumero === 'SEM DOCUMENTO'
            ),
            conferido: Boolean(a.conferidoPeloCoordenador),
            fotoUrl: a.documentos?.foto3x4,
          })),
        alertas: partAlertas,
      });
    }
  }

  participantes.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  // Gera alertas consolidados de auditoria
  if (participantes.length === 0) {
    alertas.push({
      nivel: 'CRITICO',
      titulo: 'Nenhum participante inscrito',
      detalhe: `Não há ${individual ? 'atletas' : 'equipes'} inscritos em ${modalidadeNome} • ${categoria} • ${sexo}.`,
    });
  } else if (participantes.length === 1 && norm !== 'atletismo') {
    alertas.push({
      nivel: 'CRITICO',
      titulo: 'Inscrição única (N = 1)',
      detalhe: `Apenas "${participantes[0].sigla}" está inscrito(a). Não é possível gerar confrontos — defina W.O./campeão único ou remanejamento no Congresso Técnico.`,
    });
  }

  if (pendentes > 0) {
    alertas.push({
      nivel: 'ALERTA',
      titulo: `${pendentes} participante(s) com homologação pendente`,
      detalhe: 'Você pode gerar a tabela normalmente em modo livre, mas recomenda-se homologar todas as equipes na aba Homologação antes de congelar o chaveamento.',
    });
  }

  if (irregularidadeElenco > 0) {
    alertas.push({
      nivel: 'ALERTA',
      titulo: `${irregularidadeElenco} equipe(s) fora do limite de elenco (${minAtletas} a ${maxAtletas} atletas)`,
      detalhe: 'Verifique os cards abaixo para identificar equipes abaixo do mínimo ou acima do máximo permitido pelo regulamento.',
    });
  }

  if (semDocumentoTotal > 0) {
    alertas.push({
      nivel: 'INFO',
      titulo: `${semDocumentoTotal} estudante(s) sem RG/Certidão anexado`,
      detalhe: 'A conferência documental deverá ser concluída antes da entrada em quadra/pista.',
    });
  }

  const semaforo: 'OK' | 'ALERTA' | 'CRITICO' = alertas.some((a) => a.nivel === 'CRITICO')
    ? 'CRITICO'
    : alertas.some((a) => a.nivel === 'ALERTA')
    ? 'ALERTA'
    : 'OK';

  const rec = recomendarFormatoOficial(norm, participantes.length);

  return {
    modalidadeCodigo: norm,
    modalidadeNome,
    categoria,
    sexo,
    individual,
    semaforo,
    participantes,
    alertas,
    resumo: {
      totalParticipantes: participantes.length,
      validados,
      pendentes,
      irregularidadeElenco,
      semDocumento: semDocumentoTotal,
    },
    formatoRecomendado: rec.formato,
    descricaoFormatoRecomendado: rec.descricao,
  };
}

// ============================================================
// 2. TABELA DE BERGER OFICIAL (TODOS CONTRA TODOS BALANCEADO)
// ============================================================

/**
 * Algoritmo oficial da Tabela de Berger (padrão CBDE / CBF / FIDE).
 * Garante rodadas balanceadas onde nenhuma equipe joga duas vezes na mesma rodada
 * e alterna mando de quadra/mesa.
 */
export function gerarTabelaBerger<T>(participantes: T[]): { rodada: number; confrontos: [T, T][] }[] {
  if (participantes.length < 2) return [];
  const lista: (T | null)[] = [...participantes];
  if (lista.length % 2 !== 0) {
    lista.push(null); // Folga (BYE)
  }

  const n = lista.length;
  const totalRodadas = n - 1;
  const metade = n / 2;
  const rodadas: { rodada: number; confrontos: [T, T][] }[] = [];

  const rotacionaveis = lista.slice(1);
  const fixo = lista[0];

  for (let r = 0; r < totalRodadas; r++) {
    const atual = [fixo, ...rotacionaveis];
    const confrontos: [T, T][] = [];

    for (let i = 0; i < metade; i++) {
      const a = atual[i];
      const b = atual[n - 1 - i];
      if (a !== null && b !== null) {
        // Alterna mando de campo/brancas na mesa 0 conforme Berger
        if (i === 0 && r % 2 === 1) {
          confrontos.push([b, a]);
        } else {
          confrontos.push([a, b]);
        }
      }
    }

    rodadas.push({ rodada: r + 1, confrontos });

    // Rotação horária mantendo o índice 0 fixo
    const ultimo = rotacionaveis.pop()!;
    rotacionaveis.unshift(ultimo);
  }

  return rodadas;
}

// ============================================================
// 3. SORTEIO DE GRUPOS OFICIAL (SEPARANDO MESMA ESCOLA)
// ============================================================

export function sortearGruposOficiais(
  participantes: ParticipanteChaveamento[],
  opts: { seed: string; forcarGrupoUnico?: boolean }
): GrupoChaveamento[] {
  const n = participantes.length;
  if (n === 0) return [];

  const embaralhados = embaralharComSeed(participantes, opts.seed);

  let numGrupos = 1;
  if (!opts.forcarGrupoUnico) {
    if (n >= 6 && n <= 8) numGrupos = 2;
    else if (n >= 9 && n <= 10) numGrupos = 3;
    else if (n >= 11) numGrupos = 4;
  }

  if (numGrupos === 1) {
    return [
      {
        nome: opts.forcarGrupoUnico ? 'Tabela Geral' : n === 2 ? 'Final Direta' : 'Grupo Único',
        participantes: embaralhados,
      },
    ];
  }

  const letras = ['Grupo A', 'Grupo B', 'Grupo C', 'Grupo D'];
  const grupos: GrupoChaveamento[] = Array.from({ length: numGrupos }, (_, idx) => ({
    nome: letras[idx] || `Grupo ${idx + 1}`,
    participantes: [],
  }));

  // Distribuição snake/balanceada evitando colocar mesma escola no mesmo grupo
  for (const part of embaralhados) {
    // Ordena grupos candidatos: 1º menor tamanho, 2º não conter a mesma escola
    const candidatos = [...grupos].sort((g1, g2) => {
      const g1TemEscola = g1.participantes.some((p) => p.escolaId === part.escolaId) ? 1 : 0;
      const g2TemEscola = g2.participantes.some((p) => p.escolaId === part.escolaId) ? 1 : 0;
      if (g1.participantes.length !== g2.participantes.length) {
        return g1.participantes.length - g2.participantes.length;
      }
      return g1TemEscola - g2TemEscola;
    });
    candidatos[0].participantes.push(part);
  }

  return grupos;
}

// ============================================================
// 4. GERADOR DE PARTIDAS (GRUPOS+MATA-MATA OU MATA-MATA DIRETO)
// ============================================================

export type SubModeloMataMata = 'LADOS_OPOSTOS' | 'QUARTAS_REPESCAGEM' | 'PADRAO_BYE';

export function descreverEstruturaMataMata(
  qtdParticipantes: number,
  subModelo: SubModeloMataMata
): { titulo: string; resumo: string } {
  const n = Math.max(0, qtdParticipantes);
  if (n <= 2) {
    return { titulo: 'Final Direta', resumo: '1 jogo decisivo' };
  }
  if (subModelo === 'LADOS_OPOSTOS') {
    const esq = Math.ceil(n / 2);
    const dir = Math.floor(n / 2);
    const faseIniGlobal = n > 16 ? 'PRELIMINAR' : n > 8 ? 'OITAVAS' : n > 4 ? 'QUARTAS' : 'SEMIFINAL';

    const calcLadoMinBye = (m: number) => {
      if (m <= 1) return { prel: 0, oit: 0, qua: 0, semi: 0, byes: 0 };
      const faseLocal = m > 16 ? 'PRELIMINAR' : m > 8 ? 'OITAVAS' : m > 4 ? 'QUARTAS' : m > 2 ? 'QUARTAS' : 'SEMIFINAL';
      if (m === 2) {
        return { prel: 0, oit: 0, qua: 0, semi: 1, byes: 0 };
      }
      if (faseLocal === 'QUARTAS') {
        return { prel: 0, oit: 0, qua: m - 2, semi: 1, byes: 4 - m };
      }
      const jIni = Math.floor(m / 2);
      const bIni = m % 2;
      const r = Math.ceil(m / 2);
      if (faseLocal === 'OITAVAS') {
        const qua = Math.max(0, r - 2);
        const r2 = Math.min(2, r);
        return { prel: 0, oit: jIni, qua, semi: Math.max(0, r2 - 1), byes: bIni };
      }
      const oit = Math.max(0, r - 4);
      const r2 = Math.min(4, r);
      const qua = Math.max(0, r2 - 2);
      const r3 = Math.min(2, r2);
      return { prel: jIni, oit, qua, semi: Math.max(0, r3 - 1), byes: bIni };
    };

    const l = calcLadoMinBye(esq);
    const r = calcLadoMinBye(dir);
    const prel = l.prel + r.prel;
    const oit = l.oit + r.oit;
    const qua = l.qua + r.qua;
    const semi = l.semi + r.semi;
    const byes = l.byes + r.byes;
    const partes = [];
    if (prel > 0) partes.push(`${prel} Prelim. (${prel * 2} jogam${byes > 0 ? ` · ${byes} BYE` : ''})`);
    if (oit > 0) {
      partes.push(`${oit} Oitavas (${oit * 2} jogam${prel === 0 && byes > 0 ? ` · ${byes} BYE` : ''})`);
    }
    if (qua > 0) {
      partes.push(
        `${qua} ${qua === 1 ? 'Quarta' : 'Quartas'}${prel === 0 && oit === 0 && byes > 0 ? ` (${byes} BYE)` : ''}`
      );
    }
    partes.push(`${semi} ${semi === 1 ? 'Semi' : 'Semis'}`, 'Final');
    return {
      titulo: 'Lados Opostos (Esq × Dir · BYE Mínimo)',
      resumo: partes.join(' · '),
    };
  }
  if (subModelo === 'QUARTAS_REPESCAGEM') {
    if (n >= 7 && n <= 12) {
      const oit = n - 6;
      const byesQ = Math.max(0, 6 - oit);
      return {
        titulo: '3 Quartas + 1 Melhor Perdedor',
        resumo: `${oit} Oitavas (${oit * 2} jogam) · ${byesQ} esperando · 3 Quartas · 1 melhor perd. → 2 Semis · Final`,
      };
    }
    if (n === 5 || n === 6) {
      const jogosQ = n === 6 ? 3 : 2;
      const byes = n === 6 ? 0 : 1;
      return {
        titulo: '3 Quartas + 1 Melhor Perdedor',
        resumo: `${jogosQ} Quartas${byes > 0 ? ` (${byes} BYE)` : ''} · 1 melhor perd. → 2 Semis · Final`,
      };
    }
  }

  // OPÇÃO 3: Chave Única Direta com BYE Mínimo (garante 2 Semifinais para n >= 4)
  if (n <= 4) {
    const jIni = Math.floor(n / 2);
    const byes = n % 2;
    const semi = Math.min(2, jIni);
    return {
      titulo: 'Chave Única (BYE Mínimo)',
      resumo: `${semi} ${semi === 1 ? 'Semi' : 'Semis'} (${semi * 2} jogam${byes > 0 ? ` · ${byes} BYE` : ''}) · Final`,
    };
  }
  if (n <= 8) {
    const jIni = n - 4;
    const byes = 8 - n;
    return {
      titulo: 'Chave Única (BYE Mínimo)',
      resumo: `${jIni} ${jIni === 1 ? 'Quarta' : 'Quartas'} (${jIni * 2} jogam${byes > 0 ? ` · ${byes} BYE` : ''}) · 2 Semis · Final`,
    };
  }
  const jIni = Math.floor(n / 2);
  const byes = n % 2;
  const r = Math.ceil(n / 2);
  if (n <= 16) {
    const qua = Math.max(0, r - 4);
    return {
      titulo: 'Chave Única (BYE Mínimo)',
      resumo: `${jIni} Oitavas (${jIni * 2} jogam${byes > 0 ? ` · ${byes} BYE` : ''}) · ${qua} ${qua === 1 ? 'Quarta' : 'Quartas'} · 2 Semis · Final`,
    };
  }
  const oit = Math.max(0, r - 8);
  const r2 = Math.min(8, r);
  const qua = Math.max(0, r2 - 4);
  return {
    titulo: 'Chave Única (BYE Mínimo)',
    resumo: `${jIni} Prelim. (${jIni * 2} jogam${byes > 0 ? ` · ${byes} BYE` : ''}) · ${oit} Oitavas · ${qua} Quartas · 2 Semis · Final`,
  };
}

export function gerarChaveamentoColetivoOuTenisMesa(params: {
  participantes: ParticipanteChaveamento[];
  gruposCustomizados?: GrupoChaveamento[];
  modalidadeCodigo: string;
  modalidadeNome: string;
  categoria: string;
  sexo: string;
  formato: 'GRUPOS_MATA_MATA' | 'MATA_MATA' | 'BERGER_UNICO' | 'FINAL_DIRETA' | 'GRUPOS_TENIS_MESA';
  subModeloMataMata?: SubModeloMataMata;
  seed: string;
  dataEvento: string;
  horaInicio: string;
  intervaloMinutos: number;
  quadras: string[];
  numeroJogoInicial: number;
  incluirTerceiroLugar?: boolean;
}): {
  grupos: GrupoChaveamento[];
  partidas: PartidaGeradaPayload[];
  layoutMataMata?: SubModeloMataMata;
} {
  const {
    participantes,
    gruposCustomizados,
    modalidadeCodigo,
    modalidadeNome,
    categoria,
    sexo,
    formato,
    subModeloMataMata = 'LADOS_OPOSTOS',
    seed,
    dataEvento,
    horaInicio,
    intervaloMinutos,
    quadras,
    numeroJogoInicial,
    incluirTerceiroLugar = true,
  } = params;

  const locais = quadras.map((q) => q.trim()).filter(Boolean);
  if (locais.length === 0) locais.push('Quadra Principal');

  const partidas: PartidaGeradaPayload[] = [];
  let numJogo = numeroJogoInicial;
  let slotIndex = 0;

  const proximoSlot = () => {
    const rodadaSlot = Math.floor(slotIndex / locais.length);
    const local = locais[slotIndex % locais.length];
    const horario = somarMinutosHorario(horaInicio, rodadaSlot * intervaloMinutos);
    slotIndex++;
    return { horario, local };
  };

  const alinharProximoHorario = () => {
    if (locais.length > 1 && slotIndex % locais.length !== 0) {
      slotIndex += locais.length - (slotIndex % locais.length);
    }
  };

  // --- MODO A: FINAL DIRETA (2 participantes, exceto quando Pontos Corridos explícito) ---
  if (formato === 'FINAL_DIRETA' || (participantes.length === 2 && formato !== 'BERGER_UNICO')) {
    const emb = embaralharComSeed(participantes, seed);
    const { horario, local } = proximoSlot();
    partidas.push({
      numeroJogo: numJogo++,
      modalidadeCodigo,
      modalidadeNome,
      categoria,
      sexo,
      fase: 'FINAL',
      grupo: null,
      dataEvento,
      horario,
      local,
      escolaAId: emb[0].id,
      escolaANome: emb[0].nome,
      escolaASigla: emb[0].sigla,
      escolaBId: emb[1].id,
      escolaBNome: emb[1].nome,
      escolaBSigla: emb[1].sigla,
      observacao: 'Final Direta (2 participantes inscritos)',
    });
    return { grupos: [{ nome: 'Final Direta', participantes: emb }], partidas };
  }

  // --- MODO B: MATA-MATA DIRETO (Lados Opostos, 3 Quartas + Repescagem ou BYE Tradicional) ---
  if (formato === 'MATA_MATA') {
    const vistosIds = new Set<string>();
    const participantesUnicos = participantes.filter((p) => {
      if (!p?.id || vistosIds.has(p.id)) return false;
      vistosIds.add(p.id);
      return true;
    });

    const embBruto = embaralharComSeed(participantesUnicos, seed);
    const n = embBruto.length;

    const separarEmMetades = (listaBase: ParticipanteChaveamento[], capEsq: number) => {
      const capDir = listaBase.length - capEsq;
      const porEsc = new Map<string, ParticipanteChaveamento[]>();
      for (const p of listaBase) {
        if (!porEsc.has(p.escolaId)) porEsc.set(p.escolaId, []);
        porEsc.get(p.escolaId)!.push(p);
      }
      const esq: ParticipanteChaveamento[] = [];
      const dir: ParticipanteChaveamento[] = [];
      const multi: ParticipanteChaveamento[][] = [];
      const singles: ParticipanteChaveamento[] = [];
      porEsc.forEach((arr) => (arr.length > 1 ? multi.push(arr) : singles.push(arr[0])));

      for (const arr of multi) {
        arr.forEach((p, idx) => {
          if (idx % 2 === 0 && esq.length < capEsq) esq.push(p);
          else if (dir.length < capDir) dir.push(p);
          else esq.push(p);
        });
      }
      for (const p of singles) {
        if (esq.length < capEsq) esq.push(p);
        else dir.push(p);
      }

      const evitarConfrontoMesmaEscola = (arr: ParticipanteChaveamento[]) => {
        for (let i = 0; i + 1 < arr.length; i += 2) {
          if (arr[i].escolaId === arr[i + 1].escolaId) {
            const swapIdx = arr.findIndex((c, idx) => idx > i + 1 && c.escolaId !== arr[i].escolaId);
            if (swapIdx !== -1) {
              const tmp = arr[i + 1];
              arr[i + 1] = arr[swapIdx];
              arr[swapIdx] = tmp;
            }
          }
        }
      };
      evitarConfrontoMesmaEscola(esq);
      evitarConfrontoMesmaEscola(dir);
      return { esq, dir };
    };

    const emitirFinais = (
      sA: { id?: string; label: string; participante?: ParticipanteChaveamento },
      sB: { id?: string; label: string; participante?: ParticipanteChaveamento },
      jogosSemiNums: number[]
    ) => {
      if (incluirTerceiroLugar && jogosSemiNums.length === 2) {
        const slotFin = locais.length >= 2 ? proximoSlot() : null;
        const slot3 = proximoSlot();
        partidas.push({
          numeroJogo: numJogo++,
          modalidadeCodigo,
          modalidadeNome,
          categoria,
          sexo,
          fase: 'TERCEIRO_LUGAR',
          grupo: null,
          dataEvento,
          horario: slot3.horario,
          local: slot3.local,
          escolaAId: `TBD_PERDEDOR_J${jogosSemiNums[0]}`,
          escolaANome: `Perdedor J${jogosSemiNums[0]}`,
          escolaASigla: `Perd. J${jogosSemiNums[0]}`,
          escolaBId: `TBD_PERDEDOR_J${jogosSemiNums[1]}`,
          escolaBNome: `Perdedor J${jogosSemiNums[1]}`,
          escolaBSigla: `Perd. J${jogosSemiNums[1]}`,
          observacao: 'Disputa de 3º Lugar',
        });
        const slotFinDef = slotFin || proximoSlot();
        partidas.push({
          numeroJogo: numJogo++,
          modalidadeCodigo,
          modalidadeNome,
          categoria,
          sexo,
          fase: 'FINAL',
          grupo: null,
          dataEvento,
          horario: slotFinDef.horario,
          local: slotFinDef.local,
          escolaAId: sA.participante ? sA.participante.id : sA.id || `TBD_${sA.label}`,
          escolaANome: sA.participante ? sA.participante.nome : sA.label,
          escolaASigla: sA.participante ? sA.participante.sigla : sA.label,
          escolaBId: sB.participante ? sB.participante.id : sB.id || `TBD_${sB.label}`,
          escolaBNome: sB.participante ? sB.participante.nome : sB.label,
          escolaBSigla: sB.participante ? sB.participante.sigla : sB.label,
          observacao: `FINAL — ${sA.label} × ${sB.label}`,
        });
      } else {
        const slotFin = proximoSlot();
        partidas.push({
          numeroJogo: numJogo++,
          modalidadeCodigo,
          modalidadeNome,
          categoria,
          sexo,
          fase: 'FINAL',
          grupo: null,
          dataEvento,
          horario: slotFin.horario,
          local: slotFin.local,
          escolaAId: sA.participante ? sA.participante.id : sA.id || `TBD_${sA.label}`,
          escolaANome: sA.participante ? sA.participante.nome : sA.label,
          escolaASigla: sA.participante ? sA.participante.sigla : sA.label,
          escolaBId: sB.participante ? sB.participante.id : sB.id || `TBD_${sB.label}`,
          escolaBNome: sB.participante ? sB.participante.nome : sB.label,
          escolaBSigla: sB.participante ? sB.participante.sigla : sB.label,
          observacao: `FINAL — ${sA.label} × ${sB.label}`,
        });
      }
    };

    type NodeArvoreMinBye =
      | { kind: 'TEAM'; p: ParticipanteChaveamento }
      | { kind: 'MATCH'; fase: string; grupo: string | null; a: NodeArvoreMinBye; b: NodeArvoreMinBye; numeroJogo?: number };

    const faseAberturaMinBye =
      n > 16 ? 'PRELIMINAR' : n > 8 ? 'OITAVAS' : n > 4 ? 'QUARTAS' : 'SEMIFINAL';

    const construirArvoreMinBye = (
      teams: ParticipanteChaveamento[],
      grupoLabel: string | null,
      alvoFinal: 'LADO' | 'GERAL'
    ): NodeArvoreMinBye[] => {
      const m = teams.length;
      if (m === 0) return [];
      if (m === 1) return [{ kind: 'TEAM', p: teams[0] }];

      const faseLocal =
        alvoFinal === 'LADO'
          ? m > 16
            ? 'PRELIMINAR'
            : m > 8
            ? 'OITAVAS'
            : m > 2
            ? 'QUARTAS'
            : 'SEMIFINAL'
          : faseAberturaMinBye;

      const mult = alvoFinal === 'GERAL' ? 2 : 1;
      const pool: NodeArvoreMinBye[] = [];

      if (faseLocal === 'QUARTAS') {
        // Garante exatamente 4 semifinalistas no modo GERAL (2 Semis) ou 2 no modo LADO (1 Semi),
        // evitando que uma equipe pule direto das Quartas para a Final (como ocorria com 5 ou 6 equipes).
        const alvoPosQuartas = 2 * mult;
        const qtdJogosQuartas = Math.max(1, m - alvoPosQuartas);
        const matches: NodeArvoreMinBye[] = [];
        for (let i = 0; i < qtdJogosQuartas * 2; i += 2) {
          matches.push({
            kind: 'MATCH',
            fase: 'QUARTAS',
            grupo: grupoLabel,
            a: { kind: 'TEAM', p: teams[i] },
            b: { kind: 'TEAM', p: teams[i + 1] },
          });
        }
        const byes: NodeArvoreMinBye[] = teams
          .slice(qtdJogosQuartas * 2)
          .map((p) => ({ kind: 'TEAM', p }));

        // Intercala BYEs com jogos das Quartas para distribuir igualmente entre as 2 Semifinais
        const maxLen = Math.max(byes.length, matches.length);
        for (let i = 0; i < maxLen; i++) {
          if (i < byes.length) pool.push(byes[i]);
          if (i < matches.length) pool.push(matches[i]);
        }
      } else {
        const qtdJogosAbertura = Math.floor(m / 2);
        if (m % 2 === 1) {
          pool.push({ kind: 'TEAM', p: teams[m - 1] });
        }
        for (let i = 0; i < qtdJogosAbertura * 2; i += 2) {
          pool.push({
            kind: 'MATCH',
            fase: faseLocal,
            grupo: grupoLabel,
            a: { kind: 'TEAM', p: teams[i] },
            b: { kind: 'TEAM', p: teams[i + 1] },
          });
        }
      }

      const etapasSeq: Array<{ fase: string; cap: number }> =
        faseLocal === 'PRELIMINAR'
          ? [
              { fase: 'OITAVAS', cap: 4 * mult },
              { fase: 'QUARTAS', cap: 2 * mult },
              { fase: 'SEMIFINAL', cap: 1 * mult },
            ]
          : faseLocal === 'OITAVAS'
          ? [
              { fase: 'QUARTAS', cap: 2 * mult },
              { fase: 'SEMIFINAL', cap: 1 * mult },
            ]
          : faseLocal === 'QUARTAS'
          ? [{ fase: 'SEMIFINAL', cap: 1 * mult }]
          : [];

      let cur = pool;
      for (const etapa of etapasSeq) {
        if (cur.length <= etapa.cap) continue;
        const jogosEtapa = Math.min(cur.length - etapa.cap, Math.floor(cur.length / 2));
        const prox: NodeArvoreMinBye[] = [];
        for (let i = 0; i < jogosEtapa * 2; i += 2) {
          prox.push({
            kind: 'MATCH',
            fase: etapa.fase,
            grupo: grupoLabel,
            a: cur[i],
            b: cur[i + 1],
          });
        }
        cur = [...prox, ...cur.slice(jogosEtapa * 2)];
      }
      return cur;
    };

    const emitirArvoreEmFases = (roots: NodeArvoreMinBye[]) => {
      const coletarMatches = (node: NodeArvoreMinBye, acc: NodeArvoreMinBye[] = []): NodeArvoreMinBye[] => {
        if (node.kind === 'MATCH') {
          coletarMatches(node.a, acc);
          coletarMatches(node.b, acc);
          acc.push(node);
        }
        return acc;
      };

      const todosNodes = roots.flatMap((r) => coletarMatches(r));
      const ORDEM_FASES_TREE = ['PRELIMINAR', 'OITAVAS', 'QUARTAS', 'SEMIFINAL'];
      const resolveRef = (node: NodeArvoreMinBye) => {
        if (node.kind === 'TEAM') {
          return { id: node.p.id, nome: node.p.nome, sigla: node.p.sigla };
        }
        return {
          id: `TBD_VENCEDOR_J${node.numeroJogo}`,
          nome: `Vencedor J${node.numeroJogo}`,
          sigla: `Vencedor J${node.numeroJogo}`,
        };
      };

      const jogosSemifinalNums: number[] = [];
      let jaEmitiuFase = false;
      for (const faseNome of ORDEM_FASES_TREE) {
        const daFase = todosNodes.filter(
          (nd): nd is Extract<NodeArvoreMinBye, { kind: 'MATCH' }> => nd.kind === 'MATCH' && nd.fase === faseNome
        );
        if (daFase.length === 0) continue;
        if (jaEmitiuFase) alinharProximoHorario();
        jaEmitiuFase = true;

        for (const nd of daFase) {
          const { horario, local } = proximoSlot();
          const jNum = numJogo++;
          nd.numeroJogo = jNum;
          if (faseNome === 'SEMIFINAL') jogosSemifinalNums.push(jNum);
          const refA = resolveRef(nd.a);
          const refB = resolveRef(nd.b);
          partidas.push({
            numeroJogo: jNum,
            modalidadeCodigo,
            modalidadeNome,
            categoria,
            sexo,
            fase: faseNome,
            grupo: nd.grupo,
            dataEvento,
            horario,
            local,
            escolaAId: refA.id,
            escolaANome: refA.nome,
            escolaASigla: refA.sigla,
            escolaBId: refB.id,
            escolaBNome: refB.nome,
            escolaBSigla: refB.sigla,
            observacao: nd.grupo ? `${nd.grupo} · ${faseNome}` : `${faseNome} — Jogo ${jNum}`,
          });
        }
      }

      return { resolveRef, jogosSemifinalNums };
    };

    // OPÇÃO 1: CHAVE DE LADOS OPOSTOS (Esquerda × Direita · BYE Mínimo convergindo para a Final no Centro)
    if (subModeloMataMata === 'LADOS_OPOSTOS' && n >= 4) {
      const { esq, dir } = separarEmMetades(embBruto, Math.ceil(n / 2));
      const rootEsq = construirArvoreMinBye(esq, 'Lado Esquerdo', 'LADO')[0];
      const rootDir = construirArvoreMinBye(dir, 'Lado Direito', 'LADO')[0];

      const { resolveRef, jogosSemifinalNums } = emitirArvoreEmFases([rootEsq, rootDir]);
      alinharProximoHorario();
      const finEsq = resolveRef(rootEsq);
      const finDir = resolveRef(rootDir);
      emitirFinais(
        { id: finEsq.id, label: finEsq.sigla },
        { id: finDir.id, label: finDir.sigla },
        jogosSemifinalNums
      );

      return {
        grupos: [
          { nome: 'Lado Esquerdo', participantes: esq },
          { nome: 'Lado Direito', participantes: dir },
        ],
        partidas,
        layoutMataMata: 'LADOS_OPOSTOS',
      };
    }

    // OPÇÃO 2: 3 QUARTAS + 1 MELHOR PERDEDOR NA SEMIFINAL (apenas 2 esperando nas Quartas p/ 10 times)
    if (subModeloMataMata === 'QUARTAS_REPESCAGEM' && n >= 5 && n <= 12 && n !== 8) {
      const { esq, dir } = separarEmMetades(embBruto, Math.ceil(n / 2));
      const emb = [...esq, ...dir];
      const slotsQuartas: { id?: string; label: string; participante?: ParticipanteChaveamento }[] = [];

      if (n >= 7) {
        // Ex.: 10 times -> 4 Oitavas (8 jogam) + 2 BYEs esperando = 6 times (3 Quartas)
        const qtdOitavas = n - 6;
        const qtdByesQ = 6 - qtdOitavas;
        const byesList = emb.slice(0, qtdByesQ);
        const jogamOit = emb.slice(qtdByesQ);

        const oitSlots: typeof slotsQuartas = [];
        for (let i = 0; i < jogamOit.length; i += 2) {
          const a = jogamOit[i];
          const b = jogamOit[i + 1];
          const { horario, local } = proximoSlot();
          const jNum = numJogo++;
          partidas.push({
            numeroJogo: jNum,
            modalidadeCodigo,
            modalidadeNome,
            categoria,
            sexo,
            fase: 'OITAVAS',
            grupo: null,
            dataEvento,
            horario,
            local,
            escolaAId: a.id,
            escolaANome: a.nome,
            escolaASigla: a.sigla,
            escolaBId: b.id,
            escolaBNome: b.nome,
            escolaBSigla: b.sigla,
            observacao: `OITAVAS — Jogo ${jNum}`,
          });
          oitSlots.push({ id: `TBD_VENCEDOR_J${jNum}`, label: `Vencedor J${jNum}` });
        }

        // Distribui os BYEs nas pontas das 3 Quartas (ex.: Q1 e Q3 ficam com os 2 esperando)
        const byeSlots = byesList.map((p) => ({ label: p.sigla, participante: p }));
        if (byeSlots.length === 2 && oitSlots.length === 4) {
          slotsQuartas.push(byeSlots[0], oitSlots[0], oitSlots[1], oitSlots[2], byeSlots[1], oitSlots[3]);
        } else {
          slotsQuartas.push(...byeSlots, ...oitSlots);
        }
        alinharProximoHorario();
      } else {
        // 5 ou 6 times direto nas Quartas (2 ou 3 jogos)
        slotsQuartas.push(...emb.map((p) => ({ label: p.sigla, participante: p })));
      }

      const slotsSemi: typeof slotsQuartas = [];
      let byeUnico5: (typeof slotsQuartas)[number] | null = null;
      if (slotsQuartas.length === 5) {
        byeUnico5 = slotsQuartas.shift()!;
      }

      for (let i = 0; i < slotsQuartas.length; i += 2) {
        const sA = slotsQuartas[i];
        const sB = slotsQuartas[i + 1];
        if (!sA || !sB) continue;
        const { horario, local } = proximoSlot();
        const jNum = numJogo++;
        partidas.push({
          numeroJogo: jNum,
          modalidadeCodigo,
          modalidadeNome,
          categoria,
          sexo,
          fase: 'QUARTAS',
          grupo: null,
          dataEvento,
          horario,
          local,
          escolaAId: sA.participante ? sA.participante.id : sA.id || `TBD_${sA.label}`,
          escolaANome: sA.participante ? sA.participante.nome : sA.label,
          escolaASigla: sA.participante ? sA.participante.sigla : sA.label,
          escolaBId: sB.participante ? sB.participante.id : sB.id || `TBD_${sB.label}`,
          escolaBNome: sB.participante ? sB.participante.nome : sB.label,
          escolaBSigla: sB.participante ? sB.participante.sigla : sB.label,
          observacao: `QUARTAS — ${sA.label} × ${sB.label}`,
        });
        slotsSemi.push({ id: `TBD_VENCEDOR_J${jNum}`, label: `Vencedor J${jNum}` });
      }

      if (byeUnico5) slotsSemi.push(byeUnico5);
      // Completa a 4ª vaga da Semifinal com o 1º Melhor Perdedor das Quartas
      if (slotsSemi.length === 3) {
        slotsSemi.splice(1, 0, {
          id: 'TBD_MELHOR_PERD_QUARTAS_1',
          label: '1º Melhor Perd. (Quartas)',
        });
      }

      alinharProximoHorario();
      const jogosSemifinalNums: number[] = [];
      const slotsFinal: typeof slotsQuartas = [];
      for (let i = 0; i < slotsSemi.length; i += 2) {
        const sA = slotsSemi[i];
        const sB = slotsSemi[i + 1];
        if (!sA || !sB) continue;
        const { horario, local } = proximoSlot();
        const jNum = numJogo++;
        jogosSemifinalNums.push(jNum);
        partidas.push({
          numeroJogo: jNum,
          modalidadeCodigo,
          modalidadeNome,
          categoria,
          sexo,
          fase: 'SEMIFINAL',
          grupo: null,
          dataEvento,
          horario,
          local,
          escolaAId: sA.participante ? sA.participante.id : sA.id || `TBD_${sA.label}`,
          escolaANome: sA.participante ? sA.participante.nome : sA.label,
          escolaASigla: sA.participante ? sA.participante.sigla : sA.label,
          escolaBId: sB.participante ? sB.participante.id : sB.id || `TBD_${sB.label}`,
          escolaBNome: sB.participante ? sB.participante.nome : sB.label,
          escolaBSigla: sB.participante ? sB.participante.sigla : sB.label,
          observacao: `SEMIFINAL — ${sA.label} × ${sB.label}`,
        });
        slotsFinal.push({ id: `TBD_VENCEDOR_J${jNum}`, label: `Vencedor J${jNum}` });
      }

      alinharProximoHorario();
      emitirFinais(slotsFinal[0], slotsFinal[1], jogosSemifinalNums);

      return {
        grupos: [
          {
            nome: `Chave 3 Quartas + Melhor Perdedor (${n} equipes)`,
            participantes: emb,
          },
        ],
        partidas,
        layoutMataMata: 'QUARTAS_REPESCAGEM',
      };
    }

    // OPÇÃO 3: Chave Única Direta com BYE Mínimo (garante 2 Semifinais para n >= 4)
    const { esq: poolEsq, dir: poolDir } = separarEmMetades(embBruto, Math.ceil(n / 2));
    const emb = [...poolEsq, ...poolDir];
    const totalByesMin = n >= 5 && n <= 8 ? 8 - n : n % 2;
    const numJogosPrimeiraFaseMin = n >= 5 && n <= 8 ? n - 4 : Math.floor(n / 2);

    const finalistas = construirArvoreMinBye(emb, null, 'GERAL');
    const { resolveRef: resolveRefGeral, jogosSemifinalNums: jogosSemisGeral } = emitirArvoreEmFases(finalistas);

    if (finalistas.length >= 2) {
      alinharProximoHorario();
      const finA = resolveRefGeral(finalistas[0]);
      const finB = resolveRefGeral(finalistas[1]);
      emitirFinais(
        { id: finA.id, label: finA.sigla },
        { id: finB.id, label: finB.sigla },
        jogosSemisGeral
      );
    }

    return {
      grupos: [
        {
          nome: `Chave Eliminatória (${n} participantes · ${numJogosPrimeiraFaseMin} jogo(s) na abertura + ${totalByesMin} BYE)`,
          participantes: emb,
        },
      ],
      partidas,
      layoutMataMata: 'PADRAO_BYE',
    };
  }

  // --- MODO C: GRUPOS (BERGER) + MATA-MATA OFICIAL ---
  const forcarGrupoUnico = formato === 'BERGER_UNICO' || participantes.length <= 5;
  const grupos =
    gruposCustomizados && gruposCustomizados.length > 0
      ? gruposCustomizados
      : sortearGruposOficiais(participantes, { seed, forcarGrupoUnico });

  // Gera rodadas de Berger intercalando grupos (Grupo A Rodada 1, Grupo B Rodada 1, ...)
  // para garantir descanso entre partidas de cada escola!
  const tabelasPorGrupo = grupos.map((g) => ({
    grupo: g.nome,
    rodadas: gerarTabelaBerger(g.participantes),
  }));
  const maxRodadas = Math.max(...tabelasPorGrupo.map((t) => t.rodadas.length), 0);

  for (let r = 0; r < maxRodadas; r++) {
    for (const tg of tabelasPorGrupo) {
      const rod = tg.rodadas[r];
      if (!rod) continue;
      for (const [a, b] of rod.confrontos) {
        const { horario, local } = proximoSlot();
        partidas.push({
          numeroJogo: numJogo++,
          modalidadeCodigo,
          modalidadeNome,
          categoria,
          sexo,
          fase: 'GRUPOS',
          grupo: tg.grupo,
          dataEvento,
          horario,
          local,
          escolaAId: a.id,
          escolaANome: a.nome,
          escolaASigla: a.sigla,
          escolaBId: b.id,
          escolaBNome: b.nome,
          escolaBSigla: b.sigla,
          observacao: `${tg.grupo} • ${rod.rodada}ª Rodada (Berger)`,
        });
      }
    }
  }

  // Cria fase eliminatória automática quando há 2+ grupos
  if (grupos.length === 2) {
    const slotSF1 = proximoSlot();
    const sf1Num = numJogo++;
    partidas.push({
      numeroJogo: sf1Num,
      modalidadeCodigo,
      modalidadeNome,
      categoria,
      sexo,
      fase: 'SEMIFINAL',
      grupo: null,
      dataEvento,
      horario: slotSF1.horario,
      local: slotSF1.local,
      escolaAId: 'TBD_1_Grupo A',
      escolaANome: '1º Colocado Grupo A',
      escolaASigla: '1º Grupo A',
      escolaBId: 'TBD_2_Grupo B',
      escolaBNome: '2º Colocado Grupo B',
      escolaBSigla: '2º Grupo B',
      observacao: 'Semifinal 1 (Cruzamento Oficial 1ºA × 2ºB)',
    });

    const slotSF2 = proximoSlot();
    const sf2Num = numJogo++;
    partidas.push({
      numeroJogo: sf2Num,
      modalidadeCodigo,
      modalidadeNome,
      categoria,
      sexo,
      fase: 'SEMIFINAL',
      grupo: null,
      dataEvento,
      horario: slotSF2.horario,
      local: slotSF2.local,
      escolaAId: 'TBD_1_Grupo B',
      escolaANome: '1º Colocado Grupo B',
      escolaASigla: '1º Grupo B',
      escolaBId: 'TBD_2_Grupo A',
      escolaBNome: '2º Colocado Grupo A',
      escolaBSigla: '2º Grupo A',
      observacao: 'Semifinal 2 (Cruzamento Oficial 1ºB × 2ºA)',
    });

    if (incluirTerceiroLugar) {
      const slotFin = locais.length >= 2 ? proximoSlot() : null;
      const slot3 = proximoSlot();
      partidas.push({
        numeroJogo: numJogo++,
        modalidadeCodigo,
        modalidadeNome,
        categoria,
        sexo,
        fase: 'TERCEIRO_LUGAR',
        grupo: null,
        dataEvento,
        horario: slot3.horario,
        local: slot3.local,
        escolaAId: `TBD_PERDEDOR_J${sf1Num}`,
        escolaANome: `Perdedor Semifinal 1 (J${sf1Num})`,
        escolaASigla: `Perd. SF1`,
        escolaBId: `TBD_PERDEDOR_J${sf2Num}`,
        escolaBNome: `Perdedor Semifinal 2 (J${sf2Num})`,
        escolaBSigla: `Perd. SF2`,
        observacao: 'Disputa de 3º Lugar',
      });
      const slotFinalDef = slotFin || proximoSlot();
      partidas.push({
        numeroJogo: numJogo++,
        modalidadeCodigo,
        modalidadeNome,
        categoria,
        sexo,
        fase: 'FINAL',
        grupo: null,
        dataEvento,
        horario: slotFinalDef.horario,
        local: slotFinalDef.local,
        escolaAId: `TBD_VENCEDOR_J${sf1Num}`,
        escolaANome: `Vencedor Semifinal 1 (J${sf1Num})`,
        escolaASigla: `Venc. SF1`,
        escolaBId: `TBD_VENCEDOR_J${sf2Num}`,
        escolaBNome: `Vencedor Semifinal 2 (J${sf2Num})`,
        escolaBSigla: `Venc. SF2`,
        observacao: 'Grande Final',
      });
    } else {
      const slotFin = proximoSlot();
      partidas.push({
        numeroJogo: numJogo++,
        modalidadeCodigo,
        modalidadeNome,
        categoria,
        sexo,
        fase: 'FINAL',
        grupo: null,
        dataEvento,
        horario: slotFin.horario,
        local: slotFin.local,
        escolaAId: `TBD_VENCEDOR_J${sf1Num}`,
        escolaANome: `Vencedor Semifinal 1 (J${sf1Num})`,
        escolaASigla: `Venc. SF1`,
        escolaBId: `TBD_VENCEDOR_J${sf2Num}`,
        escolaBNome: `Vencedor Semifinal 2 (J${sf2Num})`,
        escolaBSigla: `Venc. SF2`,
        observacao: 'Grande Final',
      });
    }
  } else if (grupos.length >= 3) {
    // 3 ou 4 grupos → Semifinais (1ºA × 1ºB ou melhor 2º, etc.) + 3º Lugar + Final
    const slotSF1 = proximoSlot();
    const sf1Num = numJogo++;
    partidas.push({
      numeroJogo: sf1Num,
      modalidadeCodigo,
      modalidadeNome,
      categoria,
      sexo,
      fase: 'SEMIFINAL',
      grupo: null,
      dataEvento,
      horario: slotSF1.horario,
      local: slotSF1.local,
      escolaAId: 'TBD_1_Grupo A',
      escolaANome: '1º Colocado Grupo A',
      escolaASigla: '1º Grupo A',
      escolaBId: grupos.length === 4 ? 'TBD_1_Grupo C' : 'TBD_MELHOR_2',
      escolaBNome: grupos.length === 4 ? '1º Colocado Grupo C' : 'Melhor 2º Colocado (Índice Técnico)',
      escolaBSigla: grupos.length === 4 ? '1º Grupo C' : 'Melhor 2º',
      observacao: 'Semifinal 1',
    });

    const slotSF2 = proximoSlot();
    const sf2Num = numJogo++;
    partidas.push({
      numeroJogo: sf2Num,
      modalidadeCodigo,
      modalidadeNome,
      categoria,
      sexo,
      fase: 'SEMIFINAL',
      grupo: null,
      dataEvento,
      horario: slotSF2.horario,
      local: slotSF2.local,
      escolaAId: 'TBD_1_Grupo B',
      escolaANome: '1º Colocado Grupo B',
      escolaASigla: '1º Grupo B',
      escolaBId: grupos.length === 4 ? 'TBD_1_Grupo D' : 'TBD_1_Grupo C',
      escolaBNome: grupos.length === 4 ? '1º Colocado Grupo D' : '1º Colocado Grupo C',
      escolaBSigla: grupos.length === 4 ? '1º Grupo D' : '1º Grupo C',
      observacao: 'Semifinal 2',
    });

    if (incluirTerceiroLugar) {
      const slotFin = locais.length >= 2 ? proximoSlot() : null;
      const slot3 = proximoSlot();
      partidas.push({
        numeroJogo: numJogo++,
        modalidadeCodigo,
        modalidadeNome,
        categoria,
        sexo,
        fase: 'TERCEIRO_LUGAR',
        grupo: null,
        dataEvento,
        horario: slot3.horario,
        local: slot3.local,
        escolaAId: `TBD_PERDEDOR_J${sf1Num}`,
        escolaANome: `Perdedor SF1 (J${sf1Num})`,
        escolaASigla: 'Perd. SF1',
        escolaBId: `TBD_PERDEDOR_J${sf2Num}`,
        escolaBNome: `Perdedor SF2 (J${sf2Num})`,
        escolaBSigla: 'Perd. SF2',
        observacao: 'Disputa de 3º Lugar',
      });
      const slotFinalDef = slotFin || proximoSlot();
      partidas.push({
        numeroJogo: numJogo++,
        modalidadeCodigo,
        modalidadeNome,
        categoria,
        sexo,
        fase: 'FINAL',
        grupo: null,
        dataEvento,
        horario: slotFinalDef.horario,
        local: slotFinalDef.local,
        escolaAId: `TBD_VENCEDOR_J${sf1Num}`,
        escolaANome: `Vencedor SF1 (J${sf1Num})`,
        escolaASigla: 'Venc. SF1',
        escolaBId: `TBD_VENCEDOR_J${sf2Num}`,
        escolaBNome: `Vencedor SF2 (J${sf2Num})`,
        escolaBSigla: 'Venc. SF2',
        observacao: 'Grande Final',
      });
    } else {
      const slotFin = proximoSlot();
      partidas.push({
        numeroJogo: numJogo++,
        modalidadeCodigo,
        modalidadeNome,
        categoria,
        sexo,
        fase: 'FINAL',
        grupo: null,
        dataEvento,
        horario: slotFin.horario,
        local: slotFin.local,
        escolaAId: `TBD_VENCEDOR_J${sf1Num}`,
        escolaANome: `Vencedor SF1 (J${sf1Num})`,
        escolaASigla: 'Venc. SF1',
        escolaBId: `TBD_VENCEDOR_J${sf2Num}`,
        escolaBNome: `Vencedor SF2 (J${sf2Num})`,
        escolaBSigla: 'Venc. SF2',
        observacao: 'Grande Final',
      });
    }
  }

  return { grupos, partidas };
}

// ============================================================
// 5. AVANÇO AUTOMÁTICO DE CLASSIFICADOS PARA O MATA-MATA
// ============================================================

export function calcularAtualizacoesAvancoMataMata(
  partidasCategoria: PartidaEventoItem[]
): { id: string; dados: Partial<PartidaEventoItem> }[] {
  const updates: { id: string; dados: Partial<PartidaEventoItem> }[] = [];
  const classificacoes = calcularClassificacaoPorChave(partidasCategoria);

  // Mapa de grupos encerrados: "Grupo A" -> [1º, 2º, ...]
  const classPorGrupo = new Map<string, typeof classificacoes[0]['linhas']>();
  const segundosColocados: (typeof classificacoes[0]['linhas'][0] & { aproveitamento: number })[] = [];

  for (const cl of classificacoes) {
    const jogosDoGrupo = partidasCategoria.filter((p) => p.fase === 'GRUPOS' && (p.grupo || 'Grupo Único') === cl.grupo);
    const todosEncerrados = jogosDoGrupo.length > 0 && jogosDoGrupo.every((p) => p.status === 'ENCERRADO' || p.status === 'WO');
    if (todosEncerrados) {
      classPorGrupo.set(cl.grupo, cl.linhas);
      if (cl.linhas[1]) {
        const s = cl.linhas[1];
        segundosColocados.push({
          ...s,
          aproveitamento: s.jogos > 0 ? s.pontos / (s.jogos * 3) : 0,
        });
      }
    }
  }

  segundosColocados.sort((a, b) => {
    if (b.aproveitamento !== a.aproveitamento) return b.aproveitamento - a.aproveitamento;
    if (b.saldo !== a.saldo) return b.saldo - a.saldo;
    return b.pro - a.pro;
  });
  const melhorSegundo = segundosColocados[0];

  // Mapa de jogos já encerrados por numeroJogo
  const porNumero = new Map<number, PartidaEventoItem>();
  partidasCategoria.forEach((p) => {
    if (p.numeroJogo) porNumero.set(p.numeroJogo, p);
  });

  // Pré-calcula repescagem sem rematch imediato para placeholders TBD_MELHOR_PERD_{FASE}_{RANK}
  const repescagemResolvida = new Map<string, { id: string; nome: string; sigla: string }>();
  const fasesComRepescagem = new Set<string>();
  partidasCategoria.forEach((p) => {
    [p.escolaAId, p.escolaBId].forEach((sid) => {
      const m = typeof sid === 'string' ? sid.match(/^TBD_MELHOR_PERD_([A-Z_]+)_(\d+)$/i) : null;
      if (m) fasesComRepescagem.add(m[1].toUpperCase());
    });
  });

  fasesComRepescagem.forEach((faseRef) => {
    const jogosDaFase = partidasCategoria
      .filter((p) => p.fase === faseRef && p.status !== 'CANCELADO')
      .sort((a, b) => (a.numeroJogo || 0) - (b.numeroJogo || 0));

    const todosEncerrados =
      jogosDaFase.length > 0 && jogosDaFase.every((p) => p.status === 'ENCERRADO' || p.status === 'WO');
    if (!todosEncerrados) return;

    const perdedores = jogosDaFase
      .map((j) => {
        const venceuA =
          j.vencedorEscolaId === j.escolaAId || (!j.vencedorEscolaId && j.placarA > j.placarB);
        const venceuB =
          j.vencedorEscolaId === j.escolaBId || (!j.vencedorEscolaId && j.placarB > j.placarA);
        if (!venceuA && !venceuB) return null;

        const perdeuA = venceuB;
        const id = perdeuA ? j.escolaAId : j.escolaBId;
        const nome = perdeuA ? j.escolaANome : j.escolaBNome;
        const sigla = (perdeuA ? j.escolaASigla : j.escolaBSigla) || nome;
        const pro = perdeuA ? j.placarA : j.placarB;
        const contra = perdeuA ? j.placarB : j.placarA;
        const pen = parsePenaltis(j.detalhesPlacar);

        return {
          id,
          nome,
          sigla,
          perdeuWO: j.status === 'WO',
          decididoPenaltis: Boolean(pen),
          saldo: pro - contra,
          pro,
          numeroJogo: j.numeroJogo || 999,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => {
        if (a.perdeuWO !== b.perdeuWO) return a.perdeuWO ? 1 : -1;
        if (a.decididoPenaltis !== b.decididoPenaltis) return a.decididoPenaltis ? -1 : 1;
        if (b.saldo !== a.saldo) return b.saldo - a.saldo;
        if (b.pro !== a.pro) return b.pro - a.pro;
        return a.numeroJogo - b.numeroJogo;
      });

    // Coleta placeholders dessa fase ordenados por rank
    const slotsMP: { tag: string; rank: number; jogoAdv: number | null }[] = [];
    partidasCategoria.forEach((p) => {
      const checkLado = (tag: string, advId: string) => {
        const m = tag.match(new RegExp(`^TBD_MELHOR_PERD_${faseRef}_(\\d+)$`, 'i'));
        if (!m) return;
        const mAdv = advId.match(/^TBD_VENCEDOR[_\s]J(\d+)$/i);
        const jogoAdv = mAdv ? parseInt(mAdv[1], 10) : null;
        slotsMP.push({ tag, rank: parseInt(m[1], 10), jogoAdv });
      };
      if (p.escolaAId) checkLado(p.escolaAId, p.escolaBId || '');
      if (p.escolaBId) checkLado(p.escolaBId, p.escolaAId || '');
    });

    const unicos = Array.from(new Map(slotsMP.map((s) => [s.tag, s])).values()).sort((a, b) => a.rank - b.rank);
    const qualificados = perdedores.slice(0, unicos.length);
    if (qualificados.length === 0) return;

    // Busca permutação sem rematch imediato (ex.: quem perdeu no J75 não enfrenta o vencedor do J75)
    let melhorPerm = qualificados;
    const permutar = (arr: typeof qualificados): (typeof qualificados)[] => {
      if (arr.length <= 1) return [arr];
      const out: (typeof qualificados)[] = [];
      for (let i = 0; i < arr.length; i++) {
        const resto = [...arr.slice(0, i), ...arr.slice(i + 1)];
        for (const sub of permutar(resto)) {
          out.push([arr[i], ...sub]);
        }
      }
      return out;
    };

    if (qualificados.length <= 4) {
      const perms = permutar(qualificados);
      const semRematch = perms.find((perm) =>
        unicos.every((slot, idx) => !perm[idx] || slot.jogoAdv === null || perm[idx].numeroJogo !== slot.jogoAdv)
      );
      if (semRematch) melhorPerm = semRematch;
    }

    unicos.forEach((slot, idx) => {
      const escolha = melhorPerm[idx];
      if (escolha) {
        repescagemResolvida.set(slot.tag.toUpperCase(), {
          id: escolha.id,
          nome: escolha.nome,
          sigla: escolha.sigla,
        });
      }
    });
  });

  const resolverSlot = (tbdId: string): { id: string; nome: string; sigla: string } | null => {
    if (!tbdId || !tbdId.startsWith('TBD_')) return null;

    if (repescagemResolvida.has(tbdId.toUpperCase())) {
      return repescagemResolvida.get(tbdId.toUpperCase())!;
    }

    // TBD_1_Grupo A ou TBD_2_Grupo B
    const mGrupo = tbdId.match(/^TBD_(\d+)_(.+)$/);
    if (mGrupo) {
      const pos = parseInt(mGrupo[1], 10) - 1;
      const nomeGrupo = mGrupo[2];
      const linhas = classPorGrupo.get(nomeGrupo);
      if (linhas && linhas[pos]) {
        return {
          id: linhas[pos].escolaId,
          nome: linhas[pos].escolaNome,
          sigla: linhas[pos].escolaSigla,
        };
      }
    }

    if (tbdId === 'TBD_MELHOR_2' && melhorSegundo) {
      return {
        id: melhorSegundo.escolaId,
        nome: melhorSegundo.escolaNome,
        sigla: melhorSegundo.escolaSigla,
      };
    }

    // TBD_VENCEDOR_J12, TBD_PERDEDOR_J12 ou legado "TBD_Vencedor J12"
    const mJogo = tbdId.match(/^TBD_(VENCEDOR|PERDEDOR)[_\s]J(\d+)$/i);
    if (mJogo) {
      const tipo = mJogo[1].toUpperCase();
      const num = parseInt(mJogo[2], 10);
      const jogo = porNumero.get(num);
      if (jogo && (jogo.status === 'ENCERRADO' || jogo.status === 'WO')) {
        const venceuA =
          jogo.vencedorEscolaId === jogo.escolaAId ||
          (!jogo.vencedorEscolaId && jogo.placarA > jogo.placarB);
        const venceuB =
          jogo.vencedorEscolaId === jogo.escolaBId ||
          (!jogo.vencedorEscolaId && jogo.placarB > jogo.placarA);
        if (!venceuA && !venceuB) return null;

        const lado =
          (tipo === 'VENCEDOR' && venceuA) || (tipo === 'PERDEDOR' && venceuB) ? 'A' : 'B';
        return lado === 'A'
          ? { id: jogo.escolaAId, nome: jogo.escolaANome, sigla: jogo.escolaASigla || jogo.escolaANome }
          : { id: jogo.escolaBId, nome: jogo.escolaBNome, sigla: jogo.escolaBSigla || jogo.escolaBNome };
      }
    }

    return null;
  };

  for (const p of partidasCategoria) {
    if (p.fase === 'GRUPOS') continue;
    const resA = resolverSlot(p.escolaAId);
    const resB = resolverSlot(p.escolaBId);
    if (resA || resB) {
      updates.push({
        id: p.id,
        dados: {
          ...(resA ? { escolaAId: resA.id, escolaANome: resA.nome, escolaASigla: resA.sigla } : {}),
          ...(resB ? { escolaBId: resB.id, escolaBNome: resB.nome, escolaBSigla: resB.sigla } : {}),
        },
      });
    }
  }

  return updates;
}

export const ORDEM_FASES_MATA_MATA = ['PRELIMINAR', 'OITAVAS', 'QUARTAS', 'SEMIFINAL', 'FINAL'] as const;

export interface ByeEntradaFase {
  tipo: 'BYE';
  escolaId: string;
  escolaNome: string;
  escolaSigla: string;
  lado: 'A' | 'B';
}

export interface JogoEntradaFase {
  tipo: 'JOGO';
  partida: PartidaEventoItem;
  lado: 'A' | 'B';
}

export type EntradaFaseItem = ByeEntradaFase | JogoEntradaFase;

export interface AnaliseByesMataMata {
  byeIdsSegundaFase: Set<string>;
  entradasPrimeiraFasePorAlvo: EntradaFaseItem[][];
  totalByesPrimeiraFase: number;
}

/**
 * Identifica automaticamente quais equipes receberam classificação automática (BYE)
 * e mapeia exatamente quais jogos ou BYEs alimentam cada confronto da 2ª fase.
 */
export function analisarByesMataMata(
  fases: Array<{ fase: string; jogos: PartidaEventoItem[] }>
): AnaliseByesMataMata {
  const byeIdsSegundaFase = new Set<string>();
  if (fases.length < 2) {
    return { byeIdsSegundaFase, entradasPrimeiraFasePorAlvo: [], totalByesPrimeiraFase: 0 };
  }

  const fase0 = fases[0].jogos;
  const fase1 = fases[1].jogos;
  if (fase0.length === 0 || fase1.length === 0) {
    return { byeIdsSegundaFase, entradasPrimeiraFasePorAlvo: [], totalByesPrimeiraFase: 0 };
  }

  const isTbdId = (id?: string | null) => !id || id.startsWith('TBD_');
  const participantesFase0 = new Set<string>();
  const jogoFase0PorNumero = new Map<number, PartidaEventoItem>();

  fase0.forEach((j) => {
    if (!isTbdId(j.escolaAId)) participantesFase0.add(j.escolaAId);
    if (!isTbdId(j.escolaBId)) participantesFase0.add(j.escolaBId);
    if (j.numeroJogo) jogoFase0PorNumero.set(j.numeroJogo, j);
  });

  const jogosUsados = new Set<string>();

  const resolverLado = (
    sideId: string,
    sideNome: string,
    sideSigla: string,
    lado: 'A' | 'B'
  ): EntradaFaseItem | null => {
    const mVenc = sideId.match(/^TBD_VENCEDOR[_\s]J(\d+)$/i);
    if (mVenc) {
      const j = jogoFase0PorNumero.get(parseInt(mVenc[1], 10));
      if (j) {
        jogosUsados.add(j.id);
        return { tipo: 'JOGO', partida: j, lado };
      }
      return null;
    }

    if (!isTbdId(sideId)) {
      if (participantesFase0.has(sideId)) {
        const j = fase0.find(
          (p) => !jogosUsados.has(p.id) && (p.escolaAId === sideId || p.escolaBId === sideId)
        );
        if (j) {
          jogosUsados.add(j.id);
          return { tipo: 'JOGO', partida: j, lado };
        }
        return null;
      }

      // Não jogou na fase anterior -> Classificação Automática (BYE)
      byeIdsSegundaFase.add(sideId);
      return {
        tipo: 'BYE',
        escolaId: sideId,
        escolaNome: sideNome,
        escolaSigla: sideSigla || sideNome,
        lado,
      };
    }

    return null;
  };

  const entradasPrimeiraFasePorAlvo: EntradaFaseItem[][] = fase1.map((alvo) => {
    const lista: EntradaFaseItem[] = [];
    const entA = resolverLado(alvo.escolaAId, alvo.escolaANome, alvo.escolaASigla || alvo.escolaANome, 'A');
    const entB = resolverLado(alvo.escolaBId, alvo.escolaBNome, alvo.escolaBSigla || alvo.escolaBNome, 'B');
    if (entA) lista.push(entA);
    if (entB) lista.push(entB);
    return lista;
  });

  // Garante que qualquer jogo da fase0 sem vínculo explícito apareça no slot livre
  fase0.forEach((j, idx) => {
    if (!jogosUsados.has(j.id)) {
      const targetIdx = Math.min(Math.floor(idx / 2), Math.max(0, fase1.length - 1));
      if (!entradasPrimeiraFasePorAlvo[targetIdx]) entradasPrimeiraFasePorAlvo[targetIdx] = [];
      entradasPrimeiraFasePorAlvo[targetIdx].push({ tipo: 'JOGO', partida: j, lado: idx % 2 === 0 ? 'A' : 'B' });
    }
  });

  return {
    byeIdsSegundaFase,
    entradasPrimeiraFasePorAlvo,
    totalByesPrimeiraFase: byeIdsSegundaFase.size,
  };
}

export interface DestinoDiretoJogo {
  targetNumeroJogo: number | null;
  targetFase: string;
  targetColIdx: number;
  pulaColuna: boolean;
  slot: 'A' | 'B';
}

/**
 * Ordena os confrontos de cada coluna eliminatória de cima para baixo seguindo a árvore real
 * (partindo da Final / última fase até as chaves de abertura), garantindo que jogos que formam
 * o mesmo confronto seguinte fiquem adjacentes e identificando avanços que pulam uma fase.
 */
export function ordenarFasesPorArvoreMataMata<
  T extends {
    id: string;
    numeroJogo?: number | null;
    fase: string;
    escolaAId: string;
    escolaBId: string;
  }
>(
  fases: Array<{ fase: string; label: string; jogos: T[] }>,
  jogosRaizExtras: T[] = []
): {
  fasesOrdenadas: Array<{ fase: string; label: string; jogos: T[] }>;
  destinoPorJogoId: Record<string, DestinoDiretoJogo>;
  feedersPorJogoId: Record<string, { feederIds: string[] }>;
} {
  if (fases.length === 0) {
    return { fasesOrdenadas: [], destinoPorJogoId: {}, feedersPorJogoId: {} };
  }

  const colIdxPorFase = new Map<string, number>();
  const jogoPorNum = new Map<number, { jogo: T; colIdx: number }>();

  fases.forEach((col, cIdx) => {
    colIdxPorFase.set(col.fase, cIdx);
    col.jogos.forEach((j) => {
      if (typeof j.numeroJogo === 'number' && j.numeroJogo > 0) {
        jogoPorNum.set(j.numeroJogo, { jogo: j, colIdx: cIdx });
      }
    });
  });

  const destinoPorJogoId: Record<string, DestinoDiretoJogo> = {};
  const feedersPorJogoId: Record<string, { feederIds: string[] }> = {};

  const extrairOrigem = (refId: string) => {
    const m = typeof refId === 'string' ? refId.match(/^TBD_VENCEDOR[_\s]J(\d+)$/i) : null;
    if (!m) return null;
    return jogoPorNum.get(parseInt(m[1], 10)) || null;
  };

  fases.forEach((col, cIdx) => {
    col.jogos.forEach((t) => {
      const fIds: string[] = [];
      (['A', 'B'] as const).forEach((lado) => {
        const refId = lado === 'A' ? t.escolaAId : t.escolaBId;
        const orig = extrairOrigem(refId);
        if (orig) {
          fIds.push(orig.jogo.id);
          destinoPorJogoId[orig.jogo.id] = {
            targetNumeroJogo: t.numeroJogo ?? null,
            targetFase: t.fase,
            targetColIdx: cIdx,
            pulaColuna: cIdx - orig.colIdx > 1,
            slot: lado,
          };
        }
      });
      feedersPorJogoId[t.id] = { feederIds: fIds };
    });
  });

  // Se existirem jogos raiz externos (ex.: Final no Lados Opostos), registra vínculo para ordenar a última coluna lateral
  jogosRaizExtras.forEach((t, extraIdx) => {
    (['A', 'B'] as const).forEach((lado) => {
      const refId = lado === 'A' ? t.escolaAId : t.escolaBId;
      const orig = extrairOrigem(refId);
      if (orig && !destinoPorJogoId[orig.jogo.id]) {
        destinoPorJogoId[orig.jogo.id] = {
          targetNumeroJogo: t.numeroJogo ?? null,
          targetFase: t.fase,
          targetColIdx: fases.length + extraIdx,
          pulaColuna: false,
          slot: lado,
        };
      }
    });
  });

  // Ordenação DFS em pós-ordem / topo-para-baixo a partir das raízes
  const ordemVisitacaoPorCol: T[][] = fases.map(() => []);
  const visitados = new Set<string>();

  const visitar = (jogo: T, colIdx: number) => {
    if (visitados.has(jogo.id)) return;
    visitados.add(jogo.id);

    const origA = extrairOrigem(jogo.escolaAId);
    const origB = extrairOrigem(jogo.escolaBId);
    if (origA) visitar(origA.jogo, origA.colIdx);
    if (origB) visitar(origB.jogo, origB.colIdx);

    if (ordemVisitacaoPorCol[colIdx]) {
      ordemVisitacaoPorCol[colIdx].push(jogo);
    }
  };

  if (jogosRaizExtras.length > 0) {
    jogosRaizExtras.forEach((raiz) => {
      const origA = extrairOrigem(raiz.escolaAId);
      const origB = extrairOrigem(raiz.escolaBId);
      if (origA) visitar(origA.jogo, origA.colIdx);
      if (origB) visitar(origB.jogo, origB.colIdx);
    });
  } else {
    const ultimaCol = fases[fases.length - 1];
    ultimaCol.jogos.forEach((raiz) => visitar(raiz, fases.length - 1));
  }

  // Preserva eventuais jogos sem vínculo explícito (ex.: TBD_MELHOR_PERD_*) na ordem relativa original
  fases.forEach((col, cIdx) => {
    col.jogos.forEach((j) => {
      if (!visitados.has(j.id)) {
        visitar(j, cIdx);
      }
    });
  });

  const fasesOrdenadas = fases.map((col, cIdx) => ({
    ...col,
    jogos: ordemVisitacaoPorCol[cIdx].length > 0 ? ordemVisitacaoPorCol[cIdx] : col.jogos,
  }));

  return { fasesOrdenadas, destinoPorJogoId, feedersPorJogoId };
}

// ============================================================
// 6. ATLETISMO (OLÍMPICO EM RAIAS — 5 RAIAS / PASSAM 3 PROPORCIONAL)
// ============================================================

const ORDEM_RAIAS_OLIMPICA_5 = [3, 2, 4, 1, 5];

export function isProvaEmRaiasAtletismo(prova: string): boolean {
  const norm = (prova || '').toLowerCase().trim();
  if (!norm) return true;
  if (norm.includes('salto') || norm.includes('1000m') || norm.includes('1.000')) {
    return false;
  }
  return true;
}

/**
 * Calcula quantos atletas avançam diretamente de uma bateria de forma proporcional
 * à regra base (em 5 raias, passam 3 => 60%).
 * 5 -> 3 | 4 -> 2 | 3 -> 2 | 2 -> 1 | 1 -> 1
 */
export function calcularVagasProporcionaisAtletismo(
  qtdNaBateria: number,
  maxRaias = 5,
  vagasBase = 3
): number {
  if (qtdNaBateria <= 1) return qtdNaBateria;
  const calc = Math.round((qtdNaBateria * vagasBase) / Math.max(1, maxRaias));
  return Math.max(1, Math.min(qtdNaBateria - 1 >= 1 ? qtdNaBateria : 1, calc));
}

/**
 * Converte marca/tempo de texto para número ordenável.
 * Ex: "12.45s", "12,45", "1:05.30" -> segundos; "4.85m" -> metros.
 */
export function parseMarcaAtletismo(marca?: string | null): number | null {
  if (!marca) return null;
  const clean = marca.trim().replace(',', '.').replace(/[^\d:.]/g, '');
  if (!clean) return null;

  if (clean.includes(':')) {
    const parts = clean.split(':').map((p) => Number(p));
    if (parts.some((n) => isNaN(n))) return null;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }

  const num = Number(clean);
  return isNaN(num) || num <= 0 ? null : num;
}

function distribuirEmBateriasAtletismo(
  atletas: Array<{
    atletaId: string;
    atletaNome: string;
    escolaId: string;
    escolaNome?: string;
    escolaSigla: string;
  }>,
  maxRaias: number,
  provaEmRaias: boolean,
  ordenacaoOlimpica = false
): Array<
  Array<{
    raia: number;
    atletaId: string;
    atletaNome: string;
    escolaId: string;
    escolaNome?: string;
    escolaSigla: string;
  }>
> {
  if (!provaEmRaias || atletas.length <= maxRaias) {
    const raias = atletas.map((atl, idx) => ({
      raia: ordenacaoOlimpica && provaEmRaias && atletas.length <= 5
        ? ORDEM_RAIAS_OLIMPICA_5[idx] || idx + 1
        : idx + 1,
      ...atl,
    }));
    if (ordenacaoOlimpica && provaEmRaias) {
      raias.sort((a, b) => a.raia - b.raia);
    }
    return [raias];
  }

  const numBaterias = Math.max(1, Math.ceil(atletas.length / maxRaias));
  const buckets: typeof atletas[] = Array.from({ length: numBaterias }, () => []);

  // Distribui balanceado tentando separar atletas da mesma escola em baterias diferentes
  for (const atl of atletas) {
    const idxOrdenados = buckets
      .map((b, idx) => ({
        idx,
        tam: b.length,
        temEscola: b.some((x) => x.escolaId === atl.escolaId) ? 1 : 0,
      }))
      .sort((a, b) => (a.tam !== b.tam ? a.tam - b.tam : a.temEscola - b.temEscola || a.idx - b.idx));
    buckets[idxOrdenados[0].idx].push(atl);
  }

  return buckets.map((bucket) =>
    bucket.map((atl, rIdx) => ({
      raia: rIdx + 1,
      ...atl,
    }))
  );
}

function construirFaseAtletismo(params: {
  numeroFase: number;
  atletas: Array<{
    atletaId: string;
    atletaNome: string;
    escolaId: string;
    escolaNome?: string;
    escolaSigla: string;
  }>;
  maxRaias: number;
  provaEmRaias: boolean;
  ordenacaoOlimpica?: boolean;
  nomeFaseExplicito?: string;
}): FaseAtletismo {
  const { numeroFase, atletas, maxRaias, provaEmRaias, ordenacaoOlimpica = false, nomeFaseExplicito } = params;
  const buckets = distribuirEmBateriasAtletismo(atletas, maxRaias, provaEmRaias, ordenacaoOlimpica);
  const numBaterias = buckets.length;

  if (numBaterias === 1 || !provaEmRaias) {
    const nomeFase = nomeFaseExplicito || (numeroFase === 1 ? 'Final Direta' : 'Final');
    return {
      numero: numeroFase,
      nome: nomeFase,
      tipo: 'FINAL',
      maxRaias,
      vagasPorTempo: 0,
      series: [
        {
          numero: 1,
          nome: nomeFase === 'Final Direta' ? 'Final Direta (Bateria Única)' : 'Final (Disputa de Medalhas)',
          fase: nomeFase,
          vagasDiretas: Math.min(3, buckets[0]?.length || 0),
          raias: (buckets[0] || []).map((r) => ({
            ...r,
            marca: '',
            posicao: null,
            classificado: false,
            tipoClassificacao: null,
          })),
        },
      ],
    };
  }

  // Se houver 2 baterias (6 a 10 atletas), é a Semifinal que alimenta a Final de 5 raias:
  // passam 2 diretos por bateria (4Q) + 1 melhor marca/tempo geral (1q) = 5 na Final.
  // Se houver 3+ baterias, aplica a regra proporcional direta (5->3, 4->2, 3->2, 2->1).
  const isSemifinal = numBaterias === 2;
  const nomeFase = nomeFaseExplicito || (isSemifinal ? 'Semifinal' : numeroFase === 1 ? 'Eliminatórias' : `Eliminatória ${numeroFase}`);
  const vagasPorTempo = isSemifinal ? Math.max(0, maxRaias - numBaterias * 2) : 0;

  const series: SerieAtletismo[] = buckets.map((bucket, sIdx) => {
    const vagasDiretas = isSemifinal
      ? Math.min(2, Math.max(1, bucket.length - 1 >= 1 ? 2 : 1))
      : calcularVagasProporcionaisAtletismo(bucket.length, maxRaias, 3);
    return {
      numero: sIdx + 1,
      nome: `Bateria ${sIdx + 1}`,
      fase: nomeFase,
      vagasDiretas,
      raias: bucket.map((r) => ({
        ...r,
        marca: '',
        posicao: null,
        classificado: false,
        tipoClassificacao: null,
      })),
    };
  });

  return {
    numero: numeroFase,
    nome: nomeFase,
    tipo: 'ELIMINATORIA',
    maxRaias,
    vagasPorTempo,
    series,
  };
}

export function gerarBalizamentoAtletismo(params: {
  participantes: ParticipanteChaveamento[];
  seed: string;
  maxRaiasPorSerie?: number;
}): ProvaAtletismoBalizamento[] {
  const maxRaias = params.maxRaiasPorSerie || 5;
  const porProva = new Map<string, ParticipanteChaveamento[]>();

  for (const p of params.participantes) {
    const provas = p.provas && p.provas.length > 0 ? p.provas : ['Prova Geral (não especificada)'];
    for (const prova of provas) {
      if (!porProva.has(prova)) porProva.set(prova, []);
      porProva.get(prova)!.push(p);
    }
  }

  const resultado: ProvaAtletismoBalizamento[] = [];
  const provasOrdenadas = Array.from(porProva.keys()).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  for (const prova of provasOrdenadas) {
    const provaEmRaias = isProvaEmRaiasAtletismo(prova);
    const inscritos = embaralharComSeed(porProva.get(prova)!, `${params.seed}__${prova}`).map((atl) => ({
      atletaId: atl.id,
      atletaNome: atl.nome,
      escolaId: atl.escolaId,
      escolaNome: atl.escolaNome,
      escolaSigla: atl.escolaSigla,
    }));

    const faseInicial = construirFaseAtletismo({
      numeroFase: 1,
      atletas: inscritos,
      maxRaias,
      provaEmRaias,
    });

    resultado.push({
      prova,
      provaEmRaias,
      maxRaias,
      series: faseInicial.series,
      fases: [faseInicial],
      finalizada: false,
      podio: null,
    });
  }

  return resultado;
}

function ordenarRaiasDesempenho(raias: RaiaAtletismo[], prova: string): RaiaAtletismo[] {
  const isSalto = (prova || '').toLowerCase().includes('salto');
  return [...raias].sort((a, b) => {
    const pA = a.posicao && a.posicao > 0 ? a.posicao : Number.MAX_SAFE_INTEGER;
    const pB = b.posicao && b.posicao > 0 ? b.posicao : Number.MAX_SAFE_INTEGER;
    if (pA !== pB) return pA - pB;

    const mA = parseMarcaAtletismo(a.marca);
    const mB = parseMarcaAtletismo(b.marca);
    if (mA !== null && mB !== null && mA !== mB) {
      return isSalto ? mB - mA : mA - mB;
    }
    if (mA !== null && mB === null) return -1;
    if (mA === null && mB !== null) return 1;
    return a.raia - b.raia;
  });
}

/**
 * Avança uma prova de Atletismo para a próxima fase olímpica (Semifinal ou Final)
 * a partir das posições e marcas lançadas nas baterias da fase atual.
 */
export function avancarFaseAtletismo(
  provaObj: ProvaAtletismoBalizamento
): { provaAtualizada: ProvaAtletismoBalizamento; mensagem: string } {
  const maxRaias = provaObj.maxRaias || 5;
  const provaEmRaias = provaObj.provaEmRaias ?? isProvaEmRaiasAtletismo(provaObj.prova);
  const fasesExistentes: FaseAtletismo[] =
    provaObj.fases && provaObj.fases.length > 0
      ? provaObj.fases
      : [
          {
            numero: 1,
            nome: provaObj.series.length <= 1 ? 'Final Direta' : 'Eliminatórias',
            tipo: provaObj.series.length <= 1 ? 'FINAL' : 'ELIMINATORIA',
            maxRaias,
            vagasPorTempo: 0,
            series: provaObj.series,
          },
        ];

  const faseAtual = fasesExistentes[fasesExistentes.length - 1];
  if (faseAtual.tipo === 'FINAL') {
    throw new Error(`A prova "${provaObj.prova}" já está na fase Final.`);
  }

  const classificadosDiretos: RaiaAtletismo[] = [];
  const naoDiretos: RaiaAtletismo[] = [];
  const seriesAtualizadas: SerieAtletismo[] = [];

  for (const serie of faseAtual.series) {
    const temAlgumResultado = serie.raias.some(
      (r) => (r.posicao !== null && r.posicao !== undefined && r.posicao > 0) || Boolean(r.marca?.trim())
    );
    if (!temAlgumResultado) {
      throw new Error(`Lance a Posição ou Marca de pelo menos uma raia na ${serie.nome} (${provaObj.prova}) antes de avançar.`);
    }

    const vagas = serie.vagasDiretas ?? calcularVagasProporcionaisAtletismo(serie.raias.length, maxRaias, 3);
    const ordenadas = ordenarRaiasDesempenho(serie.raias, provaObj.prova);
    const diretosIds = new Set(ordenadas.slice(0, vagas).map((r) => r.atletaId));

    const novasRaias = serie.raias.map((r) => {
      const ehDireto = diretosIds.has(r.atletaId);
      return {
        ...r,
        classificado: ehDireto,
        tipoClassificacao: ehDireto ? ('Q' as const) : null,
      };
    });

    for (const r of ordenadas) {
      if (diretosIds.has(r.atletaId)) {
        classificadosDiretos.push(r);
      } else {
        naoDiretos.push(r);
      }
    }

    seriesAtualizadas.push({
      ...serie,
      vagasDiretas: vagas,
      raias: novasRaias,
    });
  }

  // Vagas por tempo/marca (q) quando em Semifinal (ex: 4Q + 1q = 5 na Final)
  const vagasTempo = faseAtual.vagasPorTempo ?? 0;
  const classificadosTempo: RaiaAtletismo[] = [];
  if (vagasTempo > 0 && naoDiretos.length > 0) {
    const isSalto = (provaObj.prova || '').toLowerCase().includes('salto');
    const candidatosTempo = [...naoDiretos].sort((a, b) => {
      const mA = parseMarcaAtletismo(a.marca);
      const mB = parseMarcaAtletismo(b.marca);
      if (mA !== null && mB !== null && mA !== mB) {
        return isSalto ? mB - mA : mA - mB;
      }
      if (mA !== null && mB === null) return -1;
      if (mA === null && mB !== null) return 1;
      const pA = a.posicao && a.posicao > 0 ? a.posicao : Number.MAX_SAFE_INTEGER;
      const pB = b.posicao && b.posicao > 0 ? b.posicao : Number.MAX_SAFE_INTEGER;
      return pA - pB;
    });

    const escolhidos = candidatosTempo.slice(0, vagasTempo);
    const idsTempo = new Set(escolhidos.map((r) => r.atletaId));
    classificadosTempo.push(...escolhidos);

    for (const s of seriesAtualizadas) {
      s.raias = s.raias.map((r) =>
        idsTempo.has(r.atletaId) ? { ...r, classificado: true, tipoClassificacao: 'q' as const } : r
      );
    }
  }

  const faseAtualMarcada: FaseAtletismo = {
    ...faseAtual,
    series: seriesAtualizadas,
  };

  // Ordena classificados do melhor para o pior para distribuir nas raias centrais na Final
  const todosClassificados = [...classificadosDiretos, ...classificadosTempo].sort((a, b) => {
    const pA = a.posicao && a.posicao > 0 ? a.posicao : 99;
    const pB = b.posicao && b.posicao > 0 ? b.posicao : 99;
    if (pA !== pB) return pA - pB;
    const mA = parseMarcaAtletismo(a.marca);
    const mB = parseMarcaAtletismo(b.marca);
    if (mA !== null && mB !== null && mA !== mB) return mA - mB;
    return a.atletaNome.localeCompare(b.atletaNome, 'pt-BR');
  });

  const proximaFase = construirFaseAtletismo({
    numeroFase: faseAtual.numero + 1,
    atletas: todosClassificados.map((r) => ({
      atletaId: r.atletaId,
      atletaNome: r.atletaNome,
      escolaId: r.escolaId,
      escolaNome: r.escolaNome,
      escolaSigla: r.escolaSigla,
    })),
    maxRaias,
    provaEmRaias,
    ordenacaoOlimpica: todosClassificados.length <= maxRaias,
    nomeFaseExplicito: todosClassificados.length <= maxRaias ? 'Final' : undefined,
  });

  const novasFases = [...fasesExistentes.slice(0, -1), faseAtualMarcada, proximaFase];

  return {
    provaAtualizada: {
      ...provaObj,
      provaEmRaias,
      maxRaias,
      fases: novasFases,
      series: proximaFase.series,
    },
    mensagem: `${todosClassificados.length} atleta(s) classificado(s) para ${proximaFase.nome}.`,
  };
}

export function calcularPodioAtletismoProva(
  provaObj: ProvaAtletismoBalizamento
): { ouro?: RaiaAtletismo; prata?: RaiaAtletismo; bronze?: RaiaAtletismo } | null {
  const fases = provaObj.fases && provaObj.fases.length > 0 ? provaObj.fases : null;
  const serieAlvo = fases
    ? fases[fases.length - 1].series[0]
    : provaObj.series.length === 1
    ? provaObj.series[0]
    : null;

  if (!serieAlvo) return null;

  const comResultado = serieAlvo.raias.filter(
    (r) => (r.posicao !== null && r.posicao !== undefined && r.posicao > 0) || Boolean(r.marca?.trim())
  );
  if (comResultado.length === 0) return null;

  const ordenadas = ordenarRaiasDesempenho(comResultado, provaObj.prova);
  return {
    ouro: ordenadas[0],
    prata: ordenadas[1],
    bronze: ordenadas[2],
  };
}

/**
 * Coleta a lista única de atletas que iniciaram a prova (para seleção rápida de finalistas).
 */
export function coletarAtletasProvaAtletismo(provaObj: ProvaAtletismoBalizamento): RaiaAtletismo[] {
  const mapa = new Map<string, RaiaAtletismo>();
  const fases =
    provaObj.fases && provaObj.fases.length > 0
      ? provaObj.fases
      : [{ numero: 1, nome: 'Fase Inicial', tipo: 'ELIMINATORIA' as const, maxRaias: provaObj.maxRaias || 5, series: provaObj.series }];

  for (const f of fases) {
    for (const s of f.series) {
      for (const r of s.raias) {
        if (!mapa.has(r.atletaId)) {
          mapa.set(r.atletaId, r);
        }
      }
    }
  }
  return Array.from(mapa.values());
}

/**
 * Pula diretamente para a fase Final (ou atualiza os finalistas da Final existente)
 * com base nos atletas escolhidos manualmente na ficha/pista, sem exigir digitação prévia de marcas.
 */
export function montarFinalManualAtletismo(
  provaObj: ProvaAtletismoBalizamento,
  atletasIdsSelecionados: string[],
  opcoes?: { maxRaiasFinal?: number; nomeFase?: string }
): { provaAtualizada: ProvaAtletismoBalizamento; mensagem: string } {
  const idsUnicos = Array.from(new Set(atletasIdsSelecionados.filter(Boolean)));
  if (idsUnicos.length === 0) {
    throw new Error(`Selecione pelo menos 1 atleta finalista para a prova "${provaObj.prova}".`);
  }

  const provaEmRaias = provaObj.provaEmRaias ?? isProvaEmRaiasAtletismo(provaObj.prova);
  const maxRaiasFinal = opcoes?.maxRaiasFinal || Math.max(provaObj.maxRaias || 5, idsUnicos.length);
  const fasesExistentes: FaseAtletismo[] =
    provaObj.fases && provaObj.fases.length > 0
      ? provaObj.fases
      : [
          {
            numero: 1,
            nome: provaObj.series.length <= 1 ? 'Final Direta' : 'Eliminatórias',
            tipo: provaObj.series.length <= 1 ? 'FINAL' : 'ELIMINATORIA',
            maxRaias: provaObj.maxRaias || 5,
            vagasPorTempo: 0,
            series: provaObj.series,
          },
        ];

  const todosAtletas = coletarAtletasProvaAtletismo(provaObj);
  const mapaAtletas = new Map(todosAtletas.map((a) => [a.atletaId, a]));

  // Preservar marcas/posições já digitadas caso a Final já exista
  const faseFinalAnterior = fasesExistentes.find((f) => f.tipo === 'FINAL' && f.numero > 1) ||
    (fasesExistentes.length === 1 && fasesExistentes[0].tipo === 'FINAL' ? fasesExistentes[0] : undefined);
  const marcasFinalAnterior = new Map<string, RaiaAtletismo>();
  if (faseFinalAnterior) {
    for (const s of faseFinalAnterior.series) {
      for (const r of s.raias) {
        marcasFinalAnterior.set(r.atletaId, r);
      }
    }
  }

  const idsSet = new Set(idsUnicos);
  // Atualiza marcação de classificados nas fases anteriores à Final
  const fasesAnteriores = fasesExistentes
    .filter((f) => f.tipo !== 'FINAL')
    .map((f) => ({
      ...f,
      series: f.series.map((s) => ({
        ...s,
        raias: s.raias.map((r) => ({
          ...r,
          classificado: idsSet.has(r.atletaId),
          tipoClassificacao: idsSet.has(r.atletaId) ? ('Q' as const) : null,
        })),
      })),
    }));

  const finalistasOrdenados = idsUnicos
    .map((id) => mapaAtletas.get(id))
    .filter((x): x is RaiaAtletismo => Boolean(x));

  const numeroFinal = fasesAnteriores.length + 1;
  const nomeFinal = opcoes?.nomeFase || 'Final';

  // Monta as raias da Final (com ordem olímpica quando <= 5 em prova com raias)
  const raiasFinal: RaiaAtletismo[] = finalistasOrdenados.map((atl, idx) => {
    const prev = marcasFinalAnterior.get(atl.atletaId);
    const raiaNum =
      provaEmRaias && finalistasOrdenados.length <= 5
        ? ORDEM_RAIAS_OLIMPICA_5[idx] || idx + 1
        : idx + 1;

    return {
      raia: raiaNum,
      atletaId: atl.atletaId,
      atletaNome: atl.atletaNome,
      escolaId: atl.escolaId,
      escolaNome: atl.escolaNome,
      escolaSigla: atl.escolaSigla,
      marca: prev?.marca || '',
      posicao: prev?.posicao ?? null,
      classificado: true,
      tipoClassificacao: 'Q',
    };
  });

  if (provaEmRaias) {
    raiasFinal.sort((a, b) => a.raia - b.raia);
  }

  const faseFinal: FaseAtletismo = {
    numero: numeroFinal,
    nome: nomeFinal,
    tipo: 'FINAL',
    maxRaias: maxRaiasFinal,
    vagasPorTempo: 0,
    series: [
      {
        numero: 1,
        nome: 'Final (Disputa de Medalhas)',
        fase: nomeFinal,
        vagasDiretas: Math.min(3, raiasFinal.length),
        raias: raiasFinal,
      },
    ],
  };

  const novasFases = [...fasesAnteriores, faseFinal];

  return {
    provaAtualizada: {
      ...provaObj,
      provaEmRaias,
      fases: novasFases,
      series: faseFinal.series,
    },
    mensagem: `Final definida com ${raiasFinal.length} finalista(s).`,
  };
}

/**
 * Define manualmente o pódio (1º, 2º, 3º) na Final do Atletismo a partir da ficha física.
 */
export function aplicarPodioManualAtletismo(
  provaObj: ProvaAtletismoBalizamento,
  podioIds: { ouroId?: string; prataId?: string; bronzeId?: string }
): {
  provaAtualizada: ProvaAtletismoBalizamento;
  podio: { ouro?: RaiaAtletismo; prata?: RaiaAtletismo; bronze?: RaiaAtletismo };
} {
  const todos = coletarAtletasProvaAtletismo(provaObj);
  const mapa = new Map(todos.map((a) => [a.atletaId, a]));

  const ouro = podioIds.ouroId ? mapa.get(podioIds.ouroId) : undefined;
  const prata = podioIds.prataId ? mapa.get(podioIds.prataId) : undefined;
  const bronze = podioIds.bronzeId ? mapa.get(podioIds.bronzeId) : undefined;

  if (!ouro) {
    throw new Error('Selecione pelo menos o 1º lugar (🥇 Ouro) para confirmar o pódio.');
  }

  const fases = provaObj.fases && provaObj.fases.length > 0 ? [...provaObj.fases] : [];
  const ultimaIdx = fases.length - 1;
  const posPorAtleta = new Map<string, number>();
  posPorAtleta.set(ouro.atletaId, 1);
  if (prata && prata.atletaId !== ouro.atletaId) posPorAtleta.set(prata.atletaId, 2);
  if (bronze && bronze.atletaId !== ouro.atletaId && bronze.atletaId !== prata?.atletaId) {
    posPorAtleta.set(bronze.atletaId, 3);
  }

  const atualizarSeries = (series: SerieAtletismo[]) =>
    series.map((s) => ({
      ...s,
      raias: s.raias.map((r) =>
        posPorAtleta.has(r.atletaId) ? { ...r, posicao: posPorAtleta.get(r.atletaId)! } : r
      ),
    }));

  const fasesAtualizadas =
    ultimaIdx >= 0
      ? fases.map((f, idx) => (idx === ultimaIdx ? { ...f, series: atualizarSeries(f.series) } : f))
      : undefined;

  const seriesAtualizadas = atualizarSeries(provaObj.series);
  const podioFinal = { ouro, prata, bronze };

  return {
    provaAtualizada: {
      ...provaObj,
      ...(fasesAtualizadas ? { fases: fasesAtualizadas } : {}),
      series: seriesAtualizadas,
      finalizada: true,
      podio: podioFinal,
    },
    podio: podioFinal,
  };
}

// ============================================================
// 7. XADREZ (FIDE / CBX) — SISTEMA SUÍÇO & BERGER + BUCHHOLZ
// ============================================================

export function calcularClassificacaoXadrez(estrutura: EstruturaXadrez): LinhaClassificacaoXadrez[] {
  const mapa = new Map<string, LinhaClassificacaoXadrez>();
  const oponentes = new Map<string, string[]>();

  for (const j of estrutura.jogadores) {
    mapa.set(j.id, {
      id: j.id,
      nome: j.nome,
      sigla: j.escolaSigla,
      jogos: 0,
      vitorias: 0,
      empates: 0,
      derrotas: 0,
      pontos: 0,
      buchholz: 0,
    });
    oponentes.set(j.id, []);
  }

  for (const rod of estrutura.rodadas) {
    for (const m of rod.mesas) {
      if (m.resultado === 'PENDENTE') continue;
      const rowB = mapa.get(m.brancasId);
      const rowP = m.pretasId !== 'BYE' ? mapa.get(m.pretasId) : undefined;

      if (m.resultado === 'BYE' && rowB) {
        rowB.jogos += 1;
        rowB.vitorias += 1;
        rowB.pontos += 1;
        continue;
      }

      if (rowB && rowP) {
        rowB.jogos += 1;
        rowP.jogos += 1;
        oponentes.get(rowB.id)!.push(rowP.id);
        oponentes.get(rowP.id)!.push(rowB.id);

        if (m.resultado === '1-0') {
          rowB.vitorias += 1;
          rowB.pontos += 1;
          rowP.derrotas += 1;
        } else if (m.resultado === '0-1') {
          rowP.vitorias += 1;
          rowP.pontos += 1;
          rowB.derrotas += 1;
        } else if (m.resultado === '0.5-0.5') {
          rowB.empates += 1;
          rowP.empates += 1;
          rowB.pontos += 0.5;
          rowP.pontos += 0.5;
        }
      }
    }
  }

  // Cálculo oficial de Buchholz (soma dos pontos de todos os adversários enfrentados)
  for (const row of mapa.values()) {
    const ops = oponentes.get(row.id) || [];
    row.buchholz = ops.reduce((acc, opId) => acc + (mapa.get(opId)?.pontos || 0), 0);
  }

  return Array.from(mapa.values()).sort((a, b) => {
    if (b.pontos !== a.pontos) return b.pontos - a.pontos;
    if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
    if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
    return a.nome.localeCompare(b.nome, 'pt-BR');
  });
}

export function gerarTorneioXadrezInicial(params: {
  participantes: ParticipanteChaveamento[];
  seed: string;
  totalRodadas?: number;
}): EstruturaXadrez {
  const jogadores = embaralharComSeed(params.participantes, params.seed);

  // Até 6 enxadristas → Berger completo (todos contra todos)
  if (jogadores.length <= 6) {
    const berger = gerarTabelaBerger(jogadores);
    const rodadas: RodadaXadrez[] = berger.map((r) => ({
      numero: r.rodada,
      mesas: r.confrontos.map(([b, p], idx) => ({
        mesa: idx + 1,
        brancasId: b.id,
        brancasNome: b.nome,
        brancasSigla: b.escolaSigla,
        pretasId: p.id,
        pretasNome: p.nome,
        pretasSigla: p.escolaSigla,
        resultado: 'PENDENTE',
      })),
    }));
    return {
      sistema: 'BERGER',
      totalRodadasPrevistas: rodadas.length,
      jogadores,
      rodadas,
    };
  }

  // 7+ enxadristas → Sistema Suíço (gera Rodada 1: metade superior × metade inferior)
  const totalRodadasPrevistas = params.totalRodadas || Math.min(5, Math.max(3, Math.ceil(Math.log2(jogadores.length)) + 1));
  const mesas: MesaXadrez[] = [];
  const metade = Math.floor(jogadores.length / 2);

  for (let i = 0; i < metade; i++) {
    const a = jogadores[i];
    const b = jogadores[i + metade];
    mesas.push({
      mesa: i + 1,
      brancasId: i % 2 === 0 ? a.id : b.id,
      brancasNome: i % 2 === 0 ? a.nome : b.nome,
      brancasSigla: i % 2 === 0 ? a.escolaSigla : b.escolaSigla,
      pretasId: i % 2 === 0 ? b.id : a.id,
      pretasNome: i % 2 === 0 ? b.nome : a.nome,
      pretasSigla: i % 2 === 0 ? b.escolaSigla : a.escolaSigla,
      resultado: 'PENDENTE',
    });
  }

  if (jogadores.length % 2 !== 0) {
    const ultimo = jogadores[jogadores.length - 1];
    mesas.push({
      mesa: mesas.length + 1,
      brancasId: ultimo.id,
      brancasNome: ultimo.nome,
      brancasSigla: ultimo.escolaSigla,
      pretasId: 'BYE',
      pretasNome: 'BYE (Folga — 1 ponto)',
      pretasSigla: 'BYE',
      resultado: 'BYE',
    });
  }

  return {
    sistema: 'SUICO',
    totalRodadasPrevistas,
    jogadores,
    rodadas: [{ numero: 1, mesas }],
  };
}

export function gerarProximaRodadaSuica(estrutura: EstruturaXadrez): EstruturaXadrez {
  const classificacao = calcularClassificacaoXadrez(estrutura);
  const jogMap = new Map(estrutura.jogadores.map((j) => [j.id, j]));

  // Histórico de confrontos já realizados e quem já recebeu BYE
  const jaJogaram = new Set<string>();
  const recebeuBye = new Set<string>();
  const saldoCor = new Map<string, number>(); // +1 brancas, -1 pretas

  for (const r of estrutura.rodadas) {
    for (const m of r.mesas) {
      if (m.pretasId === 'BYE') {
        recebeuBye.add(m.brancasId);
      } else {
        jaJogaram.add(`${m.brancasId}__${m.pretasId}`);
        jaJogaram.add(`${m.pretasId}__${m.brancasId}`);
        saldoCor.set(m.brancasId, (saldoCor.get(m.brancasId) || 0) + 1);
        saldoCor.set(m.pretasId, (saldoCor.get(m.pretasId) || 0) - 1);
      }
    }
  }

  const livres = classificacao.map((c) => jogMap.get(c.id)!).filter(Boolean);
  const mesas: MesaXadrez[] = [];

  // Se ímpar, atribui BYE ao jogador de menor pontuação que ainda não recebeu BYE
  if (livres.length % 2 !== 0) {
    let idxBye = livres.length - 1;
    for (let i = livres.length - 1; i >= 0; i--) {
      if (!recebeuBye.has(livres[i].id)) {
        idxBye = i;
        break;
      }
    }
    const [jogadorBye] = livres.splice(idxBye, 1);
    mesas.push({
      mesa: 999,
      brancasId: jogadorBye.id,
      brancasNome: jogadorBye.nome,
      brancasSigla: jogadorBye.escolaSigla,
      pretasId: 'BYE',
      pretasNome: 'BYE (Folga — 1 ponto)',
      pretasSigla: 'BYE',
      resultado: 'BYE',
    });
  }

  const emparelhados: MesaXadrez[] = [];
  while (livres.length >= 2) {
    const j1 = livres.shift()!;
    let idxOponente = livres.findIndex((j2) => !jaJogaram.has(`${j1.id}__${j2.id}`));
    if (idxOponente === -1) idxOponente = 0; // fallback se todos já se enfrentaram
    const [j2] = livres.splice(idxOponente, 1);

    const cor1 = saldoCor.get(j1.id) || 0;
    const cor2 = saldoCor.get(j2.id) || 0;
    const j1Brancas = cor1 <= cor2;

    emparelhados.push({
      mesa: emparelhados.length + 1,
      brancasId: j1Brancas ? j1.id : j2.id,
      brancasNome: j1Brancas ? j1.nome : j2.nome,
      brancasSigla: j1Brancas ? j1.escolaSigla : j2.escolaSigla,
      pretasId: j1Brancas ? j2.id : j1.id,
      pretasNome: j1Brancas ? j2.nome : j1.nome,
      pretasSigla: j1Brancas ? j2.escolaSigla : j1.escolaSigla,
      resultado: 'PENDENTE',
    });
  }

  // Coloca BYE por último na numeração das mesas
  const byeMesas = mesas.map((m, idx) => ({ ...m, mesa: emparelhados.length + idx + 1 }));

  return {
    ...estrutura,
    rodadas: [
      ...estrutura.rodadas,
      {
        numero: estrutura.rodadas.length + 1,
        mesas: [...emparelhados, ...byeMesas],
      },
    ],
  };
}
