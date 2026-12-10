import { describe, expect, it } from "vitest";
import { page } from "./helpers";
import { decodeValue, extractStream, findByKey, parseRows, readArray } from "../flight";

const byteLength = (s: string) => new TextEncoder().encode(s).length;

describe("flight reader", () => {
  it("joins chunks split in the middle of a value", () => {
    const stream = '5:[["$","div",null,{"events":[{"slug":"a","title":"One"}]}]]\n';
    expect(extractStream(page(stream, 7))).toBe(stream);
    expect(readArray<{ slug: string }>(page(stream, 7), "events")).toEqual([{ slug: "a", title: "One" }]);
  });

  it("reads text rows by byte length, including multibyte characters, and resolves references", () => {
    const body = "Plan → build → ship, café.";
    const stream =
      "1c:T" + byteLength(body).toString(16) + "," + body +
      '5:[["$","div",null,{"posts":[{"slug":"p","title":"P","content":"$1c"}]}]]\n';
    const rows = parseRows(stream);
    expect(rows.text.get("1c")).toBe(body);
    expect(readArray<{ content: string }>(page(stream), "posts")[0].content).toBe(body);
  });

  it("skips resource hint rows that have no id", () => {
    const stream = '1:"$Sreact.fragment"\n:HL["/a.css","style"]\n:HL["/b.css","style"]\n5:[{"events":[{"slug":"a"}]}]\n';
    expect(readArray<{ slug: string }>(page(stream), "events")).toEqual([{ slug: "a" }]);
  });

  it("decodes undefined, dates and escaped dollar signs, and leaves other values alone", () => {
    const rows = parseRows("");
    expect(decodeValue({ a: "$undefined", b: "$D2026-09-02T00:00:00.000Z", c: "$$5", d: "plain", e: ["$undefined", 1] }, rows)).toEqual({
      b: "2026-09-02T00:00:00.000Z",
      c: "$5",
      d: "plain",
      e: [undefined, 1],
    });
  });

  it("returns nothing when the page has no flight data or no matching key", () => {
    expect(readArray("<html>nothing</html>", "events")).toEqual([]);
    expect(readArray(page('5:[{"other":[{"slug":"x"}]}]\n'), "events")).toEqual([]);
    expect(findByKey(parseRows("not a row"), "events", () => true)).toBeNull();
  });

  it("skips array values that do not pass the check, such as the breadcrumb items", () => {
    const stream = '5:[[{"items":[{"name":"Home","url":"/"}]},{"items":[{"slug":"s","shortDescription":"d"}]}]]\n';
    expect(readArray<{ slug: string }>(page(stream), "items").map((i) => i.slug)).toEqual(["s"]);
  });

  it("does not break on braces and quotes inside text", () => {
    const body = 'He said "{not json}" and left.';
    const stream = "2:T" + byteLength(body).toString(16) + "," + body + '5:[{"posts":[{"slug":"q","content":"$2"}]}]\n';
    expect(readArray<{ content: string }>(page(stream), "posts")[0].content).toBe(body);
  });
});
