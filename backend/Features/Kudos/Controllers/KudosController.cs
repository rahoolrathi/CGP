using CgbSteps.Api.Common.Idempotency;
using CgbSteps.Api.Features.Auth.Helpers;
using CgbSteps.Api.Features.Kudos.Dtos;
using CgbSteps.Api.Features.Kudos.Helpers;
using CgbSteps.Api.Features.Kudos.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CgbSteps.Api.Features.Kudos.Controllers;

[ApiController]
[Route("api/v1/kudos")]
[InvalidInput]
public sealed class KudosController(KudosService kudos) : ControllerBase
{
    [HttpGet("wallet")]
    public Task<KudosWallet> Wallet(CancellationToken cancellationToken) => kudos.WalletAsync(User.GetEmployeeId(), cancellationToken);

    [HttpGet("directory")]
    public Task<Dtos.Directory> Directory(CancellationToken cancellationToken) => kudos.DirectoryAsync(User.GetEmployeeId(), cancellationToken);

    [HttpGet("feed")]
    public Task<Page<KudosPostDto>> Feed([FromQuery] string filter = "all", [FromQuery] string? cursor = null, CancellationToken cancellationToken = default) =>
        kudos.FeedAsync(User.GetEmployeeId(), filter, cursor, cancellationToken);

    [HttpPost]
    [Idempotent]
    [EnableRateLimiting(AuthPolicies.WriteRateLimit)]
    public Task<KudosPostDto> Create(NewKudos input, CancellationToken cancellationToken) =>
        kudos.CreateAsync(User.GetEmployeeId(), input, cancellationToken);

    [HttpGet("{id:guid}")]
    public Task<KudosPostDto> Get(Guid id, CancellationToken cancellationToken) => kudos.GetAsync(User.GetEmployeeId(), id, cancellationToken);

    [HttpPut("{id:guid}/reactions/{emoji}")]
    public async Task<IActionResult> React(Guid id, string emoji, CancellationToken cancellationToken)
    {
        await kudos.SetReactionAsync(User.GetEmployeeId(), id, null, emoji, true, cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:guid}/reactions/{emoji}")]
    public async Task<IActionResult> Unreact(Guid id, string emoji, CancellationToken cancellationToken)
    {
        await kudos.SetReactionAsync(User.GetEmployeeId(), id, null, emoji, false, cancellationToken);
        return NoContent();
    }

    [HttpPut("{id:guid}/comments/{commentId:guid}/reactions/{emoji}")]
    public async Task<IActionResult> ReactToComment(Guid id, Guid commentId, string emoji, CancellationToken cancellationToken)
    {
        await kudos.SetReactionAsync(User.GetEmployeeId(), id, commentId, emoji, true, cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:guid}/comments/{commentId:guid}/reactions/{emoji}")]
    public async Task<IActionResult> UnreactToComment(Guid id, Guid commentId, string emoji, CancellationToken cancellationToken)
    {
        await kudos.SetReactionAsync(User.GetEmployeeId(), id, commentId, emoji, false, cancellationToken);
        return NoContent();
    }

    [HttpGet("{id:guid}/reactors")]
    public Task<Page<Reactor>> Reactors(Guid id, [FromQuery] string? emoji, [FromQuery] string? cursor, CancellationToken cancellationToken) =>
        kudos.ReactorsAsync(User.GetEmployeeId(), id, emoji, cursor, cancellationToken);

    [HttpPost("{id:guid}/comments")]
    [EnableRateLimiting(AuthPolicies.WriteRateLimit)]
    public Task<KudosCommentDto> Comment(Guid id, CommentRequest request, CancellationToken cancellationToken) =>
        kudos.CommentAsync(User.GetEmployeeId(), id, request.Text, cancellationToken);

    [HttpPost("{id:guid}/gifts")]
    [Idempotent]
    [EnableRateLimiting(AuthPolicies.WriteRateLimit)]
    public Task<KudosPostDto> Gift(Guid id, GiftRequest request, CancellationToken cancellationToken) =>
        kudos.GiftAsync(User.GetEmployeeId(), id, request, cancellationToken);

    [HttpPost("{id:guid}/reports")]
    [EnableRateLimiting(AuthPolicies.WriteRateLimit)]
    public async Task<IActionResult> Report(Guid id, ReportRequest request, CancellationToken cancellationToken)
    {
        await kudos.ReportAsync(User.GetEmployeeId(), id, request, cancellationToken);
        return NoContent();
    }
}
