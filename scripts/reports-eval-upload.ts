/**
 * Uploads a report eval run to Braintrust as an experiment, compared with the
 * latest run on main (evals/reports/README.md, "Running in CI").
 *
 *   npm run reports:eval:upload -- <run folder> [--markdown <file>]
 *
 * The run folder is the one that holds results.jsonl: a variant's folder such
 * as evals/reports/results/v1, or in CI the eval's --out folder plus
 * /baseline. It needs BRAINTRUST_API_KEY, read from .env.local. The Markdown
 * it prints also goes to --markdown and, in GitHub Actions, to the job summary.
 *
 * It exits 1 when the folder holds no results or the upload failed, and 2
 * without a key.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import * as braintrust from 'braintrust';

import { resultMarkdown, runSource, uploadRun, type Upload } from '../evals/reports/braintrust';
import { readLines, type EvalRow } from '../evals/reports/runner';
import { reportsConfig } from '../reports.config';

function parse(argv: string[]) {
  const [folder, ...rest] = argv;
  if (!folder || folder.startsWith('--')) throw new Error('usage: npm run reports:eval:upload -- <run folder> [--markdown <file>]');
  let markdown: string | undefined;
  for (let index = 0; index < rest.length; index += 1) {
    const value = rest[index + 1];
    if (rest[index] !== '--markdown' || !value || value.startsWith('--')) throw new Error(`unexpected argument: ${rest[index]}`);
    markdown = value;
    index += 1;
  }
  return { folder: path.resolve(folder), markdown };
}

function git(...args: string[]): string | null {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null;
  } catch {
    return null;
  }
}

async function main(): Promise<number> {
  const options = parse(process.argv.slice(2));
  const apiKey = process.env.BRAINTRUST_API_KEY?.trim();
  if (!apiKey) {
    console.error('BRAINTRUST_API_KEY is not set (run it through npm run reports:eval:upload, which reads .env.local).');
    return 2;
  }
  const resultsFile = path.join(options.folder, 'results.jsonl');
  const rows = readLines<EvalRow>(resultsFile);
  const source = runSource(process.env, { branch: git('rev-parse', '--abbrev-ref', 'HEAD') ?? 'unknown', commit: git('rev-parse', 'HEAD') }, new Date());
  const { project } = reportsConfig.braintrust;

  let upload: Upload | null = null;
  if (rows.length === 0) {
    console.error(`No results in ${resultsFile}.`);
  } else {
    try {
      upload = await uploadRun({ sdk: braintrust, apiKey, project, source, rows });
      console.log(`Uploaded ${rows.length} attempt(s) to Braintrust: experiment ${upload.name} in project ${project}.`);
    } catch (error) {
      console.error('The upload to Braintrust failed:', error);
    }
  }

  const markdown = resultMarkdown({ rows, project, source, upload });
  console.log(`\n${markdown}`);
  if (options.markdown) writeFileSync(options.markdown, markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    // The eval's own summary, without its title: every attempt, and what each one missed.
    const summaryFile = path.join(options.folder, 'summary.md');
    const attempts = existsSync(summaryFile) ? `\n### Every attempt\n\n${readFileSync(summaryFile, 'utf8').replace(/^# .*\n+/, '')}` : '';
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}${attempts}`);
  }
  return upload ? 0 : 1;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
