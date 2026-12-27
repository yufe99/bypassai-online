const API="https://bypass-ai-api.yufe99.workers.dev";
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
// session from OAuth redirect
(()=>{const q=new URLSearchParams(location.search);const s=q.get("session")||q.get("token");if(s){localStorage.setItem("dl_session",s);history.replaceState({},"",location.pathname);}})();
let acct=null; // entitlement from /api/pay/account (plan/tier/words)
async function loadAccount(){const s=localStorage.getItem("dl_session");if(!s)return null;
 try{const r=await fetch(`/api/pay/account?token=${encodeURIComponent(s)}`);if(r.ok)acct=await r.json();}catch(e){}
 return acct;}
const isPro=()=>acct&&acct.plan==="pro";
async function authUI(){const el=$("#auth");if(!el)return;const s=localStorage.getItem("dl_session");
 if(!s){el.innerHTML=`<a class="btn ghost" href="${API}/auth/google/login">Sign in</a>`;return;}
 try{const r=await fetch(`${API}/auth/me?token=${encodeURIComponent(s)}`);const d=await r.json();
  if(d.authenticated){const u=d.user||{};const usage=usageState();await loadAccount();
   const planName=acct?acct.plan_name:"Free";
   const expiryTxt=acct&&acct.pro_until_iso?` (until ${acct.pro_until_iso.slice(0,10)})`:"";
   const usageTxt=isPro()
     ?`<span>Words this month: ${(acct.words_used||0).toLocaleString()} / ${(acct.words_allowance||0).toLocaleString()}</span>`
     :`<span>Checks this month: ${usage.check||0} / 5</span><span>Polishes this month: ${usage.polish||0} / 5</span>`;
   el.innerHTML=`<button class="avatar" id="avatarBtn" title="Account">${esc((u.name||u.email||"?")[0].toUpperCase())}</button>
   <div class="panel" id="acctPanel" hidden><strong>${esc(u.name||"")}</strong><span>${esc(u.email||"")}</span>
   <span>Plan: ${esc(planName)}${expiryTxt}</span>${usageTxt}
   ${isPro()?'':'<a href="/pricing/">Upgrade to Pro</a>'}<button id="logout">Sign out</button></div>`;
   $("#avatarBtn").onclick=()=>{const p=$("#acctPanel");p.hidden=!p.hidden;};
   $("#logout").onclick=()=>{localStorage.removeItem("dl_session");location.reload();};return;}
 }catch(e){}
 el.innerHTML=`<a class="btn ghost" href="${API}/auth/google/login">Sign in</a>`;}
// ---- checkout / owner setup / return reconcile ----
function wireCheckout(){const q=new URLSearchParams(location.search);const s=localStorage.getItem("dl_session");
 const note=(msg)=>{let n=$("#payNote");if(!n){n=document.createElement("p");n.id="payNote";n.className="notice";const m=document.querySelector("main");if(m)m.prepend(n);}n.textContent=msg;};
 if(q.get("admin_setup")==="1"&&s){note("Running owner store setup…");
  fetch(`/api/waffo/admin-setup?token=${encodeURIComponent(s)}${q.get("storeId")?`&storeId=${encodeURIComponent(q.get("storeId"))}`:""}`)
   .then(r=>r.json()).then(d=>note("Setup result: "+JSON.stringify(d).slice(0,600)))
   .catch(e=>note("Setup failed: "+e.message));}
 if(q.get("waffo_success")==="1"&&s){note("Thanks — confirming your plan…");
  fetch("/api/pay/reconcile",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:s})})
   .then(r=>r.json()).then(async d=>{await loadAccount();authUI();
     note(isPro()?`Pro is active (${acct.plan_name}, until ${(acct.pro_until_iso||"").slice(0,10)}). Words this month: ${acct.words_used} / ${acct.words_allowance}.`
       :"Payment received; your plan will appear here within a minute. Refresh if it does not.");})
   .catch(()=>note("Payment received; refresh in a minute to see your plan."));}
 $$(".checkout-btn").forEach(btn=>btn.onclick=async()=>{
  if(!s){location.href=`${API}/auth/google/login`;return;}
  btn.disabled=true;const old=btn.textContent;btn.textContent="Opening checkout…";
  try{const r=await fetch("/api/waffo/checkout",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({plan:btn.dataset.plan,token:s})});const d=await r.json();
   if(r.ok&&d.checkout_url){location.href=d.checkout_url;return;}
   note("Checkout could not start. Please try again in a moment, or email hello@bypassai.online if it keeps failing.");
  }catch(e){note("Checkout could not start. Please try again shortly.");}
  btn.disabled=false;btn.textContent=old;});}
// monthly free counters (5/month, aligned with pricing page)
function usageState(){const now=new Date(),key=now.getFullYear()+"-"+now.getMonth();
 let u=JSON.parse(localStorage.getItem("dl_usage")||"{}");if(u.month!==key)u={month:key,check:0,polish:0};return u;}
function usage(kind,limit){const u=usageState();
 if(u[kind]>=limit)return{ok:false,u};u[kind]++;localStorage.setItem("dl_usage",JSON.stringify(u));return{ok:true,u};}
// peek without deducting; commit only after a successful polish
function usagePeek(kind,limit){const u=usageState();return{ok:u[kind]<limit,u};}
function usageCommit(kind){const u=usageState();u[kind]++;localStorage.setItem("dl_usage",JSON.stringify(u));return u;}
// ---- heuristic pre-check: signals, not a verdict ----
const CLICHE=["delve","furthermore","moreover","additionally","in conclusion","it is important to note","plays a crucial role","rapidly evolving","cutting-edge","landscape","testament","comprehensive","intricate","showcases","multifaceted","leverage","utilize","in today's","when it comes to","a wide range of","not only","but also","overall,","ultimately,","significantly","various","numerous","essential","vital","foster","enhance","robust","seamless","pivotal","realm","tapestry","underscore","highlight the importance"];
// Real, editable example draft — a sample, never a pre-baked result.
const EXAMPLE_DRAFT=`Urban tree cover plays a crucial role in cooling city streets. In a 2021 review of 42 cities, canopy above 30% lowered peak summer surface temperature by about 3 °C (Smith, 2021). Furthermore, a wide range of studies show measurable benefits for public health. This matters most in neighbourhoods where air conditioning is scarce.`;
function exampleDraft(){const tpl=document.getElementById("exampleDraft")||document.querySelector("[data-example-draft]");
 if(tpl){const t=(tpl.content?tpl.content.textContent:tpl.textContent||"").trim();if(t)return t;}
 const el=document.getElementById("draft");const attr=el?el.getAttribute("data-example"):null;
 return attr&&attr.trim()?attr.trim():EXAMPLE_DRAFT;}
function sentences(t){return (t.match(/[^.!?]+[.!?]+["')\]]*|\S[^.!?]*$/g)||[]).map(s=>s.trim()).filter(s=>s.split(/\s+/).length>=3);}
function scoreSentence(s,avgLen){const low=s.toLowerCase(),words=s.split(/\s+/);let pts=0;const notes=[],flags=[];
 const hits=CLICHE.filter(c=>low.includes(c));if(hits.length){pts+=Math.min(45,hits.length*18);flags.push("template");notes.push("Template-like phrasing: "+hits.slice(0,3).join(", "));}
 if(Math.abs(words.length-avgLen)<=3&&words.length>=14){pts+=15;flags.push("length");notes.push("Sentence length close to the draft average");}
 if(!/\d/.test(s)&&!/\b[A-Z][a-z]{2,}\b/.test(s.slice(1))){pts+=15;flags.push("no-specifics");notes.push("No specific names, numbers, or examples");}
 if(words.length>32){pts+=12;flags.push("long");notes.push("Long, evenly-paced sentence");}
 if(/^(the|this|these|it|in|by|with)\b/i.test(s))pts+=6;
 if(/\b(i|we|my|our)\b/i.test(s)){pts-=12;flags.push("first-person");notes.push("First-person voice present");}
 if(/\d/.test(s)){pts-=10;flags.push("detail");notes.push("Concrete detail present");}
 return{score:Math.max(0,Math.min(100,pts+18)),notes,flags};}
function band(v){return v<35?["Low","Few machine-like signals. The voice reads specific and varied.","low"]:v<62?["Mixed","Some stock phrasing and even pacing. A light edit usually helps.","mixed"]:["High","Many stock phrases and uniform pacing. Consider revising the flagged sentences in your own words.","high"];}
function analyze(text){const ss=sentences(text);const avg=ss.reduce((a,s)=>a+s.split(/\s+/).length,0)/Math.max(1,ss.length);
 const rows=ss.map(s=>({s,...scoreSentence(s,avg)}));
 const overall=Math.round(rows.reduce((a,r)=>a+r.score,0)/Math.max(1,rows.length));return{rows,overall};}
function esc(t){return t.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
// citations / numbers the polish must return byte-identical (mirrors functions/api/polish.js)
function protectedTokens(text){const toks=new Set();
 for(const m of text.matchAll(/\[[^\]]{1,80}\]|\([^)]*\d{4}[^)]*\)/g))toks.add(m[0]);
 for(const m of text.matchAll(/\b\d+(?:[.,]\d+)?%?\b/g))toks.add(m[0]);
 return [...toks];}
function escapeRe(s){return s.replace(/[.*+?^${}()|[\]\\]/g,"\\function esc(t){return t.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}");}
function highlightProtected(text,toks){if(!toks||!toks.length)return esc(text);
 const set=new Set(toks);const re=new RegExp("("+[...toks].sort((a,b)=>b.length-a.length).map(escapeRe).join("|")+")","g");
 return text.split(re).map(p=>set.has(p)?`<mark class="prot">${esc(p)}</mark>`:esc(p)).join("");}
function paras(text,toks){return text.split(/\n{2,}/).map(p=>`<p>${highlightProtected(p,toks)}</p>`).join("");}
let lastCheck=null;
function renderCheck(text,target){const{rows,overall}=analyze(text);lastCheck={text,overall,rows};const[b,desc,bk]=band(overall);
 const lo=Math.max(0,overall-12),hi=Math.min(100,overall+12);
 target.dataset.band=bk;target.dataset.score=String(overall);
 target.innerHTML=`<div class="result-head" data-band="${bk}"><div><span class="band band-${bk}" data-band="${bk}">${b} machine-like signals</span>
 <p>${desc}</p><p class="muted">Estimated range ${lo}–${hi} on our own signal scale. This is an editing estimate, not a verdict and not any institution's score.</p></div></div>
 <div class="annotated" data-count="${rows.length}">${rows.map((r,i)=>`<span class="sent s${r.score<35?0:r.score<62?1:2}" data-i="${i}" data-band="${r.score<35?"low":r.score<62?"mixed":"high"}" data-score="${r.score}" data-signals="${r.flags.join(" ")}" title="${esc(r.notes.join("; ")||"No strong signals")}">${esc(r.s)}</span>`).join(" ")}</div>
 <ol class="notes">${rows.map((r,i)=>r.notes.length?`<li data-i="${i}" data-signals="${r.flags.join(" ")}"><button class="loc" data-i="${i}">Sentence ${i+1}</button> ${esc(r.notes.join("; "))}</li>`:"").join("")}</ol>
 <p class="muted">Next step: polish the flagged sentences, then check again to compare. <a href="/ai-score-meaning/">What scores mean</a> · <a href="/ai-detection-false-positive/">Why good writing gets flagged</a></p>`;
 target.querySelectorAll(".loc").forEach(btn=>btn.onclick=()=>{const el=target.querySelector(`.sent[data-i="${btn.dataset.i}"]`);el.scrollIntoView({behavior:"smooth",block:"center"});el.classList.add("flash");setTimeout(()=>el.classList.remove("flash"),1600);});
 return overall;}
function words(t){return t.trim()?t.trim().split(/\s+/).length:0;}
function wireTool(){const checkBtn=$("#checkBtn"),polishBtn=$("#polishBtn");if(!checkBtn)return;
 const input=$("#draft"),out=$("#output"),status=$("#status");
 const count=()=>{$("#wc").textContent=words(input.value)+" words";};input.addEventListener("input",count);
 if(!input.value.trim())input.value=exampleDraft();
 const loadEx=$("#loadExample");if(loadEx)loadEx.onclick=()=>{input.value=exampleDraft();count();input.focus();};
 count();
 $$(".tab").forEach(t=>t.onclick=()=>{$$(".tab").forEach(x=>x.classList.toggle("on",x===t));
  $("#toneRow").hidden=t.dataset.tab!=="polish";checkBtn.hidden=t.dataset.tab!=="check";polishBtn.hidden=t.dataset.tab!=="polish";});
 checkBtn.onclick=async()=>{const t=input.value.trim();const w=words(t);if(w<25){status.textContent="Paste at least 25 words for a useful read.";return;}
  await loadAccount();
  const maxCheck=isPro()?(acct.max_check_words||5000):500;
  if(w>maxCheck){status.textContent=isPro()?`Checks cover up to ${maxCheck} words per document.`:"Free checks cover up to 500 words. Pro raises the limit.";return;}
  if(isPro()){ // count words server-side against the monthly allowance
   try{const r=await fetch("/api/words/consume",{method:"POST",headers:{"Content-Type":"application/json"},
     body:JSON.stringify({words:w,kind:"check",token:localStorage.getItem("dl_session")})});const d=await r.json();
    if(!r.ok){status.innerHTML=esc(d.hint||d.error||"Word allowance reached.")+' <a href="/pricing/">See plans</a>';return;}
    acct.words_used=d.words_used;
   }catch(e){/* allowance check unavailable; do not block the read */}
   status.textContent="Reading your draft…";renderCheck(t,out);
   status.textContent=`Done. Words this month: ${acct.words_used} / ${acct.words_allowance}.`;out.scrollIntoView({behavior:"smooth"});return;}
  const u=usage("check",5);if(!u.ok){status.innerHTML='Free monthly checks used up. <a href="/pricing/">See Pro</a>';return;}
  status.textContent="Reading your draft…";renderCheck(t,out);status.textContent=`Done. ${5-u.u.check} free checks left this month.`;out.scrollIntoView({behavior:"smooth"});};
 polishBtn.onclick=async()=>{const t=input.value.trim();if(words(t)<10){status.textContent="Paste a paragraph to polish.";return;}
  await loadAccount();
  const maxPolish=isPro()?(acct.max_polish_words||2000):300;
  if(words(t)>maxPolish){status.textContent=isPro()?`Polish covers up to ${maxPolish} words per document. Split longer drafts.`:"Free polish covers up to 300 words. Pro raises the limit.";return;}
  const u=usagePeek("polish",5);if(!isPro()&&!u.ok){status.innerHTML='Free monthly polishes used up. <a href="/pricing/">See Pro</a>';return;}
  const before=analyze(t).overall;status.textContent="Polishing for clarity and voice…";polishBtn.disabled=true;
  try{const r=await fetch("/api/polish",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({text:t,mode:$("#tone").value,token:localStorage.getItem("dl_session")||undefined})});const d=await r.json();
   if(!r.ok)throw new Error(d.error||"Polish service unavailable");
   const committed=isPro()?null:usageCommit("polish");
   if(isPro()&&typeof d.words_used==="number")acct.words_used=d.words_used;
   const after=analyze(d.result).overall;const[bb,,bbk]=band(before),[ab,,abk]=band(after);
   const srcProtect=protectedTokens(t),missing=srcProtect.filter(x=>!d.result.includes(x)),kept=srcProtect.length-missing.length;
   const toneSel=$("#tone"),toneName=toneSel&&toneSel.options[toneSel.selectedIndex]?toneSel.options[toneSel.selectedIndex].textContent:"Natural";
   const protLine=srcProtect.length?(missing.length?`${kept} of ${srcProtect.length} citations and numbers came back verbatim. Check before you submit: ${esc(missing.join(", "))}.`:`Citations and numbers kept verbatim: ${kept} of ${srcProtect.length}.`):`No citations or numbers in this draft to protect.`;
   out.innerHTML=`<h3>Polished draft</h3><p class="muted" data-tone="${esc(String(d.tone||""))}">Tone: ${esc(toneName)}. Citations, numbers and technical terms stay exactly as written.</p><div class="polished" data-band="${abk}">${paras(d.result,srcProtect)}</div>
   <div class="compare" data-before="${bbk}" data-after="${abk}" data-before-score="${before}" data-after-score="${after}"><div><span>Before</span><strong>${bb}</strong><small>signal band</small></div><div class="arrow">→</div>
   <div><span>After</span><strong>${ab}</strong><small>signal band</small></div></div>
   <p class="muted" data-protection="${missing.length?"changed":"kept"}">${protLine}</p>
   <p class="muted">Band change is our editing estimate only. Read it aloud and make it yours before submitting — your own examples and phrasing matter more than any score.</p>
   <button class="btn" id="usePolished">Use polished text &amp; re-check</button> <button class="btn ghost" id="copyPolished">Copy</button>`;
   $("#usePolished").onclick=()=>{input.value=d.result;count();renderCheck(d.result,out);};
   $("#copyPolished").onclick=()=>navigator.clipboard.writeText(d.result);
   status.textContent=isPro()?`Done. Words this month: ${acct.words_used} / ${acct.words_allowance}.`
     :`Done. ${typeof d.remaining==="number"?d.remaining:5-committed.polish} free polishes left this month.`;
  }catch(e){status.textContent=e.message+" Please try again shortly.";}
  polishBtn.disabled=false;out.scrollIntoView({behavior:"smooth"});};}
document.addEventListener("DOMContentLoaded",()=>{authUI();wireTool();wireCheckout();});
