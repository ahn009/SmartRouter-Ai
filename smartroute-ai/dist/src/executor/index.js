"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.execute = execute;
const claude_1 = require("./claude");
const codex_1 = require("./codex");
async function execute(prompt, decision, config) {
    const binary = config.tools[decision.tool].binary;
    if (decision.tool === 'claude') {
        return (0, claude_1.runClaude)(prompt, decision.model, binary);
    }
    else {
        return (0, codex_1.runCodex)(prompt, decision.model, binary);
    }
}
//# sourceMappingURL=index.js.map