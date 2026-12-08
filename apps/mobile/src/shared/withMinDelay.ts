/**
 * Keeps a loading state visible for at least `ms`, even when the request settles almost
 * instantly (as a failed request often does with no network). Prevents a spinner from
 * flashing on and off faster than a person can register it.
 */
export async function withMinDelay<T>(promise: Promise<T>, ms = 550): Promise<T> {
  const timer = new Promise<void>((resolve) => setTimeout(resolve, ms));
  try {
    const [result] = await Promise.all([promise, timer]);
    return result;
  } catch (error) {
    await timer;
    throw error;
  }
}
