namespace CgbSteps.Api.Common.Idempotency;

/// <summary>The saved answer to a request sent with an Idempotency-Key, replayed if the key comes again.</summary>
public sealed class IdempotencyRecord
{
    private IdempotencyRecord()
    {
    }

    public Guid Id { get; private set; } = Guid.CreateVersion7();

    public Guid EmployeeId { get; private set; }

    public string Key { get; private set; } = string.Empty;

    public string Path { get; private set; } = string.Empty;

    public int StatusCode { get; private set; }

    public string ResponseJson { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }

    public static IdempotencyRecord Create(Guid employeeId, string key, string path, int statusCode, string responseJson, DateTimeOffset now) => new()
    {
        EmployeeId = employeeId,
        Key = key,
        Path = path,
        StatusCode = statusCode,
        ResponseJson = responseJson,
        CreatedAt = now,
    };
}
