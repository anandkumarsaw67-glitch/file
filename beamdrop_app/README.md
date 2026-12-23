# BeamDrop Native App (Android APK + Windows EXE)

A single Flutter codebase for **Android ↔ Android** and **Android ↔ Windows** (both ways) with a strict pairing gate — files can only be sent after two devices connect.

## Transfer Modes
- **Android ↔ Android (Completely Offline — Bluetooth + Wi-Fi Direct):** Powered by Google Nearby Connections (`nearby_connections`). Works with **no Wi-Fi router and no internet**! Make sure Bluetooth & Location/GPS are turned ON on both Android phones.
- **Android ↔ Windows (Both Ways):** Pure Dart UDP discovery (`48320`) + direct streaming HTTP transfer (`48321`). Works over the same Wi-Fi **or Android Mobile Hotspot (no internet needed)**. Also includes **Connect by IP** (`lan` icon) if a router blocks UDP broadcast.

## Where Received Files Are Saved
- **Windows:** `Downloads/BeamDrop/`
- **Android:** App external storage `/BeamDrop/` (shown inside the Received Files list).

## How to Build in the Cloud (Free via GitHub Actions — No SDK Install Needed)
1. Initialize git in the root folder (`File Sharing`) and push to a GitHub repository.
2. Open your repo on GitHub → **Actions** tab → **Build BeamDrop Native (Android APK + Windows EXE)**.
3. Wait a few minutes for both jobs to finish, then download:
   - **`BeamDrop-Android-APK`** → install `app-release.apk` on your Android phones.
   - **`BeamDrop-Windows-EXE`** → extract the zip on Windows and run `beamdrop_app.exe`.

> **Note:** On Windows, when Windows Defender Firewall prompts on first launch, allow `beamdrop_app.exe` on Private networks so discovery & transfers work smoothly.

## Build Locally (Optional)
If you later install Flutter + Android SDK:
```bash
cd beamdrop_app
flutter create --org com.beamdrop --project-name beamdrop_app --platforms=android,windows .
python android_patch.py
flutter pub get
flutter build apk --release
flutter build windows --release
```
