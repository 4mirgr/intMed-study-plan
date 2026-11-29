(function(global){
  "use strict";
  var degrees = ['دانشجوی پزشکی','اینترن','پزشکی عمومی','رزیدنت سال ۱','رزیدنت سال ۲','رزیدنت سال ۳','رزیدنت سال ۴','پرستار','متخصص','فلوشیپ','فوق تخصص','سایر'];
  var provinces = ['آذربایجان شرقی','آذربایجان غربی','اردبیل','اصفهان','البرز','ایلام','بوشهر','تهران','چهارمحال و بختیاری','خراسان جنوبی','خراسان رضوی','خراسان شمالی','خوزستان','زنجان','سمنان','سیستان و بلوچستان','فارس','قزوین','قم','کردستان','کرمان','کرمانشاه','کهگیلویه و بویراحمد','گلستان','گیلان','لرستان','مازندران','مرکزی','هرمزگان','همدان','یزد'];
  var specialties = ['پزشکی عمومی','بیماری های داخلی','قلب و عروق','گوارش و کبد بزرگسالان','بیماری‌های کلیه (نفرولوژی)','غدد درون‌ریز و متابولیسم','بیماری‌های ریه','روماتولوژی','خون و سرطان بالغین (هماتولوژی و انکولوژی)','بیماری‌های عفونی و گرمسیری','آلرژی و ایمونولوژی بالینی','طب مراقبت‌های ویژه','طب تسکینی','طب سالمندی','کودکان','قلب کودکان','گوارش کودکان','کلیه کودکان','غدد کودکان','خون و سرطان کودکان','مغز و اعصاب کودکان','ریه کودکان','عفونی کودکان','روماتولوژی کودکان','طب نوزادی و پیرامون تولد','جراحی عمومی','جراحی قلب و عروق','جراحی قفسه سینه','جراحی عروق','جراحی کودکان','جراحی پلاستیک و ترمیمی','جراحی مغز و اعصاب','جراحی سرطان','جراحی کولورکتال','جراحی پستان','جراحی کبد، پانکراس و مجاری صفراوی','جراحی پیوند','جراحی لاپاروسکوپی','جراحی چاقی','ارتوپدی','جراحی دست','جراحی ستون فقرات','ارتوپدی کودکان','اورولوژی','اورولوژی کودکان','اندویورولوژی','زنان و زایمان','انکولوژی زنان','طب مادر و جنین (پریناتولوژی)','ناباروری و IVF','جراحی لگن و اوروژنیکولوژی','بیهوشی','طب درد','بیهوشی قلب','بیهوشی کودکان','طب اورژانس','مغز و اعصاب (نورولوژی)','صرع','سکته مغزی','اختلالات حرکت','بیماری‌های عصب و عضله','ام‌اس و نوروايمونولوژی','روان‌پزشکی','روان‌پزشکی کودک و نوجوان','روان‌پزشکی اعتیاد','روان‌تنی','پوست','چشم‌پزشکی','شبکیه','قرنیه','گلوکوم','استرابیسم','اکولوپلاستی','گوش و حلق و بینی و جراحی سر و گردن','اتولوژی و نورواتولوژی','رینولوژی','لارنگولوژی','رادیولوژی','رادیولوژی مداخله‌ای','نورورادیولوژی','رادیوانکولوژی (پرتودرمانی)','پزشکی هسته‌ای','آسیب‌شناسی (پاتولوژی)','هماتوپاتولوژی','سیتوپاتولوژی','پزشکی قانونی','طب فیزیکی و توان‌بخشی','پزشکی ورزشی','طب کار','پزشکی اجتماعی','پزشکی خانواده','طب پیشگیری','طب ایرانی','طب هوافضا','طب دریایی','ژنتیک پزشکی','ایمونولوژی پزشکی','میکروب‌شناسی پزشکی','ویروس‌شناسی پزشکی','انگل‌شناسی پزشکی','قارچ‌شناسی پزشکی','بیوشیمی بالینی','علوم آزمایشگاهی','اپیدمیولوژی','تغذیه بالینی','فارماکولوژی','فیزیولوژی پزشکی','علوم تشریحی','آموزش پزشکی','اخلاق پزشکی','سایر'];
  var aliases = {'بیماری های داخلی':'پزشکی داخلی داخلی internal medicine','قلب و عروق':'کاردیولوژی cardiology','رادیوانکولوژی (پرتودرمانی)':'رادیوانکو رادیو انکولوژی radiation oncology','زنان و زایمان':'زنان gynecology','جراحی عمومی':'جراحی surgery','مغز و اعصاب (نورولوژی)':'نورولوژی neurology'};
  specialties.splice(specialties.length-1,0,'پرستاری');aliases['پرستاری']='پرستار nurse nursing';
  var english={
    'دانشجوی پزشکی':'Medical student','اینترن':'Intern','پزشکی عمومی':'General practice','رزیدنت':'Resident (year not recorded)',
    'رزیدنت سال ۱':'Resident year 1','رزیدنت سال ۲':'Resident year 2','رزیدنت سال ۳':'Resident year 3','رزیدنت سال ۴':'Resident year 4',
    'پرستار':'Nurse','پرستاری':'Nursing','متخصص':'Specialist','فلوشیپ':'Fellow','فوق تخصص':'Subspecialist','سایر':'Other',
    'نقش یا مدرک را انتخاب کنید':'Choose your learning role or degree',
    'نام رشته برای گزینه سایر الزامی است.':'Other requires the name of your field of study.',
    'برای رزیدنت، سال یک تا چهار را انتخاب کنید. این اطلاعات عنوان یا مجوز حرفه‌ای را تایید نمی‌کند.':'Residents should select year 1–4. This information does not verify a professional title or licence.',
    'نام رشته یا حوزه تحصیلی را بنویسید':'Enter your field of study','جست‌وجو و انتخاب رشته':'Search and choose a specialty',
    'نام رشته یا حوزه تحصیلی را در ۲ تا ۱۲۰ نویسه وارد کنید.':'Enter a field of study using 2–120 characters.',
    'یک گزینه از فهرست انتخاب کنید.':'Choose an option from the list.','گزینه‌ای پیدا نشد':'No options found',
    'سال رزیدنتی را از یک تا چهار انتخاب کنید.':'Choose residency year 1–4.','نقش یا مدرک را از گزینه‌های فهرست انتخاب کنید.':'Choose a learning role or degree from the list.',
    'برای گزینه سایر، نام رشته یا حوزه تحصیلی را در ۲ تا ۱۲۰ نویسه وارد کنید.':'For Other, enter your field of study using 2–120 characters.',
    'رشته را از فهرست انتخاب کنید.':'Choose a specialty from the list.','استان را از فهرست انتخاب کنید.':'Choose a province from the list.'
  };
  var provinceEnglish=['East Azerbaijan','West Azerbaijan','Ardabil','Isfahan','Alborz','Ilam','Bushehr','Tehran','Chaharmahal and Bakhtiari','South Khorasan','Razavi Khorasan','North Khorasan','Khuzestan','Zanjan','Semnan','Sistan and Baluchestan','Fars','Qazvin','Qom','Kurdistan','Kerman','Kermanshah','Kohgiluyeh and Boyer-Ahmad','Golestan','Gilan','Lorestan','Mazandaran','Markazi','Hormozgan','Hamadan','Yazd'];
  var specialtyEnglish=['General practice','Internal medicine','Cardiology','Adult gastroenterology and hepatology','Nephrology','Endocrinology and metabolism','Pulmonology','Rheumatology','Adult hematology and oncology','Infectious and tropical diseases','Allergy and clinical immunology','Critical care medicine','Palliative medicine','Geriatrics','Pediatrics','Pediatric cardiology','Pediatric gastroenterology','Pediatric nephrology','Pediatric endocrinology','Pediatric hematology and oncology','Pediatric neurology','Pediatric pulmonology','Pediatric infectious diseases','Pediatric rheumatology','Neonatal and perinatal medicine','General surgery','Cardiothoracic surgery','Thoracic surgery','Vascular surgery','Pediatric surgery','Plastic and reconstructive surgery','Neurosurgery','Surgical oncology','Colorectal surgery','Breast surgery','Hepatobiliary and pancreatic surgery','Transplant surgery','Laparoscopic surgery','Bariatric surgery','Orthopedics','Hand surgery','Spinal surgery','Pediatric orthopedics','Urology','Pediatric urology','Endourology','Obstetrics and gynecology','Gynecologic oncology','Maternal–fetal medicine','Infertility and IVF','Pelvic surgery and urogynecology','Anesthesiology','Pain medicine','Cardiac anesthesia','Pediatric anesthesia','Emergency medicine','Neurology','Epilepsy','Stroke','Movement disorders','Neuromuscular diseases','Multiple sclerosis and neuroimmunology','Psychiatry','Child and adolescent psychiatry','Addiction psychiatry','Psychosomatic medicine','Dermatology','Ophthalmology','Retina','Cornea','Glaucoma','Strabismus','Oculoplastics','Otolaryngology and head and neck surgery','Otology and neurotology','Rhinology','Laryngology','Radiology','Interventional radiology','Neuroradiology','Radiation oncology','Nuclear medicine','Pathology','Hematopathology','Cytopathology','Forensic medicine','Physical medicine and rehabilitation','Sports medicine','Occupational medicine','Community medicine','Family medicine','Preventive medicine','Iranian medicine','Aerospace medicine','Marine medicine','Medical genetics','Medical immunology','Medical microbiology','Medical virology','Medical parasitology','Medical mycology','Clinical biochemistry','Laboratory sciences','Epidemiology','Clinical nutrition','Pharmacology','Medical physiology','Anatomical sciences','Medical education','Medical ethics','Nursing','Other'];
  provinces.forEach(function(v,i){english[v]=provinceEnglish[i];});specialties.forEach(function(v,i){english[v]=specialtyEnglish[i];});
  function language(){return global.IntMedI18n&&typeof global.IntMedI18n.language==='function'&&global.IntMedI18n.language()==='en'?'en':'fa';}
  function displayLabel(value){return language()==='en'&&english[value]?english[value]:value;}
  function normalize(value){return value.normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200e\u200f\sـ-]+/g,'').toLowerCase();}
  function normalizeDegree(value){
    var clean=asciiDigits(value).normalize('NFKC').trim(),match=/^رزیدنت\s*(?:سال\s*)?([1-4])$/.exec(clean);
    return match?'رزیدنت سال '+'۰۱۲۳۴۵۶۷۸۹'[Number(match[1])]:clean;
  }
  function residentYear(value){var match=/^رزیدنت سال ([1-4])$/.exec(asciiDigits(normalizeDegree(value)));return match?Number(match[1]):null;}
  function validField(value){var clean=String(value==null?'':value).trim();return clean.length>=2&&clean.length<=120&&clean!=='سایر'&&clean.toLowerCase()!=='other'&&!/[\u0000-\u001f\u007f]/.test(clean)&&/[\p{L}]/u.test(clean);}
  function validEducation(degree,specialty,province,options){
    var value=normalizeDegree(degree),field=String(specialty==null?'':specialty).trim(),errors=[];
    if(!degrees.includes(value)&&!(options&&options.allowLegacyResident&&value==='رزیدنت'))errors.push(value==='رزیدنت'?'سال رزیدنتی را از یک تا چهار انتخاب کنید.':'نقش یا مدرک را از گزینه‌های فهرست انتخاب کنید.');
    if(value==='سایر'){if(!validField(field))errors.push('برای گزینه سایر، نام رشته یا حوزه تحصیلی را در ۲ تا ۱۲۰ نویسه وارد کنید.');}
    else if(field&&!specialties.includes(field))errors.push('رشته را از فهرست انتخاب کنید.');
    if(province&&!provinces.includes(province))errors.push('استان را از فهرست انتخاب کنید.');
    return {valid:errors.length===0,degree:value,specialty:field,residentYear:residentYear(value),errors:errors};
  }
  function degreeFor(input){
    if(!input||!/specialty$/i.test(input.id||''))return '';
    var id=/Specialty$/.test(input.id)?input.id.replace(/Specialty$/,'Degree'):input.id.replace(/specialty$/,'degree'),node=input.ownerDocument.getElementById(id);
    return node?normalizeDegree(node.value):'';
  }
  function mountEducationInputs(scope){
    var degree=scope.getElementById?scope.getElementById('signupDegree'):scope.querySelector('#signupDegree');
    if(!degree)return;
    if(degree.dataset.educationMounted){degree.querySelectorAll('option').forEach(function(option){option.textContent=displayLabel(option.value||'نقش یا مدرک را انتخاب کنید');});degree.dispatchEvent(new Event('intmed-educationlocale'));return;}degree.dataset.educationMounted='true';
    var selected=normalizeDegree(degree.value),placeholder=document.createElement('option');placeholder.value='';placeholder.disabled=true;placeholder.textContent='نقش یا مدرک را انتخاب کنید';
    placeholder.textContent=displayLabel(placeholder.textContent);degree.replaceChildren(placeholder);degrees.forEach(function(value){var option=document.createElement('option');option.value=value;option.textContent=displayLabel(value);degree.appendChild(option);});degree.value=degrees.includes(selected)?selected:'';
    var field=document.getElementById('signupSpecialty'),help=document.createElement('small');help.id='signupEducationHelp';degree.parentNode.appendChild(help);
    function update(){
      var other=degree.value==='سایر';help.textContent=displayLabel(other?'نام رشته برای گزینه سایر الزامی است.':'برای رزیدنت، سال یک تا چهار را انتخاب کنید. این اطلاعات عنوان یا مجوز حرفه‌ای را تایید نمی‌کند.');
      if(!field)return;field.required=other;field.setAttribute('aria-required',String(other));field.setAttribute('aria-describedby',help.id);field.placeholder=displayLabel(other?'نام رشته یا حوزه تحصیلی را بنویسید':'جست‌وجو و انتخاب رشته');
      field.setCustomValidity(displayLabel(other&&!validField(field.value)?'نام رشته یا حوزه تحصیلی را در ۲ تا ۱۲۰ نویسه وارد کنید.':(!other&&field.value&&!specialties.includes(field.value)?'یک گزینه از فهرست انتخاب کنید.':'')));
    }
    degree.addEventListener('change',update);degree.addEventListener('intmed-educationlocale',update);if(field)field.addEventListener('input',update);update();
  }
  function asciiDigits(value){
    return String(value==null?'':value)
      .replace(/[\u200e\u200f\u202a-\u202e]/g,'')
      .replace(/[۰-۹]/g,function(d){return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d));})
      .replace(/[٠-٩]/g,function(d){return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));});
  }
  function canonical(value,kind){
    var normalized=asciiDigits(value).trim();
    if(kind==='username'||kind==='email')return normalized.toLowerCase();
    if(kind==='id')return normalized.replace(/\s+/g,'');
    if(kind==='phone'){
      normalized=normalized.replace(/[\s()-]+/g,'');
      if(normalized.indexOf('0098')===0)normalized='+98'+normalized.slice(4);
      return normalized;
    }
    return normalized;
  }
  function mountCanonicalInputs(scope){
    var root=scope||document,fields=[
      ['signupUser','username'],['signupIdNumber','id'],['signupMobile','phone'],['signupEmail','email']
    ];
    fields.forEach(function(pair){
      var input=root.getElementById?root.getElementById(pair[0]):root.querySelector('#'+pair[0]);
      if(!input||input.dataset.digitNormalization)return;
      input.dataset.digitNormalization='ascii';
      input.addEventListener('input',function(){var converted=asciiDigits(input.value);if(converted!==input.value)input.value=converted;});
      input.addEventListener('blur',function(){input.value=canonical(input.value,pair[1]);});
    });
    var form=root.getElementById?root.getElementById('signupForm'):root.querySelector('#signupForm');
    if(form&&!form.dataset.digitNormalization){
      form.dataset.digitNormalization='ascii';
      form.addEventListener('submit',function(){fields.forEach(function(pair){var input=document.getElementById(pair[0]);if(input)input.value=canonical(input.value,pair[1]);});},true);
    }
  }
  function mount(scope){mountEducationInputs(scope||document);(scope||document).querySelectorAll('.search-select').forEach(function(root){
    if(root.dataset.mounted)return;root.dataset.mounted='true';
    var input=root.querySelector('input'),list=root.querySelector('[role=listbox]');
    var choices=root.dataset.options==='provinces'?provinces:specialties,filtered=[],active=-1;
    function close(){list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1;}
    function check(){var other=degreeFor(input)==='سایر';input.setCustomValidity(displayLabel(other?(validField(input.value)?'':'نام رشته یا حوزه تحصیلی را در ۲ تا ۱۲۰ نویسه وارد کنید.'):(!input.value || choices.indexOf(input.value)!==-1?'':'یک گزینه از فهرست انتخاب کنید.')));}
    function choose(value){input.value=value;check();close();input.dispatchEvent(new Event('change',{bubbles:true}));}
    function mark(){list.querySelectorAll('[role=option]').forEach(function(el,i){el.setAttribute('aria-selected',String(i===active));});if(active>=0){var el=list.children[active];input.setAttribute('aria-activedescendant',el.id);el.scrollIntoView({block:'nearest'});}}
    function render(){
      var query=normalize(input.value);filtered=choices.filter(function(v){return normalize(v+' '+displayLabel(v)+' '+(aliases[v]||'')).includes(query);});active=-1;list.replaceChildren();
      filtered.forEach(function(v,i){var option=document.createElement('div');option.id=list.id+'-'+i;option.role='option';option.setAttribute('aria-selected','false');option.textContent=displayLabel(v);option.addEventListener('mousedown',function(e){e.preventDefault();});option.addEventListener('click',function(){choose(v);});list.appendChild(option);});
      if(!filtered.length){var empty=document.createElement('div');empty.className='empty-option';empty.textContent=displayLabel('گزینه‌ای پیدا نشد');list.appendChild(empty);}
      list.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');
    }
    input.addEventListener('focus',render);input.addEventListener('input',function(){check();render();});input.addEventListener('blur',function(){check();setTimeout(close,150);});
    if(global.addEventListener)global.addEventListener('intmed-languagechange',function(){check();if(!list.hidden)render();});
    input.addEventListener('keydown',function(e){
      if(e.key==='Escape'){e.preventDefault();close();return;}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(list.hidden)render();if(filtered.length){active=(active+(e.key==='ArrowDown'?1:-1)+filtered.length)%filtered.length;mark();}}
      if(e.key==='Enter'&&!list.hidden){e.preventDefault();if(active>=0)choose(filtered[active]);else if(filtered.length===1)choose(filtered[0]);}
    });
  });
    mountCanonicalInputs(scope||document);
  }
  mount(document);
  if(global.addEventListener)global.addEventListener('intmed-languagechange',function(){mountEducationInputs(document);});
  global.IntMedRegistration={mount:mount,degrees:degrees,legacyDegrees:['رزیدنت'],provinces:provinces,specialties:specialties,displayLabel:displayLabel,asciiDigits:asciiDigits,canonical:canonical,normalizeDegree:normalizeDegree,residentYear:residentYear,validField:validField,validEducation:validEducation,valid:function(degree,specialty,province,options){return validEducation(degree,specialty,province,options).valid;}};
})(window);
