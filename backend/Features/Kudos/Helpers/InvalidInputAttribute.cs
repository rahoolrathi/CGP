using CgbSteps.Api.Common.Exceptions;
using Microsoft.AspNetCore.Mvc.Filters;

namespace CgbSteps.Api.Features.Kudos.Helpers;

/// <summary>Reports any request that fails model validation as 400 `invalidInput`, the code the kudos screens know.</summary>
[AttributeUsage(AttributeTargets.Class)]
public sealed class InvalidInputAttribute : ActionFilterAttribute
{
    public InvalidInputAttribute() => Order = -3000;

    public override void OnActionExecuting(ActionExecutingContext context)
    {
        if (!context.ModelState.IsValid)
        {
            throw AppException.BadRequest(KudosErrors.InvalidInput);
        }
    }
}
