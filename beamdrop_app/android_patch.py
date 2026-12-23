"""Patches generated AndroidManifest.xml, build.gradle(.kts), and ProGuard rules for BeamDrop."""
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
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />
"""

if MANIFEST.exists():
    text = MANIFEST.read_text(encoding="utf-8")
    if "BLUETOOTH_CONNECT" not in text:
        text = re.sub(r"(\n\s*<application\b)", "\n" + PERMISSIONS + r"\1", text, count=1)
    if "android:usesCleartextTraffic=" not in text:
        text = re.sub(
            r"<application\b",
            '<application android:usesCleartextTraffic="true"',
            text,
            count=1,
        )
    MANIFEST.write_text(text, encoding="utf-8")
    print("Patched AndroidManifest.xml")

# Write safe ProGuard/R8 rules for Google Nearby Connections
PROGUARD = Path("android/app/proguard-rules.pro")
PROGUARD.parent.mkdir(parents=True, exist_ok=True)
PROGUARD.write_text(
    """# Google Play Services - Nearby Connections
-keep class com.google.android.gms.nearby.** { *; }
-keep class com.google.android.gms.common.api.** { *; }
-keep class com.google.android.gms.tasks.** { *; }
-dontwarn com.google.android.gms.nearby.**
-dontwarn com.google.android.gms.common.**
-keepclassmembernames,includedescriptorclasses class * {
    native <methods>;
}
""",
    encoding="utf-8",
)
print("Wrote proguard-rules.pro")

for gradle_path in [Path("android/app/build.gradle"), Path("android/app/build.gradle.kts")]:
    if gradle_path.exists():
        g = gradle_path.read_text(encoding="utf-8")
        g = re.sub(r"minSdk\s*=\s*flutter\.minSdkVersion", "minSdk = 23", g)
        g = re.sub(r"minSdkVersion\s+flutter\.minSdkVersion", "minSdkVersion 23", g)

        # Ensure release build disables R8 minification/shrinking to avoid plugin reflection failures
        if gradle_path.suffix == ".kts":
            if "isMinifyEnabled" not in g:
                g = re.sub(
                    r"(getByName\(\"release\"\)\s*\{)",
                    r'\1\n            isMinifyEnabled = false\n            isShrinkResources = false',
                    g,
                    count=1,
                )
        else:
            if "minifyEnabled" not in g:
                g = re.sub(
                    r"(release\s*\{)",
                    r'\1\n            minifyEnabled false\n            shrinkResources false',
                    g,
                    count=1,
                )

        gradle_path.write_text(g, encoding="utf-8")
        print(f"Patched {gradle_path}")

# Ensure all Android library subprojects (e.g. file_picker) compile against SDK 36+
# to satisfy flutter_plugin_android_lifecycle AAR metadata requirements.
SUBPROJECT_KTS_SNIPPET = """
// BeamDrop patch: bump older plugin subprojects to compileSdk 36
subprojects {
    if (project.name != "app") {
        val applySdk: org.gradle.api.Project.() -> Unit = {
            extensions.findByName("android")?.let { ext ->
                try {
                    val m = ext.javaClass.getMethod("setCompileSdkVersion", Int::class.javaPrimitiveType)
                    m.invoke(ext, 36)
                } catch (_: Exception) {
                    try {
                        val m = ext.javaClass.getMethod("compileSdkVersion", Int::class.javaPrimitiveType)
                        m.invoke(ext, 36)
                    } catch (_: Exception) {}
                }
            }
        }
        if (project.state.executed) {
            applySdk(project)
        } else {
            project.afterEvaluate { applySdk(this) }
        }
    }
}
"""

SUBPROJECT_GROOVY_SNIPPET = """
// BeamDrop patch: bump older plugin subprojects to compileSdk 36
subprojects {
    if (project.name != "app") {
        def applySdk = { proj ->
            def androidExt = proj.extensions.findByName("android")
            if (androidExt != null) {
                try {
                    androidExt.compileSdkVersion 36
                } catch (Exception ignored) {
                    try {
                        androidExt.compileSdk = 36
                    } catch (Exception ignored2) {}
                }
            }
        }
        if (project.state.executed) {
            applySdk(project)
        } else {
            project.afterEvaluate { applySdk(project) }
        }
    }
}
"""

root_kts = Path("android/build.gradle.kts")
if root_kts.exists():
    rk = root_kts.read_text(encoding="utf-8")
    if "BeamDrop patch: bump older plugin subprojects" not in rk:
        anchor = 'project.evaluationDependsOn(":app")'
        if anchor in rk:
            rk = rk.replace("subprojects {\n    project.evaluationDependsOn(\":app\")\n}", SUBPROJECT_KTS_SNIPPET + "\nsubprojects {\n    project.evaluationDependsOn(\":app\")\n}", 1)
        else:
            rk += "\n" + SUBPROJECT_KTS_SNIPPET
        root_kts.write_text(rk, encoding="utf-8")
        print(f"Patched {root_kts} with compileSdk 36 override")

root_groovy = Path("android/build.gradle")
if root_groovy.exists():
    rg = root_groovy.read_text(encoding="utf-8")
    if "BeamDrop patch: bump older plugin subprojects" not in rg:
        target = "subprojects {\n    project.evaluationDependsOn(':app')\n}"
        if target in rg:
            rg = rg.replace(target, SUBPROJECT_GROOVY_SNIPPET + "\n" + target, 1)
        else:
            rg += "\n" + SUBPROJECT_GROOVY_SNIPPET
        root_groovy.write_text(rg, encoding="utf-8")
        print(f"Patched {root_groovy} with compileSdk 36 override")

