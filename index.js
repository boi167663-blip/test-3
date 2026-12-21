import { findByProps, findByName } from "@vendetta/metro";
import { after } from "@vendetta/patcher";
import { registerCommand } from "@vendetta/commands";
import { showToast } from "@vendetta/ui/toasts";
import { getAssetIDByName } from "@vendetta/ui/assets";
import { ReactNative } from "@vendetta/metro/common";

const { StatusBar } = ReactNative;

let isFullScreen = false;
let unpatches = [];

// Locate Discord's mobile header and channel store modules
const ChannelStore = findByProps("getChannel", "getDMFromUserId");
const SelectedChannelStore = findByProps("getChannelId", "getVoiceChannelId");
const HeaderModule = findByName("Header", false) || findByProps("HeaderTitle");

function isCurrentChannelDM() {
  const channelId = SelectedChannelStore?.getChannelId?.();
  if (!channelId) return false;
  const channel = ChannelStore?.getChannel?.(channelId);
  // Type 1 = DM, Type 3 = Group DM
  return channel?.type === 1 || channel?.type === 3;
}

function toggleFullScreen(forceState) {
  isFullScreen = typeof forceState === "boolean" ? forceState : !isFullScreen;

  // Hide or restore iOS Status Bar
  if (StatusBar?.setHidden) {
    StatusBar.setHidden(isFullScreen, "slide");
  }

  showToast(
    isFullScreen ? "Full-Screen Mode: ON" : "Full-Screen Mode: OFF",
    getAssetIDByName(isFullScreen ? "ic_fullscreen" : "ic_fullscreen_exit")
  );
}

export default {
  onLoad() {
    // 1. Register /fullscreen slash command (local-only, never sends a message)
    const unregisterCmd = registerCommand({
      name: "fullscreen",
      displayName: "fullscreen",
      description: "Toggle full-screen mode for your current DM",
      displayDescription: "Toggle full-screen mode for your current DM",
      options: [],
      applicationId: "-1",
      inputType: 1,
      type: 1,
      execute: () => {
        toggleFullScreen();
      },
    });
    unpatches.push(unregisterCmd);

    // 2. Patch top navigation header to collapse height when in a DM + FullScreen
    if (HeaderModule?.default) {
      const unpatchHeader = after("default", HeaderModule, (_, res) => {
        if (!isFullScreen || !isCurrentChannelDM() || !res?.props) return res;

        res.props.style = [
          res.props.style,
          {
            height: 0,
            minHeight: 0,
            opacity: 0,
            overflow: "hidden",
            display: "none",
          },
        ];
        return res;
      });
      unpatches.push(unpatchHeader);
    }
  },

  onUnload() {
    // Restore status bar and clean up all patches
    if (StatusBar?.setHidden) {
      StatusBar.setHidden(false, "slide");
    }
    isFullScreen = false;
    for (const unpatch of unpatches) {
      try {
        unpatch();
      } catch {}
    }
    unpatches = [];
  },
};
