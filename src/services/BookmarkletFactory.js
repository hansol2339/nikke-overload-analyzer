/**
 * @fileoverview Dynamically builds a zero-hardcoded-ID bookmarklet targeting the current deployment URL.
 */

import { BLABLALINK_CONFIG } from "../config/constants.js";

export class BookmarkletFactory {
  /**
   * Returns the normalized deployment base URL (without hash or query).
   * @param {string} [customUrl]
   * @returns {string}
   */
  static resolveTargetUrl(customUrl) {
    if (customUrl) return customUrl.split("#")[0].split("?")[0];
    return `${window.location.origin}${window.location.pathname}`;
  }

  /**
   * Generates a single-line `javascript:...` bookmarklet URI with:
   * - Foreground DOM scraping (name, level, element) BEFORE opening a new tab
   * - Blablalink API element detection + DOM element icon fallback
   * - Strict URL target account detection prioritizing `uid` over `openid`
   *   (in `?uid=<target>&openid=<viewer>` links, `uid` is the viewed account)
   * - Non-silent cache handling so account switches never reuse stale cached IDs
   * - Literal `#`-free URI safe for bookmark bar dragging
   *
   * @param {string} [targetUrl]
   * @returns {string}
   */
  static buildUri(targetUrl = BookmarkletFactory.resolveTargetUrl()) {
    const safeTarget = JSON.stringify(targetUrl);
    const defaultArea = BLABLALINK_CONFIG.DEFAULT_AREA_ID;

    const script = [
      String.raw`(async()=>{`,
      `const APP=${safeTarget},CK="__nk_overload_identity__",H={"Content-Type":"application/json","x-channel-type":"2","x-language":"ko"};`,
      String.raw`if(!/(^|\.)blablalink\.com$/i.test(location.hostname)){alert('블라블라링크(blablalink.com) 니케 도감 페이지에서 실행해 주세요.');return;}`,
      String.raw`const parseEl=v=>{if(!v)return'';const s=String(v).toLowerCase();if(/100001|fire|작열/.test(s))return'작열';if(/200001|water|수냉/.test(s))return'수냉';if(/300001|wind|풍압/.test(s))return'풍압';if(/400001|electr|전격/.test(s))return'전격';if(/500001|iron|철갑/.test(s))return'철갑';return'';};`,
      String.raw`const dc=[...document.querySelectorAll('div')].filter(e=>{const t=e.innerText||'',w=e.getBoundingClientRect().width;return t.includes('LV.')&&t.length<60&&e.querySelector('img')&&w>60&&w<250;}).map(e=>{const l=e.innerText.split('\n').map(s=>s.trim()).filter(Boolean),m=e.innerText.match(/LV\.\s*(\d+)/),ei=[...e.querySelectorAll('img')].find(i=>/element/i.test(i.alt||''))||e.querySelector('img');return{n:l.at(-1),lv:m?+m[1]:1,attr:parseEl((ei?.alt||'')+' '+(ei?.title||'')+' '+(ei?.src||'')+' '+(ei?.className||''))};}).filter((v,i,a)=>v.n&&a.findIndex(x=>x.n===v.n)===i);`,
      String.raw`if(!dc.length){alert('니케 카드가 감지되지 않았습니다.\n시프티패드 → 니케 도감(/shiftyspad/nikke-list) 화면에서 실행해 주세요.');return;}`,
      String.raw`const win=window.open('','_blank');`,
      String.raw`if(win){win.document.title='NIKKE 오버로드 수집 중...';win.document.body.innerHTML='<div style="background:rgb(15,17,26);color:rgb(229,231,235);font-family:sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;margin:0"><p>블라블라링크에서 오버로드 데이터를 수집·압축하는 중입니다...</p></div>';}`,
      String.raw`const closeWin=()=>{try{if(win&&!win.closed)win.close();}catch(_){}};`,
      String.raw`const P=(u,b)=>fetch('https://api.blablalink.com/api/game/proxy/Game/'+u,{method:'POST',headers:H,credentials:'include',body:JSON.stringify(b)}).then(r=>r.json());`,
      String.raw`const parseId=raw=>{if(!raw)return null;let s=String(raw).trim();for(let i=0;i<2;i++){try{const d=decodeURIComponent(s);if(d===s)break;s=d;}catch(_){break;}}s=s.trim();if(/^\d{8,}$/.test(s))return s;const tail=s.match(/(\d{8,})$/);if(tail&&/^\d+-\d{8,}$/.test(s))return tail[1];try{const b=s.replace(/-/g,'+').replace(/_/g,'/');const dec=atob(b.padEnd(b.length+((4-(b.length%4))%4),'='));const ms=dec.match(/\d{8,}/g);if(ms&&ms.length)return ms.at(-1);}catch(_){}return null;};`,
      String.raw`const deepId=(o,seen=new Set())=>{const out={o:null,a:null};const walk=x=>{if(!x||typeof x!=='object'||seen.has(x))return;seen.add(x);if(Array.isArray(x)){x.forEach(walk);return;}for(const[k,v]of Object.entries(x)){const lk=k.toLowerCase();if(!out.o&&(lk==='intl_open_id'||lk==='intl_openid'||lk==='openid'||lk==='open_id'||lk==='game_openid'||lk==='openuid')){const pid=parseId(v);if(pid)out.o=pid;}if(!out.a&&(lk==='nikke_area_id'||lk==='area_id'||lk==='game_area_id')&&/^\d{1,4}$/.test(String(v||'')))out.a=+v;if(v&&typeof v==='object')walk(v);}};walk(o);return out;};`,
      String.raw`const resolveId=async()=>{`,
      String.raw`let o=null,a=null,fromUrlParam=false;`,
      String.raw`const qs=new URLSearchParams(location.search),hq=location.hash.includes('?')?new URLSearchParams(location.hash.split('?')[1]):null;`,
      String.raw`const urlKeys=['uid','openuid','intl_open_id','intl_openid','openid','open_id'];`,
      String.raw`for(const k of urlKeys){const raw=qs.get(k)||hq?.get(k);if(raw){fromUrlParam=true;const pid=parseId(raw);if(pid){o=pid;break;}}}`,
      String.raw`const qa=qs.get('nikke_area_id')||qs.get('area_id')||hq?.get('nikke_area_id')||hq?.get('area_id');if(qa&&/^\d+$/.test(qa))a=+qa;`,
      String.raw`if(!o&&!fromUrlParam){for(const ep of['https://api.blablalink.com/api/ugc/direct/standalonesite/User/GetUserGamePlayerInfo','https://api.blablalink.com/api/game/proxy/Game/GetUserGamePlayerInfo','https://api.blablalink.com/api/game/proxy/Game/GetUserProfile']){try{const r=await fetch(ep,{method:'POST',headers:H,credentials:'include',body:'{}'}).then(x=>x.json());const f=deepId(r);if(f.o)o=f.o;if(f.a&&!a)a=f.a;if(o)break;}catch(_){}}}`,
      String.raw`if(!o&&!fromUrlParam){const mc=document.cookie.match(/(?:^|;\s*)(?:game_openid|intl_open_id|intl_openid|openid|openuid)=([^;]+)/i);if(mc){const pid=parseId(mc[1]);if(pid)o=pid;}const ma=document.cookie.match(/(?:^|;\s*)(?:nikke_area_id|game_area_id|area_id)=(\d+)/i);if(ma&&!a)a=+ma[1];}`,
      String.raw`if(!o&&!fromUrlParam){for(const st of[localStorage,sessionStorage]){try{for(let i=0;i<st.length;i++){const k=st.key(i);if(k===CK)continue;const raw=st.getItem(k);if(!raw||(!raw.includes('open_id')&&!raw.includes('openid')&&!raw.includes('openuid')&&!raw.includes('area_id')))continue;try{const f=deepId(JSON.parse(raw));if(f.o&&!o)o=f.o;if(f.a&&!a)a=f.a;}catch(_){}}}catch(_){}}}`,
      String.raw`if(!o){let cached='';try{const c=JSON.parse(localStorage.getItem(CK)||'null');if(!fromUrlParam&&c?.intl_open_id)cached=String(c.intl_open_id);}catch(_){}const msg=fromUrlParam?'URL의 타인 계정 ID를 해석하지 못했습니다.\n대상 프로필 URL 또는 숫자 ID(intl_open_id)를 입력하세요:':'유저 ID를 자동 감지하지 못했습니다.\n블라블라링크 프로필 URL 또는 숫자 ID(intl_open_id)를 입력하세요:';const inp=prompt(msg,cached);if(!inp)return null;for(const k of urlKeys){const m=inp.match(new RegExp('(?:^|[?&\\s])'+k+'=([^&\\s]+)','i'));if(m){o=parseId(m[1]);if(o)break;}}if(!o)o=parseId(inp)||(inp.match(/(\d{10,})/)?.[1]||null);if(!o){alert('올바른 프로필 URL 또는 숫자 ID를 찾을 수 없습니다.');return null;}const ma=inp.match(/(?:nikke_area_id|area_id)=(\d+)/i);if(ma)a=+ma[1];}`,
      `if(!a)a=${defaultArea};`,
      String.raw`if(!fromUrlParam){try{localStorage.setItem(CK,JSON.stringify({intl_open_id:o,nikke_area_id:a}));}catch(_){}}`,
      String.raw`return{intl_open_id:String(o),nikke_area_id:Number(a)};`,
      String.raw`};`,
      String.raw`try{`,
      String.raw`const B=await resolveId();if(!B){closeWin();return;}`,
      String.raw`const F=o=>Array.isArray(o)&&o[0]?.name_code?o:o&&typeof o==='object'?Object.values(o).map(F).find(Boolean):null;`,
      String.raw`const cl=F((await P('GetUserCharacters',B))?.data)||[];`,
      String.raw`if(!cl.length){closeWin();localStorage.removeItem(CK);alert('니케 목록 조회 실패 (로그인 상태 및 시프티패드 공개 설정을 확인해 주세요)');return;}`,
      String.raw`const cm={};cl.forEach(c=>cm[c.name_code]=c);`,
      String.raw`const codes=cl.map(c=>+c.name_code),ds=[],em={};`,
      String.raw`for(let i=0;i<codes.length;i+=50){const r=await P('GetUserCharacterDetails',{...B,name_codes:codes.slice(i,i+50)});if(r?.data?.character_details)ds.push(...r.data.character_details);for(const e of r?.data?.state_effects||[]){const f=e.function_details?.[0];if(f)em[e.id]={t:f.function_type,v:Math.abs(f.function_value)/100,l:f.level||0};}}`,
      String.raw`const im={};[...ds].sort((a,b)=>(b.combat||0)-(a.combat||0)).forEach((d,i)=>im[d.name_code]=dc[i]||{n:'ID_'+d.name_code,lv:d.lv||1,attr:''});`,
      String.raw`const SK=['head','torso','arm','leg'].flatMap(p=>[1,2,3].map(n=>p+'_equip_option'+n+'_id')),TM={IncElementDmg:'el',StatAtk:'at',StatAmmoLoad:'am',StatChargeTime:'cs',StatChargeDamage:'cd',StatCritical:'cr',StatCriticalDamage:'cm',StatAccuracyCircle:'hi',StatDef:'df'},rows=[];`,
      String.raw`for(const d of ds){const s={el:{c:0,v:0,l:[]},at:{c:0,v:0,l:[]},am:{c:0,v:0},cs:{c:0,v:0},cd:{c:0,v:0},cr:{c:0,v:0},cm:{c:0,v:0},hi:{c:0,v:0},df:{c:0,v:0}};let tot=0;for(const k of SK){const e=em[d[k]];if(!e)continue;tot++;const g=s[TM[e.t]];if(g){g.c++;g.v+=e.v;if(g.l)g.l.push(e.l);}}if(tot){const inf=im[d.name_code]||{n:'ID_'+d.name_code,lv:d.lv||1,attr:''},cObj=cm[d.name_code]||{},attr=parseEl(d.element_id||d.element||cObj.element_id||cObj.element)||inf.attr||'',r={n:inf.n,lv:inf.lv,eaC:s.el.c+s.at.c,eaV:+(s.el.v+s.at.v).toFixed(2),elL:s.el.l.sort((a,b)=>b-a).join('/')||'-',atL:s.at.l.sort((a,b)=>b-a).join('/')||'-'};if(attr)r.attr=attr;for(const k of Object.keys(s)){r[k+'C']=s[k].c;r[k+'V']=+s[k].v.toFixed(2);}rows.push(r);}}`,
      String.raw`const meta={openId:B.intl_open_id,areaId:B.nikke_area_id};if(dc.length!==ds.length){meta.domMismatch=true;meta.domCount=dc.length;meta.apiCount=ds.length;}`,
      String.raw`const payload={v:2,ts:Date.now(),meta,rows};`,
      String.raw`const compress=async obj=>{const b=new TextEncoder().encode(JSON.stringify(obj));const st=new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'));const arr=new Uint8Array(await new Response(st).arrayBuffer());let bin='';for(let i=0;i<arr.length;i+=0x8000)bin+=String.fromCharCode(...arr.subarray(i,i+0x8000));return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};`,
      String.raw`if(win&&!win.closed&&typeof CompressionStream!=='undefined'){const tok=await compress(payload);win.location.href=APP+String.fromCharCode(35)+'d='+tok;}else{closeWin();const txt=JSON.stringify(payload);try{await navigator.clipboard.writeText(txt);alert('팝업 차단 또는 브라우저 제약으로 클립보드에 복사했습니다 ('+rows.length+'명).\n웹앱의 데이터 가져오기 창에 붙여넣어 주세요.');}catch(_){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.download='nikke_overload_data.json';a.click();alert('클립보드 복사 권한이 만료되어 JSON 파일로 다운로드했습니다 ('+rows.length+'명).\n웹앱의 JSON 파일 선택으로 불러와 주세요.');}}`,
      String.raw`}catch(err){closeWin();alert('오류 발생: '+(err?.message||err));}`,
      String.raw`})();`,
    ].join("");

    return `javascript:${script}`;
  }
}
