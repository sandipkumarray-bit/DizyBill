using AutoMapper;
using DigiBill.Application.DTOs.Auth;
using DigiBill.Application.DTOs.Bill;
using DigiBill.Application.DTOs.LedgerLock;
using DigiBill.Application.DTOs.Notification;
using DigiBill.Application.DTOs.Payment;
using DigiBill.Application.DTOs.Product;
using DigiBill.Application.DTOs.Sale;
using DigiBill.Application.DTOs.Supplier;
using DigiBill.Domain.Entities;

namespace DigiBill.Application.Mappings;

public class MappingProfile : Profile
{
    public MappingProfile()
    {
        CreateMap<User, UserDto>();

        CreateMap<Supplier, SupplierDto>()
            .ForMember(d => d.TotalSpend, opt => opt.Ignore())
            .ForMember(d => d.TotalOutstanding, opt => opt.Ignore())
            .ForMember(d => d.TotalBills, opt => opt.Ignore())
            .ForMember(d => d.RecentBills, opt => opt.Ignore());
        CreateMap<CreateSupplierDto, Supplier>();
        CreateMap<UpdateSupplierDto, Supplier>();

        CreateMap<Bill, BillDto>()
            .ForMember(d => d.SupplierName, opt => opt.MapFrom(s => s.Supplier != null ? s.Supplier.Name : ""))
            .ForMember(d => d.AmountDue, opt => opt.MapFrom(s => s.TotalAmount - s.AmountPaid));
        CreateMap<BillItem, BillItemDto>();
        CreateMap<CreateBillItemDto, BillItem>()
            .ForMember(d => d.TotalPrice, opt => opt.MapFrom(s => s.Quantity * s.UnitPrice));
        CreateMap<Bill, BillListItemDto>()
            .ForMember(d => d.SupplierName, opt => opt.MapFrom(s => s.Supplier != null ? s.Supplier.Name : ""))
            .ForMember(d => d.AmountDue, opt => opt.MapFrom(s => s.TotalAmount - s.AmountPaid));

        CreateMap<Payment, PaymentDto>()
            .ForMember(d => d.BillNumber, opt => opt.MapFrom(s => s.Bill != null ? s.Bill.BillNumber : ""))
            .ForMember(d => d.SupplierName, opt => opt.MapFrom(s => s.Bill != null && s.Bill.Supplier != null ? s.Bill.Supplier.Name : ""))
            .ForMember(d => d.RequiresVerification, opt => opt.MapFrom(s => s.PaymentMethod == Domain.Enums.PaymentMethod.Cash));

        CreateMap<Notification, NotificationDto>();

        CreateMap<Product, ProductDto>();

        CreateMap<Sale, SaleDto>();
        CreateMap<SaleItem, SaleItemDto>();

        CreateMap<LedgerLockDto, LedgerLockWithOtpDto>();
    }
}
