// Opens the newest online version, so installed copies are always up to date. Falls back to the built-in copy offline.
const{app,BrowserWindow,shell,Menu}=require('electron');const path=require('path');
const SITES=['https://harbour-100.web.app/play/','https://mifzaloppo-fly.github.io/harbour-100/play/'];
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');app.commandLine.appendSwitch('force_high_performance_gpu');app.commandLine.appendSwitch('ignore-gpu-blocklist');
if(!app.requestSingleInstanceLock())app.quit();
async function reachable(u){try{const r=await fetch(u,{signal:AbortSignal.timeout(5000),cache:'no-store'});return r.ok&&/<title>Harbour 100<\/title>/.test(await r.text())}catch{return false}}
let win;async function start(){Menu.setApplicationMenu(null);win=new BrowserWindow({width:1280,height:720,minWidth:640,minHeight:360,backgroundColor:'#26093d',title:'Harbour 100',icon:path.join(__dirname,'icon.png'),autoHideMenuBar:true,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});win.maximize();
 const own=u=>SITES.some(s=>u.startsWith(s))||u.startsWith('file:');const c=win.webContents;c.setWindowOpenHandler(({url})=>{if(/^https:\/\//.test(url))shell.openExternal(url);return{action:'deny'}});c.on('will-navigate',(e,u)=>{if(!own(u))e.preventDefault()});c.session.setPermissionRequestHandler((_,p,cb)=>cb(p==='fullscreen'));
 c.on('before-input-event',(e,i)=>{if(i.type!=='keyDown')return;if(i.key==='F11'||i.alt&&i.key==='Enter'){win.setFullScreen(!win.isFullScreen());e.preventDefault()}else if(i.key==='F5'){c.reload();e.preventDefault()}});
 let site=null;for(const s of SITES)if(await reachable(s)){site=s;break}
 try{if(!site)throw 0;await win.loadURL(site)}catch{await win.loadFile(path.join(__dirname,'game','index.html'))}}
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});app.whenReady().then(start);app.on('window-all-closed',()=>app.quit());
