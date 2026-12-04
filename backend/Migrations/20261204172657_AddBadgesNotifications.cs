using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace CgbSteps.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddBadgesNotifications : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "badge_definitions",
                columns: table => new
                {
                    id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    category = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    tier = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    icon = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    coins = table.Column<int>(type: "integer", nullable: false),
                    target = table.Column<long>(type: "bigint", nullable: false),
                    unit = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    metric = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    sort_order = table.Column<int>(type: "integer", nullable: false),
                    is_enabled = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_badge_definitions", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "notification_preferences",
                columns: table => new
                {
                    employee_id = table.Column<Guid>(type: "uuid", nullable: false),
                    kudos = table.Column<bool>(type: "boolean", nullable: false),
                    badges = table.Column<bool>(type: "boolean", nullable: false),
                    challenges = table.Column<bool>(type: "boolean", nullable: false),
                    goal = table.Column<bool>(type: "boolean", nullable: false),
                    water = table.Column<bool>(type: "boolean", nullable: false),
                    news = table.Column<bool>(type: "boolean", nullable: false),
                    quiet_hours = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_notification_preferences", x => x.employee_id);
                    table.ForeignKey(
                        name: "fk_notification_preferences_employees_employee_id",
                        column: x => x.employee_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "notifications",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    employee_id = table.Column<Guid>(type: "uuid", nullable: false),
                    type = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    read_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    params_json = table.Column<string>(type: "jsonb", nullable: false),
                    actor_initials = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: true),
                    actor_id = table.Column<Guid>(type: "uuid", nullable: true),
                    coins = table.Column<int>(type: "integer", nullable: true),
                    target_id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_notifications", x => x.id);
                    table.ForeignKey(
                        name: "fk_notifications_employees_employee_id",
                        column: x => x.employee_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "employee_badges",
                columns: table => new
                {
                    employee_id = table.Column<Guid>(type: "uuid", nullable: false),
                    badge_id = table.Column<string>(type: "character varying(64)", nullable: false),
                    progress = table.Column<long>(type: "bigint", nullable: false),
                    earned_on = table.Column<DateOnly>(type: "date", nullable: true),
                    seen_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    shared_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_employee_badges", x => new { x.employee_id, x.badge_id });
                    table.ForeignKey(
                        name: "fk_employee_badges_badge_definitions_badge_id",
                        column: x => x.badge_id,
                        principalTable: "badge_definitions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_employee_badges_employees_employee_id",
                        column: x => x.employee_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "badge_definitions",
                columns: new[] { "id", "category", "coins", "icon", "is_enabled", "metric", "sort_order", "target", "tier", "unit" },
                values: new object[,]
                {
                    { "appreciated", "kudos", 100, "star", true, "KudosReceived", 15, 50L, "gold", "kudos" },
                    { "champion", "challenges", 150, "crown", true, "ChallengeWins", 11, 1L, "gold", "wins" },
                    { "club100k", "steps", 50, "route", true, "TotalSteps", 2, 100000L, "silver", "steps" },
                    { "earlyBird", "steps", 50, "sun", true, "EarlyMornings", 5, 10L, "silver", "mornings" },
                    { "first10k", "steps", 20, "footprints", true, "TenKDays", 1, 1L, "bronze", "days" },
                    { "firstChallenge", "challenges", 20, "flag", true, "ChallengesFinished", 9, 1L, "bronze", "challenges" },
                    { "firstKudos", "kudos", 20, "heart", true, "KudosSent", 13, 1L, "bronze", "kudos" },
                    { "generous", "kudos", 50, "gift", true, "GiftsSent", 14, 20L, "silver", "gifts" },
                    { "halfMillion", "steps", 100, "mountain", true, "TotalSteps", 3, 500000L, "gold", "steps" },
                    { "million", "steps", 200, "crown", true, "TotalSteps", 4, 1000000L, "gold", "steps" },
                    { "podium", "challenges", 75, "trophy", true, "ChallengePodiums", 10, 1L, "silver", "challenges" },
                    { "streak3", "streaks", 20, "flame", true, "BestStreak", 6, 3L, "bronze", "days" },
                    { "streak30", "streaks", 150, "zap", true, "BestStreak", 8, 30L, "gold", "days" },
                    { "streak7", "streaks", 50, "flame", true, "BestStreak", 7, 7L, "silver", "days" },
                    { "teamPlayer", "challenges", 100, "users", true, "DepartmentRaces", 12, 5L, "special", "races" }
                });

            migrationBuilder.CreateIndex(
                name: "ix_employee_badges_badge_id",
                table: "employee_badges",
                column: "badge_id");

            migrationBuilder.CreateIndex(
                name: "ix_notifications_created_at",
                table: "notifications",
                column: "created_at");

            migrationBuilder.CreateIndex(
                name: "ix_notifications_employee_id_created_at",
                table: "notifications",
                columns: new[] { "employee_id", "created_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "employee_badges");

            migrationBuilder.DropTable(
                name: "notification_preferences");

            migrationBuilder.DropTable(
                name: "notifications");

            migrationBuilder.DropTable(
                name: "badge_definitions");
        }
    }
}
