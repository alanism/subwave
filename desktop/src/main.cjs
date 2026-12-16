'use strict';

const { app, BrowserWindow, Menu, dialog, ipcMain, shell, utilityProcess } = require('electron');
const { createServer } = require('node:net');
const { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } = require('node:fs');
const { join } = require('node:path');
const { ConfigStore, stationUrl, SKINS } = require('./config.cjs');
const { startGateway } = require('./gateway.cjs');
const { LocalService } = require('./local-service.cjs');
const { AgentServer } = require('./agent-server.cjs');
const { randomUUID } = require('node:crypto');

const { mixAdvice }=require('./mix-advice.cjs');
app.setName('Subwave');
if (process.env.SUBWAVE_DESKTOP_DATA_DIR) app.setPath('userData', process.env.SUBWAVE_DESKTOP_DATA_DIR);
const dataDir = app.getPath('userData');
mkdirSync(dataDir, { recursive: true });
const logPath = join(dataDir, 'desktop.log');
function log(event, detail = '') {
  try { appendFileSync(logPath, `${new Date().toISOString()} ${event} ${detail}\n`); } catch { /* do not prevent playback */ }
}
const config = new ConfigStore(join(dataDir, 'preferences.json'));
const panels = new Set(['youtube', 'library', 'stations', 'settings', 'radio', 'studio']);
const panelFromArgs = args => args.includes('--studio') ? 'studio' : args.includes('--radio') ? 'radio' : args.includes('--settings') ? 'settings' : args.includes('--youtube') ? 'youtube' : args.includes('--library') ? 'library' : args.includes('--stations') ? 'stations' : null;
let currentPanel = panelFromArgs(process.argv);
let player, runtime, gateway, local, agent, musicDir, openingFiles, quitting = false, shutdownStarted = false;
let live;
let agentReady = false;
const agentRequests = new Map();
async function invokeAgentPlayer(action, args) {
  if (action === 'live-plan') return live.analyze(args);
  if (action === 'live-status') return live.status();
  if (action === 'live-start') return live.start(args);
  if (action === 'live-stop') return live.stop();
  if (action === 'live-move') return live.move(args.action);
  if (action === 'live-clip') return live.save(args.start);
  if (action === 'stop') live?.stop();
  if (action === 'set-volume' && live?.state.phase === 'live') await live.monitorVolume(args.volume/100);
  const deadline = Date.now() + 10_000;
  while (!agentReady && Date.now() < deadline && !shutdownStarted) await new Promise(resolve => setTimeout(resolve, 50));
  if (!agentReady || !player || player.isDestroyed() || shutdownStarted) throw new Error('The player is not ready. Open Subwave and retry.');
  const id = randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { agentRequests.delete(id); reject(new Error('The player did not confirm this action. Check its current state before retrying.')); }, 20_000);
    agentRequests.set(id, { resolve, reject, timer });
    player.webContents.send('player:agent-command', { id, action, args });
  });
}
let remoteStation = '', apiOverride;
const preload = join(__dirname, 'preload.cjs');
const asset = name => join(__dirname, '../assets', name);

function trusted(event) {
  const frame = event.senderFrame;
  if (!frame || frame !== event.sender.mainFrame || event.sender !== player?.webContents || !gateway) return false;
  try { return new URL(frame.url).origin === gateway.origin; } catch { return false; }
}
function openExternal(value) {
  try {
    const url = new URL(value);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) void shell.openExternal(url.href);
  } catch { /* not a navigable external URL */ }
}
function guardWindow(window, allowed) {
  window.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  window.webContents.on('will-navigate', (event, url) => {
    if (!allowed(url)) { event.preventDefault(); openExternal(url); }
  });
  window.webContents.on('will-redirect', (event, url) => { if (!allowed(url)) event.preventDefault(); });
  window.webContents.on('will-attach-webview', event => event.preventDefault());
  // Chromium reports even requestMIDIAccess({sysex:false}) as midiSysex
  // here. Consume a single request from the same local top-level document
  // immediately after Connect MIDI. Do not grant persistent origin access.
  let midiDeadline = 0;
  window.webContents.on('did-start-navigation', () => { midiDeadline = 0; });
  ipcMain.handle('player:connect-midi', event => {
    if (!local || !trusted(event) || event.sender.getURL() !== gateway.origin + '/listen') return false;
    midiDeadline = performance.now() + 1500;
    return true;
  });
  window.webContents.session.setPermissionRequestHandler((contents, permission, callback, details) => {
    if (!['midi', 'midiSysex'].includes(permission)) return callback(false);
    const allow = !!local && !!gateway && !!contents && contents === player?.webContents &&
      !contents.isDestroyed() && details.isMainFrame && contents.getURL() === gateway.origin + '/listen' &&
      details.requestingUrl === contents.getURL() && performance.now() < midiDeadline;
    midiDeadline = 0;
    callback(allow);
  });
  window.webContents.session.setPermissionCheckHandler(() => false);
  window.webContents.on('render-process-gone', (_event, details) => log('renderer-exited', details.reason));
  window.webContents.on('preload-error', (_event, _path, error) => log('preload-error', error.message));
  window.webContents.on('did-fail-load', (_event, code) => log('page-load-failed', String(code)));
}
function showPlayer() {
  if (!player || player.isDestroyed()) return;
  if (player.isMinimized()) player.restore();
  player.show(); player.focus();
}
function showPanel(panel = null) {
  if (panel !== null && !panels.has(panel)) return;
  currentPanel = panel; showPlayer(); player?.webContents.send('player:panel', panel);
}
function playerCommand(command) {
  if(command==='stop-all')live?.stop();
  if(command==='toggle-mute' && live?.state.phase==='live'){
    void live.monitorVolume().catch(e=>log('monitor',e.message));
    return;
  }
  showPlayer(); player?.webContents.send('player:command', command);
}
function selectSkin(skin) {
  if (!SKINS.includes(skin)) return;
  void config.save({ skin }).catch(error => log('preferences-error', error.message));
  showPlayer(); player?.webContents.send('player:set-skin', skin); buildMenu();
}
async function openFiles(stationId) {
  if (stationId !== undefined && (typeof stationId !== 'string' || !/^[a-z0-9][a-z0-9-]{0,40}$/.test(stationId))) throw new Error('Choose a local genre station.');
  if (!local) throw new Error('Local audio import is unavailable for this connection.');
  if (openingFiles) throw new Error('An audio import is already open.');
  openingFiles = (async () => {
    const options = { title: 'Open audio files', properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Audio files', extensions: ['mp3', 'flac', 'wav', 'm4a', 'ogg', 'opus', 'aac'] }] };
    const picked = player ? await dialog.showOpenDialog(player, options) : await dialog.showOpenDialog(options);
    if (picked.canceled || !picked.filePaths.length) return { cancelled: true, imported: 0, errors: [] };
    if (picked.filePaths.length > 50) throw new Error('Open up to 50 audio files at a time.');
    const result = await local.importFiles(picked.filePaths, stationId);
    const imported = Number.isInteger(result?.added) && result.added >= 0 && result.added <= 50 ? result.added : 0;
    const errors = Array.isArray(result?.errors) ? result.errors.filter(value => typeof value === 'string').slice(0, 50) : [];
    log('local-files-imported', String(imported)); return { cancelled: false, imported, errors };
  })();
  try { return await openingFiles; } finally { openingFiles = null; }
}
function buildMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Player', submenu: [
      { label: 'Show player', accelerator: 'CommandOrControl+1', click: () => showPanel(null) },
      { label: 'Open audio files…', accelerator: 'CommandOrControl+O', enabled: !!local, click: () => {
        showPanel('library');
        playerCommand('open-files');
      } },
      { type: 'separator' },
      { label: 'Stop all audio', accelerator: 'CommandOrControl+Shift+Space', enabled: !!local, click: () => playerCommand('stop-all') },
      { label: 'Play / Stop', accelerator: 'CommandOrControl+Space', enabled: !!local, click: () => playerCommand('toggle-playback') },
      { label: 'Next track', accelerator: 'CommandOrControl+Right', enabled: !!local, click: () => playerCommand('next') },
      { label: 'Mute / Unmute', accelerator: 'CommandOrControl+M', enabled: !!local, click: () => playerCommand('toggle-mute') },
      { type: 'separator' },
      { label: 'Studio', accelerator: 'CommandOrControl+2', enabled: !!local, click: () => showPanel('studio') },
      { label: 'Library', accelerator: 'CommandOrControl+L', click: () => showPanel('library') },
      { label: 'New playlist…', accelerator: 'CommandOrControl+N', enabled: !!local, click: () => playerCommand('new-playlist') },
      { label: 'Internet radio', accelerator: 'CommandOrControl+I', click: () => showPanel('radio') },
      { label: 'Genre stations', accelerator: 'CommandOrControl+G', click: () => showPanel('stations') },
      { label: 'Live Studio', enabled: !!live, accelerator: 'CommandOrControl+Shift+L', click: () => live?.open() },
      { label: 'YouTube downloads', accelerator: 'CommandOrControl+J', click: () => showPanel('youtube') },
      { label: 'Settings', accelerator: 'CommandOrControl+,', click: () => showPanel('settings') },
      { type: 'separator' },
      { label: 'Quit', accelerator: 'CommandOrControl+Q', click: () => app.quit() },
    ] },
    { label: 'Skin', submenu: [
      { label: 'Original', type: 'radio', checked: config.value.skin === 'classic', accelerator: 'CommandOrControl+Shift+1', click: () => selectSkin('classic') },
      { label: 'Enochian', type: 'radio', checked: config.value.skin === 'enochian', accelerator: 'CommandOrControl+Shift+2', click: () => selectSkin('enochian') },
    ] },
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { label: 'Help', submenu: [
      { label: 'Agent controls (Aya / Hermes)', enabled: !!agent, click: () => { if (gateway) void shell.openExternal(`${gateway.origin}/agent`); } },
      { label: 'Open music folder', enabled: !!local, click: () => { void shell.openPath(musicDir); } },
      { label: 'Open desktop logs', click: () => { void shell.openPath(logPath); } },
      { label: 'About Subwave', click: () => dialog.showMessageBox(player, { type: 'info', title: 'Subwave', message: 'Subwave for Linux',
        detail: `Desktop ${app.getVersion()}\nOriginal + Enochian\n\nYour local music, genre stations and YouTube downloads start with the player.\nYour Enochian controls run from their original source code.` }) },
    ] },
  ]));
}
function registerIpc() {
  const fm1 = require('./fm1.cjs').createInstrument(dataDir);
  for (const action of ['engine', 'load', 'save']) {
    ipcMain.handle('studio:fm1-' + action, (event, ...args) => {
      if ((!trusted(event) && !live?.owns(event)) || !local) throw new Error('FM-1 unavailable.');
      return fm1[action](...args);
    });
  }
  ipcMain.handle('studio:advice',(event,request,titles)=>{
    if(!trusted(event)||!local)throw new Error('Unavailable');
    return mixAdvice(request,titles);
  });
  // Keep the project in the desktop profile. Loopback ports can change on restart.
  const projectFile = join(dataDir,'studio-project.json');
  ipcMain.on('studio:project', (event, value) => {
    if (!trusted(event) || !local) {event.returnValue=false;return;}
    try {
      if (value === undefined) {
        event.returnValue = existsSync(projectFile) ? readFileSync(projectFile,'utf8') : '';
      } else if (typeof value === 'string' && value.length <= 1024*1024 && JSON.parse(value)?.version === 1) {
        const temp = projectFile + '.' + randomUUID();
        writeFileSync(temp, value, {mode:0o600,flag:'wx'});
        renameSync(temp, projectFile);
        event.returnValue = true;
      } else event.returnValue=false;
    } catch { event.returnValue=false;log('studio-project-error','Could not read or save draft'); }
  });
  ipcMain.on('player:agent-ready', event => { if (trusted(event)) agentReady = true; });
  ipcMain.handle('player:agent-reply', (event, value) => {
    if (!trusted(event) || !value || typeof value.id !== 'string') throw new Error('Unavailable');
    const pending = agentRequests.get(value.id); if (!pending) return;
    clearTimeout(pending.timer); agentRequests.delete(value.id);
    if (typeof value.error === 'string') pending.reject(new Error(value.error.slice(0, 1200)));
    else pending.resolve(value.result);
  });
  ipcMain.handle('player:skin', event => { if (!trusted(event)) throw new Error('Unavailable'); return config.value.skin; });
  ipcMain.on('player:skin-changed', (event, skin) => {
    if (!trusted(event) || !SKINS.includes(skin)) return;
    log('skin-ready', skin);
    if (config.value.skin === skin) return;
    void config.save({ skin }).catch(error => log('preferences-error', error.message)); buildMenu();
  });
  ipcMain.handle('player:initial-panel', event => { if (!trusted(event)) throw new Error('Unavailable'); return currentPanel; });
  ipcMain.handle('player:open-files', (event, stationId) => { if (!trusted(event)) throw new Error('Unavailable'); return openFiles(stationId); });
  ipcMain.handle('player:open-music-folder', async event => {
    if (!trusted(event) || !local) throw new Error('Unavailable');
    const error = await shell.openPath(musicDir); if (error) throw new Error(error);
  });
}
async function freePort() {
  const probe = createServer();
  await new Promise((resolve, reject) => { probe.once('error', reject); probe.listen(0, '127.0.0.1', resolve); });
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve)); return port;
}
async function startWeb() {
  const webRoot = app.isPackaged ? join(process.resourcesPath, 'web') : join(__dirname, '../runtime/web');
  if (!existsSync(join(webRoot, 'server.js'))) throw new Error('The desktop interface is missing. Build the desktop package first.');
  const port = await freePort(), station = remoteStation || local?.origin;
  const env = { ...process.env, NODE_ENV: 'production', HOSTNAME: '127.0.0.1', PORT: String(port), SUBWAVE_WEB_ROOT: webRoot,
    NEXT_TELEMETRY_DISABLED: '1', CONTROLLER_INTERNAL_URL: apiOverride || `${station}/api` };
  delete env.NODE_OPTIONS; delete env.ELECTRON_RUN_AS_NODE;
  runtime = utilityProcess.fork(join(__dirname, 'web-runtime.cjs'), [], { env, cwd: webRoot, stdio: 'pipe', serviceName: 'Subwave interface' });
  let exited = false;
  runtime.stdout?.on('data', chunk => log('web', String(chunk).trim()));
  runtime.stderr?.on('data', chunk => log('web-error', String(chunk).trim()));
  runtime.on('error', (type, location) => log('web-process-error', `${type} ${location || ''}`));
  runtime.once('exit', code => {
    exited = true; log('web-exited', String(code));
    if (!quitting && !shutdownStarted && player) { dialog.showErrorBox('Subwave stopped', 'The desktop interface stopped. Close and reopen Subwave. Your saved music is unchanged.'); app.quit(); }
  });
  const origin = `http://127.0.0.1:${port}`, deadline = Date.now() + 45_000;
  while (Date.now() < deadline && !shutdownStarted) {
    if (exited) throw new Error('The desktop interface could not start. See desktop.log.');
    try { if ((await fetch(`${origin}/manifest.webmanifest`, { signal: AbortSignal.timeout(1000) })).ok) return origin; }
    catch { /* server is still starting */ }
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error('The desktop interface took too long to start. See desktop.log.');
}
async function boot() {
  await config.load();
  // Explicit QA overrides apply only to this launch. Old stored connection
  // preferences never block normal local startup.
  if (process.env.SUBWAVE_DESKTOP_STATION_URL) remoteStation = stationUrl(process.env.SUBWAVE_DESKTOP_STATION_URL);
  if (process.env.SUBWAVE_DESKTOP_API_URL) {
    apiOverride = stationUrl(process.env.SUBWAVE_DESKTOP_API_URL);
    if (!remoteStation) remoteStation = new URL(apiOverride).origin;
  }
  musicDir = join(app.getPath('music'), 'Subwave');
  if (!remoteStation) {
    local = new LocalService({ utilityProcess, serviceRoot: app.isPackaged ? join(process.resourcesPath, 'service') : join(__dirname, '../runtime/service'),
      stateDir: join(dataDir, 'local-station'), musicDir, executable: process.execPath, iconPath: asset('icon.png'), log,
      onImportProgress: progress => { if (player && !player.isDestroyed()) player.webContents.send('player:import-progress', progress); },
      onFatal: error => { if (!shutdownStarted) { dialog.showErrorBox('Local station stopped', error.message); app.quit(); } } });
    await local.start();
  }
  if (shutdownStarted) return;
  const web = await startWeb(); if (shutdownStarted) return;
  if (local) {
    const toolsRoot = app.isPackaged ? join(process.resourcesPath, 'service') : join(__dirname, '../runtime/service');
    agent = new AgentServer({ dataDir, tools: require(join(toolsRoot, 'agent-tools.cjs')), getLocal: () => local?.endpoint(),
      importFiles: (paths, stationId) => local.importFiles(paths, stationId), player: invokeAgentPlayer });
    live = new (require('./live.cjs').Live)(join(musicDir,'Performances'),()=>local.endpoint(),agent);
  }
  gateway = await startGateway({ port: config.value.port, getStation: () => remoteStation || local?.origin || '',
    getLocal: () => local?.endpoint(), web, apiOverride, localThemes: require('../assets/themes.json'), agent });
  await config.save({ port: gateway.port }); registerIpc();
  player = new BrowserWindow({ title: 'Subwave', ...config.value.bounds, minWidth: 800, minHeight: 620, show: false,
    backgroundColor: '#f3eee4', icon: asset('icon.png'),
    webPreferences: { preload, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, webSecurity: true } });
  guardWindow(player, url => { try { return new URL(url).origin === gateway.origin; } catch { return false; } });
  if (process.env.SUBWAVE_DESKTOP_DATA_DIR) player.on('page-title-updated', event => { event.preventDefault(); player.setTitle('Subwave — Test library'); });
  player.webContents.session.on('will-download', (_event, item) => {
    const wav = /\.wav$/i.test(item.getFilename());
    item.setSaveDialogOptions({ title: wav ? 'Save audio as WAV' : 'Save MP3', defaultPath: join(app.getPath('music'), item.getFilename()), filters: [{ name: wav ? 'WAV audio' : 'MP3 audio', extensions: [wav ? 'wav' : 'mp3'] }] });
  });
  player.on('close', () => {
    if (!player.isMaximized() && !player.isFullScreen()) void config.save({ bounds: { width: player.getBounds().width, height: player.getBounds().height } }).catch(error => log('preferences-error', error.message));
  });
  player.on('closed', () => { player = null; });
  player.once('ready-to-show', () => { player.show(); log('window-ready', gateway.origin); });
  player.webContents.on('did-finish-load', () => log('page-loaded', new URL(player.webContents.getURL()).pathname));
  player.webContents.on('did-start-loading', () => { agentReady = false; });
  buildMenu(); await player.loadURL(`${gateway.origin}/listen`);
  await agent?.publish(gateway.origin); log('player-started', gateway.origin);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_event, args) => { const panel = panelFromArgs(args); if (panel) showPanel(panel); else showPlayer(); });
  app.whenReady().then(boot).catch(error => { if (!shutdownStarted) { log('startup-failed', error.message); dialog.showErrorBox('Could not open Subwave', error.message); app.quit(); } });
}
app.on('login', (event, _contents, _details, _authInfo, callback) => { event.preventDefault(); callback(); });
app.on('window-all-closed', () => app.quit());
app.on('before-quit', event => {
  if (quitting) return;
  event.preventDefault(); if (shutdownStarted) return; shutdownStarted = true;
  void (async () => {
    try {
      if (player && !player.isDestroyed() && !player.isMaximized() && !player.isFullScreen()) {
        const { width, height } = player.getBounds(); await config.save({ bounds: { width, height } }).catch(() => {});
      }
      for (const pending of agentRequests.values()) { clearTimeout(pending.timer); pending.reject(new Error('Subwave is closing.')); }
      agentRequests.clear(); agentReady = false;
      await live?.shutdown();
      await config.pending.catch(() => {}); await agent?.close(); await gateway?.close(); await local?.close();
      if (runtime) {
        const stopped = new Promise(resolve => runtime.once('exit', resolve)); runtime.kill();
        await Promise.race([stopped, new Promise(resolve => setTimeout(resolve, 1500))]);
      }
    } catch (error) { log('shutdown-error', error.message); }
    finally { quitting = true; log('player-stopped'); app.quit(); }
  })();
});
process.on('SIGTERM', () => app.quit());
process.on('SIGINT', () => app.quit());
