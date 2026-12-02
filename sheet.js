// Public read-only data source. No GAS calls for viewing.
window.OuenSheet=(()=>{
const STATS = ['体力','攻撃','回復'];
const COLORS = ['全色','赤','青','緑','黄','紫'];

const TYPES = {'バランス':'バランス','体力':'たいりょく','攻撃':'こうげき','回復':'かいふく'};
const PATTERNS = [
 ['お手伝い','A1',['体力','攻撃','回復'],['ステ+40n','色盾','お手伝い','色盾','不利色盾','ステ+50n']],
 ['お手伝い','A2',['バランス'],['不利色盾','ステ+40n','お手伝い','ステ+40n','不利色盾','ステ+50n']],
 ['SP特攻（仮）','B',['体力','攻撃','回復'],['ステ+40n','色盾','不利色盾','色盾','不利色盾','ステ+50n']],
 ['SP特攻2（仮）','C1',['体力','攻撃','回復'],['ステ+50n','色盾','不利色盾','色盾','不利色盾','ステ+50n']],
 ['SP特攻2（仮）','C2',['バランス'],['不利色盾','ステ+50n','不利色盾','ステ+50n','不利色盾','ステ+50n']],
 ['副属性＆オールスター','D',Object.keys(TYPES),['不利色盾','ステ+50n','自色盾','状態盾','有利色盾','ステ+50n']],
 ['フェス','E',Object.keys(TYPES),['状態盾','ステ+50n','不利色盾','ステ+50n','状態盾','ステ+50n']],
 ['フルパワー','F',Object.keys(TYPES),['状態盾','ステ+50n','耐久色盾','ステ+50n','状態盾','ステ+60n']],
 ['特訓非対応','-',Object.keys(TYPES),[]],['★4以下','z',Object.keys(TYPES),[]]
];
function col_(s){return [...s].reduce((n,x)=>n*26+x.charCodeAt(0)-64,0);}

function rarityPresent_(r,c,n){return String(r[c-1]).trim()===('★'+n)||r.slice(c,c+3).every(v=>v!==''&&v!==null&&Number.isFinite(Number(v)));}

function parseCardRow_(key,l,v,lookup){
 const a=c=>v[c-1],str=c=>String(a(c)==null?'':a(c));
 const stats={},lv={};for(let n=7;n>=1;n--){if(rarityPresent_(v,l.max[n],n)){stats[n]=[1,2,3].map(i=>a(l.max[n]+i));lv[n]=[1,2,3].map(i=>a(l.lv[n]+i));}}
 if(!Object.keys(stats).length)throw Error('カードのレアリティが確認できません');
 const id=str(l.id),pattern=id.replace(/^(A1|B|C1)[体攻回]$/,'$1');
 const d={name:key.name,series:str(l.series),type:key.type,color:COLORS[Number(a(l.color))],sub:COLORS[Number(a(col_('AS')))||0],sub6:COLORS[Number(a(col_('AT')))||0],stats,lv,pattern,sp:str(l.sp),combos:Array.from({length:8},(_,i)=>str(l.combo+i)).filter(Boolean),aliases:Array.from({length:5},(_,i)=>str(l.alias+i)).filter(Boolean)};
 const highest=Math.max(...Object.keys(stats).map(Number));
 const comparisons=Object.keys(stats).map(Number).sort((a,b)=>b-a).map(n=>{const b=lookup.find(r=>r[0]==='★'+n+id);return {star:n,base:stats[n],max:n===highest?[a(col_('AJ')),a(col_('AK')),a(col_('AL'))]:null,estimated:b&&stats[n].every(x=>typeof x==='number')?stats[n].map((x,i)=>x+Number(b[i+1])):null};});
 return {d,id,comparisons};
}

function detailFromRow_(x,master,coefs){
 const v=x.v,at=c=>v[col_(c)-1];
 const combos=[...new Set(x.d.combos)].map(name=>{
  const index=master.findIndex(r=>String(r[0]).trim()===name);
  const row=index>=0?master[index]:null;
  const label=row?String(row[5]||''):'';
  const effect=label.match(/(体力|攻撃|回復)\s*([0-9]+(?:\.[0-9]+)?)\s*[%％]/);
  const declared=row?String(row[2]).trim():'';
  const stat=STATS.includes(declared)?declared:effect?effect[1]:'';
  const multiplier=row&&typeof row[4]==='number'&&Number.isFinite(row[4])&&row[4]>0?row[4]:effect&&effect[1]===stat?1+Number(effect[2])/100:null;
  return {name,priority:index>=0?index+1:null,stat,multiplier};
 });
 const highest=Math.max(...Object.keys(x.d.stats).map(Number)),variants=[];
 function add(star,kind,base){if(base.some(n=>typeof n==='number'&&n>0))variants.push({star,kind,base:base.map(n=>typeof n==='number'&&n>=0?n:null)});}
 add(highest,'通常（最大）',['AJ','AK','AL'].map(at));
 if(highest!==6&&x.d.stats[6])add(6,'通常（最大）',['DA','DB','DC'].map(at));
 if(x.d.sp){const spStar=Number(String(at('AN')).replace('★',''))||highest;add(spStar,'SP（シート計算値）',['AO','AP','AQ'].map(at));}
 const rest={5:'DD',4:'DG',3:'DJ',2:'DM',1:'DP'};
 for(const [n,c] of Object.entries(rest))if(Number(n)!==highest&&x.d.stats[n])add(Number(n),'通常（最大）',v.slice(col_(c)-1,col_(c)+2));
 return {card:{name:x.d.name,series:x.d.series,type:x.d.type,color:x.d.color,sub:x.d.sub,sub6:x.d.sub6},variants,combos,...coefs};
}


const ID='1nAPxl9VPZCzCrhBHlj96AwdntjeX_UlKx_W56-5ZQPc';
// Google Visualization returns calculated values, not formulas.
const SUPPORT={'体力':0.018,'攻撃':0.018,'回復':0.0024};
let seq=0;
function read(sheet,range,query=''){
 return new Promise((resolve,reject)=>{
  const callback='__ouenSheet'+Date.now()+'_'+(++seq),tag=document.createElement('script');
  const u=new URL('https://docs.google.com/spreadsheets/d/'+ID+'/gviz/tq');
  u.searchParams.set('sheet',sheet);u.searchParams.set('range',range);u.searchParams.set('headers','0');
  u.searchParams.set('tqx','out:json;responseHandler:'+callback);u.searchParams.set('_',String(Date.now()));if(query)u.searchParams.set('tq',query);
  let done=false;const finish=(err,v)=>{if(done)return;done=true;clearTimeout(timer);tag.remove();delete window[callback];err?reject(err):resolve(v);};
  const timer=setTimeout(()=>finish(Error(sheet+'：取得タイムアウト。共有設定を確認してください。')),45000);
  window[callback]=r=>{try{if(r.status!=='ok'||!r.table)throw Error(sheet+'：'+(r.errors?.[0]?.detailed_message||r.errors?.[0]?.message||'データ取得失敗'));const width=r.table.cols.length;finish(null,r.table.rows.map(row=>Array.from({length:width},(_,i)=>row.c?.[i]?.v??'')));}catch(e){finish(e);}};
  tag.onerror=()=>finish(Error(sheet+'：読み込み失敗。リンクを知っている全員・閲覧者に設定してください。'));tag.src=u.href;document.head.append(tag);
 });
}
const layout={name:2,series:1,max:{7:3,6:7,5:11,4:15,3:19,2:23,1:27},lv:{7:50,6:54,5:58,4:62,3:66,2:70,1:74},id:col_('AH'),sp:col_('AM'),combo:col_('CD'),alias:col_('CO'),color:col_('DW'),type:col_('DX'),missing:col_('AR')};
const num=v=>typeof v==='number'?v:typeof v==='string'&&v.trim()!==''&&/^[-+]?\d+(?:\.\d+)?$/.test(v.trim())?Number(v):v;
function normalize(v){const a=Array.from({length:col_('DY')},(_,i)=>v[i]??'');const numeric=['AJ','AK','AL','AO','AP','AQ','AS','AT','DW','DA','DB','DC','DD','DE','DF','DG','DH','DI','DJ','DK','DL','DM','DN','DO','DP','DQ','DR'];for(const c of numeric)a[col_(c)-1]=num(a[col_(c)-1]);for(const c of [...Object.values(layout.max),...Object.values(layout.lv)])for(let i=1;i<=3;i++)a[c+i-1]=num(a[c+i-1]);const m=layout.missing-1;if(typeof a[m]==='string'&&/^(true|false)$/i.test(a[m]))a[m]=a[m].toLowerCase()==='true';return a;}
async function snapshot(){
 const types=Object.keys(TYPES);
 const [master0,lookup,hiddenRows,updateRows,...groups]=await Promise.all([read('応援','K13:P90'),read('検索','W10:Z84'),read('応援','H1:H2'),read('更新履歴','A3:A3'),...types.map(t=>read(t+'タイプ','A6:DY','select * where B is not null'))]);
 const master=master0.map(r=>[r[0],r[1],r[2],r[3],num(r[4]),r[5]]);const masterData=master.map((r,i)=>({name:String(r[0]||'').trim(),priority:i+1,stat:String(r[2]||''),multiplier:typeof r[4]==='number'?r[4]:null,label:String(r[5]||'')})).filter(r=>r.name);
 if(!masterData.length)throw Error('コンビ一覧が空です');
 const coefs={coefficients:{...SUPPORT},coefficientSources:Object.fromEntries(STATS.map(s=>[s,'設定係数（直接取得では数式参照不可）']))};
 const cards=[],names=new Set(masterData.map(r=>r.name));
 groups.forEach((rows,ti)=>{let series='';const t=types[ti],l=layout;rows.forEach((raw,i)=>{const v=normalize(raw),name=String(v[l.name-1]||'').trim();if(v[l.series-1])series=String(v[l.series-1]);if(name==='成長値'){series='';return;}if(!name||!Object.keys(l.max).some(n=>rarityPresent_(v,l.max[n],n)))return;
 // row is a local identifier only; real sheet row is always fetched from GAS for edits.
 const key={type:t,row:i+6,name:String(v[l.name-1]),series:String(v[l.series-1]||''),searchSeries:series,aliases:v.slice(l.alias-1,l.alias+4).filter(Boolean).map(String)};
 const x={...parseCardRow_(key,l,v,lookup),v};x.d.combos.forEach(n=>names.add(n));const at=c=>v[col_(c)-1];cards.push({key,comparison:{card:x.d,id:x.id,comparisons:x.comparisons},detail:detailFromRow_(x,master,coefs),rank:{normal:['AJ','AK','AL'].map(at),six:['DA','DB','DC'].map(at),sp:['AO','AP','AQ'].map(at),rarity:at('AI'),sixRarity:at('G'),joined:at('DV'),color:at('DW'),missing:at('AR'),aux:at('DY'),combos:v.slice(l.combo-1,l.combo+7)}});
 });});
 if(!cards.length||!cards.some(c=>c.rank.missing===false))throw Error('カードまたは未記入フラグが正常に取得できません');
 const yes=v=>v===true||String(v).toLowerCase()==='true';return {schema:16,source:'direct-sheet',version:'18.0',at:Date.now(),cards,master:masterData,coefs,hidden:[yes(hiddenRows[0]?.[0]),yes(hiddenRows[1]?.[0])],updating:yes(updateRows[0]?.[0]),registration:{patterns:PATTERNS.map(p=>[({C1:'コスト52',C2:'コスト52',D:'コスト54'})[p[1]]||p[0],...p.slice(1)]),combos:[...names].sort((a,b)=>a.localeCompare(b,'ja')),targets:{}}};
}
return {snapshot,ID};})();
