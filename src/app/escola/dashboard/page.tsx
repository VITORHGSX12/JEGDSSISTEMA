'use client';

import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import {
  School,
  Users,
  Trophy,
  GraduationCap,
  FileText,
  UserPlus,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileCheck2,
  Printer,
  ShieldAlert,
  Download,
  LogOut,
  Sparkles,
  ShieldCheck,
  RefreshCw,
  Search,
  Edit2,
  Trash2,
  QrCode,
  LayoutGrid,
  List,
  Shield,
  Phone,
  Mail,
  PlusCircle,
  X,
  BookOpen,
  ClipboardList
} from 'lucide-react';
import { JegdStorage } from '@/lib/storage';
import { JegdPdfGenerator } from '@/lib/pdf-generator';
import {
  Escola,
  Atleta,
  MembroComissao,
  InscricaoEquipe,
  PerfilAtivoEscola,
  HomologacaoDirecao,
  Genero,
  TipoDocumento,
  ModalidadeConfig,
  ModalidadeCodigo,
  CategoriaIdade
} from '@/types/jegd';
import { JegdsRulesService, PROVAS_ATLETISMO_POR_CATEGORIA } from '@/services/jegds-rules';
import { ModalSeletorPerfil } from '../components/ModalSeletorPerfil';
import { ModalCadastroAtleta } from '../atletas/components/ModalCadastroAtleta';
import { RelatorioEscolaDetalhado } from '@/components/relatorios/RelatorioEscolaDetalhado';

export default function EscolaDashboardPage() {
  const router = useRouter();
  const [escola, setEscola] = useState<Escola | null>(null);
  const [atletas, setAtletas] = useState<Atleta[]>([]);
  const [comissao, setComissao] = useState<MembroComissao[]>([]);
  const [inscricoes, setInscricoes] = useState<InscricaoEquipe[]>([]);
  const [modalidades, setModalidades] = useState<ModalidadeConfig[]>([]);
  const [gerandoPdfId, setGerandoPdfId] = useState<string | null>(null);
  const [gerandoCrachasLote, setGerandoCrachasLote] = useState(false);
  const [gerandoPdfLote, setGerandoPdfLote] = useState(false);

  // Navegação por Abas Unificadas
  const [abaAtiva, setAbaAtiva] = useState<'ALUNOS' | 'EQUIPES' | 'HOMOLOGACAO' | 'COMISSAO' | 'RELATORIO'>('ALUNOS');

  // Perfil Ativo
  const [perfilAtivo, setPerfilAtivo] = useState<PerfilAtivoEscola | null>(null);
  const [modalPerfilAberto, setModalPerfilAberto] = useState(false);
  const [homologacao, setHomologacao] = useState<HomologacaoDirecao>({ homologado: false });

  // Sincronização Online
  const [sincronizandoOnline, setSincronizandoOnline] = useState(false);
  const [ultimaSincronizacao, setUltimaSincronizacao] = useState<string>('Agora');

  // Filtros de Alunos
  const [buscaAluno, setBuscaAluno] = useState('');
  const [filtroModalidade, setFiltroModalidade] = useState('TODAS');
  const [filtroCategoria, setFiltroCategoria] = useState('TODAS');
  const [filtroSexo, setFiltroSexo] = useState('TODOS');
  const [modoVisualizacao, setModoVisualizacao] = useState<'CARDS' | 'TABELA'>('CARDS');

  // Modal Cadastro/Edição de Aluno
  const [modalAtletaAberto, setModalAtletaAberto] = useState(false);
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

  // Modal Comissão Técnica
  const [modalComissaoAberto, setModalComissaoAberto] = useState(false);
  const [membroEditando, setMembroEditando] = useState<MembroComissao | null>(null);
  const [comissaoNome, setComissaoNome] = useState('');
  const [comissaoFuncao, setComissaoFuncao] = useState<'TECNICO' | 'AUXILIAR' | 'DELEGADO' | 'MASSAGISTA_FISIO'>('TECNICO');
  const [comissaoRegistro, setComissaoRegistro] = useState('');
  const [comissaoCpf, setComissaoCpf] = useState('');
  const [comissaoTelefone, setComissaoTelefone] = useState('');
  const [comissaoEmail, setComissaoEmail] = useState('');

  useEffect(() => {
    JegdStorage.init();
    const atual = JegdStorage.getCurrentEscola();
    if (!atual) {
      router.push('/escola/login');
      return;
    }
    setEscola(atual);
    carregarDados(atual.id);

    const perfilSalvo = JegdStorage.getCurrentPerfilEscola();
    if (perfilSalvo) {
      setPerfilAtivo(perfilSalvo);
    } else {
      setModalPerfilAberto(true);
    }
    setHomologacao(JegdStorage.getHomologacaoDirecao(atual.id));

    const handleSync = () => {
      carregarDados(atual.id);
      setUltimaSincronizacao(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    };
    window.addEventListener('jegd-data-synced', handleSync);

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      JegdStorage.sincronizarComNuvem().catch(() => { });
    }, 60000);

    const handleFocus = () => {
      JegdStorage.sincronizarComNuvem(false).catch(() => { });
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('jegd-data-synced', handleSync);
      window.removeEventListener('focus', handleFocus);
      clearInterval(interval);
    };
  }, []);

  const carregarDados = (escolaId: string) => {
    setAtletas(JegdStorage.getAtletas(escolaId));
    setComissao(JegdStorage.getComissao(escolaId));
    setInscricoes(JegdStorage.getInscricoes(escolaId));
    setModalidades(JegdStorage.getModalidades());
  };

  const handleForcarSincronizacao = async () => {
    if (!escola) return;
    setSincronizandoOnline(true);
    await JegdStorage.sincronizarComNuvem(true);
    carregarDados(escola.id);
    setUltimaSincronizacao(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    setTimeout(() => setSincronizandoOnline(false), 500);
  };

  // Regras de Idade e Categoria
  const catCalc = JegdsRulesService.calcularCategoria(dataNascimento);

  const modalidadesDisponiveis = useMemo(() => {
    if (!catCalc.categoria) return [];
    return modalidades.filter(mod => {
      const res = JegdsRulesService.validarMatriz(mod.codigo, catCalc.categoria as CategoriaIdade, sexo);
      return res.valido;
    });
  }, [modalidades, catCalc, sexo]);

  const provasPermitidas = catCalc.categoria ? (PROVAS_ATLETISMO_POR_CATEGORIA[catCalc.categoria] || []) : [];

  const toggleModalidade = (modCodigo: ModalidadeCodigo) => {
    if (modalidadesEscolhidas.includes(modCodigo)) {
      setModalidadesEscolhidas(modalidadesEscolhidas.filter(c => c !== modCodigo));
      if (modCodigo === 'atletismo') setProvasAtletismo([]);
    } else {
      // 1. Verificação de travas de vagas da escola para a modalidade/categoria/sexo
      if (escola?.id && catCalc.categoria) {
        const vagasInfo = JegdStorage.getVagasModalidadeInfo(
          escola.id,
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

  const diagnosticoDuplicidade = useMemo(() => {
    if (atletaEditando || !escola) return { duplicado: false };
    if (!nomeCompleto.trim() && !documentoNumero.trim()) return { duplicado: false };
    return JegdStorage.verificarDuplicidadeAtleta({
      nomeCompleto,
      dataNascimento,
      documentoNumero: semDocumento ? 'SEM DOCUMENTO' : documentoNumero,
      matricula,
      semDocumento,
      escolaIdAtual: escola.id
    });
  }, [atletaEditando, escola, nomeCompleto, dataNascimento, documentoNumero, matricula, semDocumento]);

  const handleAbrirModalNovoAtleta = (manterFeedback: boolean | React.MouseEvent = false) => {
    setAtletaEditando(null);
    setErroSalvarAtleta(null);
    if (manterFeedback !== true) setUltimoAtletaSalvo(null);
    setNomeCompleto('');
    setDataNascimento('2013-05-10');
    setSexo('MASCULINO');
    setSemDocumento(false);
    setDocumentoTipo('RG');
    setDocumentoNumero('');
    const proximoCodigo = JegdStorage.gerarProximoCodigoInscricao(escola?.municipioId);
    setMatricula(proximoCodigo);
    setSerieTurma('7º Ano (Fundamental)');
    setFotoBase64(undefined);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setModalidadesEscolhidas([]);
    setProvasAtletismo([]);
    setModalAtletaAberto(true);
  };

  const handleAbrirModalEditarAtleta = (atleta: Atleta) => {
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
    setModalAtletaAberto(true);
  };

  const handleSalvarAtleta = async (continuar: boolean = false) => {
    if (!escola || salvandoAtleta) return;

    if (!nomeCompleto.trim() || !dataNascimento || (!semDocumento && !documentoNumero.trim())) {
      alert('Por favor, preencha o Nome Completo, Data de Nascimento e Documento do estudante (ou marque a opção "Aluno sem documentos").');
      return;
    }

    if (!catCalc.categoria) {
      alert('A data de nascimento informada está fora da faixa etária oficial do JEGDS (6 a 20 anos).');
      return;
    }

    if (modalidadesEscolhidas.length === 0) {
      alert('Selecione ao menos 1 modalidade para o aluno participar dos jogos.');
      return;
    }

    if (modalidadesEscolhidas.includes('atletismo') && provasAtletismo.length === 0) {
      alert('Selecione ao menos 1 prova de Atletismo para este atleta.');
      return;
    }

    const autor = perfilAtivo?.nome ? perfilAtivo.nome : escola.responsavelNome;
    const atletaId = atletaEditando ? atletaEditando.id : `atl-${Date.now()}`;
    const codigoFinal = matricula && matricula.trim() !== '' && !matricula.startsWith('MAT-')
      ? matricula
      : (atletaEditando?.matricula || JegdStorage.gerarProximoCodigoInscricao(escola.municipioId));

    const modalidadesMapeadas = modalidadesEscolhidas.map(mCod => {
      const modObj = modalidades.find(m => m.codigo === mCod);
      return {
        modalidadeCodigo: mCod,
        modalidadeNome: modObj?.nome || mCod,
        provas: mCod === 'atletismo' ? provasAtletismo : undefined
      };
    });

    const atleta: Atleta = {
      id: atletaId,
      escolaId: escola.id,
      municipioId: escola.municipioId,
      nomeCompleto: nomeCompleto.trim().toUpperCase(),
      dataNascimento,
      sexo,
      semDocumento,
      documentoTipo: semDocumento ? 'SEM_DOCUMENTO' : documentoTipo,
      documentoNumero: semDocumento ? 'SEM DOCUMENTO' : documentoNumero.trim(),
      matricula: codigoFinal,
      crachaToken: atletaEditando?.crachaToken || codigoFinal,
      serieTurma: serieTurma || '7º Ano (Fundamental)',
      telefoneContato: escola.responsavelTelefone || '(99) 98801-0000',
      tipoSanguineo: 'O+',
      consentimentoResponsavel: true,
      cadastradoPor: atletaEditando?.cadastradoPor || autor,
      categoriaCalculada: catCalc.categoria as CategoriaIdade,
      modalidadesInscritas: modalidadesMapeadas,
      conferidoPeloCoordenador: false,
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
      // 1. Salva o Atleta (aguarda confirmação do servidor antes de sincronizar equipes)
      const res = await JegdStorage.saveAtleta(atleta);

      // 2. Sincroniza e forma as equipes automaticamente
      JegdStorage.syncAtletaComEquipes(escola.id, res.atleta);

      // 3. Atualiza dados na tela
      carregarDados(escola.id);

      if (!res.ok) {
        setErroSalvarAtleta(res.error || 'Falha ao confirmar salvamento no servidor. Tente novamente.');
        return;
      }

      try {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      } catch { }

      if (continuar) {
        setUltimoAtletaSalvo({ nome: res.atleta.nomeCompleto, codigo: res.atleta.matricula });
        handleAbrirModalNovoAtleta(true);
      } else {
        setUltimoAtletaSalvo(null);
        setModalAtletaAberto(false);
      }
    } finally {
      setSalvandoAtleta(false);
    }
  };

  const handleExcluirAtleta = async (atleta: Atleta) => {
    if (!escola) return;
    if (confirm(`Deseja realmente remover o aluno "${atleta.nomeCompleto}"? Ele também sairá das equipes desta escola.`)) {
      await JegdStorage.deleteAtleta(atleta.id);
      carregarDados(escola.id);
    }
  };

  const handleGerarCrachasEscola = async () => {
    if (!escola || atletas.length === 0) {
      alert('Nenhum aluno cadastrado nesta escola para gerar crachás.');
      return;
    }
    setGerandoCrachasLote(true);
    try {
      await JegdPdfGenerator.gerarCrachasEmLote(escola, atletas);
    } catch (e) {
      console.error(e);
      alert('Erro ao gerar crachás da escola em PDF.');
    } finally {
      setGerandoCrachasLote(false);
    }
  };

  const handleGerarCrachaIndividual = async (atleta: Atleta) => {
    if (!escola) return;
    try {
      await JegdPdfGenerator.gerarCrachaIndividual(atleta, escola);
    } catch {
      alert('Erro ao gerar crachá individual em PDF.');
    }
  };

  const handleGerarFichaPdf = async (inscricao: InscricaoEquipe) => {
    if (!escola) return;
    setGerandoPdfId(inscricao.id);
    try {
      const atletasEquipe = inscricao.atletaIds
        .map(id => JegdStorage.getAtletaById(id))
        .filter((a): a is Atleta => a !== undefined);

      const comissaoEquipe = inscricao.comissaoIds
        .map(id => JegdStorage.getComissao().find(c => c.id === id))
        .filter((c): c is MembroComissao => c !== undefined);

      await JegdPdfGenerator.gerarFichaInscricao(escola, inscricao, atletasEquipe, comissaoEquipe);
    } catch (err) {
      console.error(err);
      alert('Erro ao gerar ficha em PDF.');
    } finally {
      setGerandoPdfId(null);
    }
  };

  const handleGerarCrachasEquipePdf = async (inscricao: InscricaoEquipe) => {
    if (!escola) return;
    setGerandoPdfId(inscricao.id);
    try {
      const atletasEquipe = inscricao.atletaIds
        .map(id => JegdStorage.getAtletaById(id))
        .filter((a): a is Atleta => a !== undefined);

      await JegdPdfGenerator.gerarCrachasEmLote(
        escola,
        atletasEquipe,
        inscricao.modalidadeNome,
        `${inscricao.categoria} (${inscricao.sexo})`
      );
    } catch (err) {
      console.error(err);
      alert('Erro ao gerar crachás em PDF.');
    } finally {
      setGerandoPdfId(null);
    }
  };

  const handleGerarSumulaEquipePdf = async (inscricao: InscricaoEquipe) => {
    if (!escola) return;
    setGerandoPdfId(inscricao.id);
    try {
      const atletasEquipe = inscricao.atletaIds
        .map(id => JegdStorage.getAtletaById(id))
        .filter((a): a is Atleta => a !== undefined);

      const mesmasModCat = inscricoes.filter(
        i =>
          i.escolaId === escola.id &&
          i.modalidadeCodigo === inscricao.modalidadeCodigo &&
          i.categoria === inscricao.categoria &&
          i.sexo === inscricao.sexo
      );
      const isEqB = inscricao.numeroEquipe === 2 || /(-B|-eq2|__eq2|_2)$/i.test(inscricao.id);
      const equipeLabel = mesmasModCat.length > 1 ? (isEqB ? 'Equipe B' : 'Equipe A') : undefined;

      const atletasComEscola = atletasEquipe.map(atl => ({
        atleta: atl,
        escola: escola,
        provas: inscricao.provasPorAtleta?.[atl.id]
      }));

      await JegdPdfGenerator.gerarSumulaEscolaIndividual(
        inscricao.modalidadeNome,
        inscricao.categoria,
        inscricao.sexo,
        '2026',
        atletasComEscola,
        escola,
        equipeLabel
      );
    } catch (err) {
      console.error(err);
      alert('Erro ao gerar súmula da equipe em PDF.');
    } finally {
      setGerandoPdfId(null);
    }
  };

  const handleGerarCadernoSumulasMinhaEscola = async () => {
    if (!escola) return;
    setGerandoPdfLote(true);
    try {
      const modalidades = JegdStorage.getModalidades();
      const inscricoesEscola = inscricoes.filter(i => i.escolaId === escola.id);

      const modalidadesCompletas = modalidades.map(mod => {
        const inscsMod = inscricoesEscola.filter(
          i => i.modalidadeCodigo?.toLowerCase() === mod.codigo.toLowerCase() ||
            i.modalidadeNome?.toLowerCase().includes(mod.nome.toLowerCase())
        );

        const qtdPorCat = new Map<string, number>();
        inscsMod.forEach(i => {
          const k = `${i.categoria}__${i.sexo}`;
          qtdPorCat.set(k, (qtdPorCat.get(k) || 0) + 1);
        });

        const categoriasData = inscsMod.map(insc => {
          const atletasEquipe = insc.atletaIds
            .map(id => JegdStorage.getAtletaById(id))
            .filter((a): a is Atleta => a !== undefined);

          const totalMesmaCat = qtdPorCat.get(`${insc.categoria}__${insc.sexo}`) || 1;
          const isEqB = insc.numeroEquipe === 2 || /(-B|-eq2|__eq2|_2)$/i.test(insc.id);
          const equipeLabel = totalMesmaCat > 1 ? (isEqB ? 'Equipe B' : 'Equipe A') : undefined;

          return {
            categoria: insc.categoria,
            sexo: insc.sexo,
            equipeId: totalMesmaCat > 1 ? insc.id : undefined,
            equipeLabel,
            atletasComEscola: atletasEquipe.map(atl => ({
              atleta: atl,
              escola: escola,
              provas: insc.provasPorAtleta?.[atl.id],
              equipeId: totalMesmaCat > 1 ? insc.id : undefined,
              equipeLabel,
            }))
          };
        });

        return {
          modalidade: mod,
          categoriasData
        };
      }).filter(item => item.categoriasData.some(c => c.atletasComEscola.length > 0));

      await JegdPdfGenerator.gerarCadernoSumulasEscola(escola, modalidadesCompletas);
    } catch (err) {
      console.error(err);
      alert('Erro ao gerar caderno de súmulas da escola.');
    } finally {
      setGerandoPdfLote(false);
    }
  };

  const handleSelecionarPerfil = (perfil: PerfilAtivoEscola) => {
    setPerfilAtivo(perfil);
    setModalPerfilAberto(false);
  };

  const handleHomologarDirecao = () => {
    if (!escola) return;
    const autor = perfilAtivo?.nome || escola.responsavelNome || 'Professor / Direção da Escola';
    if (confirm(`Confirmar Homologação Oficial da Escola ${escola.nome}?\n\nO responsável atesta a matrícula e frequência regular de todos os ${atletas.length} atletas inscritos perante a SEMED.`)) {
      JegdStorage.setHomologacaoDirecao(escola.id, true, autor);
      setHomologacao(JegdStorage.getHomologacaoDirecao(escola.id));
      alert(`✅ Delegação Escolar homologada com sucesso por ${autor}! As inscrições foram validadas para a SEMED.`);
    }
  };

  const handleRevogarHomologacao = () => {
    if (!escola) return;
    if (confirm('Deseja reabrir a delegação da escola para edições dos professores?')) {
      JegdStorage.setHomologacaoDirecao(escola.id, false);
      setHomologacao(JegdStorage.getHomologacaoDirecao(escola.id));
    }
  };

  const handleToggleValidarEquipe = (insc: InscricaoEquipe) => {
    if (!escola) return;
    const modConfig = modalidades.find(m => m.codigo === insc.modalidadeCodigo);
    const limiteMax = modConfig?.maxAtletas || 10;
    const limiteMin = modConfig?.minAtletas || 1;

    if (insc.status !== 'VALIDADA') {
      if (insc.atletaIds.length > limiteMax) {
        alert(
          `⚠️ Equipe com Atletas Excedentes!\n\n` +
          `A equipe "${insc.nomeEquipe || insc.modalidadeNome}" possui ${insc.atletaIds.length} atletas convocados, mas o limite oficial de ${insc.modalidadeNome} é de até ${limiteMax} atletas.\n\n` +
          `Por favor, acesse o menu de Inscrições por Modalidade para ajustar o elenco e remover os excedentes antes de validar.`
        );
        return;
      }
      if (insc.atletaIds.length < limiteMin) {
        alert(
          `⚠️ Equipe Incompleta!\n\n` +
          `A equipe "${insc.nomeEquipe || insc.modalidadeNome}" possui apenas ${insc.atletaIds.length} atleta(s), mas o mínimo exigido pelo regulamento de ${insc.modalidadeNome} é de ${limiteMin} atletas.\n\n` +
          `Por favor, acesse o menu de Inscrições para completar o elenco antes de validar.`
        );
        return;
      }
    }

    const novoStatus = insc.status === 'VALIDADA' ? 'PENDENTE' : 'VALIDADA';
    const autor = perfilAtivo?.nome || escola.responsavelNome || 'Professor / Diretor da Escola';

    const atualizada: InscricaoEquipe = {
      ...insc,
      status: novoStatus,
      updatedAt: new Date().toISOString()
    };

    JegdStorage.saveInscricao(atualizada);
    carregarDados(escola.id);

    if (novoStatus === 'VALIDADA') {
      try {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      } catch { }
      alert(`✅ Equipe "${insc.nomeEquipe || insc.modalidadeNome}" validada com sucesso por ${autor}!`);
    } else {
      alert(`Equipe "${insc.nomeEquipe || insc.modalidadeNome}" reaberta para edições.`);
    }
  };

  // Funções de Comissão Técnica
  const handleAbrirModalNovaComissao = () => {
    setMembroEditando(null);
    setComissaoNome('');
    setComissaoFuncao('TECNICO');
    setComissaoRegistro('CREF 000000-G/MA');
    setComissaoCpf('');
    setComissaoTelefone('(99) 98800-0000');
    setComissaoEmail(escola?.loginEmail || '');
    setModalComissaoAberto(true);
  };

  const handleAbrirModalEditarComissao = (m: MembroComissao) => {
    setMembroEditando(m);
    setComissaoNome(m.nomeCompleto);
    setComissaoFuncao(m.funcao);
    setComissaoRegistro(m.registroProfissional || '');
    setComissaoCpf(m.cpf);
    setComissaoTelefone(m.telefone);
    setComissaoEmail(m.email);
    setModalComissaoAberto(true);
  };

  const handleSalvarComissao = (e: React.FormEvent) => {
    e.preventDefault();
    if (!escola) return;
    if (!comissaoNome.trim() || !comissaoCpf.trim()) {
      alert('Preencha o nome completo e CPF do profissional.');
      return;
    }
    const membro: MembroComissao = {
      id: membroEditando ? membroEditando.id : `com-${Date.now()}`,
      escolaId: escola.id,
      nomeCompleto: comissaoNome.trim().toUpperCase(),
      funcao: comissaoFuncao,
      registroProfissional: comissaoRegistro.trim(),
      cpf: comissaoCpf.trim(),
      telefone: comissaoTelefone.trim(),
      email: comissaoEmail.trim()
    };
    JegdStorage.saveComissao(membro);
    setComissao(JegdStorage.getComissao(escola.id));
    setModalComissaoAberto(false);
  };

  const handleExcluirComissao = (m: MembroComissao) => {
    if (!escola) return;
    if (confirm(`Remover o membro "${m.nomeCompleto}" da comissão técnica?`)) {
      JegdStorage.deleteComissao(m.id);
      setComissao(JegdStorage.getComissao(escola.id));
    }
  };

  // Alunos Filtrados
  const atletasFiltrados = useMemo(() => {
    return atletas.filter(a => {
      if (buscaAluno) {
        const termo = buscaAluno.toLowerCase();
        const matchNome = a.nomeCompleto.toLowerCase().includes(termo);
        const matchDoc = a.documentoNumero?.toLowerCase().includes(termo);
        const matchSemDoc = Boolean(a.semDocumento) && (termo.includes('sem') || termo.includes('doc'));
        const matchMat = a.matricula?.toLowerCase().includes(termo);
        if (!matchNome && !matchDoc && !matchSemDoc && !matchMat) return false;
      }
      if (filtroCategoria !== 'TODAS' && a.categoriaCalculada !== filtroCategoria) return false;
      if (filtroSexo !== 'TODOS' && a.sexo !== filtroSexo) return false;
      if (filtroModalidade !== 'TODAS') {
        const temMod = a.modalidadesInscritas?.some(
          m => m.modalidadeCodigo === filtroModalidade || m.modalidadeNome.toLowerCase().includes(filtroModalidade.toLowerCase())
        );
        if (!temMod) return false;
      }
      return true;
    });
  }, [atletas, buscaAluno, filtroModalidade, filtroCategoria, filtroSexo]);

  if (!escola) return null;

  const totalValidadas = inscricoes.filter(i => i.status === 'VALIDADA').length;
  const totalPendentes = inscricoes.filter(i => i.status === 'PENDENTE').length;

  return (
    <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 w-full">

      {/* ================= TOP BAR COMPACTO E MODERNO ================= */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">

          {/* Identificação da Escola e Perfil Ativo */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200/60 flex items-center justify-center text-emerald-800 font-bold text-xs shadow-2xs shrink-0">
              {escola.sigla.slice(0, 3)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {escola.nome}
                </h1>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/60 shrink-0">
                  {escola.sigla}
                </span>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                  INEP: {escola.inep}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate flex items-center gap-2">
                <span>Perfil:</span>
                <strong className="text-slate-800 font-semibold">{perfilAtivo?.nome || 'Direção Escolar'}</strong>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-medium border border-slate-200">
                  {perfilAtivo?.tipo === 'DIRECAO' ? 'Direção' : 'Professor(a)'}
                </span>
              </p>
            </div>
          </div>

          {/* Status Online e Ações Rápidas do Topo */}
          <div className="flex items-center gap-2 flex-wrap w-full lg:w-auto justify-end">

            {/* Trocar Perfil */}
            <button
              type="button"
              onClick={() => setModalPerfilAberto(true)}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium shadow-2xs flex items-center gap-1.5 transition-colors"
              title="Trocar entre Direção e Professores"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
              <span>Trocar Perfil</span>
            </button>

            {/* Sincronização Online */}
            <button
              type="button"
              onClick={handleForcarSincronizacao}
              disabled={sincronizandoOnline}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/60 text-xs font-medium shadow-2xs flex items-center gap-1.5 transition-colors disabled:opacity-60"
              title="Sincronizar instantaneamente com o servidor central"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${sincronizandoOnline ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{sincronizandoOnline ? 'Sincronizando...' : `Online • ${ultimaSincronizacao}`}</span>
              <span className="sm:hidden">{sincronizandoOnline ? '...' : ultimaSincronizacao}</span>
            </button>

            {/* Imprimir Crachás em Lote */}
            <button
              type="button"
              onClick={handleGerarCrachasEscola}
              disabled={gerandoCrachasLote || atletas.length === 0}
              className="px-3 py-1.5 rounded-lg bg-[#E8F7F1] hover:bg-[#00A878] text-[#087A5B] hover:text-white border border-[#00A878]/30 text-xs font-semibold shadow-2xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              title="Baixar PDF com todos os crachás da escola em lote"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{gerandoCrachasLote ? 'Gerando...' : 'Crachás em Lote (PDF)'}</span>
            </button>

            {/* Cadastrar Aluno (Botão Primário) */}
            <button
              type="button"
              onClick={handleAbrirModalNovoAtleta}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium shadow-2xs flex items-center gap-1.5 transition-colors active:scale-95"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Cadastrar Aluno</span>
            </button>

            {/* Sair */}
            <button
              type="button"
              onClick={() => {
                JegdStorage.logoutEscola();
                window.location.href = '/escola/login';
              }}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
              title="Sair da escola"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ================= FAIXA COMPACTA DE MÉTRICAS (1 LINHA) ================= */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">

        <div
          onClick={() => setAbaAtiva('ALUNOS')}
          className={`bg-white border rounded-xl p-3 shadow-2xs flex items-center justify-between cursor-pointer transition-colors ${abaAtiva === 'ALUNOS' ? 'border-emerald-600 bg-emerald-50/20' : 'border-slate-200 hover:border-slate-300'
            }`}
        >
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Alunos</span>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{atletas.length}</p>
          </div>
          <Users className="w-5 h-5 text-slate-400" />
        </div>

        <div
          onClick={() => setAbaAtiva('EQUIPES')}
          className={`bg-white border rounded-xl p-3 shadow-2xs flex items-center justify-between cursor-pointer transition-colors ${abaAtiva === 'EQUIPES' ? 'border-emerald-600 bg-emerald-50/20' : 'border-slate-200 hover:border-slate-300'
            }`}
        >
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Equipes</span>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{inscricoes.length}</p>
          </div>
          <Trophy className="w-5 h-5 text-slate-400" />
        </div>

        <div
          onClick={() => setAbaAtiva('COMISSAO')}
          className={`bg-white border rounded-xl p-3 shadow-2xs flex items-center justify-between cursor-pointer transition-colors ${abaAtiva === 'COMISSAO' ? 'border-emerald-600 bg-emerald-50/20' : 'border-slate-200 hover:border-slate-300'
            }`}
        >
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Comissão</span>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{comissao.length}</p>
          </div>
          <GraduationCap className="w-5 h-5 text-slate-400" />
        </div>

        <div
          onClick={() => setAbaAtiva('EQUIPES')}
          className="bg-white border border-slate-200 rounded-xl p-3 shadow-2xs flex items-center justify-between cursor-pointer hover:border-slate-300 transition-colors"
        >
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">Homologados SEMED</span>
            <p className="text-xl font-bold text-emerald-700 mt-0.5">{totalValidadas}</p>
          </div>
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
        </div>

        <div
          onClick={() => setAbaAtiva('HOMOLOGACAO')}
          className={`bg-white border rounded-xl p-3 shadow-2xs flex items-center justify-between col-span-2 sm:col-span-1 cursor-pointer transition-colors ${homologacao.homologado ? 'border-emerald-300 bg-emerald-50/30' : 'border-amber-300 bg-amber-50/30'
            }`}
          title="Status de homologação da direção da escola"
        >
          <div>
            <span className={`text-[10px] font-semibold uppercase tracking-wider ${homologacao.homologado ? 'text-emerald-800' : 'text-amber-800'}`}>
              Status Direção
            </span>
            <p className={`text-xs font-bold mt-0.5 ${homologacao.homologado ? 'text-emerald-700' : 'text-amber-700'}`}>
              {homologacao.homologado ? 'Aprovado Direção' : 'Pendente Direção'}
            </p>
          </div>
          {homologacao.homologado ? (
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
          ) : (
            <Clock className="w-5 h-5 text-amber-600" />
          )}
        </div>
      </div>

      {/* ================= NAVEGAÇÃO POR ABAS FOCADAS ================= */}
      <div className="flex items-center gap-1 border-b border-slate-200 pb-2 overflow-x-auto no-scrollbar w-full">
        <button
          onClick={() => setAbaAtiva('ALUNOS')}
          className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${abaAtiva === 'ALUNOS'
            ? 'bg-slate-900 text-white shadow-2xs'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
        >
          <Users className="w-4 h-4" />
          <span>Alunos & Inscrições ({atletas.length})</span>
        </button>

        <button
          onClick={() => setAbaAtiva('EQUIPES')}
          className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${abaAtiva === 'EQUIPES'
            ? 'bg-slate-900 text-white shadow-2xs'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
        >
          <Trophy className="w-4 h-4" />
          <span>Equipes em Disputa ({inscricoes.length})</span>
        </button>

        <button
          onClick={() => setAbaAtiva('HOMOLOGACAO')}
          className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${abaAtiva === 'HOMOLOGACAO'
            ? 'bg-slate-900 text-white shadow-2xs'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Homologação da Direção</span>
          <span className={`px-1.5 py-0.2 rounded text-[10px] font-semibold ${homologacao.homologado ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
            }`}>
            {homologacao.homologado ? 'OK' : 'Pendente'}
          </span>
        </button>

        <button
          onClick={() => setAbaAtiva('COMISSAO')}
          className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${abaAtiva === 'COMISSAO'
            ? 'bg-slate-900 text-white shadow-2xs'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>Comissão Técnica ({comissao.length})</span>
        </button>

        <button
          onClick={() => setAbaAtiva('RELATORIO')}
          className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer ${abaAtiva === 'RELATORIO'
            ? 'bg-[#00A878] text-white shadow-2xs'
            : 'text-[#087A5B] bg-[#E8F7F1]/70 hover:bg-[#E8F7F1]'
            }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>Relatório da Escola</span>
        </button>
      </div>

      {/* ================= ABA 1: ALUNOS & INSCRIÇÕES ================= */}
      {abaAtiva === 'ALUNOS' && (
        <div className="bg-white border border-slate-200/90 rounded-xl shadow-2xs overflow-hidden space-y-4">

          {/* Barra de Filtros e Ações de Alunos */}
          <div className="p-3 sm:p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">

            {/* Campo de Busca */}
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={buscaAluno}
                onChange={(e) => setBuscaAluno(e.target.value)}
                placeholder="Buscar aluno por nome ou documento..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-normal text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Filtro Modalidade */}
              <select
                value={filtroModalidade}
                onChange={(e) => setFiltroModalidade(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-emerald-600 cursor-pointer"
              >
                <option value="TODAS">Todas Modalidades</option>
                {modalidades.map(m => (
                  <option key={m.id} value={m.codigo}>{m.nome}</option>
                ))}
              </select>

              {/* Filtro Categoria */}
              <select
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-emerald-600 cursor-pointer"
              >
                <option value="TODAS">Todas Categorias</option>
                <option value="PRE_MIRIM">Pré-Mirim (6-8)</option>
                <option value="MIRIM">Mirim (9-11)</option>
                <option value="INFANTIL">Infantil (12-14)</option>
                <option value="INFANTO">Infanto (15-17)</option>
                <option value="JUNIOR">Junior (18-20)</option>
              </select>

              {/* Filtro Sexo */}
              <select
                value={filtroSexo}
                onChange={(e) => setFiltroSexo(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-emerald-600 cursor-pointer"
              >
                <option value="TODOS">Todos os Naipes</option>
                <option value="MASCULINO">Masculino</option>
                <option value="FEMININO">Feminino</option>
              </select>

              {/* Botão Todos os Crachás */}
              <button
                type="button"
                onClick={handleGerarCrachasEscola}
                disabled={gerandoCrachasLote || atletas.length === 0}
                className="px-3 py-1.5 rounded-lg bg-[#E8F7F1] hover:bg-[#00A878] border border-[#00A878]/30 text-[#087A5B] hover:text-white font-semibold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                title="Baixar todos os crachás desta escola em PDF"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{gerandoCrachasLote ? 'Gerando...' : 'Crachás em Lote (PDF)'}</span>
              </button>

              {/* Botão Súmulas da Escola */}
              <button
                type="button"
                onClick={handleGerarCadernoSumulasMinhaEscola}
                disabled={gerandoPdfLote || atletas.length === 0}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-medium text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
                title="Baixar caderno de súmulas da minha escola em PDF"
              >
                <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                <span>Súmulas (PDF)</span>
              </button>

              {/* Alternador de Modo de Visualização */}
              <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setModoVisualizacao('CARDS')}
                  className={`p-1.5 rounded-md transition-colors ${modoVisualizacao === 'CARDS' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  title="Visualização em Cards"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setModoVisualizacao('TABELA')}
                  className={`p-1.5 rounded-md transition-colors ${modoVisualizacao === 'TABELA' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  title="Visualização em Tabela"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Lista de Alunos */}
          <div className="p-4 sm:p-5 pt-0">
            {atletas.length === 0 ? (
              <div className="py-12 text-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <School className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="font-semibold text-sm text-slate-800">Nenhum aluno cadastrado nesta escola ainda.</p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Cadastre seus atletas nas modalidades desejadas. As equipes serão formadas automaticamente em tempo real!
                </p>
                <button
                  type="button"
                  onClick={handleAbrirModalNovoAtleta}
                  className="mt-4 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs inline-flex items-center gap-1.5 shadow-2xs"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Cadastrar Primeiro Aluno</span>
                </button>
              </div>
            ) : atletasFiltrados.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                Nenhum aluno corresponde aos filtros selecionados.
              </div>
            ) : modoVisualizacao === 'CARDS' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {atletasFiltrados.map((atleta) => (
                  <div
                    key={atleta.id}
                    className="p-3.5 rounded-xl bg-white border border-slate-200/90 hover:border-slate-300 transition-colors shadow-2xs flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-semibold text-slate-900 truncate" title={atleta.nomeCompleto}>
                          {atleta.nomeCompleto}
                        </span>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 shrink-0">
                          {atleta.categoriaCalculada} • {atleta.sexo === 'MASCULINO' ? 'Masc' : 'Fem'}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                        <span>Nasc: {new Date(atleta.dataNascimento).toLocaleDateString('pt-BR')}</span>
                        <span>•</span>
                        {atleta.semDocumento || atleta.documentoTipo === 'SEM_DOCUMENTO' ? (
                          <span className="font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200/80 text-[10px]">
                            ⚠️ Sem Documento
                          </span>
                        ) : (
                          <span>{atleta.documentoTipo}: {atleta.documentoNumero}</span>
                        )}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-1">
                        {atleta.modalidadesInscritas && atleta.modalidadesInscritas.length > 0 ? (
                          atleta.modalidadesInscritas.map((m, idx) => (
                            <span key={idx} className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[10px] font-medium border border-emerald-200/60">
                              {m.modalidadeNome} {m.provas && m.provas.length > 0 ? `(${m.provas.join(', ')})` : ''}
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">Sem modalidades</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                      <span className="text-[10px] text-slate-500">
                        Por: <strong className="text-slate-700 font-medium">{atleta.cadastradoPor || 'Escola'}</strong>
                      </span>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAbrirModalEditarAtleta(atleta)}
                          className="p-1 rounded-md hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors"
                          title="Editar aluno"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExcluirAtleta(atleta)}
                          className="p-1 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                          title="Excluir aluno"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGerarCrachaIndividual(atleta)}
                          className="p-1 rounded-md hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 transition-colors"
                          title="Crachá Individual"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs text-slate-800">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-semibold border-b border-slate-200">
                    <tr>
                      <th className="p-3">Aluno</th>
                      <th className="p-3">Nascimento</th>
                      <th className="p-3">Categoria/Sexo</th>
                      <th className="p-3">Documento</th>
                      <th className="p-3">Modalidades</th>
                      <th className="p-3">Cadastrado Por</th>
                      <th className="p-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {atletasFiltrados.map((atleta) => (
                      <tr key={atleta.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3 font-semibold text-slate-900">{atleta.nomeCompleto}</td>
                        <td className="p-3 text-slate-500">{new Date(atleta.dataNascimento).toLocaleDateString('pt-BR')}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium text-[10px] border border-slate-200">
                            {atleta.categoriaCalculada} • {atleta.sexo === 'MASCULINO' ? 'Masc' : 'Fem'}
                          </span>
                        </td>
                        <td className="p-3">
                          {atleta.semDocumento || atleta.documentoTipo === 'SEM_DOCUMENTO' ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/80 text-[10px]">
                              ⚠️ Sem Documento
                            </span>
                          ) : (
                            <span className="text-slate-600"><strong>{atleta.documentoTipo}:</strong> {atleta.documentoNumero}</span>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            {atleta.modalidadesInscritas?.map((m, idx) => (
                              <span key={idx} className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[10px] border border-emerald-200/60 font-medium">
                                {m.modalidadeNome}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="p-3 text-slate-500">{atleta.cadastradoPor || 'Escola'}</td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleAbrirModalEditarAtleta(atleta)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
                              title="Editar"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExcluirAtleta(atleta)}
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                              title="Excluir"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleGerarCrachaIndividual(atleta)}
                              className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 transition-colors"
                              title="Crachá"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= ABA 2: EQUIPES FORMADAS ================= */}
      {abaAtiva === 'EQUIPES' && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Equipes em Disputa Formadas Automaticamente</h2>
              <p className="text-xs text-slate-500">
                À medida que os atletas são cadastrados nas modalidades, suas equipes são montadas aqui.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAbrirModalNovoAtleta}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>+ Adicionar Aluno à Equipe</span>
            </button>
          </div>

          {inscricoes.length === 0 ? (
            <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <Trophy className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">Nenhuma equipe formada ainda.</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Inscreva seus alunos na aba "Alunos & Inscrições" para que as equipes apareçam aqui organizadas.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {inscricoes.map((insc) => {
                const atletasEquipe = insc.atletaIds
                  .map(id => atletas.find(a => a.id === id))
                  .filter((a): a is Atleta => a !== undefined);

                const modConfig = modalidades.find(m => m.codigo === insc.modalidadeCodigo);
                const limiteMax = modConfig?.maxAtletas || 10;
                const limiteMin = modConfig?.minAtletas || 1;
                const excedeLimite = atletasEquipe.length > limiteMax;
                const abaixoMinimo = atletasEquipe.length < limiteMin;

                const nomeExibicao = (insc.nomeEquipe && insc.nomeEquipe.trim().toLowerCase() !== insc.modalidadeNome.toLowerCase())
                  ? insc.nomeEquipe
                  : `${insc.modalidadeNome} • ${insc.categoria} (${insc.sexo === 'FEMININO' ? 'Fem' : 'Masc'}) ${insc.numeroEquipe && insc.numeroEquipe > 1 ? `- Time ${insc.numeroEquipe}` : ''}`;

                return (
                  <div
                    key={insc.id}
                    className={`p-3.5 rounded-xl border transition-colors shadow-2xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3.5 ${excedeLimite
                      ? 'bg-rose-50/40 border-rose-200'
                      : 'bg-white border-slate-200/90 hover:border-slate-300'
                      }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{nomeExibicao}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                          {insc.categoria} • {insc.sexo}
                        </span>

                        <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold border ${insc.status === 'VALIDADA'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200/60'
                          : insc.status === 'REJEITADA'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200/80'
                          }`}>
                          {insc.status === 'VALIDADA' ? 'HOMOLOGADA' : insc.status === 'REJEITADA' ? 'REJEITADA' : 'EM ANÁLISE'}
                        </span>
                      </div>

                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2.5">
                        <span>
                          <strong className={excedeLimite ? 'text-rose-600 font-semibold' : 'text-slate-800 font-medium'}>
                            {atletasEquipe.length}/{limiteMax}
                          </strong> Atletas convocados
                        </span>
                        {excedeLimite && (
                          <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                            ⚠️ Excede teto de {limiteMax}
                          </span>
                        )}
                        {abaixoMinimo && (
                          <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                            Mínimo: {limiteMin}
                          </span>
                        )}
                        <span>•</span>
                        <span>Data: {insc.dataInscricao || 'Automática'}</span>
                        {insc.motivoRejeicao && (
                          <span className="text-rose-700 font-medium">Motivo: {insc.motivoRejeicao}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 w-full lg:w-auto justify-end flex-wrap shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleValidarEquipe(insc)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 shadow-2xs transition-colors ${insc.status === 'VALIDADA'
                          ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : (excedeLimite || abaixoMinimo)
                            ? 'bg-amber-500 hover:bg-amber-600 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        title={
                          insc.status === 'VALIDADA'
                            ? 'Equipe validada pela escola. Clique para reabrir.'
                            : (excedeLimite || abaixoMinimo)
                              ? 'Equipe irregular (excede limite). Clique para instruções.'
                              : 'Validar e homologar esta equipe'
                        }
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{insc.status === 'VALIDADA' ? 'Validada' : (excedeLimite || abaixoMinimo) ? 'Regularizar' : 'Validar Equipe'}</span>
                      </button>

                      <button
                        onClick={() => handleGerarFichaPdf(insc)}
                        disabled={gerandoPdfId === insc.id}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium border border-slate-200 flex items-center gap-1.5 shadow-2xs transition-colors disabled:opacity-50"
                        title="Baixar ficha oficial de inscrição em PDF"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-500" />
                        <span>Ficha PDF</span>
                      </button>

                      <button
                        onClick={() => handleGerarCrachasEquipePdf(insc)}
                        disabled={gerandoPdfId === insc.id}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium border border-slate-200 flex items-center gap-1.5 shadow-2xs transition-colors disabled:opacity-50"
                        title="Baixar crachás oficiais desta equipe em PDF"
                      >
                        <QrCode className="w-3.5 h-3.5 text-slate-500" />
                        <span>Crachás QR</span>
                      </button>

                      <button
                        onClick={() => handleGerarSumulaEquipePdf(insc)}
                        disabled={gerandoPdfId === insc.id}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium border border-slate-200 flex items-center gap-1.5 shadow-2xs transition-colors disabled:opacity-50"
                        title="Baixar súmula oficial desta equipe em PDF"
                      >
                        <FileCheck2 className="w-3.5 h-3.5 text-slate-500" />
                        <span>Súmula PDF</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= ABA 3: HOMOLOGAÇÃO DA DIREÇÃO ================= */}
      {abaAtiva === 'HOMOLOGACAO' && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-start gap-3.5 pb-4 border-b border-slate-200">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${homologacao.homologado ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/60' : 'bg-amber-50 text-amber-800 border border-amber-200/80'
              }`}>
              {homologacao.homologado ? <ShieldCheck className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md ${homologacao.homologado ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/60' : 'bg-amber-50 text-amber-800 border border-amber-200/80'
                  }`}>
                  {homologacao.homologado ? 'Homologação Concluída' : 'Aguardando Homologação da Direção'}
                </span>
                <span className="text-xs text-slate-500">
                  {atletas.length} atletas inscritos • {inscricoes.length} equipes montadas
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1">
                Atestado Oficial de Matrícula e Frequência Regular para a SEMED
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-3xl leading-relaxed">
                Em conformidade com o Regulamento Geral dos Jogos Escolares, a Direção da Unidade Escolar atesta formalmente perante o Comitê Organizador da SEMED que todos os estudantes atletas cadastrados encontram-se regularmente matriculados e com frequência escolar assídua no ano letivo.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-800">
                {homologacao.homologado
                  ? `Delegação homologada por ${homologacao.responsavelNome || 'Professor/Direção'} em ${new Date(homologacao.dataHomologacao!).toLocaleString('pt-BR')}`
                  : 'O Professor ou a Direção Escolar deve validar os atletas cadastrados para atestar a delegação perante a SEMED.'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {perfilAtivo?.nome
                  ? `Conectado como ${perfilAtivo.nome} (${perfilAtivo.tipo === 'DIRECAO' ? 'Direção Escolar' : 'Professor/Responsável'}). Autorização concedida para validar.`
                  : 'Responsável autorizado pela Escola para validar a delegação oficial.'}
              </p>
            </div>

            {homologacao.homologado ? (
              <button
                type="button"
                onClick={handleRevogarHomologacao}
                className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors shadow-2xs shrink-0"
              >
                Reabrir Delegação para Ajustes
              </button>
            ) : (
              <button
                type="button"
                onClick={handleHomologarDirecao}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs sm:text-sm shadow-2xs flex items-center gap-1.5 transition-colors shrink-0"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Homologar e Validar Delegação Escolar</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ================= ABA 4: COMISSÃO TÉCNICA ================= */}
      {abaAtiva === 'COMISSAO' && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Comissão Técnica & Professores</h2>
              <p className="text-xs text-slate-500">
                Profissionais de Educação Física e técnicos autorizados a acompanhar os estudantes nas partidas.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAbrirModalNovaComissao}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>+ Adicionar Profissional</span>
            </button>
          </div>

          {comissao.length === 0 ? (
            <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <GraduationCap className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">Nenhum membro cadastrado na comissão.</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Cadastre os técnicos e professores para que constem nas súmulas oficiais das partidas.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {comissao.map((m) => (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xl bg-white border border-slate-200/90 hover:border-slate-300 transition-colors shadow-2xs flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">{m.nomeCompleto}</span>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/60 shrink-0">
                        {m.funcao}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      CPF: <strong className="text-slate-700">{m.cpf}</strong> • Registro: <strong className="text-slate-700">{m.registroProfissional || 'CREF Não informado'}</strong>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Contato: {m.telefone || m.email}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-1 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleAbrirModalEditarComissao(m)}
                      className="p-1 rounded-md hover:bg-slate-100 text-slate-600 transition-colors"
                      title="Editar profissional"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExcluirComissao(m)}
                      className="p-1 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                      title="Excluir profissional"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= ABA 5: RELATÓRIO DETALHADO DA ESCOLA ================= */}
      {abaAtiva === 'RELATORIO' && escola && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs">
          <RelatorioEscolaDetalhado
            escola={escola}
            atletas={atletas}
            inscricoes={inscricoes}
            modalidades={modalidades}
          />
        </div>
      )}

      {/* ================= MODAIS ================= */}

      {/* Modal Cadastro/Edição de Aluno */}
      <ModalCadastroAtleta
        isOpen={modalAtletaAberto}
        onClose={() => setModalAtletaAberto(false)}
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
        handleSalvarAtleta={handleSalvarAtleta}
        escolaId={escola.id}
        diagnosticoDuplicidade={diagnosticoDuplicidade}
        salvando={salvandoAtleta}
        erroSalvar={erroSalvarAtleta}
        ultimoSalvo={ultimoAtletaSalvo}
      />

      {/* Modal Seletor de Perfil (Direção / Professores) */}
      <ModalSeletorPerfil
        isOpen={modalPerfilAberto}
        escola={escola}
        onSelecionarPerfil={handleSelecionarPerfil}
        permitirFechar={!!perfilAtivo}
        onClose={() => setModalPerfilAberto(false)}
      />

      {/* Modal Cadastro de Membro da Comissão Técnica */}
      {modalComissaoAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white border border-slate-200/90 rounded-2xl w-full max-w-lg p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  {membroEditando ? 'Editar Profissional da Comissão' : 'Novo Membro da Comissão Técnica'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalComissaoAberto(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSalvarComissao} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">Nome Completo *</label>
                <input
                  type="text"
                  required
                  value={comissaoNome}
                  onChange={(e) => setComissaoNome(e.target.value)}
                  placeholder="Nome do professor ou técnico..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-normal text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">Função</label>
                  <select
                    value={comissaoFuncao}
                    onChange={(e: any) => setComissaoFuncao(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:border-emerald-600 focus:bg-white cursor-pointer"
                  >
                    <option value="TECNICO">Técnico Principal</option>
                    <option value="AUXILIAR">Auxiliar Técnico</option>
                    <option value="DELEGADO">Delegado da Escola</option>
                    <option value="MASSAGISTA_FISIO">Fisioterapeuta / Apoio</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">CPF *</label>
                  <input
                    type="text"
                    required
                    value={comissaoCpf}
                    onChange={(e) => setComissaoCpf(e.target.value)}
                    placeholder="000.000.000-00"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-normal text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">Registro CREF</label>
                  <input
                    type="text"
                    value={comissaoRegistro}
                    onChange={(e) => setComissaoRegistro(e.target.value)}
                    placeholder="CREF 000000-G/MA"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-normal text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">Telefone WhatsApp</label>
                  <input
                    type="text"
                    value={comissaoTelefone}
                    onChange={(e) => setComissaoTelefone(e.target.value)}
                    placeholder="(99) 98800-0000"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-normal text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">E-mail Institucional</label>
                <input
                  type="email"
                  value={comissaoEmail}
                  onChange={(e) => setComissaoEmail(e.target.value)}
                  placeholder="professor@semed.gd.gov.br"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs font-normal text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalComissaoAberto(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium shadow-2xs transition-colors"
                >
                  Salvar Profissional
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
