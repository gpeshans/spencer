/**
 * A report eval run as a Braintrust experiment (README.md, "Running in CI").
 *
 * The eval's household is made up, so each attempt goes up whole: the
 * question, the expected and found facts, the three grades, tokens and cost.
 * The transcripts stay out.
 *
 * A run is compared with the latest CI run on main, looked up by the
 * experiments' metadata. Braintrust's own pick would be the latest run on the
 * same branch, which for a pull request is never main.
 */
import type { BraintrustState } from 'braintrust';

import { median, STATE, type EvalRow } from './runner';

type Sdk = Pick<typeof import('braintrust'), 'init' | 'loginToState'>;

/** A score as Experiment.summarize() compares it; the SDK doesn't export the type. */
interface ScoreSummary {
  /** The mean over this run's rows, 0 to 1. */
  score: number;
  /** This run's mean minus the base run's. */
  diff?: number;
  /** Cases whose score went up, and down. */
  improvements: number;
  regressions: number;
}

/** The branch whose latest CI run each upload is compared with. */
export const BASE_BRANCH = 'main';

/** Where a run comes from. It names the experiment and fills its metadata. */
export interface RunSource {
  /** Unique in the project: pr-34-run-12, main-run-13, or local-<commit>-<time>. */
  name: string;
  branch: string;
  commit: string | null;
  pr: number | null;
  /** Whether GitHub Actions made it. Only CI runs on main are compared with: a local upload may hold anything. */
  ci: boolean;
  /** The GitHub Actions run, when there is one. */
  runUrl: string | null;
}

/**
 * The run's source, from GitHub Actions' variables or, for a local upload,
 * from git. The workflow adds PR_NUMBER and PR_HEAD_SHA: for a pull request,
 * GITHUB_SHA is a merge commit that the branch never shows.
 */
export function runSource(env: Record<string, string | undefined>, git: { branch: string; commit: string | null }, now: Date): RunSource {
  if (env.GITHUB_ACTIONS === 'true') {
    const pr = env.PR_NUMBER ? Number(env.PR_NUMBER) : null;
    const branch = env.GITHUB_HEAD_REF || env.GITHUB_REF_NAME || git.branch;
    const attempt = Number(env.GITHUB_RUN_ATTEMPT ?? 1);
    return {
      name: `${pr ? `pr-${pr}` : branch.replaceAll('/', '-')}-run-${env.GITHUB_RUN_NUMBER}${attempt > 1 ? `-${attempt}` : ''}`,
      branch,
      commit: env.PR_HEAD_SHA || env.GITHUB_SHA || git.commit,
      pr,
      ci: true,
      runUrl: `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`,
    };
  }
  const time = now.toISOString().slice(0, 16).replaceAll(/[-:]/g, '').replace('T', '-');
  return { name: `local-${git.commit?.slice(0, 7) ?? 'no-commit'}-${time}`, branch: git.branch, commit: git.commit, pr: null, ci: false, runUrl: null };
}

/**
 * One attempt as an experiment row. The output lists the facts found in the
 * same words as the expected ones, so Braintrust's diff shows what's missing.
 */
export function experimentRow(row: EvalRow) {
  const { usage } = row;
  const promptTokens = usage.input_tokens + usage.cache_read_input_tokens + usage.cache_creation_input_tokens;
  const missed = row.actual.facts.filter((fact) => !fact.met);
  return {
    input: { case: row.prompt_id, question: row.prompt },
    expected: { outcome: row.expected.outcome, facts: row.expected.facts },
    output: {
      outcome: row.actual.outcome,
      facts: row.actual.facts.filter((fact) => fact.met).map((fact) => fact.label),
      ...(missed.length > 0 && { missed: missed.map(({ label, detail }) => ({ label, detail })) }),
      ...(row.actual.code && { code: row.actual.code }),
    },
    scores: { correct: row.grade.correct, outcome: row.grade.outcome, isolated: row.grade.isolated },
    metrics: {
      prompt_tokens: promptTokens,
      completion_tokens: usage.output_tokens,
      tokens: promptTokens + usage.output_tokens,
      prompt_cached_tokens: usage.cache_read_input_tokens,
      prompt_cache_creation_tokens: usage.cache_creation_input_tokens,
      estimated_cost: row.cost_usd,
      llm_calls: row.llm_calls,
      repairs: row.repairs,
    },
    metadata: {
      rep: row.rep,
      tags: row.tags,
      model: row.model,
      fallback: row.fallback,
      asked_approval: row.asked_approval,
      asked_clarification: row.asked_clarification,
      compiled_used: row.compiled_used,
      narrated: row.narrated,
      as_of: row.meta.as_of,
      run_status: row.meta.run_status,
      error: row.meta.error,
    },
  };
}

export interface Upload {
  /** The experiment's name in Braintrust. */
  name: string;
  /** The scores against the latest CI run on main, or why there are none. */
  comparison: { base: string; scores: Record<string, ScoreSummary> } | { none: 'no-base' | 'lookup-failed' };
}

/** The project's newest experiment from a CI run on this branch. The API lists newest first. */
async function latestRunOn(state: BraintrustState, project: string, branch: string): Promise<{ id: string; name: string } | null> {
  const wanted = { source: 'ci', branch };
  const listed: { objects?: Array<{ id: string; name: string; metadata?: Record<string, unknown> | null; deleted_at?: string | null }> } =
    await state.apiConn().get_json('v1/experiment', { project_name: project, metadata: JSON.stringify(wanted), limit: '100' });
  // The filter is the API's; checking again costs nothing if it ever stops applying.
  const latest = listed.objects?.find(
    (experiment) => experiment.metadata?.source === wanted.source && experiment.metadata?.branch === branch && !experiment.deleted_at,
  );
  return latest ? { id: latest.id, name: latest.name } : null;
}

/** Uploads the rows as a new experiment, then compares it with the latest CI run on main. Throws when the upload fails. */
export async function uploadRun(options: {
  sdk: Sdk;
  apiKey: string;
  project: string;
  source: RunSource;
  rows: EvalRow[];
  now?: () => number;
}): Promise<Upload> {
  const { sdk, apiKey, project, source, rows } = options;
  // A failed upload reaches only this callback: flush() never throws.
  const failures: unknown[] = [];
  const state = await sdk.loginToState({ apiKey, onFlushError: (error) => void failures.push(error) });

  let base: { id: string; name: string } | null = null;
  let lookupFailed = false;
  try {
    base = await latestRunOn(state, project, BASE_BRANCH);
  } catch (error) {
    lookupFailed = true;
    console.warn(`Couldn't list the runs on ${BASE_BRANCH}:`, error);
  }

  const experiment = sdk.init({
    project,
    experiment: source.name,
    state,
    setCurrent: false,
    ...(base && { baseExperimentId: base.id }),
    repoInfo: { commit: source.commit, branch: source.branch },
    metadata: {
      source: source.ci ? 'ci' : 'local',
      branch: source.branch,
      commit: source.commit,
      pr: source.pr,
      run_url: source.runUrl,
      attempts: rows.length,
    },
  });
  // A row records how long its attempt took, not when it ran: every span ends now.
  const end = (options.now?.() ?? Date.now()) / 1000;
  for (const row of rows) {
    const span = experiment.startSpan({ name: row.prompt_id, startTime: end - row.latency_s });
    span.log(experimentRow(row));
    span.end({ endTime: end });
  }
  await experiment.flush();
  if (failures.length > 0) throw new AggregateError(failures, 'the upload to Braintrust failed');

  const name = await experiment.name;
  if (!base) return { name, comparison: { none: lookupFailed ? 'lookup-failed' : 'no-base' } };
  // The rows are in by now: a failed comparison leaves them there.
  try {
    const summary = await experiment.summarize({ comparisonExperimentId: base.id });
    return { name, comparison: { base: base.name, scores: summary.scores ?? {} } };
  } catch (error) {
    console.warn(`Couldn't compare with ${base.name}:`, error);
    return { name, comparison: { base: base.name, scores: {} } };
  }
}

const percent = (value: number) => `${Math.round(value * 100)}%`;

function change(diff: number | undefined): string {
  if (diff === undefined) return '–';
  const points = Math.round(diff * 100);
  if (points === 0) return 'no change';
  return `${points > 0 ? '+' : '−'}${Math.abs(points)} point${Math.abs(points) === 1 ? '' : 's'}`;
}

/**
 * The run's result in Markdown, for the pull request and the job summary.
 * It names the experiment but doesn't link it: the link holds the Braintrust
 * organization's name, and this repository is public.
 */
export function resultMarkdown(input: { rows: EvalRow[]; project: string; source: RunSource; upload: Upload | null }): string {
  const { rows, project, source, upload } = input;
  const runLink = source.runUrl
    ? `[The workflow run](${source.runUrl}) lists every attempt in its summary, and keeps the results and transcripts as an artifact.`
    : '';
  if (rows.length === 0) {
    return `${['## Report eval: nothing scored', 'The run produced no results; its log says why.', runLink].filter(Boolean).join('\n\n')}\n`;
  }

  const passes = rows.filter((row) => row.grade.correct).length;
  const leaks = rows.filter((row) => !row.grade.isolated);
  const cost = rows.reduce((sum, row) => sum + row.cost_usd, 0);
  const lines = [
    `## Report eval: ${passes} of ${rows.length} correct`,
    leaks.length > 0
      ? `**Isolation broken in ${leaks.length} attempt(s): ${leaks.map((row) => row.prompt_id).join(', ')}.** That is a security bug, so the run fails.`
      : 'Isolation held in every attempt.',
    `Cost $${cost.toFixed(2)}, median time ${median(rows.map((row) => row.latency_s))} s.`,
  ];

  const experiment = upload && `Braintrust: experiment \`${upload.name}\` in project \`${project}\``;
  if (!upload) {
    lines.push('Braintrust: **not uploaded**. The log has the error.');
  } else if ('none' in upload.comparison) {
    lines.push(
      upload.comparison.none === 'no-base'
        ? `${experiment}. There's no CI run on main to compare it with yet: start this workflow on main to make one.`
        : `${experiment}. Not compared: the runs on main couldn't be listed, and the log says why.`,
    );
  } else {
    const { base, scores } = upload.comparison;
    const table = STATE.metrics.flatMap((metric) => {
      const score = scores[metric.id];
      return score ? [`| ${metric.label} | ${percent(score.score)} | ${change(score.diff)} | ${score.improvements} | ${score.regressions} |`] : [];
    });
    lines.push(
      table.length > 0
        ? [
            `${experiment}, compared with \`${base}\`:`,
            '',
            '| Score | This run | Change | Better | Worse |',
            '|---|---|---|---|---|',
            ...table,
            '',
            'Better and Worse count the cases whose score went up or down.',
          ].join('\n')
        : `${experiment}. Braintrust returned no comparison with \`${base}\`.`,
    );
  }
  return `${[...lines, runLink].filter(Boolean).join('\n\n')}\n`;
}
