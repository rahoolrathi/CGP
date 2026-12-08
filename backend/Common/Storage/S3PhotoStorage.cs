using Amazon.S3;
using Amazon.S3.Model;

namespace CgbSteps.Api.Common.Storage;

public sealed class S3PhotoStorage(IAmazonS3 client, string bucket) : IPhotoStorage
{
    private static readonly TimeSpan ReadUrlLifetime = TimeSpan.FromMinutes(15);

    public bool IsConfigured => true;

    public async Task PutAsync(string key, byte[] bytes, string contentType, CancellationToken cancellationToken)
    {
        using var stream = new MemoryStream(bytes);
        await client.PutObjectAsync(new PutObjectRequest
        {
            BucketName = bucket,
            Key = key,
            InputStream = stream,
            ContentType = contentType,
            AutoCloseStream = false,
            DisablePayloadSigning = true,
        }, cancellationToken);
    }

    public async Task DeleteAsync(string key, CancellationToken cancellationToken) =>
        await client.DeleteObjectAsync(bucket, key, cancellationToken);

    public Task<string?> GetReadUrlAsync(string key, CancellationToken cancellationToken) =>
        Task.FromResult<string?>(client.GetPreSignedURL(new GetPreSignedUrlRequest
        {
            BucketName = bucket,
            Key = key,
            Expires = DateTime.UtcNow.Add(ReadUrlLifetime),
        }));
}

/// <summary>
/// Turns on photo storage when AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION and
/// S3_BUCKET are all set (an S3-compatible bucket, e.g. Neon's object storage). Without them, uploads are refused.
/// </summary>
public static class PhotoStorageSetup
{
    public static IServiceCollection AddPhotoStorage(this IServiceCollection services, IConfiguration configuration)
    {
        var endpoint = configuration["AWS_ENDPOINT_URL_S3"];
        var accessKey = configuration["AWS_ACCESS_KEY_ID"];
        var secretKey = configuration["AWS_SECRET_ACCESS_KEY"];
        var region = configuration["AWS_REGION"];
        var bucket = configuration["S3_BUCKET"];

        if (string.IsNullOrWhiteSpace(endpoint) || string.IsNullOrWhiteSpace(accessKey)
            || string.IsNullOrWhiteSpace(secretKey) || string.IsNullOrWhiteSpace(region) || string.IsNullOrWhiteSpace(bucket))
        {
            services.AddSingleton<IPhotoStorage, NullPhotoStorage>();
            return services;
        }

        var config = new AmazonS3Config { ServiceURL = endpoint, ForcePathStyle = true, AuthenticationRegion = region };
        var client = new AmazonS3Client(accessKey, secretKey, config);
        services.AddSingleton<IAmazonS3>(client);
        services.AddSingleton<IPhotoStorage>(new S3PhotoStorage(client, bucket));
        return services;
    }
}
