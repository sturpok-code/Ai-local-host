using System.Diagnostics;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Server.IISIntegration;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddAuthentication(IISDefaults.AuthenticationScheme);
builder.Services.AddAuthorization(o => o.FallbackPolicy = o.DefaultPolicy);
builder.Services.Configure<IISServerOptions>(o => o.MaxRequestBodySize = 256000);
var config = builder.Configuration;
var origin = config["MI_ORIGIN"] ?? "";
if (!Uri.TryCreate(origin, UriKind.Absolute, out var url) || url.Scheme != "https"
    || url.GetLeftPart(UriPartial.Authority) != origin) throw new Exception("Set MI_ORIGIN");
var node = config["MI_NODE"] ?? "";
var root = config["MI_ROOT"] ?? "";
if (!Path.IsPathFullyQualified(node) || !Path.IsPathFullyQualified(root)
    || !File.Exists(node) || !File.Exists(Path.Combine(root,"worker.mjs"))) throw new Exception("Check MI_NODE and MI_ROOT");
string[] depts = ["Legal","Finance","Project","Procurement","IT","Management","Infrastructure","Maintenance"];
var names = depts.SelectMany(d=>new[]{d,d+"Entry",d+"Manager"}).Concat(["AI","Admin","Monitor"]);
var tickets = new Tickets();
// These stores must never be published with the IIS site.
var library = Environment.GetEnvironmentVariable("MI_LIBRARY");
var metrics = config["MI_METRICS_DIR"];
var stores = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
foreach (var dir in new[] {library,metrics}) {
    if (dir is null) continue;
    if (!Path.IsPathFullyQualified(dir) || !Directory.Exists(dir))
        throw new InvalidOperationException("Set absolute private storage paths");
    var full = Path.TrimEndingDirectorySeparator(Path.GetFullPath(dir));
    if (!stores.Add(full) || full.StartsWith(Path.TrimEndingDirectorySeparator(builder.Environment.ContentRootPath), StringComparison.OrdinalIgnoreCase)
        || (File.GetAttributes(full) & FileAttributes.ReparsePoint) != 0)
        throw new InvalidOperationException("Use separate private directories outside the site");
}
var estimates = new Estimates(metrics);
var fleet = new Fleet(config["MI_PEERS"]);
var release = config["MI_RELEASE"];
var groups = names.Where(k => !string.IsNullOrWhiteSpace(config["MI_SID_" + k]))
    .ToDictionary(k => k, k => new SecurityIdentifier(config["MI_SID_" + k]!));
if (groups.Count == 0 || groups.Values.Any(s => !s.IsAccountSid()) ||
    groups.Values.Distinct().Count() != groups.Count) throw new Exception("Configure distinct AD group SIDs");
var app = builder.Build();
var slots = new SemaphoreSlim(2);
app.Use(async (ctx,next) => {
    if (!ctx.Request.IsHttps || ctx.Request.Host.Value != url.Authority) {
        ctx.Response.StatusCode = 403;
        return;
    }
    ctx.Response.Headers["Cache-Control"] = "no-store";
    ctx.Response.Headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    await next();
});
app.UseAuthentication();
app.UseAuthorization();
app.Use(async (ctx,next) => {
    if (ctx.Request.Path.Equals("/admin.html",StringComparison.OrdinalIgnoreCase)
        && (!groups.TryGetValue("Admin",out var group) || ctx.User.Identity is not WindowsIdentity wi
        || !new WindowsPrincipal(wi).IsInRole(group))) {
        ctx.Response.StatusCode=403;
        return;
    }
    await next();
});
app.UseDefaultFiles();
app.UseStaticFiles();
// Optional internal status for a separate, authenticated monitoring client.
app.MapGet("/mi-health", IResult (HttpContext ctx) => {
    if (release is null || ctx.User.Identity is not WindowsIdentity id ||
        !groups.TryGetValue("Monitor",out var group) || !new WindowsPrincipal(id).IsInRole(group))
        return Results.StatusCode(403);
    return Results.Json(new {ready=true,version=release});
});
app.MapPost("/api", async Task<IResult> (HttpContext ctx) => {
    var req = ctx.Request;
    if (req.Headers.Origin.ToString() != origin || !req.HasJsonContentType()
        || ctx.User.Identity is not WindowsIdentity id || !id.IsAuthenticated || id.IsAnonymous)
        return Results.StatusCode(403);
    var principal = new WindowsPrincipal(id);
    var roles = groups.Where(g => principal.IsInRole(g.Value)).Select(g=>g.Key).ToArray();
    if (roles.Length == 0) return Results.StatusCode(403);
    if (!slots.Wait(0)) return Results.StatusCode(429);
    using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ctx.RequestAborted);
    deadline.CancelAfter(TimeSpan.FromSeconds(110));
    var ct = deadline.Token;
    using var worker = new Process { StartInfo = new ProcessStartInfo(node) {
        WorkingDirectory = root, Arguments = "worker.mjs", UseShellExecute = false,
        RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true,
        StandardInputEncoding = new UTF8Encoding(false), StandardOutputEncoding = Encoding.UTF8,
        CreateNoWindow = true
    }};
    bool started = false;
    try {
        using var doc = await JsonDocument.ParseAsync(req.Body, cancellationToken:ct);
        var input = doc.RootElement;
        if (input.ValueKind != JsonValueKind.Object || !input.TryGetProperty("action", out var action)
            || action.ValueKind != JsonValueKind.String) return Results.BadRequest();
        var verb = action.GetString();
        if (verb=="record" && id.User is not null) return estimates.Record(id.User.Value,roles,input);
        if (verb=="fleet") {
            if (!roles.Contains("Admin")) return Results.StatusCode(403);
            return Results.Ok(new {peers=await fleet.Poll(ct),release,
                models=(config["MI_APPROVED_MODELS"]??"").Split(',',StringSplitOptions.RemoveEmptyEntries)
                  .Where(x=>System.Text.RegularExpressions.Regex.IsMatch(x,@"\A[a-zA-Z0-9][a-zA-Z0-9._-]{0,62}(:[a-zA-Z0-9._-]+)?\z") && !x.Contains("cloud",StringComparison.OrdinalIgnoreCase)).Take(20)});
        }
        if (verb is not ("admin" or "approve" or "submit" or "review" or "search" or "list")) return Results.BadRequest();
        var admin = verb == "admin";
        var approval = verb is "submit" or "approve";
        if (approval && (id.User is null || !input.TryGetProperty("task",out _) || !input.TryGetProperty("source",out _)))
            return Results.BadRequest();
        if (admin && !roles.Contains("Admin")) return Results.StatusCode(403);
        started = worker.Start();
        var output = worker.StandardOutput.ReadToEndAsync(ct);
        var errors = worker.StandardError.ReadToEndAsync(ct);
        var payload = admin
            ? estimates.Admin(roles, groups.Keys.ToArray())
            : approval ? JsonSerializer.Serialize(new { roles, request = new { action = "verify", task = input.GetProperty("task"), source = input.GetProperty("source") } })
            : JsonSerializer.Serialize(new { roles, request = input });
        await worker.StandardInput.WriteAsync(payload.AsMemory(),ct);
        worker.StandardInput.Close();
        await worker.WaitForExitAsync(ct);
        await errors;
        if (worker.ExitCode != 0) return Results.StatusCode(503);
        using var result = JsonDocument.Parse(await output);
        var status = result.RootElement.GetProperty("status").GetInt32();
        if (approval && status==200) return tickets.Process(verb!,id.User!.Value,input,result.RootElement,roles);
        if (status == 200 && action.GetString() == "review" && input.TryGetProperty("task", out var task)
            && task.ValueKind == JsonValueKind.String && result.RootElement.TryGetProperty("items", out _))
        {
            if (id.User is null) return Results.StatusCode(403);
            var response=JsonSerializer.Deserialize<Dictionary<string,JsonElement>>(result.RootElement)!;
            response["feedback"]=JsonSerializer.SerializeToElement(estimates.Issue(id.User.Value,roles,task.GetString()!));
            return Results.Json(response);
        }
        return Results.Json(result.RootElement.Clone(), statusCode:status);
    } catch (JsonException) { return Results.BadRequest(); }
      catch (Exception) { return Results.StatusCode(503); }
    finally {
        slots.Release();
        if (started && !worker.HasExited) worker.Kill(true);
    }
});
app.Run();
