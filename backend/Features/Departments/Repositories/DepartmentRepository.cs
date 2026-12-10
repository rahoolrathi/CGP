using CgbSteps.Api.Common.Data;
using CgbSteps.Api.Common.Helpers;
using CgbSteps.Api.Features.Departments.Dtos;
using CgbSteps.Api.Features.Departments.Entities;
using CgbSteps.Api.Features.Departments.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CgbSteps.Api.Features.Departments.Repositories;

public sealed class DepartmentRepository(AppDbContext db) : IDepartmentRepository
{
    public async Task<IReadOnlyList<DepartmentResponse>> ListAsync(bool includeHidden, CancellationToken cancellationToken) =>
        await db.Departments
            .AsNoTracking()
            .Where(d => includeHidden || !d.IsHidden)
            .OrderBy(d => d.Name)
            .Select(d => new DepartmentResponse(d.Id, d.Name, d.Employees.Count, d.CreatedAt, d.IsHidden))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Department>> GetAllAsync(CancellationToken cancellationToken) =>
        await db.Departments.ToListAsync(cancellationToken);

    public Task<Department?> GetByIdAsync(Guid id, CancellationToken cancellationToken) =>
        db.Departments.FirstOrDefaultAsync(d => d.Id == id, cancellationToken);

    public Task<bool> NameExistsAsync(string name, CancellationToken cancellationToken) =>
        db.Departments.AnyAsync(
            d => EF.Functions.ILike(d.Name, LikeHelper.Escape(name), LikeHelper.EscapeCharacter),
            cancellationToken);

    public Task<bool> HasEmployeesAsync(Guid id, CancellationToken cancellationToken) =>
        db.Employees.AnyAsync(e => e.DepartmentId == id, cancellationToken);

    public void Add(Department department) => db.Departments.Add(department);

    public void Remove(Department department) => db.Departments.Remove(department);

    public Task SaveChangesAsync(CancellationToken cancellationToken) => db.SaveChangesAsync(cancellationToken);
}
