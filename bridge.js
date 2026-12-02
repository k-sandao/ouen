/* 外部画面から本人限定のGASへ接続。認証情報・シートデータは公開リポジトリに含めない。 */
(function(){
 const methods=new Set(['getInitial','getCombos','calculate','getSnapshot','registrationOptions','listCards','getCard','getCardDetail','previewCard','registerCard','previewEdit','saveEdit','registerCombo']);
 const key = 'ouen-v17-api-url';

 const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbyJ-T55tykiirLNYT4vNRQOcnteNqssRiMpgkzZFEWDILn4T1mD3My-w9KyFi87WwxtVg/exec';

 let url = DEFAULT_GAS_URL;
 let frame=null,nonce='',peer=null,peerOrigin='',ready=null,sequence=0;const pending=new Map();
 function valid(v){const u=new URL(v);if(u.origin!=='https://script.google.com'||!/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u.pathname)||u.search||u.hash)throw Error('GASの /exec URL を入力してください');return u.href;}
 function close(){frame?.remove();frame=null;peer=null;peerOrigin='';ready=null;nonce='';for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('接続先が変更されました'));}pending.clear();}
 function connect(){if(peer)return Promise.resolve();if(ready)return ready;if(!url)return Promise.reject(Error('GASのURLが未設定です。接続設定から登録してください。'));if(location.protocol!=='https:')return Promise.reject(Error('HTTPSのGitHub Pagesで開いてください'));
  ready=new Promise((resolve,reject)=>{nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');const n=nonce;const u=new URL(valid(url));u.searchParams.set('bridge','1');u.searchParams.set('origin',location.origin);u.searchParams.set('nonce',n);frame=document.createElement('iframe');frame.hidden=true;frame.title='GAS通信';frame.src=u.href;document.body.append(frame);
   const onReady=e=>{if(nonce!==n||!trusted(e)||e.data.type!=='ready')return;peer=e.source;peerOrigin=e.origin;clearTimeout(timer);window.removeEventListener('message',onReady);resolve();};window.addEventListener('message',onReady);
   const timer=setTimeout(()=>{window.removeEventListener('message',onReady);if(nonce===n)close();reject(Error('GAS接続に失敗しました。従来画面で認証、許可オリジン・デプロイ・ブラウザのCookie設定を確認してください。'));},15000);
  });return ready;
 }
 function trusted(e){return /^https:\/\/[a-z0-9-]+\.googleusercontent\.com$/i.test(e.origin)&&e.data?.channel==='ouen17'&&e.data.nonce===nonce&&!!e.source;}
 window.addEventListener('message',e=>{if(!trusted(e)||e.source!==peer||e.origin!==peerOrigin)return;const m=e.data;if(m.type!=='result'&&m.type!=='error')return;const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);m.type==='result'?p.resolve(m.value):p.reject(Error(m.error));});
 async function call(method,args){if(!methods.has(method))throw Error('未対応の処理');await connect();return new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>{pending.delete(id);reject(Error('通信がタイムアウトしました。書き込みの場合は再試行前にシートを確認してください。'));},180000);pending.set(id,{resolve,reject,timer});peer.postMessage({channel:'ouen17',nonce,type:'call',id,method,args},peerOrigin);});}
 function runner(success=()=>{},failure=console.error){return new Proxy({}, {get(_,name){if(name==='withSuccessHandler')return fn=>runner(fn,failure);if(name==='withFailureHandler')return fn=>runner(success,fn);if(methods.has(name))return (...args)=>{call(name,args).then(success,failure);};}});}
 window.google={script:{get run(){return runner();}}};window.ouenApi={url:()=>url,configured:()=>!!url,configure:v=>{const next=valid(v);close();url=next;try{localStorage.setItem(key,url);}catch(_){} }};
})();
