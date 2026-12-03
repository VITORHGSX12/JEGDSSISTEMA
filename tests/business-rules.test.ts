import {
  JegdsRulesService,
  CategoriaEtariaJEGDS,
  SexoJEGDS,
  ModalidadeCodigoJEGDS,
  MODALIDADES_JEGDS,
  PROVAS_ATLETISMO_POR_CATEGORIA
} from '../src/services/jegds-rules';
import {
  analisarByesMataMata,
  calcularAtualizacoesAvancoMataMata,
  descreverEstruturaMataMata,
  gerarChaveamentoColetivoOuTenisMesa,
  ordenarFasesPorArvoreMataMata,
} from '../src/lib/chaveamento-service';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FALHA: ${message}`);
    throw new Error(message);
  } else {
    console.log(`✅ SUCESSO: ${message}`);
  }
}

console.log('--- INICIANDO TESTES DE REGRAS DE NEGÓCIO DO JEGDS 2026 ---\n');

// 1. TESTE DE CÁLCULO DE CATEGORIAS POR DATA DE NASCIMENTO (Ref: 31/12/2026)
console.log('1. Testes de Cálculo de Categorias:');
// Pré-Mirim: 6 a 8 anos (Nascidos entre 2018 e 2020)
const resPreMirim8 = JegdsRulesService.calcularCategoria('2018-05-10');
assert(resPreMirim8.categoria === 'PRE_MIRIM', 'Nascido em 2018 deve ser PRE_MIRIM (8 anos)');

const resPreMirim6 = JegdsRulesService.calcularCategoria('2020-12-31');
assert(resPreMirim6.categoria === 'PRE_MIRIM', 'Nascido em 2020 deve ser PRE_MIRIM (6 anos)');

// Mirim: 9 a 11 anos (Nascidos entre 2015 e 2017)
const resMirim = JegdsRulesService.calcularCategoria('2015-05-10');
assert(resMirim.categoria === 'MIRIM', 'Nascido em 2015 deve ser MIRIM (11 anos)');

const resMirim9 = JegdsRulesService.calcularCategoria('2017-12-31');
assert(resMirim9.categoria === 'MIRIM', 'Nascido em 2017 deve ser MIRIM (9 anos)');

// Infantil: 12 a 14 anos (Nascidos entre 2012 e 2014)
const resInfantil = JegdsRulesService.calcularCategoria('2013-08-20');
assert(resInfantil.categoria === 'INFANTIL', 'Nascido em 2013 deve ser INFANTIL (13 anos)');

// Infanto: 15 a 17 anos (Nascidos entre 2009 e 2011)
const resInfanto = JegdsRulesService.calcularCategoria('2010-04-18');
assert(resInfanto.categoria === 'INFANTO', 'Nascido em 2010 deve ser INFANTO (16 anos)');

// Junior: 18 a 20 anos (Nascidos entre 2006 e 2008)
const resJunior = JegdsRulesService.calcularCategoria('2007-02-15');
assert(resJunior.categoria === 'JUNIOR', 'Nascido em 2007 deve ser JUNIOR (19 anos)');

// Fora da faixa (Menor que 6 ou Maior que 20)
const resMuitoNovo = JegdsRulesService.calcularCategoria('2021-01-01');
assert(resMuitoNovo.categoria === null, 'Nascido em 2021 (5 anos) deve retornar null / fora da faixa');

const resMuitoVelho = JegdsRulesService.calcularCategoria('2004-01-01');
assert(resMuitoVelho.categoria === null, 'Nascido em 2004 (22 anos) deve retornar null / fora da faixa');

// 2. TESTE DA MATRIZ MODALIDADE X CATEGORIA X SEXO
console.log('\n2. Testes da Matriz Restrita:');

// Voleibol, Beach Soccer e Tênis de Mesa NÃO existem para Pré-Mirim nem Mirim
assert(
  !JegdsRulesService.validarMatriz('voleibol', 'PRE_MIRIM', 'MASCULINO').valido,
  'Voleibol Pré-Mirim deve ser BLOQUEADO'
);
assert(
  !JegdsRulesService.validarMatriz('beach_soccer', 'PRE_MIRIM', 'MASCULINO').valido,
  'Beach Soccer Pré-Mirim deve ser BLOQUEADO'
);
assert(
  !JegdsRulesService.validarMatriz('tenis_mesa', 'PRE_MIRIM', 'MASCULINO').valido,
  'Tênis de Mesa Pré-Mirim deve ser BLOQUEADO'
);
assert(
  !JegdsRulesService.validarMatriz('voleibol', 'MIRIM', 'MASCULINO').valido,
  'Voleibol Mirim deve ser BLOQUEADO'
);
assert(
  !JegdsRulesService.validarMatriz('beach_soccer', 'MIRIM', 'MASCULINO').valido,
  'Beach Soccer Mirim deve ser BLOQUEADO'
);
assert(
  !JegdsRulesService.validarMatriz('tenis_mesa', 'MIRIM', 'MASCULINO').valido,
  'Tênis de Mesa Mirim deve ser BLOQUEADO'
);

// Voleibol, Beach Soccer e Tênis de Mesa são válidos a partir do Infantil (MASC)
assert(
  JegdsRulesService.validarMatriz('voleibol', 'INFANTIL', 'MASCULINO').valido,
  'Voleibol Infantil Masculino deve ser PERMITIDO'
);
assert(
  JegdsRulesService.validarMatriz('beach_soccer', 'INFANTO', 'MASCULINO').valido,
  'Beach Soccer Infanto Masculino deve ser PERMITIDO'
);
assert(
  JegdsRulesService.validarMatriz('tenis_mesa', 'JUNIOR', 'MASCULINO').valido,
  'Tênis de Mesa Junior Masculino deve ser PERMITIDO'
);

// Voleibol, Beach Soccer e Tênis de Mesa continuam EXCLUSIVAMENTE MASCULINOS
assert(
  !JegdsRulesService.validarMatriz('voleibol', 'INFANTO', 'FEMININO').valido,
  'Voleibol Feminino deve ser BLOQUEADO'
);
assert(
  !JegdsRulesService.validarMatriz('beach_soccer', 'INFANTIL', 'FEMININO').valido,
  'Beach Soccer Feminino deve ser BLOQUEADO'
);
assert(
  !JegdsRulesService.validarMatriz('tenis_mesa', 'INFANTO', 'FEMININO').valido,
  'Tênis de Mesa Feminino deve ser BLOQUEADO'
);

// Futebol de Campo e Futsal são permitidos em FEM e MASC
assert(
  JegdsRulesService.validarMatriz('futebol_campo', 'INFANTIL', 'FEMININO').valido,
  'Futebol de Campo Feminino deve ser PERMITIDO'
);
assert(
  JegdsRulesService.validarMatriz('futebol_campo', 'INFANTIL', 'MASCULINO').valido,
  'Futebol de Campo Masculino deve ser PERMITIDO'
);
assert(
  JegdsRulesService.validarMatriz('futsal', 'INFANTO', 'FEMININO').valido,
  'Futsal Feminino deve ser PERMITIDO'
);
assert(
  JegdsRulesService.validarMatriz('futsal', 'INFANTO', 'MASCULINO').valido,
  'Futsal Masculino deve ser PERMITIDO'
);

// Modalidades em ambos os sexos: Futsal, Queimada, Xadrez, Atletismo, Futebol de Campo
const modalidadesAmbosSexos: ModalidadeCodigoJEGDS[] = ['futsal', 'queimada', 'xadrez', 'atletismo', 'futebol_campo'];
const categoriasTodas: CategoriaEtariaJEGDS[] = ['PRE_MIRIM', 'MIRIM', 'INFANTIL', 'INFANTO', 'JUNIOR'];

for (const mod of modalidadesAmbosSexos) {
  for (const cat of categoriasTodas) {
    assert(
      JegdsRulesService.validarMatriz(mod, cat, 'FEMININO').valido,
      `${mod} ${cat} Feminino deve ser PERMITIDO`
    );
    assert(
      JegdsRulesService.validarMatriz(mod, cat, 'MASCULINO').valido,
      `${mod} ${cat} Masculino deve ser PERMITIDO`
    );
  }
}

// 3. TESTE DE LIMITES DE PROVAS DE ATLETISMO
console.log('\n3. Testes de Provas de Atletismo:');
// Máximo 2 provas
assert(
  JegdsRulesService.validarProvasAtletismo('PRE_MIRIM', ['75m', '100m']).valido,
  '2 provas permitidas em Pré-Mirim (75m e 100m) deve ser VÁLIDO'
);
assert(
  !JegdsRulesService.validarProvasAtletismo('PRE_MIRIM', ['salto']).valido,
  'Salto para categoria Pré-Mirim deve ser BLOQUEADO (só 75m e 100m)'
);
assert(
  JegdsRulesService.validarProvasAtletismo('MIRIM', ['75m', '100m']).valido,
  '2 provas permitidas em Mirim (75m e 100m) deve ser VÁLIDO'
);
assert(
  !JegdsRulesService.validarProvasAtletismo('MIRIM', ['75m', '100m', '200m']).valido,
  '3 provas de atletismo deve ser BLOQUEADO (máx 2)'
);
assert(
  !JegdsRulesService.validarProvasAtletismo('MIRIM', ['salto']).valido,
  'Salto para categoria Mirim deve ser BLOQUEADO (só 75m e 100m)'
);
assert(
  JegdsRulesService.validarProvasAtletismo('INFANTIL', ['75m', 'salto']).valido,
  '75m e salto para Infantil deve ser VÁLIDO'
);
assert(
  JegdsRulesService.validarProvasAtletismo('INFANTO', ['400m', 'salto']).valido,
  '400m e salto para Infanto deve ser VÁLIDO'
);

// 4. TESTE DE LIMITES DE ELENCO E NÚMERO DE EQUIPES
console.log('\n4. Testes de Limites de Elenco e Número de Equipes:');
// Futsal min 5 máx 10
assert(
  JegdsRulesService.validarLimiteElenco('futsal', 5).valido,
  'Futsal com 5 atletas (mínimo) deve ser VÁLIDO'
);
assert(
  JegdsRulesService.validarLimiteElenco('futsal', 10).valido,
  'Futsal com 10 atletas (máximo) deve ser VÁLIDO'
);
assert(
  !JegdsRulesService.validarLimiteElenco('futsal', 11).valido,
  'Futsal com 11 atletas deve ser BLOQUEADO (máx 10)'
);

// Futebol de Campo min 12 máx 22 por equipe (até 2 equipes = 44 atletas)
assert(
  JegdsRulesService.validarLimiteElenco('futebol_campo', 12).valido,
  'Futebol com 12 atletas (mínimo) deve ser VÁLIDO'
);
assert(
  !JegdsRulesService.validarLimiteElenco('futebol_campo', 11).valido,
  'Futebol com 11 atletas deve ser BLOQUEADO (mín 12)'
);
assert(
  JegdsRulesService.validarLimiteElenco('futebol_campo', 22).valido,
  'Futebol com 22 atletas (máximo por equipe) deve ser VÁLIDO'
);
assert(
  !JegdsRulesService.validarLimiteElenco('futebol_campo', 23).valido,
  'Futebol com 23 atletas na mesma equipe deve ser BLOQUEADO (máx 22)'
);

// Teste de Número Máximo de Equipes
assert(
  JegdsRulesService.getMaxEquipesPorModalidade('futsal') === 2,
  'Futsal deve permitir até 2 equipes por escola'
);
assert(
  JegdsRulesService.getMaxEquipesPorModalidade('futebol_campo') === 2,
  'Futebol de Campo deve permitir até 2 equipes por escola'
);
assert(
  JegdsRulesService.getMaxEquipesPorModalidade('voleibol') === 1,
  'Voleibol deve permitir 1 equipe por escola'
);

// 5. Testes do Art. 13 (Máx 1 coletiva + até 2 individuais = 3 no total)
console.log('\n5. Testes do Art. 13 (Limite de Modalidades por Atleta):');
assert(
  JegdsRulesService.validarLimiteModalidadesAtleta(['futsal', 'atletismo', 'xadrez']).valido,
  '1 coletiva (futsal) + 2 individuais (atletismo, xadrez) deve ser VÁLIDO'
);
assert(
  !JegdsRulesService.validarLimiteModalidadesAtleta(['futsal', 'futebol_campo']).valido,
  '2 coletivas (futsal + futebol_campo) deve ser BLOQUEADO pelo Art. 13'
);
assert(
  !JegdsRulesService.validarLimiteModalidadesAtleta(['atletismo', 'xadrez', 'tenis_mesa']).valido,
  '3 individuais (atletismo + xadrez + tenis_mesa) deve ser BLOQUEADO pelo Art. 13'
);

// 6. Testes do Calendário Oficial por Etapa
console.log('\n6. Testes do Calendário Oficial por Etapa:');
assert(
  JegdsRulesService.getEtapaPorModalidade('tenis_mesa').etapa === 1 &&
    JegdsRulesService.getEtapaPorModalidade('xadrez').etapa === 1,
  '1ª Etapa deve conter Tênis de Mesa e Xadrez'
);
assert(
  JegdsRulesService.getEtapaPorModalidade('futebol_campo').etapa === 2 &&
    JegdsRulesService.getEtapaPorModalidade('futebol-campo').etapa === 2 &&
    JegdsRulesService.getEtapaPorModalidade('atletismo').etapa === 2 &&
    JegdsRulesService.getEtapaPorModalidade('beach_soccer').etapa === 2 &&
    JegdsRulesService.getEtapaPorModalidade('queimada').etapa === 2,
  '2ª Etapa deve conter Futebol de Campo, Atletismo, Beach Soccer e Queimada'
);
assert(
  JegdsRulesService.getEtapaPorModalidade('futsal').etapa === 3 &&
    JegdsRulesService.getEtapaPorModalidade('voleibol').etapa === 3,
  '3ª Etapa deve conter Futsal e Voleibol'
);

// 7. Testes da Lógica Matemática de Chaveamento Eliminatório (BYEs, Progressão e Sem Duplicação)
console.log('\n7. Testes do Chaveamento Eliminatório (2 a 16 equipes e caso 10 equipes):');
for (let qtd = 2; qtd <= 16; qtd++) {
  const parts = Array.from({ length: qtd }, (_, i) => ({
    id: `eq-${i + 1}`,
    escolaId: `esc-${Math.floor(i / 2) + 1}`,
    nome: `Escola ${i + 1}`,
    sigla: `ESC${i + 1}`,
  }));
  const gerado = gerarChaveamentoColetivoOuTenisMesa({
    participantes: parts,
    modalidadeCodigo: 'futsal',
    modalidadeNome: 'Futsal',
    categoria: 'INFANTIL',
    sexo: 'MASCULINO',
    formato: 'MATA_MATA',
    seed: `SEED-${qtd}`,
    dataEvento: '2026-12-03',
    horaInicio: '08:30',
    intervaloMinutos: 30,
    quadras: ['Quadra 01', 'Quadra 02'],
    numeroJogoInicial: 1,
    incluirTerceiroLugar: true,
  });

  // Verifica ausência de duplicidades na mesma fase
  const fases = ['PRELIMINAR', 'OITAVAS', 'QUARTAS', 'SEMIFINAL', 'TERCEIRO_LUGAR', 'FINAL'];
  for (const f of fases) {
    const idsNaFase: string[] = [];
    gerado.partidas
      .filter((p) => p.fase === f)
      .forEach((p) => {
        if (!p.escolaAId.startsWith('TBD_')) idsNaFase.push(p.escolaAId);
        if (!p.escolaBId.startsWith('TBD_')) idsNaFase.push(p.escolaBId);
      });
    assert(
      new Set(idsNaFase).size === idsNaFase.length,
      `N=${qtd} fase ${f}: não pode haver equipes duplicadas`
    );
  }

  // Total de jogos eliminatórios (sem 3º lugar) deve ser sempre N - 1
  const jogosSem3 = gerado.partidas.filter((p) => p.fase !== 'TERCEIRO_LUGAR');
  assert(jogosSem3.length === qtd - 1, `N=${qtd}: eliminatória simples deve ter exatamente ${qtd - 1} partidas`);
}

// Caso específico (Chave Única BYE Mínimo): 9 equipes -> 4 Oitavas (apenas 1 BYE!), 1 Quarta, 2 Semis, 1 3º Lugar, 1 Final
const parts9 = Array.from({ length: 9 }, (_, i) => ({
  id: `eq9-${i + 1}`,
  escolaId: i < 2 ? 'ag' : `esc9-${i + 1}`,
  nome: i === 0 ? 'ANTÔNIO GD (Equipe A)' : i === 1 ? 'ANTÔNIO GD (Equipe B)' : `Escola 9-${i + 1}`,
  sigla: i === 0 ? 'ANTÔNIO GD (Equipe A)' : i === 1 ? 'ANTÔNIO GD (Equipe B)' : `ESC9-${i + 1}`,
}));
const res9Unico = gerarChaveamentoColetivoOuTenisMesa({
  participantes: parts9,
  modalidadeCodigo: 'futsal',
  modalidadeNome: 'Futsal',
  categoria: 'INFANTIL',
  sexo: 'MASCULINO',
  formato: 'MATA_MATA',
  subModeloMataMata: 'PADRAO_BYE',
  seed: 'JEGDS-20261203-9TEAMS',
  dataEvento: '2026-12-03',
  horaInicio: '08:30',
  intervaloMinutos: 30,
  quadras: ['Quadra 01', 'Quadra 02'],
  numeroJogoInicial: 1,
  incluirTerceiroLugar: true,
});
assert(res9Unico.partidas.filter((p) => p.fase === 'OITAVAS').length === 4, '9 equipes (BYE Mínimo): 4 confrontos nas Oitavas (8 jogam)');
assert(res9Unico.partidas.filter((p) => p.fase === 'QUARTAS').length === 1, '9 equipes (BYE Mínimo): 1 confronto nas Quartas');
assert(res9Unico.partidas.filter((p) => p.fase === 'SEMIFINAL').length === 2, '9 equipes (BYE Mínimo): 2 confrontos na Semifinal');
assert(res9Unico.partidas.filter((p) => p.fase === 'TERCEIRO_LUGAR').length === 1, '9 equipes (BYE Mínimo): 1 Disputa de 3º Lugar');
assert(res9Unico.partidas.filter((p) => p.fase === 'FINAL').length === 1, '9 equipes (BYE Mínimo): 1 Grande Final');

const analise9Unico = analisarByesMataMata([
  { fase: 'OITAVAS', jogos: res9Unico.partidas.filter((p) => p.fase === 'OITAVAS') as any },
  { fase: 'QUARTAS', jogos: res9Unico.partidas.filter((p) => p.fase === 'QUARTAS') as any },
]);
assert(analise9Unico.totalByesPrimeiraFase === 1, '9 equipes (BYE Mínimo): exatamente 1 equipe identificada como BYE (mínimo possível!)');

// Caso específico (Chave Única BYE Mínimo): 10 equipes -> 5 Oitavas (0 BYE!), 1 Quarta, 2 Semis, 1 3º Lugar, 1 Final
const parts10 = Array.from({ length: 10 }, (_, i) => ({
  id: `eq10-${i + 1}`,
  escolaId: i < 2 ? 'ag' : `esc10-${i + 1}`,
  nome: i === 0 ? 'ANTÔNIO GD (Equipe A)' : i === 1 ? 'ANTÔNIO GD (Equipe B)' : `Escola ${i + 1}`,
  sigla: i === 0 ? 'ANTÔNIO GD (Equipe A)' : i === 1 ? 'ANTÔNIO GD (Equipe B)' : `ESC ${i + 1}`,
}));
const res10 = gerarChaveamentoColetivoOuTenisMesa({
  participantes: parts10,
  modalidadeCodigo: 'futsal',
  modalidadeNome: 'Futsal',
  categoria: 'INFANTIL',
  sexo: 'MASCULINO',
  formato: 'MATA_MATA',
  subModeloMataMata: 'PADRAO_BYE',
  seed: 'JEGDS-20261203-10TEAMS',
  dataEvento: '2026-12-03',
  horaInicio: '08:30',
  intervaloMinutos: 30,
  quadras: ['Quadra 01', 'Quadra 02'],
  numeroJogoInicial: 1,
  incluirTerceiroLugar: true,
});
assert(res10.partidas.filter((p) => p.fase === 'OITAVAS').length === 5, '10 equipes (Chave Única BYE Mínimo): 5 confrontos nas Oitavas (todos os 10 jogam!)');
assert(res10.partidas.filter((p) => p.fase === 'QUARTAS').length === 1, '10 equipes (Chave Única BYE Mínimo): 1 confronto nas Quartas');
assert(res10.partidas.filter((p) => p.fase === 'SEMIFINAL').length === 2, '10 equipes (Chave Única BYE Mínimo): 2 confrontos na Semifinal');
assert(res10.partidas.filter((p) => p.fase === 'TERCEIRO_LUGAR').length === 1, '10 equipes (Chave Única BYE Mínimo): 1 Disputa de 3º Lugar');
assert(res10.partidas.filter((p) => p.fase === 'FINAL').length === 1, '10 equipes (Chave Única BYE Mínimo): 1 Grande Final');

const analise10 = analisarByesMataMata([
  { fase: 'OITAVAS', jogos: res10.partidas.filter((p) => p.fase === 'OITAVAS') as any },
  { fase: 'QUARTAS', jogos: res10.partidas.filter((p) => p.fase === 'QUARTAS') as any },
]);
assert(analise10.totalByesPrimeiraFase === 0, '10 equipes (Chave Única BYE Mínimo): 0 BYEs na abertura');

// Simula avanço completo fase a fase no cenário de 9 equipes (1 BYE): Oitavas -> Quartas -> Semifinal -> Final e 3º Lugar
let estadoSim = res9Unico.partidas.map((p, idx) => ({
  ...p,
  id: `sim-${idx}`,
  chaveamentoId: 'ch-sim',
  placarA: 0,
  placarB: 0,
  status: 'AGENDADO',
  vencedorEscolaId: null as string | null,
})) as any[];

for (const faseSim of ['OITAVAS', 'QUARTAS', 'SEMIFINAL']) {
  estadoSim = estadoSim.map((p) =>
    p.fase === faseSim
      ? { ...p, placarA: 2, placarB: 1, status: 'ENCERRADO', vencedorEscolaId: p.escolaAId }
      : p
  );
  const upds = calcularAtualizacoesAvancoMataMata(estadoSim);
  upds.forEach((u) => {
    estadoSim = estadoSim.map((p) => (p.id === u.id ? { ...p, ...u.dados } : p));
  });
}

const finalSim = estadoSim.find((p) => p.fase === 'FINAL');
const terceiroSim = estadoSim.find((p) => p.fase === 'TERCEIRO_LUGAR');
assert(
  Boolean(finalSim && !finalSim.escolaAId.startsWith('TBD_') && !finalSim.escolaBId.startsWith('TBD_')),
  'Progressão completa (9 equipes): Grande Final preenchida exclusivamente pelos vencedores das semifinais'
);
assert(
  Boolean(terceiroSim && !terceiroSim.escolaAId.startsWith('TBD_') && !terceiroSim.escolaBId.startsWith('TBD_')),
  'Progressão completa (9 equipes): 3º Lugar preenchido exclusivamente pelos perdedores das semifinais'
);

// Garante que analise9Unico continua identificando exatamente 1 BYE mesmo após Oitavas avançarem
const analisePosAvanco = analisarByesMataMata([
  { fase: 'OITAVAS', jogos: estadoSim.filter((p) => p.fase === 'OITAVAS') },
  { fase: 'QUARTAS', jogos: estadoSim.filter((p) => p.fase === 'QUARTAS') },
]);
assert(
  analisePosAvanco.totalByesPrimeiraFase === 1,
  'Após avanço das Oitavas (9 equipes), o único BYE continua preservado (sem confundir vencedores com BYE)'
);

// 8. TESTES DE CHAVEAMENTO EM LADOS OPOSTOS E QUARTAS COM REPESCAGEM (9 e 10 EQUIPES)
console.log('\n8. Testes de Chaveamento Lados Opostos (BYE Mínimo) e 3 Quartas + Repescagem:');
const descOpostos = descreverEstruturaMataMata(10, 'LADOS_OPOSTOS');
const descOpostos9 = descreverEstruturaMataMata(9, 'LADOS_OPOSTOS');
const descRep = descreverEstruturaMataMata(10, 'QUARTAS_REPESCAGEM');
assert(descOpostos.resumo.includes('4 Oitavas') && descOpostos.resumo.includes('2 BYE'), 'Descrição Lados Opostos correta para 10 equipes');
assert(descOpostos9.resumo.includes('4 Oitavas') && descOpostos9.resumo.includes('1 BYE'), 'Descrição Lados Opostos correta para 9 equipes (4 jogos + 1 BYE!)');
assert(descRep.resumo.includes('4 Oitavas') && descRep.resumo.includes('3 Quartas'), 'Descrição 3 Quartas + Repescagem correta para 10 equipes');

const resOpostos9 = gerarChaveamentoColetivoOuTenisMesa({
  participantes: parts9,
  modalidadeCodigo: 'futsal',
  modalidadeNome: 'Futsal',
  categoria: 'INFANTIL',
  sexo: 'MASCULINO',
  formato: 'MATA_MATA',
  subModeloMataMata: 'LADOS_OPOSTOS',
  seed: 'JEGDS-20261203-OPOSTOS-9',
  dataEvento: '2026-12-03',
  horaInicio: '08:30',
  intervaloMinutos: 30,
  quadras: ['Quadra 01', 'Quadra 02'],
  numeroJogoInicial: 1,
  incluirTerceiroLugar: true,
});
assert(resOpostos9.partidas.filter((p) => p.fase === 'OITAVAS').length === 4, 'Lados Opostos (9 eq): 4 Oitavas (2 Esq + 2 Dir, 8 jogam e apenas 1 BYE!)');
assert(resOpostos9.partidas.filter((p) => p.fase === 'QUARTAS').length === 1, 'Lados Opostos (9 eq): 1 Quarta para o único BYE jogar');
assert(resOpostos9.partidas.filter((p) => p.fase === 'SEMIFINAL').length === 2, 'Lados Opostos (9 eq): 2 Semifinais');
assert(resOpostos9.partidas.filter((p) => p.fase === 'FINAL').length === 1, 'Lados Opostos (9 eq): 1 Final');

const resOpostos = gerarChaveamentoColetivoOuTenisMesa({
  participantes: parts10,
  modalidadeCodigo: 'futsal',
  modalidadeNome: 'Futsal',
  categoria: 'INFANTIL',
  sexo: 'MASCULINO',
  formato: 'MATA_MATA',
  subModeloMataMata: 'LADOS_OPOSTOS',
  seed: 'JEGDS-20261203-OPOSTOS',
  dataEvento: '2026-12-03',
  horaInicio: '08:30',
  intervaloMinutos: 30,
  quadras: ['Quadra 01', 'Quadra 02'],
  numeroJogoInicial: 1,
  incluirTerceiroLugar: true,
});
assert(resOpostos.layoutMataMata === 'LADOS_OPOSTOS', 'layoutMataMata retornado como LADOS_OPOSTOS');
assert(resOpostos.partidas.filter((p) => p.fase === 'OITAVAS').length === 4, 'Lados Opostos (10 eq): 4 Oitavas (2 Esq + 2 Dir)');
assert(resOpostos.partidas.filter((p) => p.fase === 'QUARTAS').length === 2, 'Lados Opostos (10 eq): 2 Quartas (apenas 2 BYEs esperando)');
assert(resOpostos.partidas.filter((p) => p.fase === 'SEMIFINAL').length === 2, 'Lados Opostos (10 eq): 2 Semifinais (1 Esq + 1 Dir)');
assert(resOpostos.partidas.filter((p) => p.fase === 'TERCEIRO_LUGAR').length === 1, 'Lados Opostos (10 eq): 1 Disputa de 3º Lugar');
assert(resOpostos.partidas.filter((p) => p.fase === 'FINAL').length === 1, 'Lados Opostos (10 eq): 1 Grande Final');
assert(
  resOpostos.partidas.filter((p) => p.fase === 'OITAVAS' && p.grupo === 'Lado Esquerdo').length === 2 &&
    resOpostos.partidas.filter((p) => p.fase === 'OITAVAS' && p.grupo === 'Lado Direito').length === 2,
  'Lados Opostos: Oitavas perfeitamente divididas entre Lado Esquerdo e Lado Direito'
);

let simOpostos = resOpostos.partidas.map((p, idx) => ({
  ...p,
  id: `op-${idx}`,
  chaveamentoId: 'ch-op',
  placarA: 0,
  placarB: 0,
  status: 'AGENDADO',
  vencedorEscolaId: null as string | null,
})) as any[];

for (const faseSim of ['OITAVAS', 'QUARTAS', 'SEMIFINAL']) {
  simOpostos = simOpostos.map((p) =>
    p.fase === faseSim ? { ...p, placarA: 3, placarB: 1, status: 'ENCERRADO', vencedorEscolaId: p.escolaAId } : p
  );
  const upds = calcularAtualizacoesAvancoMataMata(simOpostos);
  upds.forEach((u) => {
    simOpostos = simOpostos.map((p) => (p.id === u.id ? { ...p, ...u.dados } : p));
  });
}
const finalOpostos = simOpostos.find((p) => p.fase === 'FINAL');
assert(
  Boolean(finalOpostos && !finalOpostos.escolaAId.startsWith('TBD_') && !finalOpostos.escolaBId.startsWith('TBD_')),
  'Lados Opostos: progressão completa converge os vencedores das duas chaves para a Grande Final'
);

const resRep = gerarChaveamentoColetivoOuTenisMesa({
  participantes: parts10,
  modalidadeCodigo: 'futsal',
  modalidadeNome: 'Futsal',
  categoria: 'INFANTIL',
  sexo: 'MASCULINO',
  formato: 'MATA_MATA',
  subModeloMataMata: 'QUARTAS_REPESCAGEM',
  seed: 'JEGDS-20261203-REPESCAGEM',
  dataEvento: '2026-12-03',
  horaInicio: '08:30',
  intervaloMinutos: 30,
  quadras: ['Quadra 01', 'Quadra 02'],
  numeroJogoInicial: 1,
  incluirTerceiroLugar: true,
});
assert(resRep.layoutMataMata === 'QUARTAS_REPESCAGEM', 'layoutMataMata retornado como QUARTAS_REPESCAGEM');
assert(resRep.partidas.filter((p) => p.fase === 'OITAVAS').length === 4, '3 Quartas + Repescagem (10 eq): 4 Oitavas (8 jogam)');
assert(resRep.partidas.filter((p) => p.fase === 'QUARTAS').length === 3, '3 Quartas + Repescagem (10 eq): 3 Quartas');
assert(
  resRep.partidas.some(
    (p) => p.fase === 'SEMIFINAL' && (p.escolaAId === 'TBD_MELHOR_PERD_QUARTAS_1' || p.escolaBId === 'TBD_MELHOR_PERD_QUARTAS_1')
  ),
  '3 Quartas + Repescagem: Semifinal reserva vaga TBD_MELHOR_PERD_QUARTAS_1'
);

let simRep = resRep.partidas.map((p, idx) => ({
  ...p,
  id: `rep-${idx}`,
  chaveamentoId: 'ch-rep',
  placarA: 0,
  placarB: 0,
  status: 'AGENDADO',
  vencedorEscolaId: null as string | null,
})) as any[];

for (const faseSim of ['OITAVAS', 'QUARTAS', 'SEMIFINAL']) {
  simRep = simRep.map((p) =>
    p.fase === faseSim
      ? {
          ...p,
          placarA: 2,
          placarB: p.numeroJogo === 5 ? 1 : 0, // perdedor de J5 tem melhor saldo (-1) para repescagem
          status: 'ENCERRADO',
          vencedorEscolaId: p.escolaAId,
        }
      : p
  );
  const upds = calcularAtualizacoesAvancoMataMata(simRep);
  upds.forEach((u) => {
    simRep = simRep.map((p) => (p.id === u.id ? { ...p, ...u.dados } : p));
  });
}
const finalRep = simRep.find((p) => p.fase === 'FINAL');
assert(
  Boolean(finalRep && !finalRep.escolaAId.startsWith('TBD_') && !finalRep.escolaBId.startsWith('TBD_')),
  '3 Quartas + Repescagem: progressão completa incluindo Melhor Perdedor preenche Semis e Final'
);

// 9. TESTE DE ORDENAÇÃO VISUAL DA ÁRVORE (EVITA CONECTORES CRUZADOS OU JOGO FORA DE ORDEM)
console.log('\n9. Teste de Ordenação por Árvore Real e Rotas Diretas:');
const colsSimShuffled = ['OITAVAS', 'QUARTAS', 'SEMIFINAL', 'FINAL'].map((fase) => ({
  fase,
  label: fase,
  jogos: res10.partidas
    .map((p, idx) => ({ ...p, id: `ord-${idx}` }))
    .filter((p) => p.fase === fase)
    // simula embaralhamento de exibição por horário (como ocorria no PDF com J75 depois de J78)
    .sort((a, b) => (a.numeroJogo === 2 ? 1 : b.numeroJogo === 2 ? -1 : a.numeroJogo - b.numeroJogo)),
}));
const ordTree = ordenarFasesPorArvoreMataMata(colsSimShuffled);
const numsOitavasOrd = ordTree.fasesOrdenadas[0].jogos.map((j) => j.numeroJogo);
assert(
  JSON.stringify(numsOitavasOrd) === JSON.stringify([1, 2, 3, 4, 5]),
  `Oitavas ordenadas exatamente pela árvore real sem deslocar J2 para o rodapé (obtido: ${numsOitavasOrd.join(',')})`
);
const j1Id = ordTree.fasesOrdenadas[0].jogos[0].id;
const j3Id = ordTree.fasesOrdenadas[0].jogos[2].id;
assert(
  ordTree.destinoPorJogoId[j1Id]?.pulaColuna === false && ordTree.destinoPorJogoId[j3Id]?.pulaColuna === true,
  'Árvore identifica exatamente quais jogos vão para Quartas (pulaColuna=false) e quais avançam direto à Semifinal (pulaColuna=true)'
);

console.log('\n🎉 TODOS OS TESTES DE REGRAS DE NEGÓCIO PASSARAM COM 100% DE SUCESSO!');
