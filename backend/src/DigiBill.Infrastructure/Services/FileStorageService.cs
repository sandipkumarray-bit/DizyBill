using DigiBill.Application.Interfaces;

namespace DigiBill.Infrastructure.Services;

public class FileStorageSettings
{
    public string RootPath { get; set; } = "wwwroot";
    public string PublicBaseUrl { get; set; } = "/";
}

public class FileStorageService : IFileStorageService
{
    private readonly FileStorageSettings _settings;

    public FileStorageService(FileStorageSettings settings)
    {
        _settings = settings;
        Directory.CreateDirectory(_settings.RootPath);
    }

    public async Task<string> SaveAsync(Stream content, string fileName, string subfolder, CancellationToken ct = default)
    {
        var safeName = $"{Guid.NewGuid():N}{Path.GetExtension(fileName)}";
        var relativeFolder = Path.Combine(subfolder).Replace("\\", "/");
        var absoluteFolder = Path.Combine(_settings.RootPath, relativeFolder);
        Directory.CreateDirectory(absoluteFolder);

        var absolutePath = Path.Combine(absoluteFolder, safeName);
        using var fs = new FileStream(absolutePath, FileMode.Create, FileAccess.Write);
        await content.CopyToAsync(fs, ct);

        var relativePath = $"/{relativeFolder}/{safeName}".Replace("\\", "/");
        return relativePath;
    }

    public void Delete(string? relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath)) return;
        var trimmed = relativePath.TrimStart('/');
        var absolute = Path.Combine(_settings.RootPath, trimmed);
        if (File.Exists(absolute)) File.Delete(absolute);
    }
}
