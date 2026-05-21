namespace DigiBill.Infrastructure.Services;

public class JwtSettings
{
    public string Issuer { get; set; } = "DigiBill";
    public string Audience { get; set; } = "DigiBillClient";
    public string SecretKey { get; set; } = string.Empty;
    public int ExpiryMinutes { get; set; } = 1440;
}
