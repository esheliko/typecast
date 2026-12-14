import test from "node:test";
import assert from "node:assert/strict";
import { buildEntries, parseCsv, stars } from "../../src/lib/letterboxd-parse";

test("parseCsv handles quotes, commas and escaped quotes", () => {
  const r = parseCsv('Name,Year\n"Hello, World",2001\n"She said ""hi""",2002\n');
  assert.equal(r[0].Name, "Hello, World");
  assert.equal(r[1].Name, 'She said "hi"');
  assert.equal(r[1].Year, "2002");
});

test("stars clamps and rounds ratings to 0-5", () => {
  assert.equal(stars("4.5"), 5);
  assert.equal(stars("7"), 5);
  assert.equal(stars("-1"), 0);
  assert.equal(stars(undefined), 0);
  assert.equal(stars("abc"), 0);
});

test("buildEntries merges a film across files, rewatches in the diary included", () => {
  // In a real export the diary's Letterboxd URI links each diary entry, not the film.
  const files = [
    { name: "watched.csv", text: "Date,Name,Year,Letterboxd URI\n2020-01-01,Heat,1995,https://boxd.it/film1\n" },
    { name: "ratings.csv", text: "Date,Name,Year,Letterboxd URI,Rating\n2024-05-01,Heat,1995,https://boxd.it/film1,4.5\n" },
    { name: "diary.csv", text: "Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2021-03-02,Heat,1995,https://boxd.it/log1,3,,,2021-03-01\n2024-05-01,Heat,1995,https://boxd.it/log2,5,Yes,,2024-04-30\n" },
    { name: "watchlist.csv", text: "Date,Name,Year,Letterboxd URI\n2024-06-01,Thief,1981,https://boxd.it/film2\n" },
  ];
  const out = buildEntries(files);
  assert.equal(out.length, 2);
  const heat = out.find((e) => e.name === "Heat")!;
  assert.equal(heat.rating, 5, "ratings.csv (4.5 rounds to 5) is the current rating");
  assert.equal(heat.date, "2024-04-30", "the latest diary date");
  assert.equal(heat.watched, true);
  const thief = out.find((e) => e.name === "Thief")!;
  assert.equal(thief.watchlist, true);
  assert.equal(thief.watched, false);
});
