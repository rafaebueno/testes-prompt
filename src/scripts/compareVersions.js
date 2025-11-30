const { getSupabase } = require('../clients/supabaseClient');
const config = require('../config/config');
const logger = require('../config/logger');
const fs = require('fs');
const path = require('path');

/**
 * Compare multiple test versions and generate analysis report
 *
 * Usage:
 * node src/scripts/compareVersions.js baseline variacao_a variacao_b
 *
 * Or with custom output:
 * node src/scripts/compareVersions.js baseline variacao_a --output=results.json
 */

/**
 * Fetch all results for a specific version
 */
async function fetchVersionResults(version) {
  const supabase = getSupabase();

  logger.search(`Buscando resultados da versão: ${version}...`);

  const { data, error } = await supabase
    .from(config.tables.respostasAgente)
    .select('*')
    .eq('versao_teste', version)
    .order('data_criacao', { ascending: true });

  if (error) {
    logger.error(`Erro ao buscar versão ${version}`, error);
    throw error;
  }

  logger.success(`${data.length} registros encontrados para ${version}`);
  return data;
}

/**
 * Extract categories from response
 */
function extractCategories(respostaAgente) {
  try {
    const parsed = JSON.parse(respostaAgente);

    // Se é array direto (plano_de_roteamento extraído)
    if (Array.isArray(parsed)) {
      return parsed;
    }

    // Se tem plano_de_roteamento como propriedade
    if (parsed.plano_de_roteamento && Array.isArray(parsed.plano_de_roteamento)) {
      return parsed.plano_de_roteamento;
    }

    // Fallback: retorna objeto inteiro
    return [parsed];
  } catch (e) {
    logger.warning(`Erro ao parsear resposta: ${respostaAgente.substring(0, 100)}`);
    return [];
  }
}

/**
 * Compare two version results
 */
function compareVersions(baselineData, comparisonData) {
  const results = {
    total_baseline: baselineData.length,
    total_comparison: comparisonData.length,
    matches: 0,
    differences: 0,
    baseline_only: 0,
    comparison_only: 0,
    category_distribution: {
      baseline: {},
      comparison: {}
    },
    differences_detail: []
  };

  // Create map by mensagem_processada for comparison
  const baselineMap = new Map();
  baselineData.forEach(item => {
    baselineMap.set(item.mensagem_processada, item);
  });

  const comparisonMap = new Map();
  comparisonData.forEach(item => {
    comparisonMap.set(item.mensagem_processada, item);
  });

  // Compare each baseline item
  baselineData.forEach(baseItem => {
    const message = baseItem.mensagem_processada;
    const compItem = comparisonMap.get(message);

    const baseCategories = extractCategories(baseItem.resposta_agente);

    // Count category distribution
    baseCategories.forEach(cat => {
      const catName = typeof cat === 'object' ? cat.categoria || cat.category || 'unknown' : String(cat);
      results.category_distribution.baseline[catName] = (results.category_distribution.baseline[catName] || 0) + 1;
    });

    if (!compItem) {
      results.baseline_only++;
      results.differences_detail.push({
        message: message.substring(0, 100),
        status: 'baseline_only',
        baseline_categories: baseCategories,
        comparison_categories: null
      });
      return;
    }

    const compCategories = extractCategories(compItem.resposta_agente);

    // Count comparison category distribution
    compCategories.forEach(cat => {
      const catName = typeof cat === 'object' ? cat.categoria || cat.category || 'unknown' : String(cat);
      results.category_distribution.comparison[catName] = (results.category_distribution.comparison[catName] || 0) + 1;
    });

    // Compare categories
    const baseStr = JSON.stringify(baseCategories.sort());
    const compStr = JSON.stringify(compCategories.sort());

    if (baseStr === compStr) {
      results.matches++;
    } else {
      results.differences++;
      results.differences_detail.push({
        message: message.substring(0, 100),
        status: 'different',
        baseline_categories: baseCategories,
        comparison_categories: compCategories
      });
    }
  });

  // Check for comparison-only items
  comparisonData.forEach(compItem => {
    const message = compItem.mensagem_processada;
    if (!baselineMap.has(message)) {
      results.comparison_only++;

      const compCategories = extractCategories(compItem.resposta_agente);
      compCategories.forEach(cat => {
        const catName = typeof cat === 'object' ? cat.categoria || cat.category || 'unknown' : String(cat);
        results.category_distribution.comparison[catName] = (results.category_distribution.comparison[catName] || 0) + 1;
      });

      results.differences_detail.push({
        message: message.substring(0, 100),
        status: 'comparison_only',
        baseline_categories: null,
        comparison_categories: compCategories
      });
    }
  });

  // Calculate accuracy
  results.accuracy = results.total_baseline > 0
    ? ((results.matches / results.total_baseline) * 100).toFixed(2) + '%'
    : '0%';

  return results;
}

/**
 * Generate comparison report for multiple versions
 */
async function generateReport(versions) {
  if (versions.length < 2) {
    logger.error('Precisa de pelo menos 2 versões para comparar');
    process.exit(1);
  }

  logger.info('='.repeat(60));
  logger.info('Iniciando comparação de versões...');
  logger.info('='.repeat(60));

  // Fetch all version data
  const versionData = {};
  for (const version of versions) {
    versionData[version] = await fetchVersionResults(version);
  }

  const baseline = versions[0];
  logger.info(`Usando "${baseline}" como baseline`);

  const report = {
    baseline_version: baseline,
    comparison_date: new Date().toISOString(),
    versions_compared: versions,
    comparisons: {}
  };

  // Compare each version against baseline
  for (let i = 1; i < versions.length; i++) {
    const compVersion = versions[i];
    logger.info(`Comparando ${baseline} vs ${compVersion}...`);

    report.comparisons[compVersion] = compareVersions(
      versionData[baseline],
      versionData[compVersion]
    );
  }

  return report;
}

/**
 * Print report to console
 */
function printReport(report) {
  console.log('\n' + '='.repeat(60));
  console.log('RELATÓRIO DE COMPARAÇÃO DE VERSÕES');
  console.log('='.repeat(60));
  console.log(`Baseline: ${report.baseline_version}`);
  console.log(`Data: ${report.comparison_date}`);
  console.log(`Versões comparadas: ${report.versions_compared.join(', ')}`);
  console.log('='.repeat(60));

  Object.keys(report.comparisons).forEach(version => {
    const comp = report.comparisons[version];

    console.log(`\n${version.toUpperCase()}`);
    console.log('-'.repeat(60));
    console.log(`Total baseline: ${comp.total_baseline}`);
    console.log(`Total comparison: ${comp.total_comparison}`);
    console.log(`Matches: ${comp.matches} (${comp.accuracy})`);
    console.log(`Diferenças: ${comp.differences}`);
    console.log(`Apenas baseline: ${comp.baseline_only}`);
    console.log(`Apenas comparison: ${comp.comparison_only}`);

    console.log('\nDistribuição de Categorias:');
    console.log('Baseline:');
    Object.entries(comp.category_distribution.baseline)
      .sort((a, b) => b[1] - a[1])
      .forEach(([cat, count]) => {
        console.log(`  ${cat}: ${count}`);
      });

    console.log('\nComparison:');
    Object.entries(comp.category_distribution.comparison)
      .sort((a, b) => b[1] - a[1])
      .forEach(([cat, count]) => {
        console.log(`  ${cat}: ${count}`);
      });

    if (comp.differences > 0) {
      console.log(`\nPrimeiras 10 diferenças:`);
      comp.differences_detail.slice(0, 10).forEach((diff, idx) => {
        console.log(`\n${idx + 1}. ${diff.message}...`);
        console.log(`   Status: ${diff.status}`);
        console.log(`   Baseline: ${JSON.stringify(diff.baseline_categories)}`);
        console.log(`   Comparison: ${JSON.stringify(diff.comparison_categories)}`);
      });
    }
  });

  console.log('\n' + '='.repeat(60));
}

/**
 * Save report to file
 */
function saveReport(report, outputPath) {
  const fullPath = path.resolve(outputPath);

  if (outputPath.endsWith('.json')) {
    fs.writeFileSync(fullPath, JSON.stringify(report, null, 2));
    logger.success(`Relatório JSON salvo em: ${fullPath}`);
  } else if (outputPath.endsWith('.csv')) {
    // CSV summary
    const lines = ['Version,Total,Matches,Differences,Accuracy'];
    Object.keys(report.comparisons).forEach(version => {
      const comp = report.comparisons[version];
      lines.push(`${version},${comp.total_comparison},${comp.matches},${comp.differences},${comp.accuracy}`);
    });
    fs.writeFileSync(fullPath, lines.join('\n'));
    logger.success(`Relatório CSV salvo em: ${fullPath}`);
  } else {
    logger.error('Formato não suportado. Use .json ou .csv');
  }
}

/**
 * Main execution
 */
async function main() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.log('Uso: node src/scripts/compareVersions.js <baseline> <version1> [version2...] [--output=file.json]');
    console.log('Exemplo: node src/scripts/compareVersions.js baseline variacao_a variacao_b --output=results.json');
    process.exit(1);
  }

  // Parse arguments
  const versions = [];
  let outputPath = null;

  args.forEach(arg => {
    if (arg.startsWith('--output=')) {
      outputPath = arg.split('=')[1];
    } else {
      versions.push(arg);
    }
  });

  try {
    // Initialize Supabase
    require('../clients/supabaseClient').initSupabase();

    // Generate report
    const report = await generateReport(versions);

    // Print to console
    printReport(report);

    // Save to file if requested
    if (outputPath) {
      saveReport(report, outputPath);
    }

    logger.success('Comparação concluída!');
    process.exit(0);
  } catch (error) {
    logger.error('Erro ao executar comparação', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = {
  fetchVersionResults,
  compareVersions,
  generateReport
};
