namespace DigiBill.Application.Interfaces;

/// <summary>
/// Tag-based read-through cache. Writes call <see cref="Invalidate"/> with the same tag
/// to evict every entry that was registered under that tag in one shot.
///
/// Backed by IMemoryCache + CancellationChangeToken (the standard .NET pattern).
/// Swap the implementation for IDistributedCache + Redis in production without touching callers.
/// </summary>
public interface ICacheInvalidator
{
    /// <summary>Get a cached value or compute &amp; cache it; ties the cache entry to <paramref name="tag"/>.</summary>
    Task<T?> GetOrCreateAsync<T>(string tag, string key, Func<Task<T>> factory, TimeSpan? ttl = null) where T : class;

    /// <summary>Evict every cache entry registered under <paramref name="tag"/>.</summary>
    void Invalidate(string tag);

    /// <summary>Helper: build a tag scoped to a user.</summary>
    static string UserTag(Guid userId, string entity) => $"user:{userId:N}:{entity}";
}
