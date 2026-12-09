# ADR 0002: TanStack Query for server data in the mobile app

## Status

Accepted

## Context

Each mobile feature keeps server data in its own small store (useSyncExternalStore). That works,
but every store re-implements loading and error states, background refresh, retry and refetch
on reconnect, and none of them share a cache policy. The admin site already uses TanStack Query.

## Decision

- Add `@tanstack/react-query` (same major as admin-web) with one `QueryClient` for the app
  (`shared/query/queryClient.ts`): 30 s stale time, 24 h cache, offline-first network mode,
  refetch when the app returns to the foreground (AppState) or the connection returns (the
  app's own connectivity signal), retries only while online.
- The cache is cleared on sign-out so the next person never sees the previous person's data.
- Migrate feature stores one at a time behind their existing hooks and actions, so screens do
  not change. Badges is the first; the remaining stores move in later increments, each with
  its own QA.

## Consequences

- One new dependency, already used in the monorepo.
- Persisting the cache to MMKV across cold starts is a later step (needs the persist plugin).
