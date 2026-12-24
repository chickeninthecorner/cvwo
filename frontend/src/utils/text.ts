const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });

export function getCharacterCount(text: string) {
  return [...segmenter.segment(text)].length;
}