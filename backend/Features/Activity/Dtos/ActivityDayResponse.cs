namespace CgbSteps.Api.Features.Activity.Dtos;

public sealed record ActivityDayResponse(
    DateOnly Date,
    int Steps,
    double DistanceMeters,
    int ActiveMinutes,
    double CaloriesKcal,
    bool IsFlagged);
