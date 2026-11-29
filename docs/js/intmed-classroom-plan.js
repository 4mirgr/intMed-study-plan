(function(global){
 'use strict';
 var DAY=86400000,MAX_DAYS=366,MAX_UNITS=100,unsafe=['__proto__','prototype','constructor'];
 function fail(code,message){var error=new Error(message);error.code=code;throw error;}
 function record(value,label){
  if(!value||typeof value!=='object'||Array.isArray(value))fail('invalid_input',label+' معتبر نیست.');
  Object.getOwnPropertyNames(value).forEach(function(key){var d=Object.getOwnPropertyDescriptor(value,key);if(unsafe.indexOf(key)!==-1||d.get||d.set)fail('invalid_input',label+' دارای مقدار نامعتبر است.');});
  return value;
 }
 function own(value,key,fallback){var d=Object.getOwnPropertyDescriptor(value,key);return d?d.value:fallback;}
 function integer(value,min,max,code,message){if(!Number.isInteger(value)||value<min||value>max)fail(code,message);return value;}
 function parseDay(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))fail('invalid_date','تاریخ معتبر با قالب سال-ماه-روز لازم است.');
  var y=Number(value.slice(0,4)),m=Number(value.slice(5,7)),d=Number(value.slice(8,10));
  if(y<1||m<1||m>12||d<1||d>31)fail('invalid_date','تاریخ تقویمی معتبر نیست.');
  var date=new Date(0);date.setUTCHours(0,0,0,0);date.setUTCFullYear(y,m-1,d);
  if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)fail('invalid_date','تاریخ تقویمی معتبر نیست.');
  return date.getTime()/DAY;
 }
 function dayString(day){var date=new Date(day*DAY),year=date.getUTCFullYear();if(year<1||year>9999)fail('invalid_date','تاریخ از محدوده تقویم خارج است.');return String(year).padStart(4,'0')+'-'+String(date.getUTCMonth()+1).padStart(2,'0')+'-'+String(date.getUTCDate()).padStart(2,'0');}
 function addDays(date,offset){integer(offset,-3660,3660,'invalid_date','فاصله روز معتبر نیست.');return dayString(parseDay(date)+offset);}
 function daysBetween(start,end){return parseDay(end)-parseDay(start);}
 function text(value,max,label){if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))fail('invalid_scope',label+' معتبر نیست.');return value.trim();}
 function id(value,label){value=text(value,100,label);if(!/^[A-Za-z0-9][A-Za-z0-9_:-]*$/.test(value)||unsafe.indexOf(value)!==-1)fail('invalid_scope',label+' معتبر نیست.');return value;}
 function unique(values){var result=[],seen=Object.create(null);values.forEach(function(value){var key=typeof value+':'+value;if(!seen[key]){seen[key]=true;result.push(value);}});return result;}
 function strings(value,maxItems,maxLength,label,identifiers){
  if(!Array.isArray(value)||value.length>maxItems)fail('invalid_scope',label+' معتبر نیست.');
  return unique(value.map(function(item){return identifiers?id(item,label):text(item,maxLength,label);}));
 }
 function normalizeUnits(value){
  if(!Array.isArray(value)||!value.length||value.length>MAX_UNITS)fail('invalid_scope','بین یک تا ۱۰۰ بخش آموزشی انتخاب کنید.');
  var seen=Object.create(null);
  return value.map(function(raw){
   record(raw,'بخش آموزشی');var key=id(own(raw,'id'),'شناسه بخش');if(seen[key])fail('duplicate_unit','شناسه بخش‌های آموزشی باید متفاوت باشد.');seen[key]=true;
   var topics=strings(own(raw,'topicIds',[]),100,100,'مباحث بخش',true);if(!topics.length)fail('invalid_scope','هر بخش باید به مبحث آموزشی مشخصی متصل باشد.');
   var chapters=own(raw,'chapters',[]);if(!Array.isArray(chapters)||chapters.length>100)fail('invalid_scope','فصل‌های بخش معتبر نیستند.');
   chapters=unique(chapters.map(function(v){if(Number.isInteger(v)&&v>=1&&v<=9999)return v;return text(v,100,'عنوان فصل');}));
   var session=own(raw,'sessionId',key);if(session!==null)session=id(session,'شناسه جلسه');
   return {id:key,title:text(own(raw,'title'),300,'عنوان بخش'),topicIds:topics,chapters:chapters,objectives:strings(own(raw,'objectives',[]),100,1000,'اهداف بخش',false),estimatedMinutes:integer(own(raw,'estimatedMinutes'),1,10000,'invalid_scope','برآورد زمان هر بخش باید یک تا ۱۰۰۰۰ دقیقه باشد.'),sessionId:session};
  });
 }
 // Minimax contiguous partition: preserve the teaching sequence while balancing
 // estimated work. It never deletes a difficult unit to make a budget look green.
 function partition(units,count){
  count=Math.min(count,units.length);if(!count)return [];
  var n=units.length,prefix=[0],dp=[],cuts=[];units.forEach(function(unit){prefix.push(prefix[prefix.length-1]+unit.estimatedMinutes);});
  for(var g=0;g<=count;g++){dp[g]=Array(n+1).fill(Infinity);cuts[g]=Array(n+1).fill(-1);}dp[0][0]=0;
  for(g=1;g<=count;g++)for(var end=g;end<=n;end++)for(var cut=g-1;cut<end;cut++){
   var cost=Math.max(dp[g-1][cut],prefix[end]-prefix[cut]);
   if(cost<dp[g][end]){dp[g][end]=cost;cuts[g][end]=cut;}
  }
  var result=[],index=n;for(g=count;g>0;g--){var split=cuts[g][index];result.unshift(units.slice(split,index));index=split;}return result;
 }
 function blocks(minutes,kind){
  var names=kind==='learn'?['مرور فعال روزهای قبل','درس و الگوریتم','پنج سؤال بالینی با تحلیل','بازیابی بدون نگاه به متن','دفتر اشتباهات']:kind==='consolidate'?['آزمون ترکیبی','تحلیل پاسخ‌های غلط','بازگویی الگوریتم‌ها','جمع‌بندی و رفع عقب‌ماندگی']:['بازیابی فعال','سؤال‌های ترکیبی','مرور اشتباهات','جمع‌بندی نکات'];
  var weights=kind==='learn'?[.1,.45,.2,.15,.1]:kind==='consolidate'?[.4,.3,.2,.1]:[.3,.35,.25,.1];
  var left=minutes-names.length,values=weights.map(function(w){return 1+Math.floor(left*w);}),remainders=weights.map(function(w,i){return {i:i,value:left*w-Math.floor(left*w)};});
  remainders.sort(function(a,b){return b.value-a.value||a.i-b.i;});var remaining=minutes-values.reduce(function(sum,n){return sum+n;},0);
  for(var i=0;i<remaining;i++)values[remainders[i%remainders.length].i]++;
  return names.map(function(title,index){return {title:title,minutes:values[index]};});
 }
 function combine(group,field){return unique([].concat.apply([],group.map(function(unit){return unit[field];})));}
 function compute(input){
  record(input,'تنظیمات برنامه');var start=own(input,'startDate'),exam=own(input,'examDate'),startNumber=parseDay(start),available=daysBetween(start,exam);
  if(available<=0)fail('exam_not_after_start','تاریخ آزمون باید بعد از روز شروع مطالعه باشد.');
  if(available>MAX_DAYS)fail('too_many_days','برنامه حداکثر برای ۳۶۶ روز محاسبه می‌شود.');
  var zone=own(input,'timeZone','Asia/Tehran');if(zone!=='Asia/Tehran')fail('invalid_timezone','تقویم این برنامه بر اساس Asia/Tehran است.');
  var minutes=integer(own(input,'dailyMinutes'),5,720,'invalid_minutes','زمان روزانه باید بین ۵ تا ۷۲۰ دقیقه باشد.'),target=integer(own(input,'targetFirstPassDays',10),1,366,'invalid_target','مهلت دور اول معتبر نیست.'),units=normalizeUnits(own(input,'units'));
  var reserve=available>1?Math.min(6,Math.max(1,available-target)):0;
  var firstPass=Math.min(target,available-reserve,units.length+1),hasConsolidation=firstPass>=2,learningDays=firstPass-(hasConsolidation?1:0),reviewDays=available-firstPass;
  var groups=partition(units,learningDays),unitEstimate=units.reduce(function(sum,unit){return sum+unit.estimatedMinutes;},0),consolidationEstimate=hasConsolidation?Math.max(30,Math.ceil(unitEstimate*.1)):0;
  var groupLoads=groups.map(function(group){return group.reduce(function(sum,unit){return sum+unit.estimatedMinutes;},0);}),estimate=unitEstimate+consolidationEstimate;
  var recommended=Math.max.apply(null,[Math.ceil(estimate/firstPass),consolidationEstimate].concat(groupLoads)),feasible=recommended<=minutes,warnings=[];
  if(!feasible)warnings.push('برای این حجم و مهلت، حداقل زمان پیشنهادی روزانه حدود '+recommended+' دقیقه است؛ با '+minutes+' دقیقه، بعضی روزها بیش از ظرفیت برآوردشده خواهند بود. زمان، دامنه یا مهلت را بازبینی کنید.');
  if(firstPass<target)warnings.push('دور اول متناسب با زمان باقی‌مانده و تعداد بخش‌ها در '+firstPass+' روز چیده شد.');
  if(reviewDays<2)warnings.push('کمتر از دو روز برای مرور نهایی باقی می‌ماند؛ پوشش برنامه به تنهایی آمادگی آزمون را تضمین نمی‌کند.');
  var days=[],allTopics=combine(units,'topicIds'),allChapters=combine(units,'chapters'),allObjectives=combine(units,'objectives');
  function day(index,kind,group,load){
   var key=kind==='review'?'review-'+String(index-firstPass+1).padStart(2,'0'):'day-'+String(index+1).padStart(2,'0');
   var sessionIds=kind==='learn'?unique(group.map(function(unit){return unit.sessionId;}).filter(function(v){return v!==null;})):[];
   return {id:key,date:dayString(startNumber+index),title:kind==='learn'?group.map(function(unit){return unit.title;}).join(' · '):kind==='consolidate'?'جمع‌بندی دور اول و آزمون ترکیبی':'مرور هدفمند: '+group.map(function(unit){return unit.title;}).join(' · '),kind:kind,
    topicIds:kind==='consolidate'?allTopics.slice():combine(group,'topicIds'),chapters:kind==='consolidate'?allChapters.slice():combine(group,'chapters'),objectives:kind==='consolidate'?['مرور الگوریتم‌ها، تحلیل خطاها و جبران بخش‌های عقب‌مانده']:combine(group,'objectives'),unitIds:kind==='learn'?group.map(function(unit){return unit.id;}):[],reviewUnitIds:kind==='review'?group.map(function(unit){return unit.id;}):[],minutes:minutes,dailyBlocks:blocks(minutes,kind),sessionId:sessionIds.length?sessionIds[0]:null,sessionIds:sessionIds,estimatedLoadMinutes:load,overloaded:load>minutes};
  }
  groups.forEach(function(group,index){days.push(day(index,'learn',group,groupLoads[index]));});
  if(hasConsolidation)days.push(day(firstPass-1,'consolidate',units,consolidationEstimate));
  var reviewGroups=partition(units,Math.min(reviewDays,units.length));
  for(var i=0;i<reviewDays;i++)days.push(day(firstPass+i,'review',reviewGroups[i%reviewGroups.length],minutes));
  return {daysAvailable:available,firstPassDays:firstPass,reviewDays:reviewDays,dailyMinutes:minutes,totalBudgetMinutes:available*minutes,firstPassBudgetMinutes:firstPass*minutes,reviewBudgetMinutes:reviewDays*minutes,estimatedMinutes:estimate,unitEstimatedMinutes:unitEstimate,recommendedDailyMinutes:recommended,feasible:feasible,warnings:warnings,planningNote:'زمان‌های لازم برآورد برنامه‌ریزی هستند؛ تخصیص مبحث به یک روز به معنی مطالعه‌شدن یا تسلط بر آن نیست.',days:days,unassignedUnitIds:[],timeZone:zone,scopeUnitIds:units.map(function(unit){return unit.id;}),objectives:allObjectives};
 }
 global.IntMedClassroomPlan={compute:compute,parseDay:parseDay,addDays:addDays,daysBetween:daysBetween};
})(window);
