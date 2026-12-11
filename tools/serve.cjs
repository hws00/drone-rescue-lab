const http = require("http"),
  fs = require("fs"),
  path = require("path");
const root = path.resolve(__dirname, "..");
http
  .createServer((req, res) => {
    let p = path.resolve(
      root,
      "." +
        decodeURIComponent(
          req.url.split("?")[0] === "/" ? "/index.html" : req.url.split("?")[0],
        ),
    );
    if (!p.startsWith(root + path.sep)) {
      res.writeHead(403);
      return res.end();
    }
    fs.readFile(p, (e, b) => {
      if (e) {
        res.writeHead(404);
        return res.end("Not found");
      }
      res.setHeader(
        "Content-Type",
        {
          ".html": "text/html; charset=utf-8",
          ".js": "text/javascript; charset=utf-8",
          ".css": "text/css",
          ".json": "application/json",
          ".svg": "image/svg+xml",
        }[path.extname(p)] || "application/octet-stream",
      );
      res.end(b);
    });
  })
  .listen(8765, "127.0.0.1", () => console.log("http://127.0.0.1:8765"));
