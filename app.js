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
const checksOf = id => (D.checks && D.checks[id]) || [];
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
  else if (h === 'sources') { html = sourcesView(); init = bindJumps; }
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
      <a class="tool" href="#tools"><b>الحاسبات والأدوات</b><span>أدوات تفاعلية من كل فصل في مكان واحد</span></a>
      <a class="tool" href="#glossary"><b>القاموس</b><span>${glossary().length} مصطلحًا بالعربي والإنجليزي</span></a>
      <a class="tool" href="#formulas"><b>القوانين والقواعد</b><span>كل المعادلات والحدود في صفحة</span></a>
      ${hasQuizzes ? '<a class="tool" href="#review"><b>الاختبار الشامل</b><span>أسئلة عشوائية من كل الدروس</span></a>' : '<a class="tool" href="#cards"><b>بطاقات المراجعة</b><span>وجه للمصطلح ووجه لتعريفه</span></a>'}
      ${(D.sources || []).length ? `<a class="tool" href="#sources"><b>مصادر أخرى</b><span>${D.sources.length === 1 ? 'مصدر رسمي واحد' : `${D.sources.length} مصادر`} يكمّل الدورة، مع رابطه وملخصه</span></a>` : ''}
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
  const rows = c.lessons.map(l => `<a class="lrow" href="#lesson-${l.id}"><span class="n">${l.n}</span><span><h3>${esc(l.title)}</h3><p>${esc(l.idea)}</p></span><span class="meta">${mBadge(l.id)}${!quizOf(l.id).length ? '' : `<br>${S.best[l.id] != null ? `أفضل نتيجة ${S.best[l.id]}/${quizOf(l.id).length}` : `${quizOf(l.id).length} أسئلة`}`}${S.best['c:' + l.id] != null ? `<br>تحقق من فهمك ${S.best['c:' + l.id]}/${checksOf(l.id).length}` : ''}</span></a>`).join('');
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
    <nav class="chips scroll" aria-label="أجزاء الدرس">${L.parts.map((p, k) => `<button class="chip" data-jump="p${k}">${k + 1}. ${esc(p.title)}</button>`).join('')}<button class="chip" data-jump="sum">الخلاصة</button>${quizOf(id).length ? '<button class="chip" data-jump="quiz">الاختبار</button>' : ''}${checksOf(id).length ? '<button class="chip" data-jump="check">تحقق من فهمك</button>' : ''}<button class="chip" data-jump="rate">تقييمك</button></nav>
    ${L.parts.map((p, k) => partHTML(p, k)).join('')}
    <section id="sum" class="sec"><h2>الخلاصة في خمس نقاط</h2><ol class="sumlist">${L.summary.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>
    ${quizOf(id).length ? `<section id="quiz" class="sec"><h2>اختبار الدرس</h2><p class="soft">${quizOf(id).length} أسئلة من اختبار الدرس، ومع كل إجابة شرح. ومع كل إعادة يتغيّر ترتيب الأسئلة ومكان الإجابة الصحيحة.</p><div class="quizhost"></div></section>` : `<p class="note small">اختبار هذا الدرس تجدونه في الأكاديمية نفسها، وهذه النسخة لا تتضمنه.</p>`}
    ${checksOf(id).length ? `<section id="check" class="sec"><h2>تحقق من فهمك</h2><p class="soft">${checksOf(id).length} أسئلة إضافية لتثبيت أهم معلومات الدرس. اختيارية، ولا يتوقف عليها الانتقال للدرس التالي.</p><div class="checkhost"></div></section>` : ''}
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
  const ch = $('.checkhost', app); if (ch) runQuiz(ch, checksOf(id), 'c:' + id);
}

// ── الاختبار (لكل درس)
function qCard(q, qi, order, num = qi) {
  return `<div class="qcard" data-q="${qi}"><p class="q"><span class="qn">${num + 1}</span>${esc(q.q)}</p><div class="opts">${order.map(oi => `<button class="opt" data-oi="${oi}">${esc(q.opts[oi][0])}</button>`).join('')}</div><div class="fb" hidden></div></div>`;
}
function answerCard(card, q, b) {
  const oi = +b.dataset.oi, ok = oi === q.a;
  $$('.opt', card).forEach(x => { x.disabled = true; const xi = +x.dataset.oi; x.classList.add(xi === q.a ? 'ok' : x === b ? 'no' : 'dim'); });
  const fb = $('.fb', card); fb.hidden = false;
  fb.innerHTML = `<p class="verdict ${ok ? 'g' : 'r'}">${ok ? 'إجابة صحيحة' : 'إجابة غير صحيحة'}</p><p>${esc(q.why)}</p>${!ok && q.opts[oi][1] ? `<p class="soft">عن اختيارك: ${esc(q.opts[oi][1])}</p>` : ''}`;
  return ok;
}
// خلط يضمن ترتيبًا مختلفًا عن السابق (إن أمكن)
const shuffleNew = (arr, prev) => { if (arr.length < 2 || !prev) return shuffle(arr); let o; do { o = shuffle(arr); } while (o.join() === prev.join()); return o; };
// ترتيب خيارات يضمن أن الإجابة الصحيحة لا تبقى في مكانها السابق
const optOrder = (q, prevPos) => { const idx = q.opts.map((_, i) => i); let o; do { o = shuffle(idx); } while (prevPos != null && o.indexOf(q.a) === prevPos); return o; };
function runQuiz(host, qs, key, prev) {
  let answered = 0, right = 0;
  // المحاولة الأولى بترتيب الأسئلة الأصلي، وكل إعادة بترتيب جديد
  const qOrder = prev ? shuffleNew(qs.map((_, i) => i), prev.qOrder) : qs.map((_, i) => i);
  const pos = {};
  host.innerHTML = `<p class="qscore" aria-live="polite"></p>` + qOrder.map((qi, k) => {
    const o = optOrder(qs[qi], prev ? prev.pos[qi] : null); pos[qi] = o.indexOf(qs[qi].a);
    return qCard(qs[qi], qi, o, k);
  }).join('') + `<div class="qend" hidden></div>`;
  const score = $('.qscore', host);
  const upd = () => { score.textContent = `الإجابات ${answered} من ${qs.length} · الصحيح ${right}`; };
  upd();
  host.onclick = e => {
    const again = e.target.closest('[data-again]');
    if (again) { runQuiz(host, qs, key, { qOrder, pos }); host.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); return; }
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

// ── مصادر أخرى
function sourcesView() {
  const S = D.sources || [];
  if (!S.length) return `<section class="wrap lesson"><h1>مصادر أخرى</h1><p class="soft">ما فيه مصادر مضافة بعد.</p></section>`;
  const card = s => `<article class="src" id="src-${s.id}">
    <p class="pn">${esc(s.publisher)} · ${esc(s.meta)}</p>
    <h2 style="margin-top:2px">${esc(s.title)} <span class="soft small" dir="ltr" style="font-weight:400">${esc(s.en || '')}</span></h2>
    <dl class="srcmeta"><div><dt>اسم المصدر</dt><dd>${esc(s.title)}</dd></div><div><dt>الجهة</dt><dd>${esc(s.publisher)}</dd></div><div><dt>الرابط</dt><dd><a href="${s.url}" target="_blank" rel="noopener" dir="ltr">${esc(s.urlLabel || s.url)}</a></dd></div></dl>
    <p style="display:flex;gap:10px;flex-wrap:wrap;margin:14px 0"><a class="btn" href="${s.url}" target="_blank" rel="noopener">الموقع الرسمي ↗</a>${s.file ? `<a class="btn ghost" href="${s.file}" download>تحميل الكتيّب (PDF)</a>` : ''}</p>
    <p class="soft">${esc(s.intro)}</p>
    ${s.related && s.related.length ? `<p class="small">يكمّل الدروس: ${s.related.map(id => { const l = findLesson(id); return l ? `<a href="#lesson-${id}">${l.n} ${esc(l.title)}</a>` : ''; }).filter(Boolean).join('، ')}</p>` : ''}
    <nav class="chips scroll" aria-label="أقسام الملخص">${s.sections.map(x => `<button class="chip" data-jump="${s.id}-${x.id}">${esc(x.title.split(':')[0])}</button>`).join('')}</nav>
    ${s.sections.map((x, i) => `<section class="sec" id="${s.id}-${x.id}"><p class="pn">${i + 1} من ${s.sections.length}</p><h3 style="font-size:21px">${esc(x.title)}</h3><div class="body">${x.body}</div>${x.lesson && findLesson(x.lesson) ? `<p class="small soft">مرتبط بالدرس <a href="#lesson-${x.lesson}">${findLesson(x.lesson).n} ${esc(findLesson(x.lesson).title)}</a></p>` : ''}</section>`).join('')}
  </article>`;
  return `<section class="wrap lesson"><h1>مصادر أخرى</h1><p class="soft" style="font-size:18px">مراجع رسمية تكمّل الدورة. لكل مصدر: اسمه، والجهة التي أصدرته، ورابطه، وملخص مرتب لمحتواه.</p>${S.map(card).join('')}</section>`;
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
  return `<section class="wrap lesson"><h1>الاختبار الشامل</h1><p class="soft">أسئلة عشوائية من اختبارات الدروس${D.checks ? ' و«تحقق من فهمك»' : ''}، سؤال بعد سؤال.${S.reviewBest ? ` أفضل نتيجة سابقة: ${esc(S.reviewBest)}.` : ''}</p>
    <div class="form" style="max-width:520px"><label>الدروس<select class="rv-l"><option value="">كل الدروس المتاحة</option>${allLessons().map(l => `<option value="${l.id}">${l.n} ${esc(l.title)}</option>`).join('')}</select></label>
    <label>عدد الأسئلة<select class="rv-n"><option value="10">10 أسئلة</option><option value="999">كل الأسئلة</option></select></label>
    ${D.checks ? '<label>مصدر الأسئلة<select class="rv-s"><option value="q">اختبارات الدروس</option><option value="c">تحقق من فهمك</option><option value="qc">الاثنان معًا</option></select></label>' : ''}</div>
    <p style="margin-top:14px"><button class="btn" data-start>بدء الاختبار</button></p><div class="rv"></div></section>`;
}
function initReview() {
  const host = $('.rv', app);
  $('[data-start]', app).addEventListener('click', () => {
    const lf = $('.rv-l', app).value, n = +$('.rv-n', app).value;
    const src = $('.rv-s', app) ? $('.rv-s', app).value : 'q';
    const pool = allLessons().filter(l => !lf || l.id === lf).flatMap(l => [...(src.includes('q') ? quizOf(l.id) : []), ...(src.includes('c') ? checksOf(l.id) : [])].map(q => Object.assign({ lesson: l }, q)));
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

// ══════════ أدوات الفصلين الأول والثاني ══════════
// تروس إيثارين السبعة: اختيار ترس يعرض وصفه، وإيقافه يوقف السلسلة كلها
W.gears = el => {
  const G = [
    ['Clarity', 'تحديد النية', 'وضوح الغاية: مواءمة القادة على السبب، وتحديد نتائج قابلة للقياس فعلًا.'],
    ['Prioritisation', 'اختيار ما يهم', 'من كل ما يمكن عمله، نختار ما يهم فعلًا.'],
    ['Governance', 'حواجز لا روتين', 'أطر قرار وحدود مخاطر ومسارات تصعيد تتيح السرعة، لا طبقات موافقة تبطئها.'],
    ['Execution Flow', 'تنفيذ بإيقاع', 'إيقاع يمكن التنبؤ به: ترابطات نديرها ولا نفاجأ بها، فيبقى التنفيذ في موعده.'],
    ['Adoption', 'هندسة الجاهزية', 'تجهيز الناس والعمل لاستخدام ما يُسلَّم، بدل انتظار التبني ليحدث وحده.'],
    ['Realisation', 'إثبات القيمة لا الإنجاز', 'النجاح يُثبت بقيمة مقيسة، لا بقائمة مهام مكتملة.'],
    ['Continuous Improvement', 'ترسيخ التعلم', 'ما نتعلمه في دورة يدخل الدورة التي تليها.']
  ];
  let sel = 0, stopped = -1;
  el.innerHTML = `<h3 class="wt">تروس التنفيذ السبعة</h3><p class="soft small">اختيار ترس يعرض وصفه. وزر الإيقاف يوضح ليش هي «سلسلة قيمة لا نموذج مراحل».</p>
    <div class="gears" role="group" aria-label="التروس السبعة"></div>
    <div class="gdet"></div><div class="presets"><button class="btn ghost" data-stop>ماذا لو وقف هذا الترس؟</button></div><p class="msg small"></p>`;
  const draw = () => {
    const run = stopped < 0;
    $('.gears', el).className = `gears${run && !reduce ? ' run' : ''}`;
    $('.gears', el).innerHTML = G.map((g, i) => `<button class="gear${i === sel ? ' on' : ''}${!run ? ' stop' : ''}" data-g="${i}" aria-pressed="${i === sel}"><span class="gc" aria-hidden="true">⚙</span><span class="gn">${i + 1}</span><span class="ge" dir="ltr">${g[0]}</span><span class="ga">${g[1]}</span></button>`).join('');
    const g = G[sel];
    $('.gdet', el).innerHTML = `<p style="margin:10px 0 0"><b>الترس ${sel + 1}: <bdi dir="ltr">${g[0]}</bdi>، ${g[1]}</b></p><p class="small" style="margin:4px 0 0">${g[2]}</p>`;
    $('[data-stop]', el).textContent = run ? 'ماذا لو وقف هذا الترس؟' : 'شغّل السلسلة من جديد';
    $('.msg', el).innerHTML = run ? 'كل التروس تدور مع بعض، ولا يوجد ترس «خلصنا منه».' : `وقف الترس ${stopped + 1} (<bdi dir="ltr">${G[stopped][0]}</bdi>)، فوقفت التروس السبعة كلها. هذا معنى «كل ترس يجب أن يستمر في الدوران».`;
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (b) { sel = +b.dataset.g; draw(); return; }
    if (e.target.closest('[data-stop]')) { stopped = stopped < 0 ? sel : -1; draw(); }
  });
  draw();
};

// تصنيف: المستويات الأربعة، وسلسلة القياس
W.sorter = el => sortWidget(el, {
    lv: { name: 'المستويات الأربعة', cats: ['مشروع', 'برنامج', 'محفظة', 'عمليات'], items: [
      ['بوابة التراخيص الإلكترونية، المرحلة الثانية: نطاق محدد، وتنتهي حين يُقبل', 0, 'جهد مؤقت بنطاق محدد ينتهي بقبوله، ويقدّم مُخرَجًا: مشروع.'],
      ['البوابة والتطبيق والتكامل وتدريب الموظفين، تُدار معًا لخفض زمن الترخيص', 1, 'مكوّنات مترابطة تُدار معًا لمنفعة لا يحققها أي منها بمفرده: برنامج.'],
      ['كل ما اختارت الجهة تمويله هذا العام، مترابطًا وغير مترابط، يتنافس على نفس المال والناس', 2, 'اختيار وتوازن تحت طاقة وتمويل، ولا يُشترط الترابط: محفظة.'],
      ['إصدار التراخيص اليومي في مركز الخدمة', 3, 'عمل متكرر مستمر بلا تاريخ انتهاء، وهنا تُجنى منافع البوابة: عمليات تشغيلية.'],
      ['تحديث سياسة المشتريات واعتمادها', 0, 'سياسة جديدة تُسلَّم وفق معيار متفق عليه: مُخرَج مشروع.'],
      ['مركز الاتصال الذي يستقبل مكالمات المستفيدين كل يوم', 3, 'مستمر ومتكرر ويُقاس بالكفاءة والموثوقية: عمليات تشغيلية.']
    ] },
    ch: { name: 'سلسلة القياس', cats: ['مُخرَج', 'نتيجة', 'منفعة', 'هدف استراتيجي'], items: [
      ['تسليم بوابة التراخيص الإلكترونية', 0, 'شيء يسلّمه المشروع ويُعدّ يوم التسليم: مُخرَج.'],
      ['صار 70% من الطلبات تُقدَّم إلكترونيًا بدل الحضور', 1, 'تغيّر في السلوك لأن المخرج قيد الاستخدام: نتيجة.'],
      ['متوسط أيام الترخيص نزل من 21 إلى 12.4 وثبت، ولها مالك محدد', 2, 'قيمة مقيسة لها خط أساس ومستهدف ومالك: منفعة.'],
      ['خفض زمن إصدار التراخيص بنسبة 40%', 3, 'سبب تمويل كل ذلك، يملكه تنفيذي: هدف استراتيجي.'],
      ['تدريب 200 موظف على النظام الجديد', 0, '«فريق مدرّب» مثال صريح على المخرج.'],
      ['انخفاض معدل الأخطاء في الطلبات بعد التشغيل', 1, 'معدل الخطأ من أمثلة النتيجة: ما يتغير بسبب الاستخدام.']
    ] }
}, 'صنّف الأمثلة');
// أداة تصنيف عامة: مجموعات أمثلة، ولكل مثال جواب صحيح وتفسير
function sortWidget(el, sets, title, sub = 'لكل مثال اختيار واحد، ومعه تفسير فوري.') {
  const keys = Object.keys(sets);
  let mode = keys[0]; const ans = Object.fromEntries(keys.map(k => [k, {}]));
  el.innerHTML = `<h3 class="wt">${title}</h3><p class="soft small">${sub}</p>
    ${keys.length > 1 ? `<div class="presets">${keys.map((k, i) => `<button class="chip${i ? '' : ' on'}" data-m="${k}">${sets[k].name}</button>`).join('')}</div>` : ''}
    <p class="score small"></p><ol class="sorts"></ol>`;
  const draw = () => {
    const S = sets[mode], A = ans[mode];
    const done = Object.keys(A).length, ok = Object.entries(A).filter(([i, v]) => S.items[i][1] === v).length;
    $('.score', el).textContent = done ? `${ok} صحيحة من ${done}، والمجموع ${S.items.length}.` : `${S.items.length} أمثلة.`;
    $('.sorts', el).innerHTML = S.items.map((it, i) => {
      const v = A[i], has = v != null;
      return `<li class="sitem"><p class="q" style="margin:0 0 6px">${esc(it[0])}</p><div class="opts" style="display:flex;flex-wrap:wrap;gap:6px">${S.cats.map((c, j) => `<button class="opt" style="flex:1 1 auto;min-width:96px" data-i="${i}" data-v="${j}" ${has ? 'disabled' : ''}>${c}</button>`).join('')}</div>${has ? `<p class="small" style="margin:6px 0 0"><b class="${it[1] === v ? 'ok-t' : ''}" style="${it[1] === v ? '' : 'color:var(--red)'}">${it[1] === v ? 'صحيح.' : `الأدق: ${S.cats[it[1]]}.`}</b> ${esc(it[2])}</p>` : ''}</li>`;
    }).join('');
    $$('.sorts .opt', el).forEach(b => { const i = +b.dataset.i, j = +b.dataset.v, v = A[i]; if (v == null) return; b.classList.add(j === S.items[i][1] ? 'ok' : j === v ? 'no' : 'dim'); });
  };
  el.addEventListener('click', e => {
    const m = e.target.closest('[data-m]'); if (m) { mode = m.dataset.m; $$('[data-m]', el).forEach(x => x.classList.toggle('on', x === m)); draw(); return; }
    const b = e.target.closest('.sorts .opt'); if (!b || b.disabled) return;
    ans[mode][+b.dataset.i] = +b.dataset.v; draw();
  });
  draw();
}

// الخيط الذهبي: كسر أي رابط يوضح أين يتوقف التتبع
W.thread = el => {
  const steps = [
    ['الهدف', 'خريطة الاستراتيجية', 'خفض زمن إصدار التراخيص بنسبة 40%'],
    ['المقياس', 'مؤشرات الأداء', 'متوسط أيام الترخيص: خط الأساس 21، والمستهدف 12'],
    ['المحفظة', 'المحافظ', 'الخدمات الحضرية 2026'],
    ['البرنامج', 'البرامج', 'التراخيص الرقمية'],
    ['المشروع', 'المشاريع', 'بوابة التراخيص الإلكترونية، المرحلة الثانية'],
    ['المنفعة', 'المنافع', 'أيام الترخيص مقيسة وثابتة عند 12.4'],
    ['الدليل', 'الأدلة', 'محضر القبول الموقّع، والقراءات الشهرية التي تسنده']
  ];
  const why = [
    'هدف بلا مقياس: «خفض الزمن 40%» يبقى شعارًا، وما نعرف وين وصلنا.',
    'مقياس بلا محفظة تخدمه: الخريطة تنبّه بشريط «أهداف بلا محفظة تخدمها».',
    'مال مخصص في المحفظة، لكن ما نعرف أي تغيير منسّق يصرفه.',
    'برنامج بلا مشاريع مرتبطة: ما نعرف أي مخرج يبني القدرة.',
    'المشروع سلّم البوابة وانغلق، والمنفعة ما انسجلت: «المنافع بلا مالك».',
    'منفعة مسجلة بلا وثيقة خلفها: تظهر كادّعاء، والمنصة تعرضها كذلك عن قصد.'
  ];
  const cut = new Set();
  el.innerHTML = `<h3 class="wt">من هدف معلن إلى الدليل الذي يسنده</h3><p class="soft small">مثال الدرس. الضغط على أي رابط يقطعه، فيظهر وين يتوقف التتبع.</p><ol class="thread"></ol><p class="msg"></p>`;
  const draw = () => {
    const first = Math.min(...cut, 99);
    $('.thread', el).innerHTML = steps.map((s, i) => `<li class="tstep${i > first ? ' lost' : ''}"><span class="tl">${s[0]}<small>${s[1]}</small></span><span class="tv">${esc(s[2])}</span></li>${i < steps.length - 1 ? `<li class="tlink"><button class="chip${cut.has(i) ? ' cut' : ''}" data-l="${i}" aria-pressed="${cut.has(i)}">${cut.has(i) ? '✕ مقطوع' : '↓ مرتبط'}</button></li>` : ''}`).join('');
    $('.msg', el).innerHTML = !cut.size ? '<span class="stat green">الخيط متصل</span> من الرقم على لوحة القيادة حتى الوثيقة. وكل خطوة سجل له مالك وحالة ومسار تدقيق.'
      : `<span class="stat red">التتبع يتوقف عند «${steps[first][0]}»</span> ${why[first]}${cut.size > 1 ? ` <span class="soft">(والروابط المقطوعة: ${cut.size})</span>` : ''}`;
  };
  el.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (!b) return; const i = +b.dataset.l; cut.has(i) ? cut.delete(i) : cut.add(i); draw(); });
  draw();
};

// لون المقياس: النسبة والعتبات والاتجاه
W.kpicolor = el => {
  const presets = [
    { n: '62 من 100', v: [62, 100, 'hi', false] },
    { n: '84 من 100', v: [84, 100, 'hi', false] },
    { n: '105 من 100', v: [105, 100, 'hi', false] },
    { n: 'الأقل أفضل: 12 يومًا مقابل 10', v: [12, 10, 'lo', false] },
    { n: 'بلا قراءة', v: ['', 100, 'hi', true] }
  ];
  el.innerHTML = `<h3 class="wt">كيف يكتسب المقياس لونه</h3><p class="soft small">العتبات الافتراضية 0.90 و0.75، ويمكن تغييرها لكل مقياس.</p>
    <div class="presets">${presets.map((p, i) => `<button class="chip${i ? '' : ' on'}" data-p="${i}">${esc(p.n)}</button>`).join('')}</div>
    <div class="resgrid"><div class="form">
      <label>القراءة<input type="number" step="any" data-k="r" inputmode="decimal"></label>
      <label>المستهدف<input type="number" step="any" data-k="t" inputmode="decimal"></label>
      <label>الاتجاه<select data-k="d"><option value="hi">الأعلى أفضل</option><option value="lo">الأقل أفضل</option></select></label>
      <label class="small soft" style="flex-direction:row;align-items:center;gap:8px;margin-top:26px"><input type="checkbox" data-k="n" style="width:20px;height:20px"> لا توجد قراءة</label>
      <label>عتبة الأخضر<input type="number" step="0.01" data-k="g" value="0.90" inputmode="decimal"></label>
      <label>عتبة الكهرماني<input type="number" step="0.01" data-k="a" value="0.75" inputmode="decimal"></label>
    </div><div><span class="stat st"></span><p class="line small" style="margin-top:10px"></p>
      <div class="mwrap"><div class="meter mt"></div><span class="mk"></span></div><div class="ticks tk"></div></div></div>`;
  const k = n => $(`[data-k="${n}"]`, el);
  const set = v => { k('r').value = v[0]; k('t').value = v[1]; k('d').value = v[2]; k('n').checked = v[3]; };
  const calc = () => {
    const none = k('n').checked || k('r').value === '', r = +k('r').value, t = +k('t').value, lo = k('d').value === 'lo';
    let g = +k('g').value, a = +k('a').value; if (!(g > 0)) g = 0.9; if (!(a >= 0) || a > g) a = Math.min(0.75, g);
    const MAX = 1.2, pc = x => `${Math.min(x, MAX) / MAX * 100}%`;
    $('.mt', el).innerHTML = `<i style="width:${pc(a)};background:var(--red)"></i><i style="width:calc(${pc(g)} - ${pc(a)});background:var(--amber)"></i><i style="flex:1;background:var(--green)"></i>`;
    $('.tk', el).innerHTML = `<span style="left:0;transform:none">0</span><span style="left:${pc(a)}">${fmt(a)}</span><span style="left:${pc(g)}">${fmt(g)}</span><span style="left:100%;transform:translateX(-100%)">1.20+</span>`;
    const st = $('.st', el), line = $('.line', el), mk = $('.mk', el);
    if (none) { st.className = 'stat st'; st.textContent = 'غير متاح'; line.textContent = 'ما في قراءة، فالمقياس يبقى بلا لون. المنصة لا تقدّر ولا تكرر قراءة قديمة.'; mk.style.display = 'none'; return; }
    if (!(t > 0) || (lo && !(r > 0)) || (!lo && r < 0)) { st.className = 'stat st'; st.textContent = '—'; line.textContent = lo && r === 0 ? 'قراءة صفر في مقياس الأقل أفضل لا تعطي نسبة قابلة للقسمة.' : 'المستهدف لازم يكون أكبر من صفر.'; mk.style.display = 'none'; return; }
    const ratio = lo ? t / r : r / t;
    const v = ratio >= g ? ['green', 'على المسار'] : ratio >= a ? ['amber', 'تحت المراقبة'] : ['red', 'متعثر'];
    st.className = `stat st ${v[0]}`; st.textContent = v[1];
    line.innerHTML = `${lo ? 'الأقل أفضل، فالنسبة معكوسة: المستهدف ÷ القراءة' : 'النسبة = القراءة ÷ المستهدف'} = <bdi dir="ltr">${lo ? `${fmtN(t)} ÷ ${fmtN(r)}` : `${fmtN(r)} ÷ ${fmtN(t)}`} = ${fmt(ratio)}</bdi>`;
    mk.style.display = ''; mk.style.left = pc(ratio);
  };
  el.addEventListener('input', calc); el.addEventListener('change', calc);
  el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); set(presets[+b.dataset.p].v); calc(); });
  set(presets[0].v); calc();
};

// محسّن المحفظة: حقيبة حقيقية على مرشحي الدرس الثمانية
W.knap = el => {
  const C = [
    ['نظام إدارة تجربة المستفيد', 6.0, 88, 'OBJ-2'], ['مركز عمليات الأمن السيبراني', 7.2, 85, 'OBJ-3'],
    ['منصة التوقيع الرقمي الموحد', 4.5, 82, 'OBJ-3'], ['روبوتات أتمتة العمليات (RPA)', 3.2, 79, 'OBJ-3'],
    ['توسعة بحيرة البيانات، المرحلة الثانية', 8.5, 75, 'OBJ-3'], ['أكاديمية الذكاء الاصطناعي الداخلية', 2.8, 71, 'OBJ-5'],
    ['تطبيق الخدمات الميدانية', 3.8, 62, 'OBJ-2'], ['منصة إدارة الشراكات', 2.2, 58, 'OBJ-4']
  ];
  const T = C.map(c => Math.round(c[1] * 10));
  const best = cap => { // برمجة ديناميكية بأعشار المليون: أعلى قيمة، وعند التساوي أقل كلفة
    const W0 = Math.max(0, Math.floor(cap * 10 + 1e-9)), dp = Array(W0 + 1).fill(0), keep = C.map(() => Array(W0 + 1).fill(false));
    C.forEach((c, i) => { for (let w = W0; w >= T[i]; w--) { const nv = dp[w - T[i]] + c[2]; if (nv > dp[w]) { dp[w] = nv; keep[i][w] = true; } } });
    const pick = new Set(); let w = W0; for (let i = C.length - 1; i >= 0; i--) if (keep[i][w]) { pick.add(i); w -= T[i]; }
    return pick;
  };
  const greedy = cap => { const pick = new Set(); let used = 0; C.map((c, i) => i).sort((x, y) => C[y][2] - C[x][2]).forEach(i => { if (used + C[i][1] <= cap + 1e-9) { pick.add(i); used += C[i][1]; } }); return pick; };
  const sum = (s, j) => [...s].reduce((n, i) => n + C[i][j], 0);
  const objs = s => new Set([...s].map(i => C[i][3])).size;
  let cap = 12; const mine = new Set();
  el.innerHTML = `<h3 class="wt">محسّن المحفظة</h3><p class="soft small">المرشحون الثمانية من الدرس (الكلفة بالمليون، والقيمة من 100). المحسّن يجرّب كل التوليفات ويختار الأعلى قيمة ضمن السقف.</p>
    <div class="presets">${[[12, 'متحفظ 12'], [22, 'الأساسية 22'], [34, 'طموح 34']].map(([v, n], i) => `<button class="chip${i ? '' : ' on'}" data-c="${v}">${n}</button>`).join('')}</div>
    <label class="small soft" style="display:flex;align-items:center;gap:10px">السقف<input type="range" min="0" max="40" step="0.1" class="cap" style="flex:1" aria-label="سقف الميزانية بالمليون"><b class="capv" dir="ltr" style="min-width:70px"></b></label>
    <div class="kpis kk"></div>
    <div style="overflow-x:auto"><table class="kt" style="margin-top:12px"><thead><tr><th>المرشح</th><th>المحسّن</th><th>اختياري</th></tr></thead><tbody></tbody></table></div>
    <p class="line small"></p><p class="mine small"></p>`;
  const draw = () => {
    const opt = best(cap), gr = greedy(cap), oc = sum(opt, 1), ov = sum(opt, 2);
    $('.cap', el).value = cap; $('.capv', el).textContent = `${fmt(cap, 1)} M`;
    $('.kk', el).innerHTML = `<div><dt>المستغل</dt><dd>${fmt(oc, 1)}<small style="font-size:13px;color:var(--soft)"> (${cap > 0 ? Math.round(oc / cap * 100) : 0}%)</small></dd></div><div><dt>الممولة</dt><dd>${opt.size}/8</dd></div><div><dt>إجمالي القيمة</dt><dd class="green">${ov}</dd></div><div><dt>الأهداف المغطاة</dt><dd>${objs(opt)}</dd></div>`;
    $('.kt tbody', el).innerHTML = C.map((c, i) => `<tr class="${opt.has(i) ? 'kon' : ''}"><td><b style="font-weight:500">${esc(c[0])}</b><span class="km">الكلفة <bdi dir="ltr">${fmt(c[1], 1)}</bdi> · القيمة ${c[2]} · <bdi dir="ltr">${c[3]}</bdi></span></td><td style="white-space:nowrap">${opt.has(i) ? '<span class="ok-t">✓ ممول</span>' : '<span class="soft">—</span>'}</td><td><input type="checkbox" data-i="${i}" ${mine.has(i) ? 'checked' : ''} aria-label="اختياري: ${esc(c[0])}" style="width:20px;height:20px"></td></tr>`).join('');
    $('.line', el).innerHTML = `القيمة لكل مليون: <bdi dir="ltr">${oc ? fmt(ov / oc, 1) : '—'}</bdi>. وللمقارنة، الترتيب بالقيمة من الأعلى مع تخطي ما لا يسع يعطي <b>${sum(gr, 2)}</b> بكلفة <bdi dir="ltr">${fmt(sum(gr, 1), 1)}</bdi>${sum(gr, 2) < ov ? '، أي أقل من المحسّن.' : '، ويتساوى هنا مع المحسّن.'}`;
    const mc = sum(mine, 1), mv = sum(mine, 2);
    $('.mine', el).innerHTML = !mine.size ? 'جرّبوا تختارون توليفة بأنفسكم من عمود «اختياري» وقارنوها بالمحسّن.'
      : mc > cap + 1e-9 ? `<span class="stat red">فوق السقف</span> اختياركم كلفته <bdi dir="ltr">${fmt(mc, 1)}</bdi> والسقف <bdi dir="ltr">${fmt(cap, 1)}</bdi>.`
      : `<span class="stat ${mv >= ov ? 'green' : 'amber'}">اختياركم: ${mv}</span> بكلفة <bdi dir="ltr">${fmt(mc, 1)}</bdi>، ${mv >= ov ? 'وهذا أفضل ما يمكن عند هذا السقف.' : `والمحسّن يصل إلى ${ov}.`}`;
  };
  el.addEventListener('input', e => { if (e.target.classList.contains('cap')) { cap = +e.target.value; $$('[data-c]', el).forEach(x => x.classList.toggle('on', +x.dataset.c === cap)); draw(); } });
  el.addEventListener('change', e => { const c = e.target.closest('[data-i]'); if (!c) return; const i = +c.dataset.i; c.checked ? mine.add(i) : mine.delete(i); draw(); });
  el.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; cap = +b.dataset.c; $$('[data-c]', el).forEach(x => x.classList.toggle('on', x === b)); draw(); });
  draw();
};

// نسبة تحقق المنفعة، ومقارنتها بعتبات المقياس
W.benefit = el => {
  const presets = [
    { n: 'وفورات تشغيلية', v: [4.2, 12, 'مليون ريال'] },
    { n: 'خفض استهلاك الطاقة', v: [2.1, 3.5, 'مليون ريال'] },
    { n: 'خفض زمن الخدمات', v: [35, 60, '%'] },
    { n: 'جاهزية القدرات الرقمية', v: [47, 80, '%'] }
  ];
  el.innerHTML = `<h3 class="wt">شريط المنفعة</h3><p class="soft small">أمثلة من سجل المنافع في الدرس. شخص يحدّث القيمة المحققة، والنسبة تُحسب منها.</p>
    <div class="presets">${presets.map((p, i) => `<button class="chip${i ? '' : ' on'}" data-p="${i}">${esc(p.n)}</button>`).join('')}</div>
    <div class="resgrid"><div class="form">
      <label>القيمة المحققة<input type="number" min="0" step="any" data-k="r" inputmode="decimal"></label>
      <label>القيمة المستهدفة<input type="number" min="0" step="any" data-k="t" inputmode="decimal"></label>
    </div><div><span class="stat st"></span><p class="line small" style="margin-top:10px"></p>
      <div class="mwrap"><div class="meter"><i style="width:35%;background:var(--red)"></i><i style="width:25%;background:var(--amber)"></i><i style="width:40%;background:var(--green)"></i></div><span class="mk"></span></div>
      <div class="ticks"><span style="left:0;transform:none">0</span><span style="left:35%">35%</span><span style="left:60%">60%</span><span style="left:100%;transform:translateX(-100%)">100%</span></div>
      <p class="cmp small soft" style="margin-top:8px"></p></div></div>`;
  const k = n => $(`[data-k="${n}"]`, el); let unit = '';
  const set = v => { k('r').value = v[0]; k('t').value = v[1]; unit = v[2]; };
  const calc = () => {
    const r = +k('r').value, t = +k('t').value, st = $('.st', el), mk = $('.mk', el);
    if (!(t > 0) || !(r >= 0)) { st.className = 'stat st'; st.textContent = '—'; $('.line', el).textContent = 'المستهدف لازم يكون أكبر من صفر.'; $('.cmp', el).textContent = ''; mk.style.display = 'none'; return; }
    const p = r / t * 100, v = p >= 60 ? ['green', 'أخضر'] : p >= 35 ? ['amber', 'كهرماني'] : ['red', 'أحمر'];
    st.className = `stat st ${v[0]}`; st.textContent = `${v[1]}: ${Math.round(p)}%`;
    $('.line', el).innerHTML = `نسبة التحقق = <bdi dir="ltr">${fmtN(r)} ÷ ${fmtN(t)} × 100 = ${fmtN(p)}%</bdi>${unit ? ` <span class="soft">(الوحدة: ${unit})</span>` : ''}`;
    mk.style.display = ''; mk.style.left = `${Math.min(p, 100)}%`;
    const q = p / 100, kv = q >= 0.9 ? 'على المسار' : q >= 0.75 ? 'تحت المراقبة' : 'متعثر';
    $('.cmp', el).textContent = `للمقارنة فقط: لو طبّقنا عتبات المقياس (0.90 و0.75) لصار «${kv}». عتبات المنفعة غير عتبات المقياس.`;
  };
  el.addEventListener('input', () => { unit = ''; $$('[data-p]', el).forEach(x => x.classList.remove('on')); calc(); });
  el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); set(presets[+b.dataset.p].v); calc(); });
  set(presets[0].v); calc();
};

// ══════════ أدوات الفصل الخامس ══════════
// محلّل الصلاحية: شخص بأكثر من دور، والمنع الصريح يغلب
W.perm = el => {
  const ST = { allow: 'سماح', deny: 'منع صريح', none: 'لا هذا ولا ذاك' };
  const presets = [
    { n: 'مثال الدرس', v: ['allow', 'deny', 'none'] },
    { n: 'سماح من دور واحد', v: ['allow', 'none', 'none'] },
    { n: 'لا أحد يمنح', v: ['none', 'none', 'none'] },
    { n: 'المنع في الدور الثالث', v: ['allow', 'allow', 'deny'] }
  ];
  const roles = ['الدور الأساسي', 'دور إضافي', 'دور ثالث'];
  el.innerHTML = `<h3 class="wt">هل تستطيع اعتماد المستخلص؟</h3><p class="soft small">شخص واحد بثلاثة أدوار، وحالة صلاحية «اعتماد المستخلصات» في كل دور.</p>
    <div class="presets">${presets.map((p, i) => `<button class="chip${i ? '' : ' on'}" data-p="${i}">${p.n}</button>`).join('')}</div>
    <div class="form">${roles.map((r, i) => `<label>${r}<select data-r="${i}">${Object.entries(ST).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>`).join('')}</div>
    <p style="margin-top:12px"><span class="stat st"></span></p><p class="msg small"></p>`;
  const sel = $$('[data-r]', el);
  const calc = () => {
    const v = sel.map(s => s.value), st = $('.st', el), msg = $('.msg', el);
    if (v.includes('deny')) { st.className = 'stat st red'; st.textContent = 'ممنوع'; msg.innerHTML = `المنع الصريح في «${roles[v.indexOf('deny')]}» يغلب ${v.includes('allow') ? 'السماح في الأدوار الأخرى' : 'كل ما سواه'}، أيًا كان ترتيب إسناد الأدوار.`; }
    else if (v.includes('allow')) { st.className = 'stat st green'; st.textContent = 'مسموح'; msg.textContent = 'دور واحد على الأقل يسمح، ولا يوجد منع صريح في أي دور.'; }
    else { st.className = 'stat st'; st.textContent = 'لا يملك الصلاحية'; msg.textContent = 'لا سماح ولا منع: الشخص لا يحمل الصلاحية أصلًا، فلا يستطيع الاعتماد.'; }
  };
  el.addEventListener('change', () => { $$('[data-p]', el).forEach(x => x.classList.remove('on')); calc(); });
  el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); presets[+b.dataset.p].v.forEach((x, i) => sel[i].value = x); calc(); });
  presets[0].v.forEach((x, i) => sel[i].value = x); calc();
};

// أي سجل؟ وهل يُكتب؟
W.logsort = el => sortWidget(el, {
  where: { name: 'في أي سجل يُحفظ؟', cats: ['سجل الجهة', 'سجل المنصة'], items: [
    ['مدير النظام يسجّل دخوله إلى المنصة', 1, 'دخول مدير النظام وأفعاله على المنصة ذاتها تُحفظ في سجل المنصة، ولا يقرؤه إلا مدير النظام.'],
    ['مدير النظام ينشئ حساب «فهد» في الجهة التجريبية', 0, 'الفعل يمس سجلات الجهة، فيُحفظ في سجلها أيًا كان فاعله.'],
    ['مدير النظام يسند دور مدير الجهة إلى فهد', 0, 'من القيود الثلاثة التي يحفظها سجل الجهة لمدير النظام في مثال الدرس.'],
    ['مدير النظام يصدر رابط التفعيل لحساب فهد', 0, 'القيد الثالث في سجل الجهة: إنشاء الحساب، وإسناد الدور، وإصدار رابط التفعيل.'],
    ['المجدول يصعّد عملًا تجاوز موعده في مشروع داخل الجهة', 0, 'فعل على سجلات الجهة، ويظهر المجدول في قيده بوصفه المستخدم.'],
    ['مدير الجهة يسحب صلاحية من دور في المصفوفة', 0, 'فعل داخل مساحة عمل الجهة، فيُحفظ في سجلها.']
  ] },
  write: { name: 'هل يُكتب في السجل؟', cats: ['يُكتب', 'لا يُكتب'], items: [
    ['مستخدم يسجّل دخوله، دون أن يغيّر أي بيانات', 0, 'تسجيل الدخول حدث قابل للتدقيق، لأن «من نظر إلى ماذا ومتى» سؤال يُطرح فعلًا.'],
    ['مستخدم يولّد تقريرًا', 0, 'توليد التقرير يُدقَّق رغم أنه لا يغيّر بيانات مشروع.'],
    ['إنتاج خطة بالذكاء الاصطناعي', 0, 'من الأحداث التي تعاملها المنصة كأحداث قابلة للتدقيق.'],
    ['المجدول يصعّد عملًا متأخرًا دون أن يضغط أحد', 0, 'القيد الآلي أهم من البشرية: هو ما ينساه الجميع ويحتاجه التحقيق.'],
    ['تغيير فشل حفظه، فتراجعت عنه المنصة', 1, 'القيد لا يُكتب إلا بعد حفظ التغيير نهائيًا، فلا يحتوي السجل قيدًا لشيء محاه التراجع.']
  ] }
}, 'سجل التدقيق: صنّف الأمثلة');

// قواعد بطاقة المبادرة: حساب محض
W.cardrules = el => {
  const presets = [
    { n: 'مساعد الذكاء الاصطناعي', v: ['55، 30', '25، 25، 25، 25', [1, 1, 1, 1], 0] },
    { n: 'بطاقة سليمة', v: ['60، 40', '20، 30، 30، 20', [1, 1, 1, 1], 0] },
    { n: 'ربع بلا معلم، ومعلم بلا مخرج', v: ['50، 50', '40، 30، 30', [1, 1, 0, 1], 1] }
  ];
  el.innerHTML = `<h3 class="wt">فاحص بطاقة المبادرة</h3><p class="soft small">الأوزان بالنسبة المئوية، مفصولة بفاصلة. والقواعد الأربع من دليل بطاقة المبادرة.</p>
    <div class="presets">${presets.map((p, i) => `<button class="chip${i ? '' : ' on'}" data-p="${i}">${p.n}</button>`).join('')}</div>
    <div class="form">
      <label>أوزان ميزانية المخرجات<input data-k="o" inputmode="text" autocomplete="off"></label>
      <label>أوزان المعالم<input data-k="m" inputmode="text" autocomplete="off"></label>
      <label>معالم غير مرتبطة بمخرج<input type="number" min="0" data-k="u" inputmode="numeric"></label>
    </div>
    <p class="small soft" style="margin:12px 0 4px">الأرباع التي فيها معلم (المبادرة تمتد سنة كاملة):</p>
    <div class="presets">${[1, 2, 3, 4].map(q => `<label class="chip" style="cursor:pointer"><input type="checkbox" data-q="${q}" style="width:18px;height:18px"> الربع ${q}</label>`).join('')}</div>
    <ol class="rules" style="padding-inline-start:20px;margin-top:12px"></ol><p class="msg"></p>`;
  const k = n => $(`[data-k="${n}"]`, el), qs = $$('[data-q]', el);
  const nums = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫]/g, '.').split(/[,،\s]+/).filter(Boolean).map(Number);
  const set = v => { k('o').value = v[0]; k('m').value = v[1]; qs.forEach((c, i) => c.checked = !!v[2][i]); k('u').value = v[3]; };
  const calc = () => {
    const o = nums(k('o').value), m = nums(k('m').value), u = Math.max(0, +k('u').value || 0);
    const bad = [...o, ...m].some(x => !isFinite(x) || x < 0);
    const so = o.reduce((a, b) => a + b, 0), sm = m.reduce((a, b) => a + b, 0), empty = qs.filter(c => !c.checked).map(c => c.dataset.q);
    const near = x => Math.abs(x - 100) < 1e-9;
    const R = [
      [o.length && near(so), 'أوزان ميزانية المخرجات مجموعها 100%', o.length ? `المجموع ${fmtN(so)}%` : 'لا أوزان'],
      [m.length && near(sm), 'أوزان المعالم مجموعها 100%', m.length ? `المجموع ${fmtN(sm)}%` : 'لا معالم'],
      [!empty.length, 'معلم في كل ربع', empty.length ? `بلا معلم: الربع ${empty.join(' و')}` : 'الأرباع الأربعة مغطاة'],
      [u === 0, 'كل معلم مرتبط بمخرج', u ? `${u === 1 ? 'معلم واحد' : u === 2 ? 'معلمان' : u + ' معالم'} بلا مخرج` : 'كلها مرتبطة']
    ];
    $('.rules', el).innerHTML = R.map(([ok, t, d]) => `<li style="margin:6px 0"><b class="${ok ? 'ok-t' : ''}" style="${ok ? '' : 'color:var(--red)'}">${ok ? '✓' : '✗'} ${t}</b> <span class="soft small">· ${d}</span></li>`).join('');
    const fails = R.filter(r => !r[0]).length;
    $('.msg', el).innerHTML = bad ? '<span class="stat">—</span> الأوزان لازم تكون أرقامًا موجبة.'
      : !fails ? '<span class="stat green">القواعد الأربع مستوفاة</span>'
      : `<span class="stat red">${fails === 1 ? 'قاعدة واحدة تخفق' : fails === 2 ? 'قاعدتان تخفقان' : fails + ' قواعد تخفق'}</span>${!R[0][0] && o.length ? ` <span class="small">وفي مواءمة أداء تظهر ملاحظة: «مجموع أوزان المخرجات <bdi dir="ltr">${fmtN(so)}%</bdi> بدل <bdi dir="ltr">100%</bdi>»</span>` : ''}`;
  };
  el.addEventListener('input', () => { $$('[data-p]', el).forEach(x => x.classList.remove('on')); calc(); });
  el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); set(presets[+b.dataset.p].v); calc(); });
  set(presets[0].v); calc();
};

// هل يمكن إخراجه من النطاق؟ شرطا الدليل وحدهما
W.scope = el => {
  const T = {
    bex: { n: 'مجال إدارة تجربة المستفيد (28 معيارًا)', q: 'هل يقدّم الجهاز خدماته بشكل مباشر إلى أفراد أو مستثمرين؟ (الدليل، ص 14)', outIf: 'no', count: 28, ready: 19 },
    sm: { n: 'المعيار SM 2.2.6 (مراجعة الرؤية والرسالة والقيم)', q: 'هل مضى على إنشاء الجهاز أكثر من خمس سنوات؟ (الدليل، ص 36)', outIf: 'no', count: 1 },
    cm: { n: 'مجال إدارة التغيير وثقافة الأداء (36 معيارًا)' },
    other: { n: 'معيار آخر من إدارة الاستراتيجية' }
  };
  el.innerHTML = `<h3 class="wt">هل يمكن إخراجه من النطاق؟</h3><p class="soft small">المنصة تطرح شرطي الدليل في صورة سؤال، والجواب يحتاج سندًا مكتوبًا يُحفظ في سجل التدقيق.</p>
    <div class="form"><label>ما الذي تريد الجهة إخراجه؟<select data-k="t">${Object.entries(T).map(([k, t]) => `<option value="${k}">${t.n}</option>`).join('')}</select></label></div>
    <div class="qbox" style="margin-top:12px"></div><p class="res" style="margin-top:12px"></p><p class="eff small"></p>`;
  let ans = '', basis = '';
  const draw = () => {
    const t = T[$('[data-k="t"]', el).value], box = $('.qbox', el);
    box.innerHTML = t.q ? `<p style="margin:0 0 8px"><b>${t.q}</b></p><div class="presets"><button class="chip${ans === 'yes' ? ' on' : ''}" data-a="yes">نعم</button><button class="chip${ans === 'no' ? ' on' : ''}" data-a="no">لا</button></div>
      <label class="small soft" style="display:block;margin-top:8px">أساس هذه الإجابة (السند)<textarea data-k="b" rows="2" style="width:100%;margin-top:4px" placeholder="مثال: قرار إنشاء الجهاز، أو قائمة الخدمات المقدَّمة">${esc(basis)}</textarea></label>`
      : '<p class="small soft" style="margin:0">لا يوجد في الدليل سؤال نطاق لهذا الاختيار.</p>';
    calc();
  };
  const calc = () => {
    const key = $('[data-k="t"]', el).value, t = T[key], res = $('.res', el), eff = $('.eff', el);
    eff.textContent = '';
    if (!t.q) { res.innerHTML = `<span class="stat red">لا يمكن إخراجه</span> لا يُخرج من النطاق إلا شرطا الدليل (ص 14 وص 36)${key === 'cm' ? '. و«لا يمكن فحصه من بيانات المنصة» تصف الفحص لا الجهة، فيبقى المجال ضمن النطاق' : ''}، أيًا كان السند المكتوب.`; return; }
    if (!ans) { res.innerHTML = '<span class="stat">بانتظار الإجابة</span>'; return; }
    if (!basis.trim()) { res.innerHTML = '<span class="stat amber">السند مطلوب</span> الجواب يُحفظ مع سنده في سجل التدقيق.'; return; }
    if (ans !== t.outIf) { res.innerHTML = `<span class="stat green">ضمن النطاق</span> ${key === 'bex' ? 'الجهاز يخدم أفرادًا أو مستثمرين مباشرة، فالمجال ينطبق عليه.' : 'الجهاز ليس مستحدثًا، فالمعيار ينطبق عليه.'}`; return; }
    res.innerHTML = `<span class="stat">خارج النطاق لهذه الجهة</span> ${t.count === 1 ? 'المعيار يغادر' : `المعايير الـ${t.count} تغادر`} مقام EASPM، بلا نسبة ولا شريط ولا صفر، ويُحفظ الجواب والسند في سجل التدقيق.`;
    if (key === 'bex') {
      const r0 = 125, n0 = 184, r1 = r0 - t.ready, n1 = n0 - t.count;
      eff.innerHTML = `توضيح بأرقام مثال الدرس (جاهز 125 من 184): لو حُسبت معايير المجال أصفارًا لصارت الجاهزية <bdi dir="ltr">${r1} ÷ ${n0} ≈ ${Math.round(r1 / n0 * 100)}%</bdi>. وبإخراجها من المقام تبقى <bdi dir="ltr">${r1} ÷ ${n1} ≈ ${Math.round(r1 / n1 * 100)}%</bdi>، فلا تظهر الجهة منخفضة لأنها قيست على شيء لا تفعله.`;
    }
  };
  el.addEventListener('change', e => { if (e.target.dataset.k === 't') { ans = ''; basis = ''; draw(); } });
  el.addEventListener('input', e => { if (e.target.dataset.k === 'b') { basis = e.target.value; calc(); } });
  el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; ans = b.dataset.a; $$('[data-a]', el).forEach(x => x.classList.toggle('on', x === b)); calc(); });
  draw();
};

// مقبولية الدليل وعمره: غير مقبول، أو معرّض للانتهاء، أو جاهز
W.evidence = el => {
  const WIN = { sp: ['الخطة الاستراتيجية', 36], ep: ['الخطة التنفيذية', 12], rp: ['التقرير', 12], po: ['السياسة', 36] };
  const CH = [['dated', 'مؤرخة وعلى ترويسة الجهة', 'بلا تاريخ أو بلا ترويسة الجهة'], ['title', 'عنوانها يطابق المعلم الذي تثبته', 'العنوان لا يطابق المعلم'], ['init', 'أحرف أولى على كل صفحة', 'صفحات بلا أحرف أولى'], ['owner', 'موقعة من المالك المسمى في البطاقة', 'غير موقعة من المالك المسمى (الإدارة أو من ينوب عنه لا يكفي)'], ['output', 'المرفق هو المخرج نفسه، لا شهادة إنجاز داخلية', 'شهادة إنجاز داخلية بدل المخرج نفسه']];
  const all = Object.fromEntries(CH.map(c => [c[0], 1]));
  const presets = [
    { n: 'SM 4.3.1 من الدرس', v: { t: 'sp', d: '2023-06-11', today: '2026-07-01', pages: 18, toc: 0, none: 0, ...all } },
    { n: 'تقرير ينتهي قبل الإغلاق', v: { t: 'rp', d: '2025-11-20', today: '2026-07-01', pages: 12, toc: 0, none: 0, ...all } },
    { n: 'سياسة سليمة', v: { t: 'po', d: '2025-01-10', today: '2026-07-01', pages: 30, toc: 1, none: 0, ...all } },
    { n: 'موقعة من الإدارة', v: { t: 'ep', d: '2026-02-01', today: '2026-07-01', pages: 8, toc: 0, none: 0, ...all, owner: 0 } },
    { n: 'لا توجد وثيقة', v: { t: 'sp', d: '2026-01-01', today: '2026-07-01', pages: 1, toc: 0, none: 1, ...all } }
  ];
  el.innerHTML = `<h3 class="wt">فاحص الدليل</h3><p class="soft small">شروط المقبولية من دليل بطاقة المبادرة، والنوافذ من معايير الحكومة الرقمية 5.0. وإغلاق الدورة في المثال 2026-12-31.</p>
    <div class="presets">${presets.map((p, i) => `<button class="chip${i ? '' : ' on'}" data-p="${i}">${p.n}</button>`).join('')}</div>
    <div class="form">
      <label>نوع الوثيقة<select data-k="t">${Object.entries(WIN).map(([k, w]) => `<option value="${k}">${w[0]} (${w[1]} شهرًا)</option>`).join('')}</select></label>
      <label>تاريخ الوثيقة<input type="date" data-k="d"></label>
      <label>تاريخ اليوم<input type="date" data-k="today"></label>
      <label>إغلاق الدورة<input type="date" data-k="close" value="2026-12-31"></label>
      <label>عدد الصفحات<input type="number" min="1" data-k="pages" inputmode="numeric"></label>
    </div>
    <div class="checks" style="display:flex;flex-direction:column;gap:6px;margin-top:12px">
      <label class="small"><input type="checkbox" data-c="none"> لا توجد وثيقة للمعيار أصلًا</label>
      ${CH.map(c => `<label class="small"><input type="checkbox" data-c="${c[0]}"> ${c[1]}</label>`).join('')}
      <label class="small"><input type="checkbox" data-c="toc"> فيها فهرس محتويات</label>
    </div>
    <p style="margin-top:14px"><span class="stat st"></span></p><p class="line small"></p><ul class="why small" style="margin:6px 0 0"></ul>`;
  const k = n => $(`[data-k="${n}"]`, el), c = n => $(`[data-c="${n}"]`, el);
  const P = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? [+m[1], +m[2], +m[3]] : null; };
  const addMonths = ([y, mo, d], n) => { const t = (y * 12 + (mo - 1)) + n; return [Math.floor(t / 12), t % 12 + 1, d]; };
  const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  const show = a => `${a[0]}-${String(a[1]).padStart(2, '0')}-${String(a[2]).padStart(2, '0')}`;
  const set = v => { k('t').value = v.t; k('d').value = v.d; k('today').value = v.today; k('pages').value = v.pages; ['none', 'toc', ...CH.map(x => x[0])].forEach(n => c(n).checked = !!v[n]); };
  const calc = () => {
    const st = $('.st', el), line = $('.line', el), why = $('.why', el), none = c('none').checked;
    $$('.checks input:not([data-c="none"])', el).forEach(i => i.disabled = none);
    why.innerHTML = '';
    if (none) { st.className = 'stat st'; st.textContent = 'بلا أدلة'; line.textContent = 'ما أنتج أحد شيئًا بعد، وقد يستغرق إنتاج الدليل ربع سنة.'; return; }
    const d = P(k('d').value), today = P(k('today').value), close = P(k('close').value), w = WIN[k('t').value];
    if (!d || !today || !close) { st.className = 'stat st'; st.textContent = '—'; line.textContent = 'التواريخ الثلاثة مطلوبة.'; return; }
    const exp = addMonths(d, w[1]);
    const fails = CH.filter(x => !c(x[0]).checked).map(x => x[2]);
    if ((+k('pages').value || 0) > 20 && !c('toc').checked) fails.push('أكثر من 20 صفحة بلا فهرس محتويات');
    const expired = cmp(today, exp) >= 0;
    line.innerHTML = `تاريخ الوثيقة <bdi dir="ltr" class="nw">${show(d)}</bdi>، ونافذتها ${w[1]} شهرًا، فتنتهي في <b><bdi dir="ltr" class="nw">${show(exp)}</bdi></b>`;
    if (expired) fails.push(`خارج نافذة الصلاحية: انتهت في <bdi dir="ltr" class="nw">${show(exp)}</bdi>، فتُدرج تحت «منتهية الصلاحية»`);
    if (fails.length) { st.className = 'stat st red'; st.textContent = 'غير مقبول'; why.innerHTML = fails.map(f => `<li>${f}</li>`).join('') + '<li class="soft">للمعيار وثيقة، لكن ليس له وثيقة تُحتسب، فيُحصى تحت «غير مقبول» لا «بلا أدلة».</li>'; return; }
    if (cmp(exp, close) <= 0) { st.className = 'stat st amber'; st.textContent = 'معرّض للانتهاء'; why.innerHTML = `<li>سارية اليوم، لكنها تنتهي قبل إغلاق الدورة (<bdi dir="ltr" class="nw">${show(close)}</bdi>). لوحة الحالة الراهنة وحدها كانت ستُظهرها جاهزة.</li>`; return; }
    st.className = 'stat st green'; st.textContent = 'جاهز'; why.innerHTML = '<li>مقبولة، ولم ينتهِ تاريخها، ولن ينتهي قبل إغلاق الدورة.</li>';
  };
  el.addEventListener('input', () => { $$('[data-p]', el).forEach(x => x.classList.remove('on')); calc(); });
  el.addEventListener('change', () => { $$('[data-p]', el).forEach(x => x.classList.remove('on')); calc(); });
  el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); set(presets[+b.dataset.p].v); calc(); });
  set(presets[0].v); calc();
};

// مستويات النضج لدى أداء، ولماذا لا تُدمج المقاييس
W.maturity = el => {
  const B = [[1, 1.5, 'مبتدئ'], [1.5, 2.5, 'الأولية'], [2.5, 3.5, 'الانتقالية'], [3.5, 4.5, 'المتقدمة'], [4.5, 5, 'القيادية']];
  const pos = x => `${(x - 1) / 4 * 100}%`;
  el.innerHTML = `<h3 class="wt">مستويات النضج لدى أداء</h3><p class="soft small">النطاقات من الدليل (ص 15)، وتصف الجهة كلها. والدليل لا ينشر معادلة من نتائج المعايير إلى مستوى.</p>
    <label class="small soft" style="display:flex;align-items:center;gap:10px">قراءة الجهة لنفسها<input type="range" min="1" max="5" step="0.01" class="mv" style="flex:1" aria-label="قراءة النضج"><b class="mvv" dir="ltr" style="min-width:56px"></b></label>
    <div class="bands">${B.map(b => `<span style="inset-inline-start:${pos(b[0])};width:calc(${pos(b[1])} - ${pos(b[0])})" data-b="${b[2]}">${b[2]}</span>`).join('')}<i class="tgt" style="inset-inline-start:${pos(3)}" title="مستهدف EASPM"></i><i class="mk"></i></div>
    <div class="ticks" style="direction:ltr">${[1, 1.5, 2.5, 3.5, 4.5, 5].map(x => `<span style="left:${(5 - x) / 4 * 100}%">${x}</span>`).join('')}</div>
    <p class="lv" style="margin-top:28px"></p>
    <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
    <h3 class="wt" style="font-size:17px">رقم واحد للنضج؟</h3>
    <div class="form"><label>أداء (من 1 إلى 5)<input type="number" step="0.1" min="1" max="5" data-k="a" value="3.2"></label><label>نموذج آخر (من −1 إلى 5)<input type="number" step="0.1" min="-1" max="5" data-k="e" value="2"></label></div>
    <div class="mix small" style="margin-top:10px"></div>`;
  const calc = () => {
    const v = +$('.mv', el).value; $('.mvv', el).textContent = v.toFixed(2);
    const b = B.find((x, i) => v >= x[0] && (v < x[1] || i === B.length - 1));
    $('.mk', el).style.insetInlineStart = pos(v);
    $$('[data-b]', el).forEach(s => s.classList.toggle('on', s.dataset.b === b[2]));
    $('.lv', el).innerHTML = `<span class="stat">${b[2]}</span> <span class="small">${v === 3.18 ? 'مثال الدرس: 3.18 من 5. ' : ''}الخط المتقطع عند 3 مستهدف عمل من EASPM لسجل الفجوات، لا درجة نجاح.</span>`;
    const a = +$('[data-k="a"]', el).value, e = +$('[data-k="e"]', el).value;
    const p1 = a / 5 * 100, p2 = (a - 1) / 4 * 100, q = (e + 1) / 6 * 100;
    $('.mix', el).innerHTML = `<p style="margin:0"><s>المتوسط: <bdi dir="ltr">${fmtN((a + e) / 2)}</bdi></s> ← رقم لا يصف شيئًا، لأن المقياسين مختلفان.</p>
      <p style="margin:6px 0 0">وحتى التحويل إلى نسبة مئوية اختراع: قراءة أداء نفسها تصير <bdi dir="ltr">${Math.round(p1)}%</bdi> لو قسمناها على 5، و<bdi dir="ltr">${Math.round(p2)}%</bdi> لو حسبناها من بداية المقياس، ولا جهة تنشر أيًّا من الطريقتين. والنموذج الآخر <bdi dir="ltr">${Math.round(q)}%</bdi> بطريقة ثالثة.</p>
      <p style="margin:6px 0 0"><span class="stat green">الصحيح</span> كل نتيجة بمقياسها: <bdi dir="ltr">${fmtN(a)} / 5</bdi>، و<bdi dir="ltr">${fmtN(e)}</bdi> على مقياس من <bdi dir="ltr">−1</bdi> إلى <bdi dir="ltr">5</bdi>، ومعها أساس الاحتساب.</p>`;
  };
  $('.mv', el).value = 3.18;
  el.addEventListener('input', calc);
  calc();
};

// ══════════ أدوات الفصل السادس
const mins = n => plural(n, 'دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة');
const hours = n => plural(n, 'ساعة واحدة', 'ساعتان', 'ساعات', 'ساعة');

// قواعد الدخول كما تأتي: كلمة المرور والقفل والجلسة
W.loginpol = el => {
  el.innerHTML = `<h3 class="wt">هل تُقبل كلمة المرور؟ ومتى تنتهي الجلسة؟</h3><p class="soft small">القيم كما تأتي بها المنصة، ويستطيع مسؤول المنصة تغييرها للنسخة كلها.</p>
    <div class="form">
      <label style="grid-column:1/-1">كلمة مرور للتجربة<input type="text" data-k="pw" value="Etharien2026" autocomplete="off" spellcheck="false" dir="ltr"></label>
      <label>محاولات فاشلة متتالية<input type="number" min="0" max="20" value="3" data-k="fail" inputmode="numeric"></label>
      <label>دقائق دون نشاط<input type="number" min="0" max="600" value="10" data-k="idle" inputmode="numeric"></label>
      <label>ساعات منذ بدء الجلسة<input type="number" min="0" max="48" value="4" data-k="hrs" inputmode="numeric"></label>
    </div>
    <div class="checks" style="margin-top:10px"><label class="small"><input type="checkbox" data-k="two"> دخول بالحساب نفسه من مكان آخر</label></div>
    <ul class="chk"></ul><div class="out small"></div>`;
  const g = k => $(`[data-k="${k}"]`, el);
  const calc = () => {
    const pw = g('pw').value;
    const rules = [
      [[...pw].length >= 10, `10 أحرف على الأقل (الحالي: ${[...pw].length})`],
      [/[A-Z]/.test(pw), 'حرف كبير'],
      [/[a-z]/.test(pw), 'حرف صغير'],
      [/[0-9]/.test(pw), 'رقم'],
      [/[^\p{L}\p{N}\s]/u.test(pw), 'رمز، مثل ! أو @ أو #']
    ];
    const okPw = rules.every(r => r[0]);
    const n = k => Math.max(0, Math.floor(+g(k).value || 0));
    const fail = n('fail'), idle = n('idle'), hrs = n('hrs'), two = g('two').checked;
    const lock = fail >= 5;
    const end = two || idle >= 30 || hrs >= 12;
    const why = two ? 'الدخول من مكان مختلف ينهي الجلسة الأولى، فلا جلستان في وقت واحد.'
      : idle >= 30 ? '30 دقيقة دون نشاط تنهي الجلسة بخروج تلقائي.'
      : hrs >= 12 ? 'لا تدوم أي جلسة أكثر من 12 ساعة، حتى مع النشاط.'
      : `باقي ${mins(30 - idle)} خمول قبل الخروج التلقائي، و${hours(12 - hrs)} قبل الحد الأقصى.`;
    $('.chk', el).innerHTML = rules.map(r => `<li class="${r[0] ? 'ok' : ''}">${r[1]}</li>`).join('');
    $('.out', el).innerHTML = `<p style="margin:8px 0"><span class="stat ${okPw ? 'green' : 'red'}">${okPw ? 'كلمة المرور مقبولة' : 'كلمة المرور مرفوضة'}</span></p>
      <p style="margin:8px 0"><span class="stat ${lock ? 'red' : 'green'}">${lock ? 'الحساب مقفل 15 دقيقة' : 'الحساب غير مقفل'}</span> ${lock ? 'مدة تكفي لإيقاف التخمين، وقصيرة بما يكفي ليعود صاحب الخطأ في الصباح نفسه.' : `باقي ${plural(5 - fail, 'محاولة واحدة', 'محاولتان', 'محاولات', 'محاولة')} قبل القفل.`}</p>
      <p style="margin:8px 0"><span class="stat ${end ? 'amber' : 'green'}">${end ? 'الجلسة انتهت' : 'الجلسة قائمة'}</span> ${why}</p>
      <p class="soft" style="margin:8px 0 0">وكلمة المرور تنتهي بعد 90 يومًا، ولا تتكرر آخر خمس، والحساب الجديد يستبدلها عند أول دخول.</p>`;
  };
  el.addEventListener('input', calc); el.addEventListener('change', calc); calc();
};

// من يملك الإعداد؟ مدير الجهة أو مسؤول المنصة
W.owner = el => sortWidget(el, {
  own: { name: 'من يملك الإعداد؟', cats: ['مدير الجهة', 'مسؤول المنصة'], items: [
    ['رفع الحد الأدنى لطول كلمة المرور من 10 إلى 15 حرفًا', 1, 'سياسة الدخول للنسخة كلها، ولا تُغيَّر إلا من حساب لا ينتمي إلى أي جهة، فتسري على حسابات كل الجهات.'],
    ['تعطيل حساب موظف غادر المنظمة', 0, 'مدير الجهة يرى حسابات جهته ويديرها من صفحة مراجعة الصلاحيات، وفيها زر «تعطيل».'],
    ['تشغيل الرسائل النصية لقاعدة «انتقال مستخلص مالي»', 1, 'الرسائل النصية تُرسل عبر بوابة المنصة وعلى حسابها، فلا يملك تشغيلها لأي قاعدة إلا مسؤول المنصة.'],
    ['إيقاف الرسائل النصية لقاعدة سبق تشغيلها', 0, 'تشغيلها لمسؤول المنصة وحده، لكن الجهة تستطيع إيقافها دائمًا.'],
    ['فرض التحقق بخطوتين على الحسابات المحلية', 1, 'التحقق بخطوتين اختياري افتراضيًا، ويستطيع مسؤول المنصة فرضه على الحسابات المحلية.'],
    ['إضافة حقل «مستوى الجاهزية» إلى نموذج بوابة التخطيط', 0, 'منشئ النماذج من شاشات مدير الجهة في هذا الدرس، ويبني نماذج مساحة العمل دون شيفرة.'],
    ['الحذف النهائي', 1, 'من قائمة ما يمس النسخة كلها، فهو لمسؤول المنصة لا لمسؤول الجهة.'],
    ['اختبار الدخول الموحد والدليل', 1, 'إعدادات الهوية إعداد واحد للنسخة، واختبارها من اختصاص مسؤول المنصة.']
  ] }
}, 'من يملك هذا الإعداد؟');

// صف من منشئ النماذج: هل الحقل مكتمل باللغتين؟
W.formcheck = el => {
  const TY = { text: 'نص', long: 'نص طويل', number: 'رقم', date: 'تاريخ', list: 'قائمة' };
  const presets = [
    { n: 'حقل مكتمل', v: ['readiness_level', 'مستوى الجاهزية', 'Readiness level', 'list', 'منخفض|Low, متوسط|Medium, مرتفع|High'] },
    { n: 'تسمية ناقصة', v: ['approved_budget', 'الميزانية المعتمدة (مليون ريال)', '', 'number', ''] },
    { n: 'خيار بلغة واحدة', v: ['risk_reviewed', 'تمت مراجعة سجل المخاطر', 'Risk register reviewed', 'list', 'نعم|Yes, لا'] },
    { n: 'بلا مفتاح', v: ['', 'تاريخ اعتماد الخطة المرجعية', 'Baseline approval date', 'date', ''] }
  ];
  el.innerHTML = `<h3 class="wt">هل الحقل مكتمل باللغتين؟</h3><p class="soft small">صف واحد من منشئ النماذج: مفتاح، وتسميتان، ونوع، وللقوائم خيارات بصيغة <bdi dir="ltr">عربي|EN</bdi> مفصولة بفواصل.</p>
    <div class="presets">${presets.map((p, i) => `<button class="chip${i ? '' : ' on'}" data-p="${i}">${p.n}</button>`).join('')}</div>
    <div class="form">
      <label>المفتاح (للآلة)<input type="text" data-k="key" dir="ltr" autocomplete="off" spellcheck="false"></label>
      <label>النوع<select data-k="type">${Object.entries(TY).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
      <label>التسمية العربية<input type="text" data-k="ar"></label>
      <label>التسمية الإنجليزية<input type="text" data-k="en" dir="ltr"></label>
      <label class="ol" style="grid-column:1/-1">الخيارات<input type="text" data-k="opts"></label>
    </div>
    <ul class="chk"></ul><div class="out small"></div>`;
  const g = k => $(`[data-k="${k}"]`, el);
  const AR = /[؀-ۿ]/, EN = /[A-Za-z]/;
  const calc = () => {
    const v = k => g(k).value.trim();
    const key = v('key'), ar = v('ar'), en = v('en'), ty = g('type').value;
    $('.ol', el).hidden = ty !== 'list';
    const chk = [
      [!!key, key ? `المفتاح: <bdi dir="ltr">${esc(key)}</bdi>` : 'المفتاح فارغ، والآلة تحتاج معرّفًا ثابتًا لا يتغير مع الصياغة'],
      [AR.test(ar), ar ? (AR.test(ar) ? 'التسمية العربية موجودة' : 'التسمية العربية بلا حروف عربية') : 'التسمية العربية فارغة'],
      [EN.test(en), en ? (EN.test(en) ? 'التسمية الإنجليزية موجودة' : 'التسمية الإنجليزية بلا حروف إنجليزية') : 'التسمية الإنجليزية فارغة']
    ];
    if (ty === 'list') {
      const items = v('opts').split(/[,،]/).map(s => s.trim()).filter(Boolean);
      const bad = items.filter(s => { const p = s.split('|').map(x => x.trim()); return p.length !== 2 || !AR.test(p[0]) || !EN.test(p[1]); });
      chk.push([items.length > 0 && !bad.length, !items.length ? 'القائمة بلا خيارات' : bad.length ? `خيار بلغة واحدة أو بصيغة خاطئة: ${bad.map(b => `«${esc(b)}»`).join('، ')}` : `${plural(items.length, 'خيار واحد', 'خياران', 'خيارات', 'خيارًا')}، وكل خيار باللغتين`]);
    }
    const ok = chk.every(c => c[0]);
    $('.chk', el).innerHTML = chk.map(c => `<li class="${c[0] ? 'ok' : ''}">${c[1]}</li>`).join('');
    $('.out', el).innerHTML = ok
      ? `<p style="margin:8px 0 0"><span class="stat green">مكتمل باللغتين</span> ولو أُعيدت صياغة التسمية لاحقًا، تبقى التعبئات السابقة مرتبطة بالمفتاح <bdi dir="ltr">${esc(key)}</bdi>، فلا تفقد معناها.</p>`
      : `<p style="margin:8px 0 0"><span class="stat red">غير مكتمل</span> النموذج مكتمل باللغتين أو غير مكتمل إطلاقًا، والنقص يظهر الآن وقت البناء، لا بعد أن يُستخدم النموذج.</p>`;
  };
  const load = i => { const p = presets[i].v; ['key', 'ar', 'en', 'type', 'opts'].forEach((k, j) => g(k).value = p[[0, 1, 2, 3, 4][j]]); calc(); };
  el.addEventListener('input', calc); el.addEventListener('change', calc);
  el.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; $$('[data-p]', el).forEach(x => x.classList.toggle('on', x === b)); load(+b.dataset.p); });
  el.addEventListener('input', () => $$('[data-p]', el).forEach(x => x.classList.remove('on')));
  load(0);
};

// شبكة الإشعارات: لكل حدث ولكل قناة، والرسائل النصية لمسؤول المنصة
W.notify = el => {
  const EV = [['انتقال مستخلص مالي', 1, 1], ['تقديم نموذج بوابة', 1, 0], ['مزامنة منصة اعتماد', 1, 1], ['تعديل مخطط سير عمل', 1, 0]];
  const CH = ['داخل المنصة', 'بريد', 'رسائل نصية'];
  const st = EV.map(e => [e[1], e[2], 0]);
  let who = 'auth', last = '';
  el.innerHTML = `<h3 class="wt">شبكة الإشعارات</h3><p class="soft small">القيم الافتراضية من مثال الدرس: كل الأحداث داخل المنصة، وبعضها في البريد، والرسائل النصية مطفأة لكل القواعد.</p>
    <p class="small" style="margin:0 0 6px"><b>من يغيّر الإعداد؟</b></p>
    <div class="presets"><button class="chip on" data-w="auth">مدير الجهة</button><button class="chip" data-w="plat">مسؤول المنصة</button></div>
    <div class="ngrid"></div><div class="out small"></div>`;
  const draw = () => {
    $('.ngrid', el).innerHTML = `<table><thead><tr><th>الحدث</th>${CH.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${EV.map((e, r) => `<tr><td>${e[0]}</td>${CH.map((c, k) => `<td><button class="tg${st[r][k] ? ' on' : ''}" data-r="${r}" data-c="${k}" aria-pressed="${!!st[r][k]}" aria-label="${e[0]}: ${c}">${st[r][k] ? '✓' : '—'}</button></td>`).join('')}</tr>`).join('')}</tbody></table>`;
    const mail = st.filter(x => x[1]).length, sms = st.filter(x => x[2]).length, app = st.filter(x => x[0]).length;
    const notes = [];
    if (last) notes.push(last);
    if (app < EV.length) notes.push('حدث بلا إشعار داخل المنصة: الأصل أن تعمل كل الأحداث هنا، لأن الإشعار داخل المنصة ينتظر ولا يكلف شيئًا إن لم يُقرأ.');
    if (mail === EV.length) notes.push('كل الأحداث في البريد: هذا نمط الإخفاق المعتاد، الكثير لا القليل، فيعتاد الناس تجاهل الإشعارات ثم يُتجاهل المهم منها كغيره.');
    notes.push(`القنوات التي تقاطع الآن: ${mail} في البريد، و${sms} في الرسائل النصية. وكل إشعار مفعّل يصل إلى حسابات الجهة وحدها، أما مدير النظام فلا ينتمي إلى أي جهة، فلا يصله شيء منها.`);
    $('.out', el).innerHTML = notes.map(n => `<p style="margin:8px 0">${n}</p>`).join('');
  };
  el.addEventListener('click', e => {
    const w = e.target.closest('[data-w]');
    if (w) { who = w.dataset.w; $$('[data-w]', el).forEach(x => x.classList.toggle('on', x === w)); last = ''; draw(); return; }
    const b = e.target.closest('.tg'); if (!b) return;
    const r = +b.dataset.r, c = +b.dataset.c, on = st[r][c];
    if (c === 2 && !on && who === 'auth') { last = `<span class="stat red">مرفوض</span> تشغيل الرسائل النصية لأي قاعدة لمسؤول المنصة وحده، لأنها تُرسل عبر بوابة المنصة وعلى حسابها.`; draw(); return; }
    st[r][c] = on ? 0 : 1;
    last = c !== 2 ? '' : on ? `أُوقفت الرسائل النصية لقاعدة «${EV[r][0]}»${who === 'auth' ? '، والجهة تستطيع إيقافها دائمًا' : ''}.` : `<span class="stat amber">مفعّلة</span> شغّل مسؤول المنصة الرسائل النصية لقاعدة «${EV[r][0]}». وهي تقاطع شخصًا قد يكون يقود سيارته أو نائمًا أو في إجازة.`;
    draw();
  });
  draw();
};

// مكتب الخدمة: من يرى الطلب؟ ولمن يجوز إسناده؟
W.deskview = el => {
  const V = {
    req: ['صاحبة الطلب: سارة (مدير مشروع)', 1, 'صاحب الطلب يرى طلبه دائمًا، ولو لم يكن في الفريق.'],
    pm: ['مدير المحافظ (يحمل صلاحية الإدارة)', 1, 'من يملك صلاحية الإدارة يرى كل شيء.'],
    aa: ['مدير الجهة (يحمل صلاحية الإدارة)', 1, 'من يملك صلاحية الإدارة يرى كل شيء.'],
    tm: ['موظف أُضيف إلى فريق «مكتب الدعم»', 1, 'عضو الفريق يرى طابور فريقه، وفيه هذا الطلب.'],
    ot: ['موظف آخر في الجهة، ليس في الفريق', 0, 'لا يرى الطلب إلا بعد انضمامه إلى فريق الطلب.']
  };
  const A = {
    tm: 'حساب نشط في الجهة، وعضو في فريق الطلب',
    nt: 'حساب نشط في الجهة، ليس في فريق الطلب',
    sus: 'حساب موقوف في الجهة',
    oth: 'حساب في جهة أخرى',
    txt: 'اسم مكتوب باليد'
  };
  el.innerHTML = `<h3 class="wt">من يرى طلب سارة؟ ولمن يجوز إسناده؟</h3><p class="soft small">مثال الدرس: كل طلب يذهب إلى فريق «مكتب الدعم»، وسارة تقدّم طلبًا ودورها بلا صلاحية الإدارة.</p>
    <div class="form"><label style="grid-column:1/-1">من ينظر إلى اللوحة؟<select data-k="v">${Object.entries(V).map(([k, x]) => `<option value="${k}">${x[0]}</option>`).join('')}</select></label></div>
    <p class="vres" style="margin:10px 0 16px"></p>
    <div class="form">
      <label>من يتولى الإسناد؟<select data-k="adm"><option value="0">لا يملك صلاحية الإدارة</option><option value="1">يملك صلاحية الإدارة</option></select></label>
      <label>إلى من؟<select data-k="as">${Object.entries(A).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
    </div>
    <p class="ares" style="margin:10px 0 0"></p>`;
  const calc = () => {
    const v = V[$('[data-k="v"]', el).value];
    $('.vres', el).innerHTML = `<span class="stat ${v[1] ? 'green' : 'red'}">${v[1] ? 'يرى الطلب' : 'لا يرى الطلب'}</span> ${v[2]}`;
    const adm = $('[data-k="adm"]', el).value === '1', as = $('[data-k="as"]', el).value;
    const [ok, why] = as === 'txt' ? [0, 'لا نص حر أبدًا: المسند إليه مرجع لمستخدم حقيقي.']
      : as === 'sus' || as === 'oth' ? [0, 'المسند إليه يجب أن يكون حسابًا نشطًا في الجهة نفسها، وهذا تعامله المنصة تمامًا كاسم لا وجود له.']
      : as === 'nt' ? (adm ? [1, 'من يملك صلاحية الإدارة يستطيع الإسناد إلى حساب نشط في الجهة ولو لم يكن في الفريق.'] : [0, 'ما لم يملك من يتولى الإسناد صلاحية الإدارة، يجب أن يكون المسند إليه عضوًا في فريق الطلب.'])
      : [1, 'حساب حقيقي نشط في الجهة وعضو في الفريق، فالإسناد جائز.'];
    $('.ares', el).innerHTML = `<span class="stat ${ok ? 'green' : 'red'}">${ok ? 'الإسناد جائز' : 'الإسناد مرفوض'}</span> ${why}`;
  };
  el.addEventListener('change', calc); calc();
};

// ساعة الحل: الإيقاف يُضاف إلى الموعد
W.slaclock = el => {
  const P = { c: ['حرجة', 60, 480], h: ['عالية', 240, 1440], m: ['متوسطة', 480, 4320], l: ['منخفضة', 1440, 10080] };
  el.innerHTML = `<h3 class="wt">متى موعد الحل؟</h3><p class="soft small">القيم الأولى بالدقائق. ومثال الدرس جاهز: أولوية عالية، والتقديم الساعة 08:00، والانتظار من 10:00 إلى 14:00.</p>
    <div class="form">
      <label>الأولوية<select data-k="p">${Object.entries(P).map(([k, x]) => `<option value="${k}"${k === 'h' ? ' selected' : ''}>${x[0]} (استجابة ${x[1]} د، حل ${x[2]} د)</option>`).join('')}</select></label>
      <label>وقت تقديم الطلب (اليوم)<input type="time" data-k="s" value="08:00"></label>
      <label>بداية «بانتظار صاحب الطلب»<input type="time" data-k="a" value="10:00"></label>
      <label>نهايتها (وصول الجواب)<input type="time" data-k="b" value="14:00"></label>
    </div>
    <div class="checks" style="margin-top:10px"><label class="small"><input type="checkbox" data-k="on" checked> حدث انتظار في يوم التقديم</label></div>
    <div class="out"></div>`;
  const g = k => $(`[data-k="${k}"]`, el);
  const tm = v => { const [h, m] = String(v || '').split(':').map(Number); return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : NaN; };
  const hhmm = m => `${String(Math.floor(m % 1440 / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const dayW = d => d === 0 ? 'اليوم' : d === 1 ? 'غدًا' : d === 2 ? 'بعد غد' : `بعد ${days(d)}`;
  const at = m => `<span class="nw"><bdi dir="ltr">${hhmm(m)}</bdi> ${dayW(Math.floor(m / 1440))}</span>`;
  const calc = () => {
    const p = P[g('p').value], s = tm(g('s').value), a = tm(g('a').value), b = tm(g('b').value), on = g('on').checked;
    const out = $('.out', el);
    g('a').disabled = g('b').disabled = !on;
    if (!Number.isFinite(s)) { out.innerHTML = '<p class="small">وقت التقديم مطلوب.</p>'; return; }
    const R0 = s + p[1], X0 = s + p[2];
    let pause = 0;
    if (on) {
      if (!Number.isFinite(a) || !Number.isFinite(b) || a < s || b <= a) { out.innerHTML = '<p class="small"><span class="stat amber">الأوقات تحتاج مراجعة</span> الانتظار يبدأ بعد تقديم الطلب، وينتهي بعد أن يبدأ، في اليوم نفسه.</p>'; return; }
      if (a >= X0) { out.innerHTML = '<p class="small"><span class="stat amber">الأوقات تحتاج مراجعة</span> الانتظار هنا يبدأ بعد موعد الحل الأصلي، والمثال يحتاج انتظارًا قبله.</p>'; return; }
      pause = b - a;
    }
    const X1 = X0 + pause;
    out.innerHTML = `<div class="kpis k3" style="margin-top:12px">
        <div><dt>موعد الحل الأصلي</dt><dd style="direction:rtl">${at(X0)}</dd></div>
        <div><dt>دقائق الإيقاف في السجل</dt><dd><bdi dir="ltr">${pause}</bdi></dd></div>
        <div><dt>موعد الحل الآن</dt><dd class="green" style="direction:rtl">${at(X1)}</dd></div>
      </div>
      <p class="small" style="margin:10px 0 0">${pause ? `<span class="stat green">الانتظار لا يُحسب على المكتب</span> انتظر الطلب صاحبه ${hours(Math.floor(pause / 60))}${pause % 60 ? ` و${mins(pause % 60)}` : ''}، فتحرك الموعد بالقدر نفسه. ولو استمرت الساعة أثناء الانتظار، لقيس الفريق مقابل ${at(X0)} وخسر ${mins(pause)} لم يكن العمل فيها بيده، وخلال شهر يتعلم الكف عن السؤال والتخمين بدلًا منه.` : 'بلا انتظار: الموعد كما هو، والساعة تعمل من لحظة التقديم.'}</p>
      <p class="small soft" style="margin:8px 0 0">وللاستجابة ساعتها المنفصلة، وموعدها الأصلي هنا ${at(R0)}. والإيقاف يُضاف إلى الموعدين ما دامت الساعتان تعملان.</p>`;
  };
  el.addEventListener('input', calc); el.addEventListener('change', calc); calc();
};

// الملاحظة الخارجية: رد بالبريد أم تحويل؟
W.portal = el => {
  const OW = ['خالد (مدير المحافظ)', 'م. سارة العتيبي (مدير مشروع)'];
  const NOTE = 'تأخر توريد المصاعد يهدد موعد التسليم';
  let act = '';
  el.innerHTML = `<h3 class="wt">ماذا نفعل بالملاحظة الخارجية؟</h3><p class="soft small">مثال توضيحي: تقرير سير عمل من استشاري وصل إلى صندوق التقارير الواردة.</p>
    <div class="inrep"><b>تقرير سير العمل الشهري</b> <span class="small soft">· شركة الإنشاءات النموذجية · <bdi dir="ltr">RPT-0042</bdi></span><br><span class="small">الملاحظة: ${NOTE}.</span> <span class="tagx">لم تُفحص</span></div>
    <div class="presets" style="margin-top:10px"><button class="chip" data-a="mail">رد بالبريد</button><button class="chip" data-a="issue">تحويل إلى مشكلة</button><button class="chip" data-a="risk">تحويل إلى خطر</button></div>
    <div class="form own" hidden style="margin-top:10px"><label style="grid-column:1/-1">المالك المسمّى<select data-k="o">${OW.map((o, i) => `<option value="${i}">${o}</option>`).join('')}</select></label></div>
    <div class="out"></div>`;
  const draw = () => {
    const out = $('.out', el);
    $('.own', el).hidden = !(act === 'issue' || act === 'risk');
    if (!act) { out.innerHTML = '<p class="small soft" style="margin:10px 0 0">يُختار ما يحدث للملاحظة، ثم تُتتبَّع السلسلة كما يتتبعها المدقق.</p>'; return; }
    const own = OW[+$('[data-k="o"]', el).value], kind = act === 'risk' ? 'خطر' : 'مشكلة';
    const steps = act === 'mail'
      ? [[1, 'الملاحظة الخارجية', 'التقرير في صندوق الوارد'], [1, 'من قرأها', 'قارئ التقرير'], [0, 'القرار', 'في سلسلة رسائل بريد، خارج المنصة'], [0, 'المسؤول اليوم', 'لا مالك مسمّى']]
      : [[1, 'الملاحظة الخارجية', 'التقرير في صندوق الوارد، ورابط دائم إليه'], [1, 'من قرأها', 'قارئ التقرير'], [1, 'القرار', `تحويلها إلى ${kind}`], [1, 'المسؤول اليوم', own]];
    out.innerHTML = `${act === 'mail' ? '' : `<p class="small" style="margin:10px 0 0">${kind === 'خطر' ? 'خطر' : 'مشكلة'} جديد${kind === 'مشكلة' ? 'ة' : ''} بعنوان: <b>من تقرير <bdi dir="ltr">RPT-0042</bdi>: ${NOTE}</b></p>`}
      <ol class="chain">${steps.map(s => `<li class="${s[0] ? 'ok' : 'br'}"><b>${s[1]}</b><span class="small">${s[2]}</span></li>`).join('')}</ol>
      <p class="small" style="margin:0">${act === 'mail' ? '<span class="stat red">السلسلة انقطعت</span> انتهت في بريد أحدهم، ولن يجد المدقق بعد ستة أشهر من قرر ماذا، ولا من المسؤول اليوم.' : '<span class="stat green">السلسلة سليمة</span> من الملاحظة الخارجية إلى مالك مسمّى، وهذا ما يجعل الشاشة منصة حوكمة لا مخزن وثائق.'}</p>
      <p class="small soft" style="margin:8px 0 0">والمرفق موسوم «لم تُفحص» لأن ماسح الملفات غير مفعّل في هذه البيئة، والمنصة لا تمرره على أنه آمن.</p>`;
  };
  el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; act = b.dataset.a; $$('[data-a]', el).forEach(x => x.classList.toggle('on', x === b)); draw(); });
  el.addEventListener('change', draw);
  draw();
};

// أين مكان الجواب: دليل المنتج أم قاعدة المعرفة؟
W.kbsort = el => sortWidget(el, {
  kb: { name: 'أين مكان الجواب؟', cats: ['دليل المنتج', 'قاعدة المعرفة'], items: [
    ['ماذا يحدث لساعتي مستوى الخدمة حين ينتقل الطلب إلى «بانتظار صاحب الطلب»؟', 0, 'سؤال عن تصرف البرنامج نفسه: الساعتان تتوقفان. مكانه دليل المنتج.'],
    ['من أين نبدأ صباح الأحد في جهتنا؟', 1, 'طريقة عمل هذه المنظمة، تكتبها الجهة لنفسها. ومثال الشاشة مقالة «البدء في المنصة».'],
    ['كيف نضيف مشروعًا جديدًا عندنا؟', 1, 'من الأسئلة الشائعة في قاعدة المعرفة بمثال الدرس: كيف تعمل الجهة، لا كيف يعمل البرنامج.'],
    ['كم محاولة فاشلة تقفل الحساب في الإعداد الافتراضي؟', 0, 'قاعدة يطبقها البرنامج (5 محاولات و15 دقيقة)، فمكانها دليل المنتج.'],
    ['من يعتمد تقارير الاستشاريين في إدارتنا قبل قبولها؟', 1, 'قرار تنظيمي داخلي له مالكه ودورة مراجعته، فمكانه قاعدة المعرفة.'],
    ['هل ينفذ الوكيل إجراءً دون اعتماد؟', 0, 'سلوك البرنامج: الوكيل لا ينفذ شيئًا من تلقاء نفسه. مكانه دليل المنتج.']
  ] }
}, 'دليل المنتج أم قاعدة المعرفة؟');

// الوكيل يقترح، والاعتماد والتنفيذ وسجل التدقيق
W.agent = el => {
  const AC = [['تحديث جدول مشروع متأخر', 'تحرير الجداول'], ['تسجيل قراءة مؤشر متأخرة', 'إدخال البيانات'], ['اعتماد مستخلص معلّق', 'اعتماد المستخلصات']];
  let run = 0;
  el.innerHTML = `<h3 class="wt">ما الذي يُنفَّذ؟</h3><p class="soft small">مثال توضيحي: الإجراءات الثلاثة من صنع المرجع، والقواعد من الدرس.</p>
    <div class="form"><label style="grid-column:1/-1">الهدف في جملة واحدة<input type="text" data-k="goal" value="أين تتعرض محفظتي للخطر؟"></label></div>
    <p class="small" style="margin:12px 0 6px"><b>إجراءات اقترحها الوكيل</b>، ولكل منها خانة اعتماد:</p>
    <div class="checks">${AC.map((a, i) => `<label class="small"><input type="checkbox" data-i="${i}"><span>${a[0]}<br><span class="soft">يحتاج صلاحية «${a[1]}»</span></span></label>`).join('')}</div>
    <div class="form" style="margin-top:10px"><label style="grid-column:1/-1">الصلاحيات لحظة التنفيذ<select data-k="role"><option value="-1">لم يتغير الدور: كل الصلاحيات قائمة</option>${AC.map((a, i) => `<option value="${i}">تغيّر الدور: سُحبت «${a[1]}»</option>`).join('')}</select></label></div>
    <div class="presets" style="margin-top:12px"><button class="btn" data-x="run">تنفيذ ما اعتُمد</button><button class="btn ghost" data-x="close">إغلاق الصفحة دون اعتماد</button></div>
    <div class="out small"></div>
    <p class="small" style="margin:14px 0 4px"><b>سجل التدقيق</b></p><ol class="log small"><li class="soft">لا تشغيلات بعد.</li></ol>`;
  el.addEventListener('click', e => {
    const x = e.target.closest('[data-x]'); if (!x) return;
    const goal = $('[data-k="goal"]', el).value.trim(), out = $('.out', el), log = $('.log', el);
    if (!goal) { out.innerHTML = '<p style="margin:10px 0 0"><span class="stat amber">الهدف مطلوب</span> الوكيل يبدأ بهدف في جملة واحدة، ويُحفظ الهدف مع التشغيل.</p>'; return; }
    const appr = $$('[data-i]', el).map(c => c.checked), role = +$('[data-k="role"]', el).value;
    if (x.dataset.x === 'close') appr.fill(false);
    const res = AC.map((a, i) => !appr[i] ? [0, `${a[0]}: لم يُنفَّذ، لأنه لم يُعتمد.`] : role === i ? [2, `${a[0]}: لم يمضِ، فالصلاحية «${a[1]}» تُراجَع لحظة التنفيذ ولم تعد قائمة.`] : [1, `${a[0]}: نُفّذ بعد الاعتماد، والصلاحية قائمة لحظة التنفيذ.`]);
    const done = res.filter(r => r[0] === 1).length;
    out.innerHTML = `<p style="margin:10px 0 6px"><span class="stat ${done ? 'green' : ''}">${done ? `نُفّذ ${plural(done, 'إجراء واحد', 'إجراءان', 'إجراءات', 'إجراءً')}` : 'لم يُنفَّذ شيء'}</span></p><ul style="margin:0">${res.map(r => `<li>${r[1]}</li>`).join('')}</ul>`;
    run++;
    if (run === 1) log.innerHTML = '';
    log.insertAdjacentHTML('afterbegin', `<li><b>تشغيل ${run}</b> · الهدف: «${esc(goal)}» · ${x.dataset.x === 'close' ? 'أُغلقت الصفحة دون اعتماد' : `معتمد ${appr.filter(Boolean).length} من 3`} · نُفّذ ${done}</li>`);
    $$('[data-i]', el).forEach(c => c.checked = false);
  });
};

// لوحة صحة التكاملات: الصادقة مقابل المجمّلة
W.health = el => {
  const R = [
    ['ok', 'قاعدة البيانات', 'الأساس والمستأجر يستجيبان · <bdi dir="ltr">16ms</bdi>'],
    ['ok', 'المجدول', 'الحلقة حية؛ آخر نبضة <bdi dir="ltr">04:58:34</bdi> بتوقيت <bdi dir="ltr">UTC</bdi>'],
    ['off', 'البريد <bdi dir="ltr">(SMTP)</bdi>', 'غير مهيأ؛ البريد يذهب لصندوق متتبَّع'],
    ['sim', 'الدخول الموحد <bdi dir="ltr">(OIDC)</bdi>', 'وضع المحاكاة: مصدر هوية داخلي تجريبي'],
    ['off', 'مزامنة الدليل', 'المزامنة معطلة'],
    ['off', '<bdi dir="ltr">LDAP</bdi>', 'المصادقة محلية فقط'],
    ['sim', 'الرسائل النصية', 'وضع المحاكاة: الرسائل تُدوَّن في ملف محلي'],
    ['off', 'ترحيل سجلات الأمن <bdi dir="ltr">(SIEM)</bdi>', 'الترحيل معطل'],
    ['off', 'فاحص الملفات <bdi dir="ltr">(ClamAV)</bdi>', 'غير مفعّل؛ ملفات البوابة توسم «لم تُفحص»'],
    ['off', 'محرك المساعد', 'لا مفتاح؛ المحرك المحلي يجيب'],
    ['sim', 'اعتماد', 'محاكاة <bdi dir="ltr">(sandbox)</bdi>؛ لا نداء خارجيًا في هذا الإصدار'],
    ['sim', 'نفاذ', 'محاكاة: رمز تحقق محلي']
  ];
  const ST = { ok: ['سليم', 'green'], off: ['غير مفعّل', ''], sim: ['محاكاة', 'amber'] };
  let f = 'all';
  el.innerHTML = `<h3 class="wt">صحة التكاملات</h3><p class="soft small">الصفوف كما في مثال الدرس. والألوان هنا للتمييز في المرجع.</p>
    <div class="presets"><button class="chip on" data-f="all">الكل (${R.length})</button>${Object.entries(ST).map(([k, s]) => `<button class="chip" data-f="${k}">${s[0]} (${R.filter(r => r[0] === k).length})</button>`).join('')}</div>
    <div class="checks" style="margin-top:8px"><label class="small"><input type="checkbox" data-k="pretty"> لو كانت اللوحة تُجمّل الحالات</label></div>
    <ul class="hl"></ul><div class="out small"></div>`;
  const draw = () => {
    const pretty = $('[data-k="pretty"]', el).checked;
    $$('[data-f]', el).forEach(b => b.disabled = pretty);
    const rows = pretty ? R : R.filter(r => f === 'all' || r[0] === f);
    $('.hl', el).innerHTML = rows.map(r => { const s = pretty ? ST.ok : ST[r[0]]; return `<li><span class="stat sm ${s[1]}">${s[0]}</span><b>${r[1]}</b><span class="small soft">${pretty ? 'متصل' : r[2]}</span></li>`; }).join('');
    $('.out', el).innerHTML = pretty
      ? '<p style="margin:8px 0"><span class="stat red">لوحة لا تُصدَّق</span> كل شيء أخضر: العرض يمضي بسلاسة ولا أحد يسأل. ثم بعد أشهر من التنفيذ يحاول أحدهم التقديم عبر «اعتماد»، فيكتشف أن التكامل لم يبنه أحد قط، ويصير كل صف أخضر هنا موضع شك دفعة واحدة.</p>'
      : '<p style="margin:8px 0">«المحاكاة تقول إنها محاكاة»: لا تُعرض بيئة اختبار كاتصال إنتاج عامل. وللوحة ست حالات، ثلاث منها في هذا المثال. وهي لمدير النظام وحده، ولا تسمي الجهاز: لا معرّف مضيف ولا عملية.</p>';
  };
  el.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b || b.disabled) return; f = b.dataset.f; $$('[data-f]', el).forEach(x => x.classList.toggle('on', x === b)); draw(); });
  el.addEventListener('change', draw);
  draw();
};

route();
}
