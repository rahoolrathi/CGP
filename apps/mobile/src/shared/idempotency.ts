/** Random key for one user action. Reused if the same action is retried. */
export function newIdempotencyKey(): string {
  const random = () => Math.random().toString(16).slice(2, 10);
  return `${Date.now().toString(16)}-${random()}-${random()}`;
}
