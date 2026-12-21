(function () {
  const { findByProps, findByName } = vendetta.metro;
  const { after } = vendetta.patcher;
  const { registerCommand } = vendetta.commands;
  const { showToast } = vendetta.ui.toasts;
  const { getAssetIDByName } = vendetta.ui.assets;
  const { StatusBar } = vendetta.metro.common.ReactNative;

  let isFullScreen = false;
  let unpatches = [];

  const ChannelStore = findByProps("getChannel", "getDMFromUserId");
  const SelectedChannelStore = findByProps("getChannelId", "getVoiceChannelId");
  const HeaderModule = findByName("Header", false) || findByProps("HeaderTitle");

  function isCurrentChannelDM() {
    const channelId = SelectedChannelStore?.getChannelId?.();
    if (!channelId) return false;
    const channel = ChannelStore?.getChannel?.(channelId);
    return channel?.type === 1 || channel?.type === 3;
  }

  function toggleFullScreen(forceState) {
    isFullScreen = typeof forceState === "boolean" ? forceState : !isFullScreen;

    if (StatusBar?.setHidden) {
      StatusBar.setHidden(isFullScreen, "slide");
    }

    showToast(
      isFullScreen ? "Full-Screen Mode: ON" : "Full-Screen Mode: OFF",
      getAssetIDByName(isFullScreen ? "ic_fullscreen" : "ic_fullscreen_exit")
    );
  }

  return {
    onLoad() {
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
})();
