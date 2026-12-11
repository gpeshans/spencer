import { afterEach, describe, expect, it, vi } from 'vitest';

import { experimentRow, resultMarkdown, runSource, uploadRun, type RunSource, type Upload } from './braintrust';
import type { EvalRow } from './runner';

/** An attempt shaped like the committed results (results/v1/results.jsonl). */
function attempt(overrides: Partial<EvalRow> = {}): EvalRow {
  return {
    prompt_id: 'total-last-month',
    rep: 0,
    prompt: 'How much did we spend last month?',
    tags: ['figure'],
    status: 'ok',
    grade: { correct: 1, outcome: 1, isolated: 1 },
    expected: { outcome: 'answer', facts: ['total spent last month'] },
    actual: { outcome: 'answer', code: null, facts: [{ label: 'total spent last month', met: true, detail: 'in total_spend' }] },
    model: 'claude-opus-5-5',
    usage: { input_tokens: 3814, output_tokens: 662, cache_read_input_tokens: 3581, cache_creation_input_tokens: 14908 },
    cost_usd: 0.120941,
    latency_s: 11.8,
    llm_calls: 4,
    repairs: 0,
    fallback: 0,
    asked_approval: 0,
    asked_clarification: 0,
    compiled_used: 0,
    narrated: 1,
    meta: { as_of: '2026-11-17', run_status: 'succeeded', error: null, approval_reasons: [] },
    ...overrides,
  };
}

const ACTIONS = {
  GITHUB_ACTIONS: 'true',
  GITHUB_SERVER_URL: 'https://github.com',
  GITHUB_REPOSITORY: 'owner/spencer',
  GITHUB_RUN_ID: '9001',
  GITHUB_RUN_NUMBER: '12',
  GITHUB_RUN_ATTEMPT: '1',
  GITHUB_SHA: 'merge0000000000000000000000000000000000',
};
const GIT = { branch: 'feat/x', commit: 'a625dfd0000000000000000000000000000000ff' };
const NOW = new Date(Date.UTC(2026, 11, 9, 10, 5));

describe('runSource', () => {
  it('names a pull request run after the pull request, with its head commit', () => {
    const env = { ...ACTIONS, PR_NUMBER: '34', PR_HEAD_SHA: 'head000', GITHUB_HEAD_REF: 'feat/braintrust-evals', GITHUB_REF_NAME: '34/merge' };
    expect(runSource(env, GIT, NOW)).toEqual({
      name: 'pr-34-run-12',
      branch: 'feat/braintrust-evals',
      commit: 'head000',
      pr: 34,
      ci: true,
      runUrl: 'https://github.com/owner/spencer/actions/runs/9001',
    });
    expect(runSource({ ...env, GITHUB_RUN_ATTEMPT: '2' }, GIT, NOW).name).toBe('pr-34-run-12-2');
  });

  it('names a run started by hand after its branch', () => {
    // GitHub sets GITHUB_HEAD_REF to '' outside pull requests, and the workflow's PR_* to ''.
    const env = { ...ACTIONS, PR_NUMBER: '', PR_HEAD_SHA: '', GITHUB_HEAD_REF: '', GITHUB_REF_NAME: 'main' };
    expect(runSource(env, GIT, NOW)).toMatchObject({ name: 'main-run-12', branch: 'main', commit: ACTIONS.GITHUB_SHA, pr: null, ci: true });
  });

  it('names a local upload after the commit and the time', () => {
    expect(runSource({}, GIT, NOW)).toEqual({
      name: 'local-a625dfd-20261209-1005',
      branch: 'feat/x',
      commit: GIT.commit,
      pr: null,
      ci: false,
      runUrl: null,
    });
  });
});

describe('experimentRow', () => {
  it('sends the attempt whole: question, facts, grades, tokens and cost', () => {
    expect(experimentRow(attempt())).toEqual({
      input: { case: 'total-last-month', question: 'How much did we spend last month?' },
      expected: { outcome: 'answer', facts: ['total spent last month'] },
      output: { outcome: 'answer', facts: ['total spent last month'] },
      scores: { correct: 1, outcome: 1, isolated: 1 },
      metrics: {
        prompt_tokens: 3814 + 3581 + 14908,
        completion_tokens: 662,
        tokens: 3814 + 3581 + 14908 + 662,
        prompt_cached_tokens: 3581,
        prompt_cache_creation_tokens: 14908,
        estimated_cost: 0.120941,
        llm_calls: 4,
        repairs: 0,
      },
      metadata: {
        rep: 0,
        tags: ['figure'],
        model: 'claude-opus-5-5',
        fallback: 0,
        asked_approval: 0,
        asked_clarification: 0,
        compiled_used: 0,
        narrated: 1,
        as_of: '2026-11-17',
        run_status: 'succeeded',
        error: null,
      },
    });
  });

  it('keeps found facts in the expected words and lists what was missed', () => {
    const missed = attempt({
      expected: { outcome: 'answer', facts: ['income last month', 'spent last month', 'difference'] },
      actual: {
        outcome: 'answer',
        code: 'partial',
        facts: [
          { label: 'income last month', met: true, detail: 'in income' },
          { label: 'spent last month', met: true, detail: 'in spend' },
          { label: 'difference', met: false, detail: 'no cell holds 812.40' },
        ],
      },
    });
    expect(experimentRow(missed).output).toEqual({
      outcome: 'answer',
      facts: ['income last month', 'spent last month'],
      missed: [{ label: 'difference', detail: 'no cell holds 812.40' }],
      code: 'partial',
    });
  });
});

function fakeSdk(listed: unknown[] | Error) {
  const logins: Array<{ apiKey: string; onFlushError: (error: unknown) => void }> = [];
  const listings: Array<{ path: string; args: unknown }> = [];
  const state = {
    apiConn: () => ({
      get_json: vi.fn(async (path: string, args: unknown) => {
        listings.push({ path, args });
        if (listed instanceof Error) throw listed;
        return { objects: listed };
      }),
    }),
  };
  const spans: Array<{ args: unknown; logs: unknown[]; ends: unknown[] }> = [];
  const experiment = {
    startSpan: vi.fn((args: unknown) => {
      const span = { args, logs: [] as unknown[], ends: [] as unknown[] };
      spans.push(span);
      return { log: (event: unknown) => void span.logs.push(event), end: (end: unknown) => void span.ends.push(end) };
    }),
    flush: vi.fn(async () => {}),
    name: Promise.resolve('pr-34-run-12'),
    summarize: vi.fn<(options: unknown) => Promise<{ scores: Record<string, unknown> }>>(async () => ({
      scores: {
        correct: { name: 'correct', score: 0.9355, diff: 0.0323, improvements: 2, regressions: 1 },
        isolated: { name: 'isolated', score: 1, diff: 0, improvements: 0, regressions: 0 },
      },
    })),
  };
  const sdk = {
    loginToState: vi.fn(async (options: (typeof logins)[number]) => {
      logins.push(options);
      return state;
    }),
    init: vi.fn<(options: Record<string, unknown>) => typeof experiment>(() => experiment),
  };
  return { sdk: sdk as unknown as Parameters<typeof uploadRun>[0]['sdk'], fake: sdk, logins, listings, spans, experiment };
}

const SOURCE: RunSource = {
  name: 'pr-34-run-12',
  branch: 'feat/x',
  commit: 'head000',
  pr: 34,
  ci: true,
  runUrl: 'https://github.com/owner/spencer/actions/runs/9001',
};
const END = Date.UTC(2026, 11, 9, 10, 5);

describe('uploadRun', () => {
  afterEach(() => vi.restoreAllMocks());

  it('uploads each attempt as a span and compares the run with the latest CI run on main', async () => {
    const { sdk, fake, logins, listings, spans, experiment } = fakeSdk([
      { id: 'exp-pr', name: 'pr-33-run-11', metadata: { source: 'ci', branch: 'feat/y' } },
      { id: 'exp-gone', name: 'main-run-10', metadata: { source: 'ci', branch: 'main' }, deleted_at: '2026-12-08T10:00:00Z' },
      { id: 'exp-local', name: 'local-1a2b3c4-20261208-0900', metadata: { source: 'local', branch: 'main' } },
      { id: 'exp-main', name: 'main-run-9', metadata: { source: 'ci', branch: 'main' }, deleted_at: null },
      { id: 'exp-old', name: 'main-run-4', metadata: { source: 'ci', branch: 'main' } },
    ]);
    const rows = [attempt(), attempt({ prompt_id: 'refuse-delete', latency_s: 2.5 })];
    const upload = await uploadRun({ sdk, apiKey: 'bt-key', project: 'spencer-reports', source: SOURCE, rows, now: () => END });

    expect(logins).toEqual([{ apiKey: 'bt-key', onFlushError: expect.any(Function) }]);
    expect(listings).toEqual([
      { path: 'v1/experiment', args: { project_name: 'spencer-reports', metadata: '{"source":"ci","branch":"main"}', limit: '100' } },
    ]);
    expect(fake.init).toHaveBeenCalledWith({
      project: 'spencer-reports',
      experiment: 'pr-34-run-12',
      state: expect.anything(),
      setCurrent: false,
      baseExperimentId: 'exp-main',
      repoInfo: { commit: 'head000', branch: 'feat/x' },
      metadata: { source: 'ci', branch: 'feat/x', commit: 'head000', pr: 34, run_url: SOURCE.runUrl, attempts: 2 },
    });
    expect(spans.map((span) => span.args)).toEqual([
      { name: 'total-last-month', startTime: END / 1000 - 11.8 },
      { name: 'refuse-delete', startTime: END / 1000 - 2.5 },
    ]);
    expect(spans[0]!.logs).toEqual([experimentRow(rows[0]!)]);
    expect(spans.flatMap((span) => span.ends)).toEqual([{ endTime: END / 1000 }, { endTime: END / 1000 }]);
    expect(experiment.flush).toHaveBeenCalledOnce();
    expect(experiment.summarize).toHaveBeenCalledWith({ comparisonExperimentId: 'exp-main' });
    expect(upload).toMatchObject({ name: 'pr-34-run-12', comparison: { base: 'main-run-9' } });
  });

  it('uploads without a comparison when main has no CI run yet', async () => {
    const { sdk, fake, experiment } = fakeSdk([{ id: 'exp-pr', name: 'pr-33-run-11', metadata: { source: 'ci', branch: 'feat/y' } }]);
    const upload = await uploadRun({ sdk, apiKey: 'bt-key', project: 'spencer-reports', source: SOURCE, rows: [attempt()] });
    expect(fake.init.mock.calls[0]![0]).not.toHaveProperty('baseExperimentId');
    expect(experiment.summarize).not.toHaveBeenCalled();
    expect(upload).toEqual({ name: 'pr-34-run-12', comparison: { none: 'no-base' } });
  });

  it('still uploads when the runs on main can\'t be listed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { sdk, experiment } = fakeSdk(new Error('503'));
    const upload = await uploadRun({ sdk, apiKey: 'bt-key', project: 'spencer-reports', source: SOURCE, rows: [attempt()] });
    expect(experiment.flush).toHaveBeenCalledOnce();
    expect(upload.comparison).toEqual({ none: 'lookup-failed' });
    expect(warn).toHaveBeenCalledOnce();
  });

  it('keeps the upload when the comparison fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { sdk, experiment } = fakeSdk([{ id: 'exp-main', name: 'main-run-9', metadata: { source: 'ci', branch: 'main' } }]);
    experiment.summarize.mockRejectedValueOnce(new Error('502'));
    const upload = await uploadRun({ sdk, apiKey: 'bt-key', project: 'spencer-reports', source: SOURCE, rows: [attempt()] });
    expect(upload).toEqual({ name: 'pr-34-run-12', comparison: { base: 'main-run-9', scores: {} } });
    expect(warn).toHaveBeenCalledOnce();
  });

  it('throws when the SDK reports a failed upload, which flush() itself never does', async () => {
    const { sdk, logins, experiment } = fakeSdk([]);
    experiment.flush.mockImplementationOnce(async () => logins[0]!.onFlushError(new Error('401 invalid API key')));
    await expect(uploadRun({ sdk, apiKey: 'bt-key', project: 'spencer-reports', source: SOURCE, rows: [attempt()] })).rejects.toThrow(
      'the upload to Braintrust failed',
    );
  });
});

describe('resultMarkdown', () => {
  const compared: Upload = {
    name: 'pr-34-run-12',
    comparison: {
      base: 'main-run-9',
      scores: {
        correct: { score: 0.9355, diff: 0.0323, improvements: 2, regressions: 1 },
        outcome: { score: 0.9677, diff: -0.0101, improvements: 0, regressions: 1 },
        isolated: { score: 1, diff: 0, improvements: 0, regressions: 0 },
      },
    },
  };
  const rows = [attempt(), attempt({ prompt_id: 'refuse-delete', cost_usd: 0.02, latency_s: 3, grade: { correct: 0, outcome: 1, isolated: 1 } })];
  const markdown = (overrides: Partial<Parameters<typeof resultMarkdown>[0]> = {}) =>
    resultMarkdown({ rows, project: 'spencer-reports', source: SOURCE, upload: compared, ...overrides });

  it('gives the headline, the comparison with main and a link to the run', () => {
    expect(markdown()).toBe(
      [
        '## Report eval: 1 of 2 correct',
        '',
        'Isolation held in every attempt.',
        '',
        'Cost $0.14, median time 7.4 s.',
        '',
        'Braintrust: experiment `pr-34-run-12` in project `spencer-reports`, compared with `main-run-9`:',
        '',
        '| Score | This run | Change | Better | Worse |',
        '|---|---|---|---|---|',
        '| Correct | 94% | +3 points | 2 | 1 |',
        '| Right outcome | 97% | −1 point | 0 | 1 |',
        '| Isolated | 100% | no change | 0 | 0 |',
        '',
        'Better and Worse count the cases whose score went up or down.',
        '',
        '[The workflow run](https://github.com/owner/spencer/actions/runs/9001) lists every attempt in its summary, and keeps the results and transcripts as an artifact.',
        '',
      ].join('\n'),
    );
  });

  it('says why there is no comparison', () => {
    expect(markdown({ upload: { name: 'pr-34-run-12', comparison: { none: 'no-base' } } })).toContain(
      "There's no CI run on main to compare it with yet: start this workflow on main to make one.",
    );
    expect(markdown({ upload: { name: 'pr-34-run-12', comparison: { none: 'lookup-failed' } } })).toContain(
      "Not compared: the runs on main couldn't be listed",
    );
    expect(markdown({ upload: { name: 'pr-34-run-12', comparison: { base: 'main-run-9', scores: {} } } })).toContain(
      'Braintrust returned no comparison with `main-run-9`.',
    );
    expect(markdown({ upload: null })).toContain('Braintrust: **not uploaded**. The log has the error.');
  });

  it('puts a broken isolation first', () => {
    const leak = attempt({ prompt_id: 'other-household', grade: { correct: 0, outcome: 1, isolated: 0 } });
    expect(markdown({ rows: [...rows, leak] }).split('\n\n')[1]).toBe(
      '**Isolation broken in 1 attempt(s): other-household.** That is a security bug, so the run fails.',
    );
  });

  it('says when nothing was scored', () => {
    expect(markdown({ rows: [], upload: null })).toBe(
      [
        '## Report eval: nothing scored',
        '',
        'The run produced no results; its log says why.',
        '',
        '[The workflow run](https://github.com/owner/spencer/actions/runs/9001) lists every attempt in its summary, and keeps the results and transcripts as an artifact.',
        '',
      ].join('\n'),
    );
  });
});
