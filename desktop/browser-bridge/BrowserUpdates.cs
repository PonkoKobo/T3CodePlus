using System.Diagnostics;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.Win32;

internal static class BrowserUpdates
{
    private const string Host = "com.t3codeplus.updates";
    private const string Executable = "T3PlusUpdates.exe";
    private const string Repository = "PonkoKobo/t3codeplus";
    private const string FirefoxId = "t3codeplus@unofficial.addon";
    private static readonly string[] Browsers = ["chrome", "edge", "firefox"];
    private static readonly Regex VersionPattern = new(@"^(0|[1-9][0-9]{0,4})\.(0|[1-9][0-9]{0,4})\.(0|[1-9][0-9]{0,4})\z");
    private static string ManifestPath(string directory, string browser) => Path.Combine(directory, $"{Host}.{browser}.json");
    internal static bool IsUpdateHost => string.Equals(Path.GetFileName(Environment.ProcessPath), Executable, StringComparison.OrdinalIgnoreCase);

    internal static async Task Register(string[] args)
    {
        var browser = "firefox";
        var id = FirefoxId;
        var folder = "";
        if (args is not ["firefox"])
        {
            if (args is not [string chromium, string chromiumId, string unpacked] || chromium is not ("chrome" or "edge") ||
                chromiumId.Length != 32 || !chromiumId.All(c => c is >= 'a' and <= 'p'))
                throw new ArgumentException("Usage: register-updates firefox or register-updates <chrome|edge> <extension ID> <unpacked extension folder>");
            browser = chromium;
            id = chromiumId;
            folder = Path.TrimEndingDirectorySeparator(Path.GetFullPath(unpacked));
            if (Path.GetDirectoryName(folder) is null ||
                Environment.ProcessPath!.StartsWith(folder + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                throw new ArgumentException("Choose the unpacked browser extension folder.");
            ReadManifest(folder, browser);
        }

        var gh = (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator)
            .Select(path => path.Trim('"'))
            .Where(Path.IsPathFullyQualified)
            .Select(path => Path.Combine(path, "gh.exe"))
            .FirstOrDefault(File.Exists) ?? throw new ArgumentException("Install GitHub CLI and run gh auth login.");
        await RunGitHub(gh, "api", $"repos/{Repository}/releases/latest", "--jq", ".tag_name");

        var directory = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "T3CodePlus", "WebUpdates");
        Directory.CreateDirectory(directory);
        var exe = Path.Combine(directory, Executable);
        if (!string.Equals(Environment.ProcessPath, exe, StringComparison.OrdinalIgnoreCase))
        {
            var temp = exe + "." + Guid.NewGuid().ToString("N");
            try
            {
                File.Copy(Environment.ProcessPath!, temp);
                File.Move(temp, exe, overwrite: true);
            }
            finally { File.Delete(temp); }
        }

        var manifestPath = ManifestPath(directory, browser);
        var config = new JsonObject
        {
            ["name"] = Host, ["description"] = "T3CodePlus release updates",
            ["path"] = exe, ["type"] = "stdio"
        };
        if (browser == "firefox") config["allowed_extensions"] = new JsonArray(id);
        else config["allowed_origins"] = new JsonArray($"chrome-extension://{id}/");
        // Keep the updater's local configuration out of the browser's native host manifest.
        File.WriteAllText(manifestPath + ".config", JsonSerializer.Serialize(new[] { folder, gh }));
        File.WriteAllText(manifestPath, config.ToJsonString());
        var vendor = browser switch { "chrome" => @"Google\Chrome", "edge" => @"Microsoft\Edge", _ => "Mozilla" };
        using var key = Registry.CurrentUser.CreateSubKey($@"Software\{vendor}\NativeMessagingHosts\{Host}");
        key.SetValue(null, manifestPath);
        Console.WriteLine("Open Plus extension Options and select Connect updater.");
    }

    internal static async Task<JsonObject> Handle(string[] args, JsonObject request)
    {
        try
        {
            foreach (var browser in Browsers)
            {
                var path = ManifestPath(AppContext.BaseDirectory, browser);
                if (!File.Exists(path)) continue;
                var manifest = JsonNode.Parse(File.ReadAllText(path));
                var allowed = browser == "firefox"
                    // Firefox passes the native manifest's path and the add-on ID.
                    ? args is [string invokedPath, FirefoxId] &&
                      string.Equals(invokedPath, path, StringComparison.OrdinalIgnoreCase) &&
                      manifest?["allowed_extensions"]?[0]?.GetValue<string>() == FirefoxId
                    : args.Length > 0 && manifest?["allowed_origins"]?[0]?.GetValue<string>() == args[0];
                if (!allowed) continue;
                // Credits need only the registered extension, not the updater's folder or GitHub CLI.
                if (request["op"]?.GetValue<string>() == "credits") return await BrowserCredits.Read();
                var config = JsonSerializer.Deserialize<string[]>(File.ReadAllText(path + ".config"));
                if (config is not [string folder, string gh]) break;
                return browser == "firefox" ? await CheckFirefox(gh, request) : await Update(browser, folder, gh, request);
            }
            return Result.Error("Register this extension with the Plus updater first.");
        }
        catch (ArgumentException error) { return Result.Error(error.Message); }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or JsonException or InvalidOperationException)
        {
            return Result.Error("Could not read or update the unpacked Plus folder. Check the folder and try again.");
        }
    }

    private static Version? ParseVersion(string? value)
    {
        if (value is null || !VersionPattern.IsMatch(value) || !Version.TryParse(value, out var version) ||
            version.Major > 65535 || version.Minor > 65535 || version.Build > 65535) return null;
        return version;
    }

    private sealed record Release(Version Version, string Tag, HashSet<string?> Assets)
    {
        internal bool FirefoxSigned => Assets.Contains($"T3CodePlus-extension-firefox-{Version}.xpi");
    }

    private static Release? ParseRelease(JsonNode? release)
    {
        var tag = release?["tag_name"]?.GetValue<string>() ?? "";
        var version = tag.StartsWith('v') ? ParseVersion(tag[1..]) : null;
        if (version is null) return null;
        var assets = release?["assets"]?.AsArray().Select(item => item?.GetValue<string>()).ToHashSet() ?? [];
        return new Release(version, tag, assets);
    }

    private static async Task<Release> LatestRelease(string gh)
    {
        var result = await RunGitHub(gh, "api", $"repos/{Repository}/releases/latest",
            "--jq", "{tag_name, assets: [.assets[].name]}");
        return ParseRelease(JsonNode.Parse(result)) ?? throw new ArgumentException("GitHub did not return a stable Plus version.");
    }

    private static async Task<JsonObject> CheckFirefox(string gh, JsonObject request)
    {
        var loaded = ParseVersion(request["version"]?.GetValue<string>());
        if (request["op"]?.GetValue<string>() != "check" || loaded is null)
            return Result.Error("Firefox installs signed updates through its Add-ons Manager.");
        var release = await LatestRelease(gh);
        if (release.Version <= loaded) return new JsonObject { ["state"] = "current", ["version"] = loaded.ToString() };
        var signed = release.FirefoxSigned ? release : await LatestSignedFirefox(gh, loaded);
        return new JsonObject
        {
            ["state"] = signed is null ? "awaiting-signature" : "signed-update",
            ["version"] = (signed ?? release).Version.ToString()
        };
    }

    private static async Task<Release?> LatestSignedFirefox(string gh, Version installed)
    {
        var result = await RunGitHub(gh, "api", "--paginate", $"repos/{Repository}/releases?per_page=100", "--jq",
            ".[] | select(.draft == false and .prerelease == false) | {tag_name, assets: [.assets[].name]}");
        return result.Split('\n', StringSplitOptions.RemoveEmptyEntries)
            .Select(line => ParseRelease(JsonNode.Parse(line)))
            .Where(release => release is not null && release.Version > installed && release.FirefoxSigned)
            .MaxBy(release => release!.Version);
    }

    private static JsonObject ReadManifest(string folder, string browser)
    {
        if ((File.GetAttributes(folder) & FileAttributes.ReparsePoint) != 0)
            throw new ArgumentException("Choose an unpacked extension folder on disk.");
        var manifest = JsonNode.Parse(File.ReadAllText(Path.Combine(folder, "manifest.json"))) as JsonObject;
        var worker = browser == "chrome" ? "chrome-background.js" : "background.js";
        if (manifest?["name"]?.GetValue<string>() != "T3CodePlus (unofficial)" ||
            manifest["background"]?["service_worker"]?.GetValue<string>() != worker ||
            manifest["background"]?["scripts"] is not null || manifest["browser_specific_settings"] is not null ||
            ParseVersion(manifest["version"]?.GetValue<string>()) is null)
            throw new ArgumentException($"Choose the unpacked Plus {browser} release folder.");
        return manifest;
    }

    private static async Task<JsonObject> Update(string browser, string folder, string gh, JsonObject request)
    {
        var op = request["op"]?.GetValue<string>();
        var loaded = ParseVersion(request["version"]?.GetValue<string>());
        if (op is not ("check" or "install") || loaded is null) return Result.Error("Invalid update request.");

        // Keep the lock and rollback folder outside the loaded extension directory.
        var backup = folder + ".t3p-previous";
        using var updateLock = new FileStream(backup + ".lock", FileMode.OpenOrCreate, FileAccess.ReadWrite,
            FileShare.None, 1, FileOptions.DeleteOnClose);
        if (!Directory.Exists(folder) && Directory.Exists(backup)) Directory.Move(backup, folder);
        var manifest = ReadManifest(folder, browser);
        var installed = ParseVersion(manifest["version"]?.GetValue<string>())!;
        if (installed > loaded) return new JsonObject { ["state"] = "reload", ["version"] = installed.ToString() };
        if (installed != loaded) return Result.Error("The registered folder has a different version. Register the folder loaded in this browser.");

        var release = await LatestRelease(gh);
        var latest = release.Version;
        if (latest <= installed) return new JsonObject { ["state"] = "current", ["version"] = installed.ToString() };

        var asset = $"T3CodePlus-extension-{browser}-{latest}.zip";
        if (!release.Assets.Contains(asset) || !release.Assets.Contains("SHA256SUMS.txt"))
            return Result.Error($"GitHub has v{latest}, but its verified {browser} package is unavailable.");
        if (op == "check" || request["target"]?.GetValue<string>() != latest.ToString())
            return new JsonObject { ["state"] = "available", ["version"] = latest.ToString() };

        await Install(browser, folder, backup, gh, release.Tag, asset, latest, manifest);
        return new JsonObject { ["state"] = "reload", ["version"] = latest.ToString() };
    }

    private static async Task Install(string browser, string folder, string backup, string gh, string tag,
        string asset, Version latest, JsonObject manifest)
    {
        var staging = Directory.CreateTempSubdirectory("t3p-update-").FullName;
        var extracted = folder + ".t3p-stage-" + Guid.NewGuid().ToString("N");
        try
        {
            await RunGitHub(gh, "release", "download", tag, "--repo", Repository, "--dir", staging,
                "--pattern", asset, "--pattern", "SHA256SUMS.txt");
            var archive = Path.Combine(staging, asset);
            var checksums = File.ReadLines(Path.Combine(staging, "SHA256SUMS.txt"));
            var expected = checksums.Select(line => line.Split("  ", 2))
                .SingleOrDefault(pair => pair.Length == 2 && pair[1] == asset)?[0];
            using (var stream = File.OpenRead(archive))
                if (!string.Equals(expected, Convert.ToHexString(SHA256.HashData(stream)), StringComparison.OrdinalIgnoreCase))
                    throw new ArgumentException("The downloaded Plus package failed its checksum.");

            ZipFile.ExtractToDirectory(archive, extracted);
            var next = ReadManifest(extracted, browser);
            if (next["version"]?.GetValue<string>() != latest.ToString() ||
                !JsonNode.DeepEquals(next["key"], manifest["key"]) || !File.Exists(Path.Combine(extracted, "core.js")))
                throw new ArgumentException("The downloaded package does not match this extension or release.");

            if (Directory.Exists(backup))
            {
                ReadManifest(backup, browser);
                // Preserve the previous snapshot, including any files added by the owner.
                Directory.Move(backup, backup + "-" + Guid.NewGuid().ToString("N"));
            }
            Directory.Move(folder, backup);
            try { Directory.Move(extracted, folder); }
            catch
            {
                Directory.Move(backup, folder);
                throw;
            }
        }
        finally
        {
            if (Directory.Exists(extracted)) Directory.Delete(extracted, recursive: true);
            Directory.Delete(staging, recursive: true);
        }
    }

    private static async Task<string> RunGitHub(string gh, params string[] args)
    {
        var info = new ProcessStartInfo(gh)
        {
            UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true, CreateNoWindow = true,
            WorkingDirectory = AppContext.BaseDirectory
        };
        info.Environment["GH_PROMPT_DISABLED"] = "1";
        info.Environment["GH_HOST"] = "github.com";
        foreach (var arg in args) info.ArgumentList.Add(arg);
        using var process = new Process { StartInfo = info };
        try { process.Start(); }
        catch (System.ComponentModel.Win32Exception) { throw new ArgumentException("Install GitHub CLI and register the Plus updater again."); }

        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(25));
        var output = process.StandardOutput.ReadToEndAsync();
        var error = process.StandardError.ReadToEndAsync();
        try { await process.WaitForExitAsync(timeout.Token); }
        catch (OperationCanceledException)
        {
            if (!process.HasExited) process.Kill(entireProcessTree: true);
            throw new ArgumentException("The GitHub release request timed out. Try again.");
        }
        await error;
        if (process.ExitCode != 0)
            throw new ArgumentException("GitHub release request failed. Check your connection and GitHub CLI sign-in (gh auth status).");
        return (await output).Trim();
    }
}
