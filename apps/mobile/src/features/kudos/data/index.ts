import { getCurrentEmployee, perEmployee } from '../../identity/currentEmployee';
import { FakeKudosRepository } from './FakeKudosRepository';
import { HttpKudosRepository } from './HttpKudosRepository';
import type { KudosRepository } from './KudosRepository';
import type { Colleague } from './model';

/** The signed-in employee as a Kudos colleague (department id is resolved by the server). */
export function currentColleague(): Colleague {
  const me = getCurrentEmployee();
  return {
    id: me.id,
    fullName: me.fullName,
    departmentId: 'fin',
    departmentName: me.departmentName,
  };
}

/**
 * Picks the Kudos data source. Fake data is the default until the backend ships;
 * set EXPO_PUBLIC_KUDOS_SOURCE=api to use the real endpoints. No screen code changes.
 */
function createRepository(): KudosRepository {
  if (process.env.EXPO_PUBLIC_KUDOS_SOURCE === 'api') return new HttpKudosRepository();
  return new FakeKudosRepository(currentColleague());
}

export const kudosRepository: KudosRepository = perEmployee(createRepository);

export * from './model';
export { newIdempotencyKey, type KudosRepository } from './KudosRepository';
