import { join, normalize, sep } from "node:path";

const root = join(import.meta.dir, "../dist/site");
const port = Number(process.env.PORT ?? 4173);

const server = Bun.serve({
  port,
  async fetch(request) {
    const url = new URL(request.url);
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith("/")) path += "index.html";

    const filePath = normalize(join(root, path));
    if (!filePath.startsWith(`${root}${sep}`) && filePath !== root) {
      return new Response("Forbidden", { status: 403 });
    }

    const file = Bun.file(filePath);
    if (!(await file.exists())) {
      return new Response("Not found", { status: 404 });
    }
    return new Response(file);
  },
});

console.log(`iStat website: ${server.url.href}`);
console.log("Press Ctrl+C to stop.");
