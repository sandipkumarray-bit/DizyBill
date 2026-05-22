using DigiBill.Application.Interfaces;
using DigiBill.Application.Mappings;
using DigiBill.Application.Services;
using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using System.Reflection;

namespace DigiBill.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddAutoMapper(typeof(MappingProfile).Assembly);
        services.AddValidatorsFromAssembly(Assembly.GetExecutingAssembly());
        services.AddMemoryCache();

        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<ISupplierService, SupplierService>();
        services.AddScoped<IBillService, BillService>();
        services.AddScoped<IPaymentService, PaymentService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<INotificationService, NotificationService>();
        services.AddScoped<IProductService, ProductService>();
        services.AddScoped<ISaleService, SaleService>();
        services.AddScoped<ILedgerLockService, LedgerLockService>();
        services.AddScoped<ISupplierLinkService, SupplierLinkService>();
        services.AddScoped<IDigitalInvoiceService, DigitalInvoiceService>();
        services.AddScoped<ISupplierDashboardService, SupplierDashboardService>();
        services.AddScoped<IPredictionService, PredictionService>();
        services.AddScoped<IReportsService, ReportsService>();

        return services;
    }
}
