namespace DigiBill.Application.Common;

public class AppException : Exception
{
    public int StatusCode { get; }

    public AppException(string message, int statusCode = 400) : base(message)
    {
        StatusCode = statusCode;
    }
}

public class NotFoundException : AppException
{
    public NotFoundException(string message) : base(message, 404) { }
}

public class UnauthorizedException : AppException
{
    public UnauthorizedException(string message = "Unauthorized") : base(message, 401) { }
}

public class ValidationException : AppException
{
    public List<string> ValidationErrors { get; }

    public ValidationException(List<string> errors)
        : base("Validation failed", 400)
    {
        ValidationErrors = errors;
    }
}
