using DigiBill.Application.Interfaces;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace DigiBill.API.HealthChecks;

/// <summary>
/// Readiness probe for the Python ML microservice.
/// Reported as Degraded (not Unhealthy) — the .NET predictions service has
/// graceful fallbacks, so the API stays usable when ML is down.
/// </summary>
public class MlServiceHealthCheck : IHealthCheck
{
    private readonly IPredictionClient _ml;

    public MlServiceHealthCheck(IPredictionClient ml) => _ml = ml;

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            var ok = await _ml.HealthCheckAsync(cancellationToken);
            return ok
                ? HealthCheckResult.Healthy("ML service reachable.")
                : HealthCheckResult.Degraded("ML service did not return OK; using statistical fallbacks.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Degraded("ML service unreachable; using statistical fallbacks.", ex);
        }
    }
}
