import { execFileSync } from 'node:child_process';

// Use the same SDK setup and Python selection as the standalone launchers.
if (process.platform === 'win32') {
    execFileSync('cmd.exe', ['/d', '/c', 'build.bat'], { stdio: 'inherit' });
} else {
    execFileSync('bash', ['build.sh'], { stdio: 'inherit' });
}
