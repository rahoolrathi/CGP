using System.Threading.Channels;

namespace CgbSteps.Api.Common.Jobs;

public static class ChannelReaderExtensions
{
    /// <summary>Waits up to the timeout for a first item, then takes everything queued (each once).</summary>
    public static async Task<HashSet<T>> ReadBatchAsync<T>(this ChannelReader<T> reader, TimeSpan timeout, CancellationToken cancellationToken)
    {
        using var wait = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        wait.CancelAfter(timeout);
        try
        {
            await reader.WaitToReadAsync(wait.Token);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
        }

        var items = new HashSet<T>();
        while (reader.TryRead(out var item))
        {
            items.Add(item);
        }

        return items;
    }
}
