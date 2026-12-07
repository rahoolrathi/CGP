import { getCurrentEmployee, perEmployee } from '../../identity/currentEmployee';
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

/** The API, rebuilt per signed-in employee so cached state never leaks between accounts. */
export const kudosRepository: KudosRepository = perEmployee(() => new HttpKudosRepository());

export * from './model';
export { newIdempotencyKey, type KudosRepository } from './KudosRepository';
