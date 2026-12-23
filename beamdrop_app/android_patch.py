"""Patches generated AndroidManifest.xml and build.gradle for BeamDrop Nearby Connections."""
from pathlib import Path
import re

MANIFEST = Path("android/app/src/main/AndroidManifest.xml")

PERMISSIONS = """    <!-- BeamDrop Offline Bluetooth / Wi-Fi Direct / Nearby Permissions -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.CHANGE_WIFI_STATE" />
    <uses-permission android:name="android.permission.CHANGE_WIFI_MULTICAST_STATE" />
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" android:maxSdkVersion="28" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADVERTISE" android:minSdkVersion="31" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" android:minSdkVersion="31" />
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:minSdkVersion="31" />
    <uses-permission android:name="android.permission.NEARBY_WIFI_DEVICES" android:minSdkVersion="33" android:usesPermissionFlags="neverForLocation" />
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />
"""

if MANIFEST.exists():
    text = MANIFEST.read_text(encoding="utf-8")
    if "NEARBY_WIFI_DEVICES" not in text:
        text = text.replace("<application", PERMISSIONS + "\n    <application", 1)
    if "android:usesCleartextTraffic=" not in text:
        text = text.replace(
            "<application",
            '<application android:usesCleartextTraffic="true"',
            1,
        )
    MANIFEST.write_text(text, encoding="utf-8")
    print("Patched AndroidManifest.xml")

for gradle_path in [Path("android/app/build.gradle"), Path("android/app/build.gradle.kts")]:
    if gradle_path.exists():
        g = gradle_path.read_text(encoding="utf-8")
        g = re.sub(r"minSdk\s*=\s*flutter\.minSdkVersion", "minSdk = 23", g)
        g = re.sub(r"minSdkVersion\s+flutter\.minSdkVersion", "minSdkVersion 23", g)
        gradle_path.write_text(g, encoding="utf-8")
        print(f"Patched {gradle_path}")
