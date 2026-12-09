# ADR 0001: Redis-backed HybridCache and SignalR backplane

## Status

Accepted

## Context

The API is stateless and must scale to several instances. Two things did not survive a second
instance: in-process caches drift apart, and a SignalR event raised on one instance (for example
"announcements.changed") never reaches phones connected to another.

## Decision

- Use `HybridCache` (Microsoft.Extensions.Caching.Hybrid): a short in-process copy (1 minute)
  over a shared Redis copy (10 minutes), with stampede protection and tag invalidation.
- When `REDIS_URL` is set (Railway: `${{ Redis.REDIS_URL }}`), Redis is the L2 cache and the
  SignalR backplane (`Microsoft.AspNetCore.SignalR.StackExchangeRedis`). When it is empty
  (local development), everything stays in memory.
- Cache only data that is the same for everyone and changes on a schedule. First use: the
  department leaderboard per period, invalidated by tag when the ranking job runs or a
  department changes. Per-person data (my rank, my steps) and "hide my steps" filtering are
  still computed per request, so privacy rules are never cached.

## Consequences

- New dependencies, all first-party: Microsoft.Extensions.Caching.Hybrid,
  Microsoft.Extensions.Caching.StackExchangeRedis, Microsoft.AspNetCore.SignalR.StackExchangeRedis.
- Redis holds no secrets and no personal data beyond leaderboard rows; keep it on the private
  network and use TLS (`rediss://`) where offered.
- If Redis is down, cache reads fall back to the database and SignalR stays per instance.
