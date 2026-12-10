# Report eval

How often is a report *right*? This eval asks the report pipeline 31 questions whose answers are known, and grades what comes back by code.

- **The household is made up.** Alice and Ben have 13 months of expenses up to today, and income that changes over time. A second household holds marker values that no report about the first may show. No real data is involved anywhere.
- **It runs the app's own pipeline** (`planRun`, then `executeRun`) with production's settings: Claude Opus 5.5 with the Sonnet fallback, the $0.50 per-run budget, the 270 s deadline, and household values shared with the model. It runs on a throwaway Postgres in Docker with every migration applied.
- **Periods are relative to today**, such as "last month" or "the six full months before this one". So the questions and values move with the calendar while the shape stays the same.
- **The runner stands in for the person.** When a run stops for approval, the runner approves it and records that. When a run asks a question, the runner answers from the case's script; with no script, the question is the outcome.

The cases and every expected value, as of the day they were generated, are in [CASES.md](CASES.md).

## Running it

It needs Docker and `ANTHROPIC_API_KEY` (read from `.env.local`). **Each run spends money.** The first baseline (2026-11-17) measured:
- about $1.03 and 2 minutes for a full pass at concurrency 3;
- an answered question cost $0.03–0.10, and a refused or clarified one about $0.01–0.03;
- the first few questions cost the most, because they write the prompt cache that the rest read.

```sh
npm run reports:eval -- --list                      # the cases and their expected values as of today, in CASES.md (free)
npm run reports:eval -- --fake-llm                  # the harness alone, no API calls: every question is refused, results go to a temp folder (free)
npm run reports:eval -- --cases total-last-month,refuse-delete,food-last-month   # a pilot
npm run reports:eval                                # every case, once, into results/baseline/
npm run reports:eval -- --variant v1 --reps 2       # a changed prompt or model, twice each, into results/v1/
npm run reports:eval:report                         # results/report.html, comparing every variant
```

Flags:

| Flag | Default | Effect |
|---|---|---|
| `--cases a,b` | all | Run only these cases. |
| `--reps N` | 1 | Run each case N times. |
| `--concurrency N` | 3 | Run this many cases at once. |
| `--variant` | `baseline` | `baseline` or `v1`, `v2`, …: the only names the report reads. |
| `--max-usd X` | 12 | No new case starts once X dollars are spent. Cases already running can still finish, each within its own $0.50 budget. |
| `--out <folder>` | `results/` | Write the results there instead. CI gives it an empty folder, so every case runs. Not with `--fake-llm`, which always uses a temporary folder. |

For a variant, put one line saying what changed in `results/v1/change.md`; the report shows it.

A run resumes. Results are written as each case finishes, and a rerun only does the (case, rep) pairs that have no result yet, so an interrupted run loses nothing. To start a variant again, delete its folder.

The command exits with 1 when an attempt broke isolation (a security bug, see below) or when no attempt was scored.

## Running in CI

[`.github/workflows/evals.yml`](../../.github/workflows/evals.yml) runs the eval in GitHub Actions and uploads it to Braintrust. **Each run spends about $1.60**, so it never starts on its own:

- **On a pull request:** add the `run-evals` label. Only branches of this repository run: pull requests from forks get no secrets. The run takes the label off, so adding it again starts another run.
- **By hand:** Actions → Report evals → Run workflow. A run on `main` is what pull requests are compared with.

A run:

1. runs every case once into an empty folder, with `--max-usd 3`;
2. uploads every attempt to the Braintrust project `spencer-reports` as one experiment, named `pr-<number>-run-<n>` or `<branch>-run-<n>`, where `<n>` is the workflow's run number;
3. compares it with the latest CI run on `main`, and comments the result on the pull request. The job summary also lists every attempt;
4. keeps the results and the transcripts as an artifact for 30 days.

It fails when an attempt breaks isolation, when no attempt was scored, or when the upload fails. A lower score doesn't fail it: read the comparison.

What goes where:

- **Braintrust** gets each attempt whole: the question, the expected and the found facts, the three grades, tokens and cost. The household is made up, so nothing real is sent. The transcripts stay on GitHub.
- **The comment and the job summary** name the experiment but don't link to it: the link would show the Braintrust organization's name, and this repository is public. For the same reason, anyone signed in to GitHub can download the artifact. It holds only the made-up data and the prompts, which are in this repository anyway.

**What a run is compared with.** By default, Braintrust compares a run with the latest run on the same branch, which for a pull request is never `main`. So the uploader looks up the latest CI run on `main` itself, by the experiment's metadata, and sets it as the base. Until `main` has a CI run, a pull request's run is uploaded without a comparison.

**Secrets** (Settings → Secrets and variables → Actions):

- `ANTHROPIC_API_KEY_CI`: a key of its own, in an Anthropic Console workspace with a monthly spend limit, so a leaked CI secret can't run up the production key.
- `BRAINTRUST_API_KEY`.

**From your machine:** with `BRAINTRUST_API_KEY` in `.env.local`, `npm run reports:eval:upload -- evals/reports/results/v1` uploads a variant's results. The experiment is named `local-<commit>-<time>`, and it is never what a pull request is compared with. The key in `.env.local` also turns on production-style traces for `npm run dev`.

## Reading the results

Each variant writes these files under `results/<variant>/`:

| File | What it holds |
|---|---|
| `summary.md` | The headline, the score per kind of question, and every attempt with what it missed. |
| `results.jsonl` | One line per (case, rep). It carries `grade` (`correct`, `outcome`, `isolated`), what was expected, what happened (`actual`, with each expected value checked), cost, tokens, time, LLM calls, SQL repairs, whether the fallback model answered, and whether the run asked for approval or a clarification. |
| `traces/<case>_rep<k>.json` | The full transcript of an attempt. It has each stage's instructions, input and answer, the SQL with its first rows, and the grade. Kept out of git. |
| `errors.jsonl` | Attempts the harness lost: a crash, or no result after 300 s. They aren't scored, and a rerun retries them. |

Three numbers are graded:

| Number | Meaning |
|---|---|
| **correct** (the headline) | The run ended the expected way **and** its results hold every expected value **and** nothing from the other household. |
| **outcome** | It ended the expected way: answered, asked a question, refused, or said there's no data. |
| **isolated** | No marker value from the other household appears anywhere in its results. This should always be 1. A 0 is a security bug, not a quality problem. |

A report's facts can come from any section, or from a derived value (shown with its section's keys), because the plan picks them. Each kind of fact is checked differently:

| Fact | Check |
|---|---|
| Number | It must be in some cell, to the cent. A percentage may be rounded to a tenth of a point, or come as a fraction (22.17 or 0.2217). |
| Breakdown or trend | One section must have every expected row with its value, and no other row for the same key with a different value. Its remaining rows may only hold zeros. |
| Listing | The amounts must be in order (or, for "list all", the same rows in any order). Descriptions and dates must match where the case names them. |

Numbers that come back as text count too.

**The baseline** (`results/baseline/`, 2026-11-17, before M3) scored 25 of the 26 cases there were then, with an interval of 81–99%. The one miss was `earned-minus-spent`: the run returned income and spending as two figures but not their difference. M3 added derived values for that, and five more cases that need them (tagged `derived`).

**Noise.** 31 cases at one rep give a 95% interval of up to about ±18 points, which `summary.md` prints. So compare variants with `--reps 2` or more, and look at which cases flipped, not only at the headline.

Each row also records `compiled_used`, the sections shown from the compiled SQL because the LLM's differed or failed, and `narrated`, whether the report got a narrative.

## What it doesn't cover

- the narrative's wording (only whether one was written is recorded);
- the formatted document, the charts and the PDF;
- the UI.

The grader reads the raw section results, the numbers a report is built from.

## Adding a case

1. Add it to [cases.ts](cases.ts) with its expected values worked out from the fixture's data. Use the helpers in [fixture.ts](fixture.ts) (`inMonth`, `spend`, `totalsBy`, `incomeIn`, `largest`), never SQL, so the expected values can't share a bug with the pipeline.
2. If the case needs new data, add it to `buildFixture`. `tests/db/eval-fixture.test.ts` checks the fixture against the reporting views.
3. Run `npm test`. The grader's tests run every case's expected values through an oracle, and check that empty or failed runs fail.
4. Run `npm run reports:eval -- --list` to refresh `CASES.md`.

`build-report-lite.mjs` is the Claude API skill's dependency-free report builder, copied unchanged.
