/**
 * spencer's settings for the report engine (docs/report-engine-spec.md §9).
 * Secrets are not here: they come from the environment (lib/reports/env.ts).
 */
export const reportsConfig = {
  /** The semantic model and what it's introspected from (stage 0). */
  model: {
    path: 'supabase/reporting/semantic-model.json',
    schemas: ['reporting'],
    role: 'reports_reader',
    /** SECURITY DEFINER by design: it verifies the signed scope (migration 0008). */
    trustedFunctions: ['reporting.scope_group_id'],
  },
  /** The signed household scope (migration 0008). */
  scope: {
    setting: 'reports.scope',
    verifySql: 'select reporting.scope_group_id()::text as tenant_id',
  },
  /** Spend and abuse limits (spec §5.7). */
  limits: {
    /** LLM spend per run, across its requests. */
    runUsd: 0.5,
    /** LLM spend over the last 24 hours, all households together: they share the API key. */
    dailyUsd: 5,
    /** Reports a household can start in a day, and also a person, if they change household (migration 0021). */
    reportsPerDay: 5,
  },
  /** Spencer shows the household's category, bucket and member names to the LLM (decided 2026-11-16). */
  shareValues: true,
  /** How often the report page polls a run that is working without a stream. */
  pollMs: 2000,
  /**
   * Braintrust, used only where BRAINTRUST_API_KEY is set. Production report
   * runs send it traces, metadata and metrics only (lib/reports/tracing.ts,
   * decided 2026-12-09), and each CI eval run becomes one of its experiments
   * (evals/reports/README.md, "Running in CI").
   */
  braintrust: {
    /** The project for both; the SDK creates it on first use. */
    project: 'spencer-reports',
  },
} as const;
