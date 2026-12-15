import type { GradeMapping, ToolId, ToolMeta } from '@/types';

export const TOOLS_META: ToolMeta[] = [
  {
    id: 'planner',
    number: '01',
    name: 'Smart Study Planner',
    shortName: 'Study Planner',
    route: '/tools/planner',
    headline: 'Turn Your Goals Into a Plan.',
    description:
      'Organize classes, tasks, subtasks, and deadlines with smart time-slot scheduling and calendar views.',
    features: [
      'Smart scheduling across your available study hours',
      'Daily, weekly, monthly views & class timetable',
      'Overdue detection, recurring tasks & ICS export',
      'Launch a Focus Timer directly from any task',
    ],
    cta: 'Plan My Studies',
    accentHex: '#4F46E5',
    accentDarkHex: '#818CF8',
    category: 'Study',
  },
  {
    id: 'exams',
    number: '02',
    name: 'Exam Countdown & Revision',
    shortName: 'Exam Countdown',
    route: '/tools/exams',
    headline: 'Be Ready Before Exam Day.',
    description:
      'Track live exam countdowns, syllabus topic mastery, and generate realistic daily revision schedules.',
    features: [
      'Live countdowns with importance & location tracking',
      'Syllabus topic checklist with preparation percentage',
      'Smart revision plan generator with preview before adding',
      'Duplicate-safe regeneration synced to Study Planner',
    ],
    cta: 'Prepare for Exams',
    accentHex: '#0EA5E9',
    accentDarkHex: '#38BDF8',
    category: 'Study',
  },
  {
    id: 'focus',
    number: '03',
    name: 'Focus Timer',
    shortName: 'Focus Timer',
    route: '/tools/focus',
    headline: 'Less Distraction. More Achievement.',
    description:
      'Timestamp-accurate Pomodoro timer with full-screen focus mode, subject tracking, and study streaks.',
    features: [
      'Accurate elapsed time across tab switches & reloads',
      'Customizable Pomodoro, short break, and long break',
      'Distraction-free full-screen focus mode',
      'Daily goals, subject-wise hours & streak analytics',
    ],
    cta: 'Start Focusing',
    accentHex: '#10B981',
    accentDarkHex: '#34D399',
    category: 'Study',
  },
  {
    id: 'attendance',
    number: '04',
    name: 'Attendance Calculator',
    shortName: 'Attendance',
    route: '/tools/attendance',
    headline: 'Never Lose Track of Attendance.',
    description:
      'Calculate exact classes needed or safe bunks per subject with one-tap Present/Absent logging and what-if predictions.',
    features: [
      'Exact safe-bunk & recovery formulas per subject',
      'One-tap daily Present / Absent with instant Undo',
      'Interactive what-if simulator & color-coded alerts',
      'Custom target percentage (default 75%)',
    ],
    cta: 'Check Attendance',
    accentHex: '#14B8A6',
    accentDarkHex: '#2DD4BF',
    category: 'Academics',
  },
  {
    id: 'cgpa',
    number: '05',
    name: 'GPA & CGPA Calculator',
    shortName: 'CGPA',
    route: '/tools/cgpa',
    headline: 'Know Your Grades. Shape Your Future.',
    description:
      'Credit-weighted SGPA & CGPA across semesters with 10-point, 4-point, and custom scales plus target GPA prediction.',
    features: [
      'True credit-weighted SGPA and cumulative CGPA',
      '10-point, 4-point & editable custom grading scales',
      'Target CGPA feasibility & required future GPA calculator',
      'Academic performance charts & clean PDF summary export',
    ],
    cta: 'Calculate My CGPA',
    accentHex: '#6366F1',
    accentDarkHex: '#A5B4FC',
    category: 'Academics',
  },
  {
    id: 'flashcards',
    number: '06',
    name: 'Quiz & Flashcard Maker',
    shortName: 'Flashcards',
    route: '/tools/flashcards',
    headline: 'Remember More. Forget Less.',
    description:
      'Create decks, parse structured notes locally, practice with 3D card flips, timed quizzes, and spaced repetition.',
    features: [
      '3D flip cards, MCQs, True/False & timed quiz mode',
      'Local structured notes parser & CSV import/export',
      'SM-2 spaced repetition & daily revision queue',
      'Retry incorrect questions & push weak topics to Planner',
    ],
    cta: 'Start Learning',
    accentHex: '#8B5CF6',
    accentDarkHex: '#C4B5FD',
    category: 'Study',
  },
  {
    id: 'math',
    number: '07',
    name: 'Math Toolkit',
    shortName: 'Math Toolkit',
    route: '/tools/math',
    headline: 'Solve Problems Without Limits.',
    description:
      'Safe expression-parsed scientific calculator, 10-category unit converter, and student financial & academic calculators.',
    features: [
      'Degrees/Radians trig, logs, factorials, memory & keyboard support',
      '10 unit conversion categories (length to data transfer)',
      'Percentage, average, ratio, marks %, simple & compound interest',
      'Persistent calculation history with one-click copy',
    ],
    cta: 'Open Calculator',
    accentHex: '#0284C7',
    accentDarkHex: '#22D3EE',
    category: 'Academics',
  },
  {
    id: 'pdf',
    number: '08',
    name: 'PDF Toolkit',
    shortName: 'PDF Tools',
    route: '/tools/pdf',
    headline: 'Take Control of Your Documents.',
    description:
      'Merge, split, extract, delete, rotate, reorder PDFs, and convert images to PDF — 100% locally in your browser.',
    features: [
      'Merge multiple PDFs & convert JPG/PNG images to PDF',
      'Visual page previews with rotate, reorder & extract',
      'Split or delete pages with custom output filenames',
      'Zero uploads — files never leave your device',
    ],
    cta: 'Manage PDFs',
    accentHex: '#F59E0B',
    accentDarkHex: '#FBBF24',
    category: 'Utilities',
  },
  {
    id: 'resume',
    number: '09',
    name: 'Professional Resume Builder',
    shortName: 'Resume Builder',
    route: '/tools/resume',
    headline: 'Build Your Future, One Page at a Time.',
    description:
      'Craft ATS-friendly student and internship resumes with 3 clean templates, live preview, and selectable-text PDF export.',
    features: [
      'Minimal Professional, Modern Academic & Clean Single-Column',
      'Reorder or hide sections, customize accents & A4/Letter size',
      'Multiple saved resumes with autosave & duplicate',
      'Watermark-free, selectable-text PDF & print support',
    ],
    cta: 'Build My Resume',
    accentHex: '#3B82F6',
    accentDarkHex: '#60A5FA',
    category: 'Utilities',
  },
  {
    id: 'expenses',
    number: '10',
    name: 'Student Expense Tracker',
    shortName: 'Expenses',
    route: '/tools/expenses',
    headline: 'Spend Smarter. Save Better.',
    description:
      'Track income, expenses, monthly and category budgets, savings goals, and spending trends with exact decimal math.',
    features: [
      'Monthly & category budgets with smart threshold alerts',
      'Daily, weekly, monthly analytics & savings goals',
      '11 student categories + custom categories & CSV export',
      'Multi-currency support with integer minor-unit precision',
    ],
    cta: 'Manage My Money',
    accentHex: '#059669',
    accentDarkHex: '#34D399',
    category: 'Utilities',
  },
];

export const TOOL_BY_ID: Record<ToolId, ToolMeta> = TOOLS_META.reduce(
  (acc, tool) => {
    acc[tool.id] = tool;
    return acc;
  },
  {} as Record<ToolId, ToolMeta>,
);

export const SUBJECT_COLORS = [
  '#4F46E5',
  '#0D9488',
  '#0284C7',
  '#D97706',
  '#7C3AED',
  '#DC2626',
  '#059669',
  '#DB2777',
];

export const DEFAULT_GRADE_SCALE_10: GradeMapping[] = [
  { letter: 'O / A+', points: 10, minPercent: 90 },
  { letter: 'A', points: 9, minPercent: 80 },
  { letter: 'B+', points: 8, minPercent: 70 },
  { letter: 'B', points: 7, minPercent: 60 },
  { letter: 'C', points: 6, minPercent: 50 },
  { letter: 'P / D', points: 5, minPercent: 40 },
  { letter: 'F', points: 0, minPercent: 0 },
];

export const DEFAULT_GRADE_SCALE_4: GradeMapping[] = [
  { letter: 'A', points: 4.0, minPercent: 93 },
  { letter: 'A-', points: 3.7, minPercent: 90 },
  { letter: 'B+', points: 3.3, minPercent: 87 },
  { letter: 'B', points: 3.0, minPercent: 83 },
  { letter: 'B-', points: 2.7, minPercent: 80 },
  { letter: 'C+', points: 2.3, minPercent: 77 },
  { letter: 'C', points: 2.0, minPercent: 73 },
  { letter: 'D', points: 1.0, minPercent: 60 },
  { letter: 'F', points: 0.0, minPercent: 0 },
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Food',
  'Transportation',
  'Hostel',
  'Rent',
  'Education',
  'Books',
  'Entertainment',
  'Shopping',
  'Subscriptions',
  'Medical',
  'Other',
];

export const SUPPORTED_CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee (INR)', decimals: 2 },
  { code: 'USD', symbol: '$', name: 'US Dollar (USD)', decimals: 2 },
  { code: 'EUR', symbol: '€', name: 'Euro (EUR)', decimals: 2 },
  { code: 'GBP', symbol: '£', name: 'British Pound (GBP)', decimals: 2 },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar (CAD)', decimals: 2 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar (AUD)', decimals: 2 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen (JPY)', decimals: 0 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar (SGD)', decimals: 2 },
];
