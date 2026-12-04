// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { smart, words, maqaf, newBook, chapter } from "../src/model";
import { mapped } from "../src/import";
import { buildEpub } from "../src/epub";
import mammoth from "mammoth";
import JSZip from "jszip";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
describe("Hebrew input", () => {
  it.each([
    ["צה", '"', "ל", "״"],
    ["תנ", '"', "ך", "״"],
    ["צה”", "ל", "", "״ל"],
    ["ג", "'", "י", "׳"],
    ["ז", "'", "", "׳"],
    ["צ", "'", "י", "׳"],
    [" ", '"', "", "“"],
    ["(", '"', "", "“"],
    ["hello", '"', "", "”"],
    ["", "'", "", "‘"],
    ["end", "'", "", "’"],
    ["-", "-", "", "–"],
    ["–", "-", "", "—"],
    ["..", ".", "", "…"],
  ])("%s + %s", (before, ch, after, want) =>
    expect(smart(before, ch, after)[1]).toBe(want),
  );
  it("low opening and maqaf", () => {
    expect(smart("", '"', "", "low-high")[1]).toBe("„");
    expect(maqaf.codePointAt(0)).toBe(0x5be);
  });
  it("counts vocalized words, splits maqaf, keeps abbreviations", () =>
    expect(words("בַּיִת בית־ספר צה״ל Platform 12")).toBe(6));
});
it("maps a real DOCX with notes and emphasis", async () => {
  const { value } = await mammoth.convertToHtml({ path: "tests/fixture.docx" });
  const c = mapped(value, "b");
  expect(c).toHaveLength(3);
  expect(c[0].html).toContain("data-note");
  expect(c[0].html).toContain("<em>");
  expect(c[1].html).toContain("<h2>");
  expect(c[1].html).toContain("<strong>");
});
it("packages a valid navigable EPUB with per-chapter notes", async () => {
  const b = newBook("דפים & מילים"),
    cs = ["א", "ב", "ג"].map((n) =>
      chapter(
        b,
        n,
        '<p>ספר <span data-note="בדיקה"></span><span data-note="עוד"></span></p><hr>',
      ),
    );
  const bytes = await buildEpub(b, cs);
  expect(new DataView(bytes.buffer).getUint16(8, true)).toBe(0);
  const zip = await JSZip.loadAsync(bytes);
  expect(Object.keys(zip.files)[0]).toBe("mimetype");
  expect(await zip.file("mimetype").async("text")).toBe("application/epub+zip");
  for (const [file, s] of [
    ["content.opf", 'page-progression-direction="rtl"'],
    ["nav.xhtml", "landmarks"],
    ["chapter1.xhtml", "fnref2"],
    ["chapter2.xhtml", 'id="fn1"'],
  ])
    expect(await zip.file("OEBPS/" + file).async("text")).toContain(s);
  const dir = mkdtempSync("./unit-");
  try {
    writeFileSync(dir + "/test.epub", bytes);
    expect(
      execFileSync("java", ["-jar", "/usr/bin/epubcheck", dir + "/test.epub"], {
        encoding: "utf8",
      }),
    ).toContain("0 errors");
  } finally {
    rmSync(dir, { recursive: true });
  }
}, 60000);

import {matcher, matches} from "../src/find";
it("maps a Hebrew whole word back to its marked source", () => {
  const options={word:true,nikud:true};
  expect(matches("ושלום שָׁלוֹם",matcher("שלום",options),true).map(({from,to})=>[from,to])).toEqual([[6,13]]);
});
import {wordDiff} from "../src/history";
it("diffs words in Hebrew reading order",()=>{
 expect(wordDiff("א ב ג","א ד ג")).toEqual([["span","א"],["del","ב"],["ins","ד"],["span","ג"]]);
});
import {alive} from "../src/lease";
it("expires abandoned heartbeat leases",()=>{
 expect(alive({until:102},101)).toBe(true);
 expect(alive({until:102},102)).toBe(false);
});
import {proseIssues} from "../src/validate";
it("locates bidi controls without flagging ordinary Hebrew",()=>{
 expect(proseIssues("שלום")).toEqual([]);
 expect(proseIssues("ימין\u202e")).toHaveLength(1);
});
import {presetCSS,presetFor} from "../src/presets";
it("retains the classic preset for older books",()=>{
 expect(presetFor("רומן")).toBe(presetFor("רומן קלאסי"));
 expect(presetCSS("שירה")).toContain("1.2em");
});
it("appends custom rules to the generated stylesheet", async()=>{
  const book={...newBook(),customCSS:"p { color: #345448; }"};
  const zip=await JSZip.loadAsync(await buildEpub(book,[chapter(book.id)]));
  expect(await zip.file("OEBPS/book.css").async("string")).toMatch(/p \{ color: #345448; \}$/);
});
import {sprintResult} from "../src/sprints";
it("computes sprint pace from elapsed time and net words",()=>{
  expect(sprintResult(0,120000,100,140)).toEqual({words:40,wpm:20});
  expect(sprintResult(0,1000,10,5)).toEqual({words:0,wpm:0});
});
it("serializes the writer's footnotes and semantic paragraph roles in cloud chapter JSON",async()=>{
  const {chapterContentJSON}=await import("../src/editor.js");
  const doc=chapterContentJSON('<p data-role="letter">דף<span data-note="הערה"></span></p>');
  expect(doc.content[0].attrs.role).toBe("letter");
  expect(doc.content[0].content[1]).toMatchObject({type:"footnote",attrs:{text:"הערה"}});
});
