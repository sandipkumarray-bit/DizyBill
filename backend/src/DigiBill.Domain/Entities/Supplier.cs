namespace DigiBill.Domain.Entities;

public class Supplier : BaseEntity
{
    public Guid UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? ContactPerson { get; set; }
    public string PhoneNumber { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? GstNumber { get; set; }
    public string? Category { get; set; }
    public string? Notes { get; set; }

    public User? User { get; set; }
    public ICollection<Bill> Bills { get; set; } = new List<Bill>();
}
