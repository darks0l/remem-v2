import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function shellEscape(arg) {
  if (/[\s"]/u.test(arg)) {
    return `"${arg.replace(/"/gu, '\\"')}"`;
  }
  return arg;
}

function run(command, args, cwd) {
  const useShell = process.platform === 'win32' && command === npmCommand;
  const result = spawnSync(
    useShell ? `${command} ${args.map(shellEscape).join(' ')}` : command,
    useShell ? [] : args,
    {
    cwd,
    encoding: 'utf8',
    stdio: 'pipe',
    shell: useShell,
    }
  );

  if (result.status !== 0) {
    throw new Error(
      [
        `Command failed: ${command} ${args.join(' ')}`,
        result.stdout,
        result.stderr,
      ]
        .filter(Boolean)
        .join('\n')
    );
  }

  return result.stdout.trim();
}

const repoRoot = process.cwd();
const packOutput = run(npmCommand, ['pack', '--json', '--ignore-scripts'], repoRoot);
const [packMetadata] = JSON.parse(packOutput);

if (!packMetadata?.filename) {
  throw new Error('npm pack did not return a tarball filename');
}

const tarballPath = path.join(repoRoot, packMetadata.filename);
const tempDir = mkdtempSync(path.join(tmpdir(), 'remem-v2-pack-'));

try {
  run(npmCommand, ['init', '-y'], tempDir);
  run(npmCommand, ['install', tarballPath], tempDir);

  run(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
        import { executeRecallPlan, planRecall } from '@darksol/remem-v2';

        const collectors = {
          async query(query) {
            return { query, results: [], totalAvailable: 0, tookMs: 0 };
          },
          async graph(query) {
            return { query, results: [], totalAvailable: 0, tookMs: 0, linksTraversed: 0 };
          },
          procedural() {
            return [];
          },
          async recent() {
            return [];
          },
          proceduralToQueryResult(match) {
            return match.entry;
          },
        };

        const plan = planRecall({
          query: 'artifact smoke',
          profile: 'fast',
          includeProcedural: false,
        });

        if (plan.lanes.length !== 1 || plan.lanes[0] !== 'semantic') {
          throw new Error('unexpected plan lanes from packed ESM build');
        }

        const executed = await executeRecallPlan(plan, collectors);
        if (!executed.packet.text.includes('Recall Summary')) {
          throw new Error('packed ESM build failed runtime execution smoke');
        }
      `,
    ],
    tempDir
  );

  run(
    process.execPath,
    [
      '-e',
      `
        const pkg = require('@darksol/remem-v2');
        if (typeof pkg.planRecall !== 'function') {
          throw new Error('missing CommonJS planRecall export');
        }
        const plan = pkg.planRecall({
          query: 'artifact smoke',
          profile: 'fast',
          includeProcedural: false,
        });
        if (plan.profile !== 'fast') {
          throw new Error('packed CommonJS build returned wrong profile');
        }
      `,
    ],
    tempDir
  );
} finally {
  rmSync(tempDir, { recursive: true, force: true });
  if (existsSync(tarballPath)) {
    unlinkSync(tarballPath);
  }
}
