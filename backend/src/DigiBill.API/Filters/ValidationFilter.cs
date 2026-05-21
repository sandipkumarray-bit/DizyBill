using DigiBill.Application.Common;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace DigiBill.API.Filters;

public class ValidationFilter : IAsyncActionFilter
{
    private readonly IServiceProvider _provider;

    public ValidationFilter(IServiceProvider provider)
    {
        _provider = provider;
    }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        foreach (var arg in context.ActionArguments.Values)
        {
            if (arg is null) continue;
            var validatorType = typeof(IValidator<>).MakeGenericType(arg.GetType());
            if (_provider.GetService(validatorType) is IValidator validator)
            {
                var ctx = new ValidationContext<object>(arg);
                var result = await validator.ValidateAsync(ctx);
                if (!result.IsValid)
                {
                    var errors = result.Errors.Select(e => e.ErrorMessage).ToList();
                    context.Result = new BadRequestObjectResult(ApiResponse.Fail("Validation failed.", errors));
                    return;
                }
            }
        }

        await next();
    }
}
