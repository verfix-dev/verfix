// Only return fixed labels. An error message may include credentials or instructions.
export function observedSignal(status: string, errors: unknown[]): 'test_timeout' | 'interrupted' | 'ambiguous_locator' | 'missing_target' | 'locator_mismatch' | 'assertion_mismatch' | 'unknown' {
  if (status === 'timedOut') return 'test_timeout';
  if (status === 'interrupted') return 'interrupted';
  if (status !== 'failed' || errors.length !== 1) return 'unknown';
  const error = errors[0] as { message?: unknown } | null;
  if (typeof error?.message !== 'string') return 'unknown';
  const message = error.message.slice(0, 4096).replace(/\x1b\[[0-9;]*m/g, '');
  if (/^(?:Error: )?strict mode violation:|^Error: [\w.]+: strict mode violation:/.test(message)) return 'ambiguous_locator';
  if (/^(?:Error: )?expect\(locator\)\.\w+\(.*\) failed/m.test(message)) {
    if (/^(?:Error|Received):.*element\(s\) not found/m.test(message)) return 'missing_target';
    if (/^Expected:/m.test(message) && /^Received:/m.test(message)) return 'locator_mismatch';
  }
  if (/^(?:Error: )?expect\(received\)\.\w+\(/m.test(message) &&
      /^Expected:/m.test(message) && /^Received:/m.test(message)) return 'assertion_mismatch';
  return 'unknown';
}
