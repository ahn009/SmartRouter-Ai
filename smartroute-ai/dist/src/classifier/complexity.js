"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scoreComplexity = scoreComplexity;
const TECHNICAL_DEPTH_KEYWORDS = [
    'concurrency',
    'architecture',
    'race condition',
    'memory leak',
    'deadlock',
    'mutex',
    'semaphore',
    'distributed',
    'microservice',
    'event loop',
    'garbage collection',
    'thread pool',
    'connection pool',
    'load balancer',
    'cache invalidation',
    'consistency',
    'sharding',
    'replication',
    'consensus',
    'idempotent',
    'backpressure',
    'circuit breaker',
    'saga pattern',
    'event sourcing',
    'cqrs',
    'polymorphism',
    'dependency injection',
    'inversion of control',
    'design pattern',
    'abstract syntax tree',
    'bytecode',
    'jit compilation',
    'virtual machine',
    'type system',
    'monomorphization',
    'lifetime',
    'borrow checker',
    'ownership',
    'async/await',
    'coroutine',
    'fiber',
    'green thread',
    'websocket',
    'grpc',
    'protobuf',
    'graphql',
    'oauth',
    'jwt',
    'encryption',
    'hashing',
    'ssl',
    'tls',
    'certificate',
    'kubernetes',
    'docker',
    'terraform',
    'ci/cd',
    'pipeline',
];
const FILE_PATH_PATTERN = /(?:(?:\.\/|\.\.\/|\/|~\/)\S+\.\w+|[\w-]+\.(?:ts|js|py|rs|go|java|rb|c|cpp|h|hpp|css|html|json|yaml|yml|toml|md|tsx|jsx|vue|svelte))\b/g;
const CONSTRAINT_KEYWORDS = [
    'must',
    'should',
    'require',
    'constraint',
    'without',
    'only',
    'cannot',
    'don\'t use',
    'do not use',
    'avoid',
    'ensure',
    'guarantee',
    'backward compatible',
    'breaking change',
    'performance',
    'under \\d+ ms',
    'within \\d+',
    'no more than',
    'at least',
    'maximum',
    'minimum',
];
function scoreComplexity(prompt) {
    const words = prompt.trim().split(/\s+/);
    const wordCount = words.length;
    // Count file references
    const fileMatches = prompt.match(FILE_PATH_PATTERN) || [];
    const fileCount = new Set(fileMatches).size;
    // Count constraints
    const lowerPrompt = prompt.toLowerCase();
    let constraintCount = 0;
    for (const kw of CONSTRAINT_KEYWORDS) {
        const regex = new RegExp(`\\b${kw}\\b`, 'i');
        if (regex.test(prompt)) {
            constraintCount++;
        }
    }
    // Count technical depth keywords
    let technicalDepth = 0;
    for (const kw of TECHNICAL_DEPTH_KEYWORDS) {
        if (lowerPrompt.includes(kw.toLowerCase())) {
            technicalDepth++;
        }
    }
    // Detect code blocks
    const hasCodeBlocks = /```[\s\S]*?```/.test(prompt) || /`[^`]+`/.test(prompt);
    // Detect multi-step instructions
    const hasMultipleSteps = /\b(?:first|then|next|after that|finally|step \d|1\.|2\.|3\.)/i.test(prompt) ||
        (prompt.match(/\n[-*]\s/g) || []).length > 2;
    // Calculate score
    let score = 1;
    // Word count factor (0-2 points)
    if (wordCount > 200)
        score += 2;
    else if (wordCount > 100)
        score += 1.5;
    else if (wordCount > 50)
        score += 1;
    else if (wordCount > 25)
        score += 0.5;
    // File count factor (0-2 points)
    if (fileCount > 5)
        score += 2;
    else if (fileCount > 3)
        score += 1.5;
    else if (fileCount > 1)
        score += 1;
    else if (fileCount === 1)
        score += 0.3;
    // Constraint factor (0-1.5 points)
    if (constraintCount > 4)
        score += 1.5;
    else if (constraintCount > 2)
        score += 1;
    else if (constraintCount > 0)
        score += 0.5;
    // Technical depth factor (0-2 points)
    if (technicalDepth > 5)
        score += 2;
    else if (technicalDepth > 3)
        score += 1.5;
    else if (technicalDepth > 1)
        score += 1;
    else if (technicalDepth > 0)
        score += 0.5;
    // Code blocks (0-0.5 points)
    if (hasCodeBlocks)
        score += 0.5;
    // Multiple steps (0-1 point)
    if (hasMultipleSteps)
        score += 1;
    // Clamp to 1-10
    score = Math.max(1, Math.min(10, Math.round(score)));
    return {
        score,
        factors: {
            wordCount,
            fileCount,
            constraintCount,
            technicalDepth,
            hasCodeBlocks,
            hasMultipleSteps,
        },
    };
}
//# sourceMappingURL=complexity.js.map