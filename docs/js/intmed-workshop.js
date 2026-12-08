(function(global){
 'use strict';
 // Private records are resolved only from the caller's current account bucket.
 // No persistence or module-level cache may retain a previous account's content.
 var fields=['lesson','mcq','flashcards','tables','images','kfPmp','ventSim'];
 function list(value){return Array.isArray(value)?value:[];}
 function text(value){return typeof value==='string'?value:'';}
 function own(value,key){return value&&Object.prototype.hasOwnProperty.call(value,key)?value[key]:undefined;}
 function copy(value){return value==null?value:JSON.parse(JSON.stringify(value));}
 function id(value){return typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_:-]{0,199}$/.test(value)&&!['__proto__','prototype','constructor'].includes(value);}
 function englishText(value){return typeof value==='string'&&value.trim()&&!/[\u0600-\u06ff]/.test(value);}
 function translated(rows,key){return list(rows).find(function(row){return row&&row.id===key;});}
 function privateImageUrl(value){
  if(typeof value!=='string'||value.length>1398160)return '';
  var match=/^data:image\/(png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);if(!match)return '';
  var encoded=match[2],padding=encoded.endsWith('==')?2:encoded.endsWith('=')?1:0;
  if(encoded.length%4||encoded.length*3/4-padding>1048576)return '';
  var alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',bytes=[],bits=0,buffer=0;
  for(var i=0;i<Math.min(encoded.length,44);i++){var n=alphabet.indexOf(encoded[i]);if(n<0)break;buffer=(buffer<<6)|n;bits+=6;if(bits>=8){bits-=8;bytes.push((buffer>>bits)&255);}}
  if(bytes.slice(0,8).join(',')!=='137,80,78,71,13,10,26,10'||bytes.slice(12,16).join(',')!=='73,72,68,82')return '';
  var width=bytes[16]*16777216+bytes[17]*65536+bytes[18]*256+bytes[19],height=bytes[20]*16777216+bytes[21]*65536+bytes[22]*256+bytes[23];
  return width&&height&&width<=8192&&height<=8192&&width*height<=16777216?value:'';
 }
 function linkedSessions(topicId,state){
  if(!id(topicId))return [];
  var record=own(state,'workshop:topic:'+topicId);if(!record||record.topicId!==topicId)return [];
  var seen=new Set();
  return list(record.sessionKeys).filter(function(key){if(typeof key!=='string'||seen.has(key))return false;seen.add(key);return true;}).map(function(key){
   var session=own(state,key);if(!session||!id(session.id)||!id(session.courseId)||key!=='classroom:session:'+session.courseId+':'+session.id)return null;
   var course=own(state,'classroom:course:'+session.courseId);
   if(!course||course.id!==session.courseId||course.kind!=='reference'||course.contentHome!=='workshop')return null;
   var day=list(course.days).find(function(row){return row&&(row.sessionId||row.id)===session.id&&list(row.topicIds).includes(topicId);});
   return day?{key:key,session:session}:null;
  }).filter(Boolean);
 }
 function applySessionDisplay(sessionKey,raw,state){
  if(!raw||sessionKey!=='classroom:session:'+raw.courseId+':'+raw.id)return copy(raw);
  var override=own(state,'classroom:display:'+raw.courseId+':'+raw.id);
  Object.keys(state||{}).some(function(key){
   if(!key.startsWith('workshop:topic:'))return false;
   var record=own(state,key),topicId=key.slice('workshop:topic:'.length);
   if(!record||record.topicId!==topicId||!linkedSessions(topicId,state).some(function(link){return link.key===sessionKey;}))return false;
   var candidate=own(record.sessionOverrides,sessionKey);if(candidate){override=candidate;return true;}return false;
  });
  if(!override||typeof override!=='object')return copy(raw);
  var view=copy(raw);
  ['review','algorithms','updates','flashcards','tables'].forEach(function(field){if(Array.isArray(override[field]))view[field]=copy(override[field]);});
  if(Array.isArray(override.mcq))view.mcq=override.mcq.filter(function(q){
   if(!validQuestion(q))return false;
   var old=list(raw.mcq).find(function(value){return value&&value.id===q.id;});
   return !old||q.correctIndex===old.correctIndex&&q.options.length===old.options.length;
  }).map(copy);
  // Display revisions may update captions, but cannot substitute figure bytes or ownership bindings.
  if(Array.isArray(override.figures))view.figures=list(raw.figures).filter(function(figure){return figure&&typeof figure==='object';}).map(function(figure){
   var replacement=translated(override.figures,figure.id),next=copy(figure);if(replacement)['title','alt','caption','attribution'].forEach(function(field){if(typeof replacement[field]==='string')next[field]=replacement[field];});return next;
  });
  var en=override.i18n&&override.i18n.en;if(en&&typeof en==='object'){
   view.i18n=view.i18n||{};view.i18n.en=view.i18n.en||{};
   ['review','algorithms','updates','flashcards','tables','mcq','figures'].forEach(function(field){if(Array.isArray(en[field]))view.i18n.en[field]=copy(en[field]);});
  }
  return view;
 }
 function selected(raw,en,english){return raw&&typeof raw==='object'?(english?translated(en,raw.id):raw):null;}
 function validQuestion(q){return q&&id(q.id)&&typeof q.stem==='string'&&Array.isArray(q.options)&&q.options.length>=2&&q.options.length<=5&&q.options.every(function(value){return typeof value==='string';})&&Number.isInteger(q.correctIndex)&&q.correctIndex>=0&&q.correctIndex<q.options.length;}
 function paragraphs(row){return list(row&&row.paragraphs).map(function(value){return typeof value==='string'?value:text(value&&value.text);});}
 function markdown(columns,rows){return '| '+columns.join(' | ')+' |\n| '+columns.map(function(){return '---';}).join(' | ')+' |\n'+rows.map(function(row){return '| '+row.join(' | ')+' |';}).join('\n');}
 function prepared(topicId,state,language){
  var links=linkedSessions(topicId,state);if(!links.length)return null;
  var english=language==='en',result={};fields.forEach(function(field){result[field]=[];});
  var seen={};fields.forEach(function(field){seen[field]=new Set();});
  function add(field,row){if(!row||!id(row.id)||seen[field].has(row.id))return;seen[field].add(row.id);result[field].push(row);}
  links.forEach(function(link){
   var raw=applySessionDisplay(link.key,link.session,state),en=raw.i18n&&raw.i18n.en||{},prefix='workshop:'+raw.id+':';
   list(raw.review).forEach(function(section){
    var view=selected(section,en.review,english);if(!view)return;
    var lines=paragraphs(view);if(!lines.length||english&&(!englishText(view.heading)||lines.some(function(p){return !englishText(p);})))return;
    add('lesson',{id:prefix+section.id,heading:text(view.heading),paragraphs:lines.map(function(value,index){return {id:list(section.paragraphIds)[index]||list(section.paragraphs)[index]&&list(section.paragraphs)[index].id||section.id+'-p'+(index+1),text:value};})});
   });
   list(raw.algorithms).forEach(function(algorithm){
    var view=selected(algorithm,en.algorithms,english);if(!view)return;
    var steps=list(view.steps).map(function(step){return typeof step==='string'?step:text(step&&step.text);});if(!steps.length||steps.some(function(p){return !p.trim();})||english&&(!englishText(view.title)||steps.some(function(p){return !englishText(p);})))return;
    // Worked examples remain teaching material; they are not silently promoted to scored KF/PMP tests.
    add('lesson',{id:prefix+algorithm.id,heading:text(view.title),paragraphs:steps.map(function(value,index){return {id:list(algorithm.steps)[index]&&list(algorithm.steps)[index].id||algorithm.id+'-step'+(index+1),text:(index+1)+'. '+value};})});
   });
   list(raw.updates).forEach(function(update){
    var view=selected(update,en.updates,english);if(!view||!text(view.text)||english&&(!englishText(view.title)||!englishText(view.text)))return;
    add('lesson',{id:prefix+update.id,heading:text(view.title),paragraphs:[{id:update.id+'-text',text:view.text}]});
   });
   list(raw.mcq).forEach(function(question){
    if(!validQuestion(question))return;var view=selected(question,en.mcq,english);if(!view)return;
    if(english&&(view.correctIndex!==undefined&&view.correctIndex!==question.correctIndex||list(view.options).length!==question.options.length||![view.stem].concat(view.options||[],view.explanation||'',view.optionExplanations||[]).every(englishText)))return;
    add('mcq',{id:question.id,stem:text(view.stem),options:list(view.options).slice(),correctIndex:question.correctIndex,explanation:text(view.explanation),optionExplanations:list(view.optionExplanations).map(text),contentSignature:JSON.stringify({stem:question.stem,options:question.options,correctIndex:question.correctIndex})});
   });
   list(raw.flashcards).forEach(function(card){
    var view=selected(card,en.flashcards,english);if(!view||english&&(!englishText(view.front)||!englishText(view.back)))return;
    if(text(view.front)&&text(view.back))add('flashcards',{id:card.id,front:view.front,back:view.back});
   });
   list(raw.tables).forEach(function(table){
    var view=selected(table,en.tables,english);if(!view)return;
    var columns=list(view.columns).map(text),rows=list(view.rows).map(function(row){return list(row).map(text);}),md=columns.length?markdown(columns,rows):text(view.markdown);
    if(!md||english&&(!englishText(view.title)||!englishText(md)))return;
    add('tables',{id:table.id,title:text(view.title),markdown:md});
   });
   list(raw.figures).forEach(function(figure){
    var view=selected(figure,en.figures,english);if(!view)return;var url=privateImageUrl(figure.imageDataUrl);if(!url)return;
    if(english&&![view.title,view.caption,view.alt].every(englishText))return;
    // Keep legally required attribution when provided separately; intake/audit credit stays in private source metadata.
    var credit=text(view.attribution||figure.attribution);
    if(english&&credit&&!englishText(credit))credit='';
    add('images',{id:figure.id,sourceUrl:url,caption:text(view.title),note:text(view.caption),alt:text(view.alt),credit:credit,private:true});
   });
  });
  result.workshop={sessionKeys:links.map(function(link){return link.key;}),reviewStatus:links.every(function(link){return link.session.reviewStatus==='reviewed';})?'reviewed':'draft',language:english?'en':'fa',providedTypes:fields.filter(function(field){return result[field].length;}),missingTypes:fields.filter(function(field){return !result[field].length;})};
  return result;
 }
 function resolve(topicId,baseDoc,state,language,options){
  var base=copy(baseDoc||{});if(options&&options.legacy)return base;
  var current=prepared(topicId,state,language);if(!current)return base;
  var archived=fields.some(function(field){return list(base[field]).length;});
  fields.forEach(function(field){base[field]=current[field];});
  // Source provenance remains in the immutable private sessions, not the reading surface.
  base.sources=[];base.workshop=Object.assign({},current.workshop,{hasArchive:archived});
  return base;
 }
 global.IntMedWorkshop={resolve:resolve,prepared:prepared,applySessionDisplay:applySessionDisplay,linkedSessions:function(topicId,state){return linkedSessions(topicId,state).map(function(link){return {key:link.key,session:copy(link.session)};});},privateImageUrl:privateImageUrl};
})(typeof window==='undefined'?globalThis:window);
