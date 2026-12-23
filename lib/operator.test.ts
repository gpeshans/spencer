import { afterEach, describe, expect, it, vi } from 'vitest';

import { getOperator } from './operator';

function set(env: { name?: string; email?: string; address?: string }) {
  vi.stubEnv('OPERATOR_NAME', env.name);
  vi.stubEnv('OPERATOR_EMAIL', env.email);
  vi.stubEnv('OPERATOR_ADDRESS', env.address);
}

describe('who runs this copy', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('needs a name and an email', () => {
    set({});
    expect(getOperator()).toBeNull();
    set({ name: 'Ada Example' });
    expect(getOperator()).toBeNull();
    set({ name: '  ', email: 'ada@example.test' });
    expect(getOperator()).toBeNull();
  });

  it('can do without an address', () => {
    set({ name: 'Ada Example', email: 'ada@example.test', address: ' ' });
    expect(getOperator()).toEqual({ name: 'Ada Example', email: 'ada@example.test', address: null });
  });

  it('reads all three', () => {
    set({ name: ' Ada Example ', email: 'ada@example.test', address: 'Example Street 1, 12345 Exampletown' });
    expect(getOperator()).toEqual({ name: 'Ada Example', email: 'ada@example.test', address: 'Example Street 1, 12345 Exampletown' });
  });
});
