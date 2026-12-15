import React, { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Download,
  FileUp,
  Play,
  Plus,
  RotateCw,
  Shuffle,
  Trash2,
  XCircle,
} from 'lucide-react';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import type { Flashcard, FlashcardDeck, QuizAttempt, Subject } from '@/types';
import {
  exportDeckToCSV,
  parseCSVDeck,
  parseStructuredNotes,
  scoreQuiz,
  sm2Schedule,
  type ParsedNoteDraft,
} from '@/utils/quiz';
import { downloadTextFile } from '@/utils/backup';
import { playSubtleTone } from '@/utils/sound';
import { ToolMini3D } from '@/components/three/ToolMini3D';
import { EmptyState } from '@/components/common/CommonUI';

type ModeTab = 'manage' | 'flashcards' | 'quiz' | 'import';

export const QuizFlashcardsPage: React.FC = () => {
  const { preferences, recordToolVisit, pushToast } = useApp();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [selectedDeckId, setSelectedDeckId] = useState('');
  const [tab, setTab] = useState<ModeTab>('manage');

  // Deck & card forms
  const [deckTitle, setDeckTitle] = useState('');
  const [deckSubjectId, setDeckSubjectId] = useState('');
  const [cardType, setCardType] = useState<'flashcard' | 'mcq' | 'tf'>('flashcard');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [mcqOptions, setMcqOptions] = useState(['', '', '', '']);
  const [mcqCorrectIdx, setMcqCorrectIdx] = useState(0);

  // Notes importer
  const [notesInput, setNotesInput] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<ParsedNoteDraft[]>([]);

  // Flashcard study state
  const [studyIndex, setStudyIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Quiz state
  const [quizQueue, setQuizQueue] = useState<Flashcard[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<{ cardId: string; correct: boolean }[]>([]);
  const [timedMode, setTimedMode] = useState(false);
  const [quizSecondsLeft, setQuizSecondsLeft] = useState(120);
  const [quizFinished, setQuizFinished] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  const loadAll = async () => {
    const [s, d, c, a] = await Promise.all([
      db.subjects.toArray(),
      db.decks.toArray(),
      db.flashcards.toArray(),
      db.quizAttempts.toArray(),
    ]);
    setSubjects(s);
    setDecks(d);
    setCards(c);
    setAttempts(a.sort((x, y) => y.completedAt.localeCompare(x.completedAt)));
    if (!selectedDeckId && d[0]) setSelectedDeckId(d[0].id);
  };

  useEffect(() => {
    void recordToolVisit('flashcards', 'Studying Flashcards & Quizzes');
    Promise.all([
      db.subjects.toArray(),
      db.decks.toArray(),
      db.flashcards.toArray(),
      db.quizAttempts.toArray(),
    ]).then(([s, d, c, a]) => {
      setSubjects(s);
      setDecks(d);
      setCards(c);
      setAttempts(a.sort((x, y) => y.completedAt.localeCompare(x.completedAt)));
      if (d[0]) setSelectedDeckId((prev) => prev || d[0].id);
    });
  }, [recordToolVisit]);

  const activeDeck = decks.find((d) => d.id === selectedDeckId) ?? decks[0] ?? null;
  const deckCards = useMemo(
    () => (activeDeck ? cards.filter((c) => c.deckId === activeDeck.id) : []),
    [cards, activeDeck],
  );
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const dueCards = useMemo(
    () =>
      deckCards
        .filter((c) => c.nextReviewDate <= todayKey)
        .sort((a, b) => b.difficultyScore - a.difficultyScore),
    [deckCards, todayKey],
  );

  useEffect(() => {
    if (tab !== 'quiz' || !timedMode || quizFinished || quizQueue.length === 0) return;
    const t = window.setInterval(() => {
      setQuizSecondsLeft((sec) => {
        if (sec <= 1) {
          setQuizFinished(true);
          return 0;
        }
        return sec - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [tab, timedMode, quizFinished, quizQueue.length]);

  const createDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deckTitle.trim()) return;
    const now = new Date().toISOString();
    const deck: FlashcardDeck = {
      id: crypto.randomUUID(),
      title: deckTitle.trim(),
      subjectId: deckSubjectId || undefined,
      createdAt: now,
      updatedAt: now,
    };
    await db.decks.put(deck);
    setDeckTitle('');
    setSelectedDeckId(deck.id);
    await loadAll();
    pushToast({ title: `Created deck "${deck.title}"`, variant: 'success' });
  };

  const addCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeck || !front.trim()) return;

    let finalOptions: string[] | undefined;
    let finalIdx: number | undefined;
    let finalBack = back.trim();

    if (cardType === 'mcq') {
      const cleaned = mcqOptions.map((o) => o.trim()).filter(Boolean);
      if (cleaned.length < 2) {
        pushToast({ title: 'Enter at least 2 distinct MCQ options', variant: 'warning' });
        return;
      }
      finalOptions = cleaned;
      finalIdx = Math.min(mcqCorrectIdx, cleaned.length - 1);
      finalBack = cleaned[finalIdx];
    } else if (cardType === 'tf') {
      finalOptions = ['True', 'False'];
      finalIdx = finalBack.toLowerCase() === 'false' ? 1 : 0;
      finalBack = finalOptions[finalIdx];
    }

    await db.flashcards.put({
      id: crypto.randomUUID(),
      deckId: activeDeck.id,
      front: front.trim(),
      back: finalBack,
      type: cardType,
      options: finalOptions,
      correctOptionIndex: finalIdx,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewDate: todayKey,
      difficultyScore: 2,
    });
    setFront('');
    setBack('');
    setMcqOptions(['', '', '', '']);
    await loadAll();
    pushToast({ title: 'Card added to deck', variant: 'success' });
  };

  const rateFlashcard = async (card: Flashcard, quality: 0 | 3 | 4 | 5) => {
    const updated = sm2Schedule(card, quality);
    await db.flashcards.put(updated);
    setFlipped(false);
    setStudyIndex((idx) => (idx + 1) % Math.max(1, studyPool.length));
    await loadAll();
  };

  const studyPool = dueCards.length > 0 ? dueCards : deckCards;
  const activeStudyCard = studyPool[studyIndex % Math.max(1, studyPool.length)];

  const startQuiz = (customCards?: Flashcard[], shuffle = true) => {
    const base = (customCards ?? deckCards).slice();
    if (shuffle) base.sort(() => Math.random() - 0.5);
    setQuizQueue(base);
    setQuizIdx(0);
    setQuizAnswers([]);
    setQuizFinished(false);
    setSelectedAnswer(null);
    setQuizSecondsLeft(Math.max(30, base.length * 25));
    setTab('quiz');
  };

  const submitQuizAnswer = async (card: Flashcard, isCorrect: boolean, chosenLabel: string) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(chosenLabel);
    const nextAnswers = [...quizAnswers, { cardId: card.id, correct: isCorrect }];
    setQuizAnswers(nextAnswers);

    setTimeout(async () => {
      setSelectedAnswer(null);
      if (quizIdx + 1 >= quizQueue.length) {
        const res = scoreQuiz(nextAnswers);
        await db.quizAttempts.put({
          id: crypto.randomUUID(),
          deckId: activeDeck?.id || '',
          subjectId: activeDeck?.subjectId,
          totalQuestions: res.total,
          correctCount: res.correctCount,
          scorePercent: res.scorePercent,
          durationSeconds: timedMode ? Math.max(0, quizQueue.length * 25 - quizSecondsLeft) : 0,
          wrongCardIds: res.wrongCardIds,
          completedAt: new Date().toISOString(),
        });
        if (preferences.soundEnabled) playSubtleTone('quiz', preferences.soundVolume);
        setQuizFinished(true);
        await loadAll();
      } else {
        setQuizIdx((i) => i + 1);
      }
    }, 650);
  };

  const pushWeakTopicsToPlanner = async (wrongIds: string[]) => {
    const wrongCards = cards.filter((c) => wrongIds.includes(c.id));
    if (wrongCards.length === 0) return;
    const now = new Date().toISOString();
    await db.tasks.put({
      id: crypto.randomUUID(),
      title: `Revise ${wrongCards.length} weak topics from "${activeDeck?.title || 'Quiz'}"`,
      description: wrongCards.map((c) => `• ${c.front}`).join('\n'),
      subjectId: activeDeck?.subjectId,
      priority: 'high',
      dueDate: todayKey,
      scheduledDate: todayKey,
      estimatedMinutes: 30,
      completed: false,
      recurrence: 'none',
      subtasks: [],
      createdAt: now,
      updatedAt: now,
    });
    pushToast({ title: 'Weak topics added as a Study Planner task', variant: 'success' });
  };

  const saveDraftsToDeck = async () => {
    if (!activeDeck || noteDrafts.length === 0) return;
    const newCards: Flashcard[] = noteDrafts.map((d) => ({
      id: crypto.randomUUID(),
      deckId: activeDeck.id,
      front: d.front,
      back: d.back,
      type: d.type,
      options: d.options,
      correctOptionIndex: d.correctOptionIndex,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewDate: todayKey,
      difficultyScore: 2,
    }));
    await db.flashcards.bulkPut(newCards);
    setNoteDrafts([]);
    setNotesInput('');
    await loadAll();
    pushToast({ title: `Saved ${newCards.length} cards to "${activeDeck.title}"`, variant: 'success' });
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCSVDeck(text);
    setNoteDrafts(parsed);
    pushToast({ title: `Parsed ${parsed.length} rows from CSV for review`, variant: 'info' });
  };

  const quizResult = useMemo(() => scoreQuiz(quizAnswers), [quizAnswers]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Quiz & Flashcard Maker</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Spaced repetition flashcards, local structured note parsing, CSV import/export, and timed quizzes.
          </p>
        </div>
        <ToolMini3D
          toolId="flashcards"
          metricLabel="Daily Revision Queue"
          metricValue={activeDeck ? `${dueCards.length} due · ${deckCards.length} total` : 'Create a deck'}
        />
      </div>

      {/* Deck Bar */}
      <section className="sk-card flex flex-wrap items-center justify-between gap-3 p-4">
        <form onSubmit={createDeck} className="flex flex-wrap items-center gap-2">
          <input
            value={deckTitle}
            onChange={(e) => setDeckTitle(e.target.value)}
            placeholder="New deck name..."
            className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
          />
          <select
            value={deckSubjectId}
            onChange={(e) => setDeckSubjectId(e.target.value)}
            className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">General</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-violet-600 px-3.5 text-xs font-bold text-white hover:bg-violet-700"
          >
            <Plus className="h-4 w-4" /> Create Deck
          </button>
        </form>

        {decks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeDeck?.id || ''}
              onChange={(e) => {
                setSelectedDeckId(e.target.value);
                setStudyIndex(0);
                setFlipped(false);
              }}
              aria-label="Select study deck"
              className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                activeDeck &&
                downloadTextFile(`${activeDeck.title.replace(/\s+/g, '_')}.csv`, exportDeckToCSV(deckCards), 'text/csv')
              }
              className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          </div>
        )}
      </section>

      {!activeDeck ? (
        <EmptyState
          icon={<BookOpen className="h-7 w-7" />}
          title="No study decks yet"
          description="Create your first flashcard deck above to start adding cards or importing notes."
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['manage', `Cards (${deckCards.length})`],
                ['flashcards', `Practice Flashcards (${studyPool.length})`],
                ['quiz', 'Quiz Mode'],
                ['import', 'Import Notes / CSV'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'quiz' && quizQueue.length === 0 && deckCards.length > 0) {
                    startQuiz(deckCards, true);
                  } else {
                    setTab(id);
                  }
                }}
                className={`min-h-10 rounded-xl px-4 text-xs font-bold ${
                  tab === id
                    ? 'bg-violet-600 text-white'
                    : 'border border-slate-200 dark:border-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'manage' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form onSubmit={addCard} className="sk-card space-y-3 p-5 lg:col-span-5">
                <h2 className="text-base font-bold">Add Card to &ldquo;{activeDeck.title}&rdquo;</h2>
                <select
                  value={cardType}
                  onChange={(e) => setCardType(e.target.value as 'flashcard' | 'mcq' | 'tf')}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="flashcard">Flashcard (Q & A)</option>
                  <option value="mcq">Multiple Choice (MCQ)</option>
                  <option value="tf">True / False</option>
                </select>
                <input
                  required
                  value={front}
                  onChange={(e) => setFront(e.target.value)}
                  placeholder="Question or Term"
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
                />
                {cardType === 'flashcard' && (
                  <textarea
                    required
                    rows={3}
                    value={back}
                    onChange={(e) => setBack(e.target.value)}
                    placeholder="Answer / Definition"
                    className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm dark:border-slate-700"
                  />
                )}
                {cardType === 'tf' && (
                  <select
                    value={back || 'True'}
                    onChange={(e) => setBack(e.target.value)}
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="True">True</option>
                    <option value="False">False</option>
                  </select>
                )}
                {cardType === 'mcq' && (
                  <div className="space-y-2">
                    {mcqOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="correctOpt"
                          checked={mcqCorrectIdx === idx}
                          onChange={() => setMcqCorrectIdx(idx)}
                          aria-label={`Mark option ${idx + 1} correct`}
                        />
                        <input
                          value={opt}
                          onChange={(e) =>
                            setMcqOptions((prev) => prev.map((o, i) => (i === idx ? e.target.value : o)))
                          }
                          placeholder={`Option ${idx + 1}`}
                          className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700"
                        />
                      </div>
                    ))}
                  </div>
                )}
                <button
                  type="submit"
                  className="min-h-11 w-full rounded-xl bg-violet-600 text-sm font-bold text-white hover:bg-violet-700"
                >
                  Save Card
                </button>
              </form>

              <div className="space-y-2.5 lg:col-span-7">
                {deckCards.length === 0 ? (
                  <EmptyState
                    icon={<Plus className="h-6 w-6" />}
                    title="Deck is empty"
                    description="Add cards on the left or switch to Import Notes / CSV."
                  />
                ) : (
                  deckCards.map((c) => (
                    <div key={c.id} className="sk-card flex items-start justify-between gap-3 p-4">
                      <div>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase dark:bg-slate-800">
                          {c.type} · Next review {c.nextReviewDate}
                        </span>
                        <p className="mt-1 text-sm font-bold">{c.front}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{c.back}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await db.flashcards.delete(c.id);
                          await loadAll();
                        }}
                        aria-label="Delete card"
                        className="text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'flashcards' && (
            <div className="mx-auto max-w-xl space-y-4">
              {!activeStudyCard ? (
                <EmptyState
                  icon={<BookOpen className="h-7 w-7" />}
                  title="No cards to review"
                  description="Add cards to this deck first."
                />
              ) : (
                <>
                  <div className="sk-perspective">
                    <button
                      type="button"
                      onClick={() => setFlipped((f) => !f)}
                      className={`sk-preserve-3d relative min-h-64 w-full text-left ${
                        flipped ? 'sk-rotate-y-180' : ''
                      }`}
                      aria-label="Flip flashcard"
                    >
                      <div className="sk-card sk-backface-hidden absolute inset-0 flex flex-col items-center justify-center p-8 text-center shadow-lg">
                        <span className="text-xs font-bold text-violet-600 uppercase">Question / Prompt</span>
                        <p className="mt-3 text-xl font-bold">{activeStudyCard.front}</p>
                        <span className="mt-6 flex items-center gap-1 text-xs text-slate-400">
                          <RotateCw className="h-3.5 w-3.5" /> Tap or press to flip
                        </span>
                      </div>
                      <div className="sk-card sk-backface-hidden sk-rotate-y-180 absolute inset-0 flex flex-col items-center justify-center border-violet-500/40 bg-violet-50/40 p-8 text-center shadow-lg dark:bg-violet-950/30">
                        <span className="text-xs font-bold text-teal-600 uppercase">Answer</span>
                        <p className="mt-3 text-lg font-semibold">{activeStudyCard.back}</p>
                      </div>
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        [0, 'Again (1d)', 'bg-rose-600'],
                        [3, 'Hard', 'bg-amber-600'],
                        [4, 'Good', 'bg-indigo-600'],
                        [5, 'Easy', 'bg-emerald-600'],
                      ] as const
                    ).map(([q, label, bg]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => void rateFlashcard(activeStudyCard, q)}
                        className={`min-h-11 rounded-xl px-2 text-xs font-bold text-white ${bg}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'quiz' && (
            <div className="mx-auto max-w-2xl space-y-4">
              <div className="sk-card flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
                <label className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={timedMode}
                    onChange={(e) => setTimedMode(e.target.checked)}
                  />
                  Timed Mode ({quizSecondsLeft}s)
                </label>
                <button
                  type="button"
                  onClick={() => startQuiz(deckCards, true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 font-bold text-white"
                >
                  <Shuffle className="h-3.5 w-3.5" /> Shuffle & Restart
                </button>
              </div>

              {quizFinished ? (
                <div className="sk-card p-6 text-center">
                  <h2 className="text-2xl font-extrabold">
                    Score: {quizResult.scorePercent}% ({quizResult.correctCount}/{quizResult.total})
                  </h2>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    {quizResult.wrongCardIds.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            startQuiz(
                              cards.filter((c) => quizResult.wrongCardIds.includes(c.id)),
                              true,
                            )
                          }
                          className="min-h-11 rounded-xl bg-amber-600 px-4 text-xs font-bold text-white"
                        >
                          Retry Incorrect ({quizResult.wrongCardIds.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => void pushWeakTopicsToPlanner(quizResult.wrongCardIds)}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white"
                        >
                          <CalendarPlus className="h-4 w-4" /> Add Weak Topics to Planner
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => startQuiz(deckCards, true)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-xs font-bold dark:border-slate-700"
                    >
                      <Play className="h-4 w-4" /> Retake Full Quiz
                    </button>
                  </div>
                </div>
              ) : quizQueue[quizIdx] ? (
                <div className="sk-card p-6">
                  <p className="text-xs font-bold text-slate-400">
                    Question {quizIdx + 1} of {quizQueue.length}
                  </p>
                  <h3 className="mt-2 text-lg font-extrabold">{quizQueue[quizIdx].front}</h3>

                  {quizQueue[quizIdx].options && quizQueue[quizIdx].options!.length >= 2 ? (
                    <div className="mt-4 space-y-2">
                      {quizQueue[quizIdx].options!.map((opt, idx) => {
                        const isCorrect = idx === quizQueue[quizIdx].correctOptionIndex;
                        const picked = selectedAnswer === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => void submitQuizAnswer(quizQueue[quizIdx], isCorrect, opt)}
                            className={`flex min-h-11 w-full items-center justify-between rounded-xl border px-4 text-left text-sm font-medium ${
                              selectedAnswer
                                ? isCorrect
                                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                                  : picked
                                    ? 'border-red-500 bg-red-50 dark:bg-red-950/40'
                                    : 'border-slate-200 dark:border-slate-800'
                                : 'border-slate-200 hover:border-violet-400 dark:border-slate-800'
                            }`}
                          >
                            <span>{opt}</span>
                            {selectedAnswer && isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                            {selectedAnswer && picked && !isCorrect && <XCircle className="h-4 w-4 text-red-500" />}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      <p className="rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-900">
                        Answer: <strong>{quizQueue[quizIdx].back}</strong>
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void submitQuizAnswer(quizQueue[quizIdx], true, 'knew')}
                          className="min-h-11 flex-1 rounded-xl bg-emerald-600 text-xs font-bold text-white"
                        >
                          I knew this
                        </button>
                        <button
                          type="button"
                          onClick={() => void submitQuizAnswer(quizQueue[quizIdx], false, 'missed')}
                          className="min-h-11 flex-1 rounded-xl bg-rose-600 text-xs font-bold text-white"
                        >
                          Need review
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <EmptyState
                  icon={<Play className="h-6 w-6" />}
                  title="Ready to quiz"
                  description="Add at least one card to start a quiz."
                />
              )}

              {attempts.length > 0 && (
                <div className="sk-card p-4">
                  <h4 className="text-xs font-bold uppercase text-slate-500">Recent Quiz Attempts</h4>
                  <ul className="mt-2 space-y-1 text-xs">
                    {attempts.slice(0, 5).map((a) => (
                      <li key={a.id} className="flex justify-between">
                        <span>{new Date(a.completedAt).toLocaleString()}</span>
                        <strong>
                          {a.scorePercent}% ({a.correctCount}/{a.totalQuestions})
                        </strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {tab === 'import' && (
            <div className="sk-card space-y-4 p-5">
              <div>
                <h2 className="text-base font-bold">Local Structured Notes & CSV Importer</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Supported formats (processed 100% locally): <code>Term :: Definition</code>,{' '}
                  <code>Q: Question | A: Answer</code>, or <code>Concept -&gt; Explanation</code>.
                </p>
              </div>

              <textarea
                rows={5}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder={
                  'Photosynthesis :: Process by which plants convert light energy into chemical energy.\nMitosis :: Cell division yielding two identical daughter cells.'
                }
                className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm dark:border-slate-700"
              />

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setNoteDrafts(parseStructuredNotes(notesInput, true))}
                  className="min-h-10 rounded-xl bg-violet-600 px-4 text-xs font-bold text-white"
                >
                  Parse Notes Locally
                </button>
                <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-xs font-semibold dark:border-slate-700">
                  <FileUp className="h-4 w-4" /> Import CSV
                  <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
                </label>
              </div>

              {noteDrafts.length > 0 && (
                <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold">
                      Review {noteDrafts.length} generated items before saving:
                    </p>
                    <button
                      type="button"
                      onClick={() => void saveDraftsToDeck()}
                      className="min-h-10 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white"
                    >
                      Save All to Deck
                    </button>
                  </div>
                  {noteDrafts.map((d, i) => (
                    <div key={i} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                      <span className="font-bold uppercase text-violet-600">{d.type}</span>
                      <p className="font-semibold">{d.front}</p>
                      <p className="text-slate-500">{d.back}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
