using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CgbSteps.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddRankings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "department_rankings",
                columns: table => new
                {
                    period = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    department_id = table.Column<Guid>(type: "uuid", nullable: false),
                    rank = table.Column<int>(type: "integer", nullable: false),
                    previous_rank = table.Column<int>(type: "integer", nullable: true),
                    member_count = table.Column<int>(type: "integer", nullable: false),
                    total_steps = table.Column<long>(type: "bigint", nullable: false),
                    average_steps = table.Column<double>(type: "double precision", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_department_rankings", x => new { x.period, x.department_id });
                });

            migrationBuilder.CreateTable(
                name: "person_rankings",
                columns: table => new
                {
                    period = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    employee_id = table.Column<Guid>(type: "uuid", nullable: false),
                    department_id = table.Column<Guid>(type: "uuid", nullable: false),
                    steps = table.Column<int>(type: "integer", nullable: false),
                    rank = table.Column<int>(type: "integer", nullable: false),
                    previous_rank = table.Column<int>(type: "integer", nullable: true),
                    department_rank = table.Column<int>(type: "integer", nullable: false),
                    previous_department_rank = table.Column<int>(type: "integer", nullable: true),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_person_rankings", x => new { x.period, x.employee_id });
                });

            migrationBuilder.CreateIndex(
                name: "ix_person_rankings_period_department_id_department_rank",
                table: "person_rankings",
                columns: new[] { "period", "department_id", "department_rank" });

            migrationBuilder.CreateIndex(
                name: "ix_person_rankings_period_rank",
                table: "person_rankings",
                columns: new[] { "period", "rank" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "department_rankings");

            migrationBuilder.DropTable(
                name: "person_rankings");
        }
    }
}
