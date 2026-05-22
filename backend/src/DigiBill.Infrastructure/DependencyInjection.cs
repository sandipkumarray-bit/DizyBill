using DigiBill.Application.Interfaces;
using DigiBill.Infrastructure.Data;
using DigiBill.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DigiBill.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' is missing.");

        services.AddDbContext<ApplicationDbContext>(opt =>
            opt.UseSqlServer(connectionString, sql => sql.MigrationsAssembly(typeof(ApplicationDbContext).Assembly.FullName)));
        services.AddScoped<IApplicationDbContext>(sp => sp.GetRequiredService<ApplicationDbContext>());

        services.Configure<JwtSettings>(configuration.GetSection("Jwt"));
        services.AddSingleton<IJwtTokenService, JwtTokenService>();
        services.AddSingleton<IPasswordHasher, PasswordHasher>();
        services.AddSingleton<ICacheInvalidator, CacheInvalidator>();

        var fileSettings = configuration.GetSection("FileStorage").Get<FileStorageSettings>() ?? new FileStorageSettings();
        services.AddSingleton(fileSettings);
        services.AddSingleton<IFileStorageService, FileStorageService>();

        var predictionBaseUrl = configuration.GetValue<string>("Prediction:BaseUrl") ?? "http://localhost:8001";
        services.AddHttpClient<IPredictionClient, PredictionClient>(client =>
        {
            client.BaseAddress = new Uri(predictionBaseUrl);
            client.Timeout = TimeSpan.FromSeconds(60);
        });

        services.Configure<VisionOcrSettings>(configuration.GetSection("VisionOcr"));
        services.AddHttpClient<IVisionOcrService, ClaudeVisionOcrService>();

        return services;
    }
}
