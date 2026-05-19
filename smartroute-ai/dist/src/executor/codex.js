"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runCodex = runCodex;
const child_process_1 = require("child_process");
function runCodex(prompt, model, binary = 'codex') {
    return new Promise((resolve) => {
        const startTime = Date.now();
        let output = '';
        let errorOutput = '';
        let rateLimited = false;
        let child;
        try {
            child = (0, child_process_1.spawn)(binary, [
                '--model', model,
                '--full-auto',
                '--quiet',
                prompt,
            ], {
                stdio: ['pipe', 'pipe', 'pipe'],
                env: { ...process.env },
            });
        }
        catch (err) {
            resolve({
                success: false,
                executionTimeMs: Date.now() - startTime,
                output: '',
                error: `Failed to spawn codex: ${err.message}`,
            });
            return;
        }
        child.stdout?.on('data', (chunk) => {
            const text = chunk.toString();
            process.stdout.write(text);
            output += text;
        });
        child.stderr?.on('data', (chunk) => {
            const msg = chunk.toString();
            errorOutput += msg;
            if (msg.includes('rate limit') ||
                msg.includes('quota') ||
                msg.includes('too many requests') ||
                msg.includes('429') ||
                msg.includes('Rate limit')) {
                rateLimited = true;
            }
            process.stderr.write(msg);
        });
        child.on('error', (err) => {
            resolve({
                success: false,
                executionTimeMs: Date.now() - startTime,
                output,
                error: `Codex process error: ${err.message}`,
            });
        });
        child.on('close', (code) => {
            if (output && !output.endsWith('\n')) {
                process.stdout.write('\n');
            }
            resolve({
                success: code === 0,
                executionTimeMs: Date.now() - startTime,
                output,
                error: code !== 0 ? errorOutput || `Codex exited with code ${code}` : undefined,
                rateLimited,
            });
        });
    });
}
//# sourceMappingURL=codex.js.map