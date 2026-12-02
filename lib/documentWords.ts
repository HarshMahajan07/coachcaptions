import type { Document } from "@tscaps/engine";
import { loadEngine } from "@/lib/engine";

export const CAPTION_KIND = "caption";

export interface CaptionWord {
  id: string;
  text: string;
  start: number;
  end: number;
}

export async function wordsFromDocument(document: Document): Promise<CaptionWord[]> {
  return document
    .getWords()
    .filter((word) => word.text.trim().length > 0)
    .map((word) => ({
      id: word.id,
      text: word.text,
      start: word.time.start,
      end: word.time.end,
    }));
}

export async function documentFromWords(words: CaptionWord[]): Promise<Document> {
  const { Document, Section, Segment, Line, Word, TimeFragment } = await loadEngine();
  const nodes = words.map(
    (word) =>
      new Word({
        id: word.id,
        text: word.text,
        time: new TimeFragment(word.start, Math.max(word.end, word.start + 0.05)),
      }),
  );
  return new Document({
    sections: [
      new Section({
        kind: CAPTION_KIND,
        segments: [new Segment({ lines: [new Line({ words: nodes })] })],
      }),
    ],
  });
}

export async function retimeSegment(document: Document, segmentId: string, start: number, end: number): Promise<Document> {
  const { DocumentEditor, TimeFragment } = await loadEngine();
  const editor = new DocumentEditor();
  const segment = document.getSegments().find((item) => item.id === segmentId);
  if (!segment) return document;
  const words = segment.getWords();
  if (words.length === 0) return document;
  const oldStart = segment.wordTime.start;
  const oldSpan = Math.max(0.05, segment.wordTime.end - oldStart);
  const nextStart = Math.max(0, start);
  const nextEnd = Math.max(nextStart + 0.12, end);
  const nextSpan = nextEnd - nextStart;
  let next = document;
  words.forEach((word, index) => {
    const position = editor.findWordById(next, word.id);
    if (!position) return;
    let wordStart = nextStart + ((word.time.start - oldStart) / oldSpan) * nextSpan;
    let wordEnd = nextStart + ((word.time.end - oldStart) / oldSpan) * nextSpan;
    if (index === 0) wordStart = nextStart;
    if (index === words.length - 1) wordEnd = nextEnd;
    if (wordEnd < wordStart + 0.04) wordEnd = wordStart + 0.04;
    next = editor.updateWordTime(next, position.segIdx, position.lineIdx, position.wordIdx, wordStart, wordEnd);
  });
  const window = new TimeFragment(nextStart, nextEnd);
  return next.with({
    sections: next.sections.map((section) =>
      section.with({
        segments: section.segments.map((item) => (item.id === segmentId ? item.with({ customTime: window, effectTime: null }) : item)),
      }),
    ),
  });
}

export async function renameSegment(document: Document, segmentId: string, rawText: string): Promise<Document> {
  const text = rawText.replace(/\s+/g, " ").trim();
  if (!text) return document;
  const { DocumentEditor } = await loadEngine();
  const editor = new DocumentEditor();
  const index = document.getSegments().findIndex((segment) => segment.id === segmentId);
  if (index < 0) return document;
  return editor.replaceSegmentText(document, index, text);
}

export async function replaceWordText(document: Document, wordId: string, rawText: string): Promise<Document> {
  const text = rawText.replace(/\s+/g, " ").trim();
  if (!text) return document;
  const { DocumentEditor } = await loadEngine();
  const editor = new DocumentEditor();
  const position = editor.findWordById(document, wordId);
  const current = document.getWords().find((word) => word.id === wordId);
  if (!position || !current || current.text === text) return document;
  return editor.replaceWordAt(document, position.segIdx, position.lineIdx, position.wordIdx, [
    current.with({ text }),
  ]);
}
