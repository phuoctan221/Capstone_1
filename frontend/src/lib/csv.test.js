import { describe, expect, it } from "vitest";
import { csvToObjects, parseCsv, toCsv } from "./csv";

describe("csv", () => {
  it("parses quotes, escaped quotes, commas and CRLF", () => {
    const text = '﻿word,meaning\r\n"deploy","triển khai, phát hành"\r\n"say ""hi""",chào\r\n';
    expect(parseCsv(text)).toEqual([
      ["word", "meaning"],
      ["deploy", "triển khai, phát hành"],
      ['say "hi"', "chào"],
    ]);
  });

  it("maps rows to objects with lower-cased headers and skips blank lines", () => {
    expect(csvToObjects("Word,Level\nlatency,B1\n\n")).toEqual([{ word: "latency", level: "B1" }]);
  });

  it("round-trips values that need quoting", () => {
    const out = toCsv(["a", "b"], [["x,y", 'say "hi"']]);
    expect(parseCsv(out)).toEqual([
      ["a", "b"],
      ["x,y", 'say "hi"'],
    ]);
  });
});
