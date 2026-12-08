import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { hashPassword } from '../business/auth/AdminAuth';

// =================================================================
// npm run set-admin
// Asks for the admin email and password and saves them in the
// server's private .env file. Only a salted hash of the password is
// stored. Run it again at any time to change the email or password,
// then restart the app:  pm2 restart shopease
// =================================================================

const ENV_FILE = path.resolve(__dirname, '..', '..', '.env');

// one reader for all questions, so nothing that is typed gets lost
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
let hideTyping = false;
const out = rl as unknown as { _writeToOutput: (s: string) => void };
const writeNormally = out._writeToOutput.bind(rl);
out._writeToOutput = (s: string) => {
  if (!hideTyping) writeNormally(s);
  else if (s.includes('\n') || s.includes('\r')) process.stdout.write('\n');
};

const typedLines = rl[Symbol.asyncIterator](); // keeps every typed line, in order

async function ask(question: string, hidden = false): Promise<string> {
  hideTyping = false;
  process.stdout.write(question);
  hideTyping = hidden;
  const next = await typedLines.next();
  hideTyping = false;
  const answer = next.done ? '' : String(next.value);
  return hidden ? answer : answer.trim();
}

async function main() {
  console.log('Set the ShopEase admin account (only this person can open the admin page)\n');
  const email = await ask('Admin email: ');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('That does not look like an email address.');

  const password = await ask('Admin password (min 8 characters, hidden): ', true);
  if (password.length < 8) throw new Error('The password must have at least 8 characters.');
  const again = await ask('Type the password again: ', true);
  if (password !== again) throw new Error('The two passwords are different.');

  const keep = fs.existsSync(ENV_FILE)
    ? fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)
        .filter((l) => l.trim() && !/^(ADMIN_EMAIL|ADMIN_PASSWORD_HASH|SESSION_SECRET)=/.test(l))
    : [];
  const lines = [
    ...keep,
    `ADMIN_EMAIL=${email}`,
    `ADMIN_PASSWORD_HASH=${hashPassword(password)}`,
    `SESSION_SECRET=${crypto.randomBytes(32).toString('hex')}`,
  ];
  fs.writeFileSync(ENV_FILE, lines.join('\n') + '\n', { mode: 0o600 });
  console.log(`\nSaved to ${ENV_FILE}`);
  console.log('Now restart the app so it uses the new login:  pm2 restart shopease');
  rl.close();
}

main().catch((e) => {
  console.error('\nError: ' + (e instanceof Error ? e.message : e));
  rl.close();
  process.exit(1);
});
