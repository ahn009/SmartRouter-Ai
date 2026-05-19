import { TaskType } from './keywords';

export interface ContextSignals {
  hasStackTrace: boolean;
  hasErrorMessage: boolean;
  filePathCount: number;
  hasCodeBlocks: boolean;
  isShortPrompt: boolean;
  previousTaskType?: TaskType;
}

const STACK_TRACE_PATTERNS = [
  /at\s+\S+\s+\(\S+:\d+:\d+\)/,            // JS/TS stack trace
  /File\s+"[^"]+",\s+line\s+\d+/,           // Python traceback
  /Traceback\s+\(most\s+recent\s+call\b/i,  // Python traceback header
  /^\s+at\s+/m,                               // Generic stack frame
  /\w+Error:\s+/,                             // Error type prefix
  /panic:\s+/,                                // Go panic
  /Exception\s+in\s+thread\b/,               // Java exception
  /^\s*\d+\s*\|/m,                            // Line-numbered output
];

const ERROR_MESSAGE_PATTERNS = [
  /error\s*(?::|message|code)/i,
  /failed\s+(?:to|with)/i,
  /cannot\s+(?:find|read|access|open)/i,
  /unexpected\s+token/i,
  /ENOENT/,
  /EACCES/,
  /ECONNREFUSED/,
  /segmentation\s+fault/i,
  /null\s+pointer/i,
  /out\s+of\s+(?:memory|bounds)/i,
  /permission\s+denied/i,
];

const FILE_PATH_PATTERN = /(?:(?:\.\/|\.\.\/|\/|~\/)\S+\.\w+|[\w-]+\.(?:ts|js|py|rs|go|java|rb|c|cpp|h|hpp|css|html|json|yaml|yml|toml|md|tsx|jsx|vue|svelte))\b/g;

const CODE_BLOCK_PATTERNS = [
  /```[\s\S]*?```/,
  /`[^`]+`/,
  /^\s{4,}\S/m,
];

export function analyzeContext(prompt: string, previousTaskType?: TaskType): ContextSignals {
  const hasStackTrace = STACK_TRACE_PATTERNS.some((p) => p.test(prompt));

  const hasErrorMessage = ERROR_MESSAGE_PATTERNS.some((p) => p.test(prompt));

  const fileMatches = prompt.match(FILE_PATH_PATTERN) || [];
  const filePathCount = new Set(fileMatches).size;

  const hasCodeBlocks = CODE_BLOCK_PATTERNS.some((p) => p.test(prompt));

  const wordCount = prompt.trim().split(/\s+/).length;
  const isShortPrompt = wordCount < 15;

  return {
    hasStackTrace,
    hasErrorMessage,
    filePathCount,
    hasCodeBlocks,
    isShortPrompt,
    previousTaskType,
  };
}

export function applyContextBoosts(
  scores: Map<TaskType, number>,
  signals: ContextSignals
): Map<TaskType, number> {
  const boosted = new Map(scores);

  // Stack trace or error message boosts debugging
  if (signals.hasStackTrace) {
    const current = boosted.get('debugging') || 0;
    boosted.set('debugging', current + 0.4);
  }
  if (signals.hasErrorMessage) {
    const current = boosted.get('debugging') || 0;
    boosted.set('debugging', current + 0.25);
  }

  // Multiple file paths boost refactoring
  if (signals.filePathCount > 3) {
    const current = boosted.get('refactoring') || 0;
    boosted.set('refactoring', current + 0.3);
  } else if (signals.filePathCount > 1) {
    const current = boosted.get('refactoring') || 0;
    boosted.set('refactoring', current + 0.1);
  }

  // Short prompt boosts quick_answer (only if no other strong signal)
  if (signals.isShortPrompt) {
    const maxOther = Math.max(
      ...Array.from(boosted.entries())
        .filter(([k]) => k !== 'quick_answer')
        .map(([, v]) => v)
    );
    if (maxOther < 0.3) {
      const current = boosted.get('quick_answer') || 0;
      boosted.set('quick_answer', current + 0.2);
    }
  }

  // Code blocks boost code_generation or debugging
  if (signals.hasCodeBlocks) {
    const currentGen = boosted.get('code_generation') || 0;
    boosted.set('code_generation', currentGen + 0.15);
    const currentDebug = boosted.get('debugging') || 0;
    boosted.set('debugging', currentDebug + 0.15);
  }

  // Previous task was debugging boosts debugging for follow-up
  if (signals.previousTaskType === 'debugging') {
    const current = boosted.get('debugging') || 0;
    boosted.set('debugging', current + 0.2);
  }

  return boosted;
}
