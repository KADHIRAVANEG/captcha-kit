import assert from "node:assert/strict";
import { constants, closeSync, copyFileSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, writeFileSync, chmodSync } from "node:fs";
import { resolve, join } from "node:path";
import { createHash } from "node:crypto";
export const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");

export function snapshotBundle(source, destination) {
  assert.ok(lstatSync(source).isDirectory() && !lstatSync(source).isSymbolicLink(), "Bundle must be a real directory");
  let size = 0;
  const files = [];
  function copy(from, to, relative = "") {
    mkdirSync(to, { mode: 0o755 });
    for (const name of readdirSync(from).sort()) {
      assert.ok(!name.startsWith("."), "Hidden files are not allowed in public bundles");
      const src = join(from, name), dst = join(to, name), key = relative + name;
      const stat = lstatSync(src);
      assert.ok(!stat.isSymbolicLink(), "Bundle symlinks are forbidden");
      if (stat.isDirectory()) { copy(src, dst, key + "/"); continue; }
      assert.ok(stat.isFile() && stat.nlink === 1, "Bundle entries must be regular, unlinked files");
      const fd = openSync(src, constants.O_RDONLY | constants.O_NOFOLLOW);
      let bytes;
      try {
        const opened = fstatSync(fd);
        assert.ok(opened.isFile() && opened.nlink === 1 && opened.ino === stat.ino, "Bundle changed while opening");
        size += opened.size;
        assert.ok(size <= 256 * 1024 * 1024, "Public bundle exceeds harness's 256 MiB asset limit");
        bytes = readFileSync(fd);
      } finally { closeSync(fd); }
      writeFileSync(dst, bytes, { flag: "wx", mode: 0o444 });
      files.push({ path: key, bytes: bytes.length, sha256: sha256(bytes) });
    }
    chmodSync(to, 0o555);
  }
  copy(resolve(source), resolve(destination));
  assert.ok(files.some(file => file.path === "main.mjs"), "Bundle requires main.mjs");
  return { files, sha256: sha256(JSON.stringify(files)), bytes: size };
}
export function snapshotRuntime(destination) {
  mkdirSync(destination, { mode: 0o755 });
  const source = new URL("../runtime/worker.mjs", import.meta.url);
  copyFileSync(source, join(destination, "worker.mjs"));
  chmodSync(join(destination, "worker.mjs"), 0o444);
  chmodSync(destination, 0o555);
  return sha256(readFileSync(source));
}

export function sourceInventory(directory) {
  const files = [];
  function visit(path, prefix = "") {
    for (const name of readdirSync(path).sort()) {
      const entry = join(path, name), key = prefix + name, stat = lstatSync(entry);
      assert.ok(!stat.isSymbolicLink(), "Harness source cannot contain symlinks");
      if (stat.isDirectory()) visit(entry, key + "/");
      else { assert.ok(stat.isFile()); files.push({ path: key, sha256: sha256(readFileSync(entry)) }); }
    }
  }
  visit(directory);
  return { files, sha256: sha256(JSON.stringify(files)) };
}
