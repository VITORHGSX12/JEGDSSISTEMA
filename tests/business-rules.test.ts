import {
  JegdsRulesService,
  CategoriaEtariaJEGDS,
  SexoJEGDS,
  ModalidadeCodigoJEGDS,
  MODALIDADES_JEGDS,
  PROVAS_ATLETISMO_POR_CATEGORIA
} from '../src/services/jegds-rules';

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

console.log('\n🎉 TODOS OS TESTES DE REGRAS DE NEGÓCIO PASSARAM COM 100% DE SUCESSO!');
