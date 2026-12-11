import { newRun, type LlmCallRecord, type RunState } from 'report-engine';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';

/**
 * Runs the tracing module against a fake Braintrust SDK that keeps every span
 * it is given. The module keeps its logger, so each test loads it afresh.
 */

type Logged = Record<string, unknown>;

interface FakeSpan {
  args: Logged;
  logs: Logged[];
  ends: Logged[];
}

function fakeSdk() {
  const spans: FakeSpan[] = [];
  const span = (args: Logged) => {
    const record: FakeSpan = { args, logs: [], ends: [] };
    spans.push(record);
    return {
      log: (event: Logged) => void record.logs.push(event),
      startSpan: (child: Logged) => span(child),
      end: (end: Logged = {}) => record.ends.push(end),
    };
  };
  const logger = { startSpan: vi.fn(span), flush: vi.fn(async () => {}) };
  /** What each state was built with: the real one sends upload errors to its onFlushError. */
  const states: Array<{ options: Logged }> = [];
  class BraintrustState {
    constructor(readonly options: Logged) {
      states.push(this);
    }
  }
  return { spans, span, logger, states, BraintrustState, initLogger: vi.fn<(options: Logged) => typeof logger>(() => logger) };
}

let sdk: ReturnType<typeof fakeSdk>;
let warn: MockInstance<typeof console.warn>;

beforeEach(() => {
  sdk = fakeSdk();
  vi.resetModules();
  vi.doMock('braintrust', () => ({ BraintrustState: sdk.BraintrustState, initLogger: sdk.initLogger }));
  vi.stubEnv('BRAINTRUST_API_KEY', ' bt-test-key\n');
  vi.stubEnv('VERCEL_ENV', 'production');
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.doUnmock('braintrust');
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const tracing = () => import('./tracing');

const RUN_ID = '3f0c7a52-6b1e-4d2a-9c8e-1b2a3c4d5e6f';
const QUESTION = 'What did Ada spend at the bakery in March?';
const SQL = 'select sum(amount) from reporting.spending';
const AMOUNT = '1234.56';

const succeeded: RunState = { ...newRun(RUN_ID, QUESTION), status: 'succeeded', stage: 'narrating' };
const failed: RunState = {
  ...newRun(RUN_ID, QUESTION),
  status: 'failed',
  stage: 'executing',
  error: { stage: 'executing', code: 'database', message: `${SQL} failed at ${AMOUNT}`, details: [SQL, QUESTION] },
};

const CALL: LlmCallRecord = {
  stage: 'plan',
  attempt: 1,
  provider: 'anthropic',
  modelRequested: 'claude-opus-5-5',
  modelServed: 'claude-opus-5-5',
  fallbackReason: null,
  effort: 'high',
  usage: { inputTokens: 120, outputTokens: 800, cacheReadTokens: 9000, cacheWrite5mTokens: 400, cacheWrite1hTokens: 30 },
  costUsd: 0.0421,
  latencyMs: 6500,
  ttftMs: 1200,
  stopReason: 'end_turn',
  requestId: 'req_011',
  errorClass: null,
};
const FAILED_CALL: LlmCallRecord = {
  ...CALL,
  stage: 'sql',
  attempt: 2,
  modelRequested: 'claude-sonnet-5-5',
  modelServed: null,
  fallbackReason: 'fallback:overloaded',
  usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWrite5mTokens: 0, cacheWrite1hTokens: 0 },
  costUsd: 0,
  latencyMs: 250,
  ttftMs: null,
  stopReason: null,
  requestId: null,
  errorClass: 'overloaded',
};

describe('traceRun', () => {
  it('sends nothing, and never loads the SDK, without BRAINTRUST_API_KEY', async () => {
    vi.stubEnv('BRAINTRUST_API_KEY', '  ');
    const { flushTraces, traceRun } = await tracing();
    const result = await traceRun(RUN_ID, async (traceLlmCall) => {
      traceLlmCall(CALL);
      return succeeded;
    });
    await flushTraces();
    expect(result).toBe(succeeded);
    expect(sdk.initLogger).not.toHaveBeenCalled();
    expect(sdk.spans).toEqual([]);
  });

  it('traces the run, closed with how it ended, in the configured project', async () => {
    const { traceRun } = await tracing();
    await traceRun(RUN_ID, async () => succeeded);
    await traceRun(RUN_ID, async () => failed);

    expect(sdk.initLogger).toHaveBeenCalledOnce();
    expect(sdk.states).toHaveLength(1);
    expect(sdk.initLogger).toHaveBeenCalledWith({ projectName: 'spencer-reports', apiKey: 'bt-test-key', state: sdk.states[0] });
    const [first, second] = sdk.spans;
    expect(first).toEqual({
      args: { name: 'report.run', type: 'task' },
      logs: [{ metadata: { run_id: RUN_ID, vercel_env: 'production' } }, { metadata: { status: 'succeeded', stage: 'narrating' } }],
      ends: [{}],
    });
    expect(second.logs[1]).toEqual({
      metadata: { status: 'failed', stage: 'executing', error_code: 'database', error_stage: 'executing' },
    });
  });

  it('adds every model request as an llm span, as metadata and metrics', async () => {
    const now = Date.UTC(2026, 11, 9, 10);
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const { traceRun } = await tracing();
    await traceRun(RUN_ID, async (traceLlmCall) => {
      traceLlmCall(CALL);
      traceLlmCall(FAILED_CALL);
      return succeeded;
    });

    const [, plan, sql] = sdk.spans;
    const end = now / 1000;
    expect(plan).toEqual({
      args: { name: 'plan', type: 'llm', startTime: end - 6.5 },
      logs: [
        {
          metadata: {
            provider: 'anthropic',
            model: 'claude-opus-5-5',
            model_requested: 'claude-opus-5-5',
            stage: 'plan',
            attempt: 1,
            effort: 'high',
            fallback_reason: null,
            stop_reason: 'end_turn',
            request_id: 'req_011',
          },
          metrics: {
            prompt_tokens: 120 + 9000 + 400 + 30,
            completion_tokens: 800,
            tokens: 120 + 9000 + 400 + 30 + 800,
            prompt_cached_tokens: 9000,
            prompt_cache_creation_tokens: 430,
            estimated_cost: 0.0421,
            time_to_first_token: 1.2,
          },
        },
      ],
      ends: [{ endTime: end }],
    });
    // No answer came back: the requested model stands in, and the span is an error.
    expect(sql.args).toEqual({ name: 'sql', type: 'llm', startTime: end - 0.25 });
    expect(sql.logs[0]).toMatchObject({ metadata: { model: 'claude-sonnet-5-5', fallback_reason: 'fallback:overloaded' }, error: 'overloaded' });
    expect(sql.logs[0].metrics).not.toHaveProperty('time_to_first_token');
  });

  it('never sends the question, a prompt, the SQL or a figure', async () => {
    const { traceRun } = await tracing();
    await traceRun(RUN_ID, async (traceLlmCall) => {
      traceLlmCall(CALL);
      traceLlmCall(FAILED_CALL);
      return failed;
    });

    const events = sdk.spans.flatMap((span) => [span.args, ...span.logs]);
    for (const event of events) {
      for (const field of ['input', 'output', 'expected']) expect(event).not.toHaveProperty(field);
    }
    const sent = JSON.stringify(events);
    for (const secret of [QUESTION, SQL, AMOUNT]) expect(sent).not.toContain(secret);
  });

  it('closes the span when the work throws, and passes the error on', async () => {
    const { traceRun } = await tracing();
    const crash = new Error('database down');
    await expect(traceRun(RUN_ID, async () => Promise.reject(crash))).rejects.toBe(crash);
    expect(sdk.spans[0].logs[1]).toEqual({ error: 'The work on the run threw before it ended.' });
    expect(sdk.spans[0].ends).toEqual([{}]);
  });

  it('never fails the run when the SDK fails', async () => {
    const { traceRun } = await tracing();

    // The run's span can't be opened: the work runs untraced.
    sdk.logger.startSpan.mockImplementationOnce(() => {
      throw new Error('SDK broke');
    });
    await expect(
      traceRun(RUN_ID, async (traceLlmCall) => {
        traceLlmCall(CALL);
        return succeeded;
      }),
    ).resolves.toBe(succeeded);
    expect(sdk.spans).toEqual([]);

    // A request's span can't be made: the request is dropped, the run goes on.
    sdk.logger.startSpan.mockImplementationOnce((args: Logged) => ({
      ...sdk.span(args),
      startSpan: () => {
        throw new Error('SDK broke');
      },
    }));
    await expect(
      traceRun(RUN_ID, async (traceLlmCall) => {
        traceLlmCall(CALL);
        return succeeded;
      }),
    ).resolves.toBe(succeeded);
    expect(sdk.spans[0].ends).toEqual([{}]);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('warns when an upload fails', async () => {
    const { traceRun } = await tracing();
    await traceRun(RUN_ID, async () => succeeded);
    const [state] = sdk.states;
    expect(state.options).toEqual({ apiKey: 'bt-test-key', onFlushError: expect.any(Function) });

    const rejected = new Error('401 invalid API key');
    (state.options.onFlushError as (error: unknown) => void)(rejected);
    expect(warn).toHaveBeenCalledWith('report tracing: an upload failed:', rejected);
  });

  it('runs untraced when the SDK fails to load', async () => {
    vi.doMock('braintrust', () => {
      throw new Error('needs a newer Node.js');
    });
    const { flushTraces, traceRun } = await tracing();
    await expect(traceRun(RUN_ID, async () => succeeded)).resolves.toBe(succeeded);
    await flushTraces();
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0][0])).toContain('off');
  });
});

describe('flushTraces', () => {
  it('uploads once something was traced', async () => {
    const { flushTraces, traceRun } = await tracing();
    await flushTraces();
    expect(sdk.logger.flush).not.toHaveBeenCalled();

    await traceRun(RUN_ID, async () => succeeded);
    await flushTraces();
    expect(sdk.logger.flush).toHaveBeenCalledOnce();
  });

  it('never throws', async () => {
    const { flushTraces, traceRun } = await tracing();
    await traceRun(RUN_ID, async () => succeeded);
    sdk.logger.flush.mockRejectedValueOnce(new Error('network down'));
    await expect(flushTraces()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });
});
