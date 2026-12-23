import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { BudgetForm } from '@/components/budget-form';
import { CategoriesProvider } from '@/components/categories-provider';
import { HouseholdProvider } from '@/components/household-provider';
import { SetupCoins } from '@/components/setup/setup-coins';
import { SetupScreen } from '@/components/setup/setup-screen';
import type { Shares } from '@/lib/budget';

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/lib/actions/categories', () => ({}));

const count = (html: string, part: string) => html.split(part).length - 1;

describe('the coins of the setup', () => {
  /** How many coins are still to come, asleep, awake, and just waking up. */
  const coins = (step: number) => {
    const html = renderToStaticMarkup(<SetupCoins step={step} />);
    const asleep = count(html, 'stroke-linecap');
    return { missing: count(html, 'stroke-dasharray'), asleep, awake: count(html, '<g>') - asleep, waking: count(html, 'coin-wakes') };
  };

  it('brings one with each step and wakes the one before, until all three are up', () => {
    expect(coins(1)).toEqual({ missing: 2, asleep: 1, awake: 0, waking: 0 });
    expect(coins(2)).toEqual({ missing: 1, asleep: 1, awake: 1, waking: 1 });
    expect(coins(3)).toEqual({ missing: 0, asleep: 1, awake: 2, waking: 1 });
    expect(coins(4)).toEqual({ missing: 0, asleep: 0, awake: 3, waking: 1 });
  });
});

it('counts three steps, and the end is not one of them', () => {
  const screen = (step: number) => renderToStaticMarkup(<SetupScreen step={step} title="" intro="">{null}</SetupScreen>);
  expect(screen(3)).toContain('Step 3 of 3');
  expect(screen(4)).not.toContain('Step ');
});

describe('the budget', () => {
  const page = (income: number, initial: Shares = { needs: 50, wants: 30, investments: 15, savings: 5 }) =>
    renderToStaticMarkup(
      <HouseholdProvider household={{ currency: 'EUR', locale: 'en-GB', timeZone: 'Europe/Berlin' }}>
        <CategoriesProvider
          expense={[
            { active: true, key: 'groceries', label: 'Groceries', bucket: 'needs' },
            { active: true, key: 'kids', label: 'Kids', bucket: 'needs' },
            { active: true, key: 'dining', label: 'Dining', bucket: 'wants' },
          ] as never}
          income={[]}
        >
          <BudgetForm initial={initial} income={income} />
        </CategoriesProvider>
      </HouseholdProvider>,
    );

  it('says what each share of the income comes to, and what it is for', () => {
    const html = page(4200);
    for (const amount of ['€2,100.00', '€1,260.00', '€630.00', '€210.00', '€4,200.00']) expect(html).toContain(amount);
    expect(html).toContain('Groceries, Kids');
  });

  it('has no amounts without an income', () => {
    const html = page(0);
    expect(html).not.toContain('€');
    expect(html).toContain('100%');
  });

  it("can't be saved until it adds up", () => {
    const button = (html: string) => /<button[^>]*type="submit"[^>]*>/.exec(html)![0];
    expect(button(page(4200))).not.toContain('disabled=""');
    const short = page(4200, { needs: 40, wants: 30, investments: 15, savings: 5 });
    expect(short).toContain('10% left to plan');
    expect(button(short)).toContain('disabled=""');
  });
});
