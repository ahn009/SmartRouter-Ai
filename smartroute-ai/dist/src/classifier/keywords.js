"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.matchKeywords = matchKeywords;
const PATTERN_RULES = [
    {
        taskType: 'test_writing',
        patterns: [
            /\bwrite\s+(?:a\s+)?tests?\b/i,
            /\badd\s+tests?\b/i,
            /\bcreate\s+(?:a\s+)?(?:test|spec)\b/i,
            /\bunit\s+test/i,
            /\btest\s+(?:case|suite|coverage)\b/i,
            /\bspec\s+(?:file|for)\b/i,
            /\bwriting\s+tests?\b/i,
            /\bgenerate\s+tests?\b/i,
        ],
        weight: 0.9,
    },
    {
        taskType: 'debugging',
        patterns: [
            /\bfix\b/i,
            /\bbug\b/i,
            /\bbroken\b/i,
            /\bnot\s+working\b/i,
            /\bfails?\s+when\b/i,
            /\btraceback\b/i,
            /\bexception\b/i,
            /\bcrash(?:es|ing)?\b/i,
            /\bsegfault\b/i,
            /\bundefined\s+is\s+not\b/i,
            /\bcannot\s+read\s+propert/i,
            /\bTypeError\b/,
            /\bReferenceError\b/,
            /\bSyntaxError\b/,
            /\bRuntimeError\b/,
            /\bstack\s*trace\b/i,
            /\bdebug\b/i,
            /\bissue\b/i,
        ],
        weight: 0.85,
        // Note: "error" alone is handled separately below to avoid false positives
    },
    {
        taskType: 'refactoring',
        patterns: [
            /\brefactor\b/i,
            /\brestructure\b/i,
            /\bmigrate\b/i,
            /\breorganize\b/i,
            /\bmove\b.*\bto\b/i,
            /\bsplit\b.*\binto\b/i,
            /\bextract\s+(?:into|to|a)\b/i,
            /\bconvert\s+(?:to|from)\b/i,
            /\bmodularize\b/i,
            /\bdecouple\b/i,
            /\bsimplify\b/i,
        ],
        weight: 0.9,
    },
    {
        taskType: 'explanation',
        patterns: [
            /\bexplain\b/i,
            /\bhow\s+does\b/i,
            /\bwhat\s+does\b/i,
            /\bwhy\s+does\b/i,
            /\bdescribe\b/i,
            /\bwalk\s+me\s+through\b/i,
            /\bwhat\s+is\b/i,
            /\bhow\s+to\b/i,
            /\bwhat\s+are\b/i,
            /\btell\s+me\s+about\b/i,
        ],
        weight: 0.8,
    },
    {
        taskType: 'code_generation',
        patterns: [
            /\bcreate\b/i,
            /\bwrite\b/i,
            /\bimplement\b/i,
            /\bbuild\b/i,
            /\bgenerate\b/i,
            /\badd\s+a\s+function\b/i,
            /\badd\s+a\s+(?:class|method|endpoint|route|component)\b/i,
            /\bmake\s+a\b/i,
            /\bscaffold\b/i,
            /\bbootstrap\b/i,
            /\bset\s+up\b/i,
        ],
        weight: 0.7,
    },
    {
        taskType: 'documentation',
        patterns: [
            /\bdocument\b/i,
            /\breadme\b/i,
            /\bjsdoc\b/i,
            /\bcomments?\b/i,
            /\bdocstrings?\b/i,
            /\bdocumentation\b/i,
            /\bapi\s+docs?\b/i,
            /\bchangelog\b/i,
            /\bannotat(?:e|ion)\b/i,
        ],
        weight: 0.85,
    },
    {
        taskType: 'code_review',
        patterns: [
            /\breview\b/i,
            /\bimprove\b/i,
            /\boptimize\b/i,
            /\bsuggest\b/i,
            /\bclean\s+up\b/i,
            /\bmake\b.*\bbetter\b/i,
            /\bcode\s+quality\b/i,
            /\bperformance\b/i,
            /\blint\b/i,
            /\bbest\s+practice/i,
        ],
        weight: 0.75,
    },
];
function matchKeywords(prompt) {
    const scores = new Map();
    const lowerPrompt = prompt.toLowerCase();
    // Initialize all task types with 0
    const allTypes = [
        'code_generation',
        'debugging',
        'refactoring',
        'explanation',
        'test_writing',
        'documentation',
        'code_review',
        'quick_answer',
    ];
    for (const t of allTypes) {
        scores.set(t, 0);
    }
    // Check pattern rules
    for (const rule of PATTERN_RULES) {
        let matchCount = 0;
        for (const pattern of rule.patterns) {
            if (pattern.test(prompt)) {
                matchCount++;
            }
        }
        if (matchCount > 0) {
            const existing = scores.get(rule.taskType) || 0;
            // Score increases with more matches but with diminishing returns
            const score = rule.weight * (1 - Math.pow(0.5, matchCount));
            scores.set(rule.taskType, existing + score);
        }
    }
    // Contextual "error" handling: only boost debugging if "error" isn't part of
    // an explanation question or a code review phrase like "error handling"
    if (/\berror\b/i.test(prompt)) {
        const isExplanation = /\b(?:why\s+does|what\s+does|how\s+does|explain|what\s+is)\b/i.test(prompt);
        const isCodeReview = /\berror\s+handling\b/i.test(prompt) || /\bmake\b.*\bbetter\b/i.test(prompt);
        if (!isExplanation && !isCodeReview) {
            const current = scores.get('debugging') || 0;
            scores.set('debugging', current + 0.85 * 0.5); // Moderate boost
        }
    }
    // Quick answer detection: short prompt with question mark
    // Only boost if no other task type scored significantly
    const wordCount = prompt.trim().split(/\s+/).length;
    const maxOtherScore = Math.max(...Array.from(scores.values()));
    if (wordCount < 20 && prompt.includes('?') && maxOtherScore < 0.3) {
        const existing = scores.get('quick_answer') || 0;
        scores.set('quick_answer', existing + 0.8);
    }
    else if (wordCount < 20 && prompt.includes('?') && maxOtherScore < 0.6) {
        // Mild boost when there's some keyword match but prompt is still short + question
        const existing = scores.get('quick_answer') || 0;
        scores.set('quick_answer', existing + 0.3);
    }
    // Very short question prompts (<10 words) that look like simple fact queries
    // should be quick_answer even if they match explanation patterns
    // BUT NOT if they match deep explanation patterns like "how does", "why does"
    if (wordCount < 10 && prompt.includes('?')) {
        const hasHowWhy = /\b(?:how\s+does|why\s+does|walk\s+me)\b/i.test(prompt);
        const hasWhatDoes = /\bwhat\s+does\b.*\b(?:do|work|mean)\b/i.test(prompt) && wordCount > 7;
        // "this X" or "the X" in short questions implies specific context -> explanation
        const refersToSpecific = /\b(?:this|the)\s+\S+/i.test(prompt) && /\b(?:what\s+does|how\s+does|why\s+does)\b/i.test(prompt);
        const isDeepQuestion = hasHowWhy || hasWhatDoes || refersToSpecific;
        if (!isDeepQuestion) {
            const explanationScore = scores.get('explanation') || 0;
            const quickScore = scores.get('quick_answer') || 0;
            if (explanationScore > 0 && quickScore < explanationScore) {
                scores.set('quick_answer', explanationScore + 0.1);
            }
        }
    }
    // Short prompt without question mark but very brief and no other match
    if (wordCount < 8 && !prompt.includes('?') && maxOtherScore < 0.3) {
        const existing = scores.get('quick_answer') || 0;
        scores.set('quick_answer', existing + 0.3);
    }
    return scores;
}
//# sourceMappingURL=keywords.js.map