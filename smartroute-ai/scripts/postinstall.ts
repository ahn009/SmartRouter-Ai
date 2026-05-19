import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

function postInstall(): void {
  const dataDir = path.join(os.homedir(), '.smartroute');
  const sessionsDir = path.join(dataDir, 'sessions');

  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    if (!fs.existsSync(sessionsDir)) {
      fs.mkdirSync(sessionsDir, { recursive: true });
    }
    console.log('[smartroute] Data directory initialized at', dataDir);
    console.log('[smartroute] Run "smartroute setup" to complete setup.');
  } catch {
    // Non-fatal, user can run setup later
  }
}

postInstall();
