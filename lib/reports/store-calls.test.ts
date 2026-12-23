import type { LlmCallRecord } from 'report-engine';
import { beforeEach, expect, it, vi } from 'vitest';

import { recordLlmCall } from './store';

const insert = vi.hoisted(() => vi.fn());
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: () => ({ insert }) }) }));
vi.mock('./env', () => ({ reportsEnv: () => ({ supabaseUrl: 'http://localhost', supabaseSecretKey: 'secret' }) }));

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
const missing = { code: '23503', message: 'violates foreign key constraint' };

beforeEach(() => insert.mockReset().mockResolvedValue({ error: null }));

it('records whose report a request was for', async () => {
  await recordLlmCall('run', 'owner', CALL);
  expect(insert.mock.calls).toEqual([[expect.objectContaining({ run_id: 'run', owner_id: 'owner', cost_usd: 0.0421 })]]);
});

it('still counts what it cost when the owner has deleted their account meanwhile', async () => {
  insert.mockResolvedValueOnce({ error: missing });
  await recordLlmCall('run', 'owner', CALL);
  const [, [again]] = insert.mock.calls;
  expect(again).toMatchObject({ cost_usd: 0.0421 });
  expect(again).not.toHaveProperty('run_id');
  expect(again).not.toHaveProperty('owner_id');
});

it('fails when it can’t be recorded, because the daily budget counts on it', async () => {
  insert.mockResolvedValue({ error: { code: '57014', message: 'timed out' } });
  await expect(recordLlmCall('run', 'owner', CALL)).rejects.toThrow('record LLM call failed: timed out');
  expect(insert).toHaveBeenCalledOnce();
});
