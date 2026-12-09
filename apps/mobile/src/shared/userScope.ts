/**
 * Everything cached in memory belongs to the person who is signed in. Stores register a reset
 * here, and it runs on sign-out and whenever a different person signs in, so the next person
 * never sees the last one's water, calories, kudos or anything else.
 */
const resets = new Set<() => void>();

/** Registers a function that puts a store back to its signed-out state. */
export function onUserChange(reset: () => void): void {
  resets.add(reset);
}

/** Runs every registered reset. */
export function resetUserScope(): void {
  resets.forEach((reset) => {
    try {
      reset();
    } catch {
      // One broken store must not keep the others holding the last person's data.
    }
  });
}
