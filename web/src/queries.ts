/** What is loaded from the server, and what a change makes stale. */
import { keepPreviousData, QueryCache, QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './api.ts';

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: leaveIfSignedOut }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // An answer that says "no" will not change by asking again
      retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});

/** The session ran out: forget everything, which leads to the sign-in page. */
function leaveIfSignedOut(error: Error) {
  if (error instanceof ApiError && error.status === 401) signedOut();
}

export function signedOut() {
  queryClient.setQueryData(['session'], null);
  queryClient.removeQueries({ queryKey: ['mine'] });
}

export const useSession = () => useQuery({ queryKey: ['session'], queryFn: api.session, staleTime: Infinity });

export const useStrategies = () => useQuery({ queryKey: ['mine', 'strategies'], queryFn: api.strategies });

/** Newest first. `strategy` is a number as text, "none", or empty for all. */
export const useRuns = (strategy = '') =>
  useQuery({
    queryKey: ['mine', 'runs', strategy],
    queryFn: () => api.runs(strategy),
    placeholderData: keepPreviousData,
  });

export const useSummary = (strategy: string, month: string) =>
  useQuery({
    queryKey: ['mine', 'summary', strategy, month],
    queryFn: () => api.summary(strategy, month),
    placeholderData: keepPreviousData,
  });

/** A change to someone's data. Every figure can depend on it, so all are loaded again. */
export function useChange<Input, Output>(change: (input: Input) => Promise<Output>, done?: (output: Output) => void) {
  const client = useQueryClient();
  return useMutation<Output, Error, Input>({
    mutationFn: change,
    onSuccess: async (output) => {
      await client.invalidateQueries({ queryKey: ['mine'] });
      done?.(output);
    },
    onError: leaveIfSignedOut,
  });
}
