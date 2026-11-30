const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const exportsObject = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync("lib/song-dates.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: exportsObject, Date, Intl });

test("song dates handle legacy timestamps, missing values, and Zambia time", () => {
  assert.equal(exportsObject.formatSongDate({ seconds: 0 }), "1 Jan 1970");
  assert.equal(exportsObject.formatSongDate(null), "");
  assert.equal(exportsObject.formatSongDate("invalid"), "");
  assert.equal(exportsObject.formatSongDate("2026-10-06T23:30:00Z", true), "7 Oct 2026, 01:30");
  assert.equal(exportsObject.formatSongDate({ toDate: () => new Date("2026-03-01T00:00:00Z") }), "1 Mar 2026");
});

test("original release dates reject impossible calendar dates", () => {
  assert.equal(exportsObject.validReleaseDate("2024-02-29"), true);
  assert.equal(exportsObject.validReleaseDate("2026-02-29"), false);
  assert.equal(exportsObject.validReleaseDate("2026-02-31"), false);
  assert.equal(exportsObject.validReleaseDate("2026-13-01"), false);
  assert.equal(exportsObject.validReleaseDate("2026-10-07"), true);
  assert.equal(exportsObject.validReleaseDate(""), false);
});
