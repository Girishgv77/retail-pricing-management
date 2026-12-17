import { useEffect, useState } from 'react';

/**
 * Returns the latest value only after it has remained unchanged for `delay` ms.
 * The pending timer is cleaned up whenever the value changes or the component unmounts.
 */
export function useDebounce<T>(value: T, delay = 400): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timerId = window.setTimeout(() => setDebouncedValue(value), delay);
    return () => window.clearTimeout(timerId);
  }, [value, delay]);

  return debouncedValue;
}
