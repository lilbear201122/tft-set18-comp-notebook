"use strict";
/* ---------------- boot ---------------- */
load().then(versionsSync).then(renderAll);
linksLoad().then(renderLinks);
