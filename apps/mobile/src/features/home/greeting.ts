import { qatarHour } from '../../shared/dates';

export type GreetingKey =
  'home.greeting.morning' | 'home.greeting.afternoon' | 'home.greeting.evening';

export function greetingKey(date: Date): GreetingKey {
  // Qatar time, like every other time in the app.
  const hour = qatarHour(date);
  if (hour < 12) return 'home.greeting.morning';
  if (hour < 18) return 'home.greeting.afternoon';
  return 'home.greeting.evening';
}
