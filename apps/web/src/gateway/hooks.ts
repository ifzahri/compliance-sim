import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { client } from './client';

export const useMeta = () => useQuery({ queryKey: ['meta'], queryFn: client.meta });
export const useIam = () => useQuery({ queryKey: ['iam'], queryFn: client.access.overview });
export const usePolicy = () => useQuery({ queryKey: ['policy'], queryFn: client.policy.overview });
export const useControls = () =>
  useQuery({ queryKey: ['controls'], queryFn: client.identityControls });

/** Runs a change, then refreshes everything that may depend on it. */
export function useAction<V = void, R = unknown>(
  run: (variables: V) => Promise<R>,
  onSuccess?: (result: R, variables: V) => void,
  onError?: (error: Error) => void,
) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: async (result, variables) => {
      await queries.invalidateQueries();
      onSuccess?.(result, variables);
    },
    onError,
  });
}
