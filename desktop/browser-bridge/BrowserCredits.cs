using System.ComponentModel;
using System.Diagnostics;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

// Account credits for the browser extension. Mirrors desktop/codex-credits.mjs and
// desktop/openrouter-credits.mjs so the web menu shows the same balances as the desktop app.
// Only normalized balances leave this process; keys and Codex sign-in data never do.
internal static class BrowserCredits
{
    private static readonly Regex Balance = new(@"^-?\d{1,20}(?:\.\d{1,12})?\z");

    private sealed class CreditException(string message) : Exception(message);

    internal static async Task<JsonObject> Read()
    {
        var codex = Collect(ReadCodex());
        var openRouter = Collect(ReadOpenRouter());
        return new JsonObject { ["codex"] = await codex, ["openrouter"] = await openRouter };
    }

    private static async Task<JsonObject> Collect(Task<JsonObject> work)
    {
        try { return new JsonObject { ["snapshot"] = await work }; }
        catch (CreditException error) { return Result.Error(error.Message); }
        catch (Exception error) when (error is IOException or HttpRequestException or JsonException or InvalidOperationException)
        {
            return Result.Error("Could not check credits. Try again.");
        }
    }

    private static string Now() => DateTime.UtcNow.ToString("O");

    private static double? Number(JsonNode? node) =>
        node is JsonValue value && value.TryGetValue<double>(out var number) && double.IsFinite(number) ? number : null;

    private static async Task<JsonObject> ReadOpenRouter()
    {
        var management = Environment.GetEnvironmentVariable("OPENROUTER_MANAGEMENT_KEY")?.Trim();
        var apiKey = Environment.GetEnvironmentVariable("OPENROUTER_API_KEY")?.Trim();
        var keySpend = string.IsNullOrEmpty(management) && !string.IsNullOrEmpty(apiKey);
        var token = string.IsNullOrEmpty(management) ? apiKey : management;
        if (string.IsNullOrEmpty(token))
            throw new CreditException("Set OPENROUTER_MANAGEMENT_KEY for account credits or OPENROUTER_API_KEY for key spend.");

        using var client = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(15) };
        using var request = new HttpRequestMessage(HttpMethod.Get,
            keySpend ? "https://openrouter.ai/api/v1/key" : "https://openrouter.ai/api/v1/credits");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        HttpResponseMessage response;
        try { response = await client.SendAsync(request); }
        catch (Exception error) when (error is HttpRequestException or TaskCanceledException)
        {
            throw new CreditException("Could not connect to OpenRouter to check credits.");
        }
        using (response)
        {
            if (response.StatusCode is System.Net.HttpStatusCode.Unauthorized or System.Net.HttpStatusCode.Forbidden)
                throw new CreditException(keySpend
                    ? "OpenRouter rejected the API key."
                    : "OpenRouter rejected the management key. Check OPENROUTER_MANAGEMENT_KEY.");
            if (!response.IsSuccessStatusCode)
                throw new CreditException($"OpenRouter credit check returned HTTP {(int)response.StatusCode}.");

            JsonNode? data;
            try { data = JsonNode.Parse(await response.Content.ReadAsStringAsync())?["data"]; }
            catch (JsonException) { data = null; }
            if (keySpend)
            {
                var (daily, weekly, monthly) = (Number(data?["usage_daily"]), Number(data?["usage_weekly"]), Number(data?["usage_monthly"]));
                if (daily is null || weekly is null || monthly is null)
                    throw new CreditException("OpenRouter did not return valid key spend.");
                return new JsonObject
                {
                    ["kind"] = "spend", ["daily"] = daily, ["weekly"] = weekly, ["monthly"] = monthly, ["checkedAt"] = Now()
                };
            }
            var (total, used) = (Number(data?["total_credits"]), Number(data?["total_usage"]));
            if (total is null || used is null || !double.IsFinite(total.Value - used.Value))
                throw new CreditException("OpenRouter did not return a valid credit balance.");
            return new JsonObject { ["kind"] = "balance", ["balance"] = total.Value - used.Value, ["checkedAt"] = Now() };
        }
    }

    private static string? FindCodex()
    {
        var onPath = (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator)
            .Select(path => path.Trim('"'))
            .Where(Path.IsPathFullyQualified)
            .Select(path => Path.Combine(path, "codex.exe"))
            .FirstOrDefault(File.Exists);
        if (onPath is not null) return onPath;
        var local = Environment.GetEnvironmentVariable("LOCALAPPDATA") ?? "";
        var installed = local.Length > 0 && Path.IsPathFullyQualified(local)
            ? Path.Combine(local, "Programs", "OpenAI", "Codex", "bin", "codex.exe")
            : "";
        return installed.Length > 0 && File.Exists(installed) ? installed : null;
    }

    private static JsonObject ParseCodex(JsonObject result)
    {
        var byId = result["rateLimitsByLimitId"]?["codex"] as JsonObject;
        var rateLimits = result["rateLimits"] as JsonObject;
        var limitId = rateLimits?["limitId"]?.ToString();
        var snapshot = byId ?? (string.IsNullOrEmpty(limitId) || limitId == "codex" ? rateLimits : null);
        var credits = snapshot?["credits"];

        var output = new JsonObject();
        if (credits?["unlimited"] is JsonValue unlimited && unlimited.TryGetValue<bool>(out var isUnlimited) && isUnlimited)
            output["kind"] = "unlimited";
        else if (credits?["balance"] is JsonValue balance && balance.TryGetValue<string>(out var text) && Balance.IsMatch(text))
        {
            output["kind"] = "balance";
            output["balance"] = text;
        }
        else if (credits?["hasCredits"] is JsonValue has && has.TryGetValue<bool>(out var hasCredits) && !hasCredits)
            output["kind"] = "none";
        else output["kind"] = "unreported";

        var limits = byId ?? rateLimits;
        var windows = new JsonArray();
        foreach (var window in new[] { limits?["primary"], limits?["secondary"] })
        {
            if (Number(window?["usedPercent"]) is not { } usedPercent || Number(window?["windowDurationMins"]) is not { } minutes)
                continue;
            windows.Add(new JsonObject { ["remaining"] = Math.Max(0, 100 - usedPercent), ["minutes"] = minutes });
        }
        output["windows"] = windows;
        output["checkedAt"] = Now();
        return output;
    }

    // Ask Codex itself so it uses its normal sign-in (including the OS credential store).
    private static async Task<JsonObject> ReadCodex()
    {
        var command = FindCodex() ?? throw new CreditException("Install the Codex CLI or add it to your PATH.");
        var info = new ProcessStartInfo(command)
        {
            UseShellExecute = false, RedirectStandardInput = true, RedirectStandardOutput = true,
            RedirectStandardError = true, CreateNoWindow = true,
            WorkingDirectory = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            StandardInputEncoding = new UTF8Encoding(false)
        };
        foreach (var arg in new[] { "app-server", "--listen", "stdio://" }) info.ArgumentList.Add(arg);
        info.Environment.Remove("ELECTRON_RUN_AS_NODE");

        using var process = new Process { StartInfo = info };
        try { process.Start(); }
        catch (Win32Exception) { throw new CreditException("The Codex CLI could not start."); }
        process.ErrorDataReceived += (_, _) => { };
        process.BeginErrorReadLine();
        process.StandardInput.NewLine = "\n";

        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        try
        {
            await process.StandardInput.WriteLineAsync(new JsonObject
            {
                ["id"] = 1, ["method"] = "initialize",
                ["params"] = new JsonObject { ["clientInfo"] = new JsonObject { ["name"] = "t3codeplus", ["version"] = "1" } }
            }.ToJsonString());
            while (await process.StandardOutput.ReadLineAsync(timeout.Token) is { } line)
            {
                JsonNode? message;
                try { message = JsonNode.Parse(line); }
                catch (JsonException) { continue; }
                if (message?["id"] is not JsonValue idValue || !idValue.TryGetValue<int>(out var id) || id is not (1 or 2)) continue;
                if (message["result"] is not JsonObject result)
                    throw new CreditException("Codex could not read credits. Check the local Codex sign-in and try again.");
                if (id == 1)
                {
                    await process.StandardInput.WriteLineAsync(new JsonObject { ["method"] = "initialized" }.ToJsonString());
                    await process.StandardInput.WriteLineAsync(
                        new JsonObject { ["id"] = 2, ["method"] = "account/rateLimits/read" }.ToJsonString());
                }
                else return ParseCodex(result);
            }
            throw new CreditException("The Codex CLI closed before reporting credits.");
        }
        catch (OperationCanceledException) { throw new CreditException("Codex timed out while checking credits."); }
        catch (IOException) { throw new CreditException("The Codex CLI connection closed."); }
        finally
        {
            try { process.StandardInput.Close(); } catch (IOException) { }
            if (!process.HasExited) process.Kill(entireProcessTree: true);
        }
    }
}
