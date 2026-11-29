(function(global){
 'use strict';
 var api,root,owner='',dirty=false,saving=false,revision=0;
 var key='learning-profile',labels=['اینترن','رزیدنت سال ۱','رزیدنت سال ۲','رزیدنت سال ۳','رزیدنت سال ۴','اتندینگ'];
 var professions=[['student','دانشجوی پزشکی'],['intern','اینترن'],['gp','پزشک عمومی'],['resident','رزیدنت'],['nurse','پرستار'],['specialist','متخصص / اتندینگ'],['fellow','فلوشیپ'],['subspecialist','فوق تخصص'],['other','سایر']];
 var strategies=[
  'مبانی، زبان ساده‌تر، شناخت الگوها و الگوریتم‌های اولیه با توضیح گام‌به‌گام.',
  'پیوند مبانی با ارزیابی اولیه بیمار و سناریوهای شایع، همراه توضیح چرایی هر تصمیم.',
  'افتراق‌های مهم، الگوریتم تشخیص و درمان و دام‌های رایج با سناریوهای ترکیبی.',
  'تصمیم‌گیری در موارد پیچیده‌تر و بیماری‌های همراه، با مقایسه گزینه‌های قابل دفاع.',
  'جمع‌بندی سطح بورد، سناریوهای چندمرحله‌ای و تحلیل دقیق گزینه‌ها و خطاها.',
  'مطالعه پیشرفته، ارزیابی انتقادی راهنماها و مقایسه منابع اصلی؛ پنل اختصاصی اتندینگ هنوز آماده نشده است.'
 ];
 var english={
  'اینترن':'Intern','رزیدنت سال ۱':'Resident year 1','رزیدنت سال ۲':'Resident year 2','رزیدنت سال ۳':'Resident year 3','رزیدنت سال ۴':'Resident year 4','اتندینگ':'Attending',
  'دانشجوی پزشکی':'Medical student','پزشک عمومی':'General practitioner','رزیدنت':'Resident','پرستار':'Nurse','متخصص / اتندینگ':'Specialist / attending','فلوشیپ':'Fellow','فوق تخصص':'Subspecialist','سایر':'Other',
  'انتخاب سال':'Choose a year','سال اول':'Year 1','سال دوم':'Year 2','سال سوم':'Year 3','سال چهارم':'Year 4',
  'برای تنظیم مسیر آموزشی، ورود و دریافت اطلاعات حساب باید کامل شود.':'Sign in and wait for your account data to load before setting your learning pathway.',
  'تنظیم شخصی آموزش':'Personal learning preferences','مسیر آموزشی من':'My learning pathway',
  'نقش، رشته و میزان دشواری مطلوب را مشخص کنید تا آموزش با نیاز آموزشی شما تنظیم شود.':'Set your role, field and preferred difficulty so Learning can follow your learning needs.',
  'سال رزیدنتی':'Residency year','رشته / حوزه تحصیلی':'Field of study','رشته / حوزه تحصیلی (الزامی)':'Field of study (required)','نقش آموزشی خوداظهاری':'Self-reported learning role','نام رشته یا حوزه تحصیلی':'Name your field of study',
  'عمق آموزش':'Teaching depth','ذخیره مسیر آموزشی':'Save learning pathway',
  'مبانی، زبان ساده‌تر، شناخت الگوها و الگوریتم‌های اولیه با توضیح گام‌به‌گام.':'Foundations, simpler language, pattern recognition and initial algorithms explained step by step.',
  'پیوند مبانی با ارزیابی اولیه بیمار و سناریوهای شایع، همراه توضیح چرایی هر تصمیم.':'Connect foundations with initial assessment and common scenarios, explaining the reason for each decision.',
  'افتراق‌های مهم، الگوریتم تشخیص و درمان و دام‌های رایج با سناریوهای ترکیبی.':'Important differentials, diagnostic and treatment algorithms, and common pitfalls in combined scenarios.',
  'تصمیم‌گیری در موارد پیچیده‌تر و بیماری‌های همراه، با مقایسه گزینه‌های قابل دفاع.':'Decisions in more complex cases and comorbidities, comparing defensible options.',
  'جمع‌بندی سطح بورد، سناریوهای چندمرحله‌ای و تحلیل دقیق گزینه‌ها و خطاها.':'Board-level consolidation, multistep cases, and detailed analysis of options and mistakes.',
  'مطالعه پیشرفته، ارزیابی انتقادی راهنماها و مقایسه منابع اصلی؛ پنل اختصاصی اتندینگ هنوز آماده نشده است.':'Advanced study, critical appraisal of guidelines and comparison of primary references; the dedicated attending panel is not yet available.',
  'عدد فقط شاخص عمق و دشواری آموزش است، نه آزمون سنجش دانش، مدرک یا مجوز حرفه‌ای. انتخاب سطح بالاتر نقش حساب، دسترسی‌ها یا صلاحیت انجام کار پزشکی را تغییر نمی‌دهد.':'The number indicates teaching depth and difficulty. It is not a knowledge assessment, credential or professional licence. A higher setting does not change your account role, permissions or clinical authority.',
  'این الگوی اولیه برای تنظیم نحوه تدریس است. کوریکولوم اختصاصی هر رشته و قواعد مدرس پس از دریافت اضافه می‌شوند؛ هنوز ادعای انطباق با کوریکولوم تاییدشده نداریم.':'This is an initial teaching preference. Specialty curricula and the instructor’s rules will be added when provided; alignment with an approved curriculum is not yet claimed.',
  'مسیر اتندینگ؛ مرحله بعد':'Attending pathway: planned next stage',
  'پنل اتندینگ با طراحی جدا، منابع اصلی هر رشته و UpToDate بعداً اضافه خواهد شد. در حال حاضر اتصال یا دسترسی به این منابع ایجاد نشده است.':'A separately designed attending panel with specialty references and UpToDate is planned. No connection or access to those resources has been created.',
  'برای پرستار، نوع و حدود آموزش باید با همان نقش تنظیم شود؛ اعداد اسلایدر مجوز نقش پزشک نیستند.':'For nurses, the type and scope of teaching must follow that role. The slider does not grant a physician’s clinical authority.',
  'برای رزیدنت قدیمی، سال را مشخص کنید؛ اطلاعات و سابقه قبلی شما حذف نمی‌شود.':'Existing residents can add their training year; prior information and study history are retained.',
  'اطلاعات آموزشی خوداظهاری است و جای بررسی مدرک یا مجوز حرفه‌ای را نمی‌گیرد.':'Learning information is self-reported and does not replace credential or licence verification.',
  'نقش آموزشی را انتخاب کنید.':'Choose your learning role.','سال رزیدنتی باید از یک تا چهار باشد.':'Residency year must be from 1 to 4.',
  'برای گزینه سایر، نام رشته یا حوزه تحصیلی را در ۲ تا ۱۲۰ نویسه وارد کنید.':'For Other, enter your field of study using 2–120 characters.','نام رشته معتبر نیست.':'The field of study is invalid.','عمق آموزش باید عددی از یک تا شش باشد.':'Teaching depth must be an integer from 1 to 6.',
  'تغییرات هنوز ذخیره نشده‌اند.':'Changes have not been saved.','در حال ذخیره و همگام‌سازی…':'Saving and syncing…','مسیر آموزشی ذخیره و همگام شد.':'Learning pathway saved and synced.',
  'تغییرات ثبت شد؛ وضعیت همگام‌سازی را از نوار اتصال بررسی کنید.':'Changes are recorded in this view; check the connection bar for sync status.',
  'همگام‌سازی کامل نشد. انتخاب‌های شما محفوظ است؛ پس از اتصال دوباره ذخیره کنید.':'Sync did not finish. Your selections remain here; save again after reconnecting.',
  'ذخیره کامل نشد؛ انتخاب‌های شما محفوظ است.':'Saving did not finish; your selections remain here.'
 };
 function language(){return global.IntMedI18n&&typeof global.IntMedI18n.language==='function'&&global.IntMedI18n.language()==='en'?'en':'fa';}
 function tr(value){return language()==='en'&&english[value]?english[value]:value;}
 function number(value){return new Intl.NumberFormat(language()==='en'?'en-US':'fa-IR').format(value);}
 function notice(value,error){var box=root&&root.querySelector('.lp-status');if(box){box.textContent=tr(value);box.dataset.error=String(!!error);}}
 function text(value){return typeof value==='string'?value.trim():'';}
 function field(value){var s=text(value);return s.length>=2&&s.length<=120&&s!=='سایر'&&s.toLowerCase()!=='other'&&!/[\u0000-\u001f\u007f]/.test(s)&&/[\p{L}]/u.test(s);}
 function bucket(){var state=api&&api.state(),id=api&&api.user();return state&&state.users&&state.users[id]||{};}
 function infer(profile){
  var degree=text(profile&&profile.degree),year=null,role='other';
  var normalized=global.IntMedRegistration?global.IntMedRegistration.normalizeDegree(degree):degree;
  var match=/^رزیدنت سال ([۱-۴])$/.exec(normalized);
  if(match){role='resident';year='۰۱۲۳۴۵۶۷۸۹'.indexOf(match[1]);}
  else if(degree==='رزیدنت')role='resident';
  else if(degree==='پرستار')role='nurse';else if(degree==='اینترن')role='intern';
  else if(degree==='دانشجوی پزشکی')role='student';else if(degree==='پزشکی عمومی')role='gp';
  else if(degree==='متخصص')role='specialist';else if(degree==='فلوشیپ')role='fellow';else if(degree==='فوق تخصص')role='subspecialist';
  return {profession:role,residentYear:year,fieldOfStudy:text(profile&&profile.specialty),knowledgeLevel:role==='resident'&&year?year+1:['specialist','fellow','subspecialist'].includes(role)?6:1};
 }
 function validate(value){
  var errors=[],role=text(value&&value.profession),year=value&&value.residentYear,depth=value&&value.knowledgeLevel,study=text(value&&value.fieldOfStudy);
  if(!professions.some(function(pair){return pair[0]===role;}))errors.push('نقش آموزشی را انتخاب کنید.');
  if(role==='resident'&&(!Number.isInteger(year)||year<1||year>4))errors.push('سال رزیدنتی باید از یک تا چهار باشد.');
  if(role==='other'&&!field(study))errors.push('برای گزینه سایر، نام رشته یا حوزه تحصیلی را در ۲ تا ۱۲۰ نویسه وارد کنید.');
  if(study&&(study.length>120||/[\u0000-\u001f\u007f]/.test(study)))errors.push('نام رشته معتبر نیست.');
  if(!Number.isInteger(depth)||depth<1||depth>6)errors.push('عمق آموزش باید عددی از یک تا شش باشد.');
  if(errors.length)return {valid:false,errors:errors};
  return {valid:true,errors:[],value:{version:1,profession:role,residentYear:role==='resident'?year:null,fieldOfStudy:study,knowledgeLevel:depth,curriculumStatus:'pending-owner-rules'}};
 }
 function node(tag,value,cls){var n=document.createElement(tag);if(value!=null)n.textContent=tr(String(value));if(cls)n.className=cls;return n;}
 function label(title,input){var n=node('label',null,'lp-field');n.append(node('span',title),input);return n;}
 function select(options,value){var n=node('select');options.forEach(function(pair){var o=node('option',pair[1]);o.value=pair[0];o.selected=String(pair[0])===String(value);n.append(o);});return n;}
 function stored(){var b=bucket(),old=(b.itemState||{})[key],initial=infer(b.profile||{});return old&&typeof old==='object'?Object.assign(initial,old):initial;}
 function render(forceLocale){
  if(!api)return;root=document.getElementById('learningProfileRoot');if(!root)return;
  var current=api.user(),changed=current!==owner;
  if(changed){owner=current;dirty=false;saving=false;revision=0;root.replaceChildren();}
  if(!api.ready()||!current){root.replaceChildren(node('p','برای تنظیم مسیر آموزشی، ورود و دریافت اطلاعات حساب باید کامل شود.','lp-empty'));return;}
  if(dirty&&!changed&&root.querySelector('.lp-form')&&!forceLocale)return;
  var draft=null;if(dirty&&!changed&&root.querySelector('#learningProfession'))draft={profession:root.querySelector('#learningProfession').value,residentYear:root.querySelector('#learningResidentYear').value?Number(root.querySelector('#learningResidentYear').value):null,fieldOfStudy:root.querySelector('#learningField').value,knowledgeLevel:Number(root.querySelector('#learningKnowledgeLevel').value)};
  root.dir=language()==='en'?'ltr':'rtl';var value=Object.assign(stored(),draft||{}),panel=node('section',null,'learning-profile-panel'),heading=node('div',null,'lp-heading');
  heading.append(node('p','تنظیم شخصی آموزش','lp-eyebrow'),node('h3','مسیر آموزشی من'),node('p','نقش، رشته و میزان دشواری مطلوب را مشخص کنید تا آموزش با نیاز آموزشی شما تنظیم شود.'));
  var form=node('form',null,'lp-form'),grid=node('div',null,'lp-grid'),role=select(professions,value.profession),year=select([['','انتخاب سال'],['1','سال اول'],['2','سال دوم'],['3','سال سوم'],['4','سال چهارم']],value.residentYear||''),study=node('input'),depth=node('input'),depthValue=node('output'),strategy=node('p',null,'lp-strategy');
  role.id='learningProfession';year.id='learningResidentYear';study.id='learningField';study.type='text';study.maxLength=120;study.value=text(value.fieldOfStudy);study.placeholder=tr('نام رشته یا حوزه تحصیلی');
  var yearLabel=label('سال رزیدنتی',year),studyLabel=label('رشته / حوزه تحصیلی',study);grid.append(label('نقش آموزشی خوداظهاری',role),yearLabel,studyLabel);
  var slider=node('section',null,'lp-depth'),depthLabel=node('label','عمق آموزش','lp-depth-heading');depth.id='learningKnowledgeLevel';depth.type='range';depth.min='1';depth.max='6';depth.step='1';depth.value=Number.isInteger(value.knowledgeLevel)&&value.knowledgeLevel>=1&&value.knowledgeLevel<=6?String(value.knowledgeLevel):'1';depthLabel.htmlFor=depth.id;depthValue.htmlFor=depth.id;depthValue.setAttribute('aria-live','polite');depthLabel.append(depthValue);
  var ticks=node('ol',null,'lp-levels');labels.forEach(function(v,i){var item=node('li');item.append(node('b',number(i+1)),node('span',v));ticks.append(item);});
  slider.append(depthLabel,depth,ticks,strategy,node('p','عدد فقط شاخص عمق و دشواری آموزش است، نه آزمون سنجش دانش، مدرک یا مجوز حرفه‌ای. انتخاب سطح بالاتر نقش حساب، دسترسی‌ها یا صلاحیت انجام کار پزشکی را تغییر نمی‌دهد.','lp-note'));
  var roleHint=node('p',null,'lp-role-hint'),curriculum=node('p','این الگوی اولیه برای تنظیم نحوه تدریس است. کوریکولوم اختصاصی هر رشته و قواعد مدرس پس از دریافت اضافه می‌شوند؛ هنوز ادعای انطباق با کوریکولوم تاییدشده نداریم.','lp-note');
  var future=node('details',null,'lp-future');future.append(node('summary','مسیر اتندینگ؛ مرحله بعد'),node('p','پنل اتندینگ با طراحی جدا، منابع اصلی هر رشته و UpToDate بعداً اضافه خواهد شد. در حال حاضر اتصال یا دسترسی به این منابع ایجاد نشده است.'));
  var message=node('p',saving?'در حال ذخیره و همگام‌سازی…':dirty?'تغییرات هنوز ذخیره نشده‌اند.':null,'lp-status');message.setAttribute('role','status');var save=node('button','ذخیره مسیر آموزشی','profile-save-btn');save.type='submit';save.disabled=saving;
  function update(){
   yearLabel.hidden=role.value!=='resident';year.required=role.value==='resident';study.required=role.value==='other';studyLabel.firstChild.textContent=tr(study.required?'رشته / حوزه تحصیلی (الزامی)':'رشته / حوزه تحصیلی');
   var level=Number(depth.value);depthValue.value=number(level)+' · '+tr(labels[level-1]);depthValue.textContent=depthValue.value;depth.setAttribute('aria-valuetext',depthValue.value);strategy.textContent=tr(strategies[level-1]);
   roleHint.textContent=tr(role.value==='nurse'?'برای پرستار، نوع و حدود آموزش باید با همان نقش تنظیم شود؛ اعداد اسلایدر مجوز نقش پزشک نیستند.':role.value==='resident'&&!year.value?'برای رزیدنت قدیمی، سال را مشخص کنید؛ اطلاعات و سابقه قبلی شما حذف نمی‌شود.':'اطلاعات آموزشی خوداظهاری است و جای بررسی مدرک یا مجوز حرفه‌ای را نمی‌گیرد.');
  }
  [role,year,study,depth].forEach(function(input){input.addEventListener('input',function(){dirty=true;revision++;notice('تغییرات هنوز ذخیره نشده‌اند.');update();});input.addEventListener('change',function(){dirty=true;revision++;update();});});
  form.addEventListener('submit',function(event){
   event.preventDefault();if(saving||!api.ready()||owner!==api.user())return;
   var checked=validate({profession:role.value,residentYear:year.value?Number(year.value):null,fieldOfStudy:study.value,knowledgeLevel:Number(depth.value)});
   if(!checked.valid){message.dataset.error='true';message.textContent=checked.errors.map(tr).join(' ');return;}
   var captured=owner,sentRevision=revision,payload=Object.assign({},checked.value,{updatedAt:new Date().toISOString()});
   saving=true;save.disabled=true;notice('در حال ذخیره و همگام‌سازی…');
   try{api.save(key,payload);var sent=api.flush?api.flush():null,ack=api.wait?api.wait():null,confirmed=!!((ack&&typeof ack.then==='function')||(sent&&typeof sent.then==='function'));Promise.all([Promise.resolve(sent),Promise.resolve(ack)]).then(function(results){if(results.some(function(result){return result===false;}))throw Error('pending');if(captured!==api.user())return;if(revision!==sentRevision){notice('تغییرات هنوز ذخیره نشده‌اند.');return;}dirty=false;notice(confirmed?'مسیر آموزشی ذخیره و همگام شد.':'تغییرات ثبت شد؛ وضعیت همگام‌سازی را از نوار اتصال بررسی کنید.');}).catch(function(){if(captured===api.user()){dirty=true;notice('همگام‌سازی کامل نشد. انتخاب‌های شما محفوظ است؛ پس از اتصال دوباره ذخیره کنید.',true);}}).finally(function(){if(captured===api.user()){saving=false;var button=root.querySelector('button[type=submit]');if(button)button.disabled=false;}});}
   catch(error){saving=false;save.disabled=false;notice('ذخیره کامل نشد؛ انتخاب‌های شما محفوظ است.',true);}
  });
  form.append(grid,roleHint,slider,curriculum,future,save,message);panel.append(heading,form);root.replaceChildren(panel);update();
 }
 function init(options){api=options;}
 if(global.addEventListener)global.addEventListener('intmed-languagechange',function(){render(true);});
 global.IntMedLearningProfile={init:init,render:render,show:render,model:{infer:infer,validate:validate,validField:field,levels:labels.slice(),professions:professions.map(function(p){return p.slice();})}};
})(window);
