Track which email accounts are ready to use and when the rest unlock, synced in real time across all your devices. Sign in with the same account you use on the web version.

## Download

| Platform | File |
|---|---|
| **macOS** (Apple Silicon and Intel) | `Email.Cooldown_<version>_universal.dmg` |
| **Windows** | `Email.Cooldown_<version>_x64-setup.exe` (or the `.msi`) |
| **Linux** | `.AppImage` (any distribution), `.deb` (Debian/Ubuntu) or `.rpm` (Fedora/openSUSE) |
| **Android** | `Email-Cooldown_<version>_android.apk` |

Prefer the browser? The web app is at https://thrishankkuntimaddi.github.io/Email-Queue-Tracker-App and can be installed from there too.

## First launch

These builds aren't code-signed by Apple or Microsoft yet, so each system warns you once:

- **macOS:** open the `.dmg` and drag the app to Applications. If macOS says the app "can't be opened" or "is damaged", open **System Settings → Privacy & Security** and click **Open Anyway** next to Email Cooldown. Alternatively, run `xattr -dr com.apple.quarantine "/Applications/Email Cooldown.app"` in Terminal.
- **Windows:** if SmartScreen appears, click **More info → Run anyway**.
- **Linux (AppImage):** make it executable first: `chmod +x Email.Cooldown_*.AppImage`.
- **Android:** open the `.apk` and allow installing from your browser or file manager when asked. Later versions install over this one and keep you signed in.
