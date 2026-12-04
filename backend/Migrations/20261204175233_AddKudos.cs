using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace CgbSteps.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddKudos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "kudos_posts",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    seq = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityAlwaysColumn),
                    author_id = table.Column<Guid>(type: "uuid", nullable: false),
                    value = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    message = table.Column<string>(type: "character varying(280)", maxLength: 280, nullable: false),
                    sticker = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    equal_split = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    hidden_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    hidden_reason = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_kudos_posts", x => x.id);
                    table.ForeignKey(
                        name: "fk_kudos_posts_employees_author_id",
                        column: x => x.author_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "kudos_coin_events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    post_id = table.Column<Guid>(type: "uuid", nullable: false),
                    giver_id = table.Column<Guid>(type: "uuid", nullable: false),
                    is_gift = table.Column<bool>(type: "boolean", nullable: false),
                    coins = table.Column<int>(type: "integer", nullable: false),
                    recipient_ids = table.Column<List<Guid>>(type: "uuid[]", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_kudos_coin_events", x => x.id);
                    table.ForeignKey(
                        name: "fk_kudos_coin_events_employees_giver_id",
                        column: x => x.giver_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_kudos_coin_events_kudos_post_post_id",
                        column: x => x.post_id,
                        principalTable: "kudos_posts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "kudos_comments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    post_id = table.Column<Guid>(type: "uuid", nullable: false),
                    author_id = table.Column<Guid>(type: "uuid", nullable: false),
                    text = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    hidden_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_kudos_comments", x => x.id);
                    table.ForeignKey(
                        name: "fk_kudos_comments_employees_author_id",
                        column: x => x.author_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_kudos_comments_kudos_post_post_id",
                        column: x => x.post_id,
                        principalTable: "kudos_posts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "kudos_recipients",
                columns: table => new
                {
                    post_id = table.Column<Guid>(type: "uuid", nullable: false),
                    employee_id = table.Column<Guid>(type: "uuid", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false),
                    from_kudos = table.Column<int>(type: "integer", nullable: false),
                    from_gifts = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_kudos_recipients", x => new { x.post_id, x.employee_id });
                    table.ForeignKey(
                        name: "fk_kudos_recipients_employees_employee_id",
                        column: x => x.employee_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_kudos_recipients_kudos_posts_post_id",
                        column: x => x.post_id,
                        principalTable: "kudos_posts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "kudos_reactions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    post_id = table.Column<Guid>(type: "uuid", nullable: false),
                    comment_id = table.Column<Guid>(type: "uuid", nullable: true),
                    employee_id = table.Column<Guid>(type: "uuid", nullable: false),
                    emoji = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_kudos_reactions", x => x.id);
                    table.ForeignKey(
                        name: "fk_kudos_reactions_employees_employee_id",
                        column: x => x.employee_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_kudos_reactions_kudos_comments_comment_id",
                        column: x => x.comment_id,
                        principalTable: "kudos_comments",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_kudos_reactions_kudos_posts_post_id",
                        column: x => x.post_id,
                        principalTable: "kudos_posts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "kudos_reports",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    post_id = table.Column<Guid>(type: "uuid", nullable: false),
                    comment_id = table.Column<Guid>(type: "uuid", nullable: true),
                    reporter_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reason = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    resolved_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_kudos_reports", x => x.id);
                    table.ForeignKey(
                        name: "fk_kudos_reports_employees_reporter_id",
                        column: x => x.reporter_id,
                        principalTable: "employees",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_kudos_reports_kudos_comments_comment_id",
                        column: x => x.comment_id,
                        principalTable: "kudos_comments",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_kudos_reports_kudos_posts_post_id",
                        column: x => x.post_id,
                        principalTable: "kudos_posts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_kudos_coin_events_giver_id",
                table: "kudos_coin_events",
                column: "giver_id");

            migrationBuilder.CreateIndex(
                name: "ix_kudos_coin_events_post_id",
                table: "kudos_coin_events",
                column: "post_id");

            migrationBuilder.CreateIndex(
                name: "ix_kudos_comments_author_id",
                table: "kudos_comments",
                column: "author_id");

            migrationBuilder.CreateIndex(
                name: "ix_kudos_comments_post_id",
                table: "kudos_comments",
                column: "post_id");

            migrationBuilder.CreateIndex(
                name: "ix_kudos_posts_author_id",
                table: "kudos_posts",
                column: "author_id");

            migrationBuilder.CreateIndex(
                name: "ix_kudos_posts_seq",
                table: "kudos_posts",
                column: "seq",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_kudos_reactions_comment_id",
                table: "kudos_reactions",
                column: "comment_id");

            migrationBuilder.CreateIndex(
                name: "ix_kudos_reactions_employee_id",
                table: "kudos_reactions",
                column: "employee_id");

            migrationBuilder.CreateIndex(
                name: "ix_kudos_reactions_post_id_comment_id_employee_id_emoji",
                table: "kudos_reactions",
                columns: new[] { "post_id", "comment_id", "employee_id", "emoji" },
                unique: true)
                .Annotation("Npgsql:NullsDistinct", false);

            migrationBuilder.CreateIndex(
                name: "ix_kudos_recipients_employee_id",
                table: "kudos_recipients",
                column: "employee_id");

            migrationBuilder.CreateIndex(
                name: "ix_kudos_reports_comment_id",
                table: "kudos_reports",
                column: "comment_id");

            migrationBuilder.CreateIndex(
                name: "ix_kudos_reports_post_id_comment_id_reporter_id",
                table: "kudos_reports",
                columns: new[] { "post_id", "comment_id", "reporter_id" },
                unique: true)
                .Annotation("Npgsql:NullsDistinct", false);

            migrationBuilder.CreateIndex(
                name: "ix_kudos_reports_reporter_id",
                table: "kudos_reports",
                column: "reporter_id");

            migrationBuilder.CreateIndex(
                name: "ix_kudos_reports_resolved_at",
                table: "kudos_reports",
                column: "resolved_at");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "kudos_coin_events");

            migrationBuilder.DropTable(
                name: "kudos_reactions");

            migrationBuilder.DropTable(
                name: "kudos_recipients");

            migrationBuilder.DropTable(
                name: "kudos_reports");

            migrationBuilder.DropTable(
                name: "kudos_comments");

            migrationBuilder.DropTable(
                name: "kudos_posts");
        }
    }
}
