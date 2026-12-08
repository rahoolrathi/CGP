using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CgbSteps.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddAdminOnSignUp : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "admin_on_sign_up",
                table: "employees",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "admin_on_sign_up",
                table: "employees");
        }
    }
}
