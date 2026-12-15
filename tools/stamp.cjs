// Stamp css/js links in index.html with a fresh version so the CDN can never
// serve a stale stylesheet or script against fresh HTML.
const fs = require("fs");
const crypto = require("crypto");
const files = ["css/theme.css", "js/storage.js", "js/app.js"];
const v = files
  .map(f => crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex").slice(0, 8))
  .join("");
let html = fs.readFileSync("index.html", "utf8");
html = html.replace(/(css\/theme\.css)(\?v=[^"]*)?/g, `$1?v=${v}`);
html = html.replace(/(js\/storage\.js)(\?v=[^"]*)?/g, `$1?v=${v}`);
html = html.replace(/(js\/app\.js)(\?v=[^"]*)?/g, `$1?v=${v}`);
fs.writeFileSync("index.html", html);
console.log("stamped", v);
