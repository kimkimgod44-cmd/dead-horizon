mergeInto(LibraryManager.library,{
 DH_PlayMusic:function(i){ if(window.DH_PlayMusic)window.DH_PlayMusic(i); },
 DH_ShowLogin:function(){ if(window.DH_ShowLogin)window.DH_ShowLogin(); },
 DH_ShowLobby:function(json){ if(window.DH_ShowLobby)window.DH_ShowLobby(UTF8ToString(json)); },
 DH_SetFps:function(f){ if(window.DH_SetFps)window.DH_SetFps(f); },
 DH_SetHud:function(json){ if(window.DH_SetHud)window.DH_SetHud(UTF8ToString(json)); }
});
