export interface ParsedChapter {
  number: number;
  title: string;
  text: string;
  wordCount: number;
}

const CHAPTER_HEADING = /^[ \t]*chapter\s+([ivxlcdm]+|\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\.?[ \t]*$/gim;

function stripGutenbergBoilerplate(raw: string): string {
  let body = raw;

  const startMatch = body.match(/\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^*]*\*\*\*/i);
  if (startMatch?.index !== undefined) {
    body = body.slice(startMatch.index + startMatch[0].length);
  }

  const endMatch = body.match(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^*]*\*\*\*/i);
  if (endMatch?.index !== undefined) {
    body = body.slice(0, endMatch.index);
  }

  return body.trim();
}

function chunkByParagraphs(body: string, targetWords: number): ParsedChapter[] {
  const paragraphs = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const chapters: ParsedChapter[] = [];
  let current: string[] = [];
  let currentWords = 0;
  let chapterNum = 1;

  for (const para of paragraphs) {
    current.push(para);
    currentWords += para.split(/\s+/).length;
    if (currentWords >= targetWords) {
      const text = current.join("\n\n");
      chapters.push({ number: chapterNum, title: `Part ${chapterNum}`, text, wordCount: currentWords });
      chapterNum++;
      current = [];
      currentWords = 0;
    }
  }
  if (current.length > 0) {
    const text = current.join("\n\n");
    chapters.push({ number: chapterNum, title: `Part ${chapterNum}`, text, wordCount: currentWords });
  }
  return chapters;
}

export function parseBookText(raw: string, targetWordsPerChapter = 2000): ParsedChapter[] {
  const body = stripGutenbergBoilerplate(raw);

  const matches = [...body.matchAll(CHAPTER_HEADING)];
  if (matches.length < 2) {
    return chunkByParagraphs(body, targetWordsPerChapter);
  }

  const chapters: ParsedChapter[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index!;
    const end = i + 1 < matches.length ? matches[i + 1].index! : body.length;
    const block = body.slice(start, end).trim();
    const lines = block.split("\n").map((l) => l.trim());

    let idx = 1;
    while (idx < lines.length && lines[idx] === "") idx++;

    let title = "";
    if (idx < lines.length && lines[idx].length > 0 && lines[idx].length < 80) {
      title = lines[idx];
      idx++;
    }

    const text = lines.slice(idx).join("\n").replace(/\n{3,}/g, "\n\n").trim();
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    if (text) {
      chapters.push({ number: chapters.length + 1, title: title || `Chapter ${chapters.length + 1}`, text, wordCount });
    }
  }

  return chapters.length > 0 ? chapters : chunkByParagraphs(body, targetWordsPerChapter);
}

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result.text;
  } finally {
    await parser.destroy();
  }
}
