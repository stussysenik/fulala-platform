import { execSync } from 'node:child_process';

const PORTS = [5173, 5174, 5175, 5176, 3210, 3211];

for (const port of PORTS) {
  try {
    execSync(`fuser -k ${port}/tcp 2>/dev/null || true`, { stdio: 'ignore' });
  } catch {
    // Ignore errors if port is not in use or tool not available
  }
}
