"""Erzeugt die Quelle, über die SideStore und AltStore Updates finden."""
import datetime
import json
import os
import sys

repo, version, ipa = sys.argv[1:4]
basis = f"https://github.com/{repo}/releases"
symbol = f"https://raw.githubusercontent.com/{repo}/main/App/Assets.xcassets/AppIcon.appiconset/icon.png"
json.dump({
    "name": "Garderobe",
    "identifier": "app.garderobe.quelle",
    "iconURL": symbol,
    "apps": [{
        "name": "Garderobe",
        "bundleIdentifier": "app.garderobe.schrank",
        "developerName": repo.split("/")[0],
        "subtitle": "Dein Kleiderschrank, jeden Morgen passend zum Wetter",
        "localizedDescription": "Kleider fotografieren, freistellen und täglich drei Outfits passend zum Wetter erhalten.",
        "iconURL": symbol,
        "tintColor": "0F5254",
        "versions": [{
            "version": version,
            "buildVersion": version.split(".")[-1],
            "date": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "localizedDescription": "Automatisch gebaut.",
            "downloadURL": f"{basis}/download/v{version}/Garderobe.ipa",
            "size": os.path.getsize(ipa),
            "minOSVersion": "18.0",
        }],
        "appPermissions": {
            "entitlements": [],
            "privacy": {
                "NSCameraUsageDescription": "Damit fotografierst du deine Kleidungsstücke.",
                "NSLocationWhenInUseUsageDescription": "Für das Wetter an deinem Ort, passend zu den Outfits.",
            },
        },
    }],
    "news": [],
}, sys.stdout, ensure_ascii=False, indent=2)
