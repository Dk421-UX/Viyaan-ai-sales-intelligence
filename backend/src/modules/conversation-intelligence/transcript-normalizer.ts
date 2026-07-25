export class TranscriptNormalizer {
  normalize(transcript: string): string {
    return transcript
      .replace(/\s+/g, " ")
      .replace(/[“”]/g, "\"")
      .replace(/[‘’]/g, "'")
      .trim();
  }
}
