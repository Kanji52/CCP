"use strict";
/* ---- LIBRARY ----
   v2.4.0: the Library is part of Resources now (one tab, with a "Study sets" filter): js/resources.js.
   The shared sets are still the LIBRARY list (js/core.js). This stays so older calls keep working. */
function renderLibrary(v){ resState.kind='sets'; renderResources(v); }
function libSearch(t){ resSearch(t); }
