(function(global){
 'use strict';
 var ZONE='Asia/Tehran',MINUTE=60000,encoder=new TextEncoder();
 var formatter=new Intl.DateTimeFormat('en-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 function fail(code,message){var error=new Error(message);error.code=code;throw error;}
 function record(value){
  if(!value||typeof value!=='object'||Array.isArray(value))fail('invalid_plan','برنامه تقویم معتبر نیست.');
  Object.getOwnPropertyNames(value).forEach(function(key){var d=Object.getOwnPropertyDescriptor(value,key);if(['__proto__','prototype','constructor'].includes(key)||d.get||d.set)fail('invalid_plan','برنامه تقویم دارای مقدار نامعتبر است.');});return value;
 }
 function own(object,key,fallback){return Object.prototype.hasOwnProperty.call(object,key)?object[key]:fallback;}
 function string(value,max,code){if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))fail(code||'invalid_text','متن برنامه تقویم معتبر نیست.');return value;}
 function civilDate(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))fail('invalid_date','تاریخ برنامه تقویم معتبر نیست.');
  var parts=value.split('-').map(Number),d=new Date(0);d.setUTCFullYear(parts[0],parts[1]-1,parts[2]);d.setUTCHours(0,0,0,0);
  if(parts[0]<1||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)fail('invalid_date','تاریخ برنامه تقویم معتبر نیست.');return parts;
 }
 function utc(parts,hour,minute,second){var d=new Date(0);d.setUTCFullYear(parts[0],parts[1]-1,parts[2]);d.setUTCHours(hour,minute,second||0,0);return d.getTime();}
 function represented(value){var p={};formatter.formatToParts(new Date(value)).forEach(function(part){if(part.type!=='literal')p[part.type]=Number(part.value);});return utc([p.year,p.month,p.day],p.hour,p.minute,p.second);}
 function zoned(date,time){
  var parts=civilDate(date),match=typeof time==='string'&&time.match(/^([01]\d|2[0-3]):([0-5]\d)$/);if(!match)fail('invalid_time','ساعت شروع را به صورت ساعت و دقیقه انتخاب کنید.');
  var wanted=utc(parts,Number(match[1]),Number(match[2])),offsets=new Set(),matches=[];
  // Collect offsets on both sides of a possible historical Tehran DST change.
  // Validate the resulting civil time instead of normalizing a nonexistent hour.
  for(var hours=-36;hours<=36;hours+=6){var sample=wanted+hours*3600000;offsets.add(represented(sample)-sample);}
  offsets.forEach(function(offset){var candidate=wanted-offset;if(represented(candidate)===wanted)matches.push(candidate);});
  if(!matches.length)fail('nonexistent_local_time','این ساعت محلی در تاریخ انتخاب‌شده وجود ندارد؛ ساعت دیگری انتخاب کنید.');
  // A repeated historical hour uses its first occurrence consistently.
  return Math.min.apply(null,matches);
 }
 function compact(value){return new Date(value).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');}
 function hash(value){var h=0xcbf29ce484222325n;encoder.encode(value).forEach(function(byte){h^=BigInt(byte);h=BigInt.asUintN(64,h*0x100000001b3n);});return h.toString(16).padStart(16,'0');}
 function base(course){
  record(course);var id=string(own(course,'id'),200,'invalid_identity'),title=string(own(course,'title'),200),zone=own(course,'timeZone',ZONE);
  if(zone!==ZONE)fail('invalid_timezone','منطقه زمانی این برنامه باید تهران باشد.');
  var time=own(course,'startTime','09:00');if(typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))fail('invalid_time','ساعت شروع معتبر انتخاب کنید.');
  var exam=own(course,'examDate',null);if(exam!=null)civilDate(exam);
  var revision=own(course,'planRevision',0);if(!Number.isInteger(revision)||revision<0||revision>2147483647)fail('invalid_revision','نسخه برنامه تقویم معتبر نیست.');
  return {id:id,title:title,time:time,exam:exam,revision:revision};
 }
 function eventData(day,course){
  var c=base(course);record(day);var date=own(day,'date');civilDate(date);
  if(c.exam&&date>=c.exam)fail('exam_day','جلسه مطالعه باید پیش از روز آزمون باشد.');
  var id=string(own(day,'id',date),200,'invalid_identity'),title=string(own(day,'title'),300),minutes=own(day,'minutes',own(course,'dailyMinutes'));
  if(!Number.isInteger(minutes)||minutes<5||minutes>720)fail('invalid_minutes','مدت جلسه باید ۵ تا ۷۲۰ دقیقه باشد.');
  var start=zoned(date,own(day,'startTime',c.time)),end=start+minutes*MINUTE;
  if(new Date(start).getUTCFullYear()<1||new Date(end).getUTCFullYear()>9999)fail('invalid_date','تاریخ جلسه از محدوده تقویم خارج است.');
  var description='جلسه شخصی مطالعه در IntMed؛ مرور درس، الگوریتم‌ها، تمرین و تحلیل خطاها.\nمدت: '+minutes+' دقیقه؛ منطقه زمانی: تهران.\nhttps://drgerami-md.ir/intmed/';
  return {uid:'intmed-classroom-'+hash(JSON.stringify([c.id,id]))+'@intmed.local',title:c.title+' — '+title,description:description,start:compact(start),end:compact(end),startMs:start,endMs:end,minutes:minutes};
 }
 function googleUrl(day,course){var e=eventData(day,course),params=new URLSearchParams({action:'TEMPLATE',text:e.title,dates:e.start+'/'+e.end,ctz:ZONE,details:e.description});return 'https://calendar.google.com/calendar/render?'+params.toString();}
 function escaped(value){return value.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');}
 function fold(line){
  var lines=[],part='',bytes=0;Array.from(line).forEach(function(char){var length=encoder.encode(char).length;if(bytes+length>75){lines.push(part);part=' ';bytes=1;}part+=char;bytes+=length;});lines.push(part);return lines.join('\r\n');
 }
 function ics(course){
  var c=base(course),days=own(course,'days');if(!Array.isArray(days)||!days.length||days.length>366)fail('invalid_days','برنامه تقویم باید بین یک تا ۳۶۶ جلسه داشته باشد.');
  var events=days.map(function(day){return eventData(day,course);}),ids=new Set();events.forEach(function(e){if(ids.has(e.uid))fail('duplicate_event','شناسه جلسه در برنامه تقویم تکرار شده است.');ids.add(e.uid);});
  var updated=own(course,'updatedAt'),modified=typeof updated==='string'&&Number.isFinite(Date.parse(updated))?Date.parse(updated):Date.now(),stamp=compact(modified);
  var lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//IntMed//Classroom Personal Study//FA','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:'+escaped(c.title),'X-WR-TIMEZONE:'+ZONE];
  events.forEach(function(e){lines.push('BEGIN:VEVENT','UID:'+e.uid,'DTSTAMP:'+stamp,'LAST-MODIFIED:'+stamp,'SEQUENCE:'+c.revision,'DTSTART:'+e.start,'DTEND:'+e.end,'SUMMARY:'+escaped(e.title),'DESCRIPTION:'+escaped(e.description),'URL:https://drgerami-md.ir/intmed/','STATUS:CONFIRMED','TRANSP:OPAQUE','END:VEVENT');});
  lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
 }
 function download(course){
  var data=ics(course),doc=global.document,urlApi=global.URL;if(!doc||!urlApi||!urlApi.createObjectURL||!urlApi.revokeObjectURL)fail('download_unavailable','دریافت فایل تقویم در این مرورگر در دسترس نیست.');
  var filename='intmed-classroom-'+hash(base(course).id)+'.ics',url=urlApi.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'})),link=doc.createElement('a'),clicked=false;
  link.href=url;link.download=filename;link.rel='noopener';
  try{doc.body.appendChild(link);link.click();clicked=true;}finally{link.remove();if(clicked)global.setTimeout(function(){urlApi.revokeObjectURL(url);},1000);else urlApi.revokeObjectURL(url);}
  return {filename:filename,events:course.days.length};
 }
 global.IntMedClassroomCalendar={googleUrl:googleUrl,ics:ics,download:download,eventData:eventData};
})(window);
