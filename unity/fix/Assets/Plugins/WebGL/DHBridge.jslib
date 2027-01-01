mergeInto(LibraryManager.library, {
  DH_RequestAccount: function() { if (window.DHUnityBridge) window.DHUnityBridge.requestAccount(); },
  DH_BuyItem: function(itemId) { if (window.DHUnityBridge) window.DHUnityBridge.buyItem(UTF8ToString(itemId)); },
  DH_OpenLogin: function() { if (window.DHUnityBridge) window.DHUnityBridge.openLogin(); }
});
