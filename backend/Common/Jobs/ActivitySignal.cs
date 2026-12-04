using System.Collections.Concurrent;
using System.Threading.Channels;

namespace CgbSteps.Api.Common.Jobs;

/// <summary>Tells background jobs that an employee's activity changed, so badges and rankings refresh soon.</summary>
public sealed class ActivitySignal
{
    private readonly ConcurrentBag<Channel<Guid>> subscribers = [];

    public void Notify(Guid employeeId)
    {
        foreach (var subscriber in subscribers)
        {
            subscriber.Writer.TryWrite(employeeId);
        }
    }

    /// <summary>Each job subscribes once and reads its own copy of the changes.</summary>
    public ChannelReader<Guid> Subscribe()
    {
        var channel = Channel.CreateBounded<Guid>(new BoundedChannelOptions(10_000) { FullMode = BoundedChannelFullMode.DropOldest });
        subscribers.Add(channel);
        return channel.Reader;
    }
}
