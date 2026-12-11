import 'server-only';

import type { Logger, Span } from 'braintrust';
import type { LlmCallRecord, RunState } from 'report-engine';

import { reportsConfig } from '@/reports.config';

/**
 * Production traces of report runs, in Braintrust, sent only when
 * BRAINTRUST_API_KEY is set. Each piece of work on a run is one trace: a
 * `report.run` span with how the run ended, and an `llm` span for every model
 * request, built from the engine's LlmCallRecord.
 *
 * Metadata and metrics only (decided 2026-12-09): models, stages, tokens, cost,
 * timings, error codes and the run's id. No question, prompt, SQL or result
 * row is sent, so a trace never holds the household's names or amounts. The
 * Anthropic client isn't wrapped: that is what would send prompts.
 *
 * Tracing never fails a run: every error in it is caught and logged. The SDK
 * is loaded only when tracing is on, and a failure to load it turns tracing off.
 */

const warn = (what: string, error: unknown) => console.warn(`report tracing: ${what}:`, error);

/** The logger, made on first use; null when tracing is off. */
let tracer: Promise<Logger | null> | undefined;

function getTracer(): Promise<Logger | null> {
  tracer ??= (async () => {
    const apiKey = process.env.BRAINTRUST_API_KEY?.trim();
    if (!apiKey) return null;
    try {
      const { BraintrustState, initLogger } = await import('braintrust');
      // The SDK reports a failed upload, such as a rejected key, only to a
      // callback that the uploading state was built with; initLogger ignores
      // its own onFlushError.
      const state = new BraintrustState({ apiKey, onFlushError: (error) => warn('an upload failed', error) });
      return initLogger({ projectName: reportsConfig.braintrust.project, apiKey, state });
    } catch (error) {
      warn('off, the Braintrust SDK failed to start', error);
      return null;
    }
  })();
  return tracer;
}

/** Runs the work, and returns null instead of throwing. */
function guarded<T>(work: () => T): T | null {
  try {
    return work();
  } catch (error) {
    warn('a span was dropped', error);
    return null;
  }
}

/** Adds one model request to the run's trace. Pass it every LlmCallRecord. */
export type TraceLlmCall = (call: LlmCallRecord) => void;

const untraced: TraceLlmCall = () => {};

/**
 * Runs one piece of work on a run (planning, execution, or both) inside the
 * run's trace, and closes the trace with the state the work ended in.
 */
export async function traceRun(runId: string, work: (traceLlmCall: TraceLlmCall) => Promise<RunState>): Promise<RunState> {
  const logger = await getTracer();
  const run = logger && guarded(() => openRunSpan(logger, runId));
  if (!run) return work(untraced);
  let final: RunState | undefined;
  try {
    final = await work((call) => guarded(() => logLlmCall(run, call)));
    return final;
  } finally {
    guarded(() => closeRunSpan(run, final));
  }
}

/**
 * Uploads what was traced. Await it last in after(), once any stream has
 * closed: the function may end as soon as after()'s work is done.
 */
export async function flushTraces(): Promise<void> {
  const logger = await tracer;
  if (!logger) return;
  try {
    await logger.flush();
  } catch (error) {
    warn('the upload failed', error);
  }
}

function openRunSpan(logger: Logger, runId: string): Span {
  const span = logger.startSpan({ name: 'report.run', type: 'task' });
  // Null outside Vercel, so a trace from a local run can't pass for production.
  span.log({ metadata: { run_id: runId, vercel_env: process.env.VERCEL_ENV ?? null } });
  return span;
}

function closeRunSpan(span: Span, final: RunState | undefined): void {
  if (final) {
    span.log({
      metadata: {
        status: final.status,
        stage: final.stage,
        // The code and stage only: a failure's message and details may quote the question or the SQL.
        ...(final.error ? { error_code: final.error.code, error_stage: final.error.stage } : {}),
      },
    });
  } else {
    span.log({ error: 'The work on the run threw before it ended.' });
  }
  span.end();
}

/** The record comes as the attempt ends, so the attempt began its latency ago. */
function logLlmCall(run: Span, call: LlmCallRecord): void {
  const end = Date.now() / 1000;
  const { usage } = call;
  const cacheWrite = usage.cacheWrite5mTokens + usage.cacheWrite1hTokens;
  // Braintrust's prompt_tokens counts every input token, read from the cache or written to it too.
  const promptTokens = usage.inputTokens + usage.cacheReadTokens + cacheWrite;
  const span = run.startSpan({ name: call.stage, type: 'llm', startTime: end - call.latencyMs / 1000 });
  span.log({
    metadata: {
      provider: call.provider,
      // Braintrust reads the model from here.
      model: call.modelServed ?? call.modelRequested,
      model_requested: call.modelRequested,
      stage: call.stage,
      attempt: call.attempt,
      effort: call.effort,
      fallback_reason: call.fallbackReason,
      stop_reason: call.stopReason,
      request_id: call.requestId,
    },
    metrics: {
      prompt_tokens: promptTokens,
      completion_tokens: usage.outputTokens,
      tokens: promptTokens + usage.outputTokens,
      prompt_cached_tokens: usage.cacheReadTokens,
      prompt_cache_creation_tokens: cacheWrite,
      // The engine's own price, so Braintrust doesn't estimate one.
      estimated_cost: call.costUsd,
      ...(call.ttftMs === null ? {} : { time_to_first_token: call.ttftMs / 1000 }),
    },
    ...(call.errorClass ? { error: call.errorClass } : {}),
  });
  span.end({ endTime: end });
}
