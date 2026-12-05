#!/bin/bash
# SCCTLM_Foto installer for macOS. Runs as the current user (no sudo) and uses only stock tools.
#
#   Install / update:  curl -fsSL <release-url>/install-mac.sh | bash
#   Uninstall:         bash install-mac.sh --uninstall
#
# FOTO_BASE_URL overrides where foto-extension.zip and its .sha256 are fetched from
# (file:// URLs work for local testing).
set -euo pipefail

EXT_ID="vn.scctlm.foto"
BASE_URL="${FOTO_BASE_URL:-https://github.com/SCCTLM/SCCTLM_Foto/releases/latest/download}"
EXT_ROOT="$HOME/Library/Application Support/Adobe/CEP/extensions"
EXT_DIR="$EXT_ROOT/$EXT_ID"
ZIP_NAME="foto-extension.zip"

fail() { echo "Error: $*" >&2; exit 1; }

if [ "${1:-}" = "--uninstall" ]; then
  rm -rf "$EXT_DIR"
  echo "Removed $EXT_ID. Restart Photoshop."
  exit 0
fi

[ "$(uname -s)" = "Darwin" ] || fail "this installer is for macOS"
for tool in curl ditto shasum defaults; do
  command -v "$tool" >/dev/null 2>&1 || fail "missing required tool: $tool"
done

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

echo "Downloading SCCTLM_Foto..."
curl -fsSL "$BASE_URL/$ZIP_NAME" -o "$WORK/$ZIP_NAME" || fail "could not download $BASE_URL/$ZIP_NAME"
curl -fsSL "$BASE_URL/$ZIP_NAME.sha256" -o "$WORK/$ZIP_NAME.sha256" || fail "could not download the checksum file"

expected="$(awk '{print tolower($1)}' "$WORK/$ZIP_NAME.sha256" | head -n 1)"
actual="$(shasum -a 256 "$WORK/$ZIP_NAME" | awk '{print $1}')"
[ -n "$expected" ] && [ "$expected" = "$actual" ] || fail "checksum mismatch, nothing was installed"

ditto -x -k "$WORK/$ZIP_NAME" "$WORK/ext" || fail "could not unpack the download"
[ -f "$WORK/ext/CSXS/manifest.xml" ] && [ -f "$WORK/ext/loader.html" ] || fail "download is not a valid extension package"

mkdir -p "$EXT_ROOT"
rm -rf "$EXT_DIR" "$EXT_ROOT/SCCTLM_Foto" "$EXT_ROOT/DR7"
mv "$WORK/ext" "$EXT_DIR"

# Let Photoshop load unsigned CEP panels.
for n in 9 10 11 12 13 14 15; do
  defaults write "com.adobe.CSXS.$n" PlayerDebugMode 1
done
killall cfprefsd >/dev/null 2>&1 || true

for legacy in "$EXT_ID" "SCCTLM_Foto" "DR7"; do
  SYS_EXT_DIR="/Library/Application Support/Adobe/CEP/extensions/$legacy"
  if [ -e "$SYS_EXT_DIR" ]; then
    cat >&2 <<EOF

===========================================================================
WARNING: Duplicate system-wide SCCTLM_Foto installation detected!
Path: $SYS_EXT_DIR

Having both a user and system-wide copy can cause CEP crashes and update
conflicts in Adobe Photoshop. Please close Photoshop and remove it:

  sudo rm -rf "$SYS_EXT_DIR"
===========================================================================

EOF
  fi
done

echo "Installed. Restart Photoshop, then open Window > Extensions > SCCTLM_Foto."
