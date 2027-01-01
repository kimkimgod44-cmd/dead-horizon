mergeInto(LibraryManager.library, {
  DHLeerLocal: function(clavePtr) {
    var clave = UTF8ToString(clavePtr);
    var valor = "";
    try { valor = localStorage.getItem(clave) || ""; } catch(e) {}
    var bytes = lengthBytesUTF8(valor) + 1;
    var ptr = _malloc(bytes);
    stringToUTF8(valor, ptr, bytes);
    return ptr;
  },
  DHGuardarLocal: function(clavePtr, valorPtr) {
    try { localStorage.setItem(UTF8ToString(clavePtr), UTF8ToString(valorPtr)); } catch(e) {}
  }
});
