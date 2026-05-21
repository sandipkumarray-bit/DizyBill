using System.Collections.Concurrent;
using DigiBill.Application.Interfaces;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Primitives;

namespace DigiBill.Infrastructure.Services;

/// <summary>
/// In-process tag-based cache invalidator.
/// Each tag owns a <see cref="CancellationTokenSource"/>; cache entries registered
/// under that tag listen on the token via <see cref="CancellationChangeToken"/>.
/// Invalidating the tag cancels the token, which atomically evicts every entry
/// registered under it.
/// </summary>
public sealed class CacheInvalidator : ICacheInvalidator
{
    private readonly IMemoryCache _cache;
    private readonly ConcurrentDictionary<string, CancellationTokenSource> _tokens = new();

    public CacheInvalidator(IMemoryCache cache) => _cache = cache;

    private CancellationToken TokenForTag(string tag) =>
        _tokens.GetOrAdd(tag, _ => new CancellationTokenSource()).Token;

    public async Task<T?> GetOrCreateAsync<T>(string tag, string key, Func<Task<T>> factory, TimeSpan? ttl = null)
        where T : class
    {
        return await _cache.GetOrCreateAsync(key, entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = ttl ?? TimeSpan.FromMinutes(5);
            entry.AddExpirationToken(new CancellationChangeToken(TokenForTag(tag)));
            return factory();
        });
    }

    public void Invalidate(string tag)
    {
        if (_tokens.TryRemove(tag, out var cts))
        {
            try { cts.Cancel(); }
            finally { cts.Dispose(); }
        }
    }
}
