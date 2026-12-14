export function isDispatchDebugEnabled(): boolean {
  const flag = String(
    process.env.DEBUG_DISPATCH || process.env.DEBUG || 'false',
  ).toLowerCase();
  return flag === 'true' || flag === '1' || flag.includes('dispatch');
}

export function logDispatch(event: string, meta: Record<string, unknown>) {
  if (!isDispatchDebugEnabled()) return;
  console.log(`[dispatch:${event}]`, JSON.stringify(meta));
}
