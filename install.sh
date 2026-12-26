#!/bin/sh
# Put Aloysius in the applications menu, for this user only. Nothing is copied: the menu entry
# points at this folder, so run this again if you move it.
#   ./install.sh            install
#   ./install.sh --remove   take the menu entry away (your work and this folder stay)
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd -P)
chmod +x "$root/bin/aloysius"
remove=no
case ${1:-} in
  '') ;;
  --remove) remove=yes ;;
  *) echo "Usage: ./install.sh [--remove]" >&2; exit 2 ;;
esac

if [ "$(uname -s)" = Darwin ]; then
  app=$HOME/Applications/Aloysius.app
  # Only touch an app folder that this script made.
  if [ -e "$app" ] && ! grep -q 'local.aloysius' "$app/Contents/Info.plist" 2>/dev/null; then
    echo "$app is something else, so it was left alone." >&2; exit 1
  fi
  rm -rf "$app"
  if [ $remove = yes ]; then echo "Removed $app"; exit 0; fi
  mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
  cat > "$app/Contents/Info.plist" <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Aloysius</string>
  <key>CFBundleIdentifier</key><string>local.aloysius</string>
  <key>CFBundleExecutable</key><string>aloysius</string>
  <key>CFBundleIconFile</key><string>aloysius</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
</dict></plist>
P
  quoted=$(printf '%s' "$root/bin/aloysius" | sed "s/'/'\\\\''/g")
  printf "#!/bin/sh\nexec '%s'\n" "$quoted" > "$app/Contents/MacOS/aloysius"
  chmod +x "$app/Contents/MacOS/aloysius"
  # The icon is a nicety: carry on without it if the tools are missing.
  if command -v sips >/dev/null && command -v iconutil >/dev/null; then
    set=$(mktemp -d)/aloysius.iconset; mkdir -p "$set"
    for s in 16 32 128 256 512; do
      sips -z $s $s "$root/assets/icon.png" --out "$set/icon_${s}x${s}.png" >/dev/null 2>&1 || true
    done
    iconutil -c icns "$set" -o "$app/Contents/Resources/aloysius.icns" 2>/dev/null || true
    rm -rf "$(dirname "$set")"
  fi
  echo "Installed. Open Aloysius from Applications in your home folder, or with Spotlight."
  exit 0
fi

bin=$HOME/.local/bin/aloysius
menu=${XDG_DATA_HOME:-$HOME/.local/share}/applications
entry=$menu/aloysius.desktop
if [ -e "$bin" ] && [ ! -h "$bin" ]; then echo "$bin is something else, so it was left alone." >&2; exit 1; fi
if [ $remove = yes ]; then
  rm -f "$bin" "$entry"
  echo "Removed the menu entry and the aloysius command."
  exit 0
fi
mkdir -p "$(dirname "$bin")" "$menu"
ln -sfn "$root/bin/aloysius" "$bin"
# In a desktop file, quotes, backslashes, dollars and backticks need a backslash, and % is doubled.
cmd=$(printf '%s' "$bin" | sed 's/[\\"$`]/\\\\&/g; s/%/%%/g')
cat > "$entry" <<D
[Desktop Entry]
Type=Application
Name=Aloysius
Comment=Practice counterpoint after Fux
Exec="$cmd"
Icon=$root/assets/icon.svg
Terminal=false
Categories=Education;Music;
Keywords=counterpoint;Fux;species;music theory;
D
if command -v update-desktop-database >/dev/null 2>&1; then update-desktop-database "$menu" 2>/dev/null || true; fi
echo "Installed. Open Aloysius from your applications menu, or run: aloysius"
case ":$PATH:" in *":$HOME/.local/bin:"*) ;; *) echo "(The command needs $HOME/.local/bin in your PATH. The menu entry works without it.)" ;; esac
