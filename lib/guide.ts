/** The parts of the navigation the guide can light up: the `data-guide` of their links and buttons. */
export type GuideTarget = 'add' | 'look-back' | 'spendings' | 'reports' | 'setup' | 'menu';

export interface GuideStep {
  target: GuideTarget;
  title: string;
  text: string;
}

/** Kept with the account (its user metadata), so that nobody gets the guide again on their next device. */
export const GUIDE_SEEN = 'guide_seen';

const ADD: GuideStep = {
  target: 'add',
  title: 'Note down what you spend',
  text: 'An amount and a category are enough. A note helps you find it again later.',
};
const LOOK_BACK: GuideStep = {
  target: 'look-back',
  title: 'See where the money went',
  text: 'Month compares your spending with your budget. Year puts the months side by side.',
};

/** With the phone's bottom bar and header, where most pages are in the menu. */
export const PHONE_STEPS: readonly GuideStep[] = [
  ADD,
  LOOK_BACK,
  {
    target: 'menu',
    title: 'Ask for a report',
    text: 'Choose Reports in this menu and ask in your own words, such as “What did we spend on eating out this summer?”',
  },
  {
    target: 'menu',
    title: 'The rest is in here too',
    text: 'All your spendings, your income, categories and budget, and the people in your household. You can also open this guide again.',
  },
];

/** With the sidebar. */
export const SIDEBAR_STEPS: readonly GuideStep[] = [
  ADD,
  LOOK_BACK,
  {
    target: 'spendings',
    title: 'Find any spending',
    text: 'Search and filter everything you noted down, and see what it adds up to.',
  },
  {
    target: 'reports',
    title: 'Ask for a report',
    text: 'Ask in your own words, such as “What did we spend on eating out this summer?”, and get an answer with charts.',
  },
  {
    target: 'setup',
    title: 'Change how it’s set up',
    text: 'Your monthly income, your categories and budget, and the people in your household.',
  },
  {
    target: 'menu',
    title: 'Make it yours',
    text: 'Switch between light and dark, or open this guide again.',
  },
];

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The smallest box around all of these, with some room to spare. Null for none. */
export function boxAround(boxes: readonly Box[], room: number): Box | null {
  if (boxes.length === 0) return null;
  const left = Math.min(...boxes.map(({ x }) => x)) - room;
  const top = Math.min(...boxes.map(({ y }) => y)) - room;
  const right = Math.max(...boxes.map(({ x, width }) => x + width)) + room;
  const bottom = Math.max(...boxes.map(({ y, height }) => y + height)) + room;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function isInside({ x, y, width, height }: Box, point: { x: number; y: number }): boolean {
  return point.x >= x && point.x <= x + width && point.y >= y && point.y <= y + height;
}
