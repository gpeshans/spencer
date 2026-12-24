# report-engine

Conversational, read-only reports over Postgres and Supabase. A request in plain language becomes a plan, then SQL that is checked and run under the requesting user's own data permissions, then a report rendered for a UI or as a PDF.

This is the working copy inside spencer. It is meant to be published as `querybrief` under Apache-2.0. The design is in [`docs/report-engine-spec.md`](../../docs/report-engine-spec.md).

## Rules for this package

- **Standalone.** Nothing here imports spencer code (`@/…`); a lint rule enforces it. Spencer depends on the engine, never the other way round, so the package can move to its own repo unchanged.
- **Tests.** `npm test` here runs the unit tests. Spencer's `npm test` also runs the database tests in `tests/db/` against a throwaway local Postgres (Docker).

## What's here so far (M0)

- `core/run-status.ts`: the run lifecycle. It must match the `report_runs.status` check constraint (spencer migration 0008).
- `supabase/signed-scope.ts`: signs the `reports.scope` value that the database function `reporting.scope_group_id()` verifies.
- `sql-guard/` (M1a): checks LLM-written SQL with the real Postgres 17 parser (`libpg-query`) before it runs.
  - **Allowed:** exactly one `SELECT`, reading only allow-listed, schema-qualified relations or CTEs in scope, and using only allow-listed functions, types and operators.
  - **Rejected:** any parse-tree node type not on the allow-list, plus over-complex queries.
  - **Output:** the original text, a structural fingerprint, and issues that name the valid alternatives.
- `pg/` (M1b): the executor (`createPgExecutor`). It runs guard-approved SQL for one report:
  - **TLS:** it refuses a URL that could reach a remote server in plain text (`tlsProblem` says why). Unless the connection stays on this machine, the URL must say `sslmode=require`, `verify-ca` or `verify-full`.
  - **Server verification:** given `ca`, a remote server's certificate must chain to one of those roots and name its host (`trustedSsl`, libpq's verify-full). `SUPABASE_ROOT_CA_2021` is the root that Supabase's poolers chain to.
  - **Envelope:** one `REPEATABLE READ READ ONLY` transaction that always rolls back, under `SET LOCAL ROLE`, with limits and the guard's session settings (`search_path = pg_catalog`, `standard_conforming_strings = on`).
  - **Scope:** the signed scope is set, then verified.
  - **Per query:** a savepoint, an `EXPLAIN` cost gate, a protocol-level row cap, a byte cap, and a tripwire that aborts and discards everything if the session changes.
  - **Errors:** structured, and data errors never echo row values.
  - **Values:** typed by column. Dates and timestamps stay as server text; numerics become numbers only when exact.
- `semantic/` (M1c): the semantic model, stage 0.
  - **`introspect`** reads what the reporting role can see in the reporting schemas. It also flags every way a query could read past RLS: views without `security_invoker`, materialized views, foreign tables, tables without RLS, owner-rights views or unprotected tables behind the views, and untrusted `SECURITY DEFINER` functions.
  - **`buildSemanticModel`** regenerates the relations and `schemaHash`, keeps the curated sections (metrics, dimensions, column units, synonyms, examples, suggested reports), and checks them with `sql-guard`.
  - **Units:** every metric has one (currency, count, percent in points, or number). `columnUnits` gives plain number columns theirs, e.g. an expense's amount is currency, so a listing shows it as money.
  - **`checkFreshness`** detects a stale model.
- `llm/` (M2a): the LLM layer. `LlmProvider.generate()` returns a validated answer or a typed failure, plus a record of every attempt.
  - **Anthropic adapter** (`createAnthropicProvider`), on the official SDK:
    - Claude Opus 5.5 with adaptive thinking and the effort set per stage.
    - Structured output, validated again with zod, because the API can't enforce lengths or numeric ranges.
    - A cached prefix, and Anthropic's server-side refusal fallback.
  - **Retries and fallback:**
    - The SDK retries transient errors.
    - A truncated, empty or invalid answer gets one more try.
    - After that, the step moves on to Claude Sonnet 5.5.
    - Refusals and other 4xx errors end the call.
  - **Records:** each attempt carries tokens (cache reads and writes included), cost from a price table, latency, stop reason, request ID, error class and fallback reason. They are shaped for `report_llm_calls`.
  - **Budgets:** a `SpendGuard` is asked before every attempt. `createRunBudget` gives the per-run limit; `allGuards` combines it with a daily one.
  - **Hooks:** the guard and `onCall` belong to the provider, so create one provider per run when they are run-scoped. That is cheap: the SDK client is light and `fetch` pools connections.
- `plan/` (M2b): what a request or a plan may name, and the structured query.
  - **`buildVocabulary`** takes the names from the semantic model: metrics and dimensions per view, the date that periods and grain apply to, and the columns a listing may show (identifiers are left out).
  - **The structured query** has two shapes: `aggregate` (metrics by dimensions and a time grain) and `rows` (a listing).
    - The LLM writes it as one flat object, **`queryDraftSchema`**. Every name in it is a schema enum, so the API lets the LLM choose only names that exist.
    - **`toStructuredQuery`** then checks that the names fit the view. The API allows at most 16 union-typed fields per request, and a union of one variant per view would grow with every view.
    - `checkQuery` checks what the schema can't express.
- `prompt/` (M2b): `cachePrefix` (the rules, then the fenced semantic model) and `fence`.
  - A fence ends in a boundary that the text's author can't know.
  - The boundary is random per call, except in the cached prefix, which must stay byte-identical: there it is the hash of the fenced text.
- `stages/` (M2b): stage 1.
  - **`valueQueries` / `readValues`** read each dimension's values in the household's data, e.g. its category names. They use code-built SQL that passes sql-guard, through the executor.
  - **`intentRequest`** asks the LLM for an Intent at low effort.
  - **`checkIntent`** then decides what happens next:
    - It refuses writes and out-of-scope questions.
    - It asks a clarifying question for open choices, unknown values (offering the nearest matches) or dimensions that don't fit the figure.
    - Otherwise it returns the intent with values spelled the way the household spells them.
  - **Stage 2, `feasibilityQueries` / `judgeFeasibility`:** code-built coverage probes for each view the request needs: the first and last date, and the rows in the period and in the comparison period.
    - **`partial`:** data starts inside the period, the comparison period is empty, or one of two views has no data.
    - **`no`:** there is no data in the period, or the semantic model is stale. The answer offers the range that does have data.
  - **Stage 3, `planRequest` / `checkPlan`:** the LLM returns a ReportPlan at high effort.
    - **Contents:** sections, each with a display and a structured query; derived values (share of total, change, difference, ratio); and cross-checks (a breakdown sums to its total).
    - **Checks:** ids, every query, whether each display fits its query (a line needs a grain, a pie shows one metric), derived values and cross-checks. Filter values are spelled the way the household spells them.
  - **`planHash`** is the sha256 of the plan's canonical JSON. An approval refers to it.
  - **`estimateRemainingCost`** gives a rough cost for the rest of the run.
  - **`approvalReasons`** decides whether the run pauses: flags from stages 1 and 2, more than 4 sections, or a cost above the budget left.
- `pipeline/planning.ts` (M2b): the planning half of a run. The engine keeps no state of its own.
  - **`planRun`** takes a run that is `received` (or answered) through stages 1–3. It ends in `needs_clarification`, `awaiting_approval`, `executing` or `failed`.
    - It saves the state after every change and adds up tokens, cost and time per stage.
    - An LLM answer that fails its checks gets one more try, with the problems listed.
  - **`answerClarification`, `approvePlan`, `rejectRun` and `expireRun`** make the explicit moves. `approvePlan` goes by plan hash and only before the approval expires.
- `stages/sql.ts` (M2c): stages 4 and 5.
  - **`sqlRequest`:** one LLM call at high effort writes a SELECT for every section.
    - The schema is the same for every plan, so it compiles once and its prefix stays cacheable.
    - The instructions list the guard's own function allow-list.
    - They ask for every plan value as a `$n` parameter, and for output columns named after the plan's fields (dimensions, the time dimension for a grain, then metrics).
  - **`checkSql`:** checks before anything runs: sql-guard; parameters (all used, and no plan value written in as a literal); and the output columns' names and types.
  - **`checkOutcome`:** after a query runs, flags an error, or columns other than the ones declared.
  - **`repairRequest`:** covers only the failing sections, each with its SQL, the exact problems and the columns of its view.
- `stages/compile.ts` (M3): **`compileQuery`** turns a section's structured query into SQL.
  - Its output columns are the ones stage 4 must use, so its rows line up with the LLM's.
  - Every identifier is quoted, every value is a parameter, and each metric is its semantic-model expression.
  - It goes through `checkSql` and `checkOutcome` like any other SQL.
- `pipeline/compare.ts` (M3): **`compareResults`** sets two results side by side, in any row order. Numbers may differ by half a cent, and a missing sum counts as nothing.
- `pipeline/execution.ts` (M2c, M3): **`executeRun`** takes an approved run through stages 4–8.
  - **Running the SQL:** it writes the SQL, checks it, and runs the valid queries, the LLM's beside the compiled ones, together in one read-only transaction.
  - **Repairs:** up to two rounds of what the LLM got wrong, one call each. After a repair everything runs again, so the results share one snapshot.
  - **The compiled cross-check:** each section's rows are set against its compiled rows. When they differ, the compiled rows are shown and the difference is logged. When the LLM's SQL still fails after the repairs, the compiled rows stand in. Each section records its `source` and its `check`: match, mismatch, fallback, unavailable, or none.
  - **Stage 7, `stages/derive.ts`:** `computeDerived` works out the plan's derived values (share of total, change, difference, ratio) from the rows shown, and `runCrossChecks` checks that breakdowns add up to their totals.
  - **Stage 8, `stages/narrative.ts`:** `writeNarrative` asks for a headline and up to four insights, at medium effort.
    - The text cites figures only by reference, `{v3}`, and code puts the value in. A digit it writes itself is rejected (a year excepted), and so is a link.
    - A failing text gets one retry, then its failing sentences are dropped.
    - A run without a narrative still succeeds.
  - **The ending:** the run ends `succeeded`, `partial` (some sections failed, none essential) or `failed`.
  - **Logging:** every SQL version, compiled ones included, goes to `recordQuery` with its cross-check; spencer stores them in `report_queries`.
- `pipeline/state.ts`: `RunState`, shared by planning and execution, with `results` per section, then `derived`, `checks` and `narrative`. `pipeline/tracker.ts` holds their shared bookkeeping: checked transitions, saves, usage and stage times.
- `report/`: the report a finished run shows (spec §8). It's safe in a browser (`report-engine/report`): no database, LLM or SQL parser.
  - **`buildReport(run, vocabulary, { currency, styles, palette })`** returns a `ReportDocument` (v2), with sections that are figures, a chart with its table, a table, text, empty or failed.
    - Each column's format comes from the semantic model: units, `columnUnits`, or a grain.
    - Derived values sit beside their section's rows, as one more column or figure.
    - It carries the period, the assumptions and the narrative.
    - Each section says how far it is checked: verified, unverified or truncated.
    - It keeps one sentence per section on how its numbers were computed, and nothing else of it (no SQL, cost or repairs).
  - **`chartFor`** turns a section into a chart spec: sideways bars for names, upright bars or lines over time, pies.
    - Splits stack only when the metric adds up.
    - Shapes that wouldn't read well stay tables.
    - Colours come from the consumer's `styles` (hex only), else from its `palette` or the engine's own.
  - **`formatValue`** shows a value in its column's format and a locale: money in the currency, months by name, and so on. `formatPeriod` and `formatNarrative` build on it. To write money the way the rest of your app does, pass a `formatMoney`.
- `pdf/`: the report as a PDF (`report-engine/pdf`, server-only), with @react-pdf/renderer.
  - **`renderReportPdf(document, { locale, formatMoney, asOf, brand, logo, colors, fonts })`** returns the file.
    - The page is A4, in the consumer's TTF fonts, or Helvetica without them.
    - The consumer's `brand` and `logo` (filled SVG paths) head the first page. Its `colors` replace the neutral greys, all or some.
    - Figures, charts and tables come from the same document as the app's page.
    - Every page carries a footer with page numbers.
    - The first page says that an AI wrote the report, and the file's keywords say `AI-generated`. An app that shows the report itself should show `AI_NOTE` from `report-engine/report` too.
  - **Nothing is fetched while rendering:** no images, no remote fonts, no links.

## License

Apache License 2.0; see [LICENSE](LICENSE).
