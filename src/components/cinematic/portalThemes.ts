import type { ToolId } from '@/types';

export interface PortalTheme {
  id: ToolId;
  code: string;
  title: string;
  subtitle: string;
  eraFrom: string;
  eraTo: string;
  primary: string;
  secondary: string;
  glow: string;
  bgInner: string;
  bgOuter: string;
  glyphs: string[];
  motif:
    | 'calendar-grid'
    | 'hourglass'
    | 'pulse-rings'
    | 'matrix-tiles'
    | 'rising-bars'
    | 'flip-cards'
    | 'equations'
    | 'doc-prism'
    | 'blueprint'
    | 'coin-vault';
  soundFreq: number;
}

export const PORTAL_THEMES: Record<ToolId, PortalTheme> = {
  planner: {
    id: 'planner',
    code: 'JUMP // 01',
    title: 'Smart Study Planner',
    subtitle: 'Synchronizing Temporal Schedule Grid',
    eraFrom: 'NOW · 00:00',
    eraTo: 'DAY +30 · SYNCED',
    primary: '#6366F1',
    secondary: '#22D3EE',
    glow: 'rgba(99, 102, 241, 0.72)',
    bgInner: '#1E1B4B',
    bgOuter: '#030510',
    glyphs: ['MON', 'TUE', 'WED', 'THU', 'FRI', '09:00', '14:30', '✓', 'PLAN', 'DUE'],
    motif: 'calendar-grid',
    soundFreq: 240,
  },
  exams: {
    id: 'exams',
    code: 'JUMP // 02',
    title: 'Exam Countdown',
    subtitle: 'Warping Forward to Exam Day Horizon',
    eraFrom: 'T-30 DAYS',
    eraTo: 'EXAM · 00:00',
    primary: '#0EA5E9',
    secondary: '#FBBF24',
    glow: 'rgba(14, 165, 233, 0.78)',
    bgInner: '#082F49',
    bgOuter: '#02060F',
    glyphs: ['T-14', 'T-07', '03:59', '00:00', 'REV', 'Q1', 'A+', 'LOCK', '98%'],
    motif: 'hourglass',
    soundFreq: 265,
  },
  focus: {
    id: 'focus',
    code: 'JUMP // 03',
    title: 'Focus Timer',
    subtitle: 'Entering Deep Neural Flow Chamber',
    eraFrom: 'NOISE · 100%',
    eraTo: 'FLOW · 25:00',
    primary: '#10B981',
    secondary: '#34D399',
    glow: 'rgba(16, 185, 129, 0.75)',
    bgInner: '#064E3B',
    bgOuter: '#020B08',
    glyphs: ['25:00', '15:00', '05:00', 'FLOW', 'ZEN', '◎', 'STREAK', 'DEEP'],
    motif: 'pulse-rings',
    soundFreq: 210,
  },
  attendance: {
    id: 'attendance',
    code: 'JUMP // 04',
    title: 'Attendance Calculator',
    subtitle: 'Computing Safe-Bunk Probability Matrix',
    eraFrom: 'SCAN · 0%',
    eraTo: 'TARGET · 75%+',
    primary: '#14B8A6',
    secondary: '#2DD4BF',
    glow: 'rgba(20, 184, 166, 0.75)',
    bgInner: '#134E4A',
    bgOuter: '#020B0B',
    glyphs: ['75%', '82%', '91%', 'SAFE', '✓', '+3', 'LOG', 'OK', 'PASS'],
    motif: 'matrix-tiles',
    soundFreq: 290,
  },
  cgpa: {
    id: 'cgpa',
    code: 'JUMP // 05',
    title: 'GPA & CGPA Calculator',
    subtitle: 'Projecting Multi-Semester Grade Trajectory',
    eraFrom: 'SEM 01 · BASE',
    eraTo: 'HONORS · 10.0',
    primary: '#818CF8',
    secondary: '#F59E0B',
    glow: 'rgba(129, 140, 248, 0.78)',
    bgInner: '#1E1B4B',
    bgOuter: '#040511',
    glyphs: ['10.0', '9.6', '4.0', 'O+', 'A+', 'SGPA', 'CGPA', 'CR 24', '★'],
    motif: 'rising-bars',
    soundFreq: 310,
  },
  flashcards: {
    id: 'flashcards',
    code: 'JUMP // 06',
    title: 'Quiz & Flashcard Maker',
    subtitle: 'Unlocking SM-2 Spaced Memory Vault',
    eraFrom: 'RECALL · INIT',
    eraTo: 'MEMORY · 99%',
    primary: '#A855F7',
    secondary: '#38BDF8',
    glow: 'rgba(168, 85, 247, 0.78)',
    bgInner: '#3B0764',
    bgOuter: '#070211',
    glyphs: ['SM-2', 'FLIP', 'MCQ', 'Q→A', 'HINT', '96%', 'DECK', 'EASY', 'MEM'],
    motif: 'flip-cards',
    soundFreq: 330,
  },
  math: {
    id: 'math',
    code: 'JUMP // 07',
    title: 'Math Toolkit',
    subtitle: 'Accelerating Through Quantum Equation Space',
    eraFrom: 'f(x) → 0',
    eraTo: 'lim → ∞',
    primary: '#06B6D4',
    secondary: '#818CF8',
    glow: 'rgba(6, 182, 212, 0.82)',
    bgInner: '#083344',
    bgOuter: '#020810',
    glyphs: ['∑', '∫', 'π', '√', '∞', 'Δ', 'θ', 'λ', 'sin(x)', 'eⁱπ', '∂', '≈'],
    motif: 'equations',
    soundFreq: 350,
  },
  pdf: {
    id: 'pdf',
    code: 'JUMP // 08',
    title: 'PDF Toolkit',
    subtitle: 'Assembling Zero-Upload Document Prism',
    eraFrom: 'RAW · BYTES',
    eraTo: 'PRISM · PDF',
    primary: '#F59E0B',
    secondary: '#FB923C',
    glow: 'rgba(245, 158, 11, 0.78)',
    bgInner: '#451A03',
    bgOuter: '#0C0602',
    glyphs: ['PDF', 'MERGE', 'SPLIT', '90°', 'PNG', 'LOCAL', 'PAGE', 'ZIP'],
    motif: 'doc-prism',
    soundFreq: 225,
  },
  resume: {
    id: 'resume',
    code: 'JUMP // 09',
    title: 'Resume Builder',
    subtitle: 'Forging Future-Ready Career Blueprint',
    eraFrom: 'DRAFT · V1',
    eraTo: 'ATS · 100%',
    primary: '#3B82F6',
    secondary: '#22D3EE',
    glow: 'rgba(59, 130, 246, 0.78)',
    bgInner: '#172554',
    bgOuter: '#020714',
    glyphs: ['A4', 'ATS', 'EXP', 'EDU', 'SKL', 'PRO', 'PDF', 'HIRE', '100%'],
    motif: 'blueprint',
    soundFreq: 278,
  },
  expenses: {
    id: 'expenses',
    code: 'JUMP // 10',
    title: 'Student Expense Tracker',
    subtitle: 'Unlocking Precision Financial Vault',
    eraFrom: 'LEDGER · OPEN',
    eraTo: 'SAVED · +∞',
    primary: '#059669',
    secondary: '#FBBF24',
    glow: 'rgba(5, 150, 105, 0.78)',
    bgInner: '#064E3B',
    bgOuter: '#020B07',
    glyphs: ['₹', '$', '€', '£', '¥', 'SAVE', '+18%', 'BUDGET', 'GOAL'],
    motif: 'coin-vault',
    soundFreq: 252,
  },
};
