using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Invory.Migrations
{
    /// <inheritdoc />
    public partial class FixCascadeDeleteRules : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ChangeRequests_Assets_AssetId",
                table: "ChangeRequests");

            migrationBuilder.DropForeignKey(
                name: "FK_ChangeRequests_SubWorkSpaces_SubWorkspaceId",
                table: "ChangeRequests");

            migrationBuilder.DropForeignKey(
                name: "FK_ChangeRequests_WorkSpaces_WorkspaceId",
                table: "ChangeRequests");

            migrationBuilder.AddForeignKey(
                name: "FK_ChangeRequests_Assets_AssetId",
                table: "ChangeRequests",
                column: "AssetId",
                principalTable: "Assets",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_ChangeRequests_SubWorkSpaces_SubWorkspaceId",
                table: "ChangeRequests",
                column: "SubWorkspaceId",
                principalTable: "SubWorkSpaces",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_ChangeRequests_WorkSpaces_WorkspaceId",
                table: "ChangeRequests",
                column: "WorkspaceId",
                principalTable: "WorkSpaces",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ChangeRequests_Assets_AssetId",
                table: "ChangeRequests");

            migrationBuilder.DropForeignKey(
                name: "FK_ChangeRequests_SubWorkSpaces_SubWorkspaceId",
                table: "ChangeRequests");

            migrationBuilder.DropForeignKey(
                name: "FK_ChangeRequests_WorkSpaces_WorkspaceId",
                table: "ChangeRequests");

            migrationBuilder.AddForeignKey(
                name: "FK_ChangeRequests_Assets_AssetId",
                table: "ChangeRequests",
                column: "AssetId",
                principalTable: "Assets",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_ChangeRequests_SubWorkSpaces_SubWorkspaceId",
                table: "ChangeRequests",
                column: "SubWorkspaceId",
                principalTable: "SubWorkSpaces",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_ChangeRequests_WorkSpaces_WorkspaceId",
                table: "ChangeRequests",
                column: "WorkspaceId",
                principalTable: "WorkSpaces",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
