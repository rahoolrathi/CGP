import type {
  DepartmentDetail,
  DepartmentRanking,
  PeopleRanking,
  RankingPeriod,
  RankingScope,
} from './model';

/**
 * Everything the Rankings screen needs from a data source.
 * `FakeRankingsRepository` implements it in memory today; `HttpRankingsRepository` calls the API.
 * All calls are reads: rankings are computed by a scheduled job on the server.
 */
export interface RankingsRepository {
  listPeople(
    period: RankingPeriod,
    scope: RankingScope,
    cursor?: string | null,
  ): Promise<PeopleRanking>;
  listDepartments(period: RankingPeriod): Promise<DepartmentRanking>;
  getDepartment(departmentId: string, period: RankingPeriod): Promise<DepartmentDetail>;
}
