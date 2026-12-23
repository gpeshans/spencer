import {
  BarChart3,
  FileChartColumn,
  House,
  List,
  type LucideIcon,
  PieChart,
  SlidersHorizontal,
  Users,
  Wallet,
} from 'lucide-react';

import type { GuideTarget } from '@/lib/guide';

/** The pages people move between, named once for the sidebar, the bottom bar and the profile menu. */
export interface NavPage {
  href: string;
  label: string;
  /** For the narrow rail on tablets, where the label doesn't fit. */
  short?: string;
  icon: LucideIcon;
  /** The step of the guide that is about this page. */
  guide: GuideTarget;
}

export const MONTH: NavPage = { href: '/overview', label: 'Month', icon: PieChart, guide: 'look-back' };
export const YEAR: NavPage = { href: '/year', label: 'Year', icon: BarChart3, guide: 'look-back' };
export const SPENDINGS: NavPage = { href: '/spendings', label: 'Spendings', icon: List, guide: 'spendings' };
export const REPORTS: NavPage = { href: '/reports', label: 'Reports', icon: FileChartColumn, guide: 'reports' };

/** The pages a household is set up on. Some are only for its owner or for an admin. */
export function setupPages({ isOwner, isAdmin }: { isOwner: boolean; isAdmin: boolean }): NavPage[] {
  return [
    { href: '/income', label: 'Monthly income', short: 'Income', icon: Wallet, guide: 'setup' },
    { href: '/settings', label: 'Categories & budget', short: 'Categories', icon: SlidersHorizontal, guide: 'setup' },
    { href: '/household', label: isOwner ? 'Members & household' : 'Members', short: 'Members', icon: Users, guide: 'setup' },
    ...(isAdmin ? [{ href: '/admin', label: 'Households', icon: House, guide: 'setup' as const }] : []),
  ];
}

/** Whether `pathname` is this page or one below it, such as a single report. */
export function isCurrentPage({ href }: NavPage, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
