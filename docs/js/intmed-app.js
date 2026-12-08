(function(){
  "use strict";

  function language(){return window.IntMedI18n?window.IntMedI18n.language():document.documentElement.lang==='en'?'en':'fa';}
  function tr(value){return window.IntMedI18n?window.IntMedI18n.t(value):value;}
  var languageLoading=null;
  function loadLanguage(){
    if(window.IntMedI18n)return Promise.resolve(window.IntMedI18n);
    if(languageLoading)return languageLoading;
    var source=document.getElementById('languageAssets').content.querySelector('link').getAttribute('href');
    languageLoading=classroomAsset('script',source,'language').then(function(){return window.IntMedI18n;}).finally(function(){languageLoading=null;});return languageLoading;
  }
  function languageButtons(){['languageToggleButton','loginLanguageToggle'].forEach(function(id){var button=document.getElementById(id);if(button){button.textContent=language()==='en'?'FA':'EN';button.setAttribute('aria-label',language()==='en'?'Switch to Persian':'Switch to English');button.title=button.getAttribute('aria-label');}});}
  ['languageToggleButton','loginLanguageToggle'].forEach(function(id){var button=document.getElementById(id);if(button)button.addEventListener('click',function(){button.disabled=true;loadLanguage().then(function(engine){engine.setLanguage(engine.language()==='en'?'fa':'en');languageButtons();}).catch(function(){button.title='Language loading failed. Please retry.';}).finally(function(){button.disabled=false;});});});
  window.addEventListener('intmed-languagechange',function(){languageButtons();updateHeaderClock();if(window.IntMedDashboard)renderStudyDashboard();refreshWorkshopViews();});
  loadLanguage().then(function(){languageButtons();updateHeaderClock();if(window.IntMedDashboard)renderStudyDashboard();}).catch(function(){});

  function faDigits(n){
    if(language()==='en')return String(n);
    var map=['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
    return String(n).replace(/[0-9]/g,function(d){ return map[d]; });
  }

  // ---------------------------------------------------------------
  // Small header clock — Persian (Jalali) date/day + time, via Intl's
  // built-in persian calendar (no hand-rolled Gregorian->Jalali math).
  // Kept deliberately small/muted so it doesn't compete with the brand.
  // ---------------------------------------------------------------
  function updateHeaderClock(){
    var el = document.getElementById("headerClock");
    if(!el) return;
    try{
      var now = new Date();
      if(language()==='en'){el.textContent=new Intl.DateTimeFormat('en-GB',{weekday:'long',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tehran'}).format(now)+' · Tehran';return;}
      var weekday = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {weekday:"long",timeZone:"Asia/Tehran"}).format(now);
      var dateStr = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {year:"numeric", month:"long", day:"numeric",timeZone:"Asia/Tehran"}).format(now);
      var timeStr = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {hour:"2-digit", minute:"2-digit",timeZone:"Asia/Tehran"}).format(now);
      el.textContent = weekday + "، " + dateStr + " — ساعت " + timeStr;
    }catch(e){}
  }
  updateHeaderClock();
  setInterval(updateHeaderClock, 30000);

  // ---------------------------------------------------------------
  // Logged-in user — set by the login-gate IIFE above via localStorage.
  // Namespaces this person's own phase-checklist/notes/highlights inside
  // the shared GitHub state.json (see STATE.users below) so two people
  // using this same site never see or overwrite each other's data.
  // ---------------------------------------------------------------
  var USER_NAMES = { amir: "دکتر گرامی", arash: "آرش", alisalehi: "علی صالحی" };
  var CURRENT_USER_ID = (function(){
    if(window.IntMedBackend && window.IntMedBackend.isConfigured()){
      var session=window.IntMedBackend.session();return session && session.user ? session.user.id : "unauthenticated";
    }
    try{ return sessionStorage.getItem("bp_user_id") || localStorage.getItem("bp_user_id") || "amir"; }catch(e){ return "amir"; }
  })();
  (function(){
    var el = document.getElementById("userLabel");
    if(el) el.textContent = USER_NAMES[CURRENT_USER_ID] || CURRENT_USER_ID;
  })();
  document.getElementById("logoutBtn").addEventListener("click", function(){
    var finish = function(){
      try{[localStorage,sessionStorage].forEach(function(store){store.removeItem("bp_authed");store.removeItem("bp_user_id");store.removeItem("intmed_session_started");store.removeItem("intmed_last_activity");});}catch(e){}
      location.reload();
    };
    if(window.IntMedBackend && window.IntMedBackend.isConfigured()){
      var button=this;button.disabled=true;
      waitForPendingWrites().then(function(){return window.IntMedBackend.signOut();}).then(finish).catch(function(error){button.disabled=false;if(confirm(error.message+" با خروج ممکن است تغییرات ذخیره‌نشده از دست برود. باز هم خارج شوید؟"))window.IntMedBackend.signOut().then(finish,finish);});
    }else finish();
  });

  // ---------------------------------------------------------------
  // CONTENT — phases (static; only interactive state lives in db)
  // ---------------------------------------------------------------
  var PHASES = [
    { id:"p0", color:"#5b6472", badge:"فاز ۰", title:"تشخیص دقیق، قبل از شروع مطالعه", when:"هفتهٔ اول",
      goal:"هدف: به‌جای حدس زدن نقطه ضعف، از روی برگهٔ امتحان واقعی تصمیم بگیر. بدون این فاز، بقیهٔ برنامه حدسی می‌مونه.",
      items:[
        {id:"p0-1", text:"مرور کارنامهٔ آزمون ارتقای اخیر و لیست کردن سؤال‌های غلط بر اساس مبحث"},
        {id:"p0-2", text:"برای هر غلط، نوع خطا رو مشخص کن: دانشی / بددقتی در خواندن سؤال / فشار زمان / حدس اشتباه"},
        {id:"p0-3", text:"تاریخ دقیق دورهٔ بعدی آزمون دانشنامهٔ تخصصی داخلی رو از منبع رسمی تأیید کن و ماه‌های واقعی باقی‌مانده رو بشمار"},
        {id:"p0-4", text:"۳ مبحث پراشتباه رو ثبت کن و در بخش «نقشه دانش» پایین صفحه وضعیتشون رو «ضعیف» بزن"}
      ]
    },
    { id:"p1", color:"#1d6fbd", badge:"فاز ۱", title:"ساخت عادت تست‌زنیِ closed-book", when:"ماه ۱ تا ۳",
      goal:"هدف: از همین اول عادت کن بدون تقلب کوچیک بالینی (بدون آپتودیت، بدون چک کردن دوز) جواب بدی — سر جلسهٔ بورد این ابزارها رو نداری.",
      items:[
        {id:"p1-1", text:"برای هر مبحث ضعیف فاز ۰: فقط جدول‌ها و الگوریتم‌های کلیدی هاریسون رو مرور کن — تماشای ویدیوی کامل فقط اگه مبحث واقعاً ناآشناست"},
        {id:"p1-2", text:"هفته‌ای حداقل یک ست ۵۰ سؤالی تایم‌دار از تست‌های ۵ سال اخیر ارتقا/بورد — کاملاً closed-book"},
        {id:"p1-3", text:"بعد از هر ست، تک‌تک گزینه‌های غلط رو تحلیل کن، نه فقط جواب درست"},
        {id:"p1-4", text:"برای هر نکتهٔ دام‌دار، فلش‌کارت active recall بساز به‌جای خلاصه‌نویسی دستی"},
        {id:"p1-5", text:"جدول داروهای خوراکی دیابت رو از حفظ، بدون نگاه کردن، روی کاغذ بازسازی کن — تکرار تا بدون خطا"},
        {id:"p1-6", text:"الگوریتم تاکی‌کاردی QRS باریک/پهن و پروتکل فئوکروموسیتوم رو closed-book روی کاغذ بازسازی کن"}
      ]
    },
    { id:"p2", color:"#7a3fc4", badge:"فاز ۲", title:"افزایش حجم تست + پوشش بقیهٔ دروس", when:"ماه ۴ تا ۷",
      goal:"هدف: یک چک واقعی بگیر که نمره داره بالا میره یا نه. اگه بعد این حجم پیشرفت نبود، فرض «فقط مشکل تکنیکه» رو کنار بذار.",
      items:[
        {id:"p2-1", text:"حجم تست تایم‌دار رو به ۲ تا ۳ ست در هفته برسون"},
        {id:"p2-2", text:"هفته‌ای دو بار شبیه‌سازی کیس KFP/PMP — مرحله‌به‌مرحله: اقدام فوری → تست تشخیصی → درمان قطعی"},
        {id:"p2-3", text:"روماتولوژی، هماتولوژی/آنکولوژی و عفونی رو با همون روش دو-قدمی پوشش بده"},
        {id:"p2-4", text:"نمرهٔ هر ست تایم‌دار رو ثبت کن"},
        {id:"p2-5", text:"بعد از ۴ هفته: روند نمرات رو چک کن — اگه واضح بالا نرفته، این علامت خطره"},
        {id:"p2-6", text:"سناریوی آدرنال اینسیدنتالوما و کوشینگ رو closed-book و الگوریتمی حل کن"}
      ]
    },
    { id:"p3", color:"#c4711f", badge:"فاز ۳", title:"شبیه‌سازی کامل شرایط آزمون", when:"ماه ۸ تا ۱۰",
      goal:"هدف: از تمرین قطعه‌قطعه به تحمل کامل ۱۵۰ سؤال زیر فشار زمان واقعی برس.",
      items:[
        {id:"p3-1", text:"هر ۲ هفته یک آزمون جامع کامل (۱۵۰ سؤال، زمان واقعی، بدون وقفه، بدون گوشی)"},
        {id:"p3-2", text:"بعد از هر آزمون جامع، فقط روی غلط‌ها تمرکز کن نه مرور کامل"},
        {id:"p3-3", text:"مرور کامل فلش‌کارت‌ها با spaced repetition"},
        {id:"p3-4", text:"۳ مبحث ضعیفی که هنوز پیشرفت نکردن رو جداگانه و فشرده مرور کن"},
        {id:"p3-5", text:"حداقل یک بار شبیه‌سازی آزمون شفاهی/OSCE با هم‌گروه یا با کلود"}
      ]
    },
    { id:"p4", color:"#1c8a5a", badge:"فاز ۴", title:"مرور نهایی، بدون مطلب جدید", when:"۲ تا ۴ هفتهٔ آخر",
      goal:"هدف: تثبیت، نه یادگیری. شروع مبحث جدید در این بازه معمولاً نمره رو پایین میاره نه بالا.",
      items:[
        {id:"p4-1", text:"فقط مرور فلش‌کارت‌ها و جداول کلیدی — هیچ مبحث جدیدی شروع نکن"},
        {id:"p4-2", text:"یک آزمون جامع کامل در شرایط تا حد امکان شبیه روز واقعی"},
        {id:"p4-3", text:"مرور نهایی ۳ مبحث ضعیف اصلی"},
        {id:"p4-4", text:"خواب کافی در هفتهٔ آخر — بی‌خوابی شب امتحان جبران‌کنندهٔ هیچ مروری نیست"}
      ]
    }
  ];

  // ---------------------------------------------------------------
  // CONTENT — knowledge map, grouped by Harrison's table of contents
  // ---------------------------------------------------------------
  var TOPICS = []; // loaded from content/taxonomy.json

  var STATUS_ORDER = ["نامشخص","ضعیف","متوسط","خوب"];
  var LEARN_TYPES = [
    {key:"lesson", label:"درسنامه"},
    {key:"flashcards", label:"فلش کارت نکات"},
    {key:"mcq", label:"آزمون ۴ گزینه‌ای"},
    {key:"kfPmp", label:"KF & PMP"},
    {key:"ventSim", label:"شبیه‌سازی ونتیلاتور", onlyFor:["crit-vent"]},
    {key:"images", label:"تصاویر مهم"},
    {key:"tables", label:"جداول مهم"},
    {key:"highlights", label:"هایلایت‌های من", personal:true},
    {key:"notes", label:"یادداشت‌های شخصی من", personal:true}
  ];
  var contentMap = {}; // Public payloads only: never cache an owner's private overlay here.
  var workshopArchive = Object.create(null),workshopOwner = null;
  function effectiveTopicContent(topicId){
    if(workshopOwner!==CURRENT_USER_ID){workshopArchive=Object.create(null);workshopOwner=CURRENT_USER_ID;}
    var base=contentMap[topicId]||{},adapter=window.IntMedWorkshop;
    if(!stateLoaded||!CURRENT_USER_ID||!adapter||workshopArchive[topicId])return base;
    return adapter.resolve(topicId,base,myBucket().itemState||{},language());
  }
  function refreshWorkshopViews(){
    if(typeof topicEls==='undefined'||!topicEls)return;
    refreshPrivateTopicReferences();
    (allTopicIds||[]).forEach(function(id){if(!stateLoaded||!CURRENT_USER_ID||!myBucket().itemState['workshop:topic:'+id])return;updateLearnCounts(id);updateContentBadge(id);var topic=topicEls[id];if(topic&&topic.openType)renderLearnPanel(id,topic.openType);});
  }
  var contentManifest = {topics:{}};
  var educationSearchIndex = {topics:{}};
  var educationSearchPromise = null;
  var topicLoadPromises = {};

  // ---------------------------------------------------------------
  // DOM refs collected while building (built once, updated in place)
  // ---------------------------------------------------------------
  var phaseItemEls = {};   // id -> {row, cb, note, phaseId}
  var topicEls = {};       // id -> {listBtn, detailEl, pill, note, catId}
  var openTopicDetailId = null;
  var allItemIds = [];
  var allTopicIds = [];

  var phasesRoot = document.getElementById("phasesRoot");
  PHASES.forEach(function(phase, pIdx){
    var el = document.createElement("div");
    el.className = "phase" + (pIdx === 0 ? " open" : "");
    el.style.setProperty("--phase-color", phase.color);

    var head = document.createElement("div");
    head.className = "phase-head";
    head.innerHTML =
      '<div class="phase-head-left"><span class="phase-badge">'+phase.badge+'</span>'+
      '<div class="phase-titles"><h3>'+phase.title+'</h3><div class="when">'+phase.when+'</div></div></div>'+
      '<div class="phase-right"><span class="phase-count num" data-count="'+phase.id+'"></span><span class="chev">▾</span></div>';
    head.addEventListener("click", function(){ el.classList.toggle("open"); });
    el.appendChild(head);

    var body = document.createElement("div");
    body.className = "phase-body";
    var inner = document.createElement("div");
    inner.className = "phase-inner";
    var goal = document.createElement("p");
    goal.className = "goal";
    goal.textContent = phase.goal;
    inner.appendChild(goal);

    phase.items.forEach(function(item){
      var row = document.createElement("div");
      row.className = "item";
      var top = document.createElement("div");
      top.className = "item-row";
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.id = item.id;
      var label = document.createElement("label");
      label.setAttribute("for", item.id);
      label.textContent = item.text;
      top.appendChild(cb);
      top.appendChild(label);
      row.appendChild(top);
      var note = document.createElement("textarea");
      note.className = "note";
      note.placeholder = "یادداشت: اینجا کجا گیر کردی یا چی رو اشتباه فهمیدی؟";
      row.appendChild(note);
      inner.appendChild(row);

      phaseItemEls[item.id] = {row:row, cb:cb, note:note, phaseId:phase.id};
      allItemIds.push(item.id);

      cb.addEventListener("change", function(){
        writeItemState(item.id, {checked:cb.checked, note: note.value});
      });
      note.addEventListener("input", function(){
        scheduleNoteWrite(item.id, function(){
          writeItemState(item.id, {checked:cb.checked, note: note.value});
        });
      });
    });

    body.appendChild(inner);
    el.appendChild(body);
    phasesRoot.appendChild(el);
  });

  var HEART_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
  function isFavorite(bucket,id){return !!(bucket.itemState && bucket.itemState["favorite:"+id] && bucket.itemState["favorite:"+id].favorite===true);}
  function goToTopic(id){
    if(window.IntMedDashboard)window.IntMedDashboard.stop();
    var topic=topicEls[id];if(!topic)return;
    setTab("education");
    if(openTopicDetailId && topicEls[openTopicDetailId]){
      topicEls[openTopicDetailId].itemEl.classList.remove("open");
      topicEls[openTopicDetailId].opener.setAttribute("aria-expanded","false");
    }
    var category=topic.itemEl.closest(".topic-cat");if(category)category.classList.add("open");
    topic.itemEl.classList.add("open");topic.opener.setAttribute("aria-expanded","true");openTopicDetailId=id;
    // Keep the topic below the floating header, including on small screens.
    requestAnimationFrame(function(){
      topic.itemEl.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
      topic.opener.focus({preventScroll:true});
    });
  }
  function openAnnotation(topicId,highlightId){
    goToTopic(topicId);var topic=topicEls[topicId];if(!topic)return Promise.resolve();
    if(!highlightId){requestAnimationFrame(function(){topic.note.focus();topic.note.scrollIntoView({block:"center",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});});return Promise.resolve();}
    var highlight=getHighlights(topicId).find(function(h){return h.id===highlightId;});if(!highlight)return Promise.resolve();
    var loc=String(highlight.loc||""),type=loc.indexOf("lesson:")===0?"lesson":loc.indexOf("fc")===0?"flashcards":loc.indexOf("mcq:")===0?"mcq":loc.indexOf("kf:")===0?"kfPmp":loc.indexOf("table:")===0?"tables":"highlights";
    return (type==="highlights"?Promise.resolve():ensureTopicLoaded(topicId,type)).then(function(){
      if(openTopicDetailId!==topicId)return;
      Object.keys(topic.learnBtns).forEach(function(key){topic.learnBtns[key].classList.toggle("active",key===type);});
      topic.openType=type;topic.learnPanel.classList.add("open");renderLearnPanel(topicId,type);
      var target=Array.from(topic.learnPanel.querySelectorAll("[data-hl-loc]")).find(function(el){return el.dataset.hlLoc===highlight.loc||(el.dataset.hlAliases||"").split("|").includes(highlight.loc);});
      if(target){var hidden=target.closest(".fc-back,.mcq-explain,.kfp-answer");if(hidden){hidden.classList.add("show");if(hidden.classList.contains("fc-back")){hidden.style.display="block";var reveal=hidden.parentElement.querySelector(".fc-reveal");if(reveal)reveal.textContent="مخفی کردن";}}target=Array.from(target.querySelectorAll("mark[data-hl-id]")).find(function(mark){return mark.dataset.hlId===highlightId;})||target;}
      else target=topic.learnPanel;
      target.classList.add("annotation-destination");target.tabIndex=-1;
      requestAnimationFrame(function(){target.scrollIntoView({block:"center",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});target.focus({preventScroll:true});});
      setTimeout(function(){target.classList.remove("annotation-destination");},5000);
      if(window.IntMedDashboard&&type!=="highlights")window.IntMedDashboard.open(topicId,type);
    });
  }
  function renderFavorites(){
    var bucket=myBucket(),favorites=allTopicIds.filter(function(id){return isFavorite(bucket,id);});
    allTopicIds.forEach(function(id){
      var t=topicEls[id],liked=isFavorite(bucket,id);if(!t || !t.favorite)return;
      t.favorite.disabled=usesPrivateBackend() && !stateLoaded;
      t.favorite.classList.toggle("liked",liked);t.favorite.setAttribute("aria-pressed",String(liked));
      t.favorite.setAttribute("aria-label",(liked?"حذف «":"افزودن «")+t.label+"» "+(liked?"از":"به")+" علاقه‌مندی‌ها");
      t.favorite.title=liked?"حذف از علاقه‌مندی‌ها":"افزودن به علاقه‌مندی‌ها";
    });
    var count=document.getElementById("favoriteCount");if(count)count.textContent=faDigits(favorites.length);
    ["dashboardFavorites","profileFavorites"].forEach(function(containerId){
      var container=document.getElementById(containerId);if(!container)return;
      container.replaceChildren();
      if(!favorites.length){var empty=document.createElement("p");empty.className="favorites-empty";empty.textContent="با لمس قلب کنار هر مبحث، آن را به این فهرست اضافه کنید.";container.appendChild(empty);return;}
      favorites.forEach(function(id){var button=document.createElement("button");button.type="button";button.className="favorite-shortcut";button.dataset.favoriteTopic=id;
        var icon=document.createElement("span");icon.innerHTML=HEART_ICON;button.appendChild(icon);
        button.appendChild(document.createTextNode(topicEls[id].label));button.addEventListener("click",function(){goToTopic(id);});
        var entry=document.createElement("div");entry.className="favorite-entry";entry.appendChild(button);
        var remove=document.createElement("button");remove.type="button";remove.className="favorite-remove";remove.dataset.removeFavorite=id;remove.textContent="×";remove.title="حذف از علاقه‌مندی‌ها";remove.setAttribute("aria-label","حذف «"+topicEls[id].label+"» از علاقه‌مندی‌ها");
        remove.disabled=usesPrivateBackend()&&!stateLoaded;remove.addEventListener("click",function(){if(usesPrivateBackend()&&!stateLoaded)return;myBucket().itemState["favorite:"+id]={favorite:false};scheduleFlush(400);renderFavorites();renderStudyDashboard();var next=container.querySelector("[data-remove-favorite]");if(next)next.focus();else document.getElementById("favoritesCard").focus();});entry.appendChild(remove);container.appendChild(entry);
      });
    });
    renderFavoriteStats();
  }
  function renderFavoriteStats(){
    var root=document.getElementById("adminFavoriteStats");if(!root)return;
    root.replaceChildren();
    if(myBucket().backendRole!=="admin")return;
    var counts={},users=0,total=0;
    Object.keys(STATE.users||{}).forEach(function(uid){var voted=false;allTopicIds.forEach(function(id){
      if(isFavorite(STATE.users[uid],id)){counts[id]=(counts[id]||0)+1;total++;voted=true;}
    });if(voted)users++;});
    var ids=Object.keys(counts).sort(function(a,b){return counts[b]-counts[a]||topicEls[a].label.localeCompare(topicEls[b].label,"fa");});
    var summary=document.getElementById("favoriteStatsSummary");
    if(summary)summary.textContent=faDigits(total)+" لایک · "+faDigits(users)+" کاربر · "+faDigits(ids.length)+" مبحث";
    if(!ids.length){root.textContent="هنوز مبحثی لایک نشده است.";return;}
    ids.forEach(function(id,index){
      var row=document.createElement("button");row.type="button";row.className="favorite-rank";row.dataset.rankedTopic=id;row.style.setProperty("--rank-width",(counts[id]/counts[ids[0]]*100)+"%");
      var name=document.createElement("span");name.textContent=faDigits(index+1)+". "+topicEls[id].label;
      var count=document.createElement("b");count.textContent=faDigits(counts[id])+" لایک";
      row.appendChild(name);row.appendChild(count);row.addEventListener("click",function(){goToTopic(id);});root.appendChild(row);
    });
  }
  var statsRefresh=document.getElementById("refreshFavoriteStats");
  if(statsRefresh)statsRefresh.addEventListener("click",function(){
    statsRefresh.disabled=true;var status=document.getElementById("favoriteStatsStatus");status.textContent="در حال دریافت آخرین آمار…";
    waitForPendingWrites().then(function(){return connectGithub({skipLoginEvent:true});}).then(function(updated){
      status.textContent=updated?"آمار به‌روزرسانی شد.":"دریافت آمار ناموفق بود؛ دوباره تلاش کنید.";
    }).catch(function(){status.textContent="دریافت آمار ناموفق بود؛ اتصال را بررسی کنید.";}).finally(function(){statsRefresh.disabled=false;});
  });

  function buildTopicsUI(){
    var topicsRoot = document.getElementById("topicsRoot");
    topicsRoot.innerHTML = "";
    topicEls = {};
    allTopicIds = [];
  TOPICS.forEach(function(cat){
    var catEl = document.createElement("div");
    catEl.className = "topic-cat";
    catEl.style.setProperty("--cat-color", cat.color);

    var head = document.createElement("div");
    head.className = "cat-head";
    head.innerHTML =
      '<div class="cat-head-left"><span class="cat-dot"></span><span class="cat-title">'+cat.label+'</span></div>'+
      '<div class="phase-right"><span class="content-badge" data-cat-content="'+cat.id+'"></span><span class="cat-stat num" data-cat-stat="'+cat.id+'"></span><span class="chev">▾</span></div>';
    head.addEventListener("click", function(){ catEl.classList.toggle("open"); });
    catEl.appendChild(head);

    var body = document.createElement("div");
    body.className = "cat-body";
    var inner = document.createElement("div");
    inner.className = "cat-inner";

    cat.subs.forEach(function(sub){
      var item = document.createElement("div");
      item.className = "topic-item";
      item.dataset.topicId = sub.id;

      var listBtn = document.createElement("div");
      listBtn.className = "topic-list-btn";

      var title = document.createElement("span");
      title.className = "topic-list-title";
      title.textContent = sub.label;
      var topicOpener=document.createElement("button");
      topicOpener.type="button";topicOpener.className="topic-open-btn";
      topicOpener.setAttribute("aria-expanded","false");
      topicOpener.appendChild(title);

      var contentBadge = document.createElement("span");
      contentBadge.className = "content-badge";

      var pill = document.createElement("button");
      pill.type = "button";
      pill.className = "topic-pill st-نامشخص";
      pill.textContent = "نامشخص";
      pill.title="وضعیت مطالعه: نامشخص";pill.setAttribute("aria-label",pill.title);
      pill.addEventListener("click", function(e){
        e.stopPropagation();
        var current = topicEls[sub.id].status || "نامشخص";
        var idx = STATUS_ORDER.indexOf(current);
        var next = STATUS_ORDER[(idx+1) % STATUS_ORDER.length];
        topicEls[sub.id].status = next;
        pill.className = "topic-pill st-" + next;
        pill.textContent = next;
        pill.title="وضعیت مطالعه: "+next;pill.setAttribute("aria-label",pill.title);
        writeTopicState(sub.id, {status: next, note: note.value});
        updateCatStat(cat);renderStudyDashboard();
      });

      var chev = document.createElement("span");
      chev.className = "chev";
      chev.textContent = "▾";

      listBtn.appendChild(topicOpener);
      listBtn.appendChild(contentBadge);
      listBtn.appendChild(pill);
      var favorite=document.createElement("button");
      favorite.type="button";favorite.className="topic-favorite";
      favorite.innerHTML=HEART_ICON;
      favorite.setAttribute("aria-label","افزودن «"+sub.label+"» به علاقه‌مندی‌ها");
      favorite.setAttribute("aria-pressed","false");
      favorite.title="علاقه‌مندی";
      favorite.addEventListener("click",function(e){
        e.stopPropagation();
        var key="favorite:"+sub.id;
        myBucket().itemState[key]={favorite:!isFavorite(myBucket(),sub.id)};
        scheduleFlush(400);renderFavorites();renderStudyDashboard();
      });
      listBtn.appendChild(favorite);
      listBtn.appendChild(chev);

      var detail = document.createElement("div");
      detail.className = "topic-detail";

      var note = document.createElement("textarea");
      note.className = "topic-note";
      note.placeholder = "یادداشت کوتاه دربارهٔ این مبحث...";
      note.addEventListener("input", function(){
        scheduleNoteWrite(sub.id, function(){
          writeTopicState(sub.id, {status: topicEls[sub.id].status || "نامشخص", note: note.value});
          updateLearnCounts(sub.id);
        });
      });
      detail.appendChild(note);
      var tagMenu=document.createElement("details");tagMenu.className="topic-tags";
      var tagSummary=document.createElement("summary");tagSummary.className="topic-tag-pill";tagSummary.setAttribute("aria-label","برچسب‌های مطالعهٔ "+sub.label);tagSummary.textContent="◇ برچسب";
      var tagBox=document.createElement("div");tagBox.className="study-tag-controls";tagBox.dataset.tagTopic=sub.id;
      ["مهم","نیاز به مرور","مطالعه‌شده"].forEach(function(tag){
        var button=document.createElement("button");button.type="button";button.className="study-tag-button";button.textContent=tag;button.dataset.studyTag=tag;button.setAttribute("aria-pressed","false");button.addEventListener("click",function(){window.IntMedDashboard.toggleTag(sub.id,tag);});tagBox.appendChild(button);
      });tagMenu.append(tagSummary,tagBox);tagMenu.addEventListener("click",function(e){e.stopPropagation();});listBtn.insertBefore(tagMenu,favorite);

      var learnRow = document.createElement("div");
      learnRow.className = "learn-row";
      var hlRow = document.createElement("div");
      hlRow.className = "learn-row learn-row-highlights";
      var hlRowLabel = document.createElement("span");
      hlRowLabel.className = "learn-row-highlights-label";
      hlRowLabel.textContent = "محتوای شخصی من در این مبحث:";
      hlRow.appendChild(hlRowLabel);
      var learnPanel = document.createElement("div");
      learnPanel.className = "learn-panel";
      var learnBtns = {};
      LEARN_TYPES.forEach(function(lt){
        if(lt.onlyFor && lt.onlyFor.indexOf(sub.id) === -1) return;
        var b = document.createElement("button");
        b.type = "button";
        b.className = "learn-btn";
        b.dataset.learnKind=lt.key;
        b.title=lt.label;
        b.setAttribute("aria-label",lt.label);
        var personalNotesIcon = lt.key === "highlights"
          ? '<svg class="learn-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 15 9-9 5 5-9 9H4Z"/><path d="m11 8 5 5M3 21h18"/></svg>'
          : lt.key === "notes"
          ? '<svg class="learn-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M15 3v5h5M9 12h6M9 16h4"/></svg>'
          : '';
        b.innerHTML = (lt.personal?personalNotesIcon:'<span class="learning-symbol symbol-'+lt.key+'" aria-hidden="true"></span>') + '<span class="learn-btn-label">' + lt.label + '</span><span class="cnt" data-lc="'+sub.id+'-'+lt.key+'"></span>';
        if(lt.personal) b.setAttribute("aria-label", "نمایش "+lt.label+" در این مبحث");
        b.addEventListener("click", function(e){
          e.stopPropagation();
          if(window.IntMedDashboard)window.IntMedDashboard.stop();
          var isActive = b.classList.contains("active");
          learnRow.querySelectorAll(".learn-btn").forEach(function(x){ x.classList.remove("active"); });
          hlRow.querySelectorAll(".learn-btn").forEach(function(x){ x.classList.remove("active"); });
          if(isActive){
            learnPanel.classList.remove("open");
            topicEls[sub.id].openType = null;
          } else {
            b.classList.add("active");
            learnPanel.classList.add("open");
            topicEls[sub.id].openType = lt.key;
            function loadPanel(){
              if(topicEls[sub.id].openType !== lt.key)return;
              if(!lt.personal)learnPanel.innerHTML='<div class="learn-empty" role="status">در حال دریافت محتوای مبحث…</div>';
              (lt.personal ? Promise.resolve() : ensureTopicLoaded(sub.id,lt.key)).then(function(){
                if(topicEls[sub.id].openType === lt.key){renderLearnPanel(sub.id, lt.key);if(window.IntMedDashboard)window.IntMedDashboard.open(sub.id,lt.key);}
              }).catch(function(){
                if(topicEls[sub.id].openType !== lt.key)return;
                learnPanel.innerHTML='<div class="learn-empty" role="alert"><p>بارگذاری این مبحث ناموفق بود. اتصال را بررسی و دوباره تلاش کنید.</p><button type="button" class="secondary-action">تلاش مجدد</button></div>';
                learnPanel.querySelector('button').addEventListener('click',loadPanel);
              });
            }
            loadPanel();
          }
        });
        learnBtns[lt.key] = b;
        if(lt.personal){ hlRow.appendChild(b); } else { learnRow.appendChild(b); }
      });
      detail.appendChild(learnRow);
      detail.appendChild(hlRow);
      detail.appendChild(learnPanel);

      listBtn.addEventListener("click", function(){
        if(window.IntMedDashboard)window.IntMedDashboard.stop();
        var willOpen = openTopicDetailId !== sub.id;
        if(openTopicDetailId && topicEls[openTopicDetailId]){
          topicEls[openTopicDetailId].itemEl.classList.remove("open");
          topicEls[openTopicDetailId].opener.setAttribute("aria-expanded","false");
        }
        openTopicDetailId = willOpen ? sub.id : null;
        item.classList.toggle("open", willOpen);
        topicOpener.setAttribute("aria-expanded",String(willOpen));
        if(!willOpen && window.IntMedDashboard)window.IntMedDashboard.stop();
      });

      item.appendChild(listBtn);
      item.appendChild(detail);
      inner.appendChild(item);

      topicEls[sub.id] = {label:sub.label, categoryLabel:cat.label, favorite:favorite, opener:topicOpener, itemEl:item, pill:pill, contentBadge:contentBadge, note:note, catId:cat.id, status:"نامشخص", learnBtns:learnBtns, learnPanel:learnPanel, openType:null};
      allTopicIds.push(sub.id);
    });

    body.appendChild(inner);
    catEl.appendChild(body);
    topicsRoot.appendChild(catEl);
  });

  TOPICS.forEach(updateCatStat);
  }

  function normalizeEducationSearch(value){
    return String(value||"").normalize("NFKC").replace(/ي/g,"ی").replace(/ك/g,"ک").replace(/[\u064b-\u065f\u0670]/g,"").replace(/[\u200c\u200d]/g," ").replace(/[^\p{L}\p{N}]+/gu," ").toLocaleLowerCase("fa").trim();
  }
  function filterEducationTopics(){
    var input=document.getElementById("educationSearch"),status=document.getElementById("educationSearchStatus"),clear=document.getElementById("educationSearchClear");
    if(!input||!status)return;
    var query=normalizeEducationSearch(input.value),tokens=query.split(/\s+/).filter(Boolean),matches=0;
    TOPICS.forEach(function(cat){
      var categoryMatches=0;
      cat.subs.forEach(function(sub){
        var indexed=(educationSearchIndex.topics||{})[sub.id]||{};
        var haystack=normalizeEducationSearch([cat.label,sub.label,indexed.text||""].join(" "));
        var visible=!tokens.length||tokens.every(function(token){return haystack.indexOf(token)!==-1;});
        var topic=topicEls[sub.id];if(topic)topic.itemEl.hidden=!visible;
        if(visible){matches++;categoryMatches++;}
      });
      var categoryEl=topicEls[cat.subs[0]&&cat.subs[0].id]?.itemEl.closest(".topic-cat");
      if(categoryEl){categoryEl.hidden=categoryMatches===0;if(tokens.length&&categoryMatches)categoryEl.classList.add("open");}
    });
    if(clear)clear.hidden=!tokens.length;
    status.textContent=tokens.length?(matches?faDigits(matches)+" مبحث مرتبط پیدا شد؛ نتیجه‌ها در دسته‌های بازشده نمایش داده می‌شوند.":"مبحثی با این عبارت پیدا نشد؛ واژه کوتاه‌تر یا املای دیگری را امتحان کنید."):faDigits(allTopicIds.length)+" مبحث آموزشی در دسترس است.";
  }
  function loadEducationSearchIndex(){
    if(educationSearchPromise)return educationSearchPromise;
    educationSearchPromise=publicContentJson("content/search.json").then(function(value){educationSearchIndex=value||{topics:{}};filterEducationTopics();return educationSearchIndex;}).catch(function(){educationSearchPromise=null;return educationSearchIndex;});
    return educationSearchPromise;
  }
  function setupEducationSearch(){
    var input=document.getElementById("educationSearch"),clear=document.getElementById("educationSearchClear");if(!input)return;
    input.addEventListener("focus",loadEducationSearchIndex,{once:true});
    input.addEventListener("input",function(){filterEducationTopics();if(input.value.trim())loadEducationSearchIndex();});
    input.addEventListener("keydown",function(event){if(event.key==="Escape"&&input.value){input.value="";filterEducationTopics();input.focus();}});
    if(clear)clear.addEventListener("click",function(){input.value="";filterEducationTopics();input.focus();});
    filterEducationTopics();
  }

  function updateCatStat(cat){
    var good = cat.subs.filter(function(s){ return topicEls[s.id].status === "خوب"; }).length;
    var el = document.querySelector('.cat-stat[data-cat-stat="'+cat.id+'"]');
    if(el) el.textContent = faDigits(good) + "/" + faDigits(cat.subs.length) + " خوب";
  }

  function topicHasContent(topicId){
    var data = effectiveTopicContent(topicId);
    var metadata = contentManifest.topics && contentManifest.topics[topicId];
    if(!data && metadata){
      return Object.keys(metadata.counts || {}).some(function(key){ return (metadata.counts[key] || 0) > 0; });
    }
    if(!data) return null;
    return LEARN_TYPES.some(function(lt){
      if(lt.personal) return false; // personal annotations, not board-prep content
      return (data[lt.key] || []).length > 0;
    });
  }

  function updateContentBadge(topicId){
    var t = topicEls[topicId];
    if(!t || !t.contentBadge) return;
    var has = topicHasContent(topicId);
    if(has === null){
      t.contentBadge.textContent = "";
      t.contentBadge.className = "content-badge";
      return;
    }
    t.contentBadge.textContent = has ? "حاوی مطلب" : "ناقص";
    t.contentBadge.title=t.contentBadge.textContent;
    t.contentBadge.className = "content-badge " + (has ? "has" : "empty");
  }

  function updateCatContentBadge(cat){
    var el = document.querySelector('.content-badge[data-cat-content="'+cat.id+'"]');
    if(!el) return;
    var states = cat.subs.map(function(s){ return topicHasContent(s.id); });
    if(states.every(function(s){ return s === null; })){
      el.textContent = "";
      el.className = "content-badge";
      return;
    }
    var anyHas = states.some(function(s){ return s === true; });
    el.textContent = anyHas ? "حاوی مطلب" : "ناقص";
    el.className = "content-badge " + (anyHas ? "has" : "empty");
  }

  var hereSelect = document.getElementById("hereSelect");
  var autoOpt = document.createElement("option");
  autoOpt.value = ""; autoOpt.textContent = "خودکار (پیش‌فرض)";
  hereSelect.appendChild(autoOpt);
  PHASES.forEach(function(phase){
    var opt = document.createElement("option");
    opt.value = phase.id;
    opt.textContent = phase.badge + " — " + phase.title;
    hereSelect.appendChild(opt);
  });

  // ---------------------------------------------------------------
  // Progress / "الان اینجام"
  // ---------------------------------------------------------------
  function updatePhaseCounts(){
    PHASES.forEach(function(phase){
      var done = phase.items.filter(function(it){ return phaseItemEls[it.id].cb.checked; }).length;
      var badge = document.querySelector('.phase-count[data-count="'+phase.id+'"]');
      if(badge) badge.textContent = faDigits(done) + "/" + faDigits(phase.items.length);
    });
  }

  function updateOverallBar(){
    var total = allItemIds.length;
    var done = allItemIds.filter(function(id){ return phaseItemEls[id].cb.checked; }).length;
    var pct = total ? Math.round(done/total*100) : 0;
    document.getElementById("barFill").style.width = pct + "%";
    document.getElementById("barPct").textContent = faDigits(pct) + "٪";
  }

  function detectAutoPhase(){
    for(var i=0;i<PHASES.length;i++){
      var items = PHASES[i].items;
      var allDone = items.length && items.every(function(it){ return phaseItemEls[it.id].cb.checked; });
      if(!allDone) return PHASES[i];
    }
    return PHASES[PHASES.length-1];
  }

  var currentOverride = null;
  function updateHereCard(){
    var phase = currentOverride ? PHASES.filter(function(p){ return p.id === currentOverride; })[0] : null;
    if(!phase) phase = detectAutoPhase();

    document.getElementById("hereTitle").textContent = phase.badge + " — " + phase.title;
    document.getElementById("hereSub").textContent = phase.when + " · " + phase.goal;

    var nextItem = phase.items.filter(function(it){ return !phaseItemEls[it.id].cb.checked; })[0];
    var nextEl = document.getElementById("hereNext");
    if(nextItem){
      nextEl.innerHTML = '<b>قدم بعدی:</b> ' + nextItem.text;
    } else {
      nextEl.innerHTML = '<b>همهٔ آیتم‌های این فاز تیک خورده.</b> اگه فاز بعدی رو شروع کردی، دستی عوضش کن یا بذار خودکار تشخیص بده.';
    }
    if(hereSelect.value !== (currentOverride || "")) hereSelect.value = currentOverride || "";
  }

  hereSelect.addEventListener("change", function(){
    var val = hereSelect.value || null;
    currentOverride = val;
    updateHereCard();
    writeMeta({currentPhaseOverride: val});
  });

  function renderStudyDashboard(){if(window.IntMedDashboard)window.IntMedDashboard.render();}
  function refreshAll(){
    updatePhaseCounts();
    updateOverallBar();
    updateHereCard();
    renderFavorites();
    renderStudyDashboard();
  }

  // ---------------------------------------------------------------
  // GitHub-backed state sync (progress, notes, highlights).
  // This is a plain static site (GitHub Pages) with no backend, so
  // persistence/cross-device sync is implemented via the GitHub Contents
  // API against a dedicated branch (study-state) that Pages never builds
  // from. Each device stores its own Personal Access Token in
  // localStorage and does whole-document GET-before-PUT writes —
  // simple last-write-wins at the document level, not a field-level
  // merge. Fine for one person's own few devices; two tabs saving at
  // literally the same moment can clobber each other.
  // ---------------------------------------------------------------
  var GH_OWNER = "4mirgr";
  var GH_REPO = "intMed-study-plan";
  var GH_BRANCH = "study-state";
  var GH_PATH = "state.json";
  var GH_API = "https://api.github.com/repos/" + GH_OWNER + "/" + GH_REPO + "/contents/" + GH_PATH;

  function mergeObj(a, b){
    var out = {}, k;
    for(k in a){ if(a.hasOwnProperty(k)) out[k] = a[k]; }
    for(k in b){ if(b.hasOwnProperty(k)) out[k] = b[k]; }
    return out;
  }
  function b64EncodeUtf8(str){ return btoa(unescape(encodeURIComponent(str))); }
  function b64DecodeUtf8(str){ return decodeURIComponent(escape(atob(str.replace(/\n/g, "")))); }

  function getPat(){ try{ return localStorage.getItem("gh_pat") || ""; }catch(e){ return ""; } }
  function setPat(v){ try{ if(v){ localStorage.setItem("gh_pat", v); } else { localStorage.removeItem("gh_pat"); } }catch(e){} }
  function usesPrivateBackend(){ return !!(window.IntMedBackend && window.IntMedBackend.isConfigured()); }
  function legacySyncAllowed(){
    return !!(window.INTMED_CONFIG || {}).allowLegacyDemo && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  }
  function hasPersistenceCredentials(){
    if(!usesPrivateBackend())return legacySyncAllowed() && !!getPat();
    var session=window.IntMedBackend.session();return !!(session && session.user && !session.recovery);
  }
  function ghHeaders(){
    return {
      "Authorization": "Bearer " + getPat(),
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
  }

  function ghFetchState(){
    if(usesPrivateBackend()) return window.IntMedBackend.loadLegacyState();
    if(!legacySyncAllowed()) return Promise.reject(new Error("auth"));
    return fetch(GH_API + "?ref=" + GH_BRANCH, { headers: ghHeaders() })
      .then(function(r){
        if(r.status === 401 || r.status === 403) throw new Error("auth");
        if(!r.ok) throw new Error("http " + r.status);
        return r.json();
      })
      .then(function(json){
        return JSON.parse(b64DecodeUtf8(json.content));
      });
  }

  function ghSaveState(stateObj){
    if(usesPrivateBackend()) return window.IntMedBackend.saveLegacyState(stateObj);
    if(!legacySyncAllowed()) return Promise.reject(new Error("auth"));
    return fetch(GH_API + "?ref=" + GH_BRANCH, { headers: ghHeaders() })
      .then(function(r){
        if(r.status === 401 || r.status === 403) throw new Error("auth");
        return r.ok ? r.json() : null;
      })
      .then(function(json){
        var body = {
          message: "update study state " + new Date().toISOString(),
          content: b64EncodeUtf8(JSON.stringify(stateObj)),
          branch: GH_BRANCH
        };
        if(json && json.sha) body.sha = json.sha;
        return fetch(GH_API, {
          method: "PUT",
          headers: mergeObj({"Content-Type":"application/json"}, ghHeaders()),
          body: JSON.stringify(body)
        });
      })
      .then(function(r){
        if(r.status === 401 || r.status === 403) throw new Error("auth");
        // 409/422 = the PUT's sha no longer matches the branch's HEAD — another
        // device/user saved first (expected now that several real people share
        // this one state.json). Not an auth problem, and not a dead end: the
        // next GET-sha-then-PUT attempt picks up the fresh sha and just works,
        // so doFlush() retries this quickly instead of leaving it stuck on error.
        if(r.status === 409 || r.status === 422) throw new Error("conflict");
        if(!r.ok) throw new Error("http " + r.status);
      });
  }

  // STATE.users namespaces each logged-in person's own data inside the one
  // shared state.json — see CURRENT_USER_ID above. myBucket() always returns
  // (creating if needed) the bucket for whoever is currently logged in.
  var STATE = { version:2, users:{}, tickets:[], signups:[] };
  var stateLoaded=false;
  function emptyBucket(){ return {itemState:{}, meta:{currentPhaseOverride:null}, highlights:{}, profile:{}, loginLog:[]}; }
  function myBucket(){
    if(!STATE.users[CURRENT_USER_ID]) STATE.users[CURRENT_USER_ID] = emptyBucket();
    var b = STATE.users[CURRENT_USER_ID];
    if(!b.profile) b.profile = {};
    if(!b.loginLog) b.loginLog = [];
    return b;
  }

  function setConn(kind){
    var el = document.getElementById("connStatus");
    if(kind === "saving"){ el.textContent="در حال ذخیره…";el.className="conn num"; }
    else if(kind === "online"){ el.textContent = "آنلاین ✓"; el.className = "conn num ok"; }
    else if(kind === "connecting"){ el.textContent = "در حال اتصال..."; el.className = "conn num"; }
    else if(kind === "nopat"){ el.textContent = "برای ذخیره‌سازی وصل نیست"; el.className = "conn num bad"; }
    else if(kind === "error"){ el.textContent = "خطا در همگام‌سازی"; el.className = "conn num bad"; }
    else if(kind === "auth"){ el.textContent = usesPrivateBackend() ? "نشست پایان یافته؛ دوباره وارد شوید" : "اتصال معتبر نیست"; el.className = "conn num bad"; }
    var reminder = document.getElementById("connectReminderBox");
    if(usesPrivateBackend()){
      var message = document.querySelector("#connectReminderBox .connect-reminder-text");
      if(message) message.textContent = kind === "auth" || kind === "nopat"
        ? "برای ادامهٔ ذخیره‌سازی با نام کاربری و رمز حساب خود دوباره وارد شوید. نیازی به توکن GitHub ندارید."
        : "همگام‌سازی موقتاً قطع شده است؛ اتصال خودکار دوباره امتحان می‌شود. تا نمایش وضعیت آنلاین، صفحه را نبندید.";
      var retry = document.getElementById("connectReminderBtn");
      if(retry) retry.textContent = kind === "auth" || kind === "nopat" ? "ورود مجدد" : "تلاش مجدد";
    }
    if(reminder) reminder.style.display = (kind === "nopat" || kind === "error" || kind === "auth") ? "" : "none";
  }

  var flushTimer = null, flushing = false, flushQueued = false, dirty = false;
  function cleanedStateForSave(){
    var users = {}, uid, k;
    for(uid in STATE.users){
      if(!STATE.users.hasOwnProperty(uid)) continue;
      var bucket = STATE.users[uid];
      var hl = {};
      for(k in bucket.highlights){
        if(bucket.highlights.hasOwnProperty(k) && bucket.highlights[k] && bucket.highlights[k].length){
          hl[k] = bucket.highlights[k];
        }
      }
      users[uid] = {
        itemState: bucket.itemState || {}, meta: bucket.meta || {currentPhaseOverride:null}, highlights: hl,
        profile: bucket.profile || {}, loginLog: (bucket.loginLog || []).slice(-500)
      };
    }
    return {
      version:2, updatedAt:new Date().toISOString(), users: users,
      tickets: (STATE.tickets || []).slice(-1000), signups: (STATE.signups || []).slice(-1000)
    };
  }
  function doFlush(){
    if(!hasPersistenceCredentials()) return;
    if(flushing){ flushQueued = true; return; }
    if(flushTimer){clearTimeout(flushTimer);flushTimer=null;}
    flushing = true;
    dirty = false;setConn("saving");
    ghSaveState(cleanedStateForSave()).then(function(){
      flushing = false;
      if(dirty||flushQueued||flushTimer){flushQueued=false;scheduleFlush(100);}else setConn("online");
    }).catch(function(err){
      flushing = false;
      var isAuth = err && (err.message === "auth" || err.status === 401);
      var isConflict = err && err.message === "conflict";
      dirty=true;setConn(isAuth ? "auth" : "error");
      // Bug fixed 2026-10-05: this used to just set the red "error" status and
      // stop — dirty was already cleared above, so nothing retried it until the
      // user happened to make an unrelated new edit. A real token problem (auth)
      // still needs the user to reconnect, but a conflict (another device/user
      // saved first) or a plain network hiccup should retry on their own —
      // scheduleFlush() re-marks dirty and requeues, quickly for a conflict
      // (the next attempt's fresh sha just works), a bit slower for anything else.
      if(!isAuth){scheduleFlush(isConflict ? 2500 : 8000);setConn("error");}
    });
  }
  function waitForPendingWrites(){
    return new Promise(function(resolve,reject){
      var started=Date.now();
      function check(){
        if(Date.now()-started>15000){reject(new Error("همگام‌سازی هنوز تمام نشده است؛ پس از برقراری اتصال دوباره تلاش کنید."));return;}
        if(flushing||(noteTimers&&Object.keys(noteTimers).length)){setTimeout(check,100);return;}
        if(dirty || flushQueued){
          if(!flushTimer){flushQueued=false;doFlush();}
          setTimeout(check,100);return;
        }
        resolve();
      }
      check();
    });
  }
  function scheduleFlush(delay){
    if(!hasPersistenceCredentials()) return;
    dirty = true;setConn("saving");
    if(flushTimer) clearTimeout(flushTimer);
    flushTimer = setTimeout(function(){ flushTimer = null; doFlush(); }, delay == null ? 400 : delay);
  }
  setInterval(function(){
    if(dirty && !flushing && !flushTimer) doFlush();
  }, 20000);
  document.addEventListener("visibilitychange", function(){
    if(document.visibilityState === "hidden" && flushTimer){ clearTimeout(flushTimer); flushTimer = null; doFlush(); }
  });

  var noteTimers = {};
  function scheduleNoteWrite(id, fn){
    if(noteTimers[id]) clearTimeout(noteTimers[id]);
    if(hasPersistenceCredentials())setConn("saving");
    noteTimers[id] = setTimeout(function(){delete noteTimers[id];fn();}, 600);
  }

  window.addEventListener("beforeunload",function(event){if(dirty||flushing||flushQueued||flushTimer||Object.keys(noteTimers).length){event.preventDefault();event.returnValue="";}});

  function writeItemState(id, data){
    myBucket().itemState[id] = data;
    scheduleFlush(400);
  }
  function writeTopicState(id, data){
    myBucket().itemState[id] = data;
    scheduleFlush(400);renderStudyDashboard();
  }
  function writeMeta(data){
    myBucket().meta = mergeObj(myBucket().meta, data);
    scheduleFlush(400);
  }

  function privateTopicReference(topicId){
    if(!stateLoaded||!CURRENT_USER_ID)return null;
    var state=myBucket().itemState||{},ref=state['classroom:topic-reference:'+topicId];
    if(!ref||typeof ref.courseId!=='string'||typeof ref.dayId!=='string')return null;
    var course=state['classroom:course:'+ref.courseId];
    if(!course||course.id!==ref.courseId||course.kind!=='reference'||!Array.isArray(course.days))return null;
    var day=course.days.find(function(item){return item&&item.id===ref.dayId&&Array.isArray(item.topicIds)&&item.topicIds.indexOf(topicId)!==-1;});
    var session=day&&state['classroom:session:'+course.id+':'+(day.sessionId||day.id)];
    return session&&session.courseId===course.id&&session.id===(day.sessionId||day.id)?{courseId:course.id,dayId:day.id}:null;
  }
  function refreshPrivateTopicReferences(){
    if(workshopOwner!==CURRENT_USER_ID){workshopArchive=Object.create(null);workshopOwner=CURRENT_USER_ID;}
    allTopicIds.forEach(function(topicId){
      var topic=topicEls[topicId],ref=privateTopicReference(topicId);
      if(!topic)return;
      if(!ref){if(topic.referenceRow){topic.referenceRow.remove();topic.referenceRow=null;}return;}
      if(topic.referenceRow){topic.referenceRow.remove();topic.referenceRow=null;}
      var privateItems=myBucket().itemState||{},record=privateItems['workshop:topic:'+topicId],moved=record&&record.topicId===topicId&&privateItems['classroom:course:'+ref.courseId].contentHome==='workshop';
      if(moved){
        var tools=document.createElement('div');tools.className='learn-row learn-row-private-reference workshop-version-tools';tools.setAttribute('data-i18n-content','');var edition=document.createElement('small');edition.className='workshop-edition';edition.textContent=workshopArchive[topicId]?(language()==='en'?'Previous edition':'نسخهٔ پیشین'):(language()==='en'?'Updated lesson · Educational draft':'درس تکمیل‌شده · پیش‌نویس آموزشی');tools.append(edition);
        [['current',language()==='en'?'Updated lesson':'درس تکمیل‌شده'],['archive',language()==='en'?'Previous materials':'مطالب پیشین'],['history',language()==='en'?'Previous study history':'سوابق مطالعهٔ قبلی']].forEach(function(pair){
          var action=document.createElement('button');action.type='button';action.className='secondary-action';action.textContent=pair[1];action.dataset.workshopView=pair[0];action.setAttribute('aria-pressed',String(pair[0]==='archive'?!!workshopArchive[topicId]:pair[0]==='current'&&!workshopArchive[topicId]));
          action.addEventListener('click',function(){
            if(pair[0]==='history'){var selected=privateTopicReference(topicId),captured=CURRENT_USER_ID;if(!selected)return;setTab('classroom');showClassroom().then(function(){if(captured===CURRENT_USER_ID&&window.IntMedClassroom)window.IntMedClassroom.open(Object.assign({},selected,{history:true}));});return;}
            workshopArchive[topicId]=pair[0]==='archive';ensureTopicLoaded(topicId,'lesson').then(function(){var current=topicEls[topicId];if(!current)return;current.openType='lesson';current.learnPanel.classList.add('open');Object.keys(current.learnBtns).forEach(function(key){current.learnBtns[key].classList.toggle('active',key==='lesson');});refreshWorkshopViews();});
          });tools.append(action);
        });topic.learnPanel.before(tools);topic.referenceRow=tools;return;
      }
      var row=document.createElement('div'),button=document.createElement('button');
      row.className='learn-row learn-row-private-reference';button.className='secondary-action';button.type='button';button.textContent='آموزش تکمیلی من';button.dataset.topicReference=topicId;
      button.addEventListener('click',function(){
        var captured=CURRENT_USER_ID,selected=privateTopicReference(topicId);if(!selected)return;
        setTab('classroom');showClassroom().then(function(){
          var current=privateTopicReference(topicId);
          if(captured===CURRENT_USER_ID&&current&&current.courseId===selected.courseId&&current.dayId===selected.dayId&&window.IntMedClassroom&&typeof window.IntMedClassroom.open==='function')window.IntMedClassroom.open(current);
        });
      });row.append(button);topic.learnPanel.before(row);topic.referenceRow=row;
    });
  }
  function applyLoadedState(){
    var id, data, p, t, status;
    var bucket = myBucket();
    for(id in bucket.itemState){
      if(!bucket.itemState.hasOwnProperty(id)) continue;
      data = bucket.itemState[id] || {};
      p = phaseItemEls[id];
      if(p){
        p.cb.checked = !!data.checked;
        p.row.classList.toggle("done", !!data.checked);
        if(document.activeElement !== p.note) p.note.value = data.note || "";
        continue;
      }
      t = topicEls[id];
      if(t){
        status = data.status || "نامشخص";
        t.status = status;
        t.pill.className = "topic-pill st-" + status;
        t.pill.textContent = status;
        t.pill.title="وضعیت مطالعه: "+status;t.pill.setAttribute("aria-label",t.pill.title);
        if(document.activeElement !== t.note) t.note.value = data.note || "";
      }
    }
    TOPICS.forEach(updateCatStat);
    refreshPrivateTopicReferences();
    if(window.IntMedClassroom)window.IntMedClassroom.render();
    if(window.IntMedLearningProfile)window.IntMedLearningProfile.render();
    currentOverride = (bucket.meta && bucket.meta.currentPhaseOverride) || null;
    refreshAll();
    allTopicIds.forEach(function(tid){
      updateLearnCounts(tid);
      var te = topicEls[tid];
      if(te && te.openType){var focused=document.activeElement,toolbar=te.learnPanel.querySelector("[data-exam-attempt]"),attempt=window.IntMedExams&&window.IntMedExams.current(tid,te.openType);if(!(focused&&focused.matches("textarea,input")&&te.learnPanel.contains(focused)&&attempt&&toolbar&&toolbar.dataset.examAttempt===attempt.id))renderLearnPanel(tid,te.openType);}
    });
  }

  // A state.json written before multi-user support has itemState/meta/highlights
  // at the top level instead of under STATE.users — treat that as the original
  // user's ("amir") data so nothing is lost on first load after this update.
  function migrateStateShape(remote){
    if(remote && remote.users){
      if(!remote.tickets) remote.tickets = [];
      if(!remote.signups) remote.signups = [];
      return remote;
    }
    var legacy = remote || {};
    var users = {};
    users.amir = {
      itemState: legacy.itemState || {},
      meta: legacy.meta || {currentPhaseOverride:null},
      highlights: legacy.highlights || {},
      profile: {}, loginLog: []
    };
    return { version:2, users: users, tickets: [], signups: [] };
  }

  // Marks a usage event for the currently logged-in user — called once per
  // app session (right after a successful GitHub-backed state load), so the
  // admin panel can show "how many times / when" without spamming an entry
  // per page interaction. A 5-minute dedupe window means reloading the same
  // tab repeatedly doesn't flood the log.
  function logLoginIfDue(){
    var log = myBucket().loginLog;
    var now = Date.now();
    var last = log.length ? Date.parse(log[log.length - 1].at) : 0;
    if(!last || isNaN(last) || (now - last) > 5 * 60 * 1000){
      log.push({ at: new Date().toISOString() });
      if(log.length > 500) log.splice(0, log.length - 500);
      scheduleFlush(600);
    }
  }

  // Bug fixed 2026-10-04: connectGithub() used to do a blind
  // `STATE = migrateStateShape(remote)`, which silently discarded any
  // not-yet-flushed local data — most commonly a ticket typed and sent
  // *before* the user had ever connected a token (scheduleFlush/doFlush
  // no-op without a PAT, so it only ever lived in local STATE), wiped the
  // instant the user then connected. Same hole existed for itemState/
  // highlights/profile/signups edited right before a reconnect. Reported by
  // the user: a ticket from "arash" never appeared in the admin panel even
  // after connecting with a token. Fix: merge whatever the local STATE
  // holds into the freshly-fetched remote (local wins per-key for things
  // that can only be edited by this user, append-by-id for lists) before
  // replacing STATE, then flush the merge back so it isn't lost again on
  // the next connect.
  function mergeLocalIntoRemote(local, migrated){
    var mergedAnything = false;
    var localTickets = (local && local.tickets) || [];
    if(localTickets.length){
      var knownTicketIds = {};
      migrated.tickets.forEach(function(t){ knownTicketIds[t.id] = true; });
      localTickets.forEach(function(t){
        if(!knownTicketIds[t.id]){ migrated.tickets.push(t); mergedAnything = true; }
      });
    }
    var localSignups = (local && local.signups) || [];
    if(localSignups.length){
      var knownSignupIds = {};
      migrated.signups.forEach(function(s){ knownSignupIds[s.id] = true; });
      localSignups.forEach(function(s){
        if(!knownSignupIds[s.id]){ migrated.signups.push(s); mergedAnything = true; }
      });
    }
    var localBucket = local && local.users && local.users[CURRENT_USER_ID];
    if(localBucket){
      if(!migrated.users[CURRENT_USER_ID]) migrated.users[CURRENT_USER_ID] = emptyBucket();
      var remoteBucket = migrated.users[CURRENT_USER_ID];
      var k;
      for(k in localBucket.itemState){
        if(localBucket.itemState.hasOwnProperty(k)){ remoteBucket.itemState[k] = localBucket.itemState[k]; mergedAnything = true; }
      }
      for(k in localBucket.highlights){
        if(!localBucket.highlights.hasOwnProperty(k)) continue;
        var localArr = localBucket.highlights[k] || [];
        if(!localArr.length) continue;
        if(!remoteBucket.highlights[k]) remoteBucket.highlights[k] = [];
        var knownHlIds = {};
        remoteBucket.highlights[k].forEach(function(h){ knownHlIds[h.id] = true; });
        localArr.forEach(function(h){
          if(!knownHlIds[h.id]){ remoteBucket.highlights[k].push(h); mergedAnything = true; }
        });
      }
      if(localBucket.profile && localBucket.profile.updatedAt){
        if(!remoteBucket.profile || !remoteBucket.profile.updatedAt || localBucket.profile.updatedAt >= remoteBucket.profile.updatedAt){
          remoteBucket.profile = localBucket.profile;
          mergedAnything = true;
        }
      }
      var localLog = (localBucket.loginLog || []);
      if(localLog.length){
        remoteBucket.loginLog = remoteBucket.loginLog || [];
        var knownLogTimes = {};
        remoteBucket.loginLog.forEach(function(e){ knownLogTimes[e.at] = true; });
        localLog.forEach(function(e){
          if(!knownLogTimes[e.at]){ remoteBucket.loginLog.push(e); mergedAnything = true; }
        });
      }
    }
    return mergedAnything;
  }

  var connectRetryCount = 0;
  function connectGithub(options){
    options=options||{};
    setConn("connecting");
    var localSnapshot = STATE;
    return ghFetchState().then(function(remote){
      connectRetryCount = 0;
      var migrated = migrateStateShape(remote);
      if(!migrated.users) migrated.users = {};
      if(!migrated.tickets) migrated.tickets = [];
      if(!migrated.signups) migrated.signups = [];
      // A clean private tab should accept fresh cross-device state instead of
      // copying its stale snapshot over the server during an analytics refresh.
      var hasLocalChanges=!stateLoaded || dirty || flushing || flushQueued || !!flushTimer;
      var mergedAnything = (!usesPrivateBackend() || hasLocalChanges) && mergeLocalIntoRemote(localSnapshot, migrated);
      STATE = migrated;
      stateLoaded=true;
      setConn("online");
      applyLoadedState();
      if(!options.skipLoginEvent)logLoginIfDue();
      renderUserPanel();
      updateGhBtn();
      // A dynamically-approved signup user isn't in the static USER_NAMES
      // map the header label resolved from at script-load time — backfill
      // from their own saved profile name once it's loaded.
      if(!USER_NAMES[CURRENT_USER_ID]){
        var ownName = (myBucket().profile && myBucket().profile.fullName) || "";
        if(ownName){
          var labelEl = document.getElementById("userLabel");
          if(labelEl) labelEl.textContent = ownName;
        }
      }
      // Local-only data (e.g. a ticket typed before this connect) just got
      // merged in-memory above — write it back now so a second connect
      // right after this one doesn't lose it again before the normal
      // debounced flush would have fired.
      if(mergedAnything) scheduleFlush(200);
      return true;
    }).catch(function(err){
      var isAuth = err && (err.message === "auth" || err.status === 401);
      setConn(isAuth ? "auth" : "error");
      updateGhBtn();
      // Same spirit as doFlush()'s retry below: a plain network hiccup on the
      // very first connect shouldn't leave the header permanently stuck on
      // "error" — retry a few times on its own. An auth failure needs a real
      // token from the user, so that one still stops here and waits for them.
      if(!isAuth && connectRetryCount < 3){
        connectRetryCount++;
        setTimeout(function(){connectGithub(options);}, 4000);
      }
      return false;
    });
  }

  // ---------------------------------------------------------------
  // Profile / ticket (non-admin users) + admin panel (amir only).
  // Tickets live at STATE.tickets (top level, shared — every user's
  // messages, not namespaced per-user like itemState/highlights), since
  // the admin needs to see everyone's. Login history and profile fields
  // are per-user (myBucket().profile / .loginLog) alongside the existing
  // itemState/meta/highlights.
  // ---------------------------------------------------------------
  // Same hash used by the login gate — duplicated here (separate IIFE/closure)
  // so the admin's "add signup" mini-form can compute a login-compatible
  // hash from a password the admin types in, without touching the gate's
  // own scope.
  function fnv1aHex(str){
    var h = 0x811c9dc5;
    for(var i = 0; i < str.length; i++){
      h ^= str.charCodeAt(i);
      h = (h + ((h<<1) + (h<<4) + (h<<7) + (h<<8) + (h<<24))) >>> 0;
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  }
  function normalizeDigits(s){
    return String(s)
      .replace(/[‌‎‏‪-‮]/g, "")
      .replace(/[۰-۹]/g, function(d){ return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); })
      .replace(/[٠-٩]/g, function(d){ return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })
      .trim();
  }

  function escapeHtml(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function formatFaDateTime(iso){
    try{
      var d = new Date(iso);
      var dateStr = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {year:"numeric", month:"short", day:"numeric",timeZone:"Asia/Tehran"}).format(d);
      var timeStr = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {hour:"2-digit", minute:"2-digit",timeZone:"Asia/Tehran"}).format(d);
      return dateStr + "، " + timeStr;
    }catch(e){ return ""; }
  }

  // Editable biographical fields. Auth email is read-only here; its separate
  // account action uses Supabase email verification.
  var PROFILE_FIELDS = [
    {key:"fullName", label:"نام و نام خانوادگی", type:"text", placeholder:"مثلاً: علی رضایی"},
    {key:"degree", label:"آخرین مدرک تحصیلی", type:"text", placeholder:"مدرک تحصیلی"},
    {key:"specialty", label:"رشته", type:"text", placeholder:"رشتهٔ پزشکی"},
    {key:"province", label:"استان", type:"text", placeholder:"استان"},
    {key:"idNumber", label:"شماره نظام پزشکی / شماره دانشجویی", type:"text", placeholder:"مثلاً: ۱۲۳۴۵۶"},
    {key:"phone", label:"شماره موبایل", type:"tel", placeholder:"مثلاً: ۰۹۱۲۱۲۳۴۵۶۷"},
    {key:"email", label:"ایمیل", type:"email", placeholder:"مثلاً: name@example.com"}
  ];
  var myProfileGridEl = document.getElementById("myProfileGrid");
  function profileControl(prefix,f,value,emailReadOnly){
    var id=prefix+f.key,field='<input type="'+f.type+'" id="'+id+'" value="'+escapeHtml(value)+'" placeholder="'+f.placeholder+'"'+(f.key==='email'&&emailReadOnly?' readonly':'')+'>';
    if(f.key==='degree'&&window.IntMedRegistration){
      var choices=window.IntMedRegistration.degrees.slice();if(value&&choices.indexOf(value)===-1)choices.unshift(value);
      field='<select id="'+id+'"><option value="">انتخاب مدرک</option>'+choices.map(function(v){return '<option'+(v===value?' selected':'')+'>'+escapeHtml(v)+'</option>';}).join('')+'</select>';
    }
    if((f.key==='province'||f.key==='specialty')&&window.IntMedRegistration){
      var kind=f.key==='province'?'provinces':'specialties',optionsId=id+'-options';
      field='<div class="search-select" data-options="'+kind+'"><input id="'+id+'" value="'+escapeHtml(value)+'" role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded="false" aria-controls="'+optionsId+'" autocomplete="off" placeholder="جست‌وجو و انتخاب"><div id="'+optionsId+'" class="search-options" role="listbox" hidden></div></div>';
    }
    return '<div class="profile-field"><label for="'+id+'">'+f.label+'</label>'+field+'</div>';
  }
  // Profile changes always retain the same account UUID and study bucket.
  function renderMyProfileFields(){
    if(!myProfileGridEl) return;
    var p = myBucket().profile || {};
    myProfileGridEl.innerHTML = PROFILE_FIELDS.map(function(f){return profileControl('profileInput-',f,p[f.key]||'',true);}).join("");
    if(window.IntMedRegistration)window.IntMedRegistration.mount(myProfileGridEl);
    var username=document.getElementById("accountUsername");if(username)username.value=myBucket().backendUsername||"";
    var email=document.getElementById("accountEmail");if(email)email.value=p.email||"";
  }

  var profileSaveBtn = document.getElementById("profileSaveBtn");
  var profileSavedNote = document.getElementById("profileSavedNote");
  var ticketMessageEl = document.getElementById("ticketMessage");
  var ticketSendBtn = document.getElementById("ticketSendBtn");
  var messageCenterMode = "unknown";
  var adminTabUsers = document.getElementById("adminTabUsers");
  var adminTabTickets = document.getElementById("adminTabTickets");
  var adminUsersPanel = document.getElementById("adminUsersPanel");
  var adminUserSearchEl = document.getElementById("adminUserSearch");
  var accountFilter=document.getElementById("adminUserStatusFilter");if(accountFilter)accountFilter.addEventListener("change",renderAdminUsers);
  var adminTicketsPanel = document.getElementById("adminTicketsPanel");
  var adminTicketBadge = document.getElementById("adminTicketBadge");
  var messageCenterFingerprint="",messageCenterRenderDeferred=false;
  function messageRequestId(){
    if(window.crypto&&typeof window.crypto.randomUUID==="function")return window.crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,function(c){var r=Math.random()*16|0,v=c==="x"?r:(r&3|8);return v.toString(16);});
  }
  function conversationForUser(userId){
    var item=(STATE.tickets||[]).find(function(row){return row._normalized&&row.userId===userId&&row._conversationId;});
    return item&&item._conversationId||null;
  }
  function messageFingerprint(items){
    return (items||[]).map(function(row){return [row.id,row.createdAt,row.read,row.userReadAt,row.replyAt,row.replyReadAt,row.status].join("|");}).join(";");
  }
  function useMessageCenter(result,options){
    options=options||{};
    // Normalized messages are read via their own API and are never study-state
    // writes. Legacy tickets can contain pending local replies/read receipts.
    // Check after the request too: a write may start while it is in flight.
    if(options.passive&&(dirty||flushing||flushQueued||flushTimer)&&
      (result.mode!=="normalized"||(STATE.tickets||[]).some(function(row){return !row._normalized;})))return result;
    (result.items||[]).forEach(function(row){var bucket=(STATE.users||{})[row.userId]||{},profile=bucket.profile||{};row.userName=profile.fullName||bucket.backendUsername||USER_NAMES[row.userId]||row.userId;});
    var nextFingerprint=messageFingerprint(result.items),changed=nextFingerprint!==messageCenterFingerprint;
    messageCenterFingerprint=nextFingerprint;
    messageCenterMode=result.mode;STATE.tickets=result.items||[];updateManagementBadge();
    if(changed&&document.getElementById('tabPanelMessages').classList.contains('active'))renderTicketHistory();
    var focused=document.activeElement,adminDraftFocused=focused&&adminTicketsPanel&&adminTicketsPanel.contains(focused)&&focused.matches('textarea,input');
    if((changed||messageCenterRenderDeferred)&&document.getElementById('tabPanelManagement').classList.contains('active')){
      if(options.passive&&adminDraftFocused)messageCenterRenderDeferred=true;
      else{messageCenterRenderDeferred=false;renderAdminTickets();}
    }
    return result;
  }
  function loadMessageCenter(options){
    if(!usesPrivateBackend()||!window.IntMedBackend.loadMessageCenter)return Promise.resolve({mode:"legacy",items:STATE.tickets||[]});
    return window.IntMedBackend.loadMessageCenter().then(function(result){return useMessageCenter(result,options);});
  }
  function sendCenterMessage(userId,body){
    return loadMessageCenter().then(function(result){
      if(result.mode!=="normalized")return false;
      return window.IntMedBackend.sendMessage(conversationForUser(userId),userId===CURRENT_USER_ID?null:userId,body,messageRequestId()).then(function(){return loadMessageCenter();}).then(function(){return true;});
    });
  }

  // Best-effort mirror of a saved profile into the "IntMed - کاربران و
  // ثبت‌نام‌ها" Google Sheet, via a Google Apps Script Web App bound to that
  // sheet (the only way a static page with no backend can append/update a
  // sheet row live — the Drive/Sheets tools available when this was built
  // only support whole-file create, not a values-append call, so there is
  // no way to do this from a Claude Code session on every save; the Apps
  // Script runs on Google's own infrastructure instead). No-ops silently
  // until GOOGLE_SHEET_WEBHOOK_URL is filled in with a deployed Web App
  // URL — see CLAUDE.md for the exact script + deployment steps.
  var GOOGLE_SHEET_WEBHOOK_URL = "";
  function syncProfileToSheet(userId, profile){
    if(!GOOGLE_SHEET_WEBHOOK_URL) return;
    try{
      fetch(GOOGLE_SHEET_WEBHOOK_URL, {
        method: "POST",
        headers: {"Content-Type": "text/plain;charset=utf-8"},
        body: JSON.stringify({
          userId: userId,
          username: userId,
          fullName: profile.fullName || "",
          degree: profile.degree || "",
          idNumber: profile.idNumber || "",
          phone: profile.phone || "",
          email: profile.email || "",
          updatedAt: profile.updatedAt || ""
        })
      }).catch(function(){});
    }catch(e){}
  }

  if(profileSaveBtn){
    profileSaveBtn.addEventListener("click",function(){
      var p=Object.assign({},myBucket().profile||{});
      PROFILE_FIELDS.forEach(function(f){var input=document.getElementById("profileInput-"+f.key);if(input && f.key!=="email")p[f.key]=input.value.trim();});
      if(!p.fullName){profileSavedNote.textContent="نام و نام خانوادگی را وارد کنید.";return;}
      var lists=window.IntMedRegistration;
      if(lists&&p.degree){var education=lists.validEducation(p.degree,p.specialty,p.province,{allowLegacyResident:true});if(!education.valid){profileSavedNote.textContent=education.errors[0];return;}p.degree=education.degree;p.specialty=education.specialty;}
      profileSaveBtn.disabled=true;profileSavedNote.textContent="در حال ذخیره…";
      waitForPendingWrites().then(function(){return window.IntMedBackend.updateProfile(p);}).then(function(){
        // Same UUID, separate profile PATCH: never replace study_state/highlights.
        myBucket().profile=p;var label=document.getElementById("userLabel");if(label)label.textContent=p.fullName;
        profileSavedNote.textContent="مشخصات ذخیره شد؛ اطلاعات مطالعه محفوظ است ✓";renderStudyDashboard();
      }).catch(function(e){profileSavedNote.textContent=e.message||"ذخیره ناموفق بود.";}).finally(function(){profileSaveBtn.disabled=false;});
    });
  }
  var accountSave=document.getElementById("accountSave");
  if(accountSave)accountSave.addEventListener("click",function(){
    var username=document.getElementById("accountUsername").value.trim().toLowerCase(),email=document.getElementById("accountEmail").value.trim(),status=document.getElementById("accountStatus");
    if(!/^[a-z0-9_.-]{3,64}$/.test(username)){status.textContent="نام کاربری باید ۳ تا ۶۴ نویسهٔ انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد.";return;}
    var emailInput=document.getElementById("accountEmail");if(!emailInput.reportValidity())return;
    accountSave.disabled=true;status.textContent="در حال بررسی…";
    waitForPendingWrites().then(function(){
      if(username!==myBucket().backendUsername)return window.IntMedBackend.updateUsername(username).then(function(){myBucket().backendUsername=username;});
    }).then(function(){
      if(email!==(myBucket().profile.email||""))return window.IntMedBackend.updateEmail(email).then(function(){status.textContent="نام کاربری ذخیره شد. تغییر ایمیل پس از تأیید لینک‌های ایمیل انجام می‌شود؛ سپس دوباره وارد شوید.";});
      status.textContent="اطلاعات حساب ذخیره شد؛ شناسه و اطلاعات مطالعه تغییر نکرده‌اند ✓";
    }).catch(function(e){status.textContent=e.status===409?"این نام کاربری قبلاً انتخاب شده؛ نام دیگری وارد کنید.":e.status===404?"تغییر نام کاربری به نصب فایل setup_services.sql نیاز دارد؛ راهنما در تب مدیریت است.":e.message||"ذخیره ناموفق بود.";}).finally(function(){accountSave.disabled=false;});
  });
  var accountRecovery=document.getElementById("accountRecovery");
  if(accountRecovery)accountRecovery.addEventListener("click",function(){
    var email=myBucket().profile.email;if(!email)return;
    accountRecovery.disabled=true;var status=document.getElementById("accountStatus");
    window.IntMedBackend.resetPassword(email).then(function(){status.textContent="درخواست لینک تنظیم رمز به ایمیل فعلی حساب ارسال شد.";}).catch(function(){status.textContent="ارسال درخواست ناموفق بود.";}).finally(function(){accountRecovery.disabled=false;});
  });
  if(ticketSendBtn){
    ticketSendBtn.addEventListener("click", function(){
      var msg = ticketMessageEl.value.trim();
      if(!msg) return;
      ticketSendBtn.disabled=true;
      sendCenterMessage(CURRENT_USER_ID,msg).then(function(sent){
        if(sent){ticketMessageEl.value="";return;}
        if(!STATE.tickets) STATE.tickets = [];
        STATE.tickets.push({id:"t"+Date.now()+"-"+Math.random().toString(36).slice(2,7),userId:CURRENT_USER_ID,userName:USER_NAMES[CURRENT_USER_ID]||CURRENT_USER_ID,message:msg,createdAt:new Date().toISOString(),read:false});
        ticketMessageEl.value="";scheduleFlush(300);renderTicketHistory();
      }).catch(function(error){alert(error.message||"ارسال پیام انجام نشد.");}).finally(function(){ticketSendBtn.disabled=false;});
    });
  }
  if(adminTabUsers){
    adminTabUsers.addEventListener("click", function(){
      adminTabUsers.classList.add("active");
      adminTabTickets.classList.remove("active");
      adminUsersPanel.style.display = "";
      adminTicketsPanel.style.display = "none";
      var messagesQuick=document.getElementById('messagesQuickBtn');if(messagesQuick)messagesQuick.classList.remove('active');
    });
    adminTabTickets.addEventListener("click", function(){
      adminTabTickets.classList.add("active");
      adminTabUsers.classList.remove("active");
      adminTicketsPanel.style.display = "";
      adminUsersPanel.style.display = "none";
      var messagesQuick=document.getElementById('messagesQuickBtn');if(messagesQuick)messagesQuick.classList.add('active');
    });
  }

  function renderTicketHistory(){
    var root = document.getElementById("ticketHistoryList");
    if(!root) return;
    var mine = (STATE.tickets || []).filter(function(t){ return t.userId === CURRENT_USER_ID; }).slice().reverse();
    if(!mine.length){ root.innerHTML = ""; return; }
    root.innerHTML = '<div class="ticket-history-label">پیام‌های قبلی شما</div>' + mine.map(function(t){
      // An admin-initiated message has no message from the user at all —
      // show it as a standalone message FROM the admin, not as "your own
      // message" with a reply nested under it.
      if(t.fromAdmin){
        return '<div class="ticket-history-item">' +
          '<div class="ticket-history-reply"><b>پیام از مدیر — ' + formatFaDateTime(t.createdAt) + '</b>' + escapeHtml(t.message) + '</div>' +
          '</div>';
      }
      return '<div class="ticket-history-item"><div class="ticket-history-msg">' + escapeHtml(t.message) + '</div>' +
        '<div class="ticket-history-meta">' + formatFaDateTime(t.createdAt) + (t.read ? " · دیده‌شده توسط مدیر" : "") + '</div>' +
        (t.reply ? '<div class="ticket-history-reply"><b>پاسخ مدیر' + (t.replyAt ? " — " + formatFaDateTime(t.replyAt) : "") + '</b>' + escapeHtml(t.reply) + '</div>' : "") +
        '</div>';
    }).join("");
  }

  // Which admin-user accordion rows are currently expanded, keyed by userId —
  // kept outside renderAdminUsers() so re-rendering on every search keystroke
  // doesn't collapse a card the admin just opened.
  var adminUsersOpenIds = {};
  function renderAdminUsers(){
    if(!adminUsersPanel) return;
    var ids = usesPrivateBackend()
      ? Object.keys(STATE.users || {})
      : Object.keys(USER_NAMES).filter(function(id){ return id !== "amir"; });
    var approvedSignupById = {};
    (STATE.signups || []).forEach(function(s){
      if(s.status === "approved" && s.userId){
        approvedSignupById[s.userId] = s;
        if(ids.indexOf(s.userId) === -1) ids.push(s.userId);
      }
    });
    var query = normalizeDigits((adminUserSearchEl && adminUserSearchEl.value) || "").toLowerCase().trim();
    var rows = ids.map(function(id){
      var bucket = STATE.users[id] || {};
      var p = bucket.profile || {};
      var log = bucket.loginLog || [];
      var displayName = USER_NAMES[id] || p.fullName || (approvedSignupById[id] && approvedSignupById[id].fullName) || bucket.backendUsername || id;
      // Static accounts (amir/arash/alisalehi) have their password hash
      // hardcoded in GATE_USERS in this file's own source — nothing in
      // STATE can change how they log in, so the password-change action
      // only makes sense for accounts that came through the signup/approve
      // flow, whose live passwordHash lives in STATE.users[id].
      var isStatic = !usesPrivateBackend() && USER_NAMES.hasOwnProperty(id);
      // The login hash is keyed by whatever username the person actually
      // typed at signup (s.username), not the derived/slugified userId —
      // need this exact string to compute a matching hash for a password
      // change.
      var loginUsername = bucket.backendUsername || (approvedSignupById[id] && approvedSignupById[id].username) || id;
      return {id:id, p:p, log:log, displayName:displayName, isStatic:isStatic, loginUsername:loginUsername, role:bucket.backendRole,approved:bucket.backendApproved,rejected:bucket.backendRejected,canDelete:usesPrivateBackend() && id!==CURRENT_USER_ID && bucket.backendRole!=="admin"};
    });
    var filter=document.getElementById("adminUserStatusFilter");
    if(filter && filter.value!=="all")rows=rows.filter(function(r){return filter.value==='admin'?r.role==='admin':filter.value==='active'?r.approved&&!r.rejected:filter.value==='suspended'?r.rejected:!r.approved&&!r.rejected;});
    if(query){
      rows = rows.filter(function(r){
        var haystack = [r.displayName, r.loginUsername, r.id, r.p.idNumber, r.p.phone, r.p.email, r.p.degree, r.p.specialty, r.p.province]
          .map(function(v){ return normalizeDigits(v || "").toLowerCase(); }).join(" ");
        return haystack.indexOf(query) !== -1;
      });
    }
    var html = rows.map(function(r){
      var count = r.log.length;
      var last = count ? formatFaDateTime(r.log[r.log.length - 1].at) : "هنوز وارد نشده";
      var recent = r.log.slice(-5).reverse().map(function(l){ return formatFaDateTime(l.at); }).join("، ") || "—";
      var isOpen = !!adminUsersOpenIds[r.id];
      return '<div class="admin-user-card' + (isOpen ? " open" : "") + '" data-user-row="' + escapeHtml(r.id) + '">' +
        '<div class="admin-user-head" data-user-toggle="' + escapeHtml(r.id) + '">' +
          '<div class="admin-user-head-left"><span class="admin-user-name">' + escapeHtml(r.displayName) + '</span></div>' +
          '<div class="admin-user-head-right"><span class="account-state">'+(r.role==='admin'?'مدیر':r.approved?'فعال':r.rejected?'معلق':'منتظر تأیید')+'</span><span>' + faDigits(count) + ' ورود</span><span class="admin-user-chev">▾</span></div>' +
        '</div>' +
        '<div class="admin-user-body"><div class="admin-user-body-inner">' +
          '<div class="admin-user-row"><span>نام کاربری:</span><b>' + escapeHtml(r.loginUsername) + '</b></div>' +
          '<div class="admin-user-row"><span>تعداد ورود:</span><b>' + faDigits(count) + '</b></div>' +
          '<div class="admin-user-row"><span>آخرین ورود:</span><b>' + last + '</b></div>' +
          '<div class="admin-user-row admin-user-recent"><span>۵ ورود اخیر:</span><b>' + recent + '</b></div>' +
          (r.canDelete ? '<div class="admin-account-actions">'+
            '<button type="button" data-account-approval="'+escapeHtml(r.id)+'" data-approved="'+String(r.approved===true)+'">'+(r.approved?'تعلیق دسترسی':'تأیید / فعال‌سازی')+'</button>'+
            '<button type="button" data-account-recovery="'+escapeHtml(r.id)+'">ارسال لینک بازیابی</button><span role="status" id="accountAction-'+escapeHtml(r.id)+'"></span></div>' : '') +
          '<div class="admin-user-analytics" data-user-analytics="'+escapeHtml(r.id)+'"></div>'+
          '<div class="admin-user-edit-box">' +
            '<div class="profile-grid"><div class="profile-field"><label for="adminEdit-'+r.id+'-username">نام کاربری</label><input type="text" id="adminEdit-'+r.id+'-username" value="'+escapeHtml(r.loginUsername)+'" autocomplete="off"></div>' + PROFILE_FIELDS.map(function(f){return profileControl('adminEdit-'+r.id+'-',f,r.p[f.key]||'',false);}).join("") +
            '</div>' +
            '<button type="button" class="profile-save-btn admin-user-save-btn" data-save-profile="' + escapeHtml(r.id) + '">ذخیره تغییرات پروفایل</button>' +
            '<span class="admin-user-save-note" id="saveNote-' + escapeHtml(r.id) + '"></span>' +
          '</div>' +
          '<div class="admin-user-pass-box">' +
            (usesPrivateBackend()
              ? '<p class="admin-user-pass-static">بازیابی و تغییر رمز از مسیر امن ایمیل Supabase انجام می‌شود؛ مدیر به رمز فعلی یا جدید دسترسی ندارد.</p>'
              : r.isStatic
              ? '<p class="admin-user-pass-static">رمز این حساب ایستا و داخل کد سایت است — تغییرش یک ویرایش کد لازم دارد، در گفتگو با کلود بخواه.</p>'
              : ('<label for="passBox-' + escapeHtml(r.id) + '">تنظیم رمز عبور جدید برای این کاربر:</label>' +
                 '<input type="text" id="passBox-' + escapeHtml(r.id) + '" placeholder="رمز جدید را بنویس...">' +
                 '<button type="button" class="admin-user-pass-send" data-set-pass="' + escapeHtml(r.id) + '" data-set-pass-username="' + escapeHtml(r.loginUsername) + '">ثبت رمز جدید</button>' +
                 '<span class="admin-user-pass-note" id="passNote-' + escapeHtml(r.id) + '"></span>' +
                 '<p class="admin-user-pass-hint">رمز فعلی هیچ‌جا ذخیره نمی‌شه (حتی برای خودِ مدیر) — فقط می‌تونی رمز جدید تنظیم کنی، نه رمز قبلی رو ببینی.</p>')) +
          '</div>' +
          (r.canDelete ? '<div class="admin-user-delete-box">' +
            '<button type="button" class="admin-user-delete-btn" data-delete-user="' + escapeHtml(r.id) + '" data-delete-name="' + escapeHtml(r.displayName) + '">حذف کاربر از IntMed</button>' +
            '<span role="status" class="admin-user-delete-note" id="deleteNote-' + escapeHtml(r.id) + '"></span></div>' : '') +
          '<div class="admin-user-msg-box">' +
            '<label for="msgBox-' + escapeHtml(r.id) + '">ارسال پیام به ' + escapeHtml(r.displayName) + ':</label>' +
            '<textarea id="msgBox-' + escapeHtml(r.id) + '" placeholder="پیامت رو اینجا بنویس..."></textarea>' +
            '<button type="button" class="admin-user-msg-send" data-send-msg="' + escapeHtml(r.id) + '" data-send-msg-name="' + escapeHtml(r.displayName) + '">ارسال پیام</button>' +
            '<span class="admin-user-msg-note" id="msgNote-' + escapeHtml(r.id) + '"></span>' +
          '</div>' +
        '</div></div>' +
      '</div>';
    }).join("");
    adminUsersPanel.innerHTML = html || '<p class="learn-empty">' + (query ? "کاربری با این مشخصات پیدا نشد." : "هنوز کاربری ثبت نشده.") + '</p>';
    if(window.IntMedRegistration)window.IntMedRegistration.mount(adminUsersPanel);
    adminUsersPanel.querySelectorAll("[data-user-toggle]").forEach(function(head){
      head.addEventListener("click", function(){
        var id = head.getAttribute("data-user-toggle");
        var card = head.closest(".admin-user-card");
        var nowOpen = !card.classList.contains("open");
        adminUsersOpenIds[id] = nowOpen;
        card.classList.toggle("open", nowOpen);
      });
    });
    adminUsersPanel.querySelectorAll("[data-delete-user]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id=btn.getAttribute("data-delete-user"),name=btn.getAttribute("data-delete-name");
        if(!confirm("آیا از حذف کاربر «"+name+"» از IntMed مطمئن هستید؟\nپروفایل، پیشرفت مطالعه، یادداشت‌ها، هایلایت‌ها و پیام‌های او حذف می‌شوند. این کار قابل بازگشت نیست.")) return;
        var note=document.getElementById("deleteNote-"+id);
        btn.disabled=true;btn.textContent="در حال حذف…";
        // Finish in-flight writes before removal so this tab cannot restore data.
        waitForPendingWrites().then(function(){return window.IntMedBackend.deleteUser(id);}).then(function(){
          delete STATE.users[id];delete adminUsersOpenIds[id];
          STATE.tickets=(STATE.tickets||[]).filter(function(t){return t.userId!==id;});
          STATE.signups=(STATE.signups||[]).filter(function(s){return (s.userId||s.id)!==id;});
          renderUserPanel();
        }).catch(function(error){
          btn.disabled=false;btn.textContent="حذف کاربر از IntMed";
          if(note) note.textContent=error.message||"حذف انجام نشد؛ دوباره تلاش کنید.";
        });
      });
    });
    adminUsersPanel.querySelectorAll("[data-account-approval]").forEach(function(button){button.addEventListener("click",function(){
      var id=button.dataset.accountApproval,approved=button.dataset.approved==="true";
      if(approved && !confirm("دسترسی این کاربر تعلیق شود؟ یادداشت‌ها و اطلاعات مطالعهٔ او حذف نمی‌شوند."))return;
      button.disabled=true;var status=document.getElementById("accountAction-"+id);
      window.IntMedBackend.approveUser(id,!approved).then(function(){STATE.users[id].backendApproved=!approved;STATE.users[id].backendRejected=approved;STATE.signups=(STATE.signups||[]).filter(function(s){return (s.userId||s.id)!==id;});renderUserPanel();}).catch(function(e){status.textContent=e.message||"عملیات ناموفق بود.";button.disabled=false;});
    });});
    adminUsersPanel.querySelectorAll("[data-account-recovery]").forEach(function(button){button.addEventListener("click",function(){
      var id=button.dataset.accountRecovery,email=(STATE.users[id].profile||{}).email;if(!email)return;
      if(!confirm("لینک بازیابی رمز به ایمیل ثبت‌شدهٔ این کاربر ارسال شود؟"))return;
      button.disabled=true;var status=document.getElementById("accountAction-"+id);
      status.textContent="در حال درخواست ایمیل بازیابی…";
      window.IntMedBackend.resetPassword(email).then(function(){status.textContent="درخواست بازیابی پذیرفته شد؛ دریافت ایمیل هنوز تأیید نشده است.";}).catch(function(error){
        status.textContent=error&&error.status===429?"سقف ارسال ایمیل پر شده است. تنظیمات سرویس ایمیل را بررسی کنید و فعلاً درخواست را تکرار نکنید.":error&&(error.status===401||error.status===403)?"نشست مدیریت معتبر نیست؛ دوباره وارد شوید.":"ارسال ایمیل انجام نشد. اتصال و تنظیمات سرویس ایمیل را بررسی کنید.";
      }).finally(function(){button.disabled=false;});
    });});
    renderStudyDashboard();
    // Admin edits basic profile fields; verified Auth email stays protected.
    adminUsersPanel.querySelectorAll("[data-save-profile]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id = btn.getAttribute("data-save-profile");
        if(!STATE.users[id]) STATE.users[id] = emptyBucket();
        var p = Object.assign({},STATE.users[id].profile||{}),username=document.getElementById("adminEdit-"+id+"-username").value.trim().toLowerCase();
        PROFILE_FIELDS.forEach(function(f){
          var input = document.getElementById("adminEdit-" + id + "-" + f.key);
          if(input) p[f.key] = input.value.trim();
        });
        var note = document.getElementById("saveNote-" + id);
        var lists=window.IntMedRegistration;
        if(!p.fullName){note.textContent="نام و نام خانوادگی الزامی است.";return;}
        if(!/^[a-z0-9_.-]{3,64}$/.test(username)){note.textContent="نام کاربری نامعتبر است.";return;}
        if(lists&&p.degree){var education=lists.validEducation(p.degree,p.specialty,p.province,{allowLegacyResident:true});if(!education.valid){note.textContent=education.errors[0];return;}p.degree=education.degree;p.specialty=education.specialty;}
        var emailInput=document.getElementById("adminEdit-"+id+"-email");if(emailInput&&!emailInput.reportValidity())return;
        btn.disabled=true;note.textContent="در حال ذخیره…";
        window.IntMedBackend.adminUpdateUser(id,p,username,p.email).then(function(result){
          p.updatedAt=new Date().toISOString();STATE.users[id].profile=p;STATE.users[id].backendUsername=username;syncProfileToSheet(id,p);note.textContent="تمام اطلاعات حساب ذخیره شد ✓";adminUsersOpenIds[id]=true;setTimeout(renderAdminUsers,700);
        }).catch(function(error){note.textContent=error.status===409?"این نام کاربری یا ایمیل قبلاً استفاده شده است.":error.message||"ذخیره انجام نشد.";}).finally(function(){btn.disabled=false;});
      });
    });
    // Sets a brand-new password hash — never reads or stores the old
    // plaintext password anywhere, including here. The hash is keyed by the
    // same (username, password) pair the login form hashes, so it has to
    // use the original signup username (data-set-pass-username), not the
    // derived userId.
    adminUsersPanel.querySelectorAll("[data-set-pass]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id = btn.getAttribute("data-set-pass");
        var username = btn.getAttribute("data-set-pass-username");
        var input = document.getElementById("passBox-" + id);
        var note = document.getElementById("passNote-" + id);
        var newPass = input ? normalizeDigits(input.value) : "";
        if(!newPass){
          if(note) note.textContent = "اول رمز جدید رو بنویس.";
          return;
        }
        if(!STATE.users[id]) STATE.users[id] = emptyBucket();
        var newHash = fnv1aHex(username + ":" + newPass);
        STATE.users[id].passwordHash = newHash;
        // Also update the original signup record's hash — the dynamic
        // login check falls back to it for approved signups predating this
        // field, and leaving it stale would let the OLD password keep
        // working forever alongside the new one. Caught via testing.
        var signupRecord = (STATE.signups || []).find(function(s){ return s.userId === id; });
        if(signupRecord) signupRecord.hash = newHash;
        scheduleFlush(200);
        if(input) input.value = "";
        if(note) note.textContent = "رمز جدید ثبت شد ✓";
      });
    });
    adminUsersPanel.querySelectorAll("[data-send-msg]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id = btn.getAttribute("data-send-msg");
        var name = btn.getAttribute("data-send-msg-name");
        var textarea = document.getElementById("msgBox-" + id);
        var note = document.getElementById("msgNote-" + id);
        var msg = textarea ? textarea.value.trim() : "";
        if(!msg){
          if(note) note.textContent = "اول پیام رو بنویس.";
          return;
        }
        btn.disabled=true;if(note)note.textContent="در حال ارسال…";
        sendCenterMessage(id,msg).then(function(sent){
          if(!sent){
            if(!STATE.tickets)STATE.tickets=[];
            STATE.tickets.push({id:"t"+Date.now()+"-"+Math.random().toString(36).slice(2,7),userId:id,userName:name,message:msg,fromAdmin:true,createdAt:new Date().toISOString(),read:true});
            scheduleFlush(200);renderAdminTickets();
          }
          if(textarea)textarea.value="";
          if(note)note.textContent="ارسال شد ✓ — در تب «پیام‌ها و تیکت‌ها» هم ثبت شد.";
        }).catch(function(error){if(note)note.textContent=error.message||"ارسال انجام نشد.";}).finally(function(){btn.disabled=false;});
      });
    });
  }
  if(adminUserSearchEl){
    adminUserSearchEl.addEventListener("input", function(){ renderAdminUsers(); });
  }

  function renderAdminTickets(){
    updateManagementBadge();
    if(!adminTicketsPanel) return;
    var list = (STATE.tickets || []).slice().reverse();
    var unreadCount = list.filter(function(t){ return !t.read; }).length;
    if(adminTicketBadge){
      if(unreadCount){ adminTicketBadge.textContent = faDigits(unreadCount); adminTicketBadge.style.display = ""; }
      else { adminTicketBadge.style.display = "none"; }
    }
    if(!list.length){ adminTicketsPanel.innerHTML = '<p class="learn-empty">پیامی ثبت نشده.</p>'; return; }
    adminTicketsPanel.innerHTML = list.map(function(t){
      // Admin-initiated outbound messages (sent from the per-user "ارسال
      // پیام" box) are a read-only record here — there's nothing to mark
      // read or reply to, it's just proof the send actually went through.
      if(t.fromAdmin){
        return '<div class="admin-ticket-item sent" data-ticket-id="' + escapeHtml(t.id) + '">' +
          '<div class="admin-ticket-from">شما → ' + escapeHtml(t.userName || t.userId) + '</div>' +
          '<div class="admin-ticket-msg">' + escapeHtml(t.message) + '</div>' +
          '<div class="admin-ticket-meta"><span>' + formatFaDateTime(t.createdAt) + '</span></div>' +
          '</div>';
      }
      return '<div class="admin-ticket-item' + (t.read ? "" : " unread") + '" data-ticket-id="' + escapeHtml(t.id) + '">' +
        '<div class="admin-ticket-from">' + escapeHtml(t.userName || t.userId) + '</div>' +
        '<div class="admin-ticket-msg">' + escapeHtml(t.message) + '</div>' +
        '<div class="admin-ticket-meta"><span>' + formatFaDateTime(t.createdAt) + '</span>' +
        (t.read ? "" : '<button type="button" class="admin-ticket-mark-btn" data-mark-read="' + escapeHtml(t.id) + '">دیده شد</button>') +
        '</div>' +
        '<div class="admin-ticket-reply-box">' +
          '<label for="replyBox-' + escapeHtml(t.id) + '">' + (t.reply ? "ویرایش پاسخ:" : "پاسخ به این پیام:") + '</label>' +
          '<textarea id="replyBox-' + escapeHtml(t.id) + '" placeholder="پاسخت رو اینجا بنویس...">' + escapeHtml(t.reply || "") + '</textarea>' +
          '<button type="button" class="admin-ticket-reply-send" data-reply-ticket="' + escapeHtml(t.id) + '">ارسال پاسخ</button>' +
          '<span class="admin-ticket-reply-note" id="replyNote-' + escapeHtml(t.id) + '"></span>' +
        '</div>' +
        '</div>';
    }).join("");
    adminTicketsPanel.querySelectorAll("[data-mark-read]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id = btn.getAttribute("data-mark-read");
        var t = (STATE.tickets || []).find(function(x){ return x.id === id; });
        if(!t)return;
        if(t._normalized){
          btn.disabled=true;window.IntMedBackend.markConversationRead(t._conversationId,t._lastMessageId||t._messageId).then(loadMessageCenter).catch(function(error){alert(error.message||"ثبت وضعیت خوانده‌شدن انجام نشد.");}).finally(function(){btn.disabled=false;});
        }else{t.read=true;scheduleFlush(200);renderAdminTickets();}
      });
    });
    // Sending a reply used to just silently re-render — if the typed text
    // matched what was already there (e.g. re-sending, or the admin can't
    // tell at a glance that the textarea's content is now "saved" rather
    // than "still just typed"), it could look exactly like nothing
    // happened. Same for an empty textarea, which used to no-op with zero
    // feedback. Both now show a note next to the button either way.
    adminTicketsPanel.querySelectorAll("[data-reply-ticket]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id = btn.getAttribute("data-reply-ticket");
        var t = (STATE.tickets || []).find(function(x){ return x.id === id; });
        if(!t) return;
        var textarea = document.getElementById("replyBox-" + id);
        var note = document.getElementById("replyNote-" + id);
        var reply = textarea ? textarea.value.trim() : "";
        if(!reply){
          if(note){ note.textContent = "اول پاسخ رو بنویس."; note.classList.add("warn"); }
          return;
        }
        if(t._normalized){
          btn.disabled=true;if(note){note.classList.remove("warn");note.textContent="در حال ارسال…";}
          window.IntMedBackend.sendMessage(t._conversationId,null,reply,messageRequestId()).then(function(){return window.IntMedBackend.markConversationRead(t._conversationId,t._lastMessageId||t._messageId);}).then(loadMessageCenter).then(function(){if(note)note.textContent="ارسال شد ✓";}).catch(function(error){if(note){note.classList.add("warn");note.textContent=error.message||"ارسال انجام نشد.";}}).finally(function(){btn.disabled=false;});
          return;
        }
        t.reply=reply;t.replyAt=new Date().toISOString();t.read=true;scheduleFlush(200);
        if(note){note.classList.remove("warn");note.textContent="ارسال شد ✓";}
        // Delay the re-render so the "ارسال شد ✓" note is actually visible
        // for a moment — renderAdminTickets() replaces this whole box's
        // markup (including this note), so firing it immediately would
        // wipe the confirmation in the same tick, which is exactly the
        // "I clicked and nothing seemed to happen" symptom this is fixing.
        setTimeout(renderAdminTickets, 900);
      });
    });
  }

  // Known, taken userIds — the static accounts plus every signup already
  // approved — used to keep a newly-approved signup's derived id from
  // colliding with an existing one.
  function knownUserIds(){
    var ids = Object.keys(USER_NAMES).slice();
    (STATE.signups || []).forEach(function(s){
      if(s.status === "approved" && s.userId && ids.indexOf(s.userId) === -1) ids.push(s.userId);
    });
    return ids;
  }
  function deriveUserId(username){
    var base = normalizeDigits(username).toLowerCase().replace(/[^a-z0-9]/g, "") || ("u" + Date.now());
    var taken = knownUserIds();
    var candidate = base, n = 2;
    while(taken.indexOf(candidate) !== -1){ candidate = base + n; n++; }
    return candidate;
  }

  function renderAdminSignups(){
    var root = document.getElementById("adminSignupsList");
    if(!root) return;
    var pending = (STATE.signups || []).filter(function(s){ return s.status === "pending"; }).slice().reverse();
    if(!pending.length){ root.innerHTML = ""; return; }
    root.innerHTML = pending.map(function(s){
      return '<div class="admin-signup-pending" data-signup-id="' + escapeHtml(s.id) + '">' +
        '<div class="admin-signup-pending-icon">⚠</div>' +
        '<div class="admin-signup-pending-body">' +
          '<b>درخواست ثبت‌نام: ' + escapeHtml(s.fullName || s.username) + '</b>' +
          'نام کاربری: ' + escapeHtml(s.username) + ' — مدرک: ' + (escapeHtml(s.degree) || '—') +
          ' — رشته: ' + (escapeHtml(s.specialty) || '—') + ' — استان: ' + (escapeHtml(s.province) || '—') +
          ' — کد نظام/دانشجویی: ' + (escapeHtml(s.idNumber) || '—') + '<br>' +
          'موبایل: ' + escapeHtml(s.mobile || '—') + ' — ایمیل: ' + (escapeHtml(s.email) || '—') +
          '<br>' + formatFaDateTime(s.createdAt) +
        '</div>' +
        '<div class="admin-signup-pending-actions">' +
          '<button type="button" class="admin-signup-approve-btn" data-approve-signup="' + escapeHtml(s.id) + '">تایید</button>' +
          '<button type="button" class="admin-signup-reject-btn" data-reject-signup="' + escapeHtml(s.id) + '">رد</button>' +
        '</div>' +
      '</div>';
    }).join("");
    root.querySelectorAll("[data-approve-signup]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id = btn.getAttribute("data-approve-signup");
        var s = (STATE.signups || []).find(function(x){ return x.id === id; });
        if(!s) return;
        if(usesPrivateBackend()){
          window.IntMedBackend.approveUser(s.userId || s.id, true).then(function(){
            s.status = "approved";
            var bucket=STATE.users[s.userId||s.id];if(bucket){bucket.backendApproved=true;bucket.backendRejected=false;}
            renderUserPanel();
          }).catch(function(){ alert("تأیید حساب ناموفق بود."); });
          return;
        }
        var userId = deriveUserId(s.username);
        s.status = "approved";
        s.userId = userId;
        s.decidedAt = new Date().toISOString();
        STATE.users[userId] = emptyBucket();
        STATE.users[userId].profile = {
          fullName: s.fullName || "", degree: s.degree || "", idNumber: s.idNumber || "",
          phone: s.mobile || "", email: s.email || "",
          updatedAt: new Date().toISOString()
        };
        // Live, changeable copy of the login hash — see the "تغییر رمز
        // عبور" admin action below, and the dynamic-login-check in the
        // login-gate IIFE which checks this field first.
        STATE.users[userId].passwordHash = s.hash;
        scheduleFlush(200);
        renderAdminSignups();
        renderAdminUsers();
      });
    });
    root.querySelectorAll("[data-reject-signup]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id = btn.getAttribute("data-reject-signup");
        var s = (STATE.signups || []).find(function(x){ return x.id === id; });
        if(!s) return;
        if(!confirm("درخواست ثبت‌نام «" + (s.fullName || s.username) + "» رد بشه؟")) return;
        if(usesPrivateBackend()){
          window.IntMedBackend.approveUser(s.userId || s.id, false).then(function(){
            s.status = "rejected";
            var bucket=STATE.users[s.userId||s.id];if(bucket){bucket.backendApproved=false;bucket.backendRejected=true;}
            renderUserPanel();
          }).catch(function(){ alert("رد حساب ناموفق بود."); });
          return;
        }
        s.status = "rejected";
        s.decidedAt = new Date().toISOString();
        scheduleFlush(200);
        renderAdminSignups();
      });
    });
  }

  var adminAddSignupToggle = document.getElementById("adminAddSignupToggle");
  var adminSignupForm = document.getElementById("adminSignupForm");
  if(adminAddSignupToggle){
    adminAddSignupToggle.addEventListener("click", function(){
      var open = adminSignupForm.style.display !== "none";
      adminSignupForm.style.display = open ? "none" : "";
      adminAddSignupToggle.textContent = open ? "+ افزودن درخواست ثبت‌نام" : "− بستن فرم";
    });
  }
  var adminSignupSubmit = document.getElementById("adminSignupSubmit");
  if(adminSignupSubmit){
    // Admin-direct entry is approved immediately, not staged as "pending" —
    // unlike the public عضویت form (an anonymous, unverified self-report
    // relayed over WhatsApp/copy), the admin typing this in themselves *is*
    // the verification step, so a second "تایید" click was pure friction
    // and, if forgotten, left the person stuck unable to log in with no
    // visible row anywhere in "کاربران" (which only lists approved
    // signups). Per explicit user request 2026-10-05: approve on first
    // submission here. renderAdminSignups()/the pending approve-reject UI
    // stays in place for any signup that is somehow ever queued pending
    // (defensive only — nothing currently creates one in that state).
    adminSignupSubmit.addEventListener("click", function(){
      var username = normalizeDigits(document.getElementById("adminSignupUser").value).toLowerCase().trim();
      var password = normalizeDigits(document.getElementById("adminSignupPass").value);
      var fullName = document.getElementById("adminSignupFullName").value.trim();
      var degree = document.getElementById("adminSignupDegree").value.trim();
      var idNumber = document.getElementById("adminSignupIdNumber").value.trim();
      var mobile = normalizeDigits(document.getElementById("adminSignupMobile").value).trim();
      var email = document.getElementById("adminSignupEmail").value.trim();
      if(!username || !password || !fullName){ alert("نام کاربری، رمز عبور و نام الزامی‌اند."); return; }
      if(!STATE.signups) STATE.signups = [];
      var userId = deriveUserId(username);
      var nowIso = new Date().toISOString();
      STATE.signups.push({
        id: "su" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
        username: username, hash: fnv1aHex(username + ":" + password),
        fullName: fullName, degree: degree, idNumber: idNumber, mobile: mobile, email: email,
        status: "approved", userId: userId, createdAt: nowIso, decidedAt: nowIso
      });
      STATE.users[userId] = emptyBucket();
      STATE.users[userId].profile = {
        fullName: fullName, degree: degree, idNumber: idNumber,
        phone: mobile, email: email, updatedAt: nowIso
      };
      STATE.users[userId].passwordHash = fnv1aHex(username + ":" + password);
      ["adminSignupUser","adminSignupPass","adminSignupFullName","adminSignupDegree","adminSignupIdNumber","adminSignupMobile","adminSignupEmail"].forEach(function(id){
        document.getElementById(id).value = "";
      });
      adminSignupForm.style.display = "none";
      adminAddSignupToggle.textContent = "+ افزودن درخواست ثبت‌نام";
      scheduleFlush(200);
      renderFavoriteStats();
      renderAdminSignups();
      renderAdminUsers();
      alert("کاربر «" + fullName + "» ساخته شد و همین الان می‌تواند با همین نام کاربری/رمز وارد شود.");
    });
  }

  function renderUserPanel(){
    var isAdmin = usesPrivateBackend() ? myBucket().backendRole === "admin" : CURRENT_USER_ID === "amir";
    renderStudyDashboard();
    var profileCard = document.getElementById("userProfileCard");
    var adminCard = document.getElementById("adminPanelCard");
    if(profileCard) profileCard.style.display = "";
    var managementButton=document.getElementById("tabBtnManagement");if(managementButton)managementButton.hidden=!isAdmin;
    updateManagementBadge();
    if(isAdmin)renderMyProfileFields();
    if(profileCard){var ownTicket=profileCard.querySelector('.ticket-box');if(ownTicket)ownTicket.style.display=isAdmin?'none':'';}
    if(adminCard) adminCard.style.display = isAdmin ? "" : "none";
    if(isAdmin){
      if(usesPrivateBackend()){
        if(adminAddSignupToggle) adminAddSignupToggle.style.display = "none";
        if(adminSignupForm) adminSignupForm.style.display = "none";
      }
      renderFavoriteStats();
      renderAdminSignups();
      renderAdminUsers();
      renderAdminTickets();
    } else {
      renderMyProfileFields();
      renderTicketHistory();
    }
  }

  var ghModal = document.getElementById("ghModal");
  var ghPatInput = document.getElementById("ghPatInput");
  var ghModalErr = document.getElementById("ghModalErr");
  var ghConnectBtn = document.getElementById("ghConnectBtn");
  var ghPatDisconnectBtn = document.getElementById("ghPatDisconnect");

  function updateGhBtn(){
    if(usesPrivateBackend() || !legacySyncAllowed()){
      ghModal.style.display = "none";
      ghConnectBtn.style.display = "none";
      return;
    }
    ghConnectBtn.style.display = "";
    ghConnectBtn.textContent = getPat() ? "⚙ تنظیمات همگام‌سازی" : "اتصال برای ذخیره‌سازی";
  }
  ghConnectBtn.addEventListener("click", function(){
    if(usesPrivateBackend() || !legacySyncAllowed()) return;
    ghModalErr.textContent = "";
    ghPatInput.value = "";
    ghPatDisconnectBtn.style.display = getPat() ? "" : "none";
    var adminInstr = document.getElementById("ghAdminInstructions");
    if(adminInstr) adminInstr.style.display = (CURRENT_USER_ID === "amir") ? "" : "none";
    ghModal.style.display = "flex";
  });
  var connectReminderBtn = document.getElementById("connectReminderBtn");
  if(connectReminderBtn) connectReminderBtn.addEventListener("click", function(){
    if(usesPrivateBackend()){
      if(!window.IntMedBackend.session() || document.getElementById("connStatus").textContent.indexOf("نشست") !== -1){ location.reload(); return; }
      if(dirty || flushing){ doFlush(); } else { connectGithub(); }
      return;
    }
    ghConnectBtn.click();
  });
  window.addEventListener("online", function(){
    if(!usesPrivateBackend() || !hasPersistenceCredentials()) return;
    if(dirty || flushing){ doFlush(); } else { connectGithub(); }
  });
  document.getElementById("ghPatCancel").addEventListener("click", function(){ ghModal.style.display = "none"; });
  document.getElementById("ghPatSave").addEventListener("click", function(){
    if(usesPrivateBackend() || !legacySyncAllowed()) return;
    var v = ghPatInput.value.trim();
    if(!v){ ghModalErr.textContent = "توکن را وارد کن."; return; }
    setPat(v);
    ghModal.style.display = "none";
    updateGhBtn();
    connectGithub();
  });
  ghPatDisconnectBtn.addEventListener("click", function(){
    if(!confirm("اتصال این دستگاه قطع بشه؟ (داده‌ها ذخیره‌شده می‌مونن، فقط این دستگاه دیگه باهاشون همگام نمی‌شه)")) return;
    setPat("");
    ghModal.style.display = "none";
    setConn("nopat");
    updateGhBtn();
  });

  function loadSingleTopic(topicId){
    if(topicLoadPromises[topicId]) return topicLoadPromises[topicId];
    if(contentMap[topicId]) return Promise.resolve(contentMap[topicId]);
    var metadata = contentManifest.topics && contentManifest.topics[topicId];
    if(!metadata) return Promise.reject(new Error("missing topic metadata"));
    topicLoadPromises[topicId] = publicContentJson(metadata.path + "?v=" + metadata.sha256).then(function(payload){
      contentMap[topicId] = payload;updateLearnCounts(topicId);updateContentBadge(topicId);return payload;
    }).catch(function(error){delete topicLoadPromises[topicId];throw error;});
    return topicLoadPromises[topicId];
  }
  function ensureTopicLoaded(topicId,type){
    return loadSingleTopic(topicId).then(function(){
      var payload=effectiveTopicContent(topicId),dependencies = [];
      ["mcq","kfPmp"].forEach(function(field){
        if(type && field !== type)return;
        (payload[field] || []).forEach(function(item){
          [item].concat(item.steps || []).forEach(function(part){
            var ref=part.imageRef;
            if(ref && ref.topicId !== topicId && dependencies.indexOf(ref.topicId) === -1) dependencies.push(ref.topicId);
          });
        });
      });
      return Promise.all(dependencies.map(loadSingleTopic)).then(function(){return payload;});
    });
  }

  function publicContentJson(path){
    var controller=typeof AbortController === "function" ? new AbortController() : null,timer;
    var timeoutMs=Math.max(1,Number((window.INTMED_CONFIG||{}).contentTimeoutMs)||9000);
    var expired=new Promise(function(resolve,reject){timer=setTimeout(function(){if(controller)controller.abort();reject(new Error("public content timeout"));},timeoutMs);});
    // Keep the deadline alive until JSON is fully read. Headers alone do not
    // establish that a filtered/half-open mobile route can deliver its body.
    var response=fetch(path,{cache:"no-cache",...(controller?{signal:controller.signal}:{})}).then(function(r){if(!r.ok)throw new Error("content "+r.status);return r.json();});
    return Promise.race([response,expired]).finally(function(){clearTimeout(timer);});
  }
  var educationLoadPromise=null,educationReady=false;
  function loadEducation(){
    if(educationReady)return Promise.resolve();
    if(educationLoadPromise)return educationLoadPromise;
    var root=document.getElementById("topicsRoot");
    root.innerHTML='<div class="learn-empty" role="status">در حال دریافت فهرست مباحث…</div>';
    function attempt(number){
      return Promise.all([publicContentJson("content/taxonomy.json"),publicContentJson("content/manifest.json")]).then(function(results){
        if(!results[0]||!Array.isArray(results[0].categories)||!results[0].categories.length||!results[1]||!results[1].topics||typeof results[1].topics!=="object")throw new Error("invalid content index");
        return results;
      }).catch(function(error){
        if(number>=1)throw error;
        return new Promise(function(resolve){setTimeout(resolve,Math.max(1,Number((window.INTMED_CONFIG||{}).contentRetryDelayMs)||500));}).then(function(){return attempt(number+1);});
      });
    }
    educationLoadPromise=attempt(0).then(function(results){
      TOPICS = (results[0].categories || []).map(function(category){
        return {id:category.id, color:category.color, label:category.label, subs:category.topics || []};
      });
      contentManifest = results[1] || {topics:{}};
      buildTopicsUI();
      setupEducationSearch();
      allTopicIds.forEach(function(id){
        updateLearnCounts(id);
        updateContentBadge(id);
      });
      TOPICS.forEach(updateCatContentBadge);
      updateGhBtn();
      renderUserPanel();
      educationReady=true;
      if(stateLoaded)applyLoadedState();else refreshAll();
    }).catch(function(){
      root.innerHTML='<div class="learn-empty" role="alert"><p>دریافت فهرست مباحث کامل نشد. نیازی به ورود دوباره نیست؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.</p><button type="button" id="educationRetry" class="secondary-action">تلاش مجدد برای دریافت مباحث</button></div>';
      document.getElementById("educationRetry").addEventListener("click",loadEducation);
    }).finally(function(){educationLoadPromise=null;});
    return educationLoadPromise;
  }
  (function init(){
    // Private sync and public navigation have independent failures. Do not
    // leave the account indicator on "connecting" while a public file stalls.
    if(hasPersistenceCredentials()){connectGithub();}else{setConn("nopat");}
    loadEducation();
  })();

  // ---------------------------------------------------------------
  // Learn panels (flashcards / mcq / KF&PMP / images / tables)
  // ---------------------------------------------------------------
  function updateLearnCounts(topicId){
    var data = effectiveTopicContent(topicId);
    var counts = (contentManifest.topics && contentManifest.topics[topicId] && contentManifest.topics[topicId].counts) || {};
    LEARN_TYPES.forEach(function(lt){
      var personal=getHighlights(topicId),topicState=(myBucket().itemState||{})[topicId]||{};
      var n = lt.key === "highlights" ? personal.filter(function(h){return h&&h.quote;}).length
        : lt.key === "notes" ? personal.filter(function(h){return h&&h.note;}).length+(String(topicState.note||"").trim()?1:0)
        : data[lt.key] ? data[lt.key].length : (counts[lt.key] || 0);
      var el = document.querySelector('[data-lc="'+topicId+'-'+lt.key+'"]');
      if(el) el.textContent = n ? faDigits(n) : "";
    });
  }

  function parseMdTable(md){
    var lines = String(md||"").trim().split("\n").filter(function(l){ return l.trim(); });
    if(lines.length < 2) return null;
    var rows = lines.filter(function(l, i){ return i !== 1; }).map(function(l){
      return l.trim().replace(/^\||\|$/g, "").split("|").map(function(c){ return c.trim(); });
    });
    return rows;
  }

  // ---------------------------------------------------------------
  // Highlights / notes (lesson prose, flashcard backs, table cells).
  // Anchored by (topicId, locKey, quote, occurrence) — a stable id where
  // one exists (flashcard id), otherwise a position key (section/row/col
  // index). If the underlying content text changes later, an orphaned
  // highlight just silently stops re-attaching on render — it still
  // exists in storage (visible via "هایلایت‌های من"), it just won't
  // show as a <mark> anymore.
  // ---------------------------------------------------------------
  function getHighlights(topicId){ return myBucket().highlights[topicId] || []; }
  function ensureHighlightsArr(topicId){
    var hl = myBucket().highlights;
    if(!hl[topicId]) hl[topicId] = [];
    return hl[topicId];
  }
  function makeHlId(){ return "h" + Date.now().toString(36) + Math.random().toString(36).slice(2,7); }

  function nthIndexOf(fullText, quote, n){
    var idx = -1;
    for(var i=0;i<=n;i++){
      idx = fullText.indexOf(quote, idx+1);
      if(idx === -1) return -1;
    }
    return idx;
  }
  function countOccurrencesBefore(fullText, quote, beforeIndex){
    var count = 0, idx = fullText.indexOf(quote);
    while(idx !== -1 && idx < beforeIndex){ count++; idx = fullText.indexOf(quote, idx+1); }
    return count;
  }

  function buildHighlightedFragment(fullText, list){
    var ranges = [], i;
    for(i=0;i<list.length;i++){
      var h = list[i];
      var start = nthIndexOf(fullText, h.quote, h.occurrence || 0);
      if(start === -1) continue; // anchor lost (source text changed since this highlight was made)
      ranges.push({start:start, end:start + h.quote.length, h:h});
    }
    ranges.sort(function(a,b){ return a.start - b.start; });
    var clean = [], lastEnd = -1;
    for(i=0;i<ranges.length;i++){
      if(ranges[i].start >= lastEnd){ clean.push(ranges[i]); lastEnd = ranges[i].end; }
    }
    var frag = document.createDocumentFragment();
    var cursor = 0;
    clean.forEach(function(r){
      if(r.start > cursor) frag.appendChild(document.createTextNode(fullText.slice(cursor, r.start)));
      var mark = document.createElement("mark");
      mark.className = "hl hl-" + (r.h.color || "yellow") + (r.h.note ? " hl-noted" : "");
      mark.textContent = fullText.slice(r.start, r.end);
      mark.dataset.hlId = r.h.id;
      if(r.h.note) mark.title = r.h.note;
      frag.appendChild(mark);
      cursor = r.end;
    });
    if(cursor < fullText.length) frag.appendChild(document.createTextNode(fullText.slice(cursor)));
    return frag;
  }

  function applyHighlightsToContainer(container, topicId, locKey){
    var fullText = container.dataset.hlRawText;
    if(fullText == null) return;
    var aliases = (container.dataset.hlAliases || "").split("|").filter(Boolean);
    var migrated = false;
    var list = getHighlights(topicId).filter(function(h){
      if(h.loc === locKey) return true;
      if(aliases.indexOf(h.loc) !== -1){ h.loc = locKey; migrated = true; return true; }
      return false;
    });
    if(migrated) scheduleFlush(500);
    container.innerHTML = "";
    if(!list.length){ container.appendChild(document.createTextNode(fullText)); return; }
    container.appendChild(buildHighlightedFragment(fullText, list));
  }

  function offsetWithinContainer(container, targetNode, targetOffset){
    var offset = 0, found = false;
    function walk(node){
      if(found) return;
      if(node.nodeType === 3){
        if(node === targetNode){ offset += targetOffset; found = true; return; }
        offset += node.textContent.length;
      } else {
        for(var i=0;i<node.childNodes.length;i++){ walk(node.childNodes[i]); if(found) return; }
      }
    }
    walk(container);
    return offset;
  }

  function refreshHighlightsListIfOpen(topicId){
    var t = topicEls[topicId];
    if(!t) return;
    updateLearnCounts(topicId);
    if(t.openType === "highlights"||t.openType === "notes") renderLearnPanel(topicId, t.openType);
  }

  function commitHighlight(sel, color, note){
    var list = ensureHighlightsArr(sel.topicId);
    list.push({
      id: makeHlId(),
      loc: sel.locKey,
      quote: sel.quote,
      occurrence: sel.occurrence,
      color: color,
      note: note || "",
      createdAt: new Date().toISOString()
    });
    applyHighlightsToContainer(sel.container, sel.topicId, sel.locKey);
    scheduleFlush(400);
    refreshHighlightsListIfOpen(sel.topicId);
  }

  // --- selection -> floating toolbar ---
  var hlToolbar = document.createElement("div");
  hlToolbar.className = "hl-toolbar";
  hlToolbar.innerHTML =
    '<button type="button" class="hl-swatch hl-yellow" data-color="yellow" title="زرد"></button>' +
    '<button type="button" class="hl-swatch hl-green" data-color="green" title="سبز"></button>' +
    '<button type="button" class="hl-swatch hl-pink" data-color="pink" title="صورتی"></button>' +
    '<button type="button" class="hl-swatch hl-blue" data-color="blue" title="آبی"></button>' +
    '<button type="button" class="hl-swatch hl-purple" data-color="purple" title="بنفش"></button>' +
    '<button type="button" class="hl-swatch hl-orange" data-color="orange" title="نارنجی"></button>' +
    '<button type="button" class="hl-note-btn" id="hlNoteBtn">+ یادداشت</button>';
  document.body.appendChild(hlToolbar);
  hlToolbar.addEventListener('pointerdown',function(event){event.preventDefault();});

  var pendingSelection = null;
  function hideToolbar(){ hlToolbar.style.display = "none"; pendingSelection = null; }

  function findAnnotatable(node){
    while(node && node.nodeType !== 1) node = node.parentNode;
    if(!node || !node.closest) return null;
    return node.closest("[data-hl-loc]");
  }

  document.addEventListener("selectionchange", function(){
    clearTimeout(window.__hlSelTimer);
    window.__hlSelTimer = setTimeout(function(){
      var sel = window.getSelection();
      if(!sel || sel.isCollapsed || sel.rangeCount === 0){ hideToolbar(); return; }
      var c1 = findAnnotatable(sel.anchorNode);
      var c2 = findAnnotatable(sel.focusNode);
      if(!c1 || c1 !== c2){ hideToolbar(); return; }
      var range = sel.getRangeAt(0);
      var fullText = c1.dataset.hlRawText || "";
      var startOff = offsetWithinContainer(c1, range.startContainer, range.startOffset);
      var endOff = offsetWithinContainer(c1, range.endContainer, range.endOffset);
      if(startOff > endOff){ var tmp = startOff; startOff = endOff; endOff = tmp; }
      var quote = fullText.slice(startOff, endOff);
      if(!quote || !quote.trim()){ hideToolbar(); return; }
      pendingSelection = {
        container: c1,
        topicId: c1.dataset.hlTopic,
        locKey: c1.dataset.hlLoc,
        quote: quote,
        occurrence: countOccurrencesBefore(fullText, quote, startOff)
      };
      var rect = range.getBoundingClientRect();
      var coarse=window.matchMedia&&window.matchMedia('(pointer: coarse)').matches;
      if(!coarse){
        hlToolbar.style.position='fixed';
        var width=Math.min(hlToolbar.scrollWidth||260,window.innerWidth-8),left=Math.min(Math.max(4,rect.left),window.innerWidth-width-4),below=rect.bottom+10;
        hlToolbar.style.left=left+'px';hlToolbar.style.top=(below+50<window.innerHeight?below:Math.max(4,rect.top-50))+'px';
      }
      hlToolbar.style.display = "flex";
    }, 180);
  });

  hlToolbar.querySelectorAll(".hl-swatch").forEach(function(btn){
    btn.addEventListener("click", function(){
      if(!pendingSelection) return;
      commitHighlight(pendingSelection, btn.dataset.color, null);
      hideToolbar();
      window.getSelection().removeAllRanges();
    });
  });
  document.getElementById("hlNoteBtn").addEventListener("click", function(){
    if(!pendingSelection) return;
    var noteText = prompt("یادداشت برای این بخش:", "");
    if(noteText === null) return;
    commitHighlight(pendingSelection, "yellow", noteText);
    hideToolbar();
    window.getSelection().removeAllRanges();
  });

  // --- click existing <mark> -> view/edit/delete popover ---
  var hlPopover = document.createElement("div");
  hlPopover.className = "hl-popover";
  hlPopover.innerHTML =
    '<div class="hl-popover-note" id="hlPopoverNote"></div>' +
    '<div class="hl-popover-colors" aria-label="تغییر رنگ هایلایت">' +
      '<button type="button" class="hl-swatch hl-yellow" data-existing-color="yellow" title="زرد"></button><button type="button" class="hl-swatch hl-green" data-existing-color="green" title="سبز"></button><button type="button" class="hl-swatch hl-pink" data-existing-color="pink" title="صورتی"></button><button type="button" class="hl-swatch hl-blue" data-existing-color="blue" title="آبی"></button><button type="button" class="hl-swatch hl-purple" data-existing-color="purple" title="بنفش"></button><button type="button" class="hl-swatch hl-orange" data-existing-color="orange" title="نارنجی"></button>'+
    '</div>'+
    '<div class="hl-popover-actions">' +
      '<button type="button" id="hlPopoverEdit">ویرایش یادداشت</button>' +
      '<button type="button" id="hlPopoverDelete">حذف هایلایت</button>' +
      '<button type="button" id="hlPopoverClose">بستن</button>' +
    '</div>';
  document.body.appendChild(hlPopover);
  var popoverCtx = null;
  function closeHlPopover(){ hlPopover.style.display = "none"; popoverCtx = null; }
  function openHlPopover(mark, topicId, locKey, h, container){
    popoverCtx = {topicId:topicId, locKey:locKey, hlId:h.id, container:container};
    document.getElementById("hlPopoverNote").textContent = h.note ? h.note : "(بدون یادداشت — فقط هایلایت)";
    var rect = mark.getBoundingClientRect();
    hlPopover.style.left = Math.max(4, rect.left + window.scrollX) + "px";
    hlPopover.style.top = (rect.bottom + window.scrollY + 6) + "px";
    hlPopover.style.display = "block";
  }
  function findHl(topicId, hlId){
    var list = getHighlights(topicId);
    for(var i=0;i<list.length;i++){ if(list[i].id === hlId) return list[i]; }
    return null;
  }
  document.getElementById("hlPopoverClose").addEventListener("click", closeHlPopover);
  hlPopover.querySelectorAll('[data-existing-color]').forEach(function(button){button.addEventListener('click',function(){if(!popoverCtx)return;var h=findHl(popoverCtx.topicId,popoverCtx.hlId);if(!h)return;h.color=button.dataset.existingColor;applyHighlightsToContainer(popoverCtx.container,popoverCtx.topicId,popoverCtx.locKey);scheduleFlush(400);refreshHighlightsListIfOpen(popoverCtx.topicId);closeHlPopover();});});
  document.getElementById("hlPopoverEdit").addEventListener("click", function(){
    if(!popoverCtx) return;
    var h = findHl(popoverCtx.topicId, popoverCtx.hlId);
    if(!h) return;
    var v = prompt("یادداشت:", h.note || "");
    if(v === null) return;
    h.note = v;
    applyHighlightsToContainer(popoverCtx.container, popoverCtx.topicId, popoverCtx.locKey);
    scheduleFlush(400);
    refreshHighlightsListIfOpen(popoverCtx.topicId);
    closeHlPopover();
  });
  document.getElementById("hlPopoverDelete").addEventListener("click", function(){
    if(!popoverCtx) return;
    if(!confirm("این هایلایت حذف بشه؟")) return;
    var list = getHighlights(popoverCtx.topicId);
    for(var i=0;i<list.length;i++){
      if(list[i].id === popoverCtx.hlId){ list.splice(i,1); break; }
    }
    applyHighlightsToContainer(popoverCtx.container, popoverCtx.topicId, popoverCtx.locKey);
    scheduleFlush(400);
    refreshHighlightsListIfOpen(popoverCtx.topicId);
    closeHlPopover();
  });
  document.addEventListener("click", function(e){
    if(hlPopover.contains(e.target)) return;
    var mark = e.target.closest ? e.target.closest("mark.hl") : null;
    if(mark){
      var container = mark.closest("[data-hl-loc]");
      if(!container) return;
      var topicId = container.dataset.hlTopic, locKey = container.dataset.hlLoc;
      var h = findHl(topicId, mark.dataset.hlId);
      if(h) openHlPopover(mark, topicId, locKey, h, container);
      return;
    }
    if(!hlToolbar.contains(e.target)) closeHlPopover();
  });

  var imageTabUrls = new WeakMap();
  function getImageTabUrl(img){
    var source = img.sourceUrl || "";
    if(source.indexOf("data:") !== 0) return source;
    var cached = imageTabUrls.get(img);
    if(cached) return cached;
    var comma = source.indexOf(",");
    var mime = source.slice(5, comma).split(";")[0];
    var binary = atob(source.slice(comma + 1));
    var bytes = new Uint8Array(binary.length);
    for(var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    var url = URL.createObjectURL(new Blob([bytes], {type:mime}));
    imageTabUrls.set(img, url);
    return url;
  }
  function appendQuestionFigure(container, item){
    var ref = item.imageRef;
    if(!ref) return;
    var sourceTopic = effectiveTopicContent(ref.topicId);
    var img = (sourceTopic.images || []).find(function(candidate){ return candidate.id === ref.imageId; });
    if(!img || !img.sourceUrl) return;
    var figure = document.createElement("figure");
    figure.className = "img-row question-figure";
    var link = document.createElement("a");
    link.href = getImageTabUrl(img); link.target = "_blank"; link.rel = "noopener";
    link.title = "باز کردن تصویر در تب جدید";
    var image = document.createElement("img");
    image.className = "img-inline"; image.src = img.sourceUrl;
    image.alt = item.imageAlt || "تصویر همراه سؤال"; image.loading = "lazy";
    link.appendChild(image); figure.appendChild(link);
    var caption = document.createElement("figcaption");
    caption.className = "cap-note";
    caption.textContent = "برای بزرگ‌نمایی روی تصویر بزنید. منبع: " + (img.credit ? img.credit + " · " + (img.licenseLabel||"") : "Harrison’s Principles of Internal Medicine, 22nd Edition — Copyright © McGraw Hill.");
    [[img.originUrl,"منبع تصویر"],[img.licenseUrl,"مجوز تصویر"]].forEach(function(pair){if(pair[0]&&/^https?:\/\//.test(pair[0])){var credit=document.createElement("a");credit.href=pair[0];credit.target="_blank";credit.rel="noopener noreferrer";credit.textContent=" · "+pair[1];caption.appendChild(credit);}});
    figure.appendChild(caption); container.appendChild(figure);
  }

  function renderLearnPanel(topicId, type){
    var t = topicEls[topicId];
    if(!t) return;
    var topicState=(myBucket().itemState||{})[topicId]||{},personalHighlights=getHighlights(topicId),data;
    if(type === "highlights") data=personalHighlights.filter(function(h){return h&&h.quote;});
    else if(type === "notes"){
      data=[];
      if(String(topicState.note||"").trim())data.push({id:"topic-note",note:topicState.note,source:"یادداشت کلی مبحث",topicNote:true});
      personalHighlights.forEach(function(h){if(h&&String(h.note||"").trim())data.push({id:h.id,note:h.note,quote:h.quote||"",source:"یادداشت کنار هایلایت",highlight:h});});
    }else data=(effectiveTopicContent(topicId)[type] || []);
    var panel = t.learnPanel;

    if(!data.length){
      panel.innerHTML = type === "highlights"
        ? '<div class="learn-empty">هنوز هایلایتی برای این مبحث نساخته‌اید. متن را در درسنامه، فلش‌کارت، آزمون یا جدول انتخاب کنید.</div>'
        : type === "notes"
        ? '<div class="learn-empty">هنوز یادداشت شخصی برای این مبحث ثبت نشده است. از کادر یادداشت مبحث یا دکمهٔ یادداشت کنار هایلایت استفاده کنید.</div>'
        : '<div class="learn-empty">هنوز محتوایی برای این بخش ساخته نشده. در گفتگو با کلود بگو کجا منبعش رو پیدا کنه یا بساز.</div>';
      return;
    }

    if(type === "highlights"){
      panel.innerHTML = "";
      data.slice().reverse().forEach(function(h){
        var row = document.createElement("div");
        row.className = "hl-list-item hl-list-" + (h.color || "yellow");
        var src = String(h.loc||"").indexOf("lesson:") === 0 ? "درسنامه"
          : (String(h.loc||"").indexOf("fc:") === 0 || String(h.loc||"").indexOf("fc-front:") === 0) ? "فلش‌کارت"
          : String(h.loc||"").indexOf("mcq:") === 0 ? "تست"
          : String(h.loc||"").indexOf("kf:") === 0 ? "KF & PMP"
          : "جدول";
        var quote = document.createElement("div");
        quote.className = "hl-list-quote";
        quote.textContent = "«" + h.quote + "»";
        var meta = document.createElement("div");
        meta.className = "hl-list-meta";
        meta.textContent = src + (h.note ? " · دارای یادداشت شخصی" : "");
        var del = document.createElement("button");
        del.type = "button"; del.className = "hl-list-del"; del.textContent = "حذف";
        del.addEventListener("click", function(){
          if(!confirm("این هایلایت حذف بشه؟")) return;
          var arr = getHighlights(topicId);
          for(var i=0;i<arr.length;i++){ if(arr[i].id === h.id){ arr.splice(i,1); break; } }
          scheduleFlush(400);
          renderLearnPanel(topicId, "highlights");
          updateLearnCounts(topicId);
        });
        row.appendChild(quote); row.appendChild(meta); row.appendChild(del);
        panel.appendChild(row);
      });
      return;
    }

    if(type === "notes"){
      panel.innerHTML="";
      data.slice().reverse().forEach(function(entry){
        var row=document.createElement("div");row.className="hl-list-item";
        var note=document.createElement("div");note.className="hl-list-quote";note.textContent=entry.note;
        var meta=document.createElement("div");meta.className="hl-list-meta";meta.textContent=entry.source;
        row.append(note,meta);
        if(entry.quote){var context=document.createElement("blockquote");context.className="personal-note-context";context.textContent="متن مرتبط: «"+entry.quote+"»";row.appendChild(context);}
        var edit=document.createElement("button");edit.type="button";edit.className="hl-list-del";edit.textContent="ویرایش";
        edit.addEventListener("click",function(){
          var value=prompt("ویرایش یادداشت:",entry.note);if(value===null)return;
          if(entry.topicNote){writeTopicState(topicId,{status:t.status||"نامشخص",note:value.trim()});t.note.value=value.trim();}
          else{entry.highlight.note=value.trim();scheduleFlush(400);}
          renderLearnPanel(topicId,"notes");updateLearnCounts(topicId);
        });
        row.appendChild(edit);panel.appendChild(row);
      });
      return;
    }

    if(type === "lesson"){
      panel.innerHTML = "";
      data.forEach(function(sec, secIdx){
        if(sec.groupHeader){
          var gwrap = document.createElement("div");
          gwrap.className = "lesson-group-header";
          var gh = document.createElement("div");
          gh.className = "lesson-group-heading";
          gh.textContent = sec.heading;
          gwrap.appendChild(gh);
          if(sec.embedNote){
            var gnote = document.createElement("div");
            gnote.className = "lesson-group-note";
            gnote.textContent = sec.embedNote;
            gwrap.appendChild(gnote);
          }
          panel.appendChild(gwrap);
          return;
        }
        var wrap = document.createElement("div");
        wrap.className = "lesson-section";
        var h = document.createElement("div");
        h.className = "lesson-heading";
        h.textContent = sec.heading;
        wrap.appendChild(h);
        if(sec.embedPath){
          if(sec.embedNote){
            var note = document.createElement("div");
            note.className = "lesson-embed-note";
            note.textContent = sec.embedNote;
            wrap.appendChild(note);
          }
          var iframe = document.createElement("iframe");
          iframe.className = "lesson-embed-frame";
          iframe.src = sec.embedPath;
          iframe.loading = "lazy";
          wrap.appendChild(iframe);
        } else {
          var body = document.createElement("div");
          body.className = "lesson-body";
          var paragraphs = sec.paragraphs || String(sec.body || "").split(/\n\s*\n/).map(function(text, index){
            return {id:(sec.id || ("section-" + secIdx)) + "-p" + (index + 1), text:text};
          });
          paragraphs.forEach(function(para, paraIdx){
            var trimmed = String(para.text || "").trim();
            if(!trimmed) return;
            var p = document.createElement("p");
            var locKey = "lesson:" + (sec.id || secIdx) + ":" + (para.id || paraIdx);
            p.dataset.hlRawText = trimmed;
            p.dataset.hlLoc = locKey;
            p.dataset.hlAliases = para.legacyLoc || ("lesson:" + secIdx + ":" + paraIdx);
            p.dataset.hlTopic = topicId;
            applyHighlightsToContainer(p, topicId, locKey);
            body.appendChild(p);
          });
          wrap.appendChild(body);
        }
        panel.appendChild(wrap);
      });
      return;
    }

    if(type === "flashcards"){
      panel.innerHTML = "";
      data.forEach(function(fc, fcIdx){
        var card = document.createElement("div");
        card.className = "fc-card";
        var front = document.createElement("div");
        front.className = "fc-front";
        var fcFrontLocKey = "fc-front:" + (fc.id || fcIdx);
        front.dataset.hlRawText = fc.front;
        front.dataset.hlLoc = fcFrontLocKey;
        if(fc.legacyKey != null) front.dataset.hlAliases = "fc-front:" + fc.legacyKey;
        front.dataset.hlTopic = topicId;
        applyHighlightsToContainer(front, topicId, fcFrontLocKey);
        var backWrap = document.createElement("div");
        backWrap.className = "fc-back";
        backWrap.style.display = "none";
        var fcLocKey = "fc:" + (fc.id || fcIdx);
        backWrap.dataset.hlRawText = fc.back;
        backWrap.dataset.hlLoc = fcLocKey;
        if(fc.legacyKey != null) backWrap.dataset.hlAliases = "fc:" + fc.legacyKey;
        backWrap.dataset.hlTopic = topicId;
        applyHighlightsToContainer(backWrap, topicId, fcLocKey);
        var btn = document.createElement("button");
        btn.type = "button"; btn.className = "fc-reveal"; btn.textContent = "نمایش پاسخ";
        btn.addEventListener("click", function(){
          var showing = backWrap.style.display !== "none";
          backWrap.style.display = showing ? "none" : "block";
          btn.textContent = showing ? "نمایش پاسخ" : "مخفی کردن";
        });
        card.appendChild(front); card.appendChild(btn); card.appendChild(backWrap);
        panel.appendChild(card);
      });
      return;
    }

    if(type === "mcq"){
      panel.innerHTML = "";
      var exams=window.IntMedExams,questions=exams.catalogue(type,effectiveTopicContent(topicId)),attempt=exams.start(topicId,type,questions);
      exams.toolbar(panel,attempt,topicId,type,questions);
      data.forEach(function(q, qIdx){
        var block = document.createElement("div");
        block.className = "mcq-block";block.dataset.questionId=q.id||String(qIdx);
        var qKey = String(q.id || qIdx),saved=exams.response(attempt,qKey),snapshot=attempt&&attempt.questions.find(function(item){return item.id===qKey;}),changed=snapshot&&(snapshot.contentSignature&&q.contentSignature?snapshot.contentSignature!==q.contentSignature:snapshot.label!==q.stem||snapshot.correctIndex!==q.correctIndex||JSON.stringify(snapshot.options)!==JSON.stringify(q.options));
        if(changed){var warning=document.createElement("p");warning.className="section-caption";warning.textContent="نسخهٔ این سؤال تغییر کرده است؛ نتیجهٔ قبلی محفوظ است. برای پاسخ به نسخهٔ تازه، نوبت جدید بسازید.";block.appendChild(warning);}
        var stem = document.createElement("div");
        stem.className = "mcq-stem";
        var stemLocKey = "mcq:" + qKey + ":stem";
        var numberedStem = "سوال " + faDigits(qIdx + 1) + ": " + q.stem;
        stem.dataset.hlRawText = numberedStem;
        stem.dataset.hlLoc = stemLocKey;
        if(q.legacyKey != null) stem.dataset.hlAliases = "mcq:" + q.legacyKey + ":stem";
        stem.dataset.hlTopic = topicId;
        applyHighlightsToContainer(stem, topicId, stemLocKey);
        block.appendChild(stem);
        appendQuestionFigure(block, q);
        var explain = document.createElement("div");
        explain.className = "mcq-explain";
        var explainLocKey = "mcq:" + qKey + ":explain";
        explain.dataset.hlRawText = q.explanation || q.explain || "";
        explain.dataset.hlLoc = explainLocKey;
        if(q.legacyKey != null) explain.dataset.hlAliases = "mcq:" + q.legacyKey + ":explain";
        explain.dataset.hlTopic = topicId;
        if(q.explanation || q.explain) applyHighlightsToContainer(explain, topicId, explainLocKey);
        var feedback=document.createElement("p");feedback.className="mcq-feedback";feedback.setAttribute("role","status");feedback.hidden=true;
        // Structured source evidence remains available to editors, outside the learner's answer explanation.
        function showResult(result){
          block.querySelectorAll(".mcq-opt").forEach(function(button,index){button.disabled=true;if(!changed){button.classList.toggle("correct",index===q.correctIndex);button.classList.toggle("incorrect",index===result.selectedIndex&&!result.correct);button.classList.toggle("chosen",index===result.selectedIndex);}});
          feedback.hidden=false;feedback.classList.toggle("correct",result.correct===true);feedback.classList.toggle("incorrect",result.correct!==true);feedback.textContent=(result.correct?"✓ پاسخ درست ثبت شده است. ":"✕ پاسخ نادرست ثبت شده است. ")+(changed?"صورت یا گزینه‌های سؤال تغییر کرده‌اند؛ برای تمرین تازه نوبت جدید بسازید.":(q.optionExplanations&&q.optionExplanations[result.selectedIndex]||""));
          explain.classList.add("show");var details=block.querySelector(".option-reasons");if(details)details.hidden=false;
        }
        (q.options||[]).forEach(function(opt, idx){
          var ob=document.createElement("button");ob.type="button";ob.className="mcq-opt";ob.textContent=opt;ob.disabled=!!saved||!!changed||!exams.canAnswer(attempt,qKey);
          ob.addEventListener("click",function(){if(!exams.answer(attempt,qKey,idx,idx===q.correctIndex))return;if(window.IntMedDashboard)window.IntMedDashboard.answer(topicId,qKey,idx===q.correctIndex);showResult(exams.response(attempt,qKey));});block.appendChild(ob);
        });
        block.appendChild(feedback);block.appendChild(explain);
        if(q.optionExplanations){var reasons=document.createElement("details");reasons.className="option-reasons";var summary=document.createElement("summary");summary.textContent="تحلیل تمام گزینه‌ها";reasons.appendChild(summary);q.optionExplanations.forEach(function(reason,i){var paragraph=document.createElement("p");paragraph.textContent=faDigits(i+1)+". "+reason;reasons.appendChild(paragraph);});reasons.hidden=true;block.appendChild(reasons);block.querySelectorAll(".mcq-opt").forEach(function(button){button.addEventListener("click",function(){reasons.hidden=false;});});}
        if(saved)showResult(saved);
        panel.appendChild(block);
      });
      return;
    }

    if(type === "kfPmp"){
      panel.innerHTML = "";
      var exams=window.IntMedExams,questions=exams.catalogue(type,effectiveTopicContent(topicId)),attempt=exams.start(topicId,type,questions);exams.toolbar(panel,attempt,topicId,type,questions);
      data.forEach(function(kf, kfIdx){
        var kfKey = kf.id || kfIdx;
        var legacyKfKey = kf.legacyKey != null ? kf.legacyKey : kfKey;
        var block = document.createElement("div");
        block.className = "kfp-block";
        var title = document.createElement("div");
        title.className = "kfp-title"; title.textContent = kf.title;
        block.appendChild(title);
        if(kf.vignette){
          var vig = document.createElement("div");
          vig.className = "kfp-vignette"; vig.textContent = kf.vignette;
          var vigLocKey = "kf:" + kfKey + ":vignette";
          vig.dataset.hlRawText = kf.vignette;
          vig.dataset.hlLoc = vigLocKey;
          vig.dataset.hlTopic = topicId;
          applyHighlightsToContainer(vig, topicId, vigLocKey);
          block.appendChild(vig);
        }
        appendQuestionFigure(block, kf);
        (kf.steps||[]).forEach(function(step, i){
          var stepEl = document.createElement("div");
          stepEl.className = "kfp-step";
          var prompt = document.createElement("div");
          var promptText = (i+1) + ". " + step.prompt;
          prompt.className = "kfp-prompt"; prompt.textContent = promptText;
          var stepKey = step.id || ("step" + i);
          var promptLocKey = "kf:" + kfKey + ":" + stepKey + ":prompt";
          prompt.dataset.hlRawText = promptText;
          prompt.dataset.hlLoc = promptLocKey;
          var legacyStepIndex = step.legacyIndex != null ? step.legacyIndex : i;
          prompt.dataset.hlAliases = "kf:" + legacyKfKey + ":step" + legacyStepIndex + ":prompt";
          prompt.dataset.hlTopic = topicId;
          applyHighlightsToContainer(prompt, topicId, promptLocKey);
          var ans = document.createElement("div");
          ans.className = "kfp-answer"; ans.textContent = step.expectedAnswer;
          var ansLocKey = "kf:" + kfKey + ":" + stepKey + ":answer";
          ans.dataset.hlRawText = step.expectedAnswer;
          ans.dataset.hlLoc = ansLocKey;
          ans.dataset.hlAliases = "kf:" + legacyKfKey + ":step" + legacyStepIndex + ":answer";
          ans.dataset.hlTopic = topicId;
          applyHighlightsToContainer(ans, topicId, ansLocKey);
          var btn = document.createElement("button");
          btn.type = "button"; btn.className = "fc-reveal"; btn.textContent = "نمایش پاسخ";
          btn.addEventListener("click", function(){
            var showing = ans.classList.contains("show");
            ans.classList.toggle("show", !showing);
            btn.textContent = showing ? "نمایش پاسخ" : "مخفی کردن";
          });
          var answerId=String(kfKey)+":"+String(stepKey),saved=exams.response(attempt,answerId),draft=exams.draft(attempt,answerId),input=document.createElement("textarea");input.className="kfp-response";input.setAttribute("aria-label","پاسخ تشریحی شما: "+step.prompt);input.placeholder="پاسخ خودتان را بنویسید…";input.maxLength=20000;input.value=saved?saved.written:(draft.text||"");input.disabled=!!saved||!exams.canAnswer(attempt,answerId);
          input.addEventListener("input",function(){exams.saveDraft(attempt,answerId,input.value);});
          var submit=document.createElement("button");submit.type="button";submit.className="kfp-submit secondary-action";submit.textContent=saved?"پاسخ ثبت شده است":"ثبت پاسخ و مشاهدهٔ پاسخ مرجع";submit.disabled=!!saved||!exams.canAnswer(attempt,answerId);
          var self=document.createElement("div");self.className="kf-self-assessment";self.hidden=!saved;var label=document.createElement("small");label.textContent="پس از مقایسه با پاسخ مرجع، خودتان ارزیابی کنید (نمرهٔ خودکار نیست):";self.appendChild(label);
          [[1,"درست"],[.5,"ناقص"],[0,"نادرست"]].forEach(function(pair){var gradeButton=document.createElement("button");gradeButton.type="button";gradeButton.className="self-grade";gradeButton.textContent=pair[1];gradeButton.dataset.grade=String(pair[0]);var existing=exams.grade(attempt,answerId);gradeButton.disabled=!!existing;gradeButton.classList.toggle("selected",!!existing&&existing.value===pair[0]);gradeButton.addEventListener("click",function(){if(exams.assess(attempt,answerId,pair[0]))self.querySelectorAll("button").forEach(function(button){button.disabled=true;button.classList.toggle("selected",button===gradeButton);});});self.appendChild(gradeButton);});
          submit.addEventListener("click",function(){if(!input.value.trim()){input.focus();return;}if(exams.answer(attempt,answerId,null,null,input.value)){input.disabled=true;submit.disabled=true;submit.textContent="پاسخ ثبت شده است";ans.classList.add("show");btn.textContent="مخفی کردن";self.hidden=false;}});
          if(saved){ans.classList.add("show");btn.textContent="مخفی کردن";}
          stepEl.appendChild(prompt);appendQuestionFigure(stepEl,step);stepEl.append(input,submit,btn,ans,self);
          block.appendChild(stepEl);
        });
        panel.appendChild(block);
      });
      return;
    }

    if(type === "ventSim"){
      panel.innerHTML = "";
      data.forEach(function(sc, scIdx){
        var card = document.createElement("div");
        card.className = "vent-card" + (scIdx === 0 ? " open" : "");

        var head = document.createElement("div");
        head.className = "vent-head";
        var headLeft = document.createElement("div");
        headLeft.className = "vent-head-left";
        var title = document.createElement("span");
        title.className = "vent-title"; title.textContent = sc.disease;
        headLeft.appendChild(title);
        if(sc.supportType){
          var badge = document.createElement("span");
          badge.className = "vent-badge"; badge.textContent = sc.supportType;
          headLeft.appendChild(badge);
        }
        var chev = document.createElement("span");
        chev.className = "vent-chev"; chev.textContent = "▾";
        head.appendChild(headLeft);
        head.appendChild(chev);
        head.addEventListener("click", function(){ card.classList.toggle("open"); });
        card.appendChild(head);

        var body = document.createElement("div");
        body.className = "vent-body";
        var inner = document.createElement("div");
        inner.className = "vent-body-inner";

        if(sc.riskFactors && sc.riskFactors.length){
          var rf = document.createElement("div");
          rf.className = "vent-risk";
          rf.textContent = "عوامل خطر/زمینه: " + sc.riskFactors.join("، ");
          inner.appendChild(rf);
        }
        if(sc.indicationNote){
          var ind = document.createElement("div");
          ind.className = "vent-indication"; ind.textContent = sc.indicationNote;
          inner.appendChild(ind);
        }

        var setTitle = document.createElement("div");
        setTitle.className = "vent-subtitle";
        setTitle.textContent = "مد و تنظیمات اولیه" + (sc.mode ? " — " + sc.mode : "");
        inner.appendChild(setTitle);

        var s = sc.initialSettings || {};
        var setGrid = document.createElement("div");
        setGrid.className = "vent-settings-grid";
        [["FiO2", s.FiO2], ["PEEP", s.PEEP], ["IPAP", s.ipap], ["EPAP", s.epap],
         ["حجم جاری (Vt)", s.tidalVolume], ["تعداد تنفس (RR)", s.respiratoryRate]].forEach(function(p){
          if(!p[1]) return;
          var item = document.createElement("div");
          item.className = "vent-setting-item";
          var lbl = document.createElement("span"); lbl.className = "vent-setting-label"; lbl.textContent = p[0];
          var val = document.createElement("span"); val.className = "vent-setting-value"; val.textContent = p[1];
          item.appendChild(lbl); item.appendChild(val);
          setGrid.appendChild(item);
        });
        if(setGrid.children.length) inner.appendChild(setGrid);

        if(s.other && s.other.length){
          var otherList = document.createElement("ul");
          otherList.className = "vent-other-list";
          s.other.forEach(function(o){ var li = document.createElement("li"); li.textContent = o; otherList.appendChild(li); });
          inner.appendChild(otherList);
        }

        if(sc.rationale){
          var rat = document.createElement("div");
          rat.className = "vent-rationale"; rat.textContent = sc.rationale;
          inner.appendChild(rat);
        }

        if(sc.exampleAbgVbg){
          var abg = sc.exampleAbgVbg;
          var abgTitle = document.createElement("div");
          abgTitle.className = "vent-subtitle"; abgTitle.textContent = "نمونهٔ ABG/VBG";
          inner.appendChild(abgTitle);
          var abgGrid = document.createElement("div");
          abgGrid.className = "vent-abg-grid";
          [["pH", abg.ph], ["PaCO2", abg.paco2], ["PaO2", abg.pao2], ["HCO3", abg.hco3]].forEach(function(p){
            if(!p[1]) return;
            var item = document.createElement("div");
            item.className = "vent-abg-item";
            var lbl = document.createElement("span"); lbl.className = "vent-abg-label"; lbl.textContent = p[0];
            var val = document.createElement("span"); val.className = "vent-abg-value"; val.textContent = p[1];
            item.appendChild(lbl); item.appendChild(val);
            abgGrid.appendChild(item);
          });
          if(abgGrid.children.length) inner.appendChild(abgGrid);
          if(abg.interpretation){
            var interp = document.createElement("div");
            interp.className = "vent-abg-interp"; interp.textContent = abg.interpretation;
            inner.appendChild(interp);
          }
        }

        if(sc.titrationSteps && sc.titrationSteps.length){
          var titTitle = document.createElement("div");
          titTitle.className = "vent-subtitle"; titTitle.textContent = "تیتراسیون بر اساس پاسخ بیمار";
          inner.appendChild(titTitle);
          sc.titrationSteps.forEach(function(step){
            var row = document.createElement("div");
            row.className = "vent-titration-row";
            var trig = document.createElement("span"); trig.className = "vent-trigger"; trig.textContent = "اگر: " + step.trigger;
            var act = document.createElement("span"); act.className = "vent-action"; act.textContent = "← " + step.action;
            row.appendChild(trig); row.appendChild(act);
            inner.appendChild(row);
          });
        }

        if(sc.pitfalls && sc.pitfalls.length){
          var pitTitle = document.createElement("div");
          pitTitle.className = "vent-subtitle vent-subtitle-warn"; pitTitle.textContent = "اشتباهات رایج";
          inner.appendChild(pitTitle);
          var pitList = document.createElement("ul");
          pitList.className = "vent-pitfall-list";
          sc.pitfalls.forEach(function(pf){ var li = document.createElement("li"); li.textContent = pf; pitList.appendChild(li); });
          inner.appendChild(pitList);
        }

        body.appendChild(inner);
        card.appendChild(body);
        panel.appendChild(card);
      });
      return;
    }

    if(type === "images"){
      panel.innerHTML = "";
      data.forEach(function(img){
        var row = document.createElement("div");
        row.className = "img-row";
        var imageUrl = getImageTabUrl(img);
        var cap = document.createElement("div");
        cap.className = "img-cap"; cap.textContent = "🖼 " + img.caption;
        row.appendChild(cap);
        var imgEl = document.createElement("img");
        imgEl.className = "img-inline"; imgEl.src = img.sourceUrl; imgEl.alt = img.caption;
        imgEl.loading = "lazy";
        var imageLink = document.createElement("a");
        imageLink.href = imageUrl || "#"; imageLink.target = "_blank"; imageLink.rel = "noopener";
        imageLink.title = "باز کردن تصویر در تب جدید";
        imageLink.appendChild(imgEl);
        row.appendChild(imageLink);
        if(img.note){
          var note = document.createElement("span");
          note.className = "cap-note"; note.textContent = img.note;
          row.appendChild(note);
        }
        if(img.credit){var attribution=document.createElement("div");attribution.className="cap-note";attribution.textContent=img.credit+" · "+(img.licenseLabel||"");[[img.originUrl,"منبع تصویر"],[img.licenseUrl,"مجوز تصویر"]].forEach(function(pair){if(pair[0]&&/^https?:\/\//.test(pair[0])){var anchor=document.createElement("a");anchor.href=pair[0];anchor.target="_blank";anchor.rel="noopener noreferrer";anchor.textContent=" · "+pair[1];attribution.appendChild(anchor);}});row.appendChild(attribution);}
        panel.appendChild(row);
      });
      return;
    }

    if(type === "tables"){
      panel.innerHTML = "";
      data.forEach(function(tbl, tblIdx){
        var titleEl = document.createElement("div");
        titleEl.className = "tbl-title"; titleEl.textContent = tbl.title;
        panel.appendChild(titleEl);
        var rows = parseMdTable(tbl.markdown);
        if(rows){
          var table = document.createElement("table");
          table.className = "md-table";
          rows.forEach(function(cells, ri){
            var tr = document.createElement("tr");
            cells.forEach(function(cell, ci){
              var cellEl = document.createElement(ri === 0 ? "th" : "td");
              var rowKey = (tbl.rowIds && tbl.rowIds[ri]) || ("row-" + ri);
              var cellLocKey = "table:" + (tbl.id || tblIdx) + ":" + rowKey + ":" + ci;
              cellEl.dataset.hlRawText = cell;
              cellEl.dataset.hlLoc = cellLocKey;
              var legacyTableIndex = tbl.legacyIndex != null ? tbl.legacyIndex : tblIdx;
              var legacyRowIndex = tbl.legacyRowIndices && tbl.legacyRowIndices[ri] != null ? tbl.legacyRowIndices[ri] : ri;
              cellEl.dataset.hlAliases = "table:" + legacyTableIndex + ":" + legacyRowIndex + ":" + ci;
              cellEl.dataset.hlTopic = topicId;
              applyHighlightsToContainer(cellEl, topicId, cellLocKey);
              tr.appendChild(cellEl);
            });
            table.appendChild(tr);
          });
          panel.appendChild(table);
        }
      });
      return;
    }
  }

  var notebookShell=document.createElement('section');notebookShell.className='study-notebook-shell';notebookShell.setAttribute('aria-labelledby','studyNotebookTitle');
  var notebookTitle=document.querySelector('.annotation-toolbar h2');if(notebookTitle)notebookTitle.id='studyNotebookTitle';
  ['.annotation-toolbar','.notebook-export-controls','.annotation-grid'].forEach(function(selector){var node=document.querySelector('#tabPanelDashboard '+selector);if(node)notebookShell.appendChild(node);});
  var studyMetrics=document.getElementById('studyMetrics');if(studyMetrics&&notebookShell.children.length)studyMetrics.after(notebookShell);
  var accountPanel=document.getElementById('tabPanelAccount'),profileCard=document.getElementById('userProfileCard');if(accountPanel&&profileCard)accountPanel.appendChild(profileCard);
  document.querySelectorAll('#tabPanelDashboard section.neon-panel, #tabPanelDashboard section.favorites-card').forEach(function(section){
    var heading=section.querySelector('h2,h3');if(!heading)return;
    var fold=document.createElement('details');fold.className='dashboard-fold';fold.open=true;
    var summary=document.createElement('summary');summary.textContent=heading.textContent;
    section.before(fold);fold.append(summary,section);
  });
  document.querySelectorAll('img[src="assets/logo.png"]').forEach(function(logo){
    ['contextmenu','dragstart'].forEach(function(type){logo.addEventListener(type,function(e){e.preventDefault();});});
  });
  var tabBtnDashboard = document.getElementById("tabBtnDashboard");
  var tabBtnEducation = document.getElementById("tabBtnEducation");
  var tabPanelDashboard = document.getElementById("tabPanelDashboard");
  var tabPanelEducation = document.getElementById("tabPanelEducation");
  var classroomLoading=null,classroomLoaded=false,classroomInitialized=false;
  function classroomAsset(kind,path,group){
    return new Promise(function(resolve,reject){
      var node=document.createElement(kind),timer=setTimeout(function(){node.remove();reject(new Error('classroom_timeout'));},12000);
      node.dataset.classroomAsset=group||'classroom';
      if(kind==='link'){node.rel='stylesheet';node.href=path;}else{node.src=path;node.async=false;}
      node.onload=function(){clearTimeout(timer);resolve();};node.onerror=function(){clearTimeout(timer);node.remove();reject(new Error('classroom_asset'));};document.head.appendChild(node);
    });
  }
  function loadClassroom(){
    if(classroomLoaded)return Promise.resolve();if(classroomLoading)return classroomLoading;
    var template=document.getElementById('classroomAssets').content,css=template.querySelector('link[rel="stylesheet"]').getAttribute('href'),scripts=Array.from(template.querySelectorAll('[data-classroom-script]')).map(function(node){return node.getAttribute('href');});
    classroomLoading=Promise.all([classroomAsset('link',css),scripts.reduce(function(chain,path){return chain.then(function(){return classroomAsset('script',path);});},Promise.resolve())]).then(function(){classroomLoaded=true;}).catch(function(error){document.querySelectorAll('[data-classroom-asset="classroom"]').forEach(function(node){node.remove();});throw error;}).finally(function(){classroomLoading=null;});return classroomLoading;
  }
  function openClassroomMaterial(id,type){
    if(!topicEls[id]||['lesson','images','tables','mcq','flashcards','kfPmp'].indexOf(type)<0)return Promise.reject(new Error('unknown_material'));
    goToTopic(id);
    return ensureTopicLoaded(id,type).then(function(){var topic=topicEls[id];if(!topic)return;topic.openType=type;Object.keys(topic.learnBtns).forEach(function(key){topic.learnBtns[key].classList.toggle('active',key===type);});topic.learnPanel.classList.add('open');renderLearnPanel(id,type);if(window.IntMedDashboard)window.IntMedDashboard.open(id,type);topic.learnPanel.scrollIntoView({block:'start'});});
  }
  function showClassroom(){
    var host=document.getElementById('classroomRoot');if(!classroomLoaded)host.textContent='در حال آماده‌کردن آموزش…';
    return loadClassroom().then(function(){
      if(!classroomInitialized){window.IntMedClassroom.init({state:function(){return STATE;},user:function(){return CURRENT_USER_ID;},ready:function(){return stateLoaded;},save:function(key,value){myBucket().itemState[key]=value;scheduleFlush(400);},flush:function(){doFlush();return waitForPendingWrites();},wait:waitForPendingWrites,topics:function(){return topicEls;},goto:goToTopic,openMaterial:openClassroomMaterial,canManageSources:function(){return myBucket().backendRole==='admin';},openIntake:function(){if(myBucket().backendRole==='admin'){setTab('management');var review=document.getElementById('contentReviewPanel');if(review){review.open=true;review.scrollIntoView({block:'start'});}}}});classroomInitialized=true;}
      if(document.getElementById('tabPanelClassroom').classList.contains('active'))window.IntMedClassroom.show();
    }).catch(function(){if(!document.getElementById('tabPanelClassroom').classList.contains('active'))return;host.replaceChildren();var message=document.createElement('p');message.textContent='بارگیری آموزش کامل نشد؛ اطلاعات قبلی شما محفوظ است.';var retry=document.createElement('button');retry.type='button';retry.className='secondary-action';retry.textContent='تلاش دوباره';retry.addEventListener('click',showClassroom);host.append(message,retry);});
  }
  var learningProfileLoading=null,learningProfileInitialized=false;
  function showLearningProfile(){
    if(learningProfileInitialized){window.IntMedLearningProfile.render();return Promise.resolve();}
    if(learningProfileLoading)return learningProfileLoading;
    var template=document.getElementById('learningProfileAssets').content;
    learningProfileLoading=Promise.all([classroomAsset('link',template.querySelector('link[rel="stylesheet"]').getAttribute('href'),'learning-profile'),classroomAsset('script',template.querySelector('[data-module-script]').getAttribute('href'),'learning-profile')]).then(function(){
      window.IntMedLearningProfile.init({state:function(){return STATE;},user:function(){return CURRENT_USER_ID;},ready:function(){return stateLoaded;},save:function(key,value){myBucket().itemState[key]=value;scheduleFlush(400);},flush:function(){doFlush();return waitForPendingWrites();},wait:waitForPendingWrites});learningProfileInitialized=true;window.IntMedLearningProfile.render();
    }).catch(function(){document.getElementById('learningProfileRoot').textContent=language()==='en'?'Learning preferences could not load. Reopen your account to retry.':'تنظیمات آموزش بارگیری نشد؛ پنل کاربری را دوباره باز کنید.';}).finally(function(){learningProfileLoading=null;});return learningProfileLoading;
  }
  function setTab(name){
    if(name==='management' && (usesPrivateBackend()?myBucket().backendRole!=='admin':CURRENT_USER_ID!=='amir'))name='dashboard';
    if(name!=='education' && window.IntMedDashboard)window.IntMedDashboard.stop();
    ['dashboard','education','classroom','library','account','messages','management'].forEach(function(key){
      var suffix=key[0].toUpperCase()+key.slice(1),button=document.getElementById('tabBtn'+suffix),panel=document.getElementById('tabPanel'+suffix);
      if(button){button.classList.toggle('active',key===name);button.setAttribute('aria-pressed',String(key===name));}
      if(panel)panel.classList.toggle('active',key===name);
    });
    var accountQuickState=document.getElementById('accountQuickBtn'),messagesQuickState=document.getElementById('messagesQuickBtn');
    if(accountQuickState){accountQuickState.classList.toggle('active',name==='account');accountQuickState.setAttribute('aria-pressed',String(name==='account'));}
    if(messagesQuickState){messagesQuickState.classList.toggle('active',name==='messages'||(name==='management'&&adminTicketsPanel&&adminTicketsPanel.style.display!=='none'));messagesQuickState.setAttribute('aria-pressed',String(name==='messages'));}
    if(name==='dashboard')renderStudyDashboard();
    if(name==='classroom')showClassroom();
    if(name==='account')showLearningProfile();
    if(name==='library'&&window.IntMedLibrary)window.IntMedLibrary.show().catch(function(){});
    if(name==='account'){
      renderUserPanel();
      var profileEditor=document.getElementById('profileEditor');if(profileEditor)profileEditor.open=true;
    }
    if(name==='messages')renderTicketHistory();
    if(name==='management')renderUserPanel();
  }
  document.getElementById('tabBtnManagement').addEventListener('click',function(){setTab('management');});
  var recoveryPending=0;window.addEventListener('intmed-support-count',function(e){recoveryPending=Number(e.detail)||0;updateManagementBadge();});
  function updateManagementBadge(){
    var pending=Object.keys(STATE.users||{}).filter(function(id){var u=STATE.users[id];return u.backendApproved===false&&!u.backendRejected;}).length;
    var tickets=(STATE.tickets||[]).filter(function(t){return !t.fromAdmin&&!t.read;}).length;
    var count=pending+tickets+(recoveryPending||0),badge=document.getElementById('managementBadge');
    if(badge){badge.textContent=faDigits(count);badge.hidden=!count;}
    var button=document.getElementById('tabBtnManagement');if(button)button.classList.toggle('needs-attention',count>0);
    var ownUnread=(STATE.tickets||[]).filter(function(t){return t.userId===CURRENT_USER_ID&&((t.fromAdmin&&!t.userReadAt)||(t.reply&&(!t.replyReadAt||String(t.replyReadAt)<String(t.replyAt||''))));}).length;
    var quickCount=myBucket().backendRole==='admin'?tickets+(recoveryPending||0):ownUnread,quick=document.getElementById('messagesBadge');if(quick){quick.textContent=faDigits(quickCount);quick.hidden=!quickCount;quick.setAttribute('aria-label',quickCount?faDigits(quickCount)+' پیام خوانده‌نشده':'پیام خوانده‌نشده‌ای نیست');}
    var quickButton=document.getElementById('messagesQuickBtn'),collapseButton=document.getElementById('headerCollapseBtn');
    if(quickButton){quickButton.classList.toggle('has-new-message',quickCount>0);quickButton.title=quickCount?faDigits(quickCount)+' پیام خوانده‌نشده':'پیام‌ها';}
    if(collapseButton){collapseButton.classList.toggle('has-message-notification',quickCount>0);collapseButton.dataset.messageCount=quickCount?faDigits(quickCount):'';}
    return quickCount;
  }
  function markOwnMessagesRead(){
    if(messageCenterMode==="normalized"){
      var threads={};(STATE.tickets||[]).forEach(function(t){if(t.userId===CURRENT_USER_ID&&t._normalized&&t.fromAdmin&&!t.userReadAt)threads[t._conversationId]=t._lastMessageId||t._messageId;});
      Promise.all(Object.keys(threads).map(function(id){return window.IntMedBackend.markConversationRead(id,threads[id]);})).then(loadMessageCenter).catch(function(){});return;
    }
    var changed=false,now=new Date().toISOString();(STATE.tickets||[]).forEach(function(t){if(t.userId!==CURRENT_USER_ID)return;if(t.fromAdmin&&!t.userReadAt){t.userReadAt=now;changed=true;}if(t.reply&&(!t.replyReadAt||String(t.replyReadAt)<String(t.replyAt||''))){t.replyReadAt=now;changed=true;}});if(changed)scheduleFlush(200);updateManagementBadge();
  }
  tabBtnDashboard.addEventListener("click", function(){ setTab("dashboard"); });
  tabBtnEducation.addEventListener("click", function(){ setTab("education"); });
  document.getElementById('tabBtnClassroom').addEventListener('click',function(){setTab('classroom');});
  document.getElementById('tabBtnLibrary').addEventListener('click',function(){setTab('library');});
  var accountQuick=document.getElementById('accountQuickBtn'),messagesQuick=document.getElementById('messagesQuickBtn');
  if(accountQuick)accountQuick.addEventListener('click',function(){setTab('account');});
  if(messagesQuick)messagesQuick.addEventListener('click',function(){
    if(myBucket().backendRole==='admin'){setTab('management');if(adminTabTickets)adminTabTickets.click();var panel=document.getElementById('adminTicketsPanel');if(panel)panel.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;}
    markOwnMessagesRead();setTab('messages');renderTicketHistory();var history=document.getElementById('ticketHistoryList');if(history)history.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  });
  var messagePollTimer=null,messagePollBusy=false,messagePollDelay=8000;
  function scheduleMessagePoll(delay){
    clearTimeout(messagePollTimer);messagePollTimer=null;
    if(document.visibilityState==='hidden'||navigator.onLine===false)return;
    messagePollTimer=setTimeout(refreshMessageNotifications,delay==null?messagePollDelay:delay);
  }
  function refreshMessageNotifications(){
    if(messagePollBusy)return Promise.resolve();
    if(!usesPrivateBackend()||!stateLoaded||document.visibilityState==='hidden'||navigator.onLine===false||!window.IntMedBackend.loadMessageCenter){scheduleMessagePoll(8000);return Promise.resolve();}
    messagePollBusy=true;
    return loadMessageCenter({passive:true}).catch(function(){}).finally(function(){messagePollBusy=false;scheduleMessagePoll(messagePollDelay);});
  }
  scheduleMessagePoll(1200);
  window.addEventListener('focus',function(){scheduleMessagePoll(0);});
  window.addEventListener('online',function(){scheduleMessagePoll(0);});
  window.addEventListener('offline',function(){scheduleMessagePoll(0);});
  document.addEventListener('visibilitychange',function(){scheduleMessagePoll(0);});

  if(window.IntMedLibrary)window.IntMedLibrary.init({state:function(){return STATE;},user:function(){return CURRENT_USER_ID;},ready:function(){return stateLoaded;},save:function(key,value){myBucket().itemState[key]=value;scheduleFlush(400);},open:function(id,type,itemId){
    goToTopic(id);return ensureTopicLoaded(id,type).then(function(){var topic=topicEls[id];if(!topic)return;topic.openType=type;Object.keys(topic.learnBtns).forEach(function(key){topic.learnBtns[key].classList.toggle('active',key===type);});topic.learnPanel.classList.add('open');renderLearnPanel(id,type);if(window.IntMedDashboard)window.IntMedDashboard.open(id,type);requestAnimationFrame(function(){var target=topic.learnPanel;if(type==='images'){var imageIndex=(effectiveTopicContent(id).images||[]).findIndex(function(item){return item.id===itemId;});if(imageIndex>=0)target=topic.learnPanel.querySelectorAll('.img-row')[imageIndex]||target;}else if(type==='kfPmp'){var caseIndex=(effectiveTopicContent(id).kfPmp||[]).findIndex(function(item){return item.id===itemId;});if(caseIndex>=0)target=topic.learnPanel.querySelectorAll('.kfp-block')[caseIndex]||target;}else if(type==='tables'){var tableIndex=(effectiveTopicContent(id).tables||[]).findIndex(function(item){return item.id===itemId;});if(tableIndex>=0)target=topic.learnPanel.querySelectorAll('.tbl-title')[tableIndex]||target;}target.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});target.classList.add('annotation-destination');setTimeout(function(){target.classList.remove('annotation-destination');},3500);});});
  }});
  if(window.IntMedDashboard)window.IntMedDashboard.init({
    state:function(){return STATE;},user:function(){return CURRENT_USER_ID;},topics:function(){return topicEls;},
    ready:function(){return stateLoaded;},goto:goToTopic,annotation:openAnnotation,phases:function(){return PHASES;},save:function(key,value){myBucket().itemState[key]=value;scheduleFlush(400);},openClassroom:function(options){setTab('classroom');return showClassroom().then(function(){if(window.IntMedClassroom.open)window.IntMedClassroom.open(options||{});});},
    flush:doFlush,wait:waitForPendingWrites
  });
  if(window.IntMedExams)window.IntMedExams.init({state:function(){return STATE;},user:function(){return CURRENT_USER_ID;},topics:function(){return topicEls;},ready:function(){return stateLoaded;},save:function(key,value){myBucket().itemState[key]=value;scheduleFlush(400);},flush:doFlush,load:ensureTopicLoaded,dashboard:renderStudyDashboard,open:function(id,type){goToTopic(id);return ensureTopicLoaded(id,type).then(function(){var t=topicEls[id];t.openType=type;Object.keys(t.learnBtns).forEach(function(key){t.learnBtns[key].classList.toggle("active",key===type);});t.learnPanel.classList.add("open");renderLearnPanel(id,type);window.IntMedDashboard.open(id,type);}).catch(function(){document.getElementById("examReportStatus").textContent="بارگذاری آزمون انجام نشد؛ دوباره تلاش کنید.";});},refresh:function(id,type){var t=topicEls[id];if(t&&t.openType===type)renderLearnPanel(id,type);}});
  refreshAll();
})();
