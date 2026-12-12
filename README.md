# T3CodePlus

Switch models, adjust effort and speed, annotate a video frame, and turn project notes into tasks inside [T3 Code](https://t3.codes).

**Unofficial community add-on.** T3CodePlus is independent of T3 Tools, Inc.

**[Download the latest release](https://github.com/PonkoKobo/T3CodePlus/releases/latest)** · [Desktop](#desktop-app) · [Browser extensions](#browser-extension-web-app-and-t3-connect)

[See the animated walkthrough](SHOWCASE.md) · [Install](#install) · [Shortcuts and features](#features) · [Privacy](#privacy-and-permissions)

<a href="SHOWCASE.md"><img src="assets/cover.png" width="600" alt="Model wheel, effort and speed controls, and an annotated video frame"></a>

## Quick start

| What you want to do | How to do it |
| --- | --- |
| Choose a favorite model | Hold Ctrl + Alt, point or scroll, then release |
| Change effort and speed | Hold Alt until the meter appears. Use ↑ ↓ for effort and ← → for speed |
| Switch projects | Hold Ctrl + Shift, choose a project and release |
| Mark up an image | Press Shift + A in a preview or paste into Plus → Tools |
| Keep a project note | Press Ctrl + backtick, then use Add to Kanban to create a task |
| See shortcuts for the current view | Open Plus → Shortcuts |

On Mac, use Option for Alt. Speed choices come from the active model. Faster modes can increase usage.

## Install

Choose one ZIP below. The desktop add-on uses your installed copy of T3 Code. The browser extensions work with the web app and T3 Connect.

| Download | Install |
| --- | --- |
| [Desktop ZIP](https://github.com/PonkoKobo/T3CodePlus/releases/download/v0.1.0/T3CodePlus-0.1.0.zip) | Extract and run `install.cmd` on Windows, `install.command` on macOS or `./install.sh` on Linux. [Desktop guide](#desktop-app) |
| [Chrome extension ZIP](https://github.com/PonkoKobo/T3CodePlus/releases/download/v0.1.0/T3CodePlus-extension-chrome-0.1.0.zip) | Extract, open `chrome://extensions`, enable Developer mode and choose **Load unpacked**. |
| [Edge extension ZIP](https://github.com/PonkoKobo/T3CodePlus/releases/download/v0.1.0/T3CodePlus-extension-edge-0.1.0.zip) | Extract, open `edge://extensions`, enable Developer mode and choose **Load unpacked**. |
| [Firefox extension ZIP](https://github.com/PonkoKobo/T3CodePlus/releases/download/v0.1.0/T3CodePlus-extension-firefox-0.1.0.zip) | Temporary install. In `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select the ZIP. |

For permanent Firefox installs, check the [latest release](https://github.com/PonkoKobo/T3CodePlus/releases/latest) for a signed XPI. [Browser setup and updates](#browser-extension-web-app-and-t3-connect)

Desktop compatibility checks cover T3 Code 0.1.12 through 0.1.15. If your version is newer, the add-on starts paused. **Try my features** enables general tools for the current window. Version-specific fixes stay off until checked.

## Privacy and permissions

- **Account balances** are checked on request. On Windows browsers, connect the updater and separately enable **Allow local balance checks** in extension Options. This returns usage and balances to the current T3 page. Enable only on trusted sites.
- **Remote balances** require separate desktop permission for the current project. Anyone with access to its shared folder can read the last result. Turning sharing off stops future responses.
- **Browser sharing** requires setup and approval for each session. Check the selected tab and agent before sharing. Stop sharing from the extension popup.
- **Launchers** start empty. Configure only trusted local commands. Project note sync, shortcut sync and automatic update installation are optional.
- **Web permissions** cover the T3 web app and additional sites you explicitly allow. Only add addresses you trust. The desktop add-on uses the host telemetry setting unless you change it.

## Features

Open **Plus** in the T3 Code title bar on desktop or in a browser with the extension. Type to filter the current tab. Press **/** to return to search, **↑ / ↓** to move between tools, **Enter** to run the selected tool or first match, and **Esc** to clear search or go back. Use **← / →** on a focused tab to switch tabs.

Wheel shortcuts for models, effort and projects work over the chat workspace. Menus, dialogs, text editors, Notes, terminals and the composer keep their own scrolling.

- **Compact button.** In Thread Details under Context, click **Compact context** or press **Shift+C** outside
  text fields and the terminal. Both run the same `/compact` action when it is available.
- **Context budget guard.** When a chat already holds more tokens than your budget (200k by default,
  kept under ¾ of a smaller model's window and under the provider's own auto-compact point), sending
  asks first: **Compact first**, **Send anyway**, or **Cancel**. Your message stays in the box, and the
  guard skips slash commands, busy threads, and sends T3 Code already compacts itself. Set a budget for this chat, this model, or all models from the dialog or with **Edit** under Context in Thread Details.
- **Plan / Build.** On T3 Code 0.1.13 through 0.1.15, select **Plan** or **Build** next to the Codex or Claude model picker.
  The highlighted button shows the current mode. Once a plan is ready, type a follow-up to keep planning, or
  press **Enter** with an empty composer or click **Implement** to start building.
  Use **Plus → Settings → Chat & images → Plan and Build modes** to turn these controls on or off.
- **Screenshots and video.** Open **Plus → Tools → Annotate screenshot** and paste, drop or open
  an image. You can also paste an image directly into **Tools**. In an image preview, click **Annotate**.
  In a video, click the **camera** beside volume to pause and annotate that frame. Smaller players
  and browsers without space in the control bar show it in the upper left. **Shift+A** also works
  on expanded images, in the gallery and on focused videos, including native fullscreen.
  Enable **Open images directly in annotation mode** in **Settings → Chat & images** to skip the preview.
- **Pan and zoom.** The editor starts in **Pan** (H). Scroll or drag to navigate a zoomed image.
  Ctrl/Cmd+scroll zooms at the pointer. Ctrl/Cmd+plus or minus zooms at the center. Ctrl/Cmd+0 fits
  the image. Hold Space while drawing to pan temporarily.
- **Comments and ink.** Select **Comment** (N), then click a point. **Arrow** (A) and **Box** (B)
  also open numbered notes. **Pen** (P) draws without numbers. Enter saves a note and Shift+Enter
  inserts a line. Click a number or note to edit it. In Pan, drag a badge or stroke to move a mark.
  Change **Start #** to continue numbering an existing screenshot. **Pick** (I) samples the original
  pixel under a mark. The ink menu has swatches, custom hex, **Copy hex** and a button to recolor
  the selection. Delete or Backspace removes the selected mark. Ctrl/Cmd+Z undoes edits and
  Ctrl/Cmd+Shift+Z or Ctrl+Y redoes them. These keys keep their text-editing behavior inside notes.
- **Add to draft** (Ctrl/Cmd+Enter) attaches a PNG and appends the notes to the original chat without
  sending. Reopen the image **from the draft** and choose **Update draft** to replace that attachment
  and its generated notes in place. If you changed the note block by hand, Plus protects your edits.
  **Copy image** copies the marked PNG. Reopening a matching PNG on the same profile restores
  editable marks when browser storage is available. Esc closes the current layer. Right-click the
  canvas to close, with a confirmation for unsaved work.
- **Effort shortcuts.** Alt+1 through Alt+7 (Option+1 through Option+7 on macOS) pick the current
  model’s available levels from lowest to highest. On seven-level Astra models, Alt+7 picks
  persistent. Hold Alt/Option to see your effort switcher, or use
  Alt/Option+scroll to open it immediately. **Bottom up** raises effort with ↑ or scroll up.
  **Top down** puts Low at the top and raises effort with ↓ or scroll down. This preference stays
  on this device. Digits keep their values. While the switcher is open, **← / →** preview the model’s response speed.
  Release Alt/Option to apply both choices or press Esc to cancel. Faster tiers can increase usage.
  Without speed choices, ← / → still change effort. Quick Alt/Option+arrow keeps its normal behavior.
  The Current label or check mark stays on the saved level during
  preview. Release Alt/Option to apply the highlighted change. Press Esc to cancel. A short message
  confirms the level or explains why it is unavailable. The model picker
  isn't shown while a shortcut changes the level, and the shortcuts also work with the picker open.
  Outside the picker, Ctrl/Cmd+digits still switch threads. While a composer is open, Alt/Option+digits
  take precedence over typing their usual characters (such as ¡ ™ £ on a Mac keyboard).
- **Model switcher.** Hold Ctrl+Alt (Ctrl+Option on macOS) and point to a favorite on the wheel. Release to switch.
  Move back to the center, press Esc or release without choosing to cancel. Use the arrow keys,
  Tab, or scroll to preview an available model. Page Up/Down changes pages. Ctrl+Alt+1–9 picks a
  numbered favorite directly. Small windows show a compact list. AltGr stays available for typing.
  Lab colors follow the model through gateways, including orange for Claude, teal for OpenAI and
  blue for Gemini. Recognizable model tiers and increasing effort use deeper shades. An unfamiliar
  model gets a middle shade. Model names, shortcut numbers and selection indicators stay visible.
- **Sync shortcut order.** Install Plus on both clients connected to the same T3 environment.
  On each, go to **Plus → Tools → Sync shortcut order → Choose project**, select the same
  trusted, writable project and click **Connect**. Use HTTPS or localhost in a browser. The
  existing shared order loads first. T3 manages the stars and pins. Plus shares only their order.
  **Sync now** checks immediately. Visible clients also check on focus, reconnect and every 30 seconds.
  **Disconnect** keeps local preferences and leaves the shared files in place.
  The project’s Git-ignored `.t3plus-shortcuts/` folder holds model keys and hashed project IDs.
  Anyone with access to that folder can read or change this order. UI settings and launchers stay
  local. This feature is off until you connect.
- **Project board.** Choose **Plus → Tools → Project board** or use the board
  icon beside a grouped sidebar project. In **Kanban**, drag tasks between **To do**, **In progress**,
  and **Done**, or use the status menu. Tasks are saved per checkout in the current profile.
- **Notes drawer.** Toggle **Notes** at the bottom of the chat workspace with `` Ctrl+` ``.
  Tab or Shift+Tab moves between the view buttons, and Enter selects the focused view.
  Esc closes the drawer while focus is inside it and returns focus to the Notes button.
  **Project notes** autosaves a note for the selected project. Saved notes display formatted Markdown.
  Choose **Edit** to write or paste Markdown and **Done** to return to the reading view.
  Select a local file link to copy its address. **Pinned** previews all pinned
  journal entries. Select a preview to open it in **Journal**. Right-click a tab or press
  Shift+F10 on it to set or reset the project's default tab, marked with a star.
  In narrow new-thread windows, Notes makes room for the drawer by moving the composer up. **Plus → Tools → Journal**
  also opens Notes with a project picker. **Journal** opens today's autosaved entry for the project,
  and **Important** lets you work through pinned entries in the editor. In a project note or journal entry, select text to use just that part. **Insert into draft** adds it to the visible composer. **Add to Kanban** opens a task draft for review. Both use the whole note when nothing is selected.
  **Personal** is available with or without a project and is saved separately in the current profile.
  Existing checkout notes appear in their original project's journal as **Previous project note**.
  Choose **Enable sync** in the Notes drawer on each desktop or browser client you want to sync.
  Open the same project on the same T3 host, including through T3 Connect, with Plus installed
  and workspace file read and write access. Project Notes, Journal entries, and pins sync through
  `.t3plus-notes/` in the project folder. The folder ignores its contents in Git. Anyone with file
  access to the folder can read the notes. Edits are saved on the device while the host is offline
  or sync is paused. Concurrent text edits are kept together in the entry.
  The **Project board & Notes** toggle under **Plus → Settings → Projects & sidebar** controls both features.
- **Project switcher.** Ctrl+Shift+1 to Ctrl+Shift+9 open a new thread in that pinned project.
  Ctrl+Shift+N opens a new thread without a project using T3 Code's default **New Without Project**
  binding (Ctrl+Alt+N on Windows/Linux or Cmd+Option+N on macOS). Use the native binding if your
  browser reserves Ctrl+Shift+N. Pin
  projects with the pin button in the new-thread project picker. The first pinned project is 1, and later
  pins are added after it. The plus keeps that numbering in the current browser or desktop profile, so it
  doesn't move when the app lists the current project first. In the project picker, pinned projects are
  listed first with their number (1–9). Drag a number's grip (⠿) or focus it and press ↑ / ↓ to change the order.
  Hold Ctrl+Shift to see projects with pinned ones first. Press 1–9 for a pinned project or N for no project.
  Use arrows, Tab or Ctrl+Shift+scroll to preview, then release. Page Up/Down moves through long lists.
  Releasing without choosing leaves your project unchanged. Esc cancels. When the message box has text, the arrow
  keys keep selecting words, so use scroll or a digit there. Any other Ctrl+Shift shortcut closes the
  switcher and works as usual. The switcher stays off on the Usage page (Ctrl+Shift+1–4 choose its period) and
  in the terminal (not yet tested there). If the draft already has a message but no project, clear the
  message first. On Windows, Ctrl+Shift on its own can switch the keyboard layout when more than one is installed.
- **Sidebar project order.** Pinned projects in the sidebar follow the same order as the Ctrl+Shift
  numbers, with the number after each name, instead of moving with thread activity. Drag a project's grip (⠿)
  onto another pinned project, or focus the grip and press ↑ / ↓. The new-thread picker uses the same order.
  Unpinned projects keep T3 Code's own order; choose **Manual** project
  sorting in T3 Code's settings to stop those moving too. Rows are reordered on screen only, so arrow-key
  navigation in the sidebar still follows T3 Code's order.
- **Project name colors.** Project names in the sidebar and new-thread heading use the color of the
  project icon when it has one.
- **Arrange Favorites.** In the model picker, open **Favorites**, then **Arrange Favorites**. Drag a row by
  its grip (⠿), or use the up/down buttons, to move models across providers, then click **Done**.
  While the arranged list shows, Ctrl+1–9 (Cmd on macOS) picks models in that order. The order saves as you move each
  model and is stored per environment in the current browser or desktop profile. Select a numbered row by
  clicking it, pressing 1–9 while the ordered panel has focus, or pressing Ctrl/Cmd+1–9 in the arranged
  picker on desktop. **Original list** brings back the built-in picker view and star controls.
- **Project image gallery.** With the grouped sidebar on (Settings → Labs → Boring sidebar), hover a
  project and click the picture icon beside the new-thread button. It shows every image sent or produced in
  that project's threads, including settled ones: your attachments and images the agent linked in its
  replies. Images returned by tools (such as browser screenshots) are read too, but that path hasn't been
  tested in a live app yet. Newest first by default; sort by oldest, name, size or thread, filter
  by who sent it, or search by name or thread title. Click an image for **Open thread**, **Add to draft**,
  **Annotate** or **Open full size**. It only reads; images whose files were deleted are hidden.
- **Copy thread ID.** Hover a sidebar thread and click the copy icon beside **Snooze**. Paste the
  ID into another chat to reference that thread. The current chat stays open.
- **Show more or fewer threads.** On desktop and web, hover the project and use the chevron beside its
  **New thread** button. Desktop also offers the action in the project's right-click menu.
  **Show less** lists only its first few threads (5 by default)
  and **Show more** lists them all again or expands a collapsed project. Set how many threads stay in
  the Plus menu, under this feature's switch. The open
  thread always stays visible. The choice is kept per project in the current browser or desktop profile.
- **Plus menu.** Open **Tools** to run an action, **Shortcuts** to look up the keys for enabled features,
  or **Settings** to configure features. Each tab has its own search.
  Feature switches apply at once and are saved in the current browser or desktop profile. The **Privacy**
  section has an optional desktop telemetry switch that applies the next time T3 Code starts. See [Telemetry](#telemetry).
- **UI size (web).** Open **Plus → Settings** and drag **UI size** from **50%** to **300%** or tap a preset.
  **Reset** restores the normal size. The browser remembers your choice for that T3 Code address.
- **Account credits (desktop and browser).** Open **Plus → Settings → Account credits → Check balances** to check the
  signed-in Codex CLI and the OpenRouter account balance in USD. Plus checks the CLI on PATH and the standard Windows Codex install, and shows the usage windows Codex reports.
  OpenRouter uses `OPENROUTER_MANAGEMENT_KEY` for account credits or `OPENROUTER_API_KEY` for key spend.
  For Chrome, Edge and Firefox on Windows, connect the [updater](#github-updates-on-windows) and turn on **Allow local balance checks** in extension Options. Use **Check this device** for a manual lookup.
- **Quick launcher menus (desktop).** Configure external launchers in your desktop install's `config.json`
  under `"quickLaunchers"` to add a titlebar button and keyboard shortcut (such as `Ctrl+G`) inside T3 Code.
  A launcher can either open an app directly (`openApp`) or populate a compact menu (`listCommand` returning
  `{ quickResume, items }` JSON, with `launchCommand` using `{target}` to run a chosen entry). In an open
  menu, click an item or press `1–9` to run its default action, expand `▸` for all actions, type to filter,
  or click **Open App**. Existing `quickLaunchers` entries in `config.json` are preserved when reinstalling
  Plus. To keep launchers in a file you can back up, pass `--launchers <file.json>` to `desktop/install.mjs`
  (an array of entries, or `{ "quickLaunchers": [...] }`); entries replace saved ones with the same `id`, and
  the installer warns about paths that don't exist. Only add commands you trust. Example entry:
  ```json
  {
    "quickLaunchers": [
      {
        "id": "my-launcher",
        "label": "Launcher",
        "shortcut": "Ctrl+G",
        "openApp": "/path/to/my-launcher",
        "listCommand": ["/path/to/my-launcher", "--menu-json"],
        "launchCommand": ["/path/to/my-launcher", "--launch", "{target}"]
      }
    ]
  }
  ```
- **Thread Details repository expansion (desktop 0.1.12 through 0.1.15).** **Show more** keeps the extra
  repositories in the scrollable card. The fix is on by default for these versions
  and has its own switch in the Plus menu. [T3 Code issue #42907](https://github.com/pingdotgg/t3code/issues/42907)
- **Organize repositories (desktop 0.1.12 through 0.1.15).** In Thread Details, pin rows to the top, move them
  up or down, or hide them from the list. Filter by name to **Hide matches**, or open the organizer
  to show hidden rows again. The layout is shared by threads in the same project folder and saved
  in the current desktop profile.

## Browser extension (web app and T3 Connect)

**Chrome / Edge** — Extract the ZIP for your browser. Open `chrome://extensions` or `edge://extensions`,
turn on Developer mode, click **Load unpacked** and pick the folder containing `manifest.json`
(`extension` if building from source). To update, extract the new ZIP over the same folder and click
**Reload** in the browser's extensions page. Keep the same browser profile and T3 Code address
to use your saved Plus preferences.

**Firefox (142+)** — When available, download the signed XPI from GitHub Releases. Open `about:addons`, choose **Install Add-on From File** from the gear menu, and select the XPI. Use the same steps with the newer XPI to update.

For temporary testing, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and select the Firefox ZIP.

It runs on `https://app.t3.codes` by default, which is also where remote sessions (T3 Connect) open. To use it
with a local `t3` server or another host, click the toolbar icon and add that address; the browser asks for
permission for just that site.

### GitHub updates on Windows

Chrome, Edge, and Firefox can check for new Plus releases when you open T3 Code or the Plus menu. Chrome and Edge apply updates to the same unpacked folder through **Options**, preserving the extension ID and settings. Firefox **Options** links straight to the signed XPI when it is available and shows when signing is pending.

1. Install a Plus browser release that includes the updater. For Chrome and Edge, keep the unpacked files in a folder you use only for that browser's Plus extension.
2. Install [GitHub CLI](https://cli.github.com/) and run `gh auth login` with an account that can read the Plus repository.
3. In PowerShell, use the helper from the extracted Windows desktop package or your installed desktop Plus folder. For Chrome and Edge, enable Developer mode in the browser's extensions page and copy the Plus extension ID. Then register the ID and unpacked folder. Firefox uses the Plus extension’s built-in add-on ID.

   ```powershell
   & .\dist\browser-bridge\T3PlusBrowser.exe register-updates chrome YOUR_EXTENSION_ID 'C:\path\to\unpacked-plus'
   & .\dist\browser-bridge\T3PlusBrowser.exe register-updates firefox
   ```

4. Open the extension's **Options** and select **Connect updater**. Checks are shared across tabs and cached for six hours. Select **Check now** to refresh. On Chrome or Edge, choose **Install v…** for a one-time update or enable **Install updates automatically**. Automatic updates replace the files in place and take effect when you reopen the browser or choose **Reload extension**. Then refresh your T3 Code tabs. On Firefox, choose **Download signed XPI** and install it via **Install Add-on From File**.

Enable **Allow local balance checks** in extension Options to use **Check this device** under **Plus → Settings → Account credits** in the browser. It asks the local Codex CLI and OpenRouter for balances and returns the results to the page. If you registered the updater with an earlier release, run the `register-updates` commands from this release again so the helper learns the credits check.

To check your main PC from T3 Connect, open the same project in the desktop app and in a browser with Plus installed.
On the desktop, turn on **Plus → Settings → Account credits → Share balances with remote sessions** for that project and keep it
open. In the browser, select **Check desktop balances**. **Check this device** uses the browser’s own updater helper.
Sharing is off by default and applies only while the enabled project is open on the desktop. The latest shared result remains
in the project's Git-ignored `.t3plus-credits/` folder and is readable by anyone with file access to that folder.
Only balance and usage fields are shared. Account credentials stay on the desktop.

The updater is independent of the T3 Code desktop app and uses GitHub CLI's existing authentication. Chrome and Edge updates save the previous extension folder with the suffix `.t3p-previous`. For Firefox on Android, follow Mozilla's [Install Extension from File instructions](https://extensionworkshop.allizom.org/documentation/publish/install-self-distributed/#install-an-extension-from-file-on-android).

### Share a Chrome tab with an agent

On Windows, use the desktop package and the Chrome extension ZIP. Open the Plus
popup in Chrome and select **Copy extension ID**. In **T3CodePlus**, open
the Plus menu, paste the ID under **Browser sharing**, and select **Enable**.
In Chrome, select **Allow connection** when prompted. Reopen the popup on the
tab you want to share.

- For Codex or Claude Code, copy the corresponding setup from Plus. Append it to
  **Launch arguments** for the selected local provider and open a new agent session.
  Ask the agent to request tab sharing using the Plus browser tools.
- For Gemini through Antigravity, or another local provider with shell access,
  copy **Local command** and ask the agent to run it using its normal shell tool.
  The command returns a temporary session handle for `status`, `snapshot`,
  `scroll`, `request_click`, and `stop`. Run the helper with `--help` for usage.

Select **Share this tab** in Chrome when the request appears. The agent can read
visible text and scroll the page. Review **Approve click** or **Deny** in the popup
when the toolbar badge shows the shared tab. The grant lasts up to 15 minutes and
ends when you choose **Stop sharing** or **Disable**, close the tab, or visit
another site. Share only pages you want the selected agent to read. Tool results
may appear in the agent transcript.

The helper runs only while enabled in Plus. The Windows release includes the
helper. Building the Windows package from source requires the .NET 10 SDK.

## Desktop app

Install [T3 Code](https://t3.codes) first. Extract the desktop ZIP and run the installer for your OS.

| OS | Install | Shortcut created |
| --- | --- | --- |
| Windows | double-click `install.cmd` | Start Menu → T3CodePlus |
| macOS | double-click `install.command` | ~/Applications/T3CodePlus.app |
| Linux | `./install.sh` | applications menu (T3CodePlus) |

The installer runs on T3 Code's own binary, so neither Node nor npm is needed. It copies T3CodePlus to
`%LOCALAPPDATA%\T3CodePlus` (Windows), `~/Library/Application Support/T3CodePlus` (macOS) or
`~/.local/share/t3codeplus` (Linux). The installer accepts `--keep-telemetry`, `--no-shortcuts` and
`--uninstall`. If it can't find T3 Code, set `T3P_APP` to the full path to its executable or AppImage
before running the installer.

After installing, open **T3CodePlus**. With [GitHub CLI](https://cli.github.com/) signed into an account
with access to this repository, open **Plus → Settings → Plus updates**. Select **Install updates automatically** to
download and verify new releases in the background, or select **Check now** and queue an individual update.
The launcher applies a ready update when you quit T3 Code. Open **T3CodePlus** again to use the new version.
You can also update by running the installer from the latest desktop ZIP. The shortcut and preferences carry over.

The shortcut starts your installed T3 Code and injects T3CodePlus. Nothing in the T3 Code install is
changed, so it keeps working after T3 Code updates. Good to know:

- **Quit T3 Code first.** The app allows one copy; if it's already running, the shortcut tells you so.
- **Windows sign-in.** If you set up a sign-in task, point it at `T3CodePlus.exe` in the
  Plus install folder. The launcher retries while T3 Code is starting. If the launch fails,
  the dialog shows the failed step and exit status and can open the log folder.
- **Launch screen.** The Plus shortcut shows the cyan plus logo on the T3 Code startup screen.
- **Windows taskbar.** Pin **T3CodePlus** from the Start menu. If you have a **T3 Code (Beta)**
  pin, unpin it first. The Plus shortcut and its running window share their own taskbar identity.
- **The connection is private.** T3CodePlus talks to the window over a DevTools pipe that only its own
  launcher holds (`--remote-debugging-pipe`), not a network port, so no other program can attach.
  The launcher runs hidden while T3 Code is open and exits with it. Logs: `launcher.log` and
  `launcher-output.log` in the install folder.
- **Restarts.** When T3 Code restarts itself (some settings changes, installing an update), the new
  window is expected to run without T3CodePlus. Quit it and open the shortcut again.
- **macOS:** permission prompts (microphone, folders) may name the Plus launcher instead of T3 Code.
- **Compatibility:** CI checks installation on Windows, macOS and Linux with a stand-in app. Live T3 Code
  use has been tested on Windows.

Without installing: `npm run desktop -- [--app <path>] [--keep-telemetry]`.

## Telemetry

T3 Code's server controls its analytics settings.

- **Desktop:** Plus uses T3 Code's existing telemetry setting by default. To opt out, check
  **Plus → Settings → Privacy → Turn off T3 Code telemetry** and restart from **T3CodePlus**. Uncheck it
  and restart to use T3 Code's setting again. Upgrading from a version that disabled telemetry by default
  starts with the switch unchecked. Future updates preserve your choice in the switch.
- **Normal desktop starts:** to turn off telemetry for your user account, run `scripts\telemetry.cmd off`
  (Windows) or `scripts/telemetry.sh off` (macOS/Linux), then restart T3 Code. Use `on` to undo.
  The Plus launcher respects this setting while the environment turns telemetry off.
- **Self-hosted `t3`:** set `T3CODE_TELEMETRY_ENABLED=false` where the server runs.
- **Hosted app.t3.codes:** the extension can't turn it off. That's up to the service.

## Troubleshooting

In the page's DevTools console, `__t3p.health()` shows each feature as `ok`, `idle` (nothing to attach to
right now) or `broken` (an upstream change; please report it). `__t3p.stop()` removes T3CodePlus until
reload.

## Contributing

Contributions are welcome: open an issue for bugs (include `__t3p.health()` output) or a pull request
for fixes and features. Please build the packages and run the tests before sending a PR.

## Build and release

```sh
npm ci
npm run package
npm test
```

Use Node.js 22.2 or later. The package command builds the desktop, Chrome, Edge and Firefox ZIPs and
`SHA256SUMS.txt` in `release/`.
CI runs packaging and tests on Windows, macOS and Linux and keeps the Linux downloads as a build artifact.

T3CodePlus uses `MAJOR.MINOR.PATCH` versions independent of T3 Code's version. Use a patch bump for fixes,
a minor bump for new features, and a major bump for breaking changes after 1.0. During 0.x, document breaking
changes in the notes and bump the minor version. The browser manifest requires a numeric version.

**Every version bump must ship with a published GitHub Release for the same version.** Push the
version commit and its matching annotated tag together, then verify the release is live.

1. Run `npm run release:version -- patch` (or `minor` or `major`) to update the package, lockfile and
   extension manifest together and refresh the README download links. The bundle takes its displayed version from `package.json` at build time.
   For the first release of an already-set version, skip the bump.
2. Run the package command and tests, then commit the changes at the tip of the default branch.
3. Tag that commit with the version from `package.json` and a short note about what changed for users.
   For example, run `git tag -a v0.2.2 -m "Fix model switching when the picker is open."`, then
   `git push --atomic origin main v0.2.2`. CI checks that a version bump on the default branch has its
   matching annotated tag on the pushed commit.
4. When the tagged build passes CI on Windows, macOS and Linux, GitHub Actions publishes all four
   ZIPs, checksums, install steps and the tag message's first line under **What's new**. Check that
   the new version and its downloads appear on [GitHub Releases](https://github.com/PonkoKobo/t3codeplus/releases).

## License and trademarks

MIT, see [LICENSE](LICENSE). Copyright (c) 2026 PonkoKobo.

This project isn't affiliated with, endorsed by or sponsored by T3 Tools, Inc. or the official T3 Code
project. T3 Code and the T3 logo are trademarks of T3 Tools, Inc. The T3 Code name is used only to say
what this add-on works with. The add-on uses its own logo.
