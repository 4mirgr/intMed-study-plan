import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../docs/js/intmed-i18n.js',import.meta.url),'utf8');

class Element{
 constructor(tag,attrs={},children=[]){this.nodeType=1;this.tagName=tag.toUpperCase();this.attrs={...attrs};this.children=[];this.parentElement=null;this.typedValue='';this.writes=0;children.forEach(c=>this.append(c));}
 append(child){this.children.push(child);child.parentElement=this;return child;}
 get id(){return this.attrs.id||'';}
 get lang(){return this.attrs.lang||'';}set lang(v){this.setAttribute('lang',v);}
 get dir(){return this.attrs.dir||'';}set dir(v){this.setAttribute('dir',v);}
 get value(){return this.tagName==='OPTION'?(this.attrs.value??this.children.map(c=>c.data||'').join('')):this.typedValue;}set value(v){this.typedValue=v;}
 getAttribute(k){return Object.hasOwn(this.attrs,k)?this.attrs[k]:null;}
 hasAttribute(k){return Object.hasOwn(this.attrs,k);}
 setAttribute(k,v){this.attrs[k]=String(v);this.writes++;}
 removeAttribute(k){delete this.attrs[k];this.writes++;}
 getClientRects(){return this.attrs.hidden!==undefined?[]:[{}];}
 matches(selector){
  if(selector.startsWith('#'))return this.id===selector.slice(1);
  if(selector.startsWith('.'))return (this.attrs.class||'').split(/\s+/).includes(selector.slice(1));
  const a=/^\[([^=\]]+)(?:="([^\"]*)")?\]$/.exec(selector);if(a)return this.hasAttribute(a[1])&&(a[2]===undefined||this.attrs[a[1]]===a[2]);
  return this.tagName.toLowerCase()===selector.toLowerCase();
 }
 closest(selector){let n=this;while(n){if(selector.split(',').some(s=>n.matches(s.trim())))return n;n=n.parentElement;}return null;}
}
const text=data=>({nodeType:3,data,parentElement:null});
const element=(tag,attrs,...children)=>new Element(tag,attrs,children.map(c=>typeof c==='string'?text(c):c));
function fixture(initialStorage={}){
 const button=element('button',{id:'signIn',title:'ورود', 'aria-label':'ورود'},'ورود');
 const input=element('input',{placeholder:'نام کاربری'});input.value='نام شخصی تغییر نکند';
 const textarea=element('textarea',{placeholder:'یادداشت کوتاه دربارهٔ این مبحث...'},'متن پیش‌فرض شخصی');textarea.value='یادداشت کاربر';
 const option=element('option',{},'رزیدنت سال ۴'),explicit=element('option',{value:'medical'},'دانشجوی پزشکی');
 const select=element('select',{},option,explicit);
 const note=element('p',{'data-user-content':''},'یادداشت کاربر محرمانه');
 const clinical=element('section',{'data-i18n-content':'',lang:'fa',dir:'rtl'},'متن علمی فارسی نیازمند ترجمه معتبر');
 const name=element('span',{id:'userLabel'},'نام واقعی کاربر');
 const editable=element('div',{contenteditable:'true'},'متن قابل ویرایش کاربر');
 const weekdays=element('div',{class:'persian-calendar-weekdays'},element('span',{},'ش'),element('span',{},'ج'));
 const login=element('div',{id:'loginGate',lang:'fa',dir:'rtl'},button,input,textarea,select);
 const hidden=element('p',{hidden:''},'پیام ناشناخته پنهان');
 const root=element('html',{lang:'fa',dir:'rtl'},element('body',{},login,note,clinical,name,editable,weekdays,hidden));
 function allNodes(){const out=[];function walk(n){out.push(n);for(const c of n.children||[])walk(c);}walk(root);return out;}
 const events=[],listeners={},storage=new Map(Object.entries(initialStorage));let mutation;
 const document={documentElement:root,readyState:'complete',createTreeWalker(){const nodes=allNodes().filter(n=>n.nodeType===3);let i=0;return {nextNode:()=>nodes[i++]||null};},querySelectorAll(selectors){return allNodes().filter(n=>n.nodeType===1&&selectors.split(',').some(s=>n.matches(s.trim())));},addEventListener(){}};
 const window={document,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},MutationObserver:class{constructor(fn){mutation=fn;}observe(){}},addEventListener(type,fn){listeners[type]=fn;},dispatchEvent(event){events.push(event);},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}};
 vm.runInNewContext(source,{window,WeakMap,Promise});
 return {window,root,login,button,input,textarea,option,explicit,note,clinical,name,editable,weekdays,hidden,events,listeners,storage,mutation:records=>mutation(records)};
}

const f=fixture(),i=f.window.IntMedI18n;
assert.equal(i.language(),'fa');assert.equal(i.t('ورود'),'ورود');assert.equal(i.setLanguage('en'),true);
assert.equal(f.root.lang,'en');assert.equal(f.root.dir,'ltr');assert.equal(f.login.lang,'en');assert.equal(f.login.dir,'ltr');assert.equal(f.button.children[0].data,'Sign in');
assert.equal(f.button.getAttribute('aria-label'),'Sign in');assert.equal(f.input.getAttribute('placeholder'),'Username');
assert.equal(f.option.children[0].data,'Fourth-year resident (R4)');assert.equal(f.option.value,'رزیدنت سال ۴','implicit select values remain compatible with the server');assert.equal(f.explicit.value,'medical');
assert.equal(f.input.value,'نام شخصی تغییر نکند');assert.equal(f.textarea.value,'یادداشت کاربر');assert.equal(f.textarea.children[0].data,'متن پیش‌فرض شخصی');
assert.equal(f.note.children[0].data,'یادداشت کاربر محرمانه');assert.equal(f.name.children[0].data,'نام واقعی کاربر');assert.equal(f.editable.children[0].data,'متن قابل ویرایش کاربر');
assert.equal(f.clinical.children[0].data,'متن علمی فارسی نیازمند ترجمه معتبر');assert.equal(f.clinical.lang,'fa');assert.equal(f.clinical.dir,'rtl');
assert.equal(f.weekdays.children[0].children[0].data,'Sat');assert.equal(f.weekdays.children[1].children[0].data,'Fri');
assert.equal(f.events.at(-1).type,'intmed-languagechange');assert.equal(f.events.at(-1).detail.language,'en');assert.equal(f.storage.get('ahg-lang'),'en');assert.equal(f.storage.get('intmed-language'),'en');
assert.equal(i.audit().length,0,'personal/clinical opt-outs and hidden nodes are not reported as missing UI');assert(i.audit({all:true}).some(x=>x.text==='پیام ناشناخته پنهان'));
const unknown=element('p',{id:'newMedical'},'این متن پزشکی ترجمه تأییدشده ندارد');f.root.children[0].append(unknown);i.refresh();assert.equal(unknown.children[0].data,'این متن پزشکی ترجمه تأییدشده ندارد','unknown clinical prose is never fabricated or hidden');assert(i.audit().some(x=>x.id==='newMedical'));
const changed=f.button.children[0];changed.data='خروج';i.refresh();assert.equal(changed.data,'Sign out');
i.setLanguage('fa');assert.equal(changed.data,'خروج');assert.equal(f.login.lang,'fa');assert.equal(f.login.dir,'rtl');assert.equal(f.option.children[0].data,'رزیدنت سال ۴');assert.equal(f.option.hasAttribute('value'),false);assert.equal(f.explicit.value,'medical');assert.equal(f.weekdays.children[0].children[0].data,'ش');
i.setLanguage('en');const beforeWrites=f.root.writes;i.refresh();i.refresh();assert.equal(f.root.writes,beforeWrites,'unchanged root attributes must not create a MutationObserver microtask loop');
f.button.children=[];f.button.append(text('ورود'));i.refresh();f.button.children=[];f.button.append(text('در حال ورود...'));i.refresh();assert.equal(f.button.children[0].data,'Signing in…');f.button.children=[];f.button.append(text('Sign in'));i.refresh();i.setLanguage('fa');assert.equal(f.button.children[0].data,'ورود','async button restoration retains its original Persian label after replacing the text node');i.setLanguage('en');
f.listeners.storage({key:'ahg-lang',newValue:'fa'});assert.equal(i.language(),'fa');assert.equal(f.button.children[0].data,'ورود');assert.equal(i.setLanguage('invalid'),false);
assert.equal(fixture({'ahg-lang':'en'}).window.IntMedI18n.language(),'en');assert.equal(fixture({'intmed-language':'junk','ahg-lang':'en'}).window.IntMedI18n.language(),'en');
i.setLanguage('en');
for(const [fa,en] of [['  ثبت‌نام  ','  Sign up  '],['سطح ۶','Learning depth 6'],['رزیدنت سال ۲','Second-year resident (R2)'],['۱۴ روز تا امتحان','14 days until the exam'],['روز ۱۰','Day 10'],['۵ درست','5 correct'],['۳ از ۵','3 of 5'],['۶۰ از ۹۰ دقیقهٔ هدف امروز ثبت شده است.','60 of 90 daily-goal minutes recorded.'],['یکشنبه ۸ آذر ۱۴۰۵','Sunday 8 Azar 1405'],['درسنامهٔ کامل · ۵','Full lesson · 5'],['انجام شد: آسیب حاد کلیه (AKI)','Completed: Acute kidney injury (AKI)']])assert.equal(i.t(fa),en,fa);
assert.equal(i.t('دوز دارو را بر اساس متن تأییدشده تنظیم کنید.'),'دوز دارو را بر اساس متن تأییدشده تنظیم کنید.');
f.window.IntMedRegistration={displayLabel:value=>value==='تهران'?'Tehran':value};assert.equal(i.t('تهران'),'Tehran');
i.register({'عبارت رابط جدید':'New interface phrase'});const dynamic=element('button',{'aria-label':'عبارت رابط جدید'},'عبارت رابط جدید');f.root.children[0].append(dynamic);f.mutation([{type:'childList',target:f.root.children[0]}]);await Promise.resolve();assert.equal(dynamic.children[0].data,'New interface phrase');assert.equal(dynamic.getAttribute('aria-label'),'New interface phrase');
i.setLanguage('fa');assert.equal(dynamic.children[0].data,'عبارت رابط جدید');assert.equal(dynamic.getAttribute('aria-label'),'عبارت رابط جدید');

// Every static Persian label/description in the actual entry document must have
// an explicit translation; source-authored clinical paragraphs are not included.
const html=fs.readFileSync(new URL('../docs/index.html',import.meta.url),'utf8'),staticStrings=[];
for(const match of html.matchAll(/>([^<>]+)</g)){const s=match[1].trim();if(/[\u0620-\u064a\u066e-\u06d3]/.test(s))staticStrings.push(s);}
for(const match of html.matchAll(/(?:placeholder|aria-label|title|alt)="([^"<>]+)"/g)){if(/[\u0620-\u064a\u066e-\u06d3]/.test(match[1]))staticStrings.push(match[1]);}
i.setLanguage('en');const missing=[...new Set(staticStrings)].filter(s=>/[\u0620-\u064a\u066e-\u06d3]/.test(i.t(s)));
assert.deepEqual(missing,[],'static UI translation gaps: '+JSON.stringify(missing));

// Regression cases taken from actual synthetic dashboard/account/admin/library audit.
for(const [fa,en] of [
 ['۱۴۹ مبحث آموزشی در دسترس است.','149 study topics are available.'],
 ['۰/۱۵ خوب','0/15 confident'],['۵۰۴ مورد پیدا شد.','504 items found.'],
 ['نمایش ۴۸ مورد دیگر','Show 48 more items'],['0 پیش‌نویس نمایش داده می‌شود.','0 drafts shown.'],
 ['۰ مشترک فعال با رضایت ثبت‌شده و ایمیل منطبق با حساب فعلی','0 active subscribers with recorded consent and an email matching their current account'],
 ['۰ درست · ۰ نادرست · ۰ ناقص · ۰ در انتظار ارزیابی','0 correct · 0 incorrect · 0 partial · 0 awaiting assessment'],
 ['۰ مبحث بازشده · ۰ ثانیه فعال · ۰ مطالعه‌شده · ۰ هایلایت · ۰ از ۰ پاسخ درست نخستین','0 topics opened · 0 active seconds · 0 completed · 0 highlights · 0 of 0 first answers correct'],
 ['آزمون: 15 Dec 2026 · روزانه ۲۱۰ دقیقه','Exam: 15 Dec 2026 · 210 minutes daily'],
 ['2026-11-29، ۰ ثانیه','2026-11-29, 0 seconds'],
 ['علاقه‌مندی‌های من ۰','My favorites 0'],
 ['رفتن به آسیب حاد کلیه (AKI)، یادداشت مبحث','Open Acute kidney injury (AKI), topic note'],
 ['مثلاً: علی رضایی','Example: Alex Smith'],['پیامت رو اینجا بنویس...','Write your message here…'],
 ['سلام، نام شخصی','Hello, نام شخصی'],['ارسال پیام به نام شخصی:','Send a message to نام شخصی:']
])assert.equal(i.t(fa),en,fa);
const privateName=element('span',{class:'admin-user-name'},'ورود');f.root.children[0].append(privateName);i.refresh();assert.equal(privateName.children[0].data,'ورود','personal names that match UI dictionary entries remain unchanged');
const appSource=fs.readFileSync(new URL('../docs/js/intmed-app.js',import.meta.url),'utf8');
const phaseStart=appSource.indexOf('var PHASES = ['),phaseEnd=appSource.indexOf('  // ---------------------------------------------------------------',phaseStart);
const phaseScope=vm.runInNewContext(appSource.slice(phaseStart,phaseEnd)+';PHASES');
for(const phase of phaseScope)for(const fa of [phase.badge,phase.title,phase.when,phase.goal,...phase.items.map(item=>item.text)])assert(!/[\u0600-\u06ff]/.test(i.t(fa)),'Untranslated built-in study strategy: '+fa);

assert.equal(i.t('نشان‌کردن متن بالینی ناشناخته'),'Bookmark متن بالینی ناشناخته');
assert.equal(i.t('بازکردن متن بالینی ناشناخته'),'Open متن بالینی ناشناخته');

const namedGreeting=element('h2',{id:'studyGreeting'},'سلام، نام شخصی');f.root.children[0].append(namedGreeting);i.refresh();assert.equal(namedGreeting.children[0].data,'Hello, نام شخصی');i.setLanguage('fa');assert.equal(namedGreeting.children[0].data,'سلام، نام شخصی');assert.equal(privateName.children[0].data,'ورود');i.setLanguage('en');assert.equal(namedGreeting.children[0].data,'Hello, نام شخصی');
console.log('IntMed i18n passed: static UI coverage, FA/EN round trips, dynamic nodes/attributes, select wire values, private inputs/notes, clinical opt-outs/audit, shared preference, role/depth/date patterns and observer stability.');
