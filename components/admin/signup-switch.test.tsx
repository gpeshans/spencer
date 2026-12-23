import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { SignupSwitch } from './signup-switch';

vi.mock('@/lib/actions/households', () => ({ setMaxHouseholds: vi.fn(), setSignupOpen: vi.fn() }));

const text = (props: Parameters<typeof SignupSwitch>[0]) =>
  renderToStaticMarkup(<SignupSwitch {...props} />).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('the sign-up card for admins', () => {
  it('says how many households there is room for', () => {
    expect(text({ open: true, households: 3, max: 50 })).toMatch(/Sign-up is open Anyone with a Google account .* 3 of 50 households/);
    expect(text({ open: false, households: 3, max: 50 })).toMatch(/Sign-up is closed Only people you add .* 3 of 50 households/);
  });

  it.each([50, 51])('doesn’t call sign-up open when all are taken: %i of 50', (households) => {
    const full = text({ open: true, households, max: 50 });
    expect(full).toContain('Sign-up is full Nobody new can start a household until you raise the limit.');
    expect(full).toContain('Close sign-up');
  });
});
