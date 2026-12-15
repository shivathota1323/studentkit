import { addDays, format } from 'date-fns';
import type { Flashcard } from '@/types';

export interface ParsedNoteDraft {
  front: string;
  back: string;
  type: 'flashcard' | 'mcq' | 'tf';
  options?: string[];
  correctOptionIndex?: number;
}

/**
 * Parses structured study notes locally without paid APIs.
 * Supported formats:
 * - "Term :: Definition"
 * - "Q: Question | A: Answer"
 * - "Term - Definition" (when clearly separated)
 */
export function parseStructuredNotes(rawText: string, includeMcqWhenPossible = true): ParsedNoteDraft[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const pairs: { front: string; back: string }[] = [];

  for (const line of lines) {
    if (line.includes('::')) {
      const [front, ...rest] = line.split('::');
      const back = rest.join('::').trim();
      if (front.trim() && back) pairs.push({ front: front.trim(), back });
    } else if (/^q:/i.test(line) && line.includes('|')) {
      const [qPart, aPart] = line.split('|');
      const front = qPart.replace(/^q:\s*/i, '').trim();
      const back = aPart.replace(/^\s*a:\s*/i, '').trim();
      if (front && back) pairs.push({ front, back });
    } else if (line.includes(' -> ')) {
      const [front, ...rest] = line.split(' -> ');
      const back = rest.join(' -> ').trim();
      if (front.trim() && back) pairs.push({ front: front.trim(), back });
    }
  }

  const distinctAnswers = Array.from(new Set(pairs.map((p) => p.back)));

  return pairs.map((pair, idx) => {
    // Only generate MCQ if at least 4 distinct valid answers exist in the note batch
    if (includeMcqWhenPossible && distinctAnswers.length >= 4 && idx % 3 === 1) {
      const distractors = distinctAnswers.filter((a) => a !== pair.back).slice(0, 3);
      if (distractors.length === 3) {
        const options = [pair.back, ...distractors];
        // Deterministic rotate based on index so correct answer isn't always option 0
        const shift = idx % 4;
        const rotated = options.map((_, i) => options[(i + shift) % 4]);
        const correctOptionIndex = rotated.indexOf(pair.back);
        return {
          front: pair.front,
          back: pair.back,
          type: 'mcq',
          options: rotated,
          correctOptionIndex,
        };
      }
    }
    return {
      front: pair.front,
      back: pair.back,
      type: 'flashcard',
    };
  });
}

/**
 * SM-2 spaced repetition algorithm.
 * quality: 0 (Again), 3 (Hard), 4 (Good), 5 (Easy)
 */
export function sm2Schedule(
  card: Flashcard,
  quality: 0 | 3 | 4 | 5,
  today = new Date(),
): Flashcard {
  let repetitions = card.repetitions;
  let intervalDays = card.intervalDays;
  let easeFactor = card.easeFactor || 2.5;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) intervalDays = 1;
    else if (repetitions === 1) intervalDays = 6;
    else intervalDays = Math.round(intervalDays * easeFactor);
    repetitions += 1;
  }

  easeFactor = Math.max(1.3, easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  const nextReviewDate = format(addDays(today, intervalDays), 'yyyy-MM-dd');

  return {
    ...card,
    repetitions,
    intervalDays,
    easeFactor: Number(easeFactor.toFixed(2)),
    nextReviewDate,
    lastReviewedAt: today.toISOString(),
    difficultyScore: quality < 3 ? Math.min(10, card.difficultyScore + 2) : Math.max(0, card.difficultyScore - 1),
  };
}

export function scoreQuiz(
  answers: { cardId: string; correct: boolean }[],
): { total: number; correctCount: number; scorePercent: number; wrongCardIds: string[] } {
  const total = answers.length;
  if (total === 0) {
    return { total: 0, correctCount: 0, scorePercent: 0, wrongCardIds: [] };
  }
  const wrongCardIds = answers.filter((a) => !a.correct).map((a) => a.cardId);
  const correctCount = total - wrongCardIds.length;
  const scorePercent = Math.round((correctCount / total) * 100);
  return { total, correctCount, scorePercent, wrongCardIds };
}

export function exportDeckToCSV(cards: Flashcard[]): string {
  const header = ['Front', 'Back', 'Type', 'Options', 'CorrectIndex'];
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows = cards.map((c) => [
    esc(c.front),
    esc(c.back),
    c.type,
    esc((c.options || []).join(' | ')),
    String(c.correctOptionIndex ?? ''),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function parseCSVDeck(csvText: string): ParsedNoteDraft[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const results: ParsedNoteDraft[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (i === 0 && /^front,back/i.test(line.replace(/"/g, ''))) continue;
    const cols: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let j = 0; j < line.length; j += 1) {
      const ch = line[j];
      if (ch === '"' && line[j + 1] === '"') {
        cur += '"';
        j += 1;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cols.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cols.push(cur.trim());
    if (cols[0] && cols[1]) {
      const options = cols[3] ? cols[3].split('|').map((o) => o.trim()).filter(Boolean) : undefined;
      const type =
        cols[2] === 'mcq' && options && options.length >= 2
          ? 'mcq'
          : cols[2] === 'tf'
            ? 'tf'
            : 'flashcard';
      results.push({
        front: cols[0],
        back: cols[1],
        type,
        options,
        correctOptionIndex: cols[4] !== undefined && cols[4] !== '' ? Number(cols[4]) : undefined,
      });
    }
  }
  return results;
}
