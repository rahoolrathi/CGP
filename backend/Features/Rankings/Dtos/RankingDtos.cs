namespace CgbSteps.Api.Features.Rankings.Dtos;

public sealed record RankedPerson(string Id, string FullName, string DepartmentName);

public sealed record PersonEntry(int Rank, int? Move, bool IsMe, RankedPerson? Person, string DepartmentName, int? Steps);

public sealed record MyRank(int Rank, int Total, int Steps, int? Move, bool Hidden, int? StepsToNext, int? Lead);

public sealed record PeopleRanking(string Period, string Scope, DateTimeOffset UpdatedAt, string DepartmentName, IReadOnlyList<PersonEntry> Entries, MyRank? Me, string? NextCursor);

public sealed record DepartmentEntry(int Rank, int? Move, string Id, string Name, string ShortName, int MemberCount, double AverageSteps, long TotalSteps, bool IsMine);

public sealed record DepartmentRankingResponse(string Period, DateTimeOffset UpdatedAt, IReadOnlyList<DepartmentEntry> Entries, int MySteps);

public sealed record TopWalker(RankedPerson Person, int Steps, bool IsMe);

public sealed record DepartmentDetail(DepartmentEntry Department, IReadOnlyList<TopWalker> TopWalkers);
