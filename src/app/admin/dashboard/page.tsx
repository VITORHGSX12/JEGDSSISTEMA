'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import {
  Shield,
  ShieldCheck,
  Building2,
  CheckCheck,
  ClipboardList,
  IdCard,
  Megaphone,
  RefreshCw,
  School,
  Users,
  Trophy,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Printer,
  Download,
  PlusCircle,
  Trash2,
  FileText,
  Search,
  Bell,
  Clock,
  Calendar,
  AlertCircle,
  CheckSquare,
  Square,
  Eye,
  MessageSquare,
  QrCode,
  LogOut,
  UserPlus
} from 'lucide-react';
import { JegdStorage } from '@/lib/storage';
import { JegdPdfGenerator } from '@/lib/pdf-generator';
import { EventosApi } from '@/lib/eventos-service';
import {
  Municipio,
  Escola,
  Atleta,
  InscricaoEquipe,
  ComunicadoAviso,
  StatusInscricao,
  ModalidadeConfig,
  Genero,
  TipoDocumento,
  ModalidadeCodigo,
  CategoriaIdade
} from '@/types/jegd';
import { JegdsRulesService, PROVAS_ATLETISMO_POR_CATEGORIA } from '@/services/jegds-rules';
import { ModalAnaliseInscricao } from './components/ModalAnaliseInscricao';
import { ModalNovoAviso } from './components/ModalNovoAviso';
import { ModalObsAtleta } from './components/ModalObsAtleta';
import { AbaEscolasLote } from './components/AbaEscolasLote';
import { AbaPainelAlunos } from './components/AbaPainelAlunos';
import { AbaHomologacao } from './components/AbaHomologacao';
import { AbaAlertas } from './components/AbaAlertas';
import { AbaSumulas } from './components/AbaSumulas';
import { AbaComunicados } from './components/AbaComunicados';
import { AbaCrachaLogistica } from './components/AbaCrachaLogistica';
import { AbaEventosCompeticao } from './components/AbaEventosCompeticao';
import { ModalConfigCadernoAtletismo, OpcoesCadernoAtletismo } from './components/ModalConfigCadernoAtletismo';
import { ModalCadastroAtleta } from '@/app/escola/atletas/components/ModalCadastroAtleta';

export default function AdminDashboardPage() {
  const router = useRouter();
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [municipioAtual, setMunicipioAtual] = useState<Municipio | null>(null);
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [atletas, setAtletas] = useState<Atleta[]>([]);
  const [inscricoes, setInscricoes] = useState<InscricaoEquipe[]>([]);
  const [modalidades, setModalidades] = useState<ModalidadeConfig[]>([]);
  const [comunicados, setComunicados] = useState<ComunicadoAviso[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [abaAtiva, setAbaAtiva] = useState<'ESCOLAS_LOTE' | 'PAINEL_ALUNOS' | 'HOMOLOGACAO' | 'ALERTAS' | 'LISTAS_CHAMADA' | 'CRACHA_LOGISTICA' | 'EVENTOS_DIA' | 'AVISOS'>('ESCOLAS_LOTE');
  const [escolaSelecionadaId, setEscolaSelecionadaId] = useState<string>('');
  const [filtroStatus, setFiltroStatus] = useState<string>('TODOS');
  const [subAbaHomologacao, setSubAbaHomologacao] = useState<'EQUIPES' | 'ALERTAS'>('EQUIPES');
  const [busca, setBusca] = useState('');
  const [gerandoPdf, setGerandoPdf] = useState(false);

  // Modal Nova Escola no Município
  const [modalNovaEscolaAberto, setModalNovaEscolaAberto] = useState(false);
  const [novaEscolaNome, setNovaEscolaNome] = useState('');
  const [novaEscolaSigla, setNovaEscolaSigla] = useState('');
  const [novaEscolaInep, setNovaEscolaInep] = useState('');
  const [novaEscolaRede, setNovaEscolaRede] = useState<'MUNICIPAL' | 'ESTADUAL' | 'PARTICULAR' | 'FEDERAL'>('MUNICIPAL');
  const [novaEscolaEmail, setNovaEscolaEmail] = useState('');

  // Filtros Avançados do Lote da Escola
  const [filtroModalidadeLote, setFiltroModalidadeLote] = useState<string>('TODAS');
  const [filtroCategoriaLote, setFiltroCategoriaLote] = useState<string>('TODAS');
  const [filtroSexoLote, setFiltroSexoLote] = useState<string>('TODOS');
  const [modoVisualizacaoLote, setModoVisualizacaoLote] = useState<'CARDS' | 'TABELA'>('TABELA');

  // Modal de Julgamento / Parecer de Inscrição
  const [modalParecerAberto, setModalParecerAberto] = useState(false);
  const [inscricaoEmAnalise, setInscricaoEmAnalise] = useState<InscricaoEquipe | null>(null);
  const [novoStatus, setNovoStatus] = useState<StatusInscricao>('VALIDADA');
  const [motivoRejeicao, setMotivoRejeicao] = useState('');
  const [parecerTexto, setParecerTexto] = useState('');

  // Modal de Observação de Conferência de Atleta
  const [modalObsAtletaAberto, setModalObsAtletaAberto] = useState(false);
  const [atletaObs, setAtletaObs] = useState<Atleta | null>(null);
  const [obsTexto, setObsTexto] = useState('');

  // Modal Novo Comunicado
  const [modalAvisoAberto, setModalAvisoAberto] = useState(false);
  const [novoAvisoTitulo, setNovoAvisoTitulo] = useState('');
  const [novoAvisoConteudo, setNovoAvisoConteudo] = useState('');
  const [novoAvisoCategoria, setNovoAvisoCategoria] = useState<'CRONOGRAMA' | 'REGULAMENTO' | 'ALERTA' | 'RESULTADOS'>('CRONOGRAMA');
  const [novoAvisoUrgente, setNovoAvisoUrgente] = useState(false);

  const [sincronizandoOnline, setSincronizandoOnline] = useState(false);
  const [ultimaSincronizacao, setUltimaSincronizacao] = useState<string>('Agora');

  // Modal de Inscrição / Cadastro de Aluno pela Coordenação
  const [modalCadastroAtletaAberto, setModalCadastroAtletaAberto] = useState(false);
  const [atletaEditando, setAtletaEditando] = useState<Atleta | null>(null);
  const [salvandoAtleta, setSalvandoAtleta] = useState(false);
  const [erroSalvarAtleta, setErroSalvarAtleta] = useState<string | null>(null);
  const [ultimoAtletaSalvo, setUltimoAtletaSalvo] = useState<{ nome: string; codigo: string } | null>(null);
  const [nomeCompleto, setNomeCompleto] = useState('');
  const [dataNascimento, setDataNascimento] = useState('2013-05-10');
  const [sexo, setSexo] = useState<Genero>('MASCULINO');
  const [documentoTipo, setDocumentoTipo] = useState<TipoDocumento>('RG');
  const [documentoNumero, setDocumentoNumero] = useState('');
  const [semDocumento, setSemDocumento] = useState(false);
  const [matricula, setMatricula] = useState('');
  const [serieTurma, setSerieTurma] = useState('7º Ano (Fundamental)');
  const [fotoBase64, setFotoBase64] = useState<string | undefined>(undefined);
  const [modalidadesEscolhidas, setModalidadesEscolhidas] = useState<ModalidadeCodigo[]>([]);
  const [provasAtletismo, setProvasAtletismo] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    JegdStorage.init();
    if (!JegdStorage.isAdminAuth()) {
      router.push('/admin/login');
      return;
    }
    const munList = JegdStorage.getMunicipios();
    setMunicipios(munList);

    const user = JegdStorage.getCurrentUser();
    setCurrentUser(user);
    let curMun = JegdStorage.getCurrentMunicipio();

    // Se for coordenador local, força o município atribuído ao seu usuário
    if (user && user.papel === 'COORDENADOR' && user.municipioId) {
      const userMun = munList.find(m => m.id === user.municipioId);
      if (userMun) {
        curMun = userMun;
        JegdStorage.setCurrentMunicipio(userMun);
      }
    }

    setMunicipioAtual(curMun);
    carregarTodosDados(curMun?.id);

    // Event listener para atualizações instantâneas de sincronização
    const handleDataSynced = () => {
      const targetMun = JegdStorage.getCurrentMunicipio();
      carregarTodosDados(targetMun?.id);
      setUltimaSincronizacao(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };

    window.addEventListener('jegd-data-synced', handleDataSynced);

    // Sincroniza apenas ao voltar para a aba após cooldown de 2min (sem polling contínuo acordando o banco)
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        JegdStorage.sincronizarComNuvem(false).catch(() => { });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('jegd-data-synced', handleDataSynced);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const handleForcarSincronizacao = async () => {
    setSincronizandoOnline(true);
    await JegdStorage.sincronizarComNuvem(true);
    const curMun = JegdStorage.getCurrentMunicipio();
    carregarTodosDados(curMun?.id);
    setUltimaSincronizacao(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    setTimeout(() => setSincronizandoOnline(false), 600);
  };

  const carregarTodosDados = (targetMunId?: string) => {
    const curMun = targetMunId ? JegdStorage.getMunicipioById(targetMunId) : JegdStorage.getCurrentMunicipio();
    const munId = curMun?.id;
    if (curMun) setMunicipioAtual(curMun);

    const escList = JegdStorage.getEscolas(munId);
    setEscolas(escList);
    setAtletas(JegdStorage.getAtletas(undefined, munId));
    setInscricoes(JegdStorage.getInscricoes(undefined, munId));
    setModalidades(JegdStorage.getModalidades(munId));
    setComunicados(JegdStorage.getComunicados(munId));
    if (escList.length > 0) {
      setEscolaSelecionadaId(prev => {
        if (prev && escList.some(e => e.id === prev)) {
          return prev;
        }
        return escList[0].id;
      });
    } else {
      setEscolaSelecionadaId('');
    }
  };

  const handleMudarMunicipio = (munId: string) => {
    if (JegdStorage.isDomainLocked()) return;
    const currentUser = JegdStorage.getCurrentUser();
    if (currentUser?.papel === 'COORDENADOR' && !JegdStorage.isSuperAdminAuth()) return;

    const munObj = municipios.find(m => m.id === munId);
    if (munObj) {
      JegdStorage.setCurrentMunicipio(munObj);
      setMunicipioAtual(munObj);
      carregarTodosDados(munId);
    }
  };

  const handleCriarEscola = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novaEscolaNome.trim()) return;

    const curMun = municipioAtual || JegdStorage.getCurrentMunicipio();
    const cleanSigla = (novaEscolaSigla || novaEscolaNome).toLowerCase().replace(/[^a-z0-9]/g, '');
    const id = `esc-${cleanSigla}-${Date.now()}`;
    const email = novaEscolaEmail.trim() || `${cleanSigla}@semed.${curMun.slug || 'municipal'}.gov.br`;

    const novaEsc: Escola = {
      id,
      municipioId: curMun.id,
      nome: novaEscolaNome.trim(),
      sigla: (novaEscolaSigla || novaEscolaNome).toUpperCase().trim(),
      inep: novaEscolaInep.trim() || '21000000',
      rede: novaEscolaRede,
      bairro: 'Centro',
      endereco: `${curMun.nome} - ${curMun.uf}`,
      responsavelNome: 'Direção / Coordenação',
      responsavelTelefone: '(99) 98800-0000',
      loginEmail: email,
      senhaHash: '123456',
      createdAt: new Date().toISOString()
    };

    JegdStorage.saveEscola(novaEsc);
    carregarTodosDados(curMun.id);
    setModalNovaEscolaAberto(false);
    setNovaEscolaNome('');
    setNovaEscolaSigla('');
    setNovaEscolaInep('');
    setNovaEscolaEmail('');
  };

  const toggleConferenciaAtleta = async (atleta: Atleta) => {
    const novoStatus = !atleta.conferidoPeloCoordenador;
    JegdStorage.updateAtletaConferencia(atleta.id, novoStatus);
    const inscsDoAtleta = inscricoes.filter(
      (i) => i.escolaId === atleta.escolaId && i.atletaIds.includes(atleta.id)
    );
    const dataHomologacao = novoStatus ? new Date().toLocaleString('pt-BR') : undefined;
    carregarTodosDados();
    const resultados = await Promise.all(
      inscsDoAtleta.map((insc) =>
        JegdStorage.saveInscricao({
          ...insc,
          status: novoStatus ? 'VALIDADA' : 'PENDENTE',
          motivoRejeicao: undefined,
          dataHomologacao,
        })
      )
    );
    const falha = resultados.find((r) => !r.ok);
    if (falha) {
      alert(`Atenção: não foi possível sincronizar a conferência com o servidor (${falha.error || 'erro de rede'}).`);
    }
    carregarTodosDados();
  };

  const aprovarInscricoesEAtletas = async (inscricoesAlvo: InscricaoEquipe[], atletaIds: string[]) => {
    atletaIds.forEach((atletaId) => {
      JegdStorage.updateAtletaConferencia(atletaId, true);
    });

    const dataHomologacao = new Date().toLocaleString('pt-BR');
    const resultados = await Promise.all(
      inscricoesAlvo.map((insc) =>
        JegdStorage.saveInscricao({
          ...insc,
          status: 'VALIDADA',
          motivoRejeicao: undefined,
          parecerComite: insc.parecerComite || 'Equipe aprovada e homologada pelo Comitê Organizador do JEGDS 2026.',
          dataHomologacao
        })
      )
    );
    const falha = resultados.find((r) => !r.ok);
    if (falha) {
      alert(`Atenção: falha ao salvar homologação no servidor (${falha.error || 'erro de rede'}). Tente novamente.`);
    }

    carregarTodosDados();
  };

  const handleAprovarEquipeModalidade = (escola: Escola, modalidade: ModalidadeConfig, atletasDaEquipe: Atleta[]) => {
    const atletaIds = atletasDaEquipe.map((a) => a.id);
    const atletaIdSet = new Set(atletaIds);
    let inscricoesRelacionadas = inscricoes.filter(
      (i) =>
        i.escolaId === escola.id &&
        (i.modalidadeCodigo?.toLowerCase() === modalidade.codigo.toLowerCase() ||
          i.modalidadeNome?.toLowerCase().includes(modalidade.nome.toLowerCase())) &&
        i.atletaIds.some((id) => atletaIdSet.has(id))
    );

    // Garante que todos os atletas da modalidade tenham sua inscrição persistida como VALIDADA no Neon
    const idsCobertos = new Set(inscricoesRelacionadas.flatMap((i) => i.atletaIds));
    const faltantes = atletasDaEquipe.filter((a) => !idsCobertos.has(a.id));
    if (faltantes.length > 0) {
      const porGrupo = new Map<string, Atleta[]>();
      faltantes.forEach((a) => {
        const key = `${a.categoriaCalculada || 'INFANTIL'}__${a.sexo}`;
        if (!porGrupo.has(key)) porGrupo.set(key, []);
        porGrupo.get(key)!.push(a);
      });
      const extras: InscricaoEquipe[] = [];
      const agoraIso = new Date().toISOString();
      porGrupo.forEach((lista, key) => {
        const [cat, sx] = key.split('__');
        extras.push({
          id: `insc-${escola.id}-${modalidade.codigo}-${cat}-${sx}`,
          municipioId: escola.municipioId,
          escolaId: escola.id,
          modalidadeCodigo: modalidade.codigo,
          modalidadeNome: modalidade.nome,
          categoria: cat as any,
          sexo: sx as any,
          atletaIds: lista.map((a) => a.id),
          comissaoIds: [],
          status: 'VALIDADA',
          dataInscricao: agoraIso,
          createdAt: agoraIso,
          updatedAt: agoraIso,
        });
      });
      inscricoesRelacionadas = [...inscricoesRelacionadas, ...extras];
    }

    aprovarInscricoesEAtletas(inscricoesRelacionadas, atletaIds);
  };

  const handleAprovarEquipeDireto = (insc: InscricaoEquipe) => {
    aprovarInscricoesEAtletas([insc], insc.atletaIds);
  };

  const handleAprovarLoteEquipes = (inscs: InscricaoEquipe[]) => {
    const pendentes = inscs.filter((i) => i.status !== 'VALIDADA');
    if (pendentes.length === 0) return;
    const idsUnicos = Array.from(new Set(pendentes.flatMap((i) => i.atletaIds)));
    aprovarInscricoesEAtletas(pendentes, idsUnicos);
  };

  const abrirModalObsAtleta = (atleta: Atleta) => {
    setAtletaObs(atleta);
    setObsTexto(atleta.observacaoCoordenador || '');
    setModalObsAtletaAberto(true);
  };

  const salvarObsAtleta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!atletaObs) return;
    JegdStorage.updateAtletaConferencia(atletaObs.id, atletaObs.conferidoPeloCoordenador || false, obsTexto);
    carregarTodosDados();
    setModalObsAtletaAberto(false);
  };

  const handleImprimirLoteEscola = async (
    esc: Escola,
    filtroMod?: string,
    filtroCat?: string,
    filtroSex?: string
  ) => {
    setGerandoPdf(true);
    try {
      const atletasEscola = atletas.filter(a => a.escolaId === esc.id);
      const inscricoesEscola = inscricoes.filter(i => i.escolaId === esc.id);
      await JegdPdfGenerator.gerarLoteCompletoEscola(
        esc,
        atletasEscola,
        inscricoesEscola,
        filtroMod,
        filtroCat,
        filtroSex
      );
    } catch (e) {
      console.error(e);
      alert('Erro ao gerar relatório do lote da escola.');
    } finally {
      setGerandoPdf(false);
    }
  };

  const handleGerarCrachasEscola = async (esc: Escola) => {
    try {
      setGerandoPdf(true);
      const atletasEscola = atletas.filter(a => a.escolaId === esc.id);
      if (atletasEscola.length === 0) {
        alert('Esta escola não possui nenhum atleta cadastrado para gerar crachás.');
        return;
      }
      await JegdPdfGenerator.gerarCrachasEmLote(esc, atletasEscola);
    } catch (e) {
      console.error(e);
      alert('Erro ao gerar crachás da escola em PDF.');
    } finally {
      setGerandoPdf(false);
    }
  };

  const handleGerarTodosCrachas = async () => {
    try {
      setGerandoPdf(true);
      if (atletas.length === 0) {
        alert('Nenhum atleta cadastrado no sistema.');
        return;
      }
      await JegdPdfGenerator.gerarTodosCrachasGeral(escolas, atletas);
    } catch (e) {
      console.error(e);
      alert('Erro ao gerar todos os crachás.');
    } finally {
      setGerandoPdf(false);
    }
  };

  const handleGerarCrachaIndividual = async (atleta: Atleta, esc?: Escola) => {
    try {
      const escolaObj = esc || escolas.find(e => e.id === atleta.escolaId) || {
        id: atleta.escolaId,
        nome: 'Escola Municipal',
        sigla: 'SEMED',
        inep: '',
        rede: 'MUNICIPAL',
        bairro: '',
        endereco: '',
        responsavelNome: '',
        responsavelTelefone: '',
        loginEmail: '',
        createdAt: ''
      };
      await JegdPdfGenerator.gerarCrachaIndividual(atleta, escolaObj);
    } catch (e) {
      console.error(e);
      alert('Erro ao gerar crachá individual em PDF.');
    }
  };

  const abrirModalAnalise = (insc: InscricaoEquipe) => {
    setInscricaoEmAnalise(insc);
    setNovoStatus(insc.status === 'PENDENTE' ? 'VALIDADA' : insc.status);
    setMotivoRejeicao(insc.motivoRejeicao || '');
    setParecerTexto(insc.parecerComite || 'Inscrição analisada e homologada pelo Comitê Organizador do JEGDS 2026.');
    setModalParecerAberto(true);
  };

  const salvarAnalise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inscricaoEmAnalise) return;

    const atualizada: InscricaoEquipe = {
      ...inscricaoEmAnalise,
      status: novoStatus,
      motivoRejeicao: novoStatus === 'REJEITADA' ? motivoRejeicao : undefined,
      parecerComite: parecerTexto,
      dataHomologacao: new Date().toLocaleString('pt-BR')
    };

    JegdStorage.saveInscricao(atualizada);
    carregarTodosDados();
    setModalParecerAberto(false);
  };

  const handleSalvarAviso = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoAvisoTitulo || !novoAvisoConteudo) {
      alert('Preencha o título e conteúdo do comunicado.');
      return;
    }

    const aviso: ComunicadoAviso = {
      id: `aviso-${Date.now()}`,
      titulo: novoAvisoTitulo,
      conteudo: novoAvisoConteudo,
      categoria: novoAvisoCategoria,
      dataPublicacao: new Date().toLocaleDateString('pt-BR'),
      urgente: novoAvisoUrgente,
      autor: 'Comitê Organizador JEGDS 2026'
    };

    JegdStorage.saveComunicado(aviso);
    carregarTodosDados();
    setModalAvisoAberto(false);
    setNovoAvisoTitulo('');
    setNovoAvisoConteudo('');
  };

  const extrairCategoriasData = (mod: ModalidadeConfig, escolaIdFiltro?: string) => {
    const sexos = ['MASCULINO', 'FEMININO'];
    const categoriasData: {
      categoria: string;
      sexo: string;
      equipeId?: string;
      equipeLabel?: string;
      atletasComEscola: {
        atleta: Atleta;
        escola: Escola;
        provas?: string[];
        equipeId?: string;
        equipeLabel?: string;
      }[];
    }[] = [];

    mod.categoriasPermitidas.forEach(cat => {
      sexos.forEach(sexo => {
        // Validação da matriz da modalidade
        const validacao = JegdsRulesService.validarMatriz(mod.codigo, cat as any, sexo as any);
        if (!validacao.valido) return;

        const inscricoesCat = inscricoes
          .filter(
            i => (i.modalidadeCodigo?.toLowerCase() === mod.codigo.toLowerCase() ||
              i.modalidadeNome?.toLowerCase().includes(mod.nome.toLowerCase())) &&
              i.categoria === cat &&
              i.sexo === sexo &&
              (!escolaIdFiltro || i.escolaId === escolaIdFiltro)
          )
          .sort((a, b) => {
            const cmpEsc = a.escolaId.localeCompare(b.escolaId);
            if (cmpEsc !== 0) return cmpEsc;
            const eqA = a.numeroEquipe || (/(-B|-eq2|__eq2|_2)$/i.test(a.id) ? 2 : 1);
            const eqB = b.numeroEquipe || (/(-B|-eq2|__eq2|_2)$/i.test(b.id) ? 2 : 1);
            return eqA - eqB;
          });

        if (inscricoesCat.length > 0) {
          const qtdPorEscola = new Map<string, number>();
          inscricoesCat.forEach(i => {
            qtdPorEscola.set(i.escolaId, (qtdPorEscola.get(i.escolaId) || 0) + 1);
          });

          const seqPorEscola = new Map<string, number>();
          inscricoesCat.forEach(insc => {
            const escolaObj = escolas.find(e => e.id === insc.escolaId);
            if (!escolaObj) return;

            const totalEsc = qtdPorEscola.get(insc.escolaId) || 1;
            const seq = (seqPorEscola.get(insc.escolaId) || 0) + 1;
            seqPorEscola.set(insc.escolaId, seq);

            const isEqB = insc.numeroEquipe === 2 || /(-B|-eq2|__eq2|_2)$/i.test(insc.id);
            const equipeLabel = totalEsc > 1 ? (isEqB ? 'Equipe B' : seq === 2 ? 'Equipe B' : 'Equipe A') : undefined;
            const equipeId = totalEsc > 1 ? insc.id : undefined;

            const listaEquipe: {
              atleta: Atleta;
              escola: Escola;
              provas?: string[];
              equipeId?: string;
              equipeLabel?: string;
            }[] = [];

            insc.atletaIds.forEach(atlId => {
              const atlObj = atletas.find(a => a.id === atlId);
              if (atlObj && (!escolaIdFiltro || atlObj.escolaId === escolaIdFiltro) && !listaEquipe.some(x => x.atleta.id === atlObj.id)) {
                listaEquipe.push({
                  atleta: atlObj,
                  escola: escolaObj,
                  provas: insc.provasPorAtleta?.[atlId],
                  equipeId,
                  equipeLabel,
                });
              }
            });

            listaEquipe.sort((a, b) => a.atleta.nomeCompleto.localeCompare(b.atleta.nomeCompleto));

            if (listaEquipe.length > 0) {
              categoriasData.push({
                categoria: cat,
                sexo,
                equipeId,
                equipeLabel,
                atletasComEscola: listaEquipe,
              });
            }
          });
          return;
        }

        // Caso a escola ainda não tenha formalizado inscrição de equipe, inclui atletas aptos cadastrados como prévia
        const atletasComEscola: { atleta: Atleta; escola: Escola; provas?: string[] }[] = [];
        atletas.forEach(atl => {
          if (escolaIdFiltro && atl.escolaId !== escolaIdFiltro) return;
          const catAtl = atl.categoriaCalculada;
          if (catAtl === cat && atl.sexo === sexo) {
            const temMod = atl.modalidadesInscritas?.some(m =>
              m.modalidadeCodigo?.toLowerCase() === mod.codigo.toLowerCase() ||
              m.modalidadeNome?.toLowerCase().includes(mod.nome.toLowerCase())
            );
            if (temMod && !atletasComEscola.some(x => x.atleta.id === atl.id)) {
              const escolaObj = escolas.find(e => e.id === atl.escolaId);
              if (escolaObj) {
                atletasComEscola.push({
                  atleta: atl,
                  escola: escolaObj
                });
              }
            }
          }
        });

        atletasComEscola.sort((a, b) => a.atleta.nomeCompleto.localeCompare(b.atleta.nomeCompleto));

        categoriasData.push({
          categoria: cat,
          sexo,
          atletasComEscola
        });
      });
    });

    return categoriasData;
  };

  const handleGerarListaChamada = async (mod: ModalidadeConfig, categoria: string, sexo: string, escolaId?: string) => {
    const categoriasData = extrairCategoriasData(mod, escolaId);
    const catsEncontradas = categoriasData.filter(c => c.categoria === categoria && c.sexo === sexo);
    const atletasComEscola = catsEncontradas.flatMap(c => c.atletasComEscola);
    const escolaObj = escolaId ? escolas.find(e => e.id === escolaId) : undefined;

    if (atletasComEscola.length === 0 && !escolaObj) {
      alert(`Nenhum atleta inscrito ou cadastrado nesta categoria (${categoria} - ${sexo}) para gerar a súmula.`);
      return;
    }

    if (escolaObj) {
      if (catsEncontradas.length > 1) {
        await JegdPdfGenerator.gerarCadernoModalidadeCompleto(mod, catsEncontradas, { escolaFiltro: escolaObj });
      } else {
        await JegdPdfGenerator.gerarSumulaEscolaIndividual(
          mod.nome,
          categoria,
          sexo,
          new Date(mod.dataEvento).toLocaleDateString('pt-BR'),
          atletasComEscola,
          escolaObj,
          catsEncontradas[0]?.equipeLabel
        );
      }
    } else {
      await JegdPdfGenerator.gerarListaChamadaOficial(
        mod.nome,
        categoria,
        sexo,
        new Date(mod.dataEvento).toLocaleDateString('pt-BR'),
        atletasComEscola
      );
    }
  };

  const carregarPartidasFinaisSeguras = async () => {
    try {
      const mun = JegdStorage.getCurrentMunicipio();
      const bundle = await EventosApi.carregar(mun?.id, { incluirAtletas: false, nocache: true });
      return bundle.partidas || [];
    } catch {
      return [];
    }
  };

  const handleGerarCadernoModalidade = async (
    mod: ModalidadeConfig,
    escolaId?: string,
    incluirEspacoFinais: boolean = true
  ) => {
    const categoriasData = extrairCategoriasData(mod, escolaId);
    const escolaObj = escolaId ? escolas.find(e => e.id === escolaId) : undefined;
    if (escolaObj) {
      await JegdPdfGenerator.gerarCadernoModalidadeCompleto(mod, categoriasData, { escolaFiltro: escolaObj });
    } else {
      const partidasFinais = incluirEspacoFinais ? await carregarPartidasFinaisSeguras() : [];
      await JegdPdfGenerator.gerarCadernoModalidadeCompleto(mod, categoriasData, {
        incluirEspacoFinais,
        partidasFinais,
      });
    }
  };

  const handleGerarCadernoGeralArbitragem = async (incluirEspacoFinais: boolean = true) => {
    const modalidadesCompletas = modalidades.map(mod => ({
      modalidade: mod,
      categoriasData: extrairCategoriasData(mod)
    }));
    const partidasFinais = incluirEspacoFinais ? await carregarPartidasFinaisSeguras() : [];
    await JegdPdfGenerator.gerarCadernoGeralArbitragem(modalidadesCompletas, {
      incluirEspacoFinais,
      partidasFinais,
    });
  };

  const handleGerarCadernoFinaisModalidade = async (mod: ModalidadeConfig) => {
    const categoriasData = extrairCategoriasData(mod);
    const partidasFinais = await carregarPartidasFinaisSeguras();
    await JegdPdfGenerator.gerarCadernoFinaisModalidade(mod, categoriasData, partidasFinais);
  };

  const handleGerarCadernoGeralFinais = async () => {
    const modalidadesCompletas = modalidades.map(mod => ({
      modalidade: mod,
      categoriasData: extrairCategoriasData(mod)
    }));
    const partidasFinais = await carregarPartidasFinaisSeguras();
    await JegdPdfGenerator.gerarCadernoGeralFinais(modalidadesCompletas, partidasFinais);
  };

  const handleGerarCadernoPistaAtletismo = async (
    mod?: ModalidadeConfig,
    opcoes?: OpcoesCadernoAtletismo
  ) => {
    const modAtletismo =
      mod ||
      modalidades.find((m) => m.codigo.toLowerCase().includes('atletismo') || m.nome.toLowerCase().includes('atletismo'));
    if (!modAtletismo) {
      alert('Modalidade Atletismo não encontrada.');
      return;
    }
    const categoriasData = extrairCategoriasData(modAtletismo);
    let chaveamentosAtletismo: any[] = [];
    try {
      const mun = JegdStorage.getCurrentMunicipio();
      const bundle = await EventosApi.carregar(mun?.id, { incluirAtletas: false, nocache: true });
      chaveamentosAtletismo = (bundle.chaveamentos || []).filter(
        (c) => c.formato === 'BALIZAMENTO_ATLETISMO'
      );
    } catch {}
    await JegdPdfGenerator.gerarCadernoPistaAtletismo({
      modalidade: modAtletismo,
      categoriasData,
      chaveamentosAtletismo,
      maxRaias: opcoes?.maxRaias || 5,
      filtroPares: opcoes?.filtroPares,
      provasFiltro: opcoes?.provasFiltro,
      tituloEtapaPersonalizado: opcoes?.tituloEtapaPersonalizado,
    });
  };

  const handleGerarCadernoEscola = async (escola: Escola) => {
    const modalidadesCompletas = modalidades.map(mod => ({
      modalidade: mod,
      categoriasData: extrairCategoriasData(mod, escola.id)
    })).filter(item => item.categoriasData.some(c => c.atletasComEscola.length > 0));

    if (modalidadesCompletas.length === 0) {
      alert(`A escola ${escola.sigla || escola.nome} não possui atletas inscritos em modalidades no momento.`);
      return;
    }

    await JegdPdfGenerator.gerarCadernoSumulasEscola(escola, modalidadesCompletas);
  };

  const handleGerarModeloManual = async (mod?: ModalidadeConfig, categoria?: string, sexo?: string) => {
    if (mod) {
      await JegdPdfGenerator.gerarModeloManualModalidade(
        mod.nome,
        categoria || 'LIVRE',
        sexo || 'MASC / FEM',
        new Date(mod.dataEvento).toLocaleDateString('pt-BR')
      );
    } else {
      await JegdPdfGenerator.gerarModeloManualUniversal();
    }
  };

  const progressoEscolas = JegdStorage.getProgressoEscolas();
  const escolaSelecionada = escolas.find(e => e.id === escolaSelecionadaId);
  const atletasDaEscolaSelecionada = atletas.filter(a => a.escolaId === escolaSelecionadaId);
  const inscricoesDaEscolaSelecionada = inscricoes.filter(i => i.escolaId === escolaSelecionadaId);

  const catCalc = JegdsRulesService.calcularCategoria(dataNascimento);

  const modalidadesDisponiveis = modalidades.filter(mod => {
    if (!catCalc.categoria) return false;
    const res = JegdsRulesService.validarMatriz(mod.codigo, catCalc.categoria as CategoriaIdade, sexo);
    return res.valido;
  });

  const provasPermitidas = catCalc.categoria ? (PROVAS_ATLETISMO_POR_CATEGORIA[catCalc.categoria] || []) : [];

  const toggleModalidade = (modCodigo: ModalidadeCodigo) => {
    if (modalidadesEscolhidas.includes(modCodigo)) {
      setModalidadesEscolhidas(modalidadesEscolhidas.filter(c => c !== modCodigo));
      if (modCodigo === 'atletismo') setProvasAtletismo([]);
    } else {
      // 1. Verificação de travas de vagas da escola para a modalidade/categoria/sexo
      if (escolaSelecionada?.id && catCalc.categoria) {
        const vagasInfo = JegdStorage.getVagasModalidadeInfo(
          escolaSelecionada.id,
          modCodigo,
          catCalc.categoria,
          sexo,
          atletaEditando?.id
        );
        if (vagasInfo.esgotado) {
          alert(`⚠️ Vagas Esgotadas: A escola já preencheu todas as ${vagasInfo.limiteMaximo} vagas permitidas pelo regulamento oficial do JEGDS 2026 para esta modalidade (${catCalc.categoria} - ${sexo}).`);
          return;
        }
      }

      // 2. Validação individual do estudante (Art. 13 - máx 1 coletiva e 2 individuais)
      const proximas = [...modalidadesEscolhidas, modCodigo];
      const validacaoArt13 = JegdsRulesService.validarLimiteModalidadesAtleta(proximas as any);
      if (!validacaoArt13.valido) {
        alert(validacaoArt13.erro);
        return;
      }
      setModalidadesEscolhidas(proximas);
    }
  };

  const toggleProva = (prova: string) => {
    if (provasAtletismo.includes(prova)) {
      setProvasAtletismo(provasAtletismo.filter(p => p !== prova));
    } else {
      if (provasAtletismo.length >= 2) {
        alert('No Atletismo, cada atleta pode disputar no máximo 2 provas.');
        return;
      }
      setProvasAtletismo([...provasAtletismo, prova]);
    }
  };

  const handleFotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert('A foto deve ter no máximo 2MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFotoBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setFotoBase64(undefined);
    }
  };

  const diagnosticoDuplicidade = React.useMemo(() => {
    if (atletaEditando || !escolaSelecionada) return { duplicado: false };
    if (!nomeCompleto.trim() && !documentoNumero.trim()) return { duplicado: false };
    return JegdStorage.verificarDuplicidadeAtleta({
      nomeCompleto,
      dataNascimento,
      documentoNumero: semDocumento ? 'SEM DOCUMENTO' : documentoNumero,
      matricula,
      semDocumento,
      escolaIdAtual: escolaSelecionada.id
    });
  }, [atletaEditando, escolaSelecionada, nomeCompleto, dataNascimento, documentoNumero, matricula, semDocumento]);

  const handleAbrirModalNovoAtleta = (esc?: Escola, manterFeedback = false) => {
    const targetEsc = esc || escolaSelecionada;
    if (targetEsc) setEscolaSelecionadaId(targetEsc.id);
    setAtletaEditando(null);
    setErroSalvarAtleta(null);
    if (manterFeedback !== true) setUltimoAtletaSalvo(null);
    setNomeCompleto('');
    setDataNascimento('2013-05-10');
    setSexo('MASCULINO');
    setSemDocumento(false);
    setDocumentoTipo('RG');
    setDocumentoNumero('');
    const proximoCodigo = JegdStorage.gerarProximoCodigoInscricao(targetEsc?.municipioId || municipioAtual?.id);
    setMatricula(proximoCodigo);
    setSerieTurma('7º Ano (Fundamental)');
    setFotoBase64(undefined);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setModalidadesEscolhidas([]);
    setProvasAtletismo([]);
    setModalCadastroAtletaAberto(true);
  };

  const handleAbrirModalEditarAtleta = (atleta: Atleta, esc?: Escola) => {
    const targetEsc = esc || escolaSelecionada;
    if (targetEsc) setEscolaSelecionadaId(targetEsc.id);
    setAtletaEditando(atleta);
    setErroSalvarAtleta(null);
    setUltimoAtletaSalvo(null);
    setNomeCompleto(atleta.nomeCompleto);
    setDataNascimento(atleta.dataNascimento);
    setSexo(atleta.sexo);
    const atletaSemDoc = Boolean(atleta.semDocumento || atleta.documentoTipo === 'SEM_DOCUMENTO' || atleta.documentoNumero === 'SEM DOCUMENTO');
    setSemDocumento(atletaSemDoc);
    setDocumentoTipo(atleta.documentoTipo || (atletaSemDoc ? 'SEM_DOCUMENTO' : 'RG'));
    setDocumentoNumero(atletaSemDoc ? 'SEM DOCUMENTO' : (atleta.documentoNumero || ''));
    setMatricula(atleta.matricula);
    setSerieTurma(atleta.serieTurma);
    setFotoBase64(atleta.documentos?.foto3x4);
    const modsInsc = atleta.modalidadesInscritas?.map(m => m.modalidadeCodigo) || [];
    setModalidadesEscolhidas(modsInsc);
    const atletismoInsc = atleta.modalidadesInscritas?.find(m => m.modalidadeCodigo === 'atletismo');
    setProvasAtletismo(atletismoInsc?.provas || []);
    setModalCadastroAtletaAberto(true);
  };

  const handleSalvarAtletaCoord = async (continuar: boolean = false) => {
    if (salvandoAtleta) return;
    const targetEsc = escolaSelecionada;
    if (!targetEsc) {
      alert('Selecione uma escola para vincular o estudante.');
      return;
    }

    if (!nomeCompleto.trim() || !dataNascimento || (!semDocumento && !documentoNumero.trim())) {
      alert('Por favor, preencha o Nome Completo, Data de Nascimento e Documento do estudante (ou marque a opção "Aluno sem documentos").');
      return;
    }

    if (!catCalc.categoria) {
      alert('A data de nascimento informada está fora da faixa etária oficial do JEGDS 2026 (6 a 20 anos).');
      return;
    }

    if (modalidadesEscolhidas.length === 0) {
      alert('Selecione ao menos 1 modalidade para inscrever o estudante.');
      return;
    }

    if (modalidadesEscolhidas.includes('atletismo') && provasAtletismo.length === 0) {
      alert('Selecione ao menos 1 prova de Atletismo para este atleta.');
      return;
    }

    const currentUser = JegdStorage.getCurrentUser();
    const atletaId = atletaEditando ? atletaEditando.id : `atl-${Date.now()}`;
    const codigoFinal = matricula && matricula.trim() !== '' && !matricula.startsWith('MAT-')
      ? matricula
      : (atletaEditando?.matricula || JegdStorage.gerarProximoCodigoInscricao(targetEsc.municipioId));

    const modalidadesMapeadas = modalidadesEscolhidas.map(mCod => {
      const modObj = modalidades.find(m => m.codigo === mCod);
      return {
        modalidadeCodigo: mCod,
        modalidadeNome: modObj?.nome || mCod,
        provas: mCod === 'atletismo' ? provasAtletismo : undefined
      };
    });

    const autorCoord = currentUser?.nome
      ? (currentUser.nome.includes('SEMED') ? currentUser.nome : `${currentUser.nome} (SEMED)`)
      : 'Coordenação SEMED';

    const atleta: Atleta = {
      id: atletaId,
      escolaId: targetEsc.id,
      municipioId: targetEsc.municipioId || municipioAtual?.id,
      nomeCompleto: nomeCompleto.trim().toUpperCase(),
      dataNascimento,
      sexo,
      semDocumento,
      documentoTipo: semDocumento ? 'SEM_DOCUMENTO' : documentoTipo,
      documentoNumero: semDocumento ? 'SEM DOCUMENTO' : documentoNumero.trim(),
      matricula: codigoFinal,
      crachaToken: atletaEditando?.crachaToken || codigoFinal,
      serieTurma: serieTurma || '7º Ano (Fundamental)',
      telefoneContato: targetEsc.responsavelTelefone || '(99) 98801-0000',
      tipoSanguineo: 'O+',
      consentimentoResponsavel: true,
      cadastradoPor: atletaEditando?.cadastradoPor || autorCoord,
      categoriaCalculada: catCalc.categoria as CategoriaIdade,
      modalidadesInscritas: modalidadesMapeadas,
      conferidoPeloCoordenador: true,
      documentos: {
        ...(atletaEditando?.documentos || {}),
        foto3x4: fotoBase64
      },
      ativo: true,
      createdAt: atletaEditando ? atletaEditando.createdAt : new Date().toISOString()
    };

    setSalvandoAtleta(true);
    setErroSalvarAtleta(null);
    try {
      // 1. Salva o Atleta (aguarda confirmação do servidor)
      const res = await JegdStorage.saveAtleta(atleta);

      // 2. Sincroniza e monta automaticamente as equipes correspondentes da escola
      JegdStorage.syncAtletaComEquipes(targetEsc.id, res.atleta);

      // 3. Atualiza dados na tela
      carregarTodosDados(municipioAtual?.id);

      if (!res.ok) {
        setErroSalvarAtleta(res.error || 'Falha ao confirmar salvamento no servidor. Tente novamente.');
        return;
      }

      try {
        confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
      } catch { }

      if (continuar) {
        setUltimoAtletaSalvo({ nome: res.atleta.nomeCompleto, codigo: res.atleta.matricula });
        handleAbrirModalNovoAtleta(targetEsc, true);
      } else {
        setUltimoAtletaSalvo(null);
        setModalCadastroAtletaAberto(false);
      }
    } finally {
      setSalvandoAtleta(false);
    }
  };

  const handleExcluirAtletaCoord = async (atleta: Atleta) => {
    if (confirm(`Deseja realmente remover o aluno "${atleta.nomeCompleto}"? Ele também será removido das equipes desta escola.`)) {
      await JegdStorage.deleteAtleta(atleta.id);
      carregarTodosDados(municipioAtual?.id);
    }
  };

  // Alertas de inconsistência
  const alertasInconsistencia: { tipo: string; mensagem: string; escolaNome: string; atletaNome?: string }[] = [];
  atletas.forEach(a => {
    const esc = escolas.find(e => e.id === a.escolaId);
    if (!a.documentoNumero || a.documentoNumero.trim().length < 3) {
      alertasInconsistencia.push({
        tipo: 'DOCUMENTO_PENDENTE',
        mensagem: 'Número de RG ou Certidão não informado ou incompleto.',
        escolaNome: esc?.nome || 'Escola',
        atletaNome: a.nomeCompleto
      });
    }
    if (!a.consentimentoResponsavel) {
      alertasInconsistencia.push({
        tipo: 'LGPD_PENDENTE',
        mensagem: 'Falta confirmação de autorização expressa dos pais/responsáveis.',
        escolaNome: esc?.nome || 'Escola',
        atletaNome: a.nomeCompleto
      });
    }
  });

  return (
    <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 w-full">

      {/* ================= TOP BAR COMPACTO E MODERNO ================= */}
      <div className="bg-white border border-slate-200/90 rounded-xl px-4 py-3 sm:px-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">

          {/* Identificação da Coordenação e Município */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200/60 flex items-center justify-center text-emerald-800 shadow-2xs shrink-0">
              <ShieldCheck className="w-4 h-4 stroke-[2]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  Coordenação SEMED
                </h1>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/60 shrink-0">
                  {municipioAtual ? municipioAtual.siglaEvento : 'JEGDS 2026'}
                </span>
                <span className="text-[10px] font-medium text-slate-500 truncate">
                  {municipioAtual?.nome || 'Gonçalves Dias'} - {municipioAtual?.uf || 'MA'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                Operador: <span className="text-slate-700 font-semibold">{currentUser?.nome || 'Elias Veloso / Herbert de Sá'}</span>
              </p>
            </div>
          </div>

          {/* Ações Essenciais */}
          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto justify-end">

            {/* Alternar Município (SuperAdmin) */}
            {JegdStorage.isSuperAdminAuth() && !JegdStorage.isDomainLocked() && (
              <select
                value={municipioAtual?.id || ''}
                onChange={(e) => handleMudarMunicipio(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                {municipios.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome} ({m.siglaEvento})
                  </option>
                ))}
              </select>
            )}

            {/* Sincronização Online */}
            <button
              type="button"
              onClick={handleForcarSincronizacao}
              disabled={sincronizandoOnline}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/60 text-xs font-medium shadow-2xs flex items-center gap-1.5 transition-colors disabled:opacity-60"
              title="Sincronizar instantaneamente com o banco central Neon"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${sincronizandoOnline ? 'animate-spin' : ''}`} />
              <span>{sincronizandoOnline ? 'Sincronizando...' : `Online • ${ultimaSincronizacao}`}</span>
            </button>

            {/* Cadastrar Nova Escola */}
            <button
              type="button"
              onClick={() => setModalNovaEscolaAberto(true)}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium shadow-2xs flex items-center gap-1.5 transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5 text-slate-500" />
              <span>Nova Escola</span>
            </button>

            {/* Sair */}
            <button
              type="button"
              onClick={() => {
                JegdStorage.logoutAdmin();
                window.location.href = '/admin/login';
              }}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
              title="Desconectar do painel"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ================= NAVEGAÇÃO PRINCIPAL ENXUTA ================= */}
      <div className="flex items-center gap-1 border-b border-slate-200 pb-2 overflow-x-auto no-scrollbar w-full">
        <button
          onClick={() => setAbaAtiva('ESCOLAS_LOTE')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            abaAtiva === 'ESCOLAS_LOTE'
              ? 'bg-[#0F2540] text-white shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Escolas ({escolas.length})</span>
        </button>

        <button
          onClick={() => setAbaAtiva('PAINEL_ALUNOS')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            abaAtiva === 'PAINEL_ALUNOS'
              ? 'bg-[#0F2540] text-white shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Alunos ({atletas.length})</span>
        </button>

        <button
          onClick={() => setAbaAtiva('HOMOLOGACAO')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            abaAtiva === 'HOMOLOGACAO'
              ? 'bg-[#0F2540] text-white shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <CheckCheck className="w-3.5 h-3.5" />
          <span>Homologação</span>
          {alertasInconsistencia.length > 0 && (
            <span className={`px-1.5 py-0.2 rounded text-[10px] font-semibold ${
              abaAtiva === 'HOMOLOGACAO' ? 'bg-white text-rose-700' : 'bg-rose-500 text-white'
            }`}>
              {alertasInconsistencia.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setAbaAtiva('LISTAS_CHAMADA')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            abaAtiva === 'LISTAS_CHAMADA'
              ? 'bg-[#0F2540] text-white shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" />
          <span>Relatórios & Súmulas</span>
        </button>

        <button
          onClick={() => setAbaAtiva('CRACHA_LOGISTICA')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            abaAtiva === 'CRACHA_LOGISTICA'
              ? 'bg-[#0F2540] text-white shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <IdCard className="w-3.5 h-3.5" />
          <span>Crachás</span>
        </button>

        <button
          onClick={() => setAbaAtiva('EVENTOS_DIA')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            abaAtiva === 'EVENTOS_DIA'
              ? 'bg-[#00A878] text-white shadow-2xs'
              : 'text-[#087A5B] bg-emerald-50/70 hover:bg-emerald-100/70'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>Competição & Telão</span>
        </button>

        <button
          onClick={() => setAbaAtiva('AVISOS')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            abaAtiva === 'AVISOS'
              ? 'bg-[#0F2540] text-white shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Megaphone className="w-3.5 h-3.5" />
          <span>Avisos ({comunicados.length})</span>
        </button>
      </div>

      {/* ABA 1: HUB ESCOLAS */}
      {abaAtiva === 'ESCOLAS_LOTE' && (
        <AbaEscolasLote
          progressoEscolas={progressoEscolas}
          escolaSelecionadaId={escolaSelecionadaId}
          setEscolaSelecionadaId={setEscolaSelecionadaId}
          escolaSelecionada={escolaSelecionada}
          atletasDaEscolaSelecionada={atletasDaEscolaSelecionada}
          modalidades={modalidades}
          filtroModalidadeLote={filtroModalidadeLote}
          setFiltroModalidadeLote={setFiltroModalidadeLote}
          filtroCategoriaLote={filtroCategoriaLote}
          setFiltroCategoriaLote={setFiltroCategoriaLote}
          filtroSexoLote={filtroSexoLote}
          setFiltroSexoLote={setFiltroSexoLote}
          modoVisualizacaoLote={modoVisualizacaoLote}
          setModoVisualizacaoLote={setModoVisualizacaoLote}
          gerandoPdf={gerandoPdf}
          handleGerarCrachasEscola={handleGerarCrachasEscola}
          handleImprimirLoteEscola={handleImprimirLoteEscola}
          handleGerarCrachaIndividual={handleGerarCrachaIndividual}
          handleGerarCadernoEscola={handleGerarCadernoEscola}
          toggleConferenciaAtleta={toggleConferenciaAtleta}
          abrirModalObsAtleta={abrirModalObsAtleta}
          onNovoAtleta={handleAbrirModalNovoAtleta}
          onEditarAtleta={handleAbrirModalEditarAtleta}
          onExcluirAtleta={handleExcluirAtletaCoord}
          onAprovarEquipeModalidade={handleAprovarEquipeModalidade}
        />
      )}

      {/* ABA: PAINEL GERAL DE ALUNOS & MATRÍCULAS (MINI DASHBOARD GLASS LIQUID) */}
      {abaAtiva === 'PAINEL_ALUNOS' && (
        <AbaPainelAlunos
          atletas={atletas}
          escolas={escolas}
          modalidades={modalidades}
          inscricoes={inscricoes}
          onGerarCrachaIndividual={handleGerarCrachaIndividual}
          toggleConferenciaAtleta={toggleConferenciaAtleta}
        />
      )}

      {/* ABA 2: HOMOLOGAÇÃO DE INSCRIÇÕES & PENDÊNCIAS */}
      {abaAtiva === 'HOMOLOGACAO' && (
        <AbaHomologacao
          busca={busca}
          setBusca={setBusca}
          filtroStatus={filtroStatus}
          setFiltroStatus={setFiltroStatus}
          inscricoes={inscricoes}
          escolas={escolas}
          atletas={atletas}
          alertas={alertasInconsistencia}
          subAbaHomologacao={subAbaHomologacao}
          setSubAbaHomologacao={setSubAbaHomologacao}
          abrirModalAnalise={abrirModalAnalise}
          onAprovarEquipeDireto={handleAprovarEquipeDireto}
          onAprovarLoteEquipes={handleAprovarLoteEquipes}
        />
      )}

      {/* ABA 3: SÚMULAS & LISTAS OFICIAIS */}
      {abaAtiva === 'LISTAS_CHAMADA' && (
        <AbaSumulas
          modalidades={modalidades}
          escolas={escolas}
          atletas={atletas}
          inscricoes={inscricoes}
          handleGerarListaChamada={handleGerarListaChamada}
          handleGerarCadernoModalidade={handleGerarCadernoModalidade}
          handleGerarCadernoGeralArbitragem={handleGerarCadernoGeralArbitragem}
          handleGerarCadernoFinaisModalidade={handleGerarCadernoFinaisModalidade}
          handleGerarCadernoGeralFinais={handleGerarCadernoGeralFinais}
          handleGerarCadernoPistaAtletismo={handleGerarCadernoPistaAtletismo}
          handleGerarCadernoEscola={handleGerarCadernoEscola}
          handleGerarModeloManual={handleGerarModeloManual}
        />
      )}

      {/* ABA 4: LOGÍSTICA & VALIDAÇÃO DE CRACHÁS */}
      {abaAtiva === 'CRACHA_LOGISTICA' && (
        <AbaCrachaLogistica
          atletas={atletas}
          escolas={escolas}
          modalidades={modalidades}
          inscricoes={inscricoes}
          onGerarTodosCrachas={handleGerarTodosCrachas}
          gerandoPdf={gerandoPdf}
        />
      )}

      {/* ABA: EVENTOS DO DIA, PORTAL DE NOTÍCIAS & TELÃO */}
      {abaAtiva === 'EVENTOS_DIA' && (
        <AbaEventosCompeticao
          municipioId={municipioAtual?.id}
          escolas={escolas}
          atletas={atletas}
          inscricoes={inscricoes}
          modalidades={modalidades}
        />
      )}

      {/* ABA 5: COMUNICADOS E AVISOS */}
      {abaAtiva === 'AVISOS' && (
        <AbaComunicados comunicados={comunicados} />
      )}

      {/* Modal de Homologação / Parecer */}
      <ModalAnaliseInscricao
        isOpen={modalParecerAberto}
        inscricao={inscricaoEmAnalise}
        novoStatus={novoStatus}
        setNovoStatus={setNovoStatus}
        motivoRejeicao={motivoRejeicao}
        setMotivoRejeicao={setMotivoRejeicao}
        parecerTexto={parecerTexto}
        setParecerTexto={setParecerTexto}
        onClose={() => setModalParecerAberto(false)}
        onSubmit={salvarAnalise}
      />

      {/* Modal de Observação de Atleta */}
      <ModalObsAtleta
        isOpen={modalObsAtletaAberto}
        atleta={atletaObs}
        obsTexto={obsTexto}
        setObsTexto={setObsTexto}
        onClose={() => setModalObsAtletaAberto(false)}
        onSubmit={salvarObsAtleta}
      />

      {/* Modal de Publicação de Comunicado */}
      <ModalNovoAviso
        isOpen={modalAvisoAberto}
        titulo={novoAvisoTitulo}
        setTitulo={setNovoAvisoTitulo}
        conteudo={novoAvisoConteudo}
        setConteudo={setNovoAvisoConteudo}
        categoria={novoAvisoCategoria}
        setCategoria={setNovoAvisoCategoria}
        urgente={novoAvisoUrgente}
        setUrgente={setNovoAvisoUrgente}
        onClose={() => setModalAvisoAberto(false)}
        onSubmit={handleSalvarAviso}
      />

      {/* Modal de Cadastro de Nova Escola no Município */}
      {modalNovaEscolaAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full border border-[#E2EAE5] shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2EAE5] pb-3">
              <div>
                <h3 className="text-lg font-black text-[#17221D]">Cadastrar Nova Escola</h3>
                <p className="text-xs text-[#68756E]">
                  Adicionar ao município de <strong>{municipioAtual?.nome}</strong>
                </p>
              </div>
              <button
                onClick={() => setModalNovaEscolaAberto(false)}
                className="text-gray-400 hover:text-gray-700 font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCriarEscola} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#17221D] mb-1">
                  Nome da Escola *
                </label>
                <input
                  type="text"
                  required
                  value={novaEscolaNome}
                  onChange={(e) => setNovaEscolaNome(e.target.value)}
                  placeholder="Ex: Escola Municipal Novo Horizonte"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F7F9F8] border border-[#E2EAE5] text-xs font-bold focus:outline-none focus:border-[#00A878]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#17221D] mb-1">
                    Sigla / Nome Curto
                  </label>
                  <input
                    type="text"
                    value={novaEscolaSigla}
                    onChange={(e) => setNovaEscolaSigla(e.target.value)}
                    placeholder="Ex: NOVO HORIZONTE"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F7F9F8] border border-[#E2EAE5] text-xs font-bold focus:outline-none focus:border-[#00A878]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#17221D] mb-1">
                    Código INEP
                  </label>
                  <input
                    type="text"
                    value={novaEscolaInep}
                    onChange={(e) => setNovaEscolaInep(e.target.value)}
                    placeholder="Ex: 21004599"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F7F9F8] border border-[#E2EAE5] text-xs font-bold focus:outline-none focus:border-[#00A878]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#17221D] mb-1">
                    Rede de Ensino
                  </label>
                  <select
                    value={novaEscolaRede}
                    onChange={(e) => setNovaEscolaRede(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F7F9F8] border border-[#E2EAE5] text-xs font-bold focus:outline-none focus:border-[#00A878]"
                  >
                    <option value="MUNICIPAL">Municipal</option>
                    <option value="ESTADUAL">Estadual</option>
                    <option value="PARTICULAR">Particular</option>
                    <option value="FEDERAL">Federal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#17221D] mb-1">
                    E-mail Institucional (Login)
                  </label>
                  <input
                    type="email"
                    value={novaEscolaEmail}
                    onChange={(e) => setNovaEscolaEmail(e.target.value)}
                    placeholder="escola@semed.gov.br"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F7F9F8] border border-[#E2EAE5] text-xs font-bold focus:outline-none focus:border-[#00A878]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2EAE5]">
                <button
                  type="button"
                  onClick={() => setModalNovaEscolaAberto(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-[#17221D] font-bold text-xs hover:bg-gray-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#00A878] hover:bg-[#087A5B] text-white font-black text-xs shadow-sm"
                >
                  Cadastrar Escola
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Inscrição / Cadastro de Aluno pela Coordenação SEMED */}
      {escolaSelecionada && (
        <ModalCadastroAtleta
          isOpen={modalCadastroAtletaAberto}
          onClose={() => setModalCadastroAtletaAberto(false)}
          atletaEditando={atletaEditando}
          nomeCompleto={nomeCompleto}
          setNomeCompleto={setNomeCompleto}
          dataNascimento={dataNascimento}
          setDataNascimento={setDataNascimento}
          sexo={sexo}
          setSexo={setSexo}
          semDocumento={semDocumento}
          setSemDocumento={setSemDocumento}
          documentoTipo={documentoTipo}
          setDocumentoTipo={setDocumentoTipo}
          documentoNumero={documentoNumero}
          setDocumentoNumero={setDocumentoNumero}
          matricula={matricula}
          setMatricula={setMatricula}
          serieTurma={serieTurma}
          setSerieTurma={setSerieTurma}
          fotoBase64={fotoBase64}
          handleFotoUpload={handleFotoUpload}
          fileInputRef={fileInputRef}
          catCalc={catCalc}
          modalidadesDisponiveis={modalidadesDisponiveis}
          modalidadesEscolhidas={modalidadesEscolhidas}
          toggleModalidade={toggleModalidade}
          provasPermitidas={provasPermitidas}
          provasAtletismo={provasAtletismo}
          toggleProva={toggleProva}
          handleSalvarAtleta={handleSalvarAtletaCoord}
          escolaId={escolaSelecionada.id}
          diagnosticoDuplicidade={diagnosticoDuplicidade}
          salvando={salvandoAtleta}
          erroSalvar={erroSalvarAtleta}
          ultimoSalvo={ultimoAtletaSalvo}
          onCarregarAtletaDuplicado={(atl) => handleAbrirModalEditarAtleta(atl, escolaSelecionada)}
        />
      )}

    </div>
  );
}
