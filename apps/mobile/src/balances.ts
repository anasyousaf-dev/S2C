import type { Job } from '@s2c/shared';

// Display totals only. Settlement and acceptance remain server decisions.
export function balances(
  jobs: readonly Pick<Job, 'cash' | 'cod' | 'status'>[],
) {
  const totals = new Map<string, number>();
  const total = (state: string) => totals.get(state) ?? 0;
  for (const job of jobs)
    if (job.status === 'Delivered')
      totals.set(job.cash, total(job.cash) + job.cod);
  const due = total('Collected') + total('Deposit pending');
  return {
    total,
    due,
    pending: due + total('Reconciled'),
    paid: total('Settled'),
  };
}
