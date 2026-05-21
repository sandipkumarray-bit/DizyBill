using DigiBill.Domain.Enums;

namespace DigiBill.Application.DTOs.Auth;

public class AuthResponseDto
{
    public string Token { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public UserDto User { get; set; } = new();
}

public class UserDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string ShopName { get; set; } = string.Empty;
    public string? ShopAddress { get; set; }
    public string? GstNumber { get; set; }
    public UserRole Role { get; set; }
    public string RoleName => Role.ToString();
}
