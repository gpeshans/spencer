import 'server-only';

import type { SemanticModel } from 'report-engine';
// The light entry: no SQL parser, database driver or LLM client in the pages' bundles.
import { buildVocabulary, isColor, type ReportStyles, type ReportVocabulary, type ValueStyle } from 'report-engine/report';

import { BUCKET_BY_KEY, BUCKETS, type CategoryDTO } from '@/lib/categories';
import { getCategories } from '@/lib/categories-data';
import { MEMBER_COLORS } from '@/lib/members';
import { getGroupContext } from '@/lib/session';
import modelFile from '@/supabase/reporting/semantic-model.json';
import type { HouseholdSettings } from '@/types/models';

/**
 * What the report pages and the PDF need to show a finished run: the semantic
 * model's names and units, and Spencer's own labels and colours for values,
 * so a report's Groceries is the same green as everywhere else in the app.
 */
export interface ReportPresentation {
  vocabulary: ReportVocabulary;
  styles: ReportStyles;
  /** For what has no colour of its own in `styles`, in this order. */
  palette: readonly string[];
  household: HouseholdSettings;
}

/**
 * From the logo's green on. Whatever comes next to each other in a chart is told
 * apart by colour-blind people too, and so is each pair of the first four, as
 * lines can cross. All have 3:1 contrast on the light and the dark surface, and
 * on the paper of the PDF (lib/chart-colors.test.ts).
 */
export const REPORT_COLORS = [
  '#0f8661', '#1971c2', '#bd8600', '#9172fe', '#e0457b',
  '#9b5a2c', '#ae3ec9', '#e4600f', '#249ebd', '#81900c',
] as const;

let vocabulary: ReportVocabulary | undefined;

/**
 * The vocabulary as plain data, which can go to the browser. The model file is
 * checked against its schema by `npm run reports:model -- --check` and parsed
 * by the engine before every run, so a cast is enough here.
 */
export function reportVocabulary(): ReportVocabulary {
  if (!vocabulary) {
    const { relations, metrics, dimensions } = buildVocabulary(modelFile as unknown as SemanticModel);
    vocabulary = { relations, metrics, dimensions };
  }
  return vocabulary;
}

const byLabel = (categories: readonly CategoryDTO[]): Record<string, ValueStyle> =>
  Object.fromEntries(categories.filter((category) => isColor(category.color)).map((category) => [category.label, { color: category.color }]));

const { needs, wants, investments, savings } = BUCKET_BY_KEY;

/**
 * Reports from before migration 0019 hold the buckets' keys of that time, in
 * lower case. They keep the names they were written with: their text uses them too.
 */
const OLD_BUCKETS: Record<string, ValueStyle> = {
  needs: { label: 'Needs', color: needs.color },
  wants: { label: 'Wants', color: wants.color },
  savings: { label: 'Savings & Investments', color: investments.color },
  emergency: { label: 'Emergency', color: savings.color },
};

/**
 * Colours by the semantic model's dimension names. The reporting views name
 * categories and buckets by label, and members by display name.
 */
export async function reportStyles(): Promise<ReportStyles> {
  const [{ expense, income }, context] = await Promise.all([getCategories(), getGroupContext()]);
  return {
    category: byLabel(expense),
    income_category: byLabel(income),
    bucket: { ...OLD_BUCKETS, ...Object.fromEntries(BUCKETS.map(({ label, color }) => [label, { color }])) },
    // The same slots as the app's member charts: by position in the group (join order).
    member: Object.fromEntries(
      (context?.members ?? []).flatMap((member, index) =>
        member.display_name ? [[member.display_name, { color: MEMBER_COLORS[index % MEMBER_COLORS.length]! }]] : [],
      ),
    ),
  };
}

export async function reportPresentation(): Promise<ReportPresentation> {
  const [styles, context] = await Promise.all([reportStyles(), getGroupContext()]);
  // Never guess the currency: a wrong one would look right.
  if (!context) throw new Error("The household couldn't be loaded.");
  return { vocabulary: reportVocabulary(), styles, palette: REPORT_COLORS, household: context.household };
}
