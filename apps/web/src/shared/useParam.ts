import { useSearchParams } from 'react-router-dom';

/**
 * View state kept in the address, so Back works and a view can be shared.
 * Filters pass `replace`, so that typing does not fill the history.
 */
export function useParam<T extends string>(name: string, fallback: T, { replace = false } = {}) {
  const [params, setParams] = useSearchParams();
  const value = (params.get(name) as T | null) ?? fallback;
  const set = (next: T) =>
    setParams(
      (previous) => {
        const copy = new URLSearchParams(previous);
        if (next === fallback) copy.delete(name);
        else copy.set(name, next);
        return copy;
      },
      { replace },
    );
  return [value, set] as const;
}
