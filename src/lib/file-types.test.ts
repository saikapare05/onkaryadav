import { describe, expect, it } from "vitest";
import { MAX_FILE_SIZE, categoryOf, validateUpload, formatBytes } from "./file-types";

describe("upload rules", () => {
  it("allows a file of exactly 50 MB", () => {
    expect(validateUpload({ name: "big.pdf", size: 50 * 1024 * 1024 })).toBeNull();
  });

  it("rejects a file one byte over 50 MB", () => {
    expect(validateUpload({ name: "big.pdf", size: MAX_FILE_SIZE + 1 })).toBe("File is larger than 50 MB");
  });

  it("accepts the requested formats", () => {
    for (const n of ["a.pdf", "a.doc", "a.docx", "a.txt", "a.rtf", "a.csv", "a.xls", "a.xlsx", "a.ppt", "a.pptx",
      "a.jpg", "a.jpeg", "a.png", "a.webp", "a.gif", "a.svg", "a.zip", "a.rar", "a.json", "a.xml"]) {
      expect(validateUpload({ name: n, size: 10 })).toBeNull();
    }
  });

  it("rejects unsafe executable types", () => {
    expect(validateUpload({ name: "setup.exe", size: 10 })).toBe(".exe files are not supported");
    expect(validateUpload({ name: "page.html", size: 10 })).toBe(".html files are not supported");
  });

  it("rejects empty files and files with no extension", () => {
    expect(validateUpload({ name: "a.pdf", size: 0 })).toBe("File is empty");
    expect(validateUpload({ name: "README", size: 5 })).toBe("File has no extension");
  });

  it("puts files into the right category", () => {
    expect(categoryOf("PDF")).toBe("pdf");
    expect(categoryOf("docx")).toBe("word");
    expect(categoryOf("xlsx")).toBe("excel");
    expect(categoryOf("pptx")).toBe("powerpoint");
    expect(categoryOf("zip")).toBe("archive");
    expect(categoryOf("png")).toBe("image");
  });

  it("formats sizes", () => {
    expect(formatBytes(50 * 1024 * 1024)).toBe("50.0 MB");
  });
});
