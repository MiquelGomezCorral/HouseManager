// One read, made when the page opens and never again.
import { useEffect, useState } from 'react';

/** undefined while it loads, null when it cannot be read. */
export function useRead<T>(load: () => Promise<T>): T | null | undefined {
  const [value, setValue] = useState<T | null>();
  useEffect(() => {
    let stale = false;
    load().then(
      (found) => !stale && setValue(found),
      () => !stale && setValue(null),
    );
    return () => {
      stale = true;
    };
  }, [load]);
  return value;
}
