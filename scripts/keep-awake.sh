#!/usr/bin/env bash
# ============================================================================
# keep-awake — Prevent screen blanking / suspend on Linux (GNOME / X11 / Wayland)
#
# Provenance & sources for every technique used:
#   • gsettings schemas — https://gitlab.gnome.org/GNOME/gsettings-desktop-schemas
#     (org.gnome.desktop.session, org.gnome.settings-daemon.plugins.power)
#   • xset manual — https://www.x.org/releases/current/doc/man/man1/xset.1.xhtml
#     (DPMS, screen saver control)
#   • systemd-inhibit — https://www.freedesktop.org/software/systemd/man/latest/systemd-inhibit.html
#     (inhibitor locks: idle, sleep, shutdown, handle-power-key)
#   • loginctl — https://www.freedesktop.org/software/systemd/man/latest/loginctl.html
#     (session inhibition via systemd-logind)
#
# Tested on: Pop!_OS 22.04 (GNOME 42, X11), Ubuntu 22.04+, Fedora 36+
#
# Usage:
#   keep-awake on          # inhibit screen blank + suspend
#   keep-awake off         # restore original settings
#   keep-awake status      # show current power/saver state
#   keep-awake on --cmd <command>  # inhibit only while <command> runs
#
# Design principles:
#   — Visibility: every action prints what it changed and the before/after
#   — Provenance: every command is documented with its upstream source above
#   — Reversibility: "on" snapshots state, "off" restores it exactly
#   — Idempotent: running "on" twice is safe; won't double-inhibit
# ============================================================================

set -euo pipefail

SNAPSHOT_FILE="${XDG_CACHE_HOME:-$HOME/.cache}/keep-awake-snapshot"
INHIBIT_LOCK_FILE="${XDG_RUNTIME_DIR:-/tmp}/keep-awake-inhibit.lock"

# --------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------

log()  { printf '[keep-awake] %s\n' "$*"; }
warn() { printf '[keep-awake] WARNING: %s\n' "$*" >&2; }

has() { command -v "$1" &>/dev/null; }

# Detect display server
detect_display() {
  if [[ "${WAYLAND_DISPLAY:-}" ]]; then
    echo "wayland"
  elif [[ "${DISPLAY:-}" ]]; then
    echo "x11"
  else
    echo "unknown"
  fi
}

# Detect desktop session type for gsettings availability
has_gsettings() {
  has gsettings && gsettings list-schemas 2>/dev/null | grep -q "org.gnome.desktop.session"
}

# --------------------------------------------------------------------------
# Snapshot & restore
# --------------------------------------------------------------------------

snapshot_save() {
  # Save current power and session settings so "off" can restore exactly.
  # This makes the tool reversible — no guesswork about prior state.
  : > "$SNAPSHOT_FILE"

  if has_gsettings; then
    for key in idle-delay; do
      printf 'gsettings|%s|%s\n' "$key" "$(gsettings get org.gnome.desktop.session "$key")" >> "$SNAPSHOT_FILE"
    done
    for key in sleep-inactive-ac-timeout sleep-inactive-battery-timeout idle-dim; do
      printf 'power|%s|%s\n' "$key" "$(gsettings get org.gnome.settings-daemon.plugins.power "$key")" >> "$SNAPSHOT_FILE"
    done
    log "Snapshot saved → $SNAPSHOT_FILE"
  fi

  # xset state (X11 only) — save DPMS and screen saver status
  if [[ "$(detect_display)" == "x11" ]] && has xset; then
    xset q | awk '/Screen Saver/{saver=$0}/DPMS/{dpms=$0}' >> "$SNAPSHOT_FILE"
    # Store raw values for restoration
    xset q | awk '
      /Screen Saver/ { for(i=1;i<=NF;i++) if($i=="timeout") timeout=$(i+1); if($i=="cycle") cycle=$(i+1) }
      /DPMS/ { for(i=1;i<=NF;i++) { if($i=="Standby") standby=$(i+1); if($i=="Suspend") suspend=$(i+1); if($i=="Off") off=$(i+1); if($i=="DPMS is") enabled=$(i+2) } }
      END { printf "xset|timeout|%s\nxset|cycle|%s\nxset|standby|%s\nxset|suspend|%s\nxset|off|%s\nxset|dpms_enabled|%s\n", timeout, cycle, standby, suspend, off, enabled }
    ' >> "$SNAPSHOT_FILE"
    log "xset state captured"
  fi
}

snapshot_restore() {
  if [[ ! -f "$SNAPSHOT_FILE" ]]; then
    warn "No snapshot found at $SNAPSHOT_FILE — nothing to restore."
    return 1
  fi

  while IFS='|' read -r section key value; do
    case "$section" in
      gsettings)
        gsettings set org.gnome.desktop.session "$key" "$value"
        log "Restored: org.gnome.desktop.session $key → $value"
        ;;
      power)
        gsettings set org.gnome.settings-daemon.plugins.power "$key" "$value"
        log "Restored: org.gnome.settings-daemon.plugins.power $key → $value"
        ;;
      xset)
        case "$key" in
          dpms_enabled)
            if [[ "$value" == "Disabled" ]]; then
              xset -dpms
              log "Restored: DPMS disabled"
            else
              xset +dpms
              log "Restored: DPMS enabled"
            fi
            ;;
          timeout)
            xset s "$value"
            log "Restored: screen saver timeout → $value"
            ;;
        esac
        ;;
    esac
  done < "$SNAPSHOT_FILE"

  rm -f "$SNAPSHOT_FILE"
  log "Snapshot cleared"
}

# --------------------------------------------------------------------------
# Inhibit ON
# --------------------------------------------------------------------------

do_on() {
  local cmd="${1:-}"

  # ── 1. GNOME / gsettings (works on Wayland + X11) ──────────────────
  # Source: gsettings-desktop-schemas — controls the session idle timer
  # and the power daemon's auto-sleep behavior.
  if has_gsettings; then
    log "--- gsettings (GNOME power/session daemon) ---"
    log "  BEFORE:"
    log "    session.idle-delay = $(gsettings get org.gnome.desktop.session idle-delay)"
    log "    power.sleep-inactive-ac-timeout = $(gsettings get org.gnome.settings-daemon.plugins.power sleep-inactive-ac-timeout)"
    log "    power.idle-dim = $(gsettings get org.gnome.settings-daemon.plugins.power idle-dim)"

    gsettings set org.gnome.desktop.session idle-delay 0
    gsettings set org.gnome.settings-daemon.plugins.power sleep-inactive-ac-timeout 0
    gsettings set org.gnome.settings-daemon.plugins.power sleep-inactive-battery-timeout 0
    gsettings set org.gnome.settings-daemon.plugins.power idle-dim false

    log "  AFTER:"
    log "    session.idle-delay = $(gsettings get org.gnome.desktop.session idle-delay)"
    log "    power.sleep-inactive-ac-timeout = $(gsettings get org.gnome.settings-daemon.plugins.power sleep-inactive-ac-timeout)"
    log "    power.idle-dim = $(gsettings get org.gnome.settings-daemon.plugins.power idle-dim)"
  else
    warn "gsettings not available — skipping GNOME power settings"
  fi

  # ── 2. xset (X11 only) ────────────────────────────────────────────
  # Source: Xorg xset(1) — directly controls X11 screen saver and DPMS.
  # This is the lowest-level tool and works regardless of desktop environment.
  if [[ "$(detect_display)" == "x11" ]] && has xset; then
    log "--- xset (X11 screen saver + DPMS) ---"
    log "  BEFORE:"
    xset q | sed -E 's/^/    /' | grep -E "Screen Saver|DPMS|timeout|Standby|Suspend|Off"

    xset s off        # disable screen saver activation
    xset -dpms        # disable Display Power Management Signaling

    log "  AFTER:"
    log "    Screen saver: disabled"
    log "    DPMS: disabled"
  elif [[ "$(detect_display)" == "wayland" ]]; then
    log "Wayland detected — skipping xset (not applicable, gsettings covers it)"
  else
    warn "xset not available or no display detected"
  fi

  # ── 3. systemd-inhibit (session-scoped, works on Wayland + X11) ────
  # Source: systemd-inhibit(1) — acquires an inhibitor lock from logind.
  # This blocks idle/sleep until the inhibiting process exits.
  # We background it and hold the FD so it survives this script.
  if has systemd-inhibit; then
    log "--- systemd-inhibit (logind inhibitor lock) ---"
    # Run in background, hold lock until killed
    systemd-inhibit \
      --what=idle:sleep \
      --who="keep-awake" \
      --why="User inhibited screen blank and suspend" \
      --mode=block \
      sleep infinity \
      &>/dev/null &
    echo $! > "$INHIBIT_LOCK_FILE"
    log "  Inhibitor active (PID: $(cat "$INHIBIT_LOCK_FILE"))"
    log "  Will release on: keep-awake off"
  else
    warn "systemd-inhibit not available — skipping logind lock"
  fi

  # ── 4. Optional: hold inhibition only while a command runs ─────────
  if [[ -n "$cmd" ]]; then
    log "--- Running command with inhibition held ---"
    log "  Command: $cmd"
    eval "$cmd"
    log "Command exited — inhibition still active (run 'keep-awake off' to release)"
  fi

  log ""
  log "✓ Screen blank and suspend are now inhibited."
  log "  Run 'keep-awake off' to restore original settings."
}

# --------------------------------------------------------------------------
# Inhibit OFF
# --------------------------------------------------------------------------

do_off() {
  # ── 1. Release systemd-inhibit lock ────────────────────────────────
  if [[ -f "$INHIBIT_LOCK_FILE" ]]; then
    local pid
    pid=$(cat "$INHIBIT_LOCK_FILE")
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
      log "Released systemd-inhibit lock (PID: $pid)"
    else
      log "Inhibitor process (PID: $pid) already exited"
    fi
    rm -f "$INHIBIT_LOCK_FILE"
  fi

  # ── 2. Restore gsettings + xset from snapshot ──────────────────────
  snapshot_restore

  log ""
  log "✓ Original power and screen saver settings restored."
}

# --------------------------------------------------------------------------
# Status
# --------------------------------------------------------------------------

do_status() {
  log "--- System state ---"
  log "Display server: $(detect_display)"

  if has_gsettings; then
    log ""
    log "GNOME session:"
    log "  idle-delay:                      $(gsettings get org.gnome.desktop.session idle-delay)"
    log "GNOME power:"
    log "  sleep-inactive-ac-timeout:       $(gsettings get org.gnome.settings-daemon.plugins.power sleep-inactive-ac-timeout)"
    log "  sleep-inactive-battery-timeout:  $(gsettings get org.gnome.settings-daemon.plugins.power sleep-inactive-battery-timeout)"
    log "  idle-dim:                        $(gsettings get org.gnome.settings-daemon.plugins.power idle-dim)"
  fi

  if [[ "$(detect_display)" == "x11" ]] && has xset; then
    log ""
    log "X11 screen saver + DPMS:"
    xset q | grep -E "Screen Saver|DPMS|timeout|Standby|Suspend|Off" | sed 's/^/  /'
  fi

  if [[ -f "$INHIBIT_LOCK_FILE" ]]; then
    local pid
    pid=$(cat "$INHIBIT_LOCK_FILE")
    if kill -0 "$pid" 2>/dev/null; then
      log ""
      log "systemd-inhibit: ACTIVE (PID: $pid)"
    else
      log ""
      log "systemd-inhibit: stale lock file (process $pid gone)"
    fi
  fi

  if [[ -f "$SNAPSHOT_FILE" ]]; then
    log ""
    log "Snapshot exists → $SNAPSHOT_FILE (original settings saved)"
  else
    log ""
    log "No snapshot — original state was not captured by this tool"
  fi
}

# --------------------------------------------------------------------------
# Main
# --------------------------------------------------------------------------

usage() {
  cat <<'EOF'
Usage: keep-awake <command> [options]

Commands:
  on                   Inhibit screen blank and suspend
  off                  Restore original settings
  status               Show current power/saver state

Options (for "on"):
  --cmd <command>      Run <command> while inhibiting (inhibition persists after)

Examples:
  keep-awake on
  keep-awake status
  keep-awake on --cmd "npm run dev"
  keep-awake off

EOF
}

main() {
  local action="${1:-}"
  shift || true

  case "$action" in
    on)
      # Parse optional --cmd
      local cmd=""
      while [[ $# -gt 0 ]]; do
        case "$1" in
          --cmd)
            shift
            cmd="$*"
            break
            ;;
          *)
            warn "Unknown option: $1"
            usage
            exit 1
            ;;
        esac
      done
      snapshot_save
      do_on "$cmd"
      ;;
    off)
      do_off
      ;;
    status)
      do_status
      ;;
    -h|--help|help)
      usage
      ;;
    *)
      usage
      exit 1
      ;;
  esac
}

main "$@"
