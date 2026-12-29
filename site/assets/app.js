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
function sentences(t){return (t.match(/[^.!?]+[.!?]+["')\]]*|\S[^.!?]*$/g)||[]).map(s=>s.trim()).filter(s=>s.split(/\s+/).length>=3);}
function scoreSentence(s,avgLen){const low=s.toLowerCase(),words=s.split(/\s+/);let pts=0;const notes=[];
 const hits=CLICHE.filter(c=>low.includes(c));if(hits.length){pts+=Math.min(45,hits.length*18);notes.push("Stock phrasing: "+hits.slice(0,3).join(", "));}
 if(Math.abs(words.length-avgLen)<=3&&words.length>=14){pts+=15;notes.push("Sentence length close to the draft average");}
 if(!/\d/.test(s)&&!/\b[A-Z][a-z]{2,}\b/.test(s.slice(1))){pts+=15;notes.push("No specific names, numbers, or examples");}
 if(words.length>32){pts+=12;notes.push("Long, evenly-paced sentence");}
 if(/^(the|this|these|it|in|by|with)\b/i.test(s))pts+=6;
 if(/\b(i|we|my|our)\b/i.test(s)){pts-=12;notes.push("First-person voice present");}
 if(/\d/.test(s)){pts-=10;notes.push("Concrete detail present");}
 return{score:Math.max(0,Math.min(100,pts+18)),notes};}
function band(v){return v<35?["Low","Few machine-like signals. The voice reads specific and varied."]:v<62?["Mixed","Some stock phrasing and even pacing. A light edit usually helps."]:["High","Many stock phrases and uniform pacing. Consider revising the flagged sentences in your own words."];}
function analyze(text){const ss=sentences(text);const avg=ss.reduce((a,s)=>a+s.split(/\s+/).length,0)/Math.max(1,ss.length);
 const rows=ss.map(s=>({s,...scoreSentence(s,avg)}));
 const overall=Math.round(rows.reduce((a,r)=>a+r.score,0)/Math.max(1,rows.length));return{rows,overall};}
function esc(t){return t.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}

// share a result summary (band only, never draft text)
async function shareResult(text,btn){const data={title:"DraftLens result",text,url:"https://bypassai.online/"};try{if(navigator.share){await navigator.share(data);}else{await navigator.clipboard.writeText(text+" https://bypassai.online/");if(btn)btn.textContent="Copied — paste to share";}}catch(e){}}
function wireSubscribe(){const f=$("#subscribeForm");if(!f)return;f.addEventListener("submit",async ev=>{ev.preventDefault();const m=$("#subscribeMsg");m.textContent="Saving…";try{const r=await fetch("/api/subscribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:$("#subscribeEmail").value,website:$("#subscribeWebsite").value,source:"home"})});const d=await r.json();m.textContent=r.ok?(d.already?"You are already on the list.":"Saved — we will email you when planned features launch."):(d.error||"Could not save. Please try again.");if(r.ok)f.reset();}catch(e){m.textContent="Network error — please try again.";}});}
let lastCheck=null;
function renderCheck(text,target){const{rows,overall}=analyze(text);lastCheck={text,overall,rows};const[b,desc]=band(overall);
 const lo=Math.max(0,overall-12),hi=Math.min(100,overall+12);
 target.innerHTML=`<div class="result-head"><div><span class="band band-${b.toLowerCase()}">${b} machine-like signals</span>
 <p>${desc}</p><p class="muted">Estimated range ${lo}–${hi} on our own signal scale. This is an editing estimate, not a verdict and not any institution's score.</p></div></div>
 <div class="annotated">${rows.map((r,i)=>`<span class="sent s${r.score<35?0:r.score<62?1:2}" data-i="${i}" title="${esc(r.notes.join("; ")||"No strong signals")}">${esc(r.s)}</span>`).join(" ")}</div>
 <ol class="notes">${rows.map((r,i)=>r.notes.length?`<li><button class="loc" data-i="${i}">Sentence ${i+1}</button> ${esc(r.notes.join("; "))}</li>`:"").join("")}</ol>
 <p class="muted">Next step: polish the flagged sentences, then check again to compare. <a href="/ai-score-meaning/">What scores mean</a> · <a href="/ai-detection-false-positive/">Why good writing gets flagged</a></p>
 <p><button class="btn share" id="shareCheck" type="button">Share result</button> <span class="muted">Shares the band only — never your draft text.</span></p>`;
 const sc=target.querySelector("#shareCheck");if(sc)sc.onclick=()=>shareResult(`My draft pre-check: ${b} machine-like signals (estimated range ${lo}–${hi} on DraftLens' own scale). An editing estimate, not any institution's score.`,sc);
 target.querySelectorAll(".loc").forEach(btn=>btn.onclick=()=>{const el=target.querySelector(`.sent[data-i="${btn.dataset.i}"]`);el.scrollIntoView({behavior:"smooth",block:"center"});el.classList.add("flash");setTimeout(()=>el.classList.remove("flash"),1600);});
 return overall;}
function words(t){return t.trim()?t.trim().split(/\s+/).length:0;}
function wireTool(){const checkBtn=$("#checkBtn"),polishBtn=$("#polishBtn");if(!checkBtn)return;
 const input=$("#draft"),out=$("#output"),status=$("#status");
 const count=()=>{$("#wc").textContent=words(input.value)+" words";};input.addEventListener("input",count);count();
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
   const after=analyze(d.result).overall;const[bb]=band(before),[ab]=band(after);
   out.innerHTML=`<h3>Polished draft</h3><div class="polished">${esc(d.result).replace(/\n+/g,"</p><p>")}</div>
   <div class="compare"><div><span>Before</span><strong>${bb}</strong><small>signal band</small></div><div class="arrow">→</div>
   <div><span>After</span><strong>${ab}</strong><small>signal band</small></div></div>
   <p class="muted">Band change is our editing estimate only. Read it aloud and make it yours before submitting — your own examples and phrasing matter more than any score.</p>
   <button class="btn" id="usePolished">Use polished text &amp; re-check</button> <button class="btn share" id="copyPolished">Copy</button> <button class="btn share" id="sharePolish" type="button">Share result</button> <span class="muted">Shares the bands only — never your text.</span>`;
   $("#usePolished").onclick=()=>{input.value=d.result;count();renderCheck(d.result,out);};
   $("#copyPolished").onclick=()=>navigator.clipboard.writeText(d.result);
   $("#sharePolish").onclick=e=>shareResult(`DraftLens polish: ${bb} → ${ab} machine-like signal band. An editing estimate, not any institution's score.`,e.currentTarget);
   status.textContent=isPro()?`Done. Words this month: ${acct.words_used} / ${acct.words_allowance}.`
     :`Done. ${typeof d.remaining==="number"?d.remaining:5-committed.polish} free polishes left this month.`;
  }catch(e){status.textContent=e.message+" Please try again shortly.";}
  polishBtn.disabled=false;out.scrollIntoView({behavior:"smooth"});};}
document.addEventListener("DOMContentLoaded",()=>{authUI();wireTool();wireCheckout();wireSubscribe();});
