#!/usr/bin/env python3
import os, json, hashlib, shutil
ROOT=os.path.join(os.path.dirname(__file__),"site")
def _ver(name):
    p=os.path.join(ROOT,"assets",name)
    return hashlib.md5(open(p,"rb").read()).hexdigest()[:8] if os.path.exists(p) else "1"
APP_V=_ver("app.js"); CSS_V=_ver("style.css")
BASE="https://bypassai.online"
ANALYTICS='''<script async src="https://www.googletagmanager.com/gtag/js?id=G-DQHF0G8E44"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-DQHF0G8E44');</script>
<script type="text/javascript">(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","zk6p932p09");</script>'''
TOOL='''<section class="tool" id="tool"><div class="tabs">
<button class="tab on" data-tab="check">Pre-check</button><button class="tab" data-tab="polish">Polish</button></div>
<label for="draft"><strong>Your draft</strong></label>
<textarea id="draft" placeholder="Paste a paragraph or two. Free checks cover up to 500 words; free polish up to 300."></textarea>
<div class="row"><span class="muted" id="wc">0 words</span>
<span id="toneRow" hidden><label>Tone <select id="tone"><option value="standard">Natural</option>
<option value="academic">Formal</option><option value="creative">Expressive</option></select></label></span>
<button class="btn" id="checkBtn">Check my draft</button>
<button class="btn" id="polishBtn" hidden>Polish for clarity</button>
<span class="muted" id="status" role="status"></span></div>
<div id="output"></div>
<p class="muted">Your text is analysed for editing signals. Estimates only — not a verdict, and not any institution's score. We do not store drafts by default.</p></section>'''
TOOL_P=(TOOL.replace('<button class="tab on" data-tab="check">','<button class="tab" data-tab="check">')
 .replace('<button class="tab" data-tab="polish">','<button class="tab on" data-tab="polish">')
 .replace('<span id="toneRow" hidden>','<span id="toneRow">')
 .replace('<button class="btn" id="checkBtn">','<button class="btn" id="checkBtn" hidden>')
 .replace('<button class="btn" id="polishBtn" hidden>','<button class="btn" id="polishBtn">'))
def page(path,title,desc,body,schema=None):
    canon=BASE+path
    sch=f'<script type="application/ld+json">{json.dumps(schema)}</script>' if schema else ""
    html=f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="192x192" href="/favicon.png"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<title>{title}</title><meta name="description" content="{desc}">
<link rel="canonical" href="{canon}"><meta name="robots" content="index,follow">
<meta property="og:title" content="{title}"><meta property="og:description" content="{desc}">
<meta property="og:url" content="{canon}"><meta property="og:type" content="website"><meta property="og:image" content="https://bypassai.online/apple-touch-icon.png">
<meta name="twitter:card" content="summary"><meta name="twitter:image" content="https://bypassai.online/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,500;6..72,700&family=Source+Sans+3:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css?v={CSS_V}">{sch}{ANALYTICS}</head><body>
<header><div class="wrap"><a class="logo" href="/">Draft<b>Lens</b></a>
<nav><a class="hide" href="/how-it-works/">How it works</a><a class="hide" href="/turnitin-ai-detector/">Score guide</a><a class="hide" href="/ai-detector-accuracy/">Accuracy</a><a class="hide" href="/what-ai-detector-do-colleges-use/">Colleges</a><a class="hide" href="/canvas-ai-detector/">Canvas</a>
<a href="/pricing/">Pricing</a><span id="auth"></span></nav></div></header>
<main class="wrap">{body}</main>
<footer><div class="wrap"><div class="foot">
<div><h4>Tools</h4><ul><li><a href="/ai-detector/">AI detector pre-check</a></li><li><a href="/ai-checker/">AI checker</a></li><li><a href="/polish/">Text polisher</a></li></ul></div>
<div><h4>Guides</h4><ul><li><a href="/turnitin-ai-detector/">Turnitin AI detector, explained</a></li><li><a href="/what-ai-detector-do-colleges-use/">What AI detector do colleges use?</a></li><li><a href="/canvas-ai-detector/">Canvas AI detector</a></li><li><a href="/ai-score-meaning/">What an AI score means</a></li><li><a href="/ai-detector-accuracy/">AI detector accuracy</a></li><li><a href="/ai-detection-false-positive/">False positives</a></li><li><a href="/how-it-works/">How it works</a></li></ul></div>
<div><h4>Company</h4><ul><li><a href="/pricing/">Pricing</a></li><li><a href="/terms/">Terms</a></li><li><a href="/privacy/">Privacy</a></li><li><a href="/refund-policy/">Refund policy</a></li></ul></div>
<div><h4>Contact</h4><ul><li><!--email_off--><a href="mailto:hello@bypassai.online">hello@bypassai.online</a><!--/email_off--></li></ul></div>
</div><p class="muted" style="color:#b9b29c">DraftLens is an independent editing tool. Not affiliated with Turnitin or any institution. Scores here are editing estimates and cannot prove or disprove authorship.</p>
</div></footer><script src="/assets/app.js?v={APP_V}" defer></script></body></html>'''
    d=os.path.join(ROOT,path.strip("/")) if path!="/" else ROOT
    os.makedirs(d,exist_ok=True)
    open(os.path.join(d,"index.html"),"w").write(html)

APP_SCHEMA={"@context":"https://schema.org","@type":"WebApplication","name":"DraftLens","url":BASE+"/","applicationCategory":"EducationalApplication","operatingSystem":"Web","description":"Draft pre-check for machine-like phrasing plus clarity polish. Editing estimates only, not any institution's score.","offers":[{"@type":"Offer","name":"Free (5 pre-checks and 5 polishes per month)","price":"0","priceCurrency":"USD","url":BASE+"/pricing/"},{"@type":"Offer","name":"Pro Monthly (30,000 words/month)","price":"12.99","priceCurrency":"USD","url":BASE+"/pricing/"},{"@type":"Offer","name":"Pro Yearly (60,000 words/month)","price":"99","priceCurrency":"USD","url":BASE+"/pricing/"}]}
faq=lambda items:{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[
 {"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in items]}

page("/","DraftLens — Check your draft before you submit",
 "Pre-check your draft for machine-like phrasing, understand what AI scores mean, and polish the voice. Editing estimates only, no verdicts.",
 f'''<section class="hero"><h1>Check your draft before you submit.</h1>
<p class="lede">Paste your draft: see which sentences read as stock, machine-like phrasing, then polish the voice until it sounds like you.</p>
{TOOL}
<p class="notice"><strong>An editing second opinion, not a verdict.</strong> DraftLens is independent and not affiliated with Turnitin or any institution. We never promise any institution's score, and this tool is not for disguising work that is not yours.</p>
<p class="trust"><span>Drafts not stored by default</span><span>Estimates only — never an institution's score</span><span>14-day refund on unused Pro plans</span><span><a href="/privacy/">Privacy</a></span><span><a href="/refund-policy/">Refund policy</a></span></p>
</section>
<section><h2>How the loop works</h2><div class="grid">
<div class="card"><h3>1. Pre-check</h3><p>Sentence-by-sentence annotation, like a tutor's margin notes: stock phrases, even pacing, missing specifics.</p></div>
<div class="card"><h3>2. Understand</h3><p>Plain-language guides to <a href="/ai-score-meaning/">what scores mean</a> and <a href="/ai-detection-false-positive/">ai detection false positives</a>.</p></div>
<div class="card"><h3>3. Polish &amp; compare</h3><p>Clarity revision in three tones, with citations and terms protected, then a before/after band comparison.</p></div>
</div></section>
<section><h2>Questions</h2>
<h3>Will this tell me my institution's score?</h3><p>No. Different systems use different models, and none can be reproduced from outside. We show editing signals in your text, in bands rather than false precision.</p>
<h3>Is my draft stored?</h3><p>Checks run on signal analysis and drafts are not stored by default. Polish sends the text you submit to our editing model and returns the revision.</p>
<h3>What should I do with a high band?</h3><p>Revise the flagged sentences with your own examples, sources, and phrasing. Specifics are both better writing and the clearest sign of authorship. Keep your drafts and notes.</p>
</section>
<section><h2>Planned features — get notified</h2>
<p>Voice profiles, document upload, report export and before/after history are planned, not yet available. Leave your email and we will tell you when they launch — occasional updates only, no spam. We store your email only for these updates; email us any time to be removed. See our <a href="/privacy/">privacy page</a>.</p>
<form class="subscribe" id="subscribeForm">
<input type="email" id="subscribeEmail" placeholder="you@example.com" autocomplete="email" required aria-label="Email address">
<input type="text" id="subscribeWebsite" tabindex="-1" autocomplete="off" style="display:none" aria-hidden="true">
<button class="btn" type="submit">Notify me</button>
</form><p class="muted" id="subscribeMsg" role="status"></p></section>
''',[APP_SCHEMA,faq([("Will this tell me my institution's score?","No. DraftLens shows editing signals in bands, not any institution's score."),
("Is my draft stored?","Drafts are not stored by default.")])])
page("/pricing/","Pricing — DraftLens","Free pre-checks and polish, Pro monthly and yearly plans with larger word allowances.",
'''<article style="max-width:none"><h1>Pricing</h1><p class="lede">Start free. Upgrade when drafts get longer than a taste.</p>
<div class="grid">
<div class="card"><h3>Free</h3><div class="price">$0</div><ul><li>5 pre-checks / month, up to 500 words</li><li>5 polishes / month, up to 300 words</li><li>All three tones (Natural, Formal, Expressive)</li><li>Sentence annotation &amp; score guides</li></ul><a class="btn" href="/#tool">Start free</a></div>
<div class="card"><h3>Pro Monthly</h3><div class="price">$12.99<span class="muted">/mo</span></div><ul><li>30,000 words / month, check + polish</li><li>Longer documents per check and polish</li><li>All three tones</li><li>Planned: voice profile, document upload &amp; report export, before/after history</li></ul><button class="btn checkout-btn" data-plan="monthly">Pro — $12.99/mo</button></div>
<div class="card best"><span class="badge">Best value</span><h3>Pro Yearly</h3><div class="price">$99<span class="muted">/yr</span></div><ul><li>60,000 words / month, check + polish</li><li>Longer documents per check and polish</li><li>All three tones</li><li>Priority support</li><li>Planned: voice profiles, batch documents, glossary</li></ul><button class="btn checkout-btn" data-plan="yearly">Pro — $99/yr</button></div>
</div><p class="trust"><span>Secure hosted checkout</span><span>14-day refund on unused plans (<a href="/refund-policy/">refund policy</a>)</span><span>Cancel any time by email — access runs to period end</span><span>Drafts not stored by default (<a href="/privacy/">privacy</a>)</span></p><p class="muted">Subscriptions auto-renew until cancelled. Cancel any time by emailing <!--email_off--><a href="mailto:hello@bypassai.online">hello@bypassai.online</a><!--/email_off--> with subject “Cancel Pro” at least 24 hours before renewal; access runs to the end of the paid period. 14-day refund on unused plans — see the <a href="/refund-policy/">refund policy</a>.</p>
<h2>Pricing questions</h2><h3>Why word allowances?</h3><p>Editing models cost money per word, so plans are sized by words rather than unlimited promises we could not keep.</p>
<h3>Does Pro change my score?</h3><p>No plan changes any institution's score. Pro gives you more room to revise and longer documents.</p></article>''',APP_SCHEMA)
page("/how-it-works/","How DraftLens works","Pre-check, understand, polish, compare — the editing loop and its limits.",
f'''<article class="wide"><h1>How it works</h1>
<p class="lede">Try it first — paste a draft below. The four steps under the tool explain what comes back.</p>{TOOL}
<h2>1. Pre-check</h2><p>Paste up to 500 words free. Each sentence is annotated for editing signals: stock phrasing, uniform pacing, and missing specifics such as names, numbers, and examples. Results are shown as a Low / Mixed / High band with an estimated range — bands, because a single precise-looking percentage would claim accuracy no outside tool has.</p>
<h2>2. Understand</h2><p>Read <a href="/ai-score-meaning/">what AI scores mean</a> and the <a href="/turnitin-ai-detector/">guide to institutional detectors</a>. Similarity percentages and AI-writing percentages measure different things, and neither proves authorship.</p>
<h2>3. Polish</h2><p>Choose Natural, Formal, or Expressive. Citations, numbers, and technical terms are protected during revision. The goal is clarity and your voice, not disguise.</p>
<h2>4. Compare</h2><p>See the before/after band, read the revision aloud, and restore anything that no longer sounds like you. Keep process drafts — they are your best evidence of authorship.</p>
</article>''')
page("/turnitin-ai-detector/","Turnitin AI detector, explained — what the percentage means",
 "What an institutional AI-writing percentage means, why small percentages may not display, false positives, and how to pre-check your own draft.",
f'''<article class="wide"><h1>Turnitin AI detector, explained</h1>
<p class="lede">Pre-check your own draft first — sentence by sentence, in bands. Then read what an institutional percentage does and does not mean.</p>{TOOL}
<p class="notice">DraftLens is independent and <strong>not affiliated with Turnitin</strong>. This guide describes, in general terms, how institutional AI-writing indicators are commonly presented so you can read yours calmly. It cannot reproduce or predict any institution's result.</p>
<h2>What the percentage is</h2><p>An AI-writing percentage is a model's estimate of how much of a document resembles machine-generated text. It is not a plagiarism score: similarity reports compare your text against sources, while AI indicators look at phrasing patterns. A high value is a prompt for a human conversation, not proof of misconduct.</p>
<h2>Why small percentages may not show</h2><p>Institutions configure thresholds, and very low values are often displayed as an asterisk or suppressed, because estimates near zero are unreliable. If your report shows no percentage, that usually means “below the display threshold”, not a hidden accusation.</p>
<h2>Why honest writing gets flagged</h2><p>Formulaic genres, lab-report conventions, heavy editing, and non-native phrasing can all look machine-like to a model. Research has found high false-positive rates for non-native English writing, which is why many institutions treat the indicator as one signal among several. See <a href="/ai-detection-false-positive/">false positives</a>.</p>
<h2>Before you submit</h2><p>Pre-check your own draft for stock phrasing, add your specifics and sources, and keep dated drafts and notes. Then read <a href="/what-does-turnitin-ai-percentage-mean/">what the Turnitin AI percentage means, band by band</a> and <a href="/ai-score-meaning/">what scores mean</a>.</p>
</article>''',faq([("Can DraftLens predict a Turnitin percentage?","No. DraftLens is independent, not affiliated with Turnitin, and shows editing signals only."),
("What does a low or missing percentage mean?","It usually means the estimate is below the institution's display threshold.")]))
page("/ai-detector/","AI detector pre-check — sentence-by-sentence signals",
 "Paste a draft and see sentence-level machine-like phrasing signals in Low, Mixed, or High bands.",
f'''<article style="max-width:none"><h1>AI detector pre-check</h1>
<p class="lede">An editing read of your draft: which sentences sound stock, and why. Bands instead of false precision.</p>{TOOL}
<h2>What we look at</h2><p>Stock transitions and clichés, sentence-length uniformity, and the absence of specifics. First-person voice and concrete detail pull the other way. No signal here proves who wrote a sentence — together they show where a reader might stumble.</p></article>''')
page("/ai-checker/","AI checker — citations, specifics, and voice",
 "Check a draft for machine-like phrasing, protected citations, and missing specifics before submission.",
f'''<article style="max-width:none"><h1>AI checker</h1>
<p class="lede">The same pre-check, framed as a submission checklist: citations intact, specifics present, voice your own.</p>{TOOL}
<h2>Submission checklist</h2><ul><li>Citations and numbers survive revision — polish protects them.</li><li>Every general claim has a specific example or source.</li><li>Transitions vary; no paragraph opens the same way twice.</li><li>You can explain every sentence aloud. If not, rewrite it.</li></ul></article>''')
page("/ai-score-meaning/","What an AI score means — bands, ranges, and limits",
 "How to read AI-writing percentages and bands, why the same text scores differently, and what to do next.",
f'''<article class="wide"><h1>What an AI score means</h1>
<p class="lede">Run your draft through the pre-check, then read the band calmly with the guide below.</p>{TOOL}
<p>An AI score is a probability-flavoured estimate from one model, trained on particular data, at one moment. Change the model, the text length, or a few sentences, and the number moves. That is why DraftLens reports <strong>bands with ranges</strong> instead of a single dramatic percentage.</p>
<h2>Reading the bands</h2><p><strong>Low:</strong> few machine-like signals; the writing reads specific and varied. <strong>Mixed:</strong> some stock phrasing and even pacing; a light edit helps. <strong>High:</strong> many stock phrases and uniform pacing; revise the flagged sentences in your own words.</p>
<h2>Why the same essay scores differently everywhere</h2><p>Systems differ in training data, thresholds, minimum lengths, and how they treat quotations and references. None of them observes you writing. Treat any single number as a weather report, not a court ruling.</p>
<h2>What to do with a worrying score</h2><p>Do not chase the number. Add your evidence, examples, and reasoning; vary sentence rhythm naturally; keep drafts. If you are questioned, process evidence — notes, outlines, version history — matters far more than another detector's opinion. See <a href="/ai-detection-false-positive/">ai detection false positives</a>, <a href="/what-does-turnitin-ai-percentage-mean/">what a Turnitin AI percentage means</a>, and the <a href="/turnitin-ai-detector/">institutional detector guide</a>.</p></article>''')
page("/what-does-turnitin-ai-percentage-mean/","What does the Turnitin AI percentage mean? Bands, *%, and false positives",
 "What a Turnitin AI-writing percentage actually measures, how to read *% and each score band, why honest writing is flagged, and how to pre-check and polish your own draft.",
f'''<article class="wide"><h1>What does the Turnitin AI percentage mean?</h1>
<p class="lede">Start with your own draft: pre-check it sentence by sentence below, then read the percentage guide underneath.</p>{TOOL}
<p class="notice">DraftLens is an independent editing tool and is <strong>not affiliated with Turnitin</strong> or any institution. Nothing here can reproduce, predict, or promise any institution's score, and no revision can guarantee a particular result. This guide explains how the indicator is generally presented so you can read it calmly and revise your own writing well.</p>
<h2>What the percentage measures</h2><p>The AI-writing percentage is a model's estimate of the share of <em>qualifying text</em> — the long-form prose it can assess — that resembles AI-generated writing. It is not necessarily a share of the whole submission: lists, references, quotations, and other non-prose material may sit outside the calculation. The report also highlights the segments behind the number, so the percentage is a summary of flagged passages, not a measurement taken from watching you write.</p>
<p>It is also a different number from the similarity percentage. Similarity compares your text with sources; the AI indicator looks at phrasing patterns. A document can score high on one and low on the other, and neither number on its own proves authorship or misconduct. Turnitin itself presents the indicator as data for educators to weigh under institutional policy, not as a sole basis for action.</p>
<h2>Reading the score bands</h2><p>There is no universal pass or fail line — your institution's policy decides what happens next. As a rough reading guide only:</p><ul>
<li><strong>*% (asterisk, no exact number):</strong> the estimate fell in the 1–19% range. Low estimates carry a higher incidence of false positives, so current reports show an asterisk instead of an exact percentage or highlights. Read it as “low and unreliable”, not as a hidden accusation.</li>
<li><strong>20–49%:</strong> a minority of the qualifying prose was flagged. Look at <em>which</em> segments are highlighted — introductions, methods boilerplate, and heavily edited passages are common culprits — rather than treating the whole document as suspect.</li>
<li><strong>50–79%:</strong> most of the qualifying prose read as machine-like to the model. That warrants a serious human conversation and a close look at process evidence: notes, outlines, sources, and dated drafts.</li>
<li><strong>80–100%:</strong> nearly all qualifying prose was flagged. Even here the number is an estimate from patterns, not direct evidence of how the text was produced.</li>
<li><strong>No percentage (grey indicator):</strong> the submission could not be processed for AI writing — for example it predates the feature or does not meet the prose requirements. That is an absence of a result, not a score of zero.</li></ul>
<h2>Why honest writing gets flagged</h2><p>False positives happen because the model reads surface patterns: predictable transitions, even sentence lengths, generic vocabulary, repetitive lists, and paraphrase that adds no new ideas. Formulaic genres, lab-report conventions, heavy clarity editing, and non-native English phrasing learned from textbooks can all produce those patterns honestly. Sentence-level flags are noisier than the document-level estimate, which is one more reason a single highlighted sentence proves nothing. More in <a href="/ai-detection-false-positive/">AI detection false positives</a>.</p>
<h2>How to self-check and polish before you submit</h2><ol>
<li><strong>Pre-check your own draft</strong> in the tool above. DraftLens shows Low / Mixed / High editing bands with sentence annotations — an editing second opinion, never a predicted institutional percentage.</li>
<li><strong>Revise the flagged sentences yourself:</strong> add your specific evidence, examples, data, and reasoning; say the point the way you would explain it aloud. Specifics are better writing and the clearest sign of authorship.</li>
<li><strong>Polish for clarity, not disguise.</strong> Use the <a href="/polish/">text polisher</a> in Natural, Formal, or Expressive tone, then read the result aloud and restore anything that no longer sounds like you. Citations, numbers, and technical terms are protected during revision.</li>
<li><strong>Compare and keep your process.</strong> Re-check the revised draft, and keep dated drafts, notes, and version history. If you are ever questioned, that process evidence matters far more than any detector's opinion.</li></ol>
<p>Do not chase a target number, and do not run work through disguise tools — that creates the very problem an honest writer is trying to avoid. Revise until the draft is specific, sourced, and unmistakably yours, then submit it as your own work.</p>
<h2>Related guides</h2><p><a href="/turnitin-ai-detector/">Turnitin AI detector, explained</a> · <a href="/ai-score-meaning/">What an AI score means</a> · <a href="/ai-detection-false-positive/">False positives</a> · <a href="/ai-detector/">AI detector pre-check</a></p>
</article>''',faq([("What does a Turnitin AI percentage of *% mean?","An asterisk means the estimate was in the 1–19% range, where false positives are more likely, so no exact percentage is shown."),
("Is a high Turnitin AI percentage proof of misconduct?","No. It is a model estimate of how much qualifying prose resembles AI-generated text, not direct evidence of authorship. Institutions weigh it alongside other evidence and policy."),
("Can DraftLens predict or guarantee my Turnitin percentage?","No. DraftLens is independent, not affiliated with Turnitin, and shows editing signals in bands only. No tool can promise an institution's result.")]))
page("/ai-detection-false-positive/","AI detection false positives — why good writing gets flagged",
 "Non-native phrasing, formulaic genres, and heavy editing can trigger AI indicators. What the research says and how to respond.",
f'''<article class="wide"><h1>AI detection false positives</h1>
<p class="lede">See which of your sentences read as stock phrasing — then read why honest writing gets flagged.</p>{TOOL}
<p>False positives are not rare edge cases. A Stanford study found detectors flagged a large share of essays by non-native English writers, while rarely flagging native-speaker writing. Formulaic genres — lab reports, legal boilerplate, methods sections — also resemble model output because both follow conventions.</p>
<h2>Why it happens</h2><p>Models learn surface patterns: predictable transitions, even sentence lengths, generic vocabulary. Writers who learned English through textbooks, or who edited heavily for clarity, often produce exactly those patterns honestly.</p>
<h2>If you are flagged</h2><ul><li>Stay calm and ask what evidence, beyond the indicator, is being considered.</li><li>Bring process evidence: outlines, notes, sources, dated drafts, version history.</li><li>Be ready to explain your argument and choices aloud.</li><li>Do not run your work through disguise tools; that creates the very problem you are denying.</li></ul>
<h2>Before submission</h2><p>Use the <a href="/ai-detector/">pre-check</a> to find stock phrasing, then revise with specifics. Read <a href="/ai-score-meaning/">what scores mean</a>.</p></article>''')
page("/polish/","AI text polisher — clarity revision in three tones",
 "Polish a draft for clarity and voice in Natural, Formal, or Expressive tone, with citations and terms protected.",
f'''<article style="max-width:none"><h1>Text polisher</h1>
<p class="lede">Clarity revision that keeps your meaning, citations, and terms — then compare the signal band before and after.</p>{TOOL_P}
<h2>Tones</h2><p><strong>Natural</strong> for everyday clarity. <strong>Formal</strong> for reports and applications. <strong>Expressive</strong> when the draft reads flat. Whichever you choose, read the result aloud and put back anything that is not your voice.</p></article>''')
page("/what-ai-detector-do-colleges-use/","What AI detector do colleges use? Turnitin and the alternatives, explained",
 "Most colleges that screen submissions use Turnitin through their LMS; some use GPTZero, Copyleaks, or no detector at all. How it reaches your paper, and how to pre-check your own draft.",
f'''<article class="wide"><h1>What AI detector do colleges use?</h1>
<p class="lede">Short answer: usually Turnitin, switched on inside the course platform. Pre-check your own draft below, then read which tools colleges actually run and what the result can and cannot mean.</p>{TOOL}
<p class="notice">DraftLens is an independent editing tool, <strong>not affiliated with Turnitin, Canvas, or any college</strong>. Nothing here can reproduce or predict an institution's score. This guide explains the landscape so you can follow your course policy and revise your own writing well.</p>
<h2>The short answer</h2><p>There is no single detector every college uses, and many colleges use none. Where screening happens, the name students meet most often is <strong>Turnitin</strong>, because it plugs into the learning platforms courses already run on — Canvas, Blackboard, Moodle, Brightspace — so an instructor can enable it per assignment without students installing anything. Its AI-writing indicator sits next to the older similarity report, and the two measure different things: similarity compares your text against sources, while the AI indicator estimates how much of the prose resembles machine-generated writing. See <a href="/turnitin-ai-detector/">the Turnitin AI detector guide</a> for how that percentage is presented.</p>
<h2>What else colleges use</h2><p>Other institutions buy education plans from standalone detector vendors — GPTZero, Copyleaks, Originality.ai, and Winston AI are the names that come up most — usually pasted or uploaded by the instructor rather than built into submission. A third group has deliberately switched AI detection off or never turned it on: after well-publicised false positives, some universities concluded the tools were not reliable enough to act on and lean instead on assignment design, drafts, and oral follow-ups. Your syllabus and your institution's academic-integrity policy, not a detector brand, decide what counts as a violation and what happens next.</p>
<h2>How a detector reaches your paper</h2><p>You rarely “run” the college's detector yourself. You submit through the course platform, and if the instructor enabled screening, the file is sent to the vendor automatically. What you see back depends on settings: a similarity percentage is often visible to students, while the AI-writing indicator is commonly instructor-only. If you submit through Canvas, <a href="/canvas-ai-detector/">what Canvas shows you after submitting</a> walks through that screen by screen.</p>
<h2>Why the brand matters less than the policy</h2><p>Every detector on the market estimates from surface patterns — predictable transitions, even sentence lengths, generic phrasing — and every one produces <a href="/ai-detection-false-positive/">false positives</a>, especially on formulaic genres and non-native English writing. That is why reputable institutions treat a flag as a prompt for a conversation, weighed with drafts, notes, and your ability to explain the work, rather than as proof. Chasing a particular number on some other website tells you nothing reliable about your college's system: different model, different thresholds, different result.</p>
<h2>How to self-check before you submit</h2><ol>
<li><strong>Read the course policy first.</strong> Know whether AI assistance must be disclosed, limited, or avoided entirely in that class. Disclosure, where required, protects you more than any score.</li>
<li><strong>Pre-check your own draft</strong> in the tool above. DraftLens annotates sentences that read as stock, machine-like phrasing and reports Low / Mixed / High editing bands — an editing second opinion, never a predicted institutional percentage.</li>
<li><strong>Revise with specifics.</strong> Add your evidence, examples, data, and reasoning; say each point the way you would explain it aloud. Specifics are better writing and the clearest sign of authorship. The <a href="/polish/">text polisher</a> can help with clarity in three tones while protecting citations and terms.</li>
<li><strong>Keep your process.</strong> Dated drafts, outlines, notes, and version history are your best evidence if a flag ever turns into a question.</li></ol>
<p>Do not run work that is not yours through disguise tools, and do not submit text you cannot explain. The legitimate goal is a draft that is specific, sourced, and unmistakably yours — then submit it as your own work, with any disclosure your course requires.</p>
<h2>Related guides</h2><p><a href="/turnitin-ai-detector/">Turnitin AI detector, explained</a> · <a href="/canvas-ai-detector/">Canvas AI detector</a> · <a href="/ai-detection-false-positive/">False positives</a> · <a href="/ai-score-meaning/">What an AI score means</a></p>
</article>''',faq([("What AI detector do most colleges use?","Where colleges screen submissions, Turnitin is the most common, usually enabled inside the LMS such as Canvas. Others use GPTZero, Copyleaks, Originality.ai, or Winston AI, and some colleges use no detector at all."),
("Can I check my paper with my college's detector before submitting?","Usually not directly: screening runs automatically on submission, and the AI indicator is commonly instructor-only. You can pre-check your own draft for machine-like phrasing with an editing tool, but no outside tool can reproduce or predict your institution's score."),
("Is a detector flag proof of cheating?","No. Detectors estimate from phrasing patterns and produce false positives. Institutions weigh flags alongside drafts, notes, and policy.")]))
page("/canvas-ai-detector/","Canvas AI detector — how Turnitin screening works inside Canvas",
 "Canvas has no built-in AI detector; colleges plug Turnitin into Canvas assignments. What you see after submitting, what only your instructor sees, and how to pre-check your draft first.",
f'''<article class="wide"><h1>Canvas AI detector, explained</h1>
<p class="lede">Canvas itself does not detect AI writing — your college may plug Turnitin into it. Pre-check your draft below, then read what happens after you click Submit.</p>{TOOL}
<p class="notice">DraftLens is independent and <strong>not affiliated with Canvas, Instructure, Turnitin, or any institution</strong>. Nothing here can reproduce or predict a score. This guide explains the submission flow so you can follow your course policy calmly.</p>
<h2>Canvas has no detector of its own</h2><p>Canvas is the course platform — assignments, files, grades. AI screening, where it exists, comes from an external tool the institution connects to Canvas, most commonly <strong>Turnitin</strong> through its LTI integration. The instructor enables it on a specific assignment; when you submit, Canvas passes your file to Turnitin automatically. If your college has not connected a detector, or your instructor did not enable it for that assignment, nothing screens your paper at all. Which tool a college runs is covered in <a href="/what-ai-detector-do-colleges-use/">what AI detector do colleges use?</a></p>
<h2>What you see after submitting</h2><ul>
<li><strong>Submission confirmation:</strong> Canvas shows your submitted file and timestamp. That part is always yours to see — keep the receipt.</li>
<li><strong>Similarity percentage:</strong> if Turnitin is enabled and the instructor allows student viewing, a similarity score and report link appear next to your submission, sometimes after a delay while the report generates. Similarity measures overlap with sources, not AI authorship.</li>
<li><strong>AI-writing indicator:</strong> where the institution has Turnitin's AI feature, the percentage is presented in the instructor's view of the report and is commonly <em>not</em> shown to students. Not seeing an AI score in Canvas does not mean one does not exist, and seeing a low similarity score says nothing about the AI indicator. How that percentage is read is explained in <a href="/turnitin-ai-detector/">the Turnitin AI detector guide</a> and <a href="/what-does-turnitin-ai-percentage-mean/">what the percentage means, band by band</a>.</li></ul>
<h2>Why two students see different things</h2><p>Settings vary at three levels: whether the institution licenses AI detection at all, whether the instructor enabled Turnitin on that assignment, and whether student viewing of reports is allowed. Resubmission rules vary too — some assignments allow replacing the file before the deadline, others lock the first submission. The assignment page and syllabus are the source of truth for your course.</p>
<h2>Before you click Submit: self-check</h2><ol>
<li><strong>Check the course policy</strong> on AI assistance and disclosure for that class, and disclose where required.</li>
<li><strong>Pre-check your own draft</strong> in the tool above: sentence-by-sentence annotation of stock, machine-like phrasing in Low / Mixed / High editing bands. It is an editing second opinion, not a preview of any Turnitin number.</li>
<li><strong>Revise flagged sentences with specifics</strong> — your evidence, examples, and reasoning, in your own words. Use the <a href="/polish/">polisher</a> for clarity if a paragraph reads flat, then read it aloud and restore your voice.</li>
<li><strong>Keep dated drafts and notes.</strong> If a flag is ever questioned, process evidence matters far more than another detector's opinion — honest writing is flagged more often than students expect, as <a href="/ai-detection-false-positive/">false positives</a> explains.</li></ol>
<p>Submit work you wrote and can explain, with any disclosure your course requires. Do not use disguise tools on work that is not yours; that creates exactly the problem an honest writer is trying to avoid.</p>
<h2>Related guides</h2><p><a href="/what-ai-detector-do-colleges-use/">What AI detector do colleges use?</a> · <a href="/turnitin-ai-detector/">Turnitin AI detector, explained</a> · <a href="/ai-detection-false-positive/">False positives</a> · <a href="/ai-detector/">AI detector pre-check</a></p>
</article>''',faq([("Does Canvas have a built-in AI detector?","No. Canvas is the course platform; AI screening comes from an external tool such as Turnitin that the institution connects and the instructor enables per assignment."),
("Can students see the Turnitin AI percentage in Canvas?","Commonly no: the AI-writing indicator is presented in the instructor's view. Students may see a similarity percentage if the instructor allows report viewing."),
("Can DraftLens tell me my Canvas or Turnitin score?","No. DraftLens is independent, not affiliated with Canvas or Turnitin, and shows editing signals in bands only.")]))
page("/ai-detector-accuracy/","AI detector accuracy — vendor claims vs independent research",
 "What vendors claim about AI detector accuracy, what peer-reviewed studies actually measured, and why no single score should be trusted on its own.",
f'''<article class="wide"><h1>AI detector accuracy: claims vs research</h1>
<p class="lede">Vendors advertise 99%. Independent studies measure far less. Get a second opinion on your own draft below, then read the evidence.</p>{TOOL}
<p class="notice">DraftLens is an independent editing tool, <strong>not affiliated with Turnitin, GPTZero, or any detector vendor</strong>. Every number below is attributed to its source; where a figure could not be verified from a public source, we say so instead of repeating it. Detector models change often, so older studies describe older versions.</p>
<h2>Vendor claims, with their conditions</h2>
<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;font-size:15px">
<tr><th style="text-align:left;border-bottom:2px solid #cdbd93;padding:8px">Vendor</th><th style="text-align:left;border-bottom:2px solid #cdbd93;padding:8px">What they claim</th><th style="text-align:left;border-bottom:2px solid #cdbd93;padding:8px">The condition attached</th></tr>
<tr><td style="border-bottom:1px solid #e5ddc8;padding:8px">Turnitin</td><td style="border-bottom:1px solid #e5ddc8;padding:8px">Document false-positive rate under 1%</td><td style="border-bottom:1px solid #e5ddc8;padding:8px">Only for documents where over 20% AI writing is detected; scores of 1–19% show as an asterisk because false positives are more common there. Sentence-level false positives are around 4%. (Turnitin AI writing FAQ and product blog)</td></tr>
<tr><td style="border-bottom:1px solid #e5ddc8;padding:8px">GPTZero</td><td style="border-bottom:1px solid #e5ddc8;padding:8px">99% accuracy separating AI from human text; false positives no more than 1%</td><td style="border-bottom:1px solid #e5ddc8;padding:8px">Vendor-run benchmarks on datasets the company selects. (GPTZero benchmarking page)</td></tr>
<tr><td style="padding:8px">Most other tools</td><td style="padding:8px">Headline percentages in the high 90s are common</td><td style="padding:8px">Test sets, thresholds, and scoring rules are rarely published, so the figures cannot be checked. Treat unverifiable claims as marketing, not measurement.</td></tr>
</table></div>
<h2>What independent research measured</h2>
<p><strong>Weber-Wulff et al. (2023)</strong>, <em>International Journal for Educational Integrity</em>, tested 14 detection tools on 54 documents of known origin — human-written, machine-translated, AI-generated, human-edited, and machine-paraphrased. Their conclusion: the tools were “neither accurate nor reliable”, with <strong>every tool below 80% accuracy</strong> and only five above 70%. The highest scorer, Turnitin, classified 41 of 54 documents correctly (76%); GPTZero classified 29 of 54 (54%) in that test. Accuracy by text type tells the real story: human-written text 96%, unmodified AI text 74%, human-edited AI text about 42%, machine-paraphrased AI text 26%. Six of the fourteen tools produced false positives on human writing.</p>
<p><strong>Liang et al. (2023)</strong>, Stanford researchers publishing in <em>Patterns</em>, ran seven widely used detectors over 91 human-written TOEFL essays by non-native English writers and 88 essays by US eighth-graders. The detectors were near-perfect on the native-speaker essays but flagged the TOEFL essays as AI-generated at an <strong>average false-positive rate of about 61%</strong>; 89 of the 91 essays were flagged by at least one detector. Turnitin was not among the seven tools tested, so this study measures the category's bias, not Turnitin specifically. More in <a href="/ai-detection-false-positive/">AI detection false positives</a>.</p>
<h2>Why the gap between 99% and the studies?</h2><ul>
<li><strong>Different questions.</strong> A false-positive rate under 1% is not 99% accuracy; a tool can rarely accuse human writers while still missing much AI text, and vice versa.</li>
<li><strong>Chosen test sets.</strong> Vendor benchmarks use texts the vendor picks, often clean and unedited. Independent tests include translated, edited, and formulaic writing — the messy cases real students submit.</li>
<li><strong>Thresholds.</strong> Every detector trades false accusations against missed AI text. Moving the threshold moves both numbers, so a single percentage without its threshold means little.</li>
<li><strong>Versions.</strong> Models are retrained. A 2023 result describes a 2023 tool; a current claim describes a current one. Neither is a permanent property.</li></ul>
<h2>So how much should you trust a score?</h2>
<p>As one signal, never as proof. That is also how the vendors themselves say their reports should be used: Turnitin states its percentage “should not be used as the sole basis for action”, and GPTZero calls its result a conversation starter. If two detectors disagree about the same essay — and the research above shows they often will — the honest conclusion is that the number is an estimate with error bars, not a verdict. <a href="/ai-score-meaning/">What an AI score means</a> explains how to read bands instead of chasing a precise-looking percentage.</p>
<h2>Get a second opinion before you submit</h2>
<p>DraftLens does not claim to reproduce any institution's score. The <a href="/ai-detector/">pre-check</a> above annotates the sentences in your own draft that read as stock, machine-like phrasing, in Low / Mixed / High bands, so you can revise with your specifics, sources, and voice — and the <a href="/polish/">polisher</a> helps with clarity while protecting citations and terms. Free checks cover 5 drafts a month; <a href="/pricing/">Pro is $12.99/month or $99/year</a> for longer documents and larger word allowances. If your college screens with Turnitin, read <a href="/turnitin-ai-detector/">how that indicator works</a> and <a href="/what-does-turnitin-ai-percentage-mean/">what its percentage means, band by band</a>. Whatever any tool says, keep dated drafts and notes: process evidence outweighs any detector's opinion.</p>
<h2>Sources</h2><ul>
<li>Weber-Wulff, D. et al. (2023). Testing of detection tools for AI-generated text. <em>International Journal for Educational Integrity</em>, 19, 26. DOI: 10.1007/s40979-023-00146-z</li>
<li>Liang, W. et al. (2023). GPT detectors are biased against non-native English writers. <em>Patterns</em>, 4(7), 100779. DOI: 10.1016/j.patter.2023.100779</li>
<li>Turnitin, AI writing detection capabilities FAQs (vendor documentation): false-positive rate under 1% for documents with over 20% AI writing; asterisk for 1–19%.</li>
<li>GPTZero, benchmarking page (vendor documentation): 99% accuracy claim, false positives no more than 1%.</li></ul>
</article>''',faq([("How accurate are AI detectors?","Vendor claims reach 99%, but the largest peer-reviewed multi-tool test (Weber-Wulff et al., 2023) found all 14 detectors below 80% accuracy on documents of known origin. Accuracy depends heavily on text type: human writing was classified correctly 96% of the time, unmodified AI text 74%, edited or paraphrased AI text far less."),
("Can an AI detector prove I cheated?","No. Detectors estimate from phrasing patterns and produce false positives, especially on non-native English writing (Liang et al., 2023, average false-positive rate about 61% on TOEFL essays across seven tools). Vendors themselves say scores should not be the sole basis for action."),
("Why do two detectors give different scores for the same essay?","Different models, training data, and thresholds. Independent tests show wide disagreement between tools, which is why a single percentage should be read as an estimate with error bars, not a verdict.")]))
page("/terms/","Terms of use — DraftLens","Terms for the DraftLens editing tool: acceptable use, subscriptions, cancellation, liability.",
'''<article><h1>Terms of use</h1><p class="muted">Last updated 20 December 2026.</p>
<h2>The service</h2><p>DraftLens provides text pre-check estimates and clarity revision. Estimates are editing signals only; they do not determine authorship and do not predict any institution's result. DraftLens is not affiliated with Turnitin or any educational institution.</p>
<h2>Acceptable use</h2><p>You may use DraftLens to revise and understand your own writing. You must not use it to disguise work that is not yours, to misrepresent authorship, or to evade academic-integrity processes. Accounts used that way may be closed.</p>
<h2>Subscriptions and cancellation</h2><p>Pro Monthly is $12.99/month and Pro Yearly is $99/year, auto-renewing until cancelled. Cancel by emailing <!--email_off--><a href="mailto:hello@bypassai.online">hello@bypassai.online</a><!--/email_off--> with subject “Cancel Pro” at least 24 hours before renewal; access continues to the end of the paid period and no pro-rata refund applies. Free allowances are 5 pre-checks (up to 500 words each) and 5 polishes (up to 300 words each) per month, in all three tones. Pro allowances are 30,000 words/month (Monthly) and 60,000 words/month (Yearly) across check and polish, with longer documents per check and polish. Features marked “Planned” on the pricing page (voice profiles, document upload, report export, before/after history, batch documents, glossary) are not yet available and are not part of the paid service until released.</p>
<h2>Refunds</h2><p>Unused paid plans may be refunded within 14 days; see the <a href="/refund-policy/">refund policy</a>.</p>
<h2>Liability</h2><p>The service is provided as-is. To the extent permitted by law, our liability is limited to fees paid in the preceding 12 months. Breach of these terms may result in suspension or termination without refund.</p>
<h2>Contact</h2><p><!--email_off--><a href="mailto:hello@bypassai.online">hello@bypassai.online</a><!--/email_off--></p></article>''')
page("/privacy/","Privacy — DraftLens","What DraftLens collects, zero-retention defaults for drafts, and your choices.",
'''<article><h1>Privacy</h1><p class="muted">Last updated 29 December 2026.</p>
<h2>Your drafts</h2><p>Pre-checks analyse signals in your browser session. Polish sends the text you submit to our editing model provider to produce the revision. Drafts are not stored by default and are not used to train our models. Do not paste confidential material you are not permitted to share with a processor.</p>
<h2>Account data</h2><p>If you sign in with Google we receive your name, email, and profile picture to operate your account and plan. We do not sell personal data.</p>
<h2>Update sign-ups</h2><p>If you leave your email for planned-feature updates, we store it only to send those updates. Email us any time to be removed.</p>
<h2>Cookies and analytics</h2><p>We use essential storage for sign-in and free-usage counters. We use Google Analytics 4 and Microsoft Clarity for aggregate usage analytics (pages visited, approximate region, device type); they do not receive your draft text.</p>
<h2>Contact</h2><p>Questions or deletion requests: <!--email_off--><a href="mailto:hello@bypassai.online">hello@bypassai.online</a><!--/email_off--></p></article>''')
page("/refund-policy/","Refund policy — DraftLens","14-day refunds on unused Pro plans and how to request one.",
'''<article><h1>Refund policy</h1><p class="muted">Last updated 20 December 2026.</p>
<p>Pro Monthly ($12.99/month) and Pro Yearly ($99/year) may be refunded in full within 14 days of purchase if the plan's word allowance is unused. After use, or after 14 days, subscriptions run to the end of the paid period when cancelled.</p>
<p>Request a refund by emailing <!--email_off--><a href="mailto:hello@bypassai.online">hello@bypassai.online</a><!--/email_off--> from your account email with subject “Refund”. Approved refunds return to the original payment method.</p></article>''')
# 404, sitemap, robots, llms, redirects, manifest
open(os.path.join(ROOT,"404.html"),"w").write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Not found — DraftLens</title><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="192x192" href="/favicon.png"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"><link rel="stylesheet" href="/assets/style.css?v='+CSS_V+'">'+ANALYTICS+'</head><body><main class="wrap"><article><h1>Page not found</h1><p><a href="/">Back to the pre-check</a></p></article></main></body></html>')
paths=["/","/pricing/","/how-it-works/","/turnitin-ai-detector/","/ai-detector/","/ai-checker/","/ai-score-meaning/","/what-does-turnitin-ai-percentage-mean/","/ai-detection-false-positive/","/polish/","/what-ai-detector-do-colleges-use/","/canvas-ai-detector/","/ai-detector-accuracy/","/terms/","/privacy/","/refund-policy/"]
open(os.path.join(ROOT,"sitemap.xml"),"w").write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
 "".join(f"<url><loc>{BASE}{p}</loc></url>\n" for p in paths)+"</urlset>\n")
open(os.path.join(ROOT,"robots.txt"),"w").write(f"User-agent: *\nAllow: /\nSitemap: {BASE}/sitemap.xml\n")
open(os.path.join(ROOT,"llms.txt"),"w").write("# DraftLens\nIndependent draft pre-check and clarity polish. Editing estimates only; not affiliated with Turnitin.\nFree: 5 checks/mo (500 words), 5 polishes/mo (300 words). Pro $12.99/mo 30k words; $99/yr 60k words.\nPages: "+", ".join(BASE+p for p in paths)+"\nContact: hello@bypassai.online\n")
open(os.path.join(ROOT,"_redirects"),"w").write("/academic/ / 301\n/academic / 301\n/blog/bypass-gptzero/ /turnitin-ai-detector/ 301\n/blog/bypass-gptzero /turnitin-ai-detector/ 301\n")
open(os.path.join(ROOT,"manifest.json"),"w").write(json.dumps({"name":"DraftLens","short_name":"DraftLens","start_url":"/","display":"standalone","background_color":"#fbf9f4","theme_color":"#14342b","icons":[{"src":"/favicon.png","sizes":"192x192","type":"image/png"},{"src":"/apple-touch-icon.png","sizes":"180x180","type":"image/png"}]}))
for _f in ("favicon.ico","favicon.png","apple-touch-icon.png"): shutil.copy(os.path.join(os.path.dirname(__file__),"static",_f),os.path.join(ROOT,_f))
print("built",len(paths),"pages")
