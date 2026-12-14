# Invory

Invory is a web application for keeping track of assets (equipment, furniture, tools and similar items) in registers. An administrator keeps the list of assets. Other people can be invited to check part of that list and report what they find. The administrator then approves or rejects each report, and every change is written to a history log.

> **University coursework.** Invory was made as a university course project. It is not intended to be published, deployed or hosted anywhere. It is meant to be run locally for study and demonstration only.

## Features

- **Accounts.** Sign up and log in with an email and password. There is no email confirmation step.
- **Registers.** Create registers, edit their name and description, or delete them with everything in them. The person who creates a register is its administrator.
- **Assets.** Add, edit and archive assets. Each asset has a name, inventory number, location, person responsible, quantity and status (active, in repair, written off or archived). Search and filter by status.
- **Import and export.** Add many assets at once from a CSV or Excel file, with a preview of which rows will be skipped and why. Export selected assets, or all of them, to CSV or Excel.
- **Subregisters.** Share only part of a register, for example the assets in one room, with chosen people. Deleting a subregister keeps its assets in the register.
- **Invitations.** Create an invitation link for a subregister with a role and an end date, and send it to a colleague yourself.
- **Asset checks and requests.** Participants confirm that an asset is present, report it missing or moved, or propose writing it off (all of it or only part of the quantity). The administrator approves or rejects each request; a rejection needs a reason.
- **History.** A read-only log of who did what and when: assets added or changed, requests decided, access changed.

The user interface is in Bulgarian.

## Roles

| Role | What they can do |
|---|---|
| Administrator | Manages a register, its assets, subregisters and invitations, and decides on requests. |
| Participant | Sees the assets in a subregister, checks them and sends requests. |
| Guest | Can only view and search the assets in a subregister. |

## Technology

- **Frontend** (`frontend/`): React, Vite and Tailwind CSS, with TanStack Query for server data. It can also run on its own with a built-in mock server (MSW) that keeps test data in the browser.
- **Backend** (`Invory/`): ASP.NET Core (.NET 10) minimal API in C#, Entity Framework Core with SQL Server, JWT authentication and Swagger UI for the API documentation.

## Project structure

```
Invory/            ASP.NET Core API (endpoints, models, migrations, validators)
Invory.slnx        .NET solution file
frontend/          React application
frontend/docs/     Screen tour, plain-language API guide and openapi.yaml
```

## Running it locally

**Frontend only (no backend needed).** This is the quickest way to try the application:

```sh
cd frontend
cp .env.example .env
npm ci
npm run dev
```

Open the address that Vite prints and create an account. All data stays in that browser.

**With the backend.** You need the .NET 10 SDK, a SQL Server instance and the `dotnet-ef` tool. The connection string in `Invory/appsettings.json` points to SQL Server LocalDB. To use another server, override `ConnectionStrings:DefaultConnection`, for example with user secrets. Then run, from the project root:

```sh
dotnet ef database update --project Invory
dotnet run --project Invory --launch-profile http
```

The API runs on `http://localhost:5207`. In `frontend/.env`, set `VITE_API_MODE=api` and start the frontend as above.

More detail, including the test commands, is in [frontend/README.md](frontend/README.md).
