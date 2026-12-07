# syntax=docker/dockerfile:1

# Build: restore first so package downloads are cached until a project file changes.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY global.json Directory.Build.props Directory.Packages.props CgbSteps.Api.csproj ./
RUN dotnet restore CgbSteps.Api.csproj
COPY . .
RUN dotnet publish CgbSteps.Api.csproj -c Release -o /app --no-restore /p:UseAppHost=false

# Run: chiseled image (no shell, no package manager, non-root). "extra" adds ICU and time zones,
# which the app needs for Arabic formatting and the Asia/Qatar day boundary.
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled-extra AS runtime
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_HTTP_PORTS=8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_gcServer=0
EXPOSE 8080
USER app
ENTRYPOINT ["dotnet", "CgbSteps.Api.dll"]
