(function () {
  const { findByProps, findByName, findAllByProps } = vendetta.metro;
  const { after, before } = vendetta.patcher;
  const { registerCommand } = vendetta.commands;
  const { showToast } = vendetta.ui.toasts;
  const { getAssetIDByName } = vendetta.ui.assets;
  const { ReactNative } = vendetta.metro.common;
  const { StatusBar, View } = ReactNative;

  let isFullScreen = false;
  let unpatches = [];

  const ChannelStore = findByProps("getChannel", "getDMFromUserId");
  const SelectedChannelStore = findByProps("getChannelId", "getVoiceChannelId");

  function isCurrentChannelDM() {
    const channelId = SelectedChannelStore?.getChannelId?.();
    if (!channelId) return false;
    const channel = ChannelStore?.getChannel?.(channelId);
    return channel?.type === 1 || channel?.type === 3;
  }

  function toggleFullScreen(forceState) {
    isFullScreen = typeof forceState === "boolean" ? forceState : !isFullScreen;

    if (StatusBar?.setHidden) {
      StatusBar.setHidden(isFullScreen, "none");
    }

    showToast(
      isFullScreen ? "Full-Screen Mode: ON" : "Full-Screen Mode: OFF",
      getAssetIDByName(isFullScreen ? "ic_fullscreen" : "ic_fullscreen_exit")
    );
  }

  function hideElement(res) {
    if (!res?.props) return res;
    res.props.style = [
      res.props.style,
      {
        height: 0,
        minHeight: 0,
        maxHeight: 0,
        paddingTop: 0,
        paddingBottom: 0,
        marginTop: 0,
        opacity: 0,
        overflow: "hidden",
        display: "none",
      },
    ];
    return res;
  }

  return {
    onLoad() {
      // 1. Register /fullscreen command
      unpatches.push(
        registerCommand({
          name: "fullscreen",
          displayName: "fullscreen",
          description: "Toggle full-screen mode for your current DM",
          displayDescription: "Toggle full-screen mode for your current DM",
          options: [],
          applicationId: "-1",
          inputType: 1,
          type: 1,
          execute: () => toggleFullScreen(),
        })
      );

      // 2. Patch all modern Discord iOS header candidates
      const headerCandidates = [
        findByName("Header", false),
        findByName("NavigationBar", false),
        findByName("ChatHeader", false),
        findByProps("HeaderTitle"),
        findByProps("ScreenStackHeaderConfig"),
      ].filter(Boolean);

      for (const mod of headerCandidates) {
        if (typeof mod?.default === "function") {
          unpatches.push(
            after("default", mod, (_, res) => {
              if (!isFullScreen || !isCurrentChannelDM()) return res;
              return hideElement(res);
            })
          );
        }
      }

      // 3. Intercept React Native View renders that carry header/navigation testIDs or accessibilityLabels
      if (View?.render) {
        unpatches.push(
          after("render", View, (_, res) => {
            if (!isFullScreen || !isCurrentChannelDM() || !res?.props) return res;

            const testID = String(res.props.testID || "").toLowerCase();
            const label = String(res.props.accessibilityLabel || "").toLowerCase();

            if (
              testID.includes("header") ||
              testID.includes("navigation-bar") ||
              testID.includes("chat-header") ||
              label.includes("navigation bar")
            ) {
              return hideElement(res);
            }
            return res;
          })
        );
      }
    },

    onUnload() {
      if (StatusBar?.setHidden) {
        StatusBar.setHidden(false, "none");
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
