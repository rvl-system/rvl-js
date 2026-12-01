import { useState } from 'react';

// A failure is a rejection, and its message is the error to show
export function useAction<Args extends unknown[]>(
  action: (...args: Args) => Promise<unknown>
) {
  const [outstanding, setOutstanding] = useState(0);
  const [error, setError] = useState<string>();

  async function run(...args: Args): Promise<boolean> {
    setOutstanding((count) => count + 1);
    setError(undefined);
    try {
      await action(...args);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed');
      return false;
    } finally {
      setOutstanding((count) => count - 1);
    }
  }

  return { pending: outstanding > 0, error, run };
}
