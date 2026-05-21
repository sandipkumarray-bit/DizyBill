using AutoMapper;
using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Auth;
using DigiBill.Application.Interfaces;
using DigiBill.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace DigiBill.Application.Services;

public class AuthService : IAuthService
{
    private readonly IApplicationDbContext _db;
    private readonly IPasswordHasher _hasher;
    private readonly IJwtTokenService _jwt;
    private readonly IMapper _mapper;

    public AuthService(
        IApplicationDbContext db,
        IPasswordHasher hasher,
        IJwtTokenService jwt,
        IMapper mapper)
    {
        _db = db;
        _hasher = hasher;
        _jwt = jwt;
        _mapper = mapper;
    }

    public async Task<AuthResponseDto> RegisterAsync(RegisterRequestDto dto, CancellationToken ct = default)
    {
        var email = dto.Email.Trim().ToLowerInvariant();
        var phone = dto.PhoneNumber.Trim();

        var exists = await _db.Users
            .AnyAsync(u => u.Email == email || u.PhoneNumber == phone, ct);
        if (exists)
            throw new AppException("A user with this email or phone number already exists.", 409);

        var user = new User
        {
            Name = dto.Name.Trim(),
            Email = email,
            PhoneNumber = phone,
            PasswordHash = _hasher.Hash(dto.Password),
            ShopName = dto.ShopName.Trim(),
            ShopAddress = dto.ShopAddress,
            GstNumber = dto.GstNumber,
            Role = dto.Role
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync(ct);

        return BuildAuthResponse(user);
    }

    public async Task<AuthResponseDto> LoginAsync(LoginRequestDto dto, CancellationToken ct = default)
    {
        var input = dto.EmailOrPhone.Trim().ToLowerInvariant();
        var user = await _db.Users
            .FirstOrDefaultAsync(u => u.Email == input || u.PhoneNumber == dto.EmailOrPhone.Trim(), ct);

        if (user is null || !_hasher.Verify(dto.Password, user.PasswordHash))
            throw new UnauthorizedException("Invalid credentials.");

        return BuildAuthResponse(user);
    }

    public async Task<UserDto> GetCurrentUserAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new NotFoundException("User not found.");
        return _mapper.Map<UserDto>(user);
    }

    private AuthResponseDto BuildAuthResponse(User user)
    {
        var (token, expiresAt) = _jwt.GenerateToken(user);
        return new AuthResponseDto
        {
            Token = token,
            ExpiresAt = expiresAt,
            User = _mapper.Map<UserDto>(user)
        };
    }
}
