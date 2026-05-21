using DigiBill.Application.Common;
using DigiBill.Application.DTOs.Notification;
using DigiBill.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DigiBill.API.Controllers;

[ApiController]
[Authorize]
[Route("api/notifications")]
public class NotificationsController : ControllerBase
{
    private readonly INotificationService _service;

    public NotificationsController(INotificationService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<IActionResult> Get(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] bool? unreadOnly = null,
        CancellationToken ct = default)
    {
        var data = await _service.GetAsync(page, pageSize, unreadOnly, ct);
        return Ok(ApiResponse<NotificationListDto>.SuccessResponse(data));
    }

    [HttpGet("unread-count")]
    public async Task<IActionResult> UnreadCount(CancellationToken ct)
    {
        var count = await _service.GetUnreadCountAsync(ct);
        return Ok(ApiResponse<object>.SuccessResponse(new { count }));
    }

    [HttpPost("{id:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid id, CancellationToken ct)
    {
        var data = await _service.MarkReadAsync(id, ct);
        return Ok(ApiResponse<NotificationDto>.SuccessResponse(data));
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllRead(CancellationToken ct)
    {
        await _service.MarkAllReadAsync(ct);
        return Ok(ApiResponse.Ok("All notifications marked as read."));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await _service.DeleteAsync(id, ct);
        return Ok(ApiResponse.Ok("Notification deleted."));
    }

    [HttpPost("generate-reminders")]
    public async Task<IActionResult> GenerateReminders(CancellationToken ct)
    {
        var count = await _service.GenerateDueRemindersAsync(ct);
        return Ok(ApiResponse<object>.SuccessResponse(new { created = count }));
    }
}
