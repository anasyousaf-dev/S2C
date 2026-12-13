import { defaults, Job, Account, active, point, Point } from './contracts';
export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.sqrt(
        Math.sin(((a.latitude - b.latitude) * rad) / 2) ** 2 +
          Math.cos(a.latitude * rad) *
            Math.cos(b.latitude * rad) *
            Math.sin(((a.longitude - b.longitude) * rad) / 2) ** 2,
      ),
    )
  );
}
export function candidates(
  job: Job,
  users: Account[],
  jobs: Job[],
  settings: typeof defaults,
  now: number,
) {
  const pickup = point(job.fields['Pickup pin']);
  return users
    .flatMap((u) => {
      const p = point(u.profile.pin);
      const owned = jobs.filter((j) => j.rider === u.id);
      const cash = owned.reduce(
        (sum, j) =>
          sum + (['Collected', 'Deposit pending'].includes(j.cash) ? j.cod : 0),
        0,
      );
      if (
        !pickup ||
        !p ||
        u.role !== 'Rider' ||
        !u.online ||
        u.status !== 'Approved' ||
        owned.some(active) ||
        u.profile.vehicle !== 'Motorcycle' ||
        Number(job.fields.Weight) > settings['Maximum kg'] ||
        cash + job.cod > settings['COD limit PKR'] * 100 ||
        !(
          now - Number(u.profile.updated) <
          settings['Freshness seconds'] * 1000
        )
      )
        return [];
      const km = distance(pickup, p);
      return km <= (job.radius ?? 0)
        ? [
            {
              id: u.id,
              km,
              score:
                Number(u.profile.eta || km * 4) +
                km +
                owned.filter((j) => j.status === 'Failed delivery').length *
                  settings['Workload weight'],
            },
          ]
        : [];
    })
    .sort((a, b) => a.score - b.score);
}
export function move(j: Job, status: Job['status'], at: number) {
  j.status = status;
  j.history.push({ status, at });
  j.batch = [];
}
export function dispatch(
  j: Job,
  users: Account[],
  jobs: Job[],
  s: typeof defaults,
  now: number,
  scenario: string,
) {
  if (j.status === 'Scheduled' && now >= j.start)
    move(j, 'Searching for rider', now);
  if (j.status !== 'Searching for rider') return;
  if (
    j.batch?.length &&
    now < (j.expires || 0) &&
    now - j.start < s['Maximum seconds'] * 1000
  )
    return;
  const radii = [s['Initial km'], s['Second km'], s['Third km']];
  j.radius ||= radii[0];
  j.tried ||= [];
  while (now - j.start < s['Maximum seconds'] * 1000) {
    const batch = candidates(j, users, jobs, s, now)
      .filter((c) => !j.tried?.includes(c.id))
      .slice(0, s['Batch size']);
    if (batch.length && scenario !== 'No rider') {
      j.batch = batch.map((c) => c.id);
      j.tried.push(...j.batch);
      j.expires = Math.min(
        j.start + s['Maximum seconds'] * 1000,
        now + s['Response seconds'] * 1000,
      );
      return;
    }
    const next = radii.find((r) => r > j.radius!);
    if (!next) break;
    j.radius = next;
  }
  move(j, 'No rider available', now);
}
