import { disconnectedBackend, type WorkbenchBackend } from '../picket/src/features/workbench/commands';
import { emptyWorkbench, type Change, type WorkbenchState } from '../picket/src/features/workbench/state/workbench';
import { makeRunProcessId, type RunCommandConfig, type RunProcessSnapshot } from '../picket/shared/run-protocol';

import { demoCopy, type DemoLocale } from './copy';

const repository = { id: 'demo-repo', name: 'paper-trail' };
const worktreeId = 'demo-tree';
const branch = 'feat/notes-sync';
const service: RunCommandConfig = { id: 'web-dev', label: 'Web Dev', command: 'pnpm dev', icon: 'vite' };
const files: Change[] = [
  { id: 'sync', path: 'src/notes/sync.ts', status: 'M', range: { kind: 'partial', added: 26, removed: 8 } },
  { id: 'merge', path: 'src/notes/merge.ts', status: 'A', range: { kind: 'unstaged', added: 42, removed: 0 } },
  { id: 'tests', path: 'tests/sync.test.ts', status: 'M', range: { kind: 'unstaged', added: 18, removed: 4 } },
  { id: 'lock', path: 'pnpm-lock.yaml', status: 'M', range: { kind: 'unstaged', added: 12, removed: 6 } },
  { id: 'env', path: '.env.local', status: 'M', localKeep: true, range: { kind: 'unstaged', added: 1, removed: 1 } },
];

export function createWorkbench(appearance: Pick<WorkbenchState, 'theme' | 'liquidGlass' | 'locale'>): WorkbenchState {
  return {
    ...emptyWorkbench(), ...appearance,
    repositories: [{ ...repository, branches: [{ name: branch, worktreeId }], localKeepPaths: ['.env.local'] }],
    worktrees: [{
      worktreeId, repositoryId: repository.id, sessionId: 'demo-session', scopeVersion: 'demo-scope',
      label: branch, path: `/demo/${repository.name}`, branch,
      remote: { kind: 'tracked', branch: `origin/${branch}`, ahead: 0, behind: 0 },
      files, selectedIds: ['sync', 'merge', 'tests'], unselectedIds: ['lock'],
      prompt: { text: '', revision: 0 }, sessionStatus: 'idle', dockExpanded: false, messages: [], replies: {},
    }],
    activeWorktreeId: worktreeId,
    repositorySettings: { [repository.id]: { editor: 'vscode', commitLanguage: 'en', runCommands: [service], localKeepPaths: ['.env.local'] } },
    connections: [{ id: 'demo-connection', name: 'DeepSeek', provider: 'deepseek' }],
    models: [{ id: 'demo-model', connectionId: 'demo-connection', name: 'DeepSeek', provider: 'deepseek', modelId: 'deepseek-chat' }],
    activeModelId: 'demo-model',
  };
}

export const logs = ['$ pnpm dev', '[vite] Dev server ready', '[vite] Client connected'];

export function createBrowserBackend(locale: DemoLocale, openLogs: (process?: RunProcessSnapshot) => void): WorkbenchBackend {
  const { desktopOnly, plan, groups: groupTitle, summary: summarize } = demoCopy[locale];
  let process: RunProcessSnapshot | undefined;
  const start: NonNullable<WorkbenchBackend['startRunCommand']> = async (request) => {
    if (request.target.worktreeId !== worktreeId || request.command.id !== service.id) throw new Error(desktopOnly);
    process = {
      processId: makeRunProcessId(worktreeId, service.id), generation: (process?.generation ?? 0) + 1,
      repositoryId: repository.id, repositoryName: repository.name, worktreeId, worktreeLabel: branch,
      commandId: service.id, label: service.label, command: service.command, cwd: '.',
      status: 'running', startedAtMs: Date.now(), detectedUrls: [], logLineCount: logs.length, lastLogLine: logs.at(-1),
    };
    return process;
  };
  return {
    ...disconnectedBackend,
    async setLiquidGlass(enabled) { return enabled; },
    async openReleasePage() { throw new Error(desktopOnly); },
    async execute(command) {
      if (command.kind !== 'startAction' || command.profile !== 'cpush' || command.target.worktreeId !== worktreeId) throw new Error(desktopOnly);
      const selected = files.filter(({ id }) => command.fileIds.includes(id));
      const groups = [
        ['fix(notes): merge concurrent changes', selected.filter(({ id }) => id === 'sync' || id === 'merge')],
        ['test(notes): cover sync', selected.filter(({ id }) => id === 'tests')],
        ['chore: update local setup', selected.filter(({ id }) => id === 'lock' || id === 'env')],
      ] as const;
      const commits = groups.filter(([, changes]) => changes.length);
      const title = plan;
      const summary = summarize(selected.length, commits.length);
      const { requestId, target, modelId } = command;
      return { protocolVersion: 2, kind: 'action', requestId, session: {
        runId: requestId, repositoryId: repository.id, worktreeId, sessionId: target.sessionId,
        actionId: 'builtin:cpush', actionLabel: 'C-Push', profile: 'cpush', modelId, frozenScopeVersion: target.scopeVersion,
        frozenFileIds: selected.map(({ id }) => id), committedFileIds: [], skippedFileIds: [],
        status: 'done', summary, timeline: [], qaLog: [], commits: [], links: [], canRetryRemaining: false,
        message: { id: `plan-${requestId}`, kind: 'done', title, description: summary, card: {
          title, subtitle: summary, blocks: [{ type: 'code', title: groupTitle, content: commits.flatMap(([label, changes]) => [label, ...changes.map(({ path }) => `  ${path}`)]).join('\n') }],
        } },
      } };
    },
    startRunCommand: start,
    restartRunCommand: start,
    async listRunProcesses() { return process ? [process] : []; },
    async stopRunCommand({ processId }) {
      if (!process || processId !== process.processId) throw new Error(desktopOnly);
      process = { ...process, status: 'exited', exitCode: 0, endedAtMs: Date.now() };
      return process;
    },
    async openRunLogsWindow() { openLogs(process); },
  };
}
