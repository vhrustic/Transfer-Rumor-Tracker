import evalQuestions from './fixtures/eval-questions.json';

interface EvalQuestion {
  id: string;
  question: string;
  description: string;
  expectedCitedTitleContains: string[];
  expectedAnswerContains: string[];
  matchMode?: 'answerContainsAll' | 'answerContainsAny';
  minCitations?: number;
}

interface EvalResult {
  id: string;
  passed: boolean;
  failures: string[];
  latencyMs: number;
  totalAttempts: number;
}

const BASE_URL = process.env.EVAL_BASE_URL || 'http://localhost:3000';

async function runOne(q: EvalQuestion): Promise<EvalResult> {
  const failures: string[] = [];
  const start = Date.now();

  const response = await fetch(`${BASE_URL}/agent/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: q.question }),
  });

  const latencyMs = Date.now() - start;

  if (!response.ok) {
    return {
      id: q.id,
      passed: false,
      failures: [`HTTP ${response.status}`],
      latencyMs,
      totalAttempts: 0,
    };
  }

  const data = await response.json();
  const answerLower: string = (data.answer || '').toLowerCase();
  const citedTitles: string[] = (data.citations || []).map((c: any) =>
    (c.title || '').toLowerCase(),
  );

  // Check 1: citation title matching (skipped entirely if the fixture
  // specifies no expected titles — that's a deliberate "don't check this" signal)
  if (q.expectedCitedTitleContains.length > 0) {
    const anyTitleMatched = q.expectedCitedTitleContains.some((expected) =>
      citedTitles.some((title) => title.includes(expected.toLowerCase())),
    );
    if (!anyTitleMatched) {
      failures.push(
        `Expected a citation title containing one of [${q.expectedCitedTitleContains.join(', ')}], got titles: [${citedTitles.join(', ')}]`,
      );
    }
  }

  // Check 2: answer content matching, mode-dependent
  const mode = q.matchMode || 'answerContainsAll';
  if (mode === 'answerContainsAll') {
    for (const expected of q.expectedAnswerContains) {
      if (!answerLower.includes(expected.toLowerCase())) {
        failures.push(`Expected answer to contain "${expected}"`);
      }
    }
  } else {
    const anyMatched = q.expectedAnswerContains.some((expected) =>
      answerLower.includes(expected.toLowerCase()),
    );
    if (!anyMatched) {
      failures.push(
        `Expected answer to contain at least one of [${q.expectedAnswerContains.join(', ')}]`,
      );
    }
  }

  // Check 3: minimum citation count, if specified
  if (q.minCitations && citedTitles.length < q.minCitations) {
    failures.push(
      `Expected at least ${q.minCitations} citations, got ${citedTitles.length}`,
    );
  }

  return {
    id: q.id,
    passed: failures.length === 0,
    failures,
    latencyMs,
    totalAttempts: data.agentTrace?.totalAttempts ?? 0,
  };
}

async function main() {
  const questions = evalQuestions as EvalQuestion[];
  const results: EvalResult[] = [];

  console.log(`Running ${questions.length} eval questions against ${BASE_URL}...\n`);

  for (const q of questions) {
    const result = await runOne(q);
    results.push(result);

    const status = result.passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${status}  ${q.id}  (${result.latencyMs}ms, ${result.totalAttempts} attempt(s))`);
    if (!result.passed) {
      for (const f of result.failures) {
        console.log(`         - ${f}`);
      }
    }
  }

  const passCount = results.filter((r) => r.passed).length;
  console.log(`\n${passCount}/${results.length} passed`);

  if (passCount < results.length) {
    process.exitCode = 1; // non-zero exit — makes this usable in CI later
  }
}

main().catch((err) => {
  console.error('Eval run failed:', err);
  process.exit(1);
});
