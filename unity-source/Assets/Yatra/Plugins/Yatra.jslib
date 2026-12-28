mergeInto(LibraryManager.library, {
  YatraJoin: function(field) {
    var home = window.YatraHome;
    if (!home || !home.join) return 0;
    home.join(HEAPF32.slice(field >> 2, (field >> 2) + 641 * 641));
    return 1;
  },
  YatraTrees: function(ptr,count) {window.YatraHome.trunks = HEAPF32.slice(ptr >> 2,(ptr >> 2)+count);},
  YatraView: function(ptr) {
    var home = window.YatraHome;
    if (!home || !home.draw) return 0;
    var view = home.draw();
    if (!view) return 0;
    HEAPF32.set(view, ptr >> 2);
    return 1;
  }
});
