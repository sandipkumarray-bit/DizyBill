using DigiBill.Domain.Enums;

namespace DigiBill.Domain.Entities;

public class User : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string ShopName { get; set; } = string.Empty;
    public string? ShopAddress { get; set; }
    public string? GstNumber { get; set; }
    public UserRole Role { get; set; } = UserRole.Shopkeeper;

    public ICollection<Supplier> Suppliers { get; set; } = new List<Supplier>();
    public ICollection<Bill> Bills { get; set; } = new List<Bill>();
    public ICollection<Product> Products { get; set; } = new List<Product>();
    public ICollection<Sale> Sales { get; set; } = new List<Sale>();
    public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
}
