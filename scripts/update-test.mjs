// Offers the installed app an update, which is the same build with a higher
// version, installs it and waits for the app to come back.
// node scripts/update-test.mjs <installer> <ccstats.exe>
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const [installer, exe] = process.argv.slice(2);
const setup = readFileSync(installer);
process.on('uncaughtException', (error) => {
  console.log(`::error::${error.message.replaceAll('\n', ' ')}`);
  process.exit(1);
});

const files = {
  '/ccstats-setup.exe': setup,
  '/latest.json': JSON.stringify({
    version: '99.0.0',
    sha256: createHash('sha256').update(setup).digest('hex'),
  }),
};
const asked = [];
const server = createServer((request, response) => {
  asked.push(request.url);
  response.end(files[request.url]);
}).listen(8123);

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const until = async (what, check) => {
  let last = 'nothing';
  for (let i = 0; i < 90; i += 1) {
    const found = await check().catch((error) => {
      last = error.message;
    });
    if (found) return found;
    await wait(1000);
  }
  throw new Error(
    `Timed out: ${what}. Last error: ${last}. Asked for: ${asked.join(' ')}. Running: ${await running()}. Exit code: ${app.exitCode}`,
  );
};

const running = async () =>
  execFileSync('tasklist', [
    '/fi',
    'imagename eq ccstats.exe',
    '/fo',
    'csv',
    '/nh',
  ])
    .toString()
    .split('\n')
    .flatMap((line) => line.match(/^"ccstats\.exe","(\d+)"/)?.[1] ?? []);

const app = spawn(exe, {
  env: {
    ...process.env,
    CCSTATS_RELEASES: 'http://127.0.0.1:8123',
  },
});
const click = `
  Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
  $named = New-Object Windows.Automation.PropertyCondition(
    [Windows.Automation.AutomationElement]::NameProperty, 'Install Now')
  $window = New-Object Windows.Automation.PropertyCondition(
    [Windows.Automation.AutomationElement]::ProcessIdProperty, ${app.pid})
  $root = [Windows.Automation.AutomationElement]::RootElement.FindFirst('Children', $window)
  $button = $root.FindFirst('Descendants', $named)
  if ($button) {
    $button.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
    'clicked'
  }`;
await until('the question', async () =>
  execFileSync('powershell', ['-NoProfile', '-Command', click])
    .toString()
    .includes('clicked'),
);
const [again] = await until('the new app', async () => {
  const ids = (await running()).filter((id) => id !== String(app.pid));
  return app.exitCode !== null && ids.length ? ids : undefined;
});
console.log(`Updated, runs again as ${again}`);
execFileSync('taskkill', ['/pid', again, '/f']);
server.close();
process.exit(0);
