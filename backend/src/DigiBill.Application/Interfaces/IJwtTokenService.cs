using DigiBill.Domain.Entities;

namespace DigiBill.Application.Interfaces;

public interface IJwtTokenService
{
    (string Token, DateTime ExpiresAt) GenerateToken(User user);
}
