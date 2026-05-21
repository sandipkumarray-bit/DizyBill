using DigiBill.Domain.Enums;

namespace DigiBill.Application.DTOs.Auth;

public class RegisterRequestDto
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string ShopName { get; set; } = string.Empty;
    public string? ShopAddress { get; set; }
    public string? GstNumber { get; set; }
    public UserRole Role { get; set; } = UserRole.Shopkeeper;
}
