namespace DigiBill.Application.Interfaces;

public interface IFileStorageService
{
    Task<string> SaveAsync(Stream content, string fileName, string subfolder, CancellationToken ct = default);
    void Delete(string? relativePath);
}
