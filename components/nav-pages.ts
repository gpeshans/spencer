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

/** The pages people move between, named once for the sidebar, the bottom bar and the profile menu. */
export interface NavPage {
  href: string;
  label: string;
  /** For the narrow rail on tablets, where the label doesn't fit. */
  short?: string;
  icon: LucideIcon;
}

export const MONTH: NavPage = { href: '/overview', label: 'Month', icon: PieChart };
export const YEAR: NavPage = { href: '/year', label: 'Year', icon: BarChart3 };
export const SPENDINGS: NavPage = { href: '/spendings', label: 'Spendings', icon: List };
export const REPORTS: NavPage = { href: '/reports', label: 'Reports', icon: FileChartColumn };

/** The pages a household is set up on. Some are only for its owner or for an admin. */
export function setupPages({ isOwner, isAdmin }: { isOwner: boolean; isAdmin: boolean }): NavPage[] {
  return [
    { href: '/income', label: 'Monthly income', short: 'Income', icon: Wallet },
    { href: '/settings', label: 'Categories & budget', short: 'Categories', icon: SlidersHorizontal },
    { href: '/household', label: isOwner ? 'Members & household' : 'Members', short: 'Members', icon: Users },
    ...(isAdmin ? [{ href: '/admin', label: 'Households', icon: House }] : []),
  ];
}

/** Whether `pathname` is this page or one below it, such as a single report. */
export function isCurrentPage({ href }: NavPage, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
