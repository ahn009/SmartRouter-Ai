"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runClaude = runClaude;
const child_process_1 = require("child_process");
function runClaude(prompt, model, binary = 'claude') {
    return new Promise((resolve) => {
        const startTime = Date.now();
        let output = '';
        let errorOutput = '';
        let rateLimited = false;
        let child;
        try {
            child = (0, child_process_1.spawn)(binary, [
                '-p', prompt,
                '--model', model,
                '--output-format', 'stream-json',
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
                error: `Failed to spawn claude: ${err.message}`,
            });
            return;
        }
        child.stdout?.on('data', (chunk) => {
            const text = chunk.toString();
            const lines = text.split('\n');
            for (const line of lines) {
                if (!line.trim())
                    continue;
                try {
                    const data = JSON.parse(line);
                    if (data.type === 'assistant' && data.message) {
                        for (const block of data.message.content) {
                            if (block.type === 'text') {
                                process.stdout.write(block.text);
                                output += block.text;
                            }
                        }
                    }
                    else if (data.type === 'content_block_delta' && data.delta?.text) {
                        process.stdout.write(data.delta.text);
                        output += data.delta.text;
                    }
                    else if (data.type === 'result' && data.result) {
                        // Final result message - extract text
                        if (typeof data.result === 'string') {
                            process.stdout.write(data.result);
                            output += data.result;
                        }
                    }
                }
                catch {
                    // Non-JSON line, pass through directly (stream output)
                    process.stdout.write(line);
                    output += line;
                    if (!line.endsWith('\n')) {
                        // Don't add newline for partial lines
                    }
                }
            }
        });
        child.stderr?.on('data', (chunk) => {
            const msg = chunk.toString();
            errorOutput += msg;
            // Check for rate limit messages
            if (msg.includes('rate limit') ||
                msg.includes('quota') ||
                msg.includes('too many requests') ||
                msg.includes('429') ||
                msg.includes('Rate limit')) {
                rateLimited = true;
            }
            // Only show stderr if it's not a progress/spinner message
            if (!msg.includes('⠋') && !msg.includes('⠙') && !msg.includes('⠹') &&
                !msg.includes('⠸') && !msg.includes('⠼') && !msg.includes('⠴') &&
                !msg.includes('⠦') && !msg.includes('⠧') && !msg.includes('⠇') &&
                !msg.includes('⠏')) {
                process.stderr.write(msg);
            }
        });
        child.on('error', (err) => {
            resolve({
                success: false,
                executionTimeMs: Date.now() - startTime,
                output,
                error: `Claude process error: ${err.message}`,
            });
        });
        child.on('close', (code) => {
            // Ensure final newline
            if (output && !output.endsWith('\n')) {
                process.stdout.write('\n');
            }
            resolve({
                success: code === 0,
                executionTimeMs: Date.now() - startTime,
                output,
                error: code !== 0 ? errorOutput || `Claude exited with code ${code}` : undefined,
                rateLimited,
            });
        });
    });
}
//# sourceMappingURL=claude.js.map