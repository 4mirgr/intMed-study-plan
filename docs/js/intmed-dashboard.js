(function(global){
  'use strict';
  var api=null,planClock=null,current=null,lastTick=Date.now(),lastInteraction=Date.now(),lastOpens={},lastExport=[];
  var TAGS=['مهم','نیاز به مرور','مطالعه‌شده'];
  function number(n){return new Intl.NumberFormat('fa-IR').format(Math.max(0,Math.round(n||0)));}
  function day(time){return global.IntMedDateTime?global.IntMedDateTime.dayKey(time):new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(time||Date.now()));}
  function dateLabel(key){return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{weekday:'short',timeZone:'Asia/Tehran'}).format(new Date(key+'T12:00:00Z'));}
  function duration(n){return n<60?number(n)+' ثانیه':number(n/60)+' دقیقه';}
  function bucket(){return api.state().users[api.user()]||{itemState:{},highlights:{},profile:{}};}
  function tags(b,id){var value=(b.itemState||{})['tag:'+id];return value&&Array.isArray(value.tags)?value.tags.filter(function(t){return TAGS.includes(t);}):[];}
  function aggregate(b,range){
    var topics=api.topics(),result={topics:{},days:{},seconds:0,opens:0,highlights:0,notes:0,completed:0,favorites:0,quiz:{total:0,correct:0},status:{'ضعیف':0,'متوسط':0,'خوب':0,'نامشخص':0}};
    Object.keys(topics).forEach(function(id){
      var item=(b.itemState||{})[id]||{},t=tags(b,id);result.status[item.status||'نامشخص']=(result.status[item.status||'نامشخص']||0)+1;
      if(t.includes('مطالعه‌شده'))result.completed++;if(((b.itemState||{})['favorite:'+id]||{}).favorite)result.favorites++;
      if(item.note)result.notes++;(b.highlights&&b.highlights[id]||[]).forEach(function(h){result.highlights++;if(h.note)result.notes++;});
    });
    Object.keys(b.itemState||{}).forEach(function(key){
      var quiz=/^quiz:([^:]+):(.+)$/.exec(key);if(quiz&&topics[quiz[1]]){if(global.IntMedExams&&global.IntMedExams.attempts(b,quiz[1],'mcq').length)return;result.quiz.total++;if(b.itemState[key].firstCorrect===true)result.quiz.correct++;return;}
      var match=/^activity:(.+):(\d{4}-\d{2}-\d{2})$/.exec(key);if(!match||!topics[match[1]])return;
      var id=match[1],d=match[2],age=(Date.parse(day()+'T12:00:00Z')-Date.parse(d+'T12:00:00Z'))/86400000;
      if(age<0||(range!=='all'&&age>=Number(range)))return;
      var entry=b.itemState[key]||{},seconds=Math.max(0,Number(entry.seconds)||0),opens=Math.max(0,Number(entry.opens)||0);
      var topic=result.topics[id]||(result.topics[id]={opens:0,seconds:0,lastOpenedAt:'',types:{}});
      topic.opens+=opens;topic.seconds+=seconds;if((entry.lastOpenedAt||'')>topic.lastOpenedAt)topic.lastOpenedAt=entry.lastOpenedAt;
      Object.keys(entry.types||{}).forEach(function(type){topic.types[type]=(topic.types[type]||0)+(Number(entry.types[type])||0);});
      var daily=result.days[d]||(result.days[d]={opens:0,seconds:0});daily.opens+=opens;daily.seconds+=seconds;result.seconds+=seconds;result.opens+=opens;
    });if(global.IntMedExams){var exams=global.IntMedExams.currentSummary(b,'mcq');result.quiz.total+=exams.answered;result.quiz.correct+=exams.correct;}return result;
  }
  function metric(root,label,value,caption,kind){
    var icons={
      complete:'<path d="M8 9h29a3 3 0 0 1 3 3v27H11a3 3 0 0 1-3-3Z"/><path d="M15 18h14M15 25h9M29 31l4 4 8-9"/>',
      timer:'<circle cx="24" cy="26" r="16"/><path d="M19 5h10M24 10v16l9 5"/>',
      highlight:'<path d="m12 32 18-18 7 7-18 18H12Z"/><path d="m27 17 7 7M8 42h32"/>',
      heart:'<path d="M24 40 9 25C-2 11 17 2 24 16 31 2 50 11 39 25Z"/>'
    };
    var card=document.createElement('article');card.className='metric-card metric-'+kind;
    var title=document.createElement('span');title.textContent=label;
    var amount=document.createElement('strong');amount.textContent=value;
    var sub=document.createElement('small');sub.textContent=caption||'';
    var icon=document.createElement('span');icon.className='metric-art';icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+icons[kind]+'</svg>';
    card.append(icon,title,amount,sub);root.appendChild(card);
  }
  function link(root,id,caption){var button=document.createElement('button');button.type='button';button.className='insight-topic';button.dataset.insightTopic=id;var label=document.createElement('span');label.textContent=api.topics()[id].label;var sub=document.createElement('small');sub.textContent=caption||'';button.append(label,sub);button.addEventListener('click',function(){api.goto(id);});root.appendChild(button);}
  function empty(root,message){var p=document.createElement('p');p.className='section-caption';p.textContent=message;root.appendChild(p);}
  function week(root,days){root.replaceChildren();var keys=global.IntMedDateTime?global.IntMedDateTime.currentWeekKeys():[];if(!keys.length){for(var i=6;i>=0;i--)keys.push(day(Date.now()-i*86400000));}var max=Math.max(1,...keys.map(function(k){return (days[k]||{}).seconds||0;}));keys.forEach(function(k){var value=(days[k]||{}).seconds||0,bar=document.createElement('div');bar.className='week-column';bar.setAttribute('aria-label',k+'، '+duration(value));var amount=document.createElement('small');amount.textContent=number(value/60);var track=document.createElement('div');track.className='week-track';var fill=document.createElement('span');fill.style.height=Math.max(value?3:0,value/max*100)+'%';track.appendChild(fill);var label=document.createElement('span');label.textContent=dateLabel(k);bar.append(amount,track,label);root.appendChild(bar);});}
  function bars(root,rows,unit){root.replaceChildren();if(!rows.length){empty(root,'هنوز داده‌ای برای این بازه و معیار ثبت نشده است.');return;}var max=Math.max(1,...rows.map(function(r){return r.value;}));rows.forEach(function(row){var button=document.createElement(row.id?'button':'div');if(row.id){button.type='button';button.addEventListener('click',function(){api.goto(row.id);});}button.className='analytics-bar';button.style.setProperty('--bar-width',row.value/max*100+'%');var name=document.createElement('span');name.textContent=row.label;var amount=document.createElement('b');amount.textContent=unit==='seconds'?duration(row.value):number(row.value)+' '+unit;button.append(name,amount);root.appendChild(button);});}
  function collectAnnotations(selectedBucket){
    var b=selectedBucket||bucket(),topics=api.topics(),notes=[],highlights=[],legacy={};
    (api.phases?api.phases():[]).forEach(function(phase){(phase.items||[]).forEach(function(item){legacy[item.id]={label:item.text||item.title||item.id,categoryLabel:phase.title};});});
    function source(id,h){var topic=topics[id]||legacy[id]||{label:'مبحث قدیمی',categoryLabel:'آرشیو شخصی'},loc=String(h&&h.loc||'');return {id:id,highlight:h&&h.id,label:topic.label,category:topic.categoryLabel||'',kind:!h?'یادداشت مبحث':loc.startsWith('lesson:')?'درسنامه':loc.startsWith('fc')?'فلش‌کارت':loc.startsWith('mcq:')?'آزمون چهارگزینه‌ای':loc.startsWith('kf:')?'KF و PMP':loc.startsWith('table:')?'جدول':'هایلایت ذخیره‌شده'};}
    Object.keys(b.itemState||{}).forEach(function(id){var item=b.itemState[id];if(item&&typeof item.note==='string'&&item.note.trim())notes.push(Object.assign(source(id),{text:item.note}));});
    Object.keys(b.highlights||{}).forEach(function(id){var entries=b.highlights[id];if(!Array.isArray(entries))return;entries.forEach(function(h){if(!h)return;var item=source(id,h);if(h.quote)highlights.push(Object.assign({},item,{text:h.quote,color:h.color,hasNote:!!h.note}));if(h.note)notes.push(Object.assign({},item,{text:h.note,context:h.quote}));});});
    return {notes:notes,highlights:highlights};
  }
  function exportNotebook(admin,forcedKind,statusId){
    if(!api.ready())return;
    var own=bucket(),uid=api.user();
    if(admin){if(own.backendRole!=='admin')return;uid=document.getElementById('notebookExportUser').value;}
    var b=api.state().users[uid];if(!b)return;
    var popup=global.open('about:blank','_blank');
    var status=document.getElementById(statusId||(admin?'notebookExportStatus':'personalExportStatus'));
    if(!popup){status.textContent='مرورگر پنجرهٔ خروجی را مسدود کرده است؛ اجازهٔ بازشدن پنجره را بدهید.';return;}
    popup.opener=null;var doc=popup.document;doc.documentElement.lang='fa';doc.documentElement.dir='rtl';doc.title='دفتر مطالعه — IntMed';
    function node(tag,text,root){var el=doc.createElement(tag);if(text!==undefined)el.textContent=text;(root||doc.body).appendChild(el);return el;}
    var style=node('style',undefined,doc.head);style.textContent='@font-face{font-family:Vazirmatn;src:url('+new URL('fonts/Vazirmatn-Regular.woff2',location.href).href+')}@page{size:A4;margin:16mm}body{font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;color:#222;background:#fff;line-height:1.9;margin:24px}h1{font-size:22px}h2{font-size:18px;border-bottom:1px solid #aaa}h3{font-size:14px}article{border:1px solid #ccc;border-radius:8px;padding:12px;margin:12px 0;break-inside:avoid}p,blockquote{white-space:pre-wrap;overflow-wrap:anywhere}blockquote{margin:8px 0;color:#555;border-right:3px solid #aaa;padding-right:10px}small{color:#555}button{padding:12px;font:inherit;cursor:pointer}mark{background:#fff0ad;color:#222}@media print{.controls{display:none}body{margin:0}h2,h3{break-after:avoid}}';
    var controls=node('div');controls.className='controls';node('p','برای ذخیره، دکمهٔ زیر را بزنید و در پنجرهٔ چاپ «Save as PDF» را انتخاب کنید. در آیفون از پیش‌نمایش چاپ، Share و سپس Save to Files را بزنید.',controls);
    var print=node('button','چاپ / ذخیره PDF',controls);print.type='button';print.addEventListener('click',function(){Promise.resolve(doc.fonts&&doc.fonts.ready).then(function(){popup.focus();popup.print();});});
    node('h1','دفتر مطالعه — IntMed');node('p',(b.profile&&b.profile.fullName||b.backendUsername||'حساب شخصی')+' · '+new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'long',timeZone:'Asia/Tehran'}).format(new Date()));
    var data=collectAnnotations(b),kind=forcedKind||document.getElementById(admin?'notebookExportKind':'personalExportKind').value;
    ['notes','highlights'].filter(function(key){return kind==='all'||kind===key;}).forEach(function(key){node('h2',key==='notes'?'یادداشت‌ها':'هایلایت‌ها');if(!data[key].length)node('p','موردی ثبت نشده است.');data[key].forEach(function(item){var card=node('article');node('h3',[item.category,item.label,item.kind].filter(Boolean).join(' · '),card);node(key==='highlights'?'mark':'p',item.text,card);if(item.context)node('blockquote',item.context,card);});});
    status.textContent='خروجی در پنجرهٔ جدا باز شد؛ اطلاعات روی سرور دیگری بارگذاری نمی‌شود.';
  }
  var newsletterReady=false,newsletterCampaign=null;
  function newsletter(action){
    if(bucket().backendRole!=='admin'||!api.ready())return;
    var subject=document.getElementById('newsletterSubject').value.trim(),text=document.getElementById('newsletterBody').value.trim(),status=document.getElementById('newsletterDeliveryStatus');
    if(action!=='status'&&(!subject||!text)){status.textContent='عنوان و متن خبرنامه را وارد کنید.';return;}
    if(action==='send'&&(!newsletterReady||!global.confirm('این خبرنامه به حداکثر ۲۰ مشترکِ رضایت‌داده ارسال شود؟ ابتدا ارسال آزمایشی را بررسی کرده باشید.')))return;
    if(!newsletterCampaign){try{newsletterCampaign=sessionStorage.getItem('intmed-newsletter-campaign:'+api.user());}catch{}if(!newsletterCampaign)newsletterCampaign=global.crypto.randomUUID();try{sessionStorage.setItem('intmed-newsletter-campaign:'+api.user(),newsletterCampaign);}catch{}}
    var buttons=document.querySelectorAll('[data-newsletter-action]');buttons.forEach(function(button){button.disabled=true;});status.textContent='در حال بررسی…';
    return global.IntMedBackend.newsletterAction({action:action,subject:subject,text:text,campaignId:newsletterCampaign}).then(function(value){
      if(action==='status'){newsletterReady=value.configured===true;var badge=document.getElementById('newsletterSetupBadge');badge.textContent=newsletterReady?'ایمیل: آماده':'ایمیل: تنظیمات ناقص';badge.classList.toggle('ready',newsletterReady);status.textContent=newsletterReady?'سرویس آماده است؛ ابتدا یک ایمیل آزمایشی به خودتان ارسال کنید.':'راه‌اندازی کامل نیست؛ سرویس ارسال، فرستندهٔ تأییدشده، کلید امضا و SQL خبرنامه باید تنظیم شوند.';}
      if(action==='preview'){document.getElementById('newsletterPreview').textContent=value.subject+'\n\n'+value.text;status.textContent=number(value.recipients)+' گیرندهٔ واجد شرایط؛ هنوز ایمیلی ارسال نشده است.';}
      if(action==='test')status.textContent='یک ایمیل آزمایشی فقط به ایمیل مدیر فرستاده شد.';
      if(action==='send')status.textContent=number(value.sent)+' ارسال موفق · '+number(value.failed)+' ناموفق یا نامطمئن · '+number(value.remaining)+' باقی‌مانده. '+(value.message||'');
    }).catch(function(error){var badge=document.getElementById('newsletterSetupBadge');badge.textContent=error.status===404?'ایمیل: تابع نصب نیست':'ایمیل: نیاز به بررسی';badge.classList.remove('ready');newsletterReady=false;status.textContent=error.status===404?'تابع خبرنامه هنوز در Supabase نصب نشده است.':error.message||'عملیات انجام نشد؛ تنظیمات را بررسی کنید.';}).finally(function(){buttons.forEach(function(button){button.disabled=false;});document.getElementById('newsletterSend').disabled=!newsletterReady;});
  }
  function subscribers(){return Object.keys(api.state().users||{}).filter(function(id){var b=api.state().users[id],sub=(b.itemState||{})['newsletter:subscription']||{};return b.backendApproved===true&&!b.backendRejected&&sub.subscribed===true&&sub.email===((b.profile||{}).email||'')&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sub.email);});}
  function renderNewsletter(){
    var b=bucket(),email=(b.profile||{}).email||'',sub=(b.itemState||{})['newsletter:subscription']||{},checkbox=document.getElementById('newsletterOptIn');
    checkbox.checked=sub.subscribed===true&&sub.email===email;checkbox.disabled=!api.ready()||!email;
    document.getElementById('newsletterPreferenceStatus').textContent=!email?'برای عضویت، ابتدا ایمیل تأییدشدهٔ حساب را تکمیل کنید.':checkbox.checked?'عضویت شما ثبت شده است؛ برای لغو، تیک را بردارید.':'از جدید ترین تغییرات و آپدیت ها و قابلیت های پروژه باخبر شوید.';
    if(b.backendRole==='admin')document.getElementById('newsletterAdminStatus').textContent=number(subscribers().length)+' مشترک فعال با رضایت ثبت‌شده و ایمیل منطبق با حساب فعلی';
  }
  function exportSubscribers(){if(bucket().backendRole!=='admin'||!api.ready())return;var rows=[['نام','نام کاربری','ایمیل','زمان رضایت']].concat(subscribers().map(function(id){var b=api.state().users[id],sub=b.itemState['newsletter:subscription'];return [(b.profile||{}).fullName||'',b.backendUsername||'',sub.email,sub.consentedAt||sub.updatedAt||''];}));var csv='\uFEFF'+rows.map(function(row){return row.map(function(value){return '"'+String(value).replace(/^([=+@-])/,'\'$1').replace(/"/g,'""')+'"';}).join(',');}).join('\r\n');var url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='intmed-newsletter-subscribers.csv';a.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);}
  function renderExportUsers(){
    var select=document.getElementById('notebookExportUser');if(!select||bucket().backendRole!=='admin')return;
    var selected=select.value||api.user(),ids=Object.keys(api.state().users||{});select.replaceChildren();ids.forEach(function(id){var b=api.state().users[id],opt=document.createElement('option');opt.value=id;opt.textContent=(b.profile&&b.profile.fullName||b.backendUsername||id)+(id===api.user()?' (خودم)':'');select.appendChild(opt);});select.value=ids.includes(selected)?selected:api.user();
  }
  function renderAnnotations(){
    var collected=collectAnnotations(),notes=collected.notes,highlights=collected.highlights,topics=api.topics();
    function normalize(value){return String(value||'').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u064b-\u065f]/g,'').toLocaleLowerCase().trim();}
    var query=normalize(document.getElementById('annotationSearch').value);
    function list(rootId,countId,items,isHighlight){
      var root=document.getElementById(rootId);root.replaceChildren();var filtered=items.filter(function(item){return normalize([item.text,item.context,item.label,item.category,item.kind].join(' ')).includes(query);});document.getElementById(countId).textContent=number(filtered.length);
      if(query&&filtered.length){var fold=document.getElementById(rootId+'Fold');if(fold)fold.open=true;}
      filtered.forEach(function(item){var card=document.createElement('article');card.className='annotation-card';var heading=document.createElement('h4');heading.textContent=[item.category,item.label,item.kind].filter(Boolean).join(' · ');var text=document.createElement(isHighlight?'mark':'p');text.className='annotation-text';if(isHighlight)text.className+=' hl hl-'+(['yellow','green','blue','pink','purple','orange'].includes(item.color)?item.color:'yellow');text.textContent=item.text;card.append(heading,text);
        if(item.context){var quote=document.createElement('blockquote');quote.className='annotation-context';quote.textContent=item.context;card.appendChild(quote);}if(item.hasNote){var hint=document.createElement('small');hint.textContent='دارای یادداشت در فهرست یادداشت‌ها';card.appendChild(hint);}
        var button=document.createElement('button');button.type='button';button.className='annotation-open';button.textContent='رفتن به محل اصلی';button.setAttribute('aria-label','رفتن به '+item.label+'، '+item.kind);button.disabled=!topics[item.id];
        var status=document.createElement('small');status.setAttribute('role','status');if(button.disabled)status.textContent='متن شما محفوظ است؛ مبحث اصلی فعلاً در دسترس نیست.';
        button.addEventListener('click',function(){button.disabled=true;Promise.resolve().then(function(){return api.annotation(item.id,item.highlight);}).catch(function(){status.textContent='بازکردن مبحث انجام نشد؛ دوباره تلاش کنید.';}).finally(function(){button.disabled=false;});});card.append(button,status);root.appendChild(card);
      });if(!filtered.length)empty(root,query?'موردی با این جست‌وجو پیدا نشد.':isHighlight?'هایلایت‌های شخصی شما اینجا نمایش داده می‌شوند.':'یادداشت‌های مبحث و نوشته‌های کنار هایلایت‌ها اینجا نمایش داده می‌شوند.');
    }
    list('personalNotes','personalNotesCount',notes,false);list('personalHighlights','personalHighlightsCount',highlights,true);
  }
  function renderPlanner(){
    var b=bucket(),goal=(b.itemState['study-goal']||{}).minutes||60,input=document.getElementById('studyGoalMinutes');if(document.activeElement!==input)input.value=goal;
    var today=day(),a=aggregate(b,'all'),minutes=((a.days[today]||{}).seconds||0)/60,progress=document.getElementById('dailyGoalProgress');progress.max=goal;progress.value=Math.min(goal,minutes);document.getElementById('studyGoalStatus').textContent=number(minutes)+' از '+number(goal)+' دقیقهٔ هدف امروز ثبت شده است.';
    var options=document.getElementById('planTopicOptions');if(!options.children.length)Object.keys(api.topics()).forEach(function(id){var option=document.createElement('option');option.value=api.topics()[id].label;option.dataset.topic=id;options.appendChild(option);});if(!document.getElementById('planDate').value)document.getElementById('planDate').value=global.IntMedDateTime?global.IntMedDateTime.inputDate(today):today;
    var root=document.getElementById('studyPlanTasks');root.replaceChildren();var tasks=Object.keys(b.itemState).filter(function(key){return key.startsWith('plan:')&&!b.itemState[key].deleted;}).sort(function(a,c){return (b.itemState[a].dueDate||'').localeCompare(b.itemState[c].dueDate||'');});
    tasks.forEach(function(key){
      var task=b.itemState[key],topic=api.topics()[task.topicId];if(!topic)return;
      var row=document.createElement('div');row.className='plan-task'+(task.done?' done':task.dueDate<today?' overdue':'');
      var check=document.createElement('input');check.type='checkbox';check.checked=!!task.done;check.setAttribute('aria-label','انجام شد: '+topic.label);check.addEventListener('change',function(){api.save(key,Object.assign({},bucket().itemState[key],{done:check.checked,updatedAt:new Date().toISOString()}));renderPlanner();});
      var go=document.createElement('button');go.type='button';go.className='plan-topic';go.textContent=topic.label;go.addEventListener('click',function(){api.goto(task.topicId);});
      var info=document.createElement('small');var shownDate=global.IntMedDateTime?global.IntMedDateTime.formatDate(task.dueDate,{month:'short'}):task.dueDate;info.textContent=shownDate+(task.startTime?' · '+task.startTime:'')+' · '+number(task.minutes)+' دقیقه'+(!task.done&&task.dueDate<today?' · عقب‌افتاده':'');
      var calendar=document.createElement('div');calendar.className='plan-calendar-actions';
      if(task.startTime&&global.IntMedDateTime){
        var google=document.createElement('a');google.className='plan-calendar';google.target='_blank';google.rel='noopener noreferrer';google.href=global.IntMedDateTime.googleCalendarUrl(Object.assign({id:key},task),topic.label);google.textContent='Google Calendar';
        var device=document.createElement('button');device.type='button';device.className='plan-calendar';device.textContent='تقویم دستگاه';device.addEventListener('click',function(){global.IntMedDateTime.downloadIcs(Object.assign({id:key},task),topic.label);});calendar.append(google,device);
      }else{var old=document.createElement('small');old.textContent='برای افزودن به تقویم، این برنامه را با ساعت شروع دوباره ثبت کنید.';calendar.appendChild(old);}
      var remove=document.createElement('button');remove.type='button';remove.className='plan-remove';remove.textContent='×';remove.setAttribute('aria-label','برداشتن از برنامه: '+topic.label);remove.addEventListener('click',function(){api.save(key,Object.assign({},bucket().itemState[key],{deleted:true,updatedAt:new Date().toISOString()}));renderPlanner();});
      row.append(check,go,info,calendar,remove);root.appendChild(row);
    });if(!tasks.length)empty(root,'مباحث را همراه تاریخ و زمان به برنامهٔ شخصی خود اضافه کنید.');
    var classroom=document.getElementById('classroomDashboardPlans');
    if(!classroom){classroom=document.createElement('section');classroom.id='classroomDashboardPlans';classroom.className='neon-panel';root.closest('section').after(classroom);}
    var english=global.IntMedI18n&&global.IntMedI18n.language()==='en';
    function label(fa,en){return english?en:fa;}
    function count(value){return new Intl.NumberFormat(english?'en-US':'fa-IR').format(Math.max(0,Number(value)||0));}
    function text(value){return typeof value==='string'?value:'';}
    function list(value){return Array.isArray(value)?value:[];}
    function date(value){if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d$/.test(value))return false;var parsed=Date.parse(value+'T12:00:00Z');return Number.isFinite(parsed)&&new Date(parsed).toISOString().slice(0,10)===value;}
    function title(course){var overlay=course.i18n&&course.i18n.en||{};return english?overlay.title||course.title||'Your learning plan':course.title||'برنامه من';}
    var names={nephro:['نفرولوژی','Nephrology'],gi:['گوارش و کبد','Gastroenterology and liver'],endo:['غدد و متابولیسم','Endocrinology and metabolism'],pulm:['ریه','Pulmonology']},groups=Object.create(null),topicMap=api.topics();
    function subject(course){
      var found=Object.create(null);list(course.units).concat(list(course.days)).forEach(function(unit){list(unit.topicIds).forEach(function(id){var topic=topicMap[id],category=topic&&topic.catId||text(id).split('-')[0];if(category)found[category]=true;});});
      var ids=Object.keys(found);if(ids.length===1)return ids[0];if(ids.length>1)return 'plan:'+course.id;
      var builtin=course.id==='nephro-20261129'?'nephro':/^education-([a-z]+)-[0-9]{8}$/.exec(text(course.id));return typeof builtin==='string'?builtin:builtin?builtin[1]:'plan:'+course.id;
    }
    function builtin(course){return course.id==='nephro-20261129'||/^education-[a-z]+-[0-9]{8}$/.test(text(course.id));}
    function subjectTitle(id,course){if(names[id])return names[id][english?1:0];var topic=Object.keys(topicMap).map(function(k){return topicMap[k];}).find(function(t){return t.catId===id;}),value=topic&&topic.categoryLabel;return value?(english&&global.IntMedI18n?global.IntMedI18n.t(value):value):title(course);}
    function openButton(parent,caption,options,attribute){var button=document.createElement('button');button.type='button';button.className='secondary-action';button.textContent=caption;button.dataset[attribute]=options.courseId;button.addEventListener('click',function(){if(api.openClassroom)api.openClassroom(options);});parent.append(button);return button;}
    classroom.setAttribute('data-i18n-content','');classroom.replaceChildren();var heading=document.createElement('h3');heading.textContent=label('آموزش','Learning');classroom.append(heading);
    var courses=Object.keys(b.itemState).filter(function(key){return key.indexOf('classroom:course:')===0;}).map(function(key){return b.itemState[key];}).filter(function(course){return course&&course.id&&course.kind!=='reference'&&course.contentHome!=='workshop'&&Array.isArray(course.days);});
    courses.forEach(function(course){var id=subject(course),group=groups[id]||(groups[id]={id:id,label:subjectTitle(id,course),curricula:[],plans:[]});(course.kind==='curriculum'?group.curricula:group.plans).push(course);});
    var order=['nephro','gi','endo','pulm'];
    Object.keys(groups).sort(function(a,c){var first=order.indexOf(a),second=order.indexOf(c);return (first<0?100:first)-(second<0?100:second)||a.localeCompare(c);}).forEach(function(id){
      var group=groups[id],card=document.createElement('article');card.className='annotation-card';card.dataset.educationSubject=id;var heading=document.createElement('h4');heading.textContent=group.label;card.append(heading);
      var library=group.curricula.find(function(c){return c.id.indexOf('education-'+id+'-')===0;})||group.curricula[0];
      if(library){var summary=document.createElement('p');summary.className='classroom-library-summary';summary.textContent=count(list(library.units).length||library.days.length)+' '+label('بخش آموزشی','study units');card.append(summary);var actions=document.createElement('div');actions.className='study-tag-controls';openButton(actions,label('درس‌ها و مباحث','Lessons and topics'),{courseId:library.id},'educationLibrary');openButton(actions,label('برنامه‌ریزی این بخش','Plan this subject'),{courseId:library.id,planning:true},'educationSchedule');card.append(actions);}
      group.plans.sort(function(a,c){return Number(c.id==='nephro-20261129')-Number(a.id==='nephro-20261129');}).forEach(function(course){
        var section=document.createElement('section');section.className='classroom-dashboard-plan';section.dataset.educationPlan=course.id;var overlay=english&&course.i18n&&course.i18n.en||{};
        if(!id.startsWith('plan:')||library){var name=document.createElement('h5');name.textContent=builtin(course)?label('برنامه فعلی','Current plan'):title(course);if(!builtin(course))name.setAttribute('data-user-content','');section.append(name);}
        var summary=document.createElement('p'),parts=[];
        if(date(course.examDate))parts.push(label('آزمون: ','Exam: ')+(global.IntMedDateTime?global.IntMedDateTime.formatDate(course.examDate,{month:'short'}):course.examDate));
        if(Number(course.dailyMinutes)>0)parts.push(label('روزانه ','')+count(course.dailyMinutes)+label(' دقیقه',' min/day'));
        summary.textContent=parts.join(' · ')||label('زمان‌بندی هنوز تنظیم نشده است.','A schedule has not been set yet.');section.append(summary);
        var pending=course.days.filter(function(entry){return date(entry.date)&&entry.date>=today;}).slice(0,3);
        pending.forEach(function(entry){var refs=entry.kind==='review'?entry.reviewUnitIds:entry.unitIds,dayTitle;
          if(!english)dayTitle=entry.title;
          else if(entry.kind==='consolidate')dayTitle='First-pass consolidation and mixed practice';
          else if(list(refs).length)dayTitle=(entry.kind==='review'?'Targeted review: ':'')+refs.map(function(key){var unit=list(overlay.units).find(function(u){return u.id===key;});return unit&&unit.title&&!/[\u0600-\u06ff]/.test(unit.title)?unit.title:'Study section';}).join(' · ');
          else{var translated=list(overlay.days).find(function(d){return d.id===entry.id;});dayTitle=translated&&translated.title&&!/[\u0600-\u06ff]/.test(translated.title)?translated.title:entry.kind==='review'?'Targeted review':'Scheduled study';}
          openButton(section,(global.IntMedDateTime?global.IntMedDateTime.formatDate(entry.date,{month:'short'}):entry.date)+' · '+dayTitle,{courseId:course.id,dayId:entry.id},'educationDay');
        });
        openButton(section,label('مدیریت تاریخ، زمان و برنامه','Manage date, time and plan'),{courseId:course.id,settings:true},'educationManage');card.append(section);
      });
      if(!group.plans.length){var emptyPlan=document.createElement('p');emptyPlan.textContent=label('هنوز برنامه شخصی برای این بخش تنظیم نشده است.','No personal plan has been set for this subject yet.');card.append(emptyPlan);}
      classroom.append(card);
    });
    if(!courses.length)empty(classroom,label('دوره آموزشی شما پس از تنظیم در آموزش، اینجا نیز نمایش داده می‌شود.','Your learning plan will also appear here after you set it up in Learning.'));
  }
  function savePlan(event){
    event.preventDefault();if(!api.ready())return;
    var text=document.getElementById('planTopic').value,topicId=Object.keys(api.topics()).find(function(id){return api.topics()[id].label===text;}),dateInput=document.getElementById('planDate').value,startTime=planClock&&planClock.value(),minutes=Number(document.getElementById('planMinutes').value),status=document.getElementById('studyPlanStatus');
    var dueDate=global.IntMedDateTime&&global.IntMedDateTime.parsePersianDate(dateInput);
    if(!topicId||!dueDate||!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)||!Number.isFinite(minutes)||minutes<5||minutes>720){status.textContent='مبحث، تاریخ شمسی، ساعت شروع و مدت معتبر وارد کنید.';return;}
    var key='plan:'+global.crypto.randomUUID(),plan={id:key,topicId:topicId,dueDate:dueDate,startTime:startTime,timeZone:'Asia/Tehran',minutes:minutes,done:false,updatedAt:new Date().toISOString()};api.save(key,plan);status.textContent='برنامه ثبت شد؛ در حال ارسال یادآوری ایمیلی…';document.getElementById('planTopic').value='';renderPlanner();
    if(global.IntMedBackend&&global.IntMedBackend.studyEventAction)global.IntMedBackend.studyEventAction(Object.assign({},plan,{title:text})).then(function(){status.textContent='برنامه ثبت و یادآوری به ایمیل تأییدشده ارسال شد.';}).catch(function(error){status.textContent=(error&&error.status===404)?'برنامه ثبت شد؛ سرویس ایمیل تقویم هنوز روی سرور نصب نشده است.':'برنامه ثبت شد، اما ارسال ایمیل انجام نشد؛ از دکمه‌های تقویم همین ردیف استفاده کنید.';});
  }
  function render(){
    if(!api)return;var b=bucket(),all=aggregate(b,'all'),metrics=document.getElementById('studyMetrics');if(!metrics)return;metrics.replaceChildren();
    document.getElementById('studyGreeting').textContent=(b.profile&&b.profile.fullName)?'سلام، '+b.profile.fullName:'مسیر یادگیری من';
    metric(metrics,'مباحث مطالعه‌شده',number(all.completed),'با علامت‌گذاری خودتان','complete');metric(metrics,'زمان فعال مطالعه',duration(all.seconds),'از شروع ثبت فعالیت','timer');metric(metrics,'هایلایت و یادداشت',number(all.highlights+all.notes),'در حساب شخصی شما','highlight');metric(metrics,'علاقه‌مندی‌ها',number(all.favorites),'میان‌بر به مباحث محبوب','heart');
    week(document.getElementById('studyWeekChart'),all.days);
    var recent=document.getElementById('studyRecent');recent.replaceChildren();var recentIds=Object.keys(all.topics).sort(function(a,b){return all.topics[b].lastOpenedAt.localeCompare(all.topics[a].lastOpenedAt);}).slice(0,5);
    recentIds.forEach(function(id){link(recent,id,number(all.topics[id].opens)+' بار بازشدن · '+duration(all.topics[id].seconds));});if(!recentIds.length)empty(recent,'با بازکردن درسنامه یا آزمون، مسیر اخیر شما اینجا نمایش داده می‌شود.');
    var suggestions=document.getElementById('studySuggestions');suggestions.replaceChildren();var review=Object.keys(api.topics()).filter(function(id){return tags(b,id).includes('نیاز به مرور')||((b.itemState||{})[id]||{}).status==='ضعیف';}).slice(0,5);review.forEach(function(id){link(suggestions,id,'برای مرور بعدی');});if(!review.length)empty(suggestions,'برای پیشنهاد مرور، مباحث را «ضعیف» یا «نیاز به مرور» علامت بزنید.');
    var filter=document.getElementById('studyTagFilter').value,tagged=document.getElementById('studyTagged');tagged.replaceChildren();Object.keys(api.topics()).filter(function(id){var t=tags(b,id);return t.length&&(filter==='همه'||t.includes(filter));}).forEach(function(id){link(tagged,id,tags(b,id).join(' · '));});if(!tagged.children.length)empty(tagged,'برچسب‌ها را در داخل هر مبحث انتخاب کنید.');
    document.querySelectorAll('[data-tag-topic]').forEach(function(root){var selectedTags=tags(b,root.dataset.tagTopic),summary=root.closest('details').querySelector('summary');summary.textContent=selectedTags.length?'◇ '+number(selectedTags.length):'◇ برچسب';summary.title=selectedTags.length?selectedTags.join(' · '):'برچسب‌های مطالعه';summary.dataset.tagCount=selectedTags.length?String(selectedTags.length):'';summary.classList.toggle('tagged',selectedTags.length>0);root.querySelectorAll('[data-study-tag]').forEach(function(button){var selected=tags(b,root.dataset.tagTopic).includes(button.dataset.studyTag);button.classList.toggle('selected',selected);button.textContent=(selected?'✓ ':'')+button.dataset.studyTag;button.setAttribute('aria-pressed',String(selected));button.disabled=!api.ready();});});
    var quizRoot=document.getElementById('studyQuizSummary');if(quizRoot)quizRoot.textContent=all.quiz.total?number(all.quiz.correct/all.quiz.total*100)+'٪ پاسخ درست · '+number(all.quiz.total)+' سؤال پاسخ‌داده‌شده':'هنوز پاسخ تستی ثبت نشده است.';
    var quizChart=document.getElementById('studyQuizChart');if(quizChart)bars(quizChart,all.quiz.total?[{label:'پاسخ درست',value:all.quiz.correct},{label:'نیازمند تمرین',value:all.quiz.total-all.quiz.correct}]:[],'سؤال');
    renderAnnotations();renderAdmin();renderExportUsers();renderNewsletter();renderPlanner();if(global.IntMedExams)global.IntMedExams.render();
  }
  function renderAdmin(){
    var root=document.getElementById('adminOverview');if(!root||bucket().backendRole!=='admin')return;root.replaceChildren();var users=api.state().users||{},ids=Object.keys(users),range=document.getElementById('analyticsRange').value,metricKey=document.getElementById('analyticsMetric').value;
    metric(root,'کل کاربران',number(ids.length),'حساب‌های موجود','complete');metric(root,'منتظر تأیید',number(ids.filter(function(id){return users[id].backendApproved===false&&!users[id].backendRejected;}).length),'حساب‌های قدیمی نیازمند بررسی','timer');metric(root,'فعال در هفت روز',number(ids.filter(function(id){return aggregate(users[id],7).opens>0;}).length),'با بازشدن محتوا','highlight');metric(root,'دسترسی معلق',number(ids.filter(function(id){return users[id].backendRejected;}).length),'اطلاعاتشان حفظ می‌شود','heart');
    var totals={},daily={},statuses={'ضعیف':0,'متوسط':0,'خوب':0,'نامشخص':0};
    ids.forEach(function(uid){var a=aggregate(users[uid],range),weekA=aggregate(users[uid],7);Object.keys(a.topics).forEach(function(id){var entry=totals[id]||(totals[id]={opens:0,seconds:0,readers:0,completed:0});entry.opens+=a.topics[id].opens;entry.seconds+=a.topics[id].seconds;if(a.topics[id].opens)entry.readers++;});Object.keys(api.topics()).forEach(function(id){
      var tag=(users[uid].itemState||{})['tag:'+id]||{},completedDay=tag.completedAt?day(Date.parse(tag.completedAt)):null,age=completedDay?(Date.parse(day()+'T12:00:00Z')-Date.parse(completedDay+'T12:00:00Z'))/86400000:Infinity;
      if(tags(users[uid],id).includes('مطالعه‌شده')&&(range==='all'||age>=0&&age<Number(range))){var entry=totals[id]||(totals[id]={opens:0,seconds:0,readers:0,completed:0});entry.completed++;}
    });Object.keys(weekA.days).forEach(function(d){var item=daily[d]||(daily[d]={seconds:0,opens:0});item.seconds+=weekA.days[d].seconds;item.opens+=weekA.days[d].opens;});Object.keys(statuses).forEach(function(s){statuses[s]+=a.status[s]||0;});
      var personal=document.querySelector('[data-user-analytics="'+uid+'"]');if(personal){var summary=aggregate(users[uid],'all');personal.textContent=number(Object.keys(summary.topics).length)+' مبحث بازشده · '+duration(summary.seconds)+' فعال · '+number(summary.completed)+' مطالعه‌شده · '+number(summary.highlights)+' هایلایت · '+number(summary.quiz.correct)+' از '+number(summary.quiz.total)+' پاسخ درست نخستین';}
    });
    lastExport=Object.keys(totals).map(function(id){return {id:id,label:api.topics()[id].label,...totals[id]};}).sort(function(a,b){return b[metricKey]-a[metricKey];});
    bars(document.getElementById('adminReadChart'),lastExport.filter(function(row){return row[metricKey]>0;}).slice(0,12).map(function(row){return {...row,value:row[metricKey]};}),metricKey==='seconds'?'seconds':metricKey==='readers'||metricKey==='completed'?'کاربر':'بار');
    bars(document.getElementById('adminStatusChart'),Object.keys(statuses).map(function(status){return {label:status,value:statuses[status]};}),'مبحث');week(document.getElementById('adminWeekChart'),daily);
  }
  function visible(id){
    var topic=api.topics()[id],education=document.getElementById('tabPanelEducation');
    return !!(topic&&education&&education.classList.contains('active')&&topic.itemEl.classList.contains('open')&&topic.learnPanel.classList.contains('open')&&topic.itemEl.closest('.topic-cat').classList.contains('open'));
  }
  function open(id,type){
    stop();if(!api||!api.ready()||!api.topics()[id]||!visible(id))return;current={id:id,type:type};lastTick=Date.now();lastInteraction=Date.now();
    var key='activity:'+id+':'+day(),data=Object.assign({opens:0,seconds:0,types:{}},bucket().itemState[key]||{}),throttle=id+':'+type;
    if(!lastOpens[throttle]||Date.now()-lastOpens[throttle]>30000){data.opens++;data.types=Object.assign({},data.types);data.types[type]=(data.types[type]||0)+1;data.lastOpenedAt=new Date().toISOString();api.save(key,data);lastOpens[throttle]=Date.now();render();}
  }
  function tick(final){
    var now=Date.now(),elapsed=(now-lastTick)/1000;lastTick=now;if(!current||!api||!api.ready()||elapsed<=0||elapsed>35||now-lastInteraction>120000)return;
    var topic=api.topics()[current.id];if(!topic||!visible(current.id)||topic.openType!==current.type||(!final&&(document.visibilityState!=='visible'||!document.hasFocus())))return;
    var key='activity:'+current.id+':'+day(),data=Object.assign({opens:0,seconds:0,types:{}},bucket().itemState[key]||{});data.seconds=(Number(data.seconds)||0)+Math.round(elapsed);data.lastOpenedAt=new Date().toISOString();api.save(key,data);render();
  }
  function stop(){if(current)tick(false);current=null;}
  function toggleTag(id,tag){if(!api||!api.ready()||!TAGS.includes(tag)||!api.topics()[id])return;var values=tags(bucket(),id);values=values.includes(tag)?values.filter(function(t){return t!==tag;}):values.concat(tag);var old=bucket().itemState['tag:'+id]||{},now=new Date().toISOString();api.save('tag:'+id,{tags:values,updatedAt:now,completedAt:values.includes('مطالعه‌شده')?(old.completedAt||now):null});render();}
  function notification(action,chatId){
    if(!api.ready()||bucket().backendRole!=='admin')return Promise.resolve();
    var status=document.getElementById('notificationStatus');status.textContent='در حال بررسی…';
    var buttons=document.querySelectorAll('[data-notification-action]');buttons.forEach(function(b){b.disabled=true;});
    return global.IntMedBackend.notificationAction(action,chatId).then(function(value){
      if(action==='status'){var badge=document.getElementById('telegramSetupBadge');badge.textContent=value.connected?'تلگرام: متصل':value.tokenConfigured?'تلگرام: انتخاب گفت‌وگو لازم است':'تلگرام: توکن تنظیم نیست';badge.classList.toggle('ready',value.connected===true);}
      if(action==='status')status.textContent=!value.tokenConfigured?'توکن بات هنوز در تنظیمات محرمانهٔ سرور ثبت نشده است.':!value.connected?'بات آماده است؛ در تلگرام Start را بزنید، سپس گفت‌وگوی خودتان را پیدا و انتخاب کنید.':'تلگرام متصل است؛ '+number(value.pending)+' اعلان در صف ارسال است.'+(value.inboxConfigured?' دریافت امن فایل آمادهٔ فعال‌سازی است.':' Secret دریافت فایل هنوز تنظیم نشده است.');
      if(action==='discover'){
        var chats=document.getElementById('notificationChats');chats.replaceChildren();
        (value.chats||[]).forEach(function(chat){var button=document.createElement('button');button.type='button';button.className='secondary-action';button.textContent='اتصال به '+chat.name;button.addEventListener('click',function(){notification('connect',chat.id);});chats.appendChild(button);});
        status.textContent=value.chats&&value.chats.length?'گفت‌وگوی متعلق به خودتان را انتخاب کنید.':'گفت‌وگویی پیدا نشد؛ در تلگرام بات خودتان را باز کنید و Start را بزنید.';
      }
      if(action==='connect'){document.getElementById('notificationChats').replaceChildren();status.textContent='گفت‌وگوی شما متصل شد. اکنون اعلان آزمایشی را امتحان کنید.';}
      if(action==='test')status.textContent='اعلان آزمایشی به تلگرام ارسال شد.';
      if(action==='webhook')status.textContent='دریافت امن متن، فایل، تصویر و پیام‌های Forwardشده فعال شد.';
      if(action==='retry')status.textContent=number(value.sent)+' اعلان ارسال شد.';
    }).catch(function(e){var badge=document.getElementById('telegramSetupBadge');badge.textContent=e.status===404?'تلگرام: تابع نصب نیست':'تلگرام: نیاز به بررسی';badge.classList.remove('ready');status.textContent=e.status===404?'اعلان تلگرام هنوز در سرور نصب نشده است؛ مراحل راه‌اندازی اولیه باقی مانده‌اند.':e.message||'ارتباط برقرار نشد؛ دوباره تلاش کنید.';}).finally(function(){buttons.forEach(function(b){b.disabled=false;});});
  }
  function answer(id,question,correct){
    if(!api||!api.ready()||!api.topics()[id])return;var key='quiz:'+id+':'+question;
    if(bucket().itemState[key])return;
    api.save(key,{firstCorrect:correct===true,answeredAt:new Date().toISOString()});render();
  }
  function init(options){
    api=options;
    var dates=global.IntMedDateTime;
    if(dates){
      var calendar=dates.attachPersianDatePicker(document.getElementById('planDate'),document.getElementById('planDateOpen'));
      planClock=dates.clockPicker(document.getElementById('planStartTime'),'09:00');
      global.addEventListener('intmed-languagechange',function(){calendar.refresh();planClock.refresh();});
    }
    document.getElementById('checkServiceConnections').addEventListener('click',function(){Promise.allSettled([notification('status'),newsletter('status')]);});document.getElementById('studyPlanForm').addEventListener('submit',savePlan);document.getElementById('saveStudyGoal').addEventListener('click',function(){var value=Number(document.getElementById('studyGoalMinutes').value);if(!api.ready()||!Number.isFinite(value)||value<5||value>720){document.getElementById('studyGoalStatus').textContent='هدف باید بین ۵ تا ۷۲۰ دقیقه باشد.';return;}api.save('study-goal',{minutes:value,updatedAt:new Date().toISOString()});renderPlanner();});document.querySelectorAll('[data-newsletter-action]').forEach(function(button){button.addEventListener('click',function(){newsletter(button.dataset.newsletterAction);});});document.getElementById('newsletterNew').addEventListener('click',function(){newsletterCampaign=null;try{sessionStorage.removeItem('intmed-newsletter-campaign:'+api.user());}catch{}document.getElementById('newsletterDeliveryStatus').textContent='نوبت تازه آماده است؛ عنوان و متن را وارد و پیش‌نمایش را بررسی کنید.';});document.getElementById('newsletterOptIn').addEventListener('change',function(event){if(!api.ready())return;var email=(bucket().profile||{}).email;if(!email)return;var now=new Date().toISOString();api.save('newsletter:subscription',{subscribed:event.target.checked,email:email,consentedAt:event.target.checked?now:null,updatedAt:now});renderNewsletter();});document.getElementById('newsletterExport').addEventListener('click',exportSubscribers);document.getElementById('personalExportPdf').addEventListener('click',function(){exportNotebook(false);});document.getElementById('accountExportNotesPdf').addEventListener('click',function(){exportNotebook(false,'notes','accountExportStatus');});document.getElementById('accountExportHighlightsPdf').addEventListener('click',function(){exportNotebook(false,'highlights','accountExportStatus');});document.getElementById('adminExportNotebook').addEventListener('click',function(){exportNotebook(true);});document.getElementById('annotationSearch').addEventListener('input',renderAnnotations);document.querySelectorAll('[data-notification-action]').forEach(function(button){button.addEventListener('click',function(){notification(button.dataset.notificationAction);});});['studyTagFilter','analyticsRange','analyticsMetric'].forEach(function(id){var element=document.getElementById(id);if(element)element.addEventListener('change',render);});['pointerdown','keydown','scroll','touchstart'].forEach(function(name){document.addEventListener(name,function(){lastInteraction=Date.now();},{passive:true});});setInterval(function(){tick(false);},30000);document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'){tick(true);api.flush();}else{lastTick=Date.now();lastInteraction=Date.now();}});window.addEventListener('pagehide',function(){tick(true);api.flush();});var exportButton=document.getElementById('adminExportStats');if(exportButton)exportButton.addEventListener('click',function(){if(bucket().backendRole!=='admin')return;var rows=[['مبحث','بازشدن محتوا','ثانیه فعال','کاربران یکتا','علامت مطالعه‌شده']].concat(lastExport.map(function(r){return [r.label,r.opens,r.seconds,r.readers,r.completed];}));var csv='\uFEFF'+rows.map(function(row){return row.map(function(cell){return '"'+String(cell).replace(/^([=+@-])/,"'$1").replace(/"/g,'""')+'"';}).join(',');}).join('\r\n');var url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='intmed-topic-statistics.csv';a.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);});}
  global.IntMedDashboard={init:init,render:render,open:open,stop:stop,toggleTag:toggleTag,aggregate:aggregate,answer:answer};
})(window);
