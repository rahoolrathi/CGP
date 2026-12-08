namespace CgbSteps.Api.Common.Storage;

/// <summary>Stores and serves profile photos in an S3-compatible bucket. One object per employee, overwritten on each upload.</summary>
public interface IPhotoStorage
{
    bool IsConfigured { get; }

    Task PutAsync(string key, byte[] bytes, string contentType, CancellationToken cancellationToken);

    Task DeleteAsync(string key, CancellationToken cancellationToken);

    /// <summary>A short-lived signed GET URL; null when photo storage is not configured.</summary>
    Task<string?> GetReadUrlAsync(string key, CancellationToken cancellationToken);
}

/// <summary>Used when no S3 credentials are configured: photo upload is reported as unavailable instead of crashing the API.</summary>
public sealed class NullPhotoStorage : IPhotoStorage
{
    public bool IsConfigured => false;

    public Task PutAsync(string key, byte[] bytes, string contentType, CancellationToken cancellationToken) =>
        throw new InvalidOperationException("Photo storage is not configured.");

    public Task DeleteAsync(string key, CancellationToken cancellationToken) => Task.CompletedTask;

    public Task<string?> GetReadUrlAsync(string key, CancellationToken cancellationToken) => Task.FromResult<string?>(null);
}
