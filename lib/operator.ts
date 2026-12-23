import 'server-only';

/** Who runs this copy of Spencer: the other side of its terms, and who answers for people's data. */
export interface Operator {
  name: string;
  email: string;
  /** Postal address, on one line. */
  address: string | null;
}

/**
 * Read from the environment, so that nobody's details are in the code. Without a
 * name and an email, this copy has no terms and no privacy notice: whoever runs
 * one for their own family shouldn't show texts that name someone else.
 */
export function getOperator(): Operator | null {
  const name = process.env.OPERATOR_NAME?.trim();
  const email = process.env.OPERATOR_EMAIL?.trim();
  if (!name || !email) return null;
  return { name, email, address: process.env.OPERATOR_ADDRESS?.trim() || null };
}
