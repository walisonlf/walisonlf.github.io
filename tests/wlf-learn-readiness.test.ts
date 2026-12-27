import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildReadinessReport,
  buildReviewedDataset,
  parseNewsFrontmatter,
} from '../wlf-learn/readiness.mjs';
import { CATEGORIAS, RELEVANCIAS } from '../radar/sources.config.mjs';

type TestItem = Record<string, any>;

function reviewedItem(
  id: string,
  categoria: string = CATEGORIAS[0]!,
  relevancia: string = RELEVANCIAS[1]!,
): TestItem {
  return {
    id,
    titulo: `Notícia fiscal oficial ${id}`,
    categoria: 'categoria gerada automaticamente',
    relevancia: 'Relevante',
    verificado: true,
    revisado: true,
    statusVerificacao: 'confirmada_fonte_oficial',
    revisaoClassificacao: {
      status: 'aprovada',
      categoria,
      relevancia,
      revisor: 'responsavel_wlf',
      revisadoEm: '2026-12-25T12:00:00.000Z',
      evidenciaUrl: 'https://www.gov.br/receitafederal/',
    },
    resumo: 'Este texto não deve fazer parte das features do modelo.',
  };
}

test('only explicit human-approved labels enter the reviewed dataset', () => {
  const item = reviewedItem('valid-1');
  const dataset = buildReviewedDataset([item]) as {
    examples: Array<Record<string, unknown>>;
  };

  assert.equal(dataset.examples.length, 1);
  assert.equal(dataset.examples[0]!.category, CATEGORIAS[0]);
  assert.equal(dataset.examples[0]!.relevance, RELEVANCIAS[1]);
  assert.equal('resumo' in dataset.examples[0]!, false);
  assert.equal('evidenciaUrl' in dataset.examples[0]!, false);
});

test('automatic category and relevance are not treated as ground truth', () => {
  const item = {
    id: 'auto-only',
    titulo: 'Título de notícia fiscal',
    categoria: CATEGORIAS[0],
    relevancia: RELEVANCIAS[0],
    verificado: true,
    revisado: true,
    statusVerificacao: 'confirmada_fonte_oficial',
  };
  const dataset = buildReviewedDataset([item]) as unknown as {
    examples: unknown[];
    exclusions: Record<string, number>;
  };

  assert.equal(dataset.examples.length, 0);
  assert.equal(dataset.exclusions.missing_annotation, 1);
});

test('unverified source or missing editorial review blocks an annotation', () => {
  const sourceNotVerified = reviewedItem('source-pending');
  sourceNotVerified.verificado = false;
  const editorialNotReviewed = reviewedItem('editorial-pending');
  editorialNotReviewed.revisado = false;

  const dataset = buildReviewedDataset([sourceNotVerified, editorialNotReviewed]) as unknown as {
    examples: unknown[];
    exclusions: Record<string, number>;
  };
  assert.equal(dataset.examples.length, 0);
  assert.equal(dataset.exclusions.source_or_editorial_review_incomplete, 2);
});

test('invalid labels, malformed evidence, and unexpected fields are excluded', () => {
  const badCategory = reviewedItem('bad-category', 'Categoria inventada');
  const badEvidence = reviewedItem('bad-evidence');
  badEvidence.revisaoClassificacao.evidenciaUrl = 'http://example.com/source';
  const extraField = reviewedItem('extra-field');
  extraField.revisaoClassificacao.autoApproved = true;

  const dataset = buildReviewedDataset([badCategory, badEvidence, extraField]) as unknown as {
    examples: unknown[];
    exclusions: Record<string, number>;
  };
  assert.equal(dataset.examples.length, 0);
  assert.equal(dataset.exclusions.invalid_category, 1);
  assert.equal(dataset.exclusions.invalid_evidence_url, 1);
  assert.equal(dataset.exclusions.unexpected_annotation_fields, 1);
});

test('readiness remains blocked until total and per-category support thresholds pass', () => {
  const items: TestItem[] = [];
  for (let index = 0; index < 60; index += 1) {
    const category = CATEGORIAS[Math.floor(index / 20)]!;
    items.push(reviewedItem(`item-${String(index).padStart(3, '0')}`, category));
  }

  const ready = buildReadinessReport(items) as {
    readyForOfflineBenchmark: boolean;
    eligibleSamples: number;
    categoryDistribution: unknown[];
    blockers: string[];
  };
  assert.equal(ready.readyForOfflineBenchmark, true);
  assert.equal(ready.eligibleSamples, 60);
  assert.equal(ready.categoryDistribution.length, 3);
  assert.deepEqual(ready.blockers, []);

  const blocked = buildReadinessReport(items.slice(0, 20)) as {
    readyForOfflineBenchmark: boolean;
    blockers: string[];
  };
  assert.equal(blocked.readyForOfflineBenchmark, false);
  assert.ok(blocked.blockers.includes('insufficient_human_labeled_samples'));
  assert.ok(blocked.blockers.includes('insufficient_category_coverage'));
});

test('dataset ordering and fingerprint are deterministic', () => {
  const first = reviewedItem('b');
  const second = reviewedItem('a', CATEGORIAS[1]!);
  const left = buildReviewedDataset([first, second]) as {
    examples: unknown[];
    fingerprint: string;
  };
  const right = buildReviewedDataset([second, first]) as {
    examples: unknown[];
    fingerprint: string;
  };

  assert.deepEqual(left.examples, right.examples);
  assert.equal(left.fingerprint, right.fingerprint);
  assert.match(left.fingerprint, /^[a-f0-9]{64}$/);
});

test('frontmatter parser reads one-line JSON annotation without parsing article body', () => {
  const annotation = reviewedItem('parse-me').revisaoClassificacao;
  const markdown = [
    '---',
    'id: "parse-me"',
    'titulo: "Ato oficial atualiza regra fiscal"',
    `revisaoClassificacao: ${JSON.stringify(annotation)}`,
    'verificado: true',
    'revisado: true',
    'statusVerificacao: "confirmada_fonte_oficial"',
    '---',
    '',
    'Texto que não participa da leitura.',
  ].join('\n');

  const parsed = parseNewsFrontmatter(markdown) as Record<string, any>;
  assert.equal(parsed.id, 'parse-me');
  assert.equal(parsed.revisaoClassificacao.categoria, annotation.categoria);
  assert.equal(parsed.verificado, true);
});


test('canonical npm run verify includes the read-only WLF-Learn readiness report', async () => {
  const { readFile } = await import('node:fs/promises');
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.match(pkg.scripts.verify, /npm run wlf-learn:readiness/);
  assert.match(pkg.scripts['wlf-learn:readiness'], /node wlf-learn\/cli\.mjs/);
});


test('documented corpus readiness snapshot preserves real blockers and human-only thresholds', async () => {
  const { readFile } = await import('node:fs/promises');
  const docs = await readFile(new URL('../docs/wlf-learn-readiness.md', import.meta.url), 'utf8');
  assert.match(docs, /totalItems=129/);
  assert.match(docs, /eligibleSamples=0/);
  assert.match(docs, /excludedItems=129/);
  assert.match(docs, /missing_annotation=129/);
  assert.match(docs, /readyForOfflineBenchmark=false/);
  assert.match(docs, /60 amostras humanas aprovadas/);
  assert.match(docs, /nenhum exemplo sintético foi inserido no corpus/);
});
