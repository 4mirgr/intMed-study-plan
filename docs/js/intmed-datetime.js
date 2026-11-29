(function(global){
  'use strict';
  var TIME_ZONE='Asia/Tehran';
  var DAY=86400000;
  var activeCalendar=null,partFormatters={};
  function english(){return global.IntMedI18n?global.IntMedI18n.language()==='en':global.document&&global.document.documentElement.lang==='en';}
  function displayLocale(){return english()?'en-GB':'fa-IR-u-ca-persian';}
  function latin(value){return String(value==null?'':value).replace(/[۰-۹]/g,function(d){return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d));}).replace(/[٠-٩]/g,function(d){return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));});}
  function fa(value){return new Intl.NumberFormat(english()?'en-GB':'fa-IR',{useGrouping:false}).format(Number(value));}
  function faText(value){if(english())return String(value);return String(value).replace(/\d/g,function(d){return '۰۱۲۳۴۵۶۷۸۹'[Number(d)];});}
  function parts(date,calendar){
    var values={};
    var formatter=partFormatters[calendar]||(partFormatters[calendar]=new Intl.DateTimeFormat('en-CA-u-ca-'+calendar,{timeZone:TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}));
    formatter.formatToParts(date).forEach(function(part){if(part.type!=='literal')values[part.type]=Number(part.value);});
    return values;
  }
  function dayKey(value){
    var p=parts(new Date(value==null?Date.now():value),'gregory');
    return [p.year,String(p.month).padStart(2,'0'),String(p.day).padStart(2,'0')].join('-');
  }
  function formatDate(value,options){
    if(!value)return '';
    var d=/^\d{4}-\d{2}-\d{2}$/.test(String(value))?new Date(String(value)+'T12:00:00Z'):new Date(value);
    return new Intl.DateTimeFormat(displayLocale(),Object.assign({timeZone:TIME_ZONE,year:'numeric',month:'long',day:'numeric'},options||{})).format(d);
  }
  function formatDateTime(value){
    if(!value)return '';
    return new Intl.DateTimeFormat(displayLocale(),{timeZone:TIME_ZONE,year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
  }
  function inputDate(value){
    if(!value)return '';
    var p=parts(/^\d{4}-\d{2}-\d{2}$/.test(String(value))?new Date(String(value)+'T12:00:00Z'):new Date(value),'persian');
    return faText(p.year)+'/'+faText(String(p.month).padStart(2,'0'))+'/'+faText(String(p.day).padStart(2,'0'));
  }
  function comparePersian(p,target){
    var a=p.year*10000+p.month*100+p.day,b=target.year*10000+target.month*100+target.day;
    return a===b?0:(a<b?-1:1);
  }
  function parsePersianDate(value){
    var match=/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/.exec(latin(value).trim());
    if(!match)return null;
    var target={year:Number(match[1]),month:Number(match[2]),day:Number(match[3])};
    if(target.year<1300||target.year>1500||target.month<1||target.month>12||target.day<1||target.day>31)return null;
    var low=Math.floor(Date.UTC(target.year+620,0,1)/DAY),high=Math.floor(Date.UTC(target.year+623,0,1)/DAY);
    while(low<=high){
      var mid=Math.floor((low+high)/2),date=new Date(mid*DAY+12*3600000),p=parts(date,'persian'),cmp=comparePersian(p,target);
      if(cmp===0)return dayKey(date);
      if(cmp<0)low=mid+1;else high=mid-1;
    }
    return null;
  }
  function persianParts(value){
    return parts(/^\d{4}-\d{2}-\d{2}$/.test(String(value))?new Date(String(value)+'T12:00:00Z'):new Date(value==null?Date.now():value),'persian');
  }
  function shiftPersianMonth(year,month,amount){
    var index=year*12+(month-1)+amount;
    return {year:Math.floor(index/12),month:(index%12+12)%12+1};
  }
  function persianMonth(year,month){
    var first=parsePersianDate(year+'/'+month+'/1');if(!first)return null;
    var count=month<7?31:month<12?30:parsePersianDate(year+'/12/30')?30:29;
    return {year:year,month:month,first:first,days:count,offset:(new Date(first+'T12:00:00Z').getUTCDay()+1)%7};
  }
  function currentWeekKeys(value){
    var key=dayKey(value),anchor=new Date(key+'T12:00:00Z'),daysSinceSaturday=(anchor.getUTCDay()+1)%7,start=anchor.getTime()-daysSinceSaturday*DAY,result=[];
    for(var i=0;i<7;i++)result.push(dayKey(start+i*DAY));
    return result;
  }
  function zonedUtc(dateKey,time){
    var bits=(dateKey+'-'+time).match(/^(\d{4})-(\d{2})-(\d{2})-(\d{2}):(\d{2})$/);if(!bits)return null;
    var guess=Date.UTC(+bits[1],+bits[2]-1,+bits[3],+bits[4],+bits[5]);
    for(var i=0;i<3;i++){
      var seen=new Intl.DateTimeFormat('en-CA',{timeZone:TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(guess)),v={};
      seen.forEach(function(part){if(part.type!=='literal')v[part.type]=Number(part.value);});
      var represented=Date.UTC(v.year,v.month-1,v.day,v.hour,v.minute),wanted=Date.UTC(+bits[1],+bits[2]-1,+bits[3],+bits[4],+bits[5]);
      guess+=wanted-represented;
    }
    return new Date(guess);
  }
  function compact(date){return date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');}
  function eventData(plan,title){
    var start=zonedUtc(plan.dueDate,plan.startTime||'09:00');if(!start)return null;
    var end=new Date(start.getTime()+Math.max(5,Number(plan.minutes)||30)*60000);
    return {title:title||'برنامه مطالعه',start:start,end:end,description:'برنامهٔ شخصی مطالعه در IntMed'};
  }
  function googleCalendarUrl(plan,title){
    var e=eventData(plan,title);if(!e)return '';
    var q=new URLSearchParams({action:'TEMPLATE',text:e.title,dates:compact(e.start)+'/'+compact(e.end),details:e.description,ctz:TIME_ZONE});
    return 'https://calendar.google.com/calendar/render?'+q.toString();
  }
  function ics(plan,title){
    var e=eventData(plan,title);if(!e)return '';
    function esc(s){return String(s).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');}
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//IntMed//Study Plan//FA','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+esc((plan.id||crypto.randomUUID())+'@intmed'),'DTSTAMP:'+compact(new Date()),'DTSTART:'+compact(e.start),'DTEND:'+compact(e.end),'SUMMARY:'+esc(e.title),'DESCRIPTION:'+esc(e.description),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
  }
  function downloadIcs(plan,title){
    var data=ics(plan,title);if(!data)return false;
    var url=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='intmed-study.ics';a.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);return true;
  }
  function clockPicker(host,value){
    var doc=host.ownerDocument,match=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(value),hour=doc.createElement('select'),minute=doc.createElement('select'),separator=doc.createElement('span');
    host.classList.add('tehran-clock');host.dir='ltr';host.setAttribute('role','group');
    hour.id=host.id+'Hour';minute.id=host.id+'Minute';separator.textContent=':';separator.setAttribute('aria-hidden','true');
    [hour,minute].forEach(function(select,index){
      for(var i=0;i<(index?60:24);i++){
        var option=doc.createElement('option');option.value=String(i).padStart(2,'0');select.appendChild(option);
      }
    });
    hour.value=match?match[1]:'09';minute.value=match?match[2]:'00';host.replaceChildren(hour,separator,minute);
    function refresh(){
      hour.setAttribute('aria-label',english()?'Hour (Tehran)':'ساعت (تهران)');minute.setAttribute('aria-label',english()?'Minute (Tehran)':'دقیقه (تهران)');
      [hour,minute].forEach(function(select){Array.from(select.options).forEach(function(option){option.textContent=faText(option.value);});});
    }
    refresh();
    return {value:function(){return hour.value+':'+minute.value;},refresh:refresh};
  }
  function attachPersianDatePicker(input,openButton){
    if(!input||input.dataset.persianPickerReady==='true'||!global.document)return null;
    input.dataset.persianPickerReady='true';
    var doc=input.ownerDocument,container=input.parentNode,trigger=input,selected,view;
    var popup=doc.createElement('div');popup.id=input.id+'Calendar';popup.className='persian-calendar';popup.hidden=true;popup.setAttribute('role','dialog');
    var header=doc.createElement('div');header.className='persian-calendar-head';
    function button(className){var node=doc.createElement('button');node.type='button';node.className=className;return node;}
    var previous=button('persian-calendar-nav'),next=button('persian-calendar-nav'),todayButton=button('persian-calendar-today');
    var month=doc.createElement('select'),year=doc.createElement('select');header.append(previous,month,year,next);
    var weekdays=doc.createElement('div');weekdays.className='persian-calendar-weekdays';weekdays.setAttribute('aria-hidden','true');
    var grid=doc.createElement('div');grid.className='persian-calendar-grid';grid.setAttribute('role','group');popup.append(header,weekdays,grid,todayButton);container.appendChild(popup);
    var triggers=[input];if(openButton)triggers.push(openButton);
    triggers.forEach(function(node){node.setAttribute('aria-controls',popup.id);node.setAttribute('aria-haspopup','dialog');node.setAttribute('aria-expanded','false');});
    function close(focus){
      popup.hidden=true;triggers.forEach(function(node){node.setAttribute('aria-expanded','false');});
      if(activeCalendar===calendar){doc.removeEventListener('pointerdown',outside);global.removeEventListener('resize',position);activeCalendar=null;}
      if(focus)trigger.focus();
    }
    function choose(iso){
      input.value=inputDate(iso);input.dispatchEvent(new global.Event('input',{bubbles:true}));input.dispatchEvent(new global.Event('change',{bubbles:true}));close(true);
    }
    function render(){
      var data=persianMonth(view.year,view.month);if(!data)return;grid.replaceChildren();month.value=String(view.month);year.value=String(view.year);
      previous.disabled=view.year===1300&&view.month===1;next.disabled=view.year===1500&&view.month===12;
      grid.setAttribute('aria-label',formatDate(data.first,{year:'numeric',month:'long',day:undefined,calendar:'persian'}));
      for(var blank=0;blank<data.offset;blank++){var spacer=doc.createElement('span');spacer.className='persian-calendar-blank';spacer.setAttribute('aria-hidden','true');grid.appendChild(spacer);}
      var today=dayKey(),first=Date.parse(data.first+'T12:00:00Z');
      for(var number=1;number<=data.days;number++){
        var iso=dayKey(first+(number-1)*DAY),day=button('persian-calendar-day');day.textContent=fa(number);day.dataset.date=iso;day.tabIndex=-1;day.setAttribute('aria-label',formatDate(iso,{weekday:'long',calendar:'persian'}));day.classList.toggle('today',iso===today);day.classList.toggle('selected',iso===selected);day.setAttribute('aria-pressed',String(iso===selected));if(iso===today)day.setAttribute('aria-current','date');grid.appendChild(day);
      }
      (grid.querySelector('.selected')||grid.querySelector('.today')||grid.querySelector('button')).tabIndex=0;
    }
    function refresh(){
      var en=english(),iso=parsePersianDate(input.value);if(iso)input.value=inputDate(iso);
      popup.dir=en?'ltr':'rtl';popup.setAttribute('aria-label',en?'Choose a Persian calendar date':'انتخاب تاریخ شمسی');
      input.placeholder=en?'Choose a date':'انتخاب از تقویم';
      previous.textContent=en?'‹':'›';next.textContent=en?'›':'‹';previous.setAttribute('aria-label',en?'Previous month':'ماه قبل');next.setAttribute('aria-label',en?'Next month':'ماه بعد');
      todayButton.textContent=en?'Today in Tehran':'امروز تهران';month.setAttribute('aria-label',en?'Month':'ماه');year.setAttribute('aria-label',en?'Year':'سال');
      if(openButton)openButton.setAttribute('aria-label',en?'Open Persian calendar':'بازکردن تقویم شمسی');
      var names=en?['Sat','Sun','Mon','Tue','Wed','Thu','Fri']:['ش','ی','د','س','چ','پ','ج'];
      weekdays.replaceChildren();names.forEach(function(name){var day=doc.createElement('span');day.textContent=name;weekdays.appendChild(day);});
      month.replaceChildren();year.replaceChildren();
      for(var i=1;i<=12;i++)month.add(new global.Option(formatDate(parsePersianDate('1405/'+i+'/1'),{year:undefined,month:'long',day:undefined,calendar:'persian'}),i));
      for(var y=1300;y<=1500;y++)year.add(new global.Option(faText(y),y));
      if(!popup.hidden)render();
    }
    function outside(event){if(!container.contains(event.target))close(false);}
    function position(){
      if(!container.isConnected){close(false);return;}
      popup.style.removeProperty('--calendar-shift');
      var bounds=popup.getBoundingClientRect(),right=doc.documentElement.clientWidth-12;
      var shift=bounds.left<12?12-bounds.left:bounds.right>right?right-bounds.right:0;
      if(shift)popup.style.setProperty('--calendar-shift',shift+'px');
    }
    function open(source){
      if(activeCalendar)activeCalendar.close(false);
      trigger=source||input;selected=parsePersianDate(input.value)||dayKey();view=persianParts(selected);render();popup.hidden=false;
      activeCalendar=calendar;doc.addEventListener('pointerdown',outside);global.addEventListener('resize',position);position();triggers.forEach(function(node){node.setAttribute('aria-expanded','true');});
      var active=grid.querySelector('[tabindex="0"]');if(active)active.focus({preventScroll:true});
    }
    previous.addEventListener('click',function(){view=shiftPersianMonth(view.year,view.month,-1);render();});next.addEventListener('click',function(){view=shiftPersianMonth(view.year,view.month,1);render();});
    month.addEventListener('change',function(){view.month=Number(month.value);render();});year.addEventListener('change',function(){view.year=Number(year.value);render();});
    input.addEventListener('keydown',function(event){if(['Enter',' ','ArrowDown'].includes(event.key)){event.preventDefault();open(input);}});
    triggers.forEach(function(node){node.addEventListener('click',function(){popup.hidden?open(node):close(true);});});
    grid.addEventListener('click',function(event){if(event.target.dataset.date)choose(event.target.dataset.date);});todayButton.addEventListener('click',function(){choose(dayKey());});
    grid.addEventListener('keydown',function(event){
      var horizontal=popup.dir==='rtl'?-1:1,steps={ArrowRight:horizontal,ArrowLeft:-horizontal,ArrowDown:7,ArrowUp:-7};
      if(!steps[event.key]||!event.target.dataset.date)return;
      event.preventDefault();var days=Array.from(grid.querySelectorAll('button')),index=days.indexOf(event.target),nextDay=days[index+steps[event.key]];
      if(!nextDay)return;
      grid.querySelector('[tabindex="0"]').tabIndex=-1;nextDay.tabIndex=0;nextDay.focus();
    });
    popup.addEventListener('keydown',function(event){if(event.key==='Escape'){event.preventDefault();close(true);}});
    container.addEventListener('focusout',function(event){if(!popup.hidden&&event.relatedTarget&&!container.contains(event.relatedTarget))close(false);});
    var calendar={open:open,close:close,refresh:refresh};refresh();return calendar;
  }
  global.IntMedDateTime={TIME_ZONE:TIME_ZONE,latin:latin,dayKey:dayKey,formatDate:formatDate,formatDateTime:formatDateTime,inputDate:inputDate,parsePersianDate:parsePersianDate,persianParts:persianParts,persianMonth:persianMonth,currentWeekKeys:currentWeekKeys,googleCalendarUrl:googleCalendarUrl,ics:ics,downloadIcs:downloadIcs,attachPersianDatePicker:attachPersianDatePicker,clockPicker:clockPicker};
})(window);
