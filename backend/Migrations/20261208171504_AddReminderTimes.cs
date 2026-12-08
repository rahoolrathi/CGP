using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CgbSteps.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddReminderTimes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int[]>(
                name: "reminder_minutes",
                table: "water_settings",
                type: "integer[]",
                nullable: false,
                defaultValueSql: "'{600,720,840,960,1080,1200}'::integer[]");

            migrationBuilder.AddColumn<int[]>(
                name: "reminder_minutes",
                table: "calorie_settings",
                type: "integer[]",
                nullable: false,
                defaultValueSql: "'{480,780,1170}'::integer[]");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "reminder_minutes",
                table: "water_settings");

            migrationBuilder.DropColumn(
                name: "reminder_minutes",
                table: "calorie_settings");
        }
    }
}
