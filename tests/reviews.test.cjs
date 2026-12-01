const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const exportsObject = {};
vm.runInNewContext(
  ts.transpileModule(fs.readFileSync("lib/reviews.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
  { exports: exportsObject, Number, String, Math, RegExp, Object, Array },
);

test("validateReviewInput accepts valid ratings and rejects out-of-range or spam links", () => {
  const valid = exportsObject.validateReviewInput({
    rating: 5,
    role: "artist",
    displayName: "Grace Choir Lusaka",
    country: "Zambia",
    comment: "Clean gospel sound and fast uploads!",
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.data.rating, 5);
  assert.equal(valid.data.role, "artist");

  const badRating = exportsObject.validateReviewInput({
    rating: 6,
    displayName: "User",
  });
  assert.equal(badRating.ok, false);

  const floatRating = exportsObject.validateReviewInput({
    rating: 4.5,
    displayName: "User",
  });
  assert.equal(floatRating.ok, false);

  const spamLink = exportsObject.validateReviewInput({
    rating: 5,
    displayName: "Listener",
    comment: "Check out https://spam-site.xyz for free coins",
  });
  assert.equal(spamLink.ok, false);

  const fallbackRole = exportsObject.validateReviewInput({
    rating: 4,
    role: "unknown",
    displayName: "David",
  });
  assert.equal(fallbackRole.ok, true);
  assert.equal(fallbackRole.data.role, "listener");
});

test("summarizeReviews calculates accurate average and ignores hidden reviews", () => {
  const summary = exportsObject.summarizeReviews([
    { rating: 5, status: "published" },
    { rating: 5, status: "published" },
    { rating: 4, status: "published" },
    { rating: 1, status: "hidden" },
  ]);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.averageRating, 4.7);
  assert.equal(summary.distribution[5], 2);
  assert.equal(summary.distribution[4], 1);
  assert.equal(summary.distribution[1], 0);
});

test("summarizeReviews returns zeroed summary for empty list", () => {
  const summary = exportsObject.summarizeReviews([]);
  assert.equal(summary.totalCount, 0);
  assert.equal(summary.averageRating, 0);
});
