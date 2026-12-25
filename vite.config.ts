import { hash } from "node:crypto";
import { cp, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const filename = "REQUIREMENTS.md";
const markdown = /\.(?:md|markdown)$/i;
const version = (data: Buffer) => hash("sha256", data).slice(0, 16);

export default defineConfig(async ({ command }) => {
  // Emit exactly the bytes used to version the reader's request.
  const source = command === "build" ? await readFile(filename) : undefined;
  return {
    base: "./",
    define: { __REQUIREMENTS_VERSION__: JSON.stringify(source ? version(source) : "") },
    server: {
      fs: {
        allow: ["index.html", "src", "node_modules"],
        deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "*.{md,markdown}"],
      },
      watch: { ignored: [`**/${filename}`] },
    },
    build: { copyPublicDir: false },
    plugins: [react(), {
      name: "shortdrama-config",
      handleHotUpdate({ file, server }) {
        if (file !== resolve(server.config.root, "src/app.config.ts")) return;
        // Recreate the catalog, demo seeds and decoder defaults together.
        server.ws.send({ type: "full-reload" });
        return [];
      },
    }, {
      name: "shortdrama-requirements",
      configureServer(server) {
        const file = resolve(server.config.root, filename);
        // Vite's public middleware bypasses fs.deny. Check before it and the SPA fallback.
        server.middlewares.use(async (req, res, next) => {
          let path: string;
          try {
            path = decodeURIComponent((req.url ?? "").split("?")[0]);
          } catch {
            res.writeHead(400).end();
            return;
          }
          if (!markdown.test(path)) return next();
          if (path !== `/${filename}` || !["GET", "HEAD"].includes(req.method ?? "")) {
            res.writeHead(404).end();
            return;
          }
          res.setHeader("Cache-Control", "no-cache");
          try {
            const content = await readFile(file);
            const etag = `"${version(content)}"`;
            res.setHeader("ETag", etag);
            res.setHeader("Content-Type", "text/markdown; charset=utf-8");
            if (req.headers["if-none-match"] === etag) res.writeHead(304).end();
            else res.end(req.method === "HEAD" ? undefined : content);
          } catch {
            res.writeHead(404).end();
          }
        });
      },
      buildStart() {
        if (source) this.emitFile({ type: "asset", fileName: filename, source });
      },
      async writeBundle({ dir }) {
        if (dir) await cp("public", dir, {
          recursive: true,
          filter: path => !markdown.test(path),
        });
      },
    }],
  };
});
