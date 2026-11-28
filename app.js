{
const D = window.EASPM;
const app = document.getElementById('app');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, d = 2) => Number.isFinite(x) ? x.toFixed(d) : '—';
const fmtN = x => Number.isFinite(x) ? (Math.round(x * 10) / 10).toLocaleString('en-US') : '—';
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const plural = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;
const days = n => plural(n, 'يوم واحد', 'يومان', 'أيام', 'يومًا');
const weeks = n => plural(n, 'أسبوع واحد', 'أسبوعان', 'أسابيع', 'أسبوعًا');
// صيغة النصب: «يتأخر يومين»، «فوق الطاقة أسبوعين»
const daysA = n => plural(n, 'يومًا واحدًا', 'يومين', 'أيام', 'يومًا');
const weeksA = n => plural(n, 'أسبوعًا واحدًا', 'أسبوعين', 'أسابيع', 'أسبوعًا');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── التقدّم المحفوظ (في هذا المتصفح فقط)
const KEY = 'easpm-study-v1';
let S = { m: {}, best: {}, last: null, reviewBest: null };
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(S, JSON.parse(raw)); } catch (e) { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
if (!S.m || typeof S.m !== 'object') S.m = {};

// ── التقييم الذاتي: ثلاثة مستويات، كل مستوى له لون ونص (اللون وحده ما يكفي لمن لا يميّز الألوان)
const LV = {
  g: { t: 'أتقنته', d: 'أقدر أشرحه لغيري' },
  y: { t: 'فهمته جزئيًا', d: 'أحتاج أراجعه' },
  r: { t: 'ما فهمته بعد', d: 'أرجع له من البداية' }
};
const mOf = id => LV[S.m[id]] ? S.m[id] : '';
const mDot = m => `<i class="md ${m}" aria-hidden="true"></i>`;
const mBadge = id => { const m = mOf(id); return m ? `<span class="mb ${m}">${mDot(m)}${LV[m].t}</span>` : '<span class="mb">بدون تقييم</span>'; };
// توحيد رقم الدرس: أرقام عربية ← لاتينية، و«٫ , - /» ← نقطة، و«42» ← «4.2»
const normNum = q => {
  let t = q.trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٫,،\-\/_\s]+/g, '.').replace(/^درس\.?|^الدرس\.?/, '').replace(/^\.+|\.+$/g, '');
  if (/^\d{2}$/.test(t) && !D.chapters[t]) t = t[0] + '.' + t[1];
  return t;
};

// ── بيانات
const chapters = () => Object.keys(D.chapters).sort((a, b) => a - b).map(k => Object.assign({ key: k }, D.chapters[k]));
const allLessons = () => chapters().flatMap(c => c.lessons.map(l => Object.assign({ ch: c }, l)));
const findLesson = id => allLessons().find(l => l.id === id);
const glossary = () => chapters().flatMap(c => c.glossary || []);
// الاختبارات في ملف منفصل؛ النسخة العامة لا تحمّله، فتختفي كل أجزاء الاختبار
const quizOf = id => (D.quizzes && D.quizzes[id]) || [];
const hasQuizzes = allLessons().some(l => quizOf(l.id).length);
if (!hasQuizzes) $$('.nav a[href="#review"]').forEach(a => a.remove());
let cleanups = [];

// ── التوجيه
function route() {
  cleanups.forEach(f => f()); cleanups = [];
  const h = location.hash.slice(1);
  let init = null, html;
  if (h.startsWith('lesson-')) { const id = h.slice(7); html = lessonView(id); init = () => initLesson(id); }
  else if (h.startsWith('part-')) html = chapterView(h.slice(5));
  else if (h === 'glossary') { html = glossaryView(); init = initGlossary; }
  else if (h === 'formulas') html = formulasView();
  else if (h === 'cards') { html = cardsView(); init = initCards; }
  else if (h === 'review' && hasQuizzes) { html = reviewView(); init = initReview; }
  else if (h === 'tools') { html = toolsView(); init = bindJumps; }
  else { html = homeView(); init = initHome; }
  app.innerHTML = html;
  $$('.nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + (h || 'home') || (h.startsWith('lesson-') || h.startsWith('part-')) && a.getAttribute('href') === '#home'));
  $$('[data-widget]', app).forEach(el => { const f = W[el.dataset.widget]; if (f) f(el); });
  $$('[data-practice]', app).forEach(initPractice);
  if (init) init();
  window.scrollTo(0, 0);
  const h1 = $('h1', app); if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
}
addEventListener('hashchange', route);

// ── الرئيسية
function homeView() {
  const ls = allLessons();
  const cur = findLesson(S.last);
  const cont = cur || ls.find(l => !mOf(l.id)) || ls[0];
  const curCh = cur ? cur.ch.key : '';
  const track = D.parts.map(p => {
    const c = D.chapters[String(p.n)];
    const open = p.status === 'open' && c;
    const here = open && String(p.n) === curCh;
    const dots = open ? `<span class="mdots" role="img" aria-label="${esc(c.lessons.map(l => `${l.n} ${mOf(l.id) ? LV[mOf(l.id)].t : 'بدون تقييم'}`).join('، '))}">${c.lessons.map(l => mDot(mOf(l.id))).join('')}</span>` : '';
    const inner = `<span class="num">${p.n}</span><span class="tt">${esc(p.title)}</span><span class="st">${open ? `${c.lessons.length} دروس${dots}` : 'قريبًا'}</span>${here ? '<span class="here">أنت هنا</span>' : ''}`;
    return `<li class="ph ${open ? 'open' : 'soon'}${here ? ' cur' : ''}">${open ? `<a class="box" href="#part-${p.n}">${inner}</a>` : `<div class="box">${inner}</div>`}</li>`;
  }).join('');
  const where = cont ? `<div class="where">
      <div class="wt"><span class="lab">${cur ? 'أنت في درس' : 'البداية من درس'}</span><a href="#lesson-${cont.id}"><b>${cont.n}</b> ${esc(cont.title)}</a><div class="wm"><span class="soft small">الفصل ${cont.ch.n} · ${esc(cont.ch.title)}</span>${mOf(cont.id) ? mBadge(cont.id) : ''}</div></div>
      <a class="btn" href="#lesson-${cont.id}">${cur ? 'متابعة الدرس' : 'إلى الدرس'} ←</a>
    </div>` : '';
  const cnt = k => ls.filter(l => k === 'none' ? !mOf(l.id) : mOf(l.id) === k).length;
  const filters = [['all', 'الكل', ls.length], ...['g', 'y', 'r'].map(k => [k, LV[k].t, cnt(k)]), ['none', 'بدون تقييم', cnt('none')]];
  const rows = ls.map(l => `<a class="lrow" href="#lesson-${l.id}" data-n="${l.n}" data-m="${mOf(l.id) || 'none'}" data-t="${esc(l.title + ' ' + l.idea)}"><span class="n">${l.n}</span><span><h3>${esc(l.title)}</h3><p>الفصل ${l.ch.n} · ${esc(l.ch.title)}</p></span><span class="meta">${mBadge(l.id)}</span></a>`).join('');
  return `<section class="wide hero">
    <h1>مرجع الدورة الشاملة لمنصة EASPM</h1>
    <p class="lead">شرح مبسّط ومرتّب لكل فصل، مع أدوات تفاعلية ${hasQuizzes ? 'واختبارات تشرح ليش الإجابة صح' : 'وأسئلة تدريب قصيرة داخل الدروس'}. كل فصل جديد ينضاف هنا.</p>
    ${where}
    <ol class="track" aria-label="فصول الدورة">${track}</ol>
    <p class="cap">ست مراحل تفصلها بوابات، مثل منهجية المشروع نفسها. النقاط الملوّنة تحت كل فصل هي تقييمك الذاتي لدروسه.</p>
  </section>
  <section class="wide" id="lessons"><h2>الدروس</h2>
    <div class="lfind">
      <input type="search" class="search" id="lq" inputmode="decimal" enterkeyhint="go" autocomplete="off" placeholder="رقم الدرس، مثل 4.2" aria-label="ابحث برقم الدرس">
      <div class="chips" role="group" aria-label="تصفية حسب التقييم الذاتي">${filters.map(([k, t, n], i) => `<button class="chip${i ? '' : ' on'}" data-f="${k}" aria-pressed="${i ? 'false' : 'true'}">${'gyr'.includes(k) && k.length === 1 ? mDot(k) : ''}${t}<span class="c">${n}</span></button>`).join('')}</div>
    </div>
    <div class="lidx">${rows}</div>
    <p class="empty" hidden aria-live="polite">ما فيه درس بهذا الرقم أو التقييم.</p>
  </section>
  <section class="wide"><h2>أدوات المراجعة</h2>
    <div class="grid4">
      <a class="tool" href="#tools"><b>الحاسبات والأدوات</b><span>القيمة المكتسبة، رادار الجدول، الالتزام، المخاطر</span></a>
      <a class="tool" href="#glossary"><b>القاموس</b><span>${glossary().length} مصطلحًا بالعربي والإنجليزي</span></a>
      <a class="tool" href="#formulas"><b>القوانين والقواعد</b><span>كل المعادلات والحدود في صفحة</span></a>
      ${hasQuizzes ? '<a class="tool" href="#review"><b>الاختبار الشامل</b><span>أسئلة عشوائية من كل الدروس</span></a>' : '<a class="tool" href="#cards"><b>بطاقات المراجعة</b><span>وجه للمصطلح ووجه لتعريفه</span></a>'}
    </div></section>`;
}
// البحث برقم الدرس + التصفية باللون، والشرطان يجتمعان (AND)
function initHome() {
  const q = $('#lq', app), rows = $$('.lidx .lrow', app), chips = $$('[data-f]', app), empty = $('.empty', app);
  let f = 'all';
  const apply = () => {
    const raw = q.value.trim(), t = normNum(raw), isNum = /^\d+(\.\d*)?$/.test(t);
    let shown = 0;
    rows.forEach(r => {
      const n = r.dataset.n;
      const okQ = !raw || (isNum ? (n === t || n.startsWith(t.includes('.') ? t : t + '.')) : r.dataset.t.includes(raw));
      const okF = f === 'all' || r.dataset.m === f;
      r.hidden = !(okQ && okF); if (!r.hidden) shown++;
    });
    empty.hidden = shown > 0;
  };
  q.addEventListener('input', apply);
  // Enter مع نتيجة وحيدة يفتح الدرس مباشرة
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { const vis = rows.filter(r => !r.hidden); if (vis.length === 1) location.hash = vis[0].getAttribute('href'); } });
  chips.forEach(c => c.addEventListener('click', () => {
    f = c.dataset.f;
    chips.forEach(x => { const on = x === c; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    apply();
  }));
}

// ── صفحة الفصل
function chapterView(key) {
  const c = D.chapters[key]; if (!c) return notFound();
  const rows = c.lessons.map(l => `<a class="lrow" href="#lesson-${l.id}"><span class="n">${l.n}</span><span><h3>${esc(l.title)}</h3><p>${esc(l.idea)}</p></span><span class="meta">${mBadge(l.id)}${!quizOf(l.id).length ? '' : `<br>${S.best[l.id] != null ? `أفضل نتيجة ${S.best[l.id]}/${quizOf(l.id).length}` : `${quizOf(l.id).length} أسئلة`}`}</span></a>`).join('');
  return `<section class="wrap lesson">
    <p class="crumb"><a href="#home">الفصول</a></p>
    <h1>الفصل ${c.n}: ${esc(c.title)}</h1>
    <p class="soft" style="font-size:18px">${esc(c.intro)}</p>
    <div class="keys">${c.keyNumbers.map(k => `<div><b>${esc(k.v)}</b><span>${esc(k.t)}</span></div>`).join('')}</div>
    <h2>الدروس</h2>
    <div>${rows}</div>
    ${chapterPager(key)}
    <p style="margin-top:24px;display:flex;gap:10px;flex-wrap:wrap"><a class="btn ghost" href="#tools">أدوات الفصل</a>${hasQuizzes ? '<a class="btn ghost" href="#review">اختبار شامل</a>' : '<a class="btn ghost" href="#cards">بطاقات المراجعة</a>'}</p>
  </section>`;
}

function chapterPager(key) {
  const cs = chapters(), i = cs.findIndex(c => c.key === key), prev = cs[i - 1], next = cs[i + 1];
  if (!prev && !next) return '';
  return `<nav class="pager" style="margin-top:28px">${prev ? `<a class="btn ghost" href="#part-${prev.key}">→ الفصل ${prev.n}</a>` : '<span></span>'}${next ? `<a class="btn ghost" href="#part-${next.key}">الفصل ${next.n} ←</a>` : '<span></span>'}</nav>`;
}

// ── صفحة الدرس
function lessonView(id) {
  const L = findLesson(id); if (!L) return notFound();
  S.last = id; save();
  const list = L.ch.lessons, i = list.findIndex(x => x.id === id), prev = list[i - 1], next = list[i + 1];
  return `<article class="wrap lesson">
    <p class="crumb"><a href="#part-${L.ch.key}">الفصل ${L.ch.n} · ${esc(L.ch.title)}</a></p>
    <h1><span class="ln">${L.n}</span>${esc(L.title)}</h1>
    <div class="idea"><span class="lab">الفكرة في جملة</span><p>${esc(L.idea)}</p></div>
    <p class="roles">لمن: <b>${esc(L.roles.for)}</b> · على الشاشة: <b>${esc(L.roles.screen)}</b> · إعداد مساحة العمل: <b>${esc(L.roles.setup)}</b></p>
    <nav class="chips scroll" aria-label="أجزاء الدرس">${L.parts.map((p, k) => `<button class="chip" data-jump="p${k}">${k + 1}. ${esc(p.title)}</button>`).join('')}<button class="chip" data-jump="sum">الخلاصة</button>${quizOf(id).length ? '<button class="chip" data-jump="quiz">الاختبار</button>' : ''}<button class="chip" data-jump="rate">تقييمك</button></nav>
    ${L.parts.map((p, k) => partHTML(p, k)).join('')}
    <section id="sum" class="sec"><h2>الخلاصة في خمس نقاط</h2><ol class="sumlist">${L.summary.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>
    ${quizOf(id).length ? `<section id="quiz" class="sec"><h2>اختبار الدرس</h2><p class="soft">${quizOf(id).length} أسئلة من اختبار الدرس. الخيارات مرتبة عشوائيًا، ومع كل إجابة شرح.</p><div class="quizhost"></div></section>` : `<p class="note small">اختبار هذا الدرس تجدونه في الأكاديمية نفسها، وهذه النسخة لا تتضمنه.</p>`}
    <section id="rate" class="sec rate"><h2>تقييمك الذاتي</h2>
      <p class="soft">بعد الدرس: كم أتقنته؟ التقييم يُحفظ في هذا المتصفح، ويلوّن الدرس في فهرس الرئيسية، ويمكن تغييره في أي وقت.</p>
      <div class="rates" role="group" aria-label="مستوى الإتقان">${['g', 'y', 'r'].map(k => `<button class="rt ${k}" data-m="${k}" aria-pressed="${mOf(id) === k}"><b>${mDot(k)}${LV[k].t}</b><span>${LV[k].d}</span></button>`).join('')}</div>
      <p class="rmsg small soft" aria-live="polite"></p>
    </section>
    <nav class="pager">${prev ? `<a class="btn ghost" href="#lesson-${prev.id}">→ ${prev.n} ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="btn ghost" href="#lesson-${next.id}">${next.n} ${esc(next.title)} ←</a>` : `<a class="btn ghost" href="#part-${L.ch.key}">العودة للفصل ←</a>`}</nav>
  </article>`;
}
function partHTML(p, k) {
  return `<section id="p${k}" class="sec">
    <p class="pn">الجزء ${k + 1}</p><h2>${esc(p.title)}</h2><p class="tag">${esc(p.tag)}</p>
    <div class="body">${p.body}</div>
    ${p.screen ? `<p class="screen"><span>وينها في المنصة؟</span>${esc(p.screen)}</p>` : ''}
    ${p.note ? `<aside class="note"><span class="lab">ملاحظة تسهّل الفهم</span><p>${esc(p.note)}</p></aside>` : ''}
    ${p.practice ? practiceHTML(p.practice) : ''}
    ${widgetsHTML(p.widget)}
  </section>`;
}
const widgetsHTML = w => [].concat(w || []).map(name => `<div class="widget" data-widget="${name}"></div>`).join('');
function practiceHTML(pr) {
  return `<div class="practice" data-practice data-a="${pr.a}"><span class="lab">سؤال قبل ما نكمل</span><p class="q">${esc(pr.q)}</p><div class="opts">${pr.opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div><div class="fb" hidden></div></div>`;
}
function initPractice(box) {
  const a = +box.dataset.a;
  box.addEventListener('click', e => {
    const b = e.target.closest('.opt'); if (!b || b.disabled) return;
    const i = +b.dataset.i, ok = i === a;
    $$('.opt', box).forEach(x => { x.disabled = true; const xi = +x.dataset.i; x.classList.add(xi === a ? 'ok' : x === b ? 'no' : 'dim'); });
    const pr = findPractice(box);
    const fb = $('.fb', box); fb.hidden = false;
    fb.innerHTML = `<p class="verdict ${ok ? 'g' : 'r'}">${ok ? 'إجابة صحيحة' : 'ليست هذه'}</p><p>${esc(pr ? pr.why : '')}</p>`;
  });
}
function findPractice(box) {
  const q = $('.q', box).textContent;
  for (const l of allLessons()) for (const p of l.parts) if (p.practice && p.practice.q === q) return p.practice;
  return null;
}
function bindJumps() {
  $$('[data-jump]', app).forEach(b => b.addEventListener('click', () => { const t = document.getElementById(b.dataset.jump); if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }));
}
function initLesson(id) {
  const L = findLesson(id); if (!L) return;
  bindJumps();
  // إبراز الجزء الحالي في شريط الأجزاء أثناء التمرير
  const chips = $$('.lesson > .chips [data-jump]', app);
  const io = new IntersectionObserver(es => {
    es.forEach(e => { if (e.isIntersecting) { chips.forEach(c => { const on = c.dataset.jump === e.target.id; c.classList.toggle('on', on); if (on) c.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }); } });
  }, { rootMargin: '-130px 0px -60% 0px' });
  chips.forEach(c => { const t = document.getElementById(c.dataset.jump); if (t) io.observe(t); });
  cleanups.push(() => io.disconnect());
  // التقييم الذاتي: الضغط على نفس اللون مرة ثانية يلغي التقييم
  const rts = $$('.rt', app), msg = $('.rmsg', app);
  rts.forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.m;
    if (S.m[id] === k) delete S.m[id]; else S.m[id] = k;
    save();
    rts.forEach(x => x.setAttribute('aria-pressed', x.dataset.m === S.m[id]));
    msg.textContent = S.m[id] ? `انحفظ: ${LV[k].t}. يظهر الدرس بهذا اللون في فهرس الرئيسية.` : 'انلغى التقييم.';
  }));
  const qh = $('.quizhost', app); if (qh) runQuiz(qh, quizOf(id), id);
}

// ── الاختبار (لكل درس)
function qCard(q, qi, order) {
  return `<div class="qcard" data-q="${qi}"><p class="q"><span class="qn">${qi + 1}</span>${esc(q.q)}</p><div class="opts">${order.map(oi => `<button class="opt" data-oi="${oi}">${esc(q.opts[oi][0])}</button>`).join('')}</div><div class="fb" hidden></div></div>`;
}
function answerCard(card, q, b) {
  const oi = +b.dataset.oi, ok = oi === q.a;
  $$('.opt', card).forEach(x => { x.disabled = true; const xi = +x.dataset.oi; x.classList.add(xi === q.a ? 'ok' : x === b ? 'no' : 'dim'); });
  const fb = $('.fb', card); fb.hidden = false;
  fb.innerHTML = `<p class="verdict ${ok ? 'g' : 'r'}">${ok ? 'إجابة صحيحة' : 'إجابة غير صحيحة'}</p><p>${esc(q.why)}</p>${!ok && q.opts[oi][1] ? `<p class="soft">عن اختيارك: ${esc(q.opts[oi][1])}</p>` : ''}`;
  return ok;
}
function runQuiz(host, qs, key) {
  let answered = 0, right = 0;
  host.innerHTML = `<p class="qscore" aria-live="polite"></p>` + qs.map((q, qi) => qCard(q, qi, shuffle(q.opts.map((_, i) => i)))).join('') + `<div class="qend" hidden></div>`;
  const score = $('.qscore', host);
  const upd = () => { score.textContent = `الإجابات ${answered} من ${qs.length} · الصحيح ${right}`; };
  upd();
  host.onclick = e => {
    const again = e.target.closest('[data-again]');
    if (again) { runQuiz(host, qs, key); host.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); return; }
    const b = e.target.closest('.opt'); if (!b || b.disabled) return;
    const card = b.closest('.qcard'); const q = qs[+card.dataset.q];
    answered++; if (answerCard(card, q, b)) right++; upd();
    if (answered === qs.length) {
      S.best[key] = Math.max(S.best[key] || 0, right); save();
      const end = $('.qend', host); end.hidden = false;
      const msg = right === qs.length ? 'ممتاز! كل الإجابات صحيحة.' : right >= qs.length - 2 ? 'قريبة جدًا. الباقي في شرح الأسئلة الغلط.' : 'الخطوة الجاية: مراجعة أجزاء الدرس ثم محاولة ثانية.';
      end.innerHTML = `<p class="big">${right}/${qs.length}</p><p>${msg} أفضل نتيجة لك: ${S.best[key]}/${qs.length}.</p><button class="btn" data-again>إعادة الاختبار</button>`;
    }
  };
}

// ── الأدوات
function toolsView() {
  const byCh = chapters().map(c => {
    const blocks = c.lessons.flatMap(l => l.parts.map(p => p.widget ? `<section class="sec"><p class="pn">${l.n} · ${esc(l.title)}</p><h2>${esc(p.title)}</h2>${widgetsHTML(p.widget)}<p><a href="#lesson-${l.id}">الشرح كامل في الدرس ←</a></p></section>` : '')).join('');
    return blocks ? `<h2 class="chh" id="tools-${c.key}">الفصل ${c.n}: ${esc(c.title)}</h2>${blocks}` : '';
  }).join('');
  const jump = chapters().length > 1 ? `<nav class="chips scroll" aria-label="الفصول">${chapters().map(c => `<button class="chip" data-jump="tools-${c.key}">الفصل ${c.n}</button>`).join('')}</nav>` : '';
  return `<section class="wrap lesson"><h1>الحاسبات والأدوات</h1><p class="soft">كل الأدوات التفاعلية من الدروس في مكان واحد. الأرقام في الأمثلة توضيحية.</p>${jump}${byCh}</section>`;
}

// ── القاموس
function glossaryView() {
  const ls = allLessons();
  return `<section class="wrap lesson"><h1>القاموس</h1><p class="soft">المصطلحات بالعربي والإنجليزي، مع تعريف بسيط.</p>
    <input class="search" type="search" placeholder="بحث بالعربي أو الإنجليزي أو الاختصار" aria-label="بحث">
    <div class="chips scroll" style="margin-top:10px"><button class="chip on" data-f="">الكل</button>${ls.map(l => `<button class="chip" data-f="${l.id}">${l.n}</button>`).join('')}</div>
    <div class="terms"></div><p class="soft empty" hidden>ما فيه نتائج.</p></section>`;
}
function initGlossary() {
  const box = $('.terms', app), input = $('.search', app), empty = $('.empty', app);
  let f = '';
  const lname = id => { const l = findLesson(id); return l ? l.n : ''; };
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    const items = glossary().filter(t => (!f || t.l === f) && (!q || [t.ar, t.en, t.ab || '', t.d].join(' ').toLowerCase().includes(q)));
    box.innerHTML = items.map(t => `<div class="term"><h3>${esc(t.ar)}${t.ab ? `<span class="ab">${esc(t.ab)}</span>` : ''}<span class="en">${esc(t.en)}</span></h3><p>${esc(t.d)}</p><a class="small soft" href="#lesson-${t.l}">الدرس ${lname(t.l)}</a></div>`).join('');
    empty.hidden = items.length > 0;
  };
  input.addEventListener('input', draw);
  $$('[data-f]', app).forEach(b => b.addEventListener('click', () => { f = b.dataset.f; $$('[data-f]', app).forEach(x => x.classList.toggle('on', x === b)); draw(); }));
  draw();
}

// ── القوانين
function formulasView() {
  const blocks = chapters().flatMap(c => (c.formulas || []).map(fm => `<h2>${esc(fm.title)}</h2><table><thead><tr><th>البند</th><th>القاعدة</th>${fm.rows.some(r => r[2] && !['red', 'amber', 'green'].includes(r[2])) ? '<th>المعنى</th>' : ''}</tr></thead><tbody>${fm.rows.map(r => {
    const st = ['red', 'amber', 'green'].includes(r[2]);
    const isF = /[A-Z]/.test(r[1]) && !/[؀-ۿ]/.test(r[1]);
    return `<tr><td>${st ? `<span class="stat ${r[2]}">${esc(r[0])}</span>` : `<b>${esc(r[0])}</b>`}</td><td class="${isF ? 'f' : ''}">${esc(r[1])}</td>${r[2] && !st ? `<td>${esc(r[2])}</td>` : ''}</tr>`;
  }).join('')}</tbody></table><p class="small soft" style="margin-top:-18px"><a href="#lesson-${fm.l}">من الدرس ${findLesson(fm.l) ? findLesson(fm.l).n : ''}</a></p>`)).join('');
  return `<section class="wrap lesson"><h1>القوانين والقواعد</h1><p class="soft">كل المعادلات والحدود في صفحة واحدة، للمراجعة السريعة.</p>${blocks}</section>`;
}

// ── بطاقات المراجعة
function cardsView() {
  return `<section class="wrap lesson"><h1>بطاقات المراجعة</h1><p class="soft">ضغطة على البطاقة تقلبها، والأسهم في لوحة المفاتيح تنقل بين البطاقات.</p>
    <div class="chips scroll"><button class="chip on" data-f="">الكل</button>${allLessons().map(l => `<button class="chip" data-f="${l.id}">${l.n}</button>`).join('')}</div>
    <button class="flash" aria-live="polite"></button>
    <div class="ctrl"><button class="btn ghost" data-prev>→ السابقة</button><span class="small soft count"></span><button class="btn ghost" data-shuf>خلط</button><button class="btn" data-next>التالية ←</button></div></section>`;
}
function initCards() {
  const card = $('.flash', app), count = $('.count', app);
  let f = '', list = glossary(), i = 0, back = false;
  const draw = () => {
    if (!list.length) { card.innerHTML = '<span>ما فيه بطاقات</span>'; return; }
    const t = list[i];
    card.classList.toggle('back', back);
    card.innerHTML = back ? `<span><span class="f2">${esc(t.d)}</span><br><span class="small soft" dir="ltr">${esc(t.en)}</span></span>` : `<span><span class="f1">${esc(t.ar)}</span>${t.ab ? `<br><span class="ab">${esc(t.ab)}</span>` : ''}<br><span class="small soft">ضغطة تكشف التعريف</span></span>`;
    count.textContent = `${i + 1} / ${list.length}`;
  };
  const go = d => { if (!list.length) return; i = (i + d + list.length) % list.length; back = false; draw(); };
  card.addEventListener('click', () => { back = !back; draw(); });
  $('[data-next]', app).addEventListener('click', () => go(1));
  $('[data-prev]', app).addEventListener('click', () => go(-1));
  $('[data-shuf]', app).addEventListener('click', () => { list = shuffle(list); i = 0; back = false; draw(); });
  $$('[data-f]', app).forEach(b => b.addEventListener('click', () => { f = b.dataset.f; $$('[data-f]', app).forEach(x => x.classList.toggle('on', x === b)); list = glossary().filter(t => !f || t.l === f); i = 0; back = false; draw(); }));
  const key = e => { if (e.target.closest('input')) return; if (e.key === 'ArrowLeft') go(1); if (e.key === 'ArrowRight') go(-1); };
  addEventListener('keydown', key); cleanups.push(() => removeEventListener('keydown', key));
  draw();
}

// ── الاختبار الشامل
function reviewView() {
  return `<section class="wrap lesson"><h1>الاختبار الشامل</h1><p class="soft">أسئلة عشوائية من اختبارات الدروس، سؤال بعد سؤال.${S.reviewBest ? ` أفضل نتيجة سابقة: ${esc(S.reviewBest)}.` : ''}</p>
    <div class="form" style="max-width:520px"><label>الدروس<select class="rv-l"><option value="">كل الدروس المتاحة</option>${allLessons().map(l => `<option value="${l.id}">${l.n} ${esc(l.title)}</option>`).join('')}</select></label>
    <label>عدد الأسئلة<select class="rv-n"><option value="10">10 أسئلة</option><option value="999">كل الأسئلة</option></select></label></div>
    <p style="margin-top:14px"><button class="btn" data-start>بدء الاختبار</button></p><div class="rv"></div></section>`;
}
function initReview() {
  const host = $('.rv', app);
  $('[data-start]', app).addEventListener('click', () => {
    const lf = $('.rv-l', app).value, n = +$('.rv-n', app).value;
    const pool = allLessons().filter(l => !lf || l.id === lf).flatMap(l => quizOf(l.id).map(q => Object.assign({ lesson: l }, q)));
    const qs = shuffle(pool).slice(0, n);
    let i = 0, right = 0; const wrong = [];
    const show = () => {
      if (i >= qs.length) {
        const res = `${right}/${qs.length}`; S.reviewBest = res; save();
        host.innerHTML = `<div class="qend"><p class="big">${res}</p>${wrong.length ? `<p>دروس تحتاج مراجعة:</p><ul>${[...new Set(wrong.map(q => q.lesson.id))].map(id => { const l = findLesson(id); return `<li><a href="#lesson-${id}">${l.n} ${esc(l.title)}</a></li>`; }).join('')}</ul>` : '<p>كل الإجابات صحيحة.</p>'}<button class="btn" data-restart>اختبار جديد</button></div>`;
        return;
      }
      const q = qs[i];
      host.innerHTML = `<p class="qscore">السؤال ${i + 1} من ${qs.length} · الصحيح ${right} · <span class="soft">من الدرس ${q.lesson.n}</span></p>${qCard(q, i, shuffle(q.opts.map((_, k) => k)))}<p class="nx" hidden><button class="btn" data-nx>${i + 1 < qs.length ? 'التالي ←' : 'النتيجة'}</button></p>`;
    };
    host.onclick = e => {
      if (e.target.closest('[data-restart]')) { $('[data-start]', app).click(); return; }
      if (e.target.closest('[data-nx]')) { i++; show(); host.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); return; }
      const b = e.target.closest('.opt'); if (!b || b.disabled) return;
      const q = qs[i]; if (answerCard(b.closest('.qcard'), q, b)) right++; else wrong.push(q);
      $('.qscore', host).firstChild.textContent = `السؤال ${i + 1} من ${qs.length} · الصحيح ${right} · `;
      $('.nx', host).hidden = false;
    };
    show();
  });
}
function notFound() { return `<section class="wrap lesson"><h1>الصفحة غير موجودة</h1><p><a class="btn" href="#home">العودة للفصول</a></p></section>`; }

// ── رسم على مقاس حقيقي
function drawFig(svg, fn) {
  const draw = () => { const W = svg.clientWidth, H = svg.clientHeight; if (W > 0 && H > 0) svg.innerHTML = fn(W, H); };
  const ro = new ResizeObserver(draw); ro.observe(svg); cleanups.push(() => ro.disconnect());
  return draw;
}
const statusOf = v => v < 0.90 ? 'red' : v < 0.97 ? 'amber' : 'green';
const statusName = { red: 'أحمر', amber: 'كهرماني', green: 'أخضر' };

// ── الأدوات التفاعلية
const W = {};

// نسبة الإنجاز من المعالم
W.milestones = el => {
  let rows = [{ w: 25, s: 2 }, { w: 25, s: 2 }, { w: 25, s: 1 }, { w: 25, s: 0 }];
  const names = ['قادم', 'جارٍ', 'منجز'];
  el.innerHTML = `<h3 class="wt">حاسبة نسبة الإنجاز من المعالم</h3><p class="soft small">مع كل تغيير في الوزن أو الحالة يبان كيف تُشتق النسبة.</p>
    <div class="resgrid"><div><p class="big res"></p><p class="small soft calc"></p></div><div class="rows"></div></div>
    <p class="presets"><button class="btn ghost" data-add>+ معلم</button><button class="btn ghost" data-reset>مثال الدرس</button></p>`;
  const box = $('.rows', el);
  const draw = () => {
    box.innerHTML = rows.map((r, i) => `<div class="mrow"><span class="small">المعلم ${i + 1}</span><label class="small soft" style="display:flex;flex-direction:column">الوزن<input type="number" min="0" value="${r.w}" data-w="${i}" inputmode="decimal"></label><span class="seg">${[2, 1, 0].map(s => `<button data-r="${i}" data-s="${s}" class="${r.s === s ? 'on' : ''}">${names[s]}</button>`).join('')}</span><button class="x" data-del="${i}" aria-label="حذف المعلم ${i + 1}">×</button></div>`).join('');
    calc();
  };
  const calc = () => {
    const tot = rows.reduce((a, r) => a + (+r.w || 0), 0);
    const got = rows.reduce((a, r) => a + (+r.w || 0) * (r.s / 2), 0);
    $('.res', el).textContent = tot ? `${fmtN(got / tot * 100)}%` : '—';
    $('.calc', el).textContent = tot ? `المكتسب ${fmtN(got)} من مجموع أوزان ${fmtN(tot)}. المنجز بوزنه كامل، والجاري بنصفه، والقادم صفر.` : 'المعالم تحتاج وزنًا أكبر من صفر.';
  };
  el.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.s != null) { rows[+t.dataset.r].s = +t.dataset.s; draw(); }
    else if (t.dataset.del != null) { rows.splice(+t.dataset.del, 1); draw(); }
    else if (t.hasAttribute('data-add')) { rows.push({ w: 25, s: 0 }); draw(); }
    else if (t.hasAttribute('data-reset')) { rows = [{ w: 25, s: 2 }, { w: 25, s: 2 }, { w: 25, s: 1 }, { w: 25, s: 0 }]; draw(); }
  });
  el.addEventListener('input', e => { const t = e.target; if (t.dataset.w != null) { rows[+t.dataset.w].w = +t.value; calc(); } });
  draw();
};

// حاسبة القيمة المكتسبة + منحنى S
W.ev = el => {
  const presets = [
    { n: 'متأخر لكن كفؤ', v: [400, 100, 80, 76] },
    { n: 'مثال لون الحالة (1.10 و0.88)', v: [400, 100, 110, 125] },
    { n: 'مثال الغرف العشر', v: [50, 10, 8, 9] },
    { n: 'على المسار', v: [400, 150, 148, 150] }
  ];
  const lab = ['الميزانية عند الإنجاز BAC', 'القيمة المخططة حتى اليوم PV', 'القيمة المكتسبة EV', 'التكلفة الفعلية AC'];
  el.innerHTML = `<h3 class="wt">حاسبة القيمة المكتسبة</h3><p class="soft small">الأرقام تنفع بأي وحدة (ألف ريال مثلًا)، وفيه أمثلة توضيحية جاهزة.</p>
    <div class="presets">${presets.map((p, i) => `<button class="chip" data-p="${i}">${esc(p.n)}</button>`).join('')}</div>
    <div class="resgrid"><div class="form">${lab.map((l, i) => `<label>${l}<input type="number" min="0" step="any" inputmode="decimal" data-k="${i}" value="${presets[0].v[i]}"></label>`).join('')}</div>
    <div><span class="stat st"></span><div class="mwrap"><div class="meter"><i style="width:37.5%;background:var(--red)"></i><i style="width:8.75%;background:var(--amber)"></i><i style="width:53.75%;background:var(--green)"></i></div><span class="mk"></span></div>
    <div class="ticks"><span style="left:0%;transform:none">0.60</span><span style="left:37.5%">0.90</span><span style="left:46.25%">0.97</span><span style="left:100%;transform:translateX(-100%)">1.40</span></div>
    <p class="explain" style="margin-top:8px"></p></div></div>
    <dl class="kpis"></dl>
    <div class="fig"><svg role="img" aria-label="منحنى القيمة المخططة والمكتسبة والتكلفة الفعلية"></svg></div>
    <div class="legend"><span><i style="border-top-style:dashed;border-color:var(--soft)"></i>القيمة المخططة PV</span><span><i style="border-color:var(--green)"></i>القيمة المكتسبة EV</span><span><i style="border-color:var(--red)"></i>التكلفة الفعلية AC</span><span>الخط العمودي: تاريخ الحالة · المنحنى مكبّر حوله</span></div>`;
  const inputs = $$('[data-k]', el);
  let v = presets[0].v.slice();
  const Sx = t => { const f = x => 1 / (1 + Math.exp(-9 * (x - 0.5))); return (f(t) - f(0)) / (f(1) - f(0)); };
  const invS = y => { let lo = 0, hi = 1; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (Sx(m) < y) lo = m; else hi = m; } return (lo + hi) / 2; };
  const redraw = drawFig($('svg', el), (Wd, H) => {
    const [BAC, PV, EV, AC] = v;
    if (!(BAC > 0 && PV > 0)) return '';
    const pl = 10, pr = 30, pt = 14, pb = 22;
    const ts = invS(Math.min(PV / BAC, 0.995));
    const top = Math.max(PV, EV, AC) * 1.6;
    const xe = top >= BAC ? 1 : Math.max(invS(top / BAC), ts + 0.08);
    const ymax = Math.max(BAC * Sx(xe), EV, AC, PV) * 1.08;
    const X = t => pl + t / xe * (Wd - pl - pr), Y = y => H - pb - y / ymax * (H - pt - pb);
    const path = (fn, a, b) => { let d = ''; for (let k = 0; k <= 50; k++) { const t = a + (b - a) * k / 50; d += (k ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(fn(t)).toFixed(1); } return d; };
    const pvT = BAC * Sx(ts);
    const yEV = Y(EV), yAC = Y(AC);
    let lEV = yEV, lAC = yAC; if (Math.abs(lEV - lAC) < 16) { if (lEV <= lAC) { lEV -= 8; lAC += 8; } else { lEV += 8; lAC -= 8; } }
    const xs = X(ts);
    return `<g font-size="12" font-weight="700" direction="ltr">
      <line x1="${pl}" x2="${Wd - pr}" y1="${H - pb}" y2="${H - pb}" stroke="var(--concrete)"/>
      <line x1="${xs}" x2="${xs}" y1="${pt}" y2="${H - pb}" stroke="var(--concrete)" stroke-dasharray="3 4"/>
      <path d="${path(t => BAC * Sx(t), 0, xe)}" fill="none" stroke="var(--soft)" stroke-width="2" stroke-dasharray="6 5"/>
      ${AC > 0 ? `<path d="${path(t => AC * Sx(t) / Sx(ts), 0, ts)}" fill="none" stroke="var(--red)" stroke-width="2.5"/>` : ''}
      ${EV > 0 ? `<path d="${path(t => EV * Sx(t) / Sx(ts), 0, ts)}" fill="none" stroke="var(--green)" stroke-width="2.5"/>` : ''}
      <line x1="${xs - 8}" x2="${xs - 8}" y1="${Y(pvT)}" y2="${yEV}" stroke="var(--ink)" stroke-width="2"/>
      <text x="${xs - 13}" y="${(Y(pvT) + yEV) / 2 + 4}" text-anchor="end" fill="var(--ink)">SV</text>
      <line x1="${xs + 8}" x2="${xs + 8}" y1="${yEV}" y2="${yAC}" stroke="var(--ink)" stroke-width="2"/>
      <text x="${xs + 13}" y="${(yEV + yAC) / 2 + 4}" fill="var(--ink)">CV</text>
      <text x="${X(xe) + 4}" y="${Y(BAC * Sx(xe)) + 4}" fill="var(--soft)">PV</text>
      <circle cx="${xs}" cy="${Y(pvT)}" r="3.5" fill="var(--soft)"/><circle cx="${xs}" cy="${yEV}" r="4" fill="var(--green)"/><circle cx="${xs}" cy="${yAC}" r="4" fill="var(--red)"/>
      <text x="${xs + 40}" y="${lEV + 4}" fill="var(--green)">EV</text><text x="${xs + 40}" y="${lAC + 4}" fill="var(--red)">AC</text>
    </g>`;
  });
  const calc = () => {
    const [BAC, PV, EV, AC] = v;
    const SPI = EV / PV, CPI = EV / AC, SV = EV - PV, CV = EV - AC, EAC = BAC / CPI, ETC = EAC - AC, VAC = BAC - EAC;
    const TCPI = BAC > AC ? (BAC - EV) / (BAC - AC) : NaN;
    const worst = Math.min(SPI, CPI), st = statusOf(worst);
    const stEl = $('.st', el);
    if (!Number.isFinite(worst)) { stEl.className = 'stat st'; stEl.textContent = 'الأرقام لازم تكون أكبر من صفر'; }
    else { stEl.className = `stat st ${st}`; stEl.textContent = `الحالة: ${statusName[st]} · أسوأ المؤشرين ${fmt(worst)}`; }
    $('.mk', el).style.left = Number.isFinite(worst) ? `${Math.max(0, Math.min(1, (worst - 0.6) / 0.8)) * 100}%` : '0%';
    const sched = SPI >= 1 ? 'على الجدول أو متقدّم عليه' : 'متأخر عن الجدول';
    const cost = CPI >= 1 ? 'وكل ريال يُصرف يجيب عملًا قيمته ريال أو أكثر' : 'ويصرف أكثر من قيمة العمل المنجز';
    const tcH = !Number.isFinite(TCPI) ? 'الميزانية صُرفت كلها، فلا يمكن حساب TCPI.' : TCPI > 1 ? `ولإنهاء العمل ضمن الميزانية لازم يرفع كفاءته إلى <bdi dir="ltr">${fmt(TCPI)}</bdi> من الآن.` : `ويقدر يخلص ضمن الميزانية حتى بكفاءة <bdi dir="ltr">${fmt(TCPI)}</bdi>.`;
    $('.explain', el).innerHTML = Number.isFinite(worst) ? `المشروع ${sched} (<bdi dir="ltr">SPI ${fmt(SPI)}</bdi>) ${cost} (<bdi dir="ltr">CPI ${fmt(CPI)}</bdi>). ${tcH}` : '';
    const k = [['SPI', 'أداء الجدول', fmt(SPI)], ['CPI', 'أداء التكلفة', fmt(CPI)], ['SV', 'انحراف الجدول', fmtN(SV)], ['CV', 'انحراف التكلفة', fmtN(CV)], ['EAC', 'التقدير عند الإنجاز', fmtN(EAC)], ['ETC', 'التقدير للإتمام', fmtN(ETC)], ['VAC', 'الانحراف عند الإنجاز', fmtN(VAC)], ['TCPI', 'الكفاءة اللازمة', fmt(TCPI)]];
    $('.kpis', el).innerHTML = k.map(r => `<div><dt>${r[0]}<small>${r[1]}</small></dt><dd>${r[2]}</dd></div>`).join('');
    redraw();
  };
  el.addEventListener('input', e => { const t = e.target; if (t.dataset.k != null) { v[+t.dataset.k] = parseFloat(t.value); calc(); } });
  el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; v = presets[+b.dataset.p].v.slice(); inputs.forEach((x, i) => x.value = v[i]); calc(); });
  calc();
};

// رادار مخاطر الجدول
W.radar = el => {
  const checks = [
    ['تجاوز التوقع 10 أيام فأكثر، أو بعد الموعد الملتزم به', 'h'], ['مهام حرجة متأخرة 15 نقطة فأكثر', 'h'], ['مهام تجاوزت موعدها وإحداها حرجة', 'h'],
    ['مهام حرجة لم تبدأ وتبدأ خلال 10 أيام عمل', 'm'], ['أشخاص فوق طاقتهم في مشروع فيه عمل حرج', 'm'], ['معلم في خطر: تأخر 10 أيام فأكثر', 'h'],
    ['تعارض الارتباطات', 'l'], ['مخاطر مفتوحة في السجل درجتها المتأصلة 12 فأكثر', 'm']
  ];
  const sevName = { h: 'عالية', m: 'متوسطة', l: 'منخفضة' };
  el.innerHTML = `<h3 class="wt">حاسبة رادار الجدول</h3><p class="soft small">المدخلات: الفحوص التي ظهرت، وأيام الانزلاق.</p>
    <div class="presets"><button class="chip" data-p="a">تأخر 10 أيام وحده</button><button class="chip" data-p="b">+ مهمة حرجة متأخرة</button><button class="chip" data-p="c">نتيجتان عاليتان فقط</button><button class="chip" data-p="z">تصفير</button></div>
    <div class="resgrid"><div><label class="small soft" style="display:flex;flex-direction:column;gap:4px">أيام العمل التي يتأخر فيها التوقع عن الخطة<input type="number" min="0" value="0" class="days" inputmode="numeric"></label>
    <ul class="checks">${checks.map((c, i) => `<li><label><input type="checkbox" data-c="${i}"><span>${i + 1}. ${c[0]}</span><span class="sev ${c[1]}">${sevName[c[1]]}</span></label></li>`).join('')}</ul></div>
    <div><p class="big score">0</p><span class="stat st"></span><p class="small soft brk" style="margin-top:10px"></p>
    <div class="mwrap"><div class="meter"><i style="width:22%;background:var(--green)"></i><i style="width:33%;background:var(--amber)"></i><i style="width:45%;background:var(--red)"></i></div><span class="mk"></span></div>
    <div class="ticks"><span style="left:0;transform:none">0</span><span style="left:22%">22</span><span style="left:55%">55</span><span style="left:100%;transform:translateX(-100%)">100</span></div>
    <p class="small reason" style="margin-top:8px"></p></div></div>`;
  const boxes = $$('[data-c]', el), days = $('.days', el);
  const calc = () => {
    const d = Math.max(0, +days.value || 0);
    if (d >= 10) boxes[0].checked = true;
    let h = 0, m = 0, l = 0;
    boxes.forEach((b, i) => { if (b.checked) { const s = checks[i][1]; if (s === 'h') h++; else if (s === 'm') m++; else l++; } });
    const slip = Math.min(2 * d, 30), score = 26 * h + 13 * m + 5 * l + slip, results = h + m + l;
    const st = score >= 55 || h >= 2 ? 'red' : score >= 22 || results >= 1 ? 'amber' : 'green';
    $('.score', el).textContent = score;
    const s = $('.st', el); s.className = `stat st ${st}`; s.textContent = statusName[st];
    $('.brk', el).textContent = `${h} عالية × 26 + ${m} متوسطة × 13 + ${l} منخفضة × 5 + انزلاق ${slip}${2 * d > 30 ? ' (الحد 30)' : ''}`;
    $('.mk', el).style.left = `${Math.min(score, 100)}%`;
    $('.reason', el).textContent = st === 'red' ? (h >= 2 ? 'أحمر لأن فيه نتيجتين عاليتين أو أكثر، مهما كان المجموع.' : 'أحمر لأن الدرجة 55 فأكثر.') : st === 'amber' ? (score >= 22 ? 'كهرماني لأن الدرجة 22 فأكثر.' : 'كهرماني لأن الرادار وجد نتيجة واحدة على الأقل.') : 'أخضر: الرادار لم يجد أي نتيجة.';
    $('.reason', el).className = `small reason ${st}`;
  };
  el.addEventListener('change', calc); el.addEventListener('input', calc);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    const p = b.dataset.p; boxes.forEach(x => x.checked = false);
    days.value = p === 'a' || p === 'b' ? 10 : 0;
    if (p === 'b') boxes[1].checked = true;
    if (p === 'c') { boxes[1].checked = true; boxes[5].checked = true; }
    calc();
  });
  calc();
};

// درجة الالتزام
W.commit = el => {
  const f = [['المخرجات المطلوبة', 6], ['منها معفاة بموافقة', 0], ['المخرجات المنجزة', 1], ['البوابات المستحقة', 2], ['المجتازة بقرار مضي أو مشروط', 1]];
  el.innerHTML = `<h3 class="wt">حاسبة درجة الالتزام</h3><p class="soft small">الالتزام = 0.60 × المخرجات + 0.40 × البوابات</p>
    <div class="presets"><button class="chip" data-p="a">مثال الدرس</button><button class="chip" data-p="b">إعفاء معتمد</button><button class="chip" data-p="c">لا بوابة مستحقة بعد</button><button class="chip" data-p="d">لا شيء يُقاس</button></div>
    <div class="resgrid"><div class="form">${f.map((x, i) => `<label>${x[0]}<input type="number" min="0" step="1" inputmode="numeric" data-k="${i}" value="${x[1]}"></label>`).join('')}</div>
    <div><p class="big res"></p><div class="cmp"></div><p class="small soft how"></p></div></div>`;
  const inputs = $$('[data-k]', el);
  const sets = { a: [6, 0, 1, 2, 1], b: [6, 1, 5, 2, 2], c: [6, 0, 2, 0, 0], d: [0, 0, 0, 0, 0] };
  const calc = () => {
    let [req, wv, done, due, pass] = inputs.map(x => Math.max(0, Math.floor(+x.value || 0)));
    const den = Math.max(0, req - wv); done = Math.min(done, den); pass = Math.min(pass, due);
    const dP = den > 0 ? done / den : null, gP = due > 0 ? pass / due : null;
    let tot = null, how;
    if (dP != null && gP != null) { tot = 0.6 * dP + 0.4 * gP; how = `<bdi dir="ltr">0.6 × (${done} ÷ ${den}) + 0.4 × (${pass} ÷ ${due})</bdi>`; }
    else if (dP != null) { tot = dP; how = `لا بوابة مستحقة بعد، فيخرج شطر البوابات وتصير المخرجات النسبة كلها: <bdi dir="ltr">${done} ÷ ${den}</bdi>`; }
    else if (gP != null) { tot = gP; how = `لا مخرجات تُحسب، فيخرج شطرها وتصير البوابات النسبة كلها: <bdi dir="ltr">${pass} ÷ ${due}</bdi>`; }
    else how = 'لا مخرج مطلوب ولا بوابة مستحقة: النتيجة «لا ينطبق»، لا صفر ولا مئة.';
    if (wv > 0 && den >= 0) how += ` · المعفاة (${wv}) خرجت من المقام.`;
    $('.res', el).textContent = tot == null ? 'لا ينطبق' : `${fmtN(tot * 100)}%`;
    $('.res', el).style.fontSize = tot == null ? '36px' : '';
    const row = (n, p, w) => `<div class="crow"><span>${n} <span class="soft small">(<bdi dir="ltr">${w}</bdi>)</span></span>${p == null ? '<span class="small soft">خرج من المعادلة</span><span></span>' : `<span class="bar"><i style="width:${p * 100}%"></i></span><b>${fmtN(p * 100)}%</b>`}</div>`;
    $('.cmp', el).innerHTML = row('المخرجات', dP, '60%') + row('البوابات', gP, '40%');
    $('.how', el).innerHTML = how;
  };
  el.addEventListener('input', calc);
  el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; sets[b.dataset.p].forEach((x, i) => inputs[i].value = x); calc(); });
  calc();
};

// مخطط الاستنفاد
W.burndown = el => {
  const shapes = {
    ok: { n: 'كما خُطط', d: [40, 37, 33, 29, 25, 21, 16, 12, 8, 4, 0], t: 'الخط الفعلي يمشي قريبًا من المثالي: الفريق يخلّص العمل بالوتيرة المخططة.' },
    slow: { n: 'فريق بطيء', d: [40, 38, 36, 34, 31, 29, 27, 25, 22, 20, 18], t: 'الخط ينزل، لكن أبطأ من المثالي. الفريق يشتغل لكن بسرعة أقل من المأمول، ومساعدته تكون في السرعة: تقليل النطاق أو إزالة ما يبطئه.' },
    stuck: { n: 'فريق عالق', d: [40, 36, 31, 27, 24, 24, 24, 24, 24, 24, 24], t: 'الخط نزل ثم استوى تمامًا فوق المثالي. هذا ليس بطئًا: الفريق توقف، والأرجح عنده عائق لازم ينشال. لهذا تعرض المنصة المنحنى لا نسبة.' }
  };
  let cur = 'stuck';
  el.innerHTML = `<h3 class="wt">قراءة شكل مخطط الاستنفاد</h3><p class="soft small">لكل شكل قراءته، والفرق المهم بين البطء والتوقف. بيانات توضيحية لسباق من عشرة أيام عمل.</p>
    <div class="presets">${Object.keys(shapes).map(k => `<button class="chip" data-s="${k}">${shapes[k].n}</button>`).join('')}</div>
    <div class="fig" style="min-height:220px"><svg role="img" aria-label="مخطط الاستنفاد"></svg></div>
    <div class="legend"><span><i style="border-top-style:dashed;border-color:var(--soft)"></i>المثالي</span><span><i style="border-color:var(--ink)"></i>الفعلي</span><span>المحور الرأسي: النقاط المتبقية</span></div>
    <p class="explain" style="margin-top:10px"></p>`;
  const redraw = drawFig($('svg', el), (Wd, H) => {
    const d = shapes[cur].d, pl = 30, pr = 12, pt = 12, pb = 24;
    const X = i => pl + i / 10 * (Wd - pl - pr), Y = v => H - pb - v / 42 * (H - pt - pb);
    const line = d.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
    return `<g font-size="11" fill="var(--soft)" direction="ltr">
      ${[0, 20, 40].map(v => `<line x1="${pl}" x2="${Wd - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
      <line x1="${X(0)}" y1="${Y(40)}" x2="${X(10)}" y2="${Y(0)}" stroke="var(--soft)" stroke-width="2" stroke-dasharray="6 5"/>
      <path d="${line}" fill="none" stroke="var(--ink)" stroke-width="3"/>
      ${d.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="3" fill="var(--ink)"/>`).join('')}
      <text x="${X(0)}" y="${H - 6}">يوم 1</text><text x="${X(10)}" y="${H - 6}" text-anchor="end">يوم 10</text></g>`;
  });
  const set = k => { cur = k; $$('[data-s]', el).forEach(b => b.classList.toggle('on', b.dataset.s === k)); $('.explain', el).textContent = shapes[k].t; redraw(); };
  el.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) set(b.dataset.s); });
  set(cur);
};

// السبب والحدث والنتيجة
W.cec = el => {
  el.innerHTML = `<h3 class="wt">كتابة المخاطرة كجملة</h3><p class="soft small">مع تعديل الأجزاء الثلاثة تنبني الجملة كاملة.</p>
    <div class="form" style="grid-template-columns:1fr"><label>بسبب... (السبب: حالة قائمة اليوم)<input type="text" data-k="0" value="وجود مختص تكامل واحد فقط في المشروع"></label>
    <label>قد يحدث... (الحدث: الشيء غير المؤكد)<input type="text" data-k="1" value="تأخر تسليم الواجهات"></label>
    <label>مما يؤدي إلى... (النتيجة: الأثر على الهدف)<input type="text" data-k="2" value="تأخير الإطلاق ثمانية أسابيع"></label></div>
    <p class="sentence" style="margin-top:14px"></p>
    <p class="small soft">وبعدها السؤال عن كل رد: هل يقلل السبب، أو يمنع الحدث، أو يحد من النتيجة؟</p>`;
  const ins = $$('[data-k]', el);
  const draw = () => { const v = ins.map(x => esc(x.value.trim() || '...')); $('.sentence', el).innerHTML = `بسبب <b>${v[0]}</b>، قد يحدث <b>${v[1]}</b>، مما يؤدي إلى <b>${v[2]}</b>.`; };
  el.addEventListener('input', draw); draw();
};

// مصفوفة المخاطر
W.risk = el => {
  let inh = [4, 4], res = [2, 3], resSet = true, open = true, mode = 'inh';
  el.innerHTML = `<h3 class="wt">مصفوفة الاحتمال × الأثر</h3><p class="soft small">اختيار نوع التقييم أولًا، ثم الضغط على خانة. الخانات المظللة 12 فأكثر.</p>
    <div class="presets"><button class="chip" data-m="inh">أحدد المتأصلة</button><button class="chip" data-m="res">أحدد المتبقية</button><button class="chip" data-clear>المتبقية: لم تُقيَّم</button><label class="chip" style="display:inline-flex;align-items:center;gap:6px"><input type="checkbox" class="open" checked> مفتوحة</label></div>
    <div class="resgrid"><div class="matrix" role="group" aria-label="الاحتمال في الصفوف والأثر في الأعمدة"></div>
    <div><p><span class="soft small">المتأصلة</span><br><b class="big vi" style="font-size:40px"></b></p><p><span class="soft small">المتبقية</span><br><b class="big vr" style="font-size:40px"></b></p><p class="radar"></p><p class="small soft">المثال: نقص الكفاءات المتخصصة في الذكاء الاصطناعي، متأصلة ⁦4 × 4 = 16⁩، ومتبقية 6.</p></div></div>
    <p class="small soft">إطار أسود = المتأصلة، وإطار أخضر = المتبقية. الصفوف للاحتمال (5 فوق)، والأعمدة للأثر (1 يسار).</p>`;
  const m = $('.matrix', el);
  const draw = () => {
    let h = '';
    for (let p = 5; p >= 1; p--) { h += `<span class="ax">${p}</span>`; for (let i = 1; i <= 5; i++) { const s = p * i; const cls = [s >= 12 ? 'hot' : '', inh[0] === p && inh[1] === i ? 'in' : '', resSet && res[0] === p && res[1] === i ? 'res' : ''].join(' '); h += `<button class="${cls}" data-p="${p}" data-i="${i}" aria-label="احتمال ${p} وأثر ${i}: ${s}">${s}</button>`; } }
    h += `<span></span>${[1, 2, 3, 4, 5].map(i => `<span class="ax">${i}</span>`).join('')}`;
    m.innerHTML = h;
    const si = inh[0] * inh[1];
    $('.vi', el).textContent = `${inh[0]} × ${inh[1]} = ${si}`;
    $('.vr', el).textContent = resSet ? `${res[0]} × ${res[1]} = ${res[0] * res[1]}` : '• لم تُقيَّم';
    const feeds = open && si >= 12;
    const r = $('.radar', el);
    r.className = `radar ${feeds ? 'red' : 'green'}`;
    r.textContent = !open ? 'مغلقة: الرادار يقرأ المخاطر المفتوحة فقط.' : feeds ? 'تغذّي رادار الجدول كنتيجة متوسطة، لأنها مفتوحة ومتأصلتها 12 فأكثر، أيًّا كانت المتبقية.' : 'لا تغذّي رادار الجدول، لأن متأصلتها أقل من 12.';
    $$('[data-m]', el).forEach(b => b.classList.toggle('on', b.dataset.m === mode));
  };
  el.addEventListener('click', e => {
    const c = e.target.closest('.matrix button'), mb = e.target.closest('[data-m]');
    if (c) { const v = [+c.dataset.p, +c.dataset.i]; if (mode === 'inh') inh = v; else { res = v; resSet = true; } draw(); }
    else if (mb) { mode = mb.dataset.m; draw(); }
    else if (e.target.closest('[data-clear]')) { resSet = false; draw(); }
  });
  $('.open', el).addEventListener('change', e => { open = e.target.checked; draw(); });
  draw();
};

// مستوى الخدمة للمشكلة
W.sla = el => {
  el.innerHTML = `<h3 class="wt">هل تجاوزت المشكلة مستوى الخدمة؟</h3><p class="soft small">القيم الافتراضية من مثال الدرس.</p>
    <div class="resgrid"><div class="form">
      <label>أيام مستوى الخدمة للأولوية<input type="number" min="1" value="7" data-k="sla" inputmode="numeric"></label>
      <label>الحالة<select data-k="st"><option value="open">مفتوحة (قيد التحليل أو المعالجة)</option><option value="done">محلولة أو مغلقة</option></select></label>
      <label>تاريخ التسجيل<input type="date" value="2026-10-29" data-k="from"></label>
      <label>تاريخ اليوم<input type="date" value="2026-11-12" data-k="to"></label>
      <label>التاريخ المستهدف للحل<input type="date" value="2026-12-01" data-k="tg"></label>
    </div><div><p><span class="soft small">العمر</span><br><b class="big age"></b></p><span class="stat st"></span><p class="msg" style="margin-top:10px"></p></div></div>`;
  const g = k => $(`[data-k="${k}"]`, el);
  const calc = () => {
    const from = new Date(g('from').value), to = new Date(g('to').value), sla = +g('sla').value || 0, open = g('st').value === 'open';
    const age = Math.round((to - from) / 864e5);
    const st = $('.st', el), msg = $('.msg', el);
    if (!Number.isFinite(age) || age < 0) { $('.age', el).textContent = '—'; st.className = 'stat st'; st.textContent = 'التواريخ فيها خطأ'; msg.textContent = ''; return; }
    $('.age', el).textContent = days(age);
    const br = open && age > sla;
    st.className = `stat st ${!open ? 'green' : br ? 'red' : 'green'}`;
    st.textContent = !open ? 'محلولة: توقف العدّ' : br ? 'متجاوزة' : 'ضمن مستوى الخدمة';
    msg.textContent = !open ? 'المشكلة المحلولة تبقى في السجل بسببها الجذري.' : br ? `عمرها ${days(age)}، وهو أكبر من مستوى الخدمة (${days(sla)}). والتاريخ المستهدف لا يوقف الساعة، والتجاوز لا يرتفع إلا بحل المشكلة أو إغلاقها.` : `باقي ${days(sla - age)} قبل التجاوز.`;
  };
  el.addEventListener('input', calc); el.addEventListener('change', calc); calc();
};

// ══════════ أدوات الفصل الرابع

// درجة المطابقة
W.match = el => {
  const presets = [
    { n: 'يحمل الشهادة المطلوبة', v: [2, 2, 4, 20, 'held'] },
    { n: 'الخبير المشغول', v: [2, 2, 5, 100, 'none'] },
    { n: 'المتاح', v: [2, 2, 4, 0, 'none'] },
    { n: 'نصف المهارات بنصف المستوى', v: [4, 2, 2.5, 0, 'none'] },
    { n: 'بلا الشهادة المطلوبة', v: [2, 2, 5, 0, 'missing'] }
  ];
  el.innerHTML = `<h3 class="wt">حاسبة درجة المطابقة</h3><p class="soft small">مع أي تعديل في بيانات المرشح تتغير الدرجة ومكوناتها مباشرة. أمثلة توضيحية.</p>
    <div class="presets">${presets.map((p, i) => `<button class="chip${i ? '' : ' on'}" data-p="${i}">${esc(p.n)}</button>`).join('')}</div>
    <div class="resgrid"><div class="form">
      <label>المهارات المطلوبة (عدد)<input type="number" min="1" step="1" inputmode="numeric" data-k="0"></label>
      <label>منها يحملها عند الحد الأدنى فأعلى<input type="number" min="0" step="1" inputmode="numeric" data-k="1"></label>
      <label>مستواه فيها (1 إلى 5)<input type="number" min="0" max="5" step="0.5" inputmode="decimal" data-k="2"></label>
      <label>نسبة استغلاله الحالية %<input type="number" min="0" step="5" inputmode="numeric" data-k="3"></label>
      <label style="grid-column:1/-1">الشهادات<select data-k="4"><option value="none">المنصب لا يطلب شهادة</option><option value="held">يطلب شهادة، والمرشح يحملها سارية</option><option value="missing">يطلب شهادة، والمرشح لا يحملها</option></select></label>
    </div><div><p class="big res"></p><div class="cmp"></div><p class="small soft how"></p></div></div>`;
  const ins = $$('[data-k]', el);
  const set = v => ins.forEach((x, i) => x.value = v[i]);
  const calc = () => {
    const R = Math.max(1, Math.floor(+ins[0].value || 1)), H = Math.min(R, Math.max(0, Math.floor(+ins[1].value || 0)));
    const L = Math.min(5, Math.max(0, +ins[2].value || 0)), U = Math.max(0, +ins[3].value || 0), c = ins[4].value;
    const cov = H / R, prof = L / 5, av = Math.max(0, 1 - U / 100), ce = c === 'held' ? 1 : 0;
    const sk = 60 * cov * prof, a = 25 * av, cp = 15 * ce;
    const res = $('.res', el);
    if (c === 'missing') { res.textContent = 'لا يظهر'; res.style.fontSize = '36px'; }
    else { res.textContent = fmtN(sk + a + cp); res.style.fontSize = ''; }
    const row = (n, v, max) => `<div class="crow"><span>${n} <span class="soft small">(<bdi dir="ltr">${max}</bdi>)</span></span><span class="bar"><i style="width:${v / max * 100}%"></i></span><b><bdi dir="ltr">${fmtN(v)}</bdi></b></div>`;
    $('.cmp', el).innerHTML = c === 'missing' ? '' : row('المهارات', sk, 60) + row('الإتاحة', a, 25) + row('الشهادات', cp, 15);
    $('.how', el).innerHTML = c === 'missing'
      ? 'الشهادة المطلوبة شرط إقصائي: لا يتراجع المرشح في الترتيب، بل لا يظهر في القائمة أصلًا.'
      : `التغطية <bdi dir="ltr">${H} ÷ ${R} = ${fmt(cov)}</bdi>، والإتقان <bdi dir="ltr">${L} ÷ 5 = ${fmt(prof)}</bdi>، والإتاحة <bdi dir="ltr">1 − ${fmt(U / 100)} = ${fmt(av)}</bdi>.${c === 'none' ? ' والمنصب لا يطلب شهادة، فحدها صفر للجميع وأعلى درجة ممكنة 85.' : ''}${U > 100 ? ' والاستغلال فوق 100%، فالإتاحة لا تنزل تحت الصفر.' : ''}`;
  };
  el.addEventListener('input', calc); el.addEventListener('change', calc);
  el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); set(presets[+b.dataset.p].v); calc(); });
  set(presets[0].v); calc();
};

// خريطة الحمل الأسبوعي (بيانات الدرس التوضيحية)
W.loadmap = el => {
  const rows = [['محلل', [60, 65, 90, 120, 130, 110, 95, 60]], ['معماري', [40, 50, 55, 60, 95, 90, 60, 50]], ['مدير مشروع', [95, 110, 140, 160, 120, 90, 65, 55]]];
  const cls = v => v > 100 ? 'r' : v >= 90 ? 'a' : 'g';
  el.innerHTML = `<h3 class="wt">أين ينكسر الحمل؟</h3><p class="soft small">حمل ثلاثة أشخاص أسبوعًا بأسبوع، نسبة من قدرة كل شخص. الضغط على أي خانة يشرحها. بيانات توضيحية من الدرس.</p>
    <div class="scroll"><table class="heat"><thead><tr><th></th>${[1, 2, 3, 4, 5, 6, 7, 8].map(w => `<th>${w}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r, ri) => `<tr><th>${r[0]}</th>${r[1].map((v, wi) => `<td><button class="hc ${cls(v)}" data-r="${ri}" data-w="${wi}">${v}%</button></td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="legend"><span><i style="border-color:var(--red)"></i>فوق الطاقة: أكثر من 100%</span><span><i style="border-color:var(--amber)"></i>قريب من الحد</span><span><i style="border-color:var(--green)"></i>مرتاح</span></div>
    <p class="explain" style="margin-top:10px"></p>`;
  const sum = rows.map(r => { const o = r[1].filter(v => v > 100).length; return `<b>${r[0]}</b>: ${o ? `فوق الطاقة ${weeksA(o)}، وذروته <bdi dir="ltr">${Math.max(...r[1])}%</bdi>` : `لا يتجاوز الحد أبدًا، وأقرب ما وصل <bdi dir="ltr">${Math.max(...r[1])}%</bdi>`}`; }).join('<br>');
  const ex = $('.explain', el); ex.innerHTML = sum;
  el.addEventListener('click', e => {
    const b = e.target.closest('.hc'); if (!b) return;
    $$('.hc', el).forEach(x => x.classList.toggle('sel', x === b));
    const r = rows[+b.dataset.r], v = r[1][+b.dataset.w];
    ex.innerHTML = `<b>${r[0]}، الأسبوع ${+b.dataset.w + 1}: <bdi dir="ltr">${v}%</bdi></b> ${v > 100 ? `فوق الطاقة بـ<bdi dir="ltr">${v - 100}</bdi> نقطة. هنا تقترح المنصة التسوية.` : v >= 90 ? 'قريب من الحد لكن لم يتجاوزه.' : 'ضمن طاقته براحة.'}<br><span class="soft small">${sum.replace(/<br>/g, ' · ')}</span>`;
  });
};

// تسوية الموارد
W.level = el => {
  let mode = 'float';
  el.innerHTML = `<h3 class="wt">تجربة التسوية</h3><p class="soft small">مهمة عندها تعارض في الموارد. كم تحتاج تنزاح، وكم فائضها الكلي؟</p>
    <div class="presets"><span class="seg"><button data-m="float" class="on">ضمن الفائض</button><button data-m="free">دون قيد</button></span></div>
    <div class="resgrid"><div class="form">
      <label>الإزاحة اللازمة لإزالة التعارض (أيام عمل)<input type="number" min="0" step="1" value="3" data-k="need" inputmode="numeric"></label>
      <label>الفائض الكلي للمهمة (أيام عمل)<input type="number" min="0" step="1" value="4" data-k="fl" inputmode="numeric"></label>
    </div><div><span class="stat st"></span><p class="msg" style="margin-top:10px"></p></div></div>`;
  const calc = () => {
    const need = Math.max(0, Math.floor(+$('[data-k="need"]', el).value || 0)), fl = Math.max(0, Math.floor(+$('[data-k="fl"]', el).value || 0));
    const st = $('.st', el), msg = $('.msg', el);
    if (mode === 'float') {
      if (need <= fl) { st.className = 'stat st green'; st.textContent = 'محلولة'; msg.innerHTML = `تنزاح ${need ? daysA(need) : 'صفرًا'} داخل فائضها، وموعد انتهاء المشروع لا يتحرك.`; }
      else { st.className = 'stat st amber'; st.textContent = 'غير محلولة'; msg.innerHTML = `تنزاح ${fl ? daysA(fl) : 'صفرًا'} فقط، بقدر فائضها، ولا يتحرك موعد الانتهاء. وفي «معاينة الموازنة» تحمل المهمة عبارة «يتطلب تحريك الإنهاء».`; }
    } else {
      const slip = Math.max(0, need - fl);
      st.className = `stat st ${slip ? 'red' : 'green'}`; st.textContent = slip ? `يتأخر الموعد ${daysA(slip)}` : 'الموعد ثابت';
      msg.innerHTML = `تنزاح ${need ? daysA(need) : 'صفرًا'} كاملة فيزول التعارض.${slip ? ` ولأنها أكثر من فائضها (${fl})، يتأخر موعد الانتهاء بالفرق، والمنصة تخبرك بمقداره.` : ' وهي ضمن فائضها، فلا يتأخر الموعد.'}`;
    }
    msg.innerHTML += '<br><span class="soft small">وفي الحالتين ترين الخطة قبل تطبيق أي شيء، ولا يتغير شيء حتى يطبّقها أحد.</span>';
  };
  el.addEventListener('input', calc);
  el.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; mode = b.dataset.m; $$('[data-m]', el).forEach(x => x.classList.toggle('on', x === b)); calc(); });
  calc();
};

// سيناريو ماذا لو
W.whatif = el => {
  const presets = [
    { n: 'حائزان مشغولان', v: [200, 120, 50, false] },
    { n: 'مثال الدرس داخل النافذة', v: [100, 0, 50, false] },
    { n: 'نفس المثال بلا نافذة', v: [100, 80, 50, false] },
    { n: 'لا أحد بالمستوى 3', v: [0, 0, 50, true] }
  ];
  el.innerHTML = `<h3 class="wt">سيناريو ماذا لو</h3><p class="soft small">طلب افتراضي وحكمه المباشر، ولا يُكتب شيء.</p>
    <div class="presets">${presets.map((p, i) => `<button class="chip${i ? '' : ' on'}" data-p="${i}">${esc(p.n)}</button>`).join('')}</div>
    <div class="resgrid"><div class="form">
      <label>مجموع قدرات الحائزين (المستوى 3+) %<input type="number" min="0" step="10" data-k="0" inputmode="numeric"></label>
      <label>حملهم الحالي داخل النافذة %<input type="number" min="0" step="10" data-k="1" inputmode="numeric"></label>
      <label>الطلب الافتراضي %<input type="number" min="0" step="10" data-k="2" inputmode="numeric"></label>
      <label class="small soft" style="flex-direction:row;align-items:center;gap:8px;margin-top:26px"><input type="checkbox" data-k="3" style="width:20px;height:20px"> لا أحد يحمل المهارة بالمستوى 3 فأعلى</label>
    </div><div><span class="stat st"></span><p class="line small" style="margin-top:10px"></p>
      <div class="mwrap"><div class="meter"><i style="width:57.1%;background:var(--green)"></i><i style="width:14.3%;background:var(--amber)"></i><i style="width:28.6%;background:var(--red)"></i></div><span class="mk"></span></div>
      <div class="ticks"><span style="left:0;transform:none">0</span><span style="left:57.1%">80</span><span style="left:71.4%">100</span><span style="left:100%;transform:translateX(-100%)">140</span></div>
      <p class="small soft" style="margin-top:8px">إسقاط افتراضي: لا يُكتب شيء، ولا إسناد ولا طلب ولا التزام.</p></div></div>`;
  const ins = $$('[data-k]', el);
  const set = v => { ins[0].value = v[0]; ins[1].value = v[1]; ins[2].value = v[2]; ins[3].checked = v[3]; };
  const calc = () => {
    const cap = Math.max(0, +ins[0].value || 0), cur = Math.max(0, +ins[1].value || 0), dem = Math.max(0, +ins[2].value || 0), none = ins[3].checked;
    const st = $('.st', el), line = $('.line', el), mk = $('.mk', el);
    if (none || cap === 0) { st.className = 'stat st red'; st.textContent = 'لا حائز'; line.textContent = 'ما في أحد يحمل المهارة بالمستوى الثالث فأعلى، فالحكم «لا حائز» مهما قالت الأرقام.'; mk.style.display = 'none'; return; }
    const r = (cur + dem) / cap * 100;
    const v = r <= 80 ? ['green', 'يتسع'] : r <= 100 ? ['amber', 'يضغط'] : ['red', 'يتجاوز'];
    st.className = `stat st ${v[0]}`; st.textContent = v[1];
    line.innerHTML = `الحمل بعد الطلب: <bdi dir="ltr">${cur}% + ${dem}% = ${cur + dem}% / ${cap}%</bdi>، أي <bdi dir="ltr">${fmtN(r)}%</bdi> من القدرة.${v[1] === 'يضغط' ? ' ممكن، لكن بدون متسع للمفاجأة التالية.' : ''}`;
    mk.style.display = ''; mk.style.left = `${Math.min(r, 140) / 140 * 100}%`;
  };
  el.addEventListener('input', calc); el.addEventListener('change', calc);
  el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); set(presets[+b.dataset.p].v); calc(); });
  set(presets[0].v); calc();
};

// أمر التغيير والتعديل: لا حساب مزدوج
W.changes = el => {
  const BASE_B = 10, BASE_C = 8, AMT = 0.8;
  let s;
  const reset = () => { s = { co: false, am: false, drafts: 0, log: [] }; };
  el.innerHTML = `<h3 class="wt">من يحرّك ماذا؟</h3><p class="soft small">الأفعال بالترتيب، ومع كل فعل يبان أي رقم يتحرك. أرقام توضيحية بالمليون ريال.</p>
    <div class="kpis" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><dt>ميزانية المشروع</dt><dd class="vb"></dd></div><div><dt>قيمة العقد الحالية<small class="vcf"></small></dt><dd class="vc"></dd></div></div>
    <div class="presets" style="margin-top:12px"><button class="btn ghost" data-a="draft">صياغة تعديل مسودة (+0.8)</button><button class="btn ghost" data-a="co">اعتماد أمر تغيير (+0.8)</button><button class="btn ghost" data-a="am">اعتماد التعديل المرتبط به (+0.8)</button><button class="btn ghost" data-a="reset">من البداية</button></div>
    <ol class="log small"></ol><p class="small soft nolink"></p>`;
  const draw = () => {
    const b = BASE_B + (s.co ? AMT : 0), c = BASE_C + (s.am ? AMT : 0);
    $('.vb', el).textContent = fmt(b, 1); $('.vc', el).textContent = fmt(c, 1);
    $('.vcf', el).innerHTML = `الأساس <bdi dir="ltr">${fmt(BASE_C, 1)} + ${fmt(s.am ? AMT : 0, 1)}</bdi> معتمد`;
    $('.log', el).innerHTML = s.log.map(x => `<li>${x}</li>`).join('');
    $('.nolink', el).textContent = s.am ? 'لولا الرابط بين التعديل وأمر التغيير، لارتفعت الميزانية 0.8 مرة ثانية إلى 11.6، ولاحتُسب القرار الواحد مرتين. هذا بالضبط ما يمنعه الرابط.' : '';
  };
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    const k = a.dataset.a;
    if (k === 'reset') reset();
    else if (k === 'draft') s.log.push('مسودة تعديل: لا يتحرك شيء. المسودة لا تدخل الرصيد.');
    else if (k === 'co') { if (s.co) s.log.push('أمر التغيير معتمد من قبل، والقرار الواحد لا يُحتسب مرتين.'); else { s.co = true; s.log.push('اعتماد أمر التغيير: ميزانية المشروع ترتفع 0.8، في المعاملة نفسها مع تغيير الحالة.'); } }
    else if (k === 'am') { if (!s.co) s.log.push('هذا التعديل مولود من أمر تغيير، فلازم يُعتمد أمر التغيير أولًا.'); else if (s.am) s.log.push('التعديل معتمد من قبل.'); else { s.am = true; s.log.push('اعتماد التعديل المرتبط: قيمة العقد ترتفع 0.8، والميزانية تبقى كما هي لأنها تحركت من قبل.'); } }
    draw();
  });
  reset(); draw();
};

// مسار المستخلص
W.claims = el => {
  const AMT = 3.4, PAID0 = 3.8, CONTRACT = 71.8;
  const stages = ['مقدَّم', 'قيد المراجعة', 'شهادة إنجاز', 'معتمد في اعتماد', 'مصروف'];
  const acts = [[['بدء المراجعة', 1]], [['إصدار شهادة الإنجاز', 2], ['إعادة للمقاول', 0]], [['رفع إلى منصة اعتماد', 3]], [['تأكيد الصرف', 4]], [['مستخلص جديد', 0]]];
  const notes = ['سجّلت المنصة طلب المقاول للدفع، ومنصرف المشروع لم يتغير.', 'المراجعة جارية: إما شهادة إنجاز، أو إعادة للمقاول.', 'صدرت شهادة الإنجاز باكتمال العمل، ولم يتحرك أي مال بعد.', 'الاعتماد النهائي ليس صرفًا. والفعل التالي مكتوب على البطاقة: «تأكيد الصرف».', 'تأكيد الصرف هو الفعل الملزم: أُضيف المبلغ إلى منصرف المشروع في المعاملة نفسها.'];
  let st = 0;
  el.innerHTML = `<h3 class="wt">رحلة مستخلص في المسار</h3><p class="soft small">مستخلص بقيمة 3.4 مليون ريال. الأرقام من الجهة التجريبية في الدرس، والحركة توضيحية.</p>
    <div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><dt>قيمة العقود</dt><dd class="k1"></dd></div><div><dt>المستخلص المقدَّم</dt><dd class="k2"></dd></div><div><dt>منصرف المشروع</dt><dd class="k3"></dd></div></div>
    <ol class="steps"></ol><p class="msg"></p><div class="presets acts"></div>`;
  const draw = () => {
    $('.k1', el).textContent = fmt(CONTRACT, 1); $('.k2', el).textContent = fmt(AMT, 1);
    const k3 = $('.k3', el); k3.textContent = fmt(PAID0 + (st === 4 ? AMT : 0), 1); k3.classList.toggle('green', st === 4);
    $('.steps', el).innerHTML = stages.map((n, i) => `<li class="${i < st ? 'past' : i === st ? 'now' : ''}">${n}</li>`).join('');
    $('.msg', el).textContent = notes[st];
    $('.acts', el).innerHTML = acts[st].map(a => `<button class="btn${a[1] === 0 && st !== 4 ? ' ghost' : ''}" data-to="${a[1]}">${a[0]}</button>`).join('');
  };
  el.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (!b) return; st = +b.dataset.to; draw(); });
  draw();
};

route();
}
