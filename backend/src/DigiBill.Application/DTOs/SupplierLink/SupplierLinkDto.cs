using DigiBill.Domain.Enums;

namespace DigiBill.Application.DTOs.SupplierLink;

public class SupplierLinkDto
{
    public Guid Id { get; set; }
    public Guid SupplierUserId { get; set; }
    public string SupplierUserName { get; set; } = string.Empty;
    public string SupplierShopName { get; set; } = string.Empty;
    public Guid ShopkeeperUserId { get; set; }
    public string ShopkeeperUserName { get; set; } = string.Empty;
    public string ShopkeeperShopName { get; set; } = string.Empty;
    public Guid? SupplierEntityId { get; set; }
    public SupplierLinkStatus Status { get; set; }
    public string StatusName => Status.ToString();
    public string? Message { get; set; }
    public DateTime? RespondedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class SearchShopkeeperDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string ShopName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string? ShopAddress { get; set; }
    public bool AlreadyLinked { get; set; }
}

public class RequestLinkDto
{
    public Guid ShopkeeperUserId { get; set; }
    public string? Message { get; set; }
}

public class RespondLinkDto
{
    public bool Accept { get; set; }
}
