(function(global){
  "use strict";

  var config = global.INTMED_CONFIG || {};
  var sessionKey = "intmed_supabase_session";
  var persistenceKey = "intmed_session_persistent";
  var activeOrigin = "";
  var routeKey = "intmed_api_route";
  var signInRoutePromise = null;
  var sessionGeneration = 0;

  function sessionChanged(){var error=new Error("auth");error.code="session_changed";return error;}
  function sessionContext(){
    var current=session(),owner=current&&current.user&&current.user.id;
    return {generation:sessionGeneration,present:!!current,owner:owner||null,unidentifiedToken:current&&!owner?current.access_token:null};
  }
  function assertSessionContext(expected){
    var current=sessionContext();
    if(current.generation!==expected.generation||current.present!==expected.present||current.owner!==expected.owner||current.unidentifiedToken!==expected.unidentifiedToken)throw sessionChanged();
  }
  function assertSessionGeneration(expected){if(sessionGeneration!==expected)throw sessionChanged();}
  function changeSession(){
    sessionGeneration++;refreshPromise=null;refreshContext=null;loadedSnapshot=null;
    return sessionGeneration;
  }

  function configuredOrigins(){
    return [config.supabaseUrl,config.supabaseFallbackUrl].filter(function(value,index,list){return /^https:\/\//.test(value||"")&&list.indexOf(value)===index;});
  }
  function preferredOrigins(){
    var configuredValues=configuredOrigins();
    if(!activeOrigin){
      try{
        var saved=JSON.parse(sessionStorage.getItem(routeKey)||"null");
        if(saved&&saved.until>Date.now()&&configuredValues.indexOf(saved.origin)!==-1)activeOrigin=saved.origin;
      }catch(e){}
    }
    return [activeOrigin].concat(configuredValues).filter(function(value,index,list){return configuredValues.indexOf(value)!==-1&&list.indexOf(value)===index;});
  }
  function rememberOrigin(origin){
    activeOrigin=origin;
    // Route metadata only: no password, JWT, profile, or approval is cached.
    try{sessionStorage.setItem(routeKey,JSON.stringify({origin:origin,until:Date.now()+5*60*1000}));}catch(e){}
  }

  function configured(){ return /^https:\/\//.test(config.supabaseUrl || config.supabaseFallbackUrl || "") && !!config.supabaseAnonKey; }
  function session(){
    try{var tab=sessionStorage.getItem(sessionKey),saved=localStorage.getItem(sessionKey);if(!tab&&saved&&localStorage.getItem(persistenceKey)===null)localStorage.setItem(persistenceKey,"1");return JSON.parse(tab||saved||"null");}catch(e){return null;}
  }
  function saveSession(value){
    try{
      var persistent=localStorage.getItem(persistenceKey)==="1",target=persistent?localStorage:sessionStorage,other=persistent?sessionStorage:localStorage;
      if(value){target.setItem(sessionKey,JSON.stringify(value));other.removeItem(sessionKey);}
      else{localStorage.removeItem(sessionKey);sessionStorage.removeItem(sessionKey);}
    }catch(e){}
  }
  function setSessionPersistence(persistent){
    try{localStorage.setItem(persistenceKey,persistent?"1":"0");var current=session();if(current)saveSession(current);}catch(e){}
  }
  function isSessionPersistent(){try{return localStorage.getItem(persistenceKey)==="1";}catch(e){return false;}}
  function headers(extra, authenticated){
    var result = {apikey:config.supabaseAnonKey, "Content-Type":"application/json"};
    var current = session();
    if(authenticated !== false && current && current.access_token) result.Authorization = "Bearer " + current.access_token;
    Object.keys(extra || {}).forEach(function(key){ result[key] = extra[key]; });
    return result;
  }
  function fetchWithDeadline(url, requestOptions, timeoutMs){
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var optionsWithSignal = {};
    Object.keys(requestOptions).forEach(function(key){ optionsWithSignal[key] = requestOptions[key]; });
    if(controller) optionsWithSignal.signal = controller.signal;
    var timer;
    var timeout = new Promise(function(resolve, reject){
      timer = setTimeout(function(){
        if(controller) controller.abort();
        var error = new Error("مهلت پاسخ مسیر ورود تمام شد.");
        error.code = "network_timeout";
        reject(error);
      }, timeoutMs);
    });
    // fetch resolves when headers arrive, not when the response body finishes.
    // Keep the same timer alive while reading the body so a half-open stream
    // cannot prevent origin fallback or leave a token refresh pending forever.
    var completed = Promise.resolve().then(function(){return fetch(url, optionsWithSignal);}).then(function(response){
      if(response.status === 204) return {response:response, text:""};
      return response.text().then(function(text){ return {response:response, text:text}; });
    });
    return Promise.race([completed, timeout]).finally(function(){ clearTimeout(timer); });
  }
  function canTryNextOrigin(error){
    // A CDN/WAF can answer with 403 or Cloudflare-specific 52x/53x statuses
    // even though Supabase itself is healthy.  Those responses must not pin
    // the browser to the gateway; the direct project origin remains a safe
    // fallback and applies the same Auth/RLS checks.
    // 405 is also retryable here: an older/custom gateway deployment may accept Auth POSTs
    // while still rejecting PATCH used by study-state/highlight synchronization. The direct
    // project endpoint applies the same JWT/RLS checks and is the safe fallback.
    return !error.status || error.status === 403 || error.status === 404 || error.status === 405 || error.status === 408 || error.status === 425 || error.status >= 500;
  }
  function withMessage(error, message){
    // Browser/network errors are not guaranteed to be mutable.  In
    // particular DOMException.message is a getter in some Chromium builds;
    // assigning to it in strict mode hides the useful error behind
    // "Cannot set property message ... which has only a getter".
    var translated = new Error(message);
    if(error && error.status != null) translated.status = error.status;
    if(error && error.code != null) translated.code = error.code;
    translated.cause = error;
    return translated;
  }
  function prepareSignInRoute(){
    var candidates=preferredOrigins();
    if(candidates.length<2)return Promise.resolve(candidates[0]);
    if(signInRoutePromise)return signInRoutePromise;
    // Only public health GETs overlap. Select a responsive route before sending
    // a password; never race password exchanges or rotating refresh tokens.
    signInRoutePromise=new Promise(function(resolve){
      var settled=false,remaining=candidates.length,started={},hedge;
      function probe(index){
        if(settled||started[index]||!candidates[index])return;
        started[index]=true;
        var origin=candidates[index];
        fetchWithDeadline(origin.replace(/\/$/,"")+"/auth/v1/health",{headers:headers({},false)},Math.max(1,Number(config.authProbeTimeoutMs)||3000)).then(function(result){
          var body=JSON.parse(result.text);
          if(!result.response.ok||!body||typeof body!=="object"||Array.isArray(body))throw new Error("unavailable health route");
          if(settled)return;
          settled=true;clearTimeout(hedge);rememberOrigin(origin);resolve(origin);
        }).catch(function(){
          if(settled)return;
          remaining--;probe(index+1);
          if(!remaining){settled=true;clearTimeout(hedge);resolve(null);}
        });
      }
      probe(0);
      hedge=setTimeout(function(){probe(1);},Math.max(1,Number(config.authProbeDelayMs)||200));
    }).finally(function(){signInRoutePromise=null;});
    return signInRoutePromise;
  }
  function request(path, options){
    options = options || {};
    var authenticated = options.authenticated !== false;
    var context = authenticated ? sessionContext() : null;
    function origins(){
      return preferredOrigins();
    }
    function perform(retried){
      if(authenticated)assertSessionContext(context);
      var requestOptions = {};
      Object.keys(options).forEach(function(key){ if(key !== "authenticated" && key !== "headers" && key !== "signInOrigin") requestOptions[key] = options[key]; });
      requestOptions.headers = headers(options.headers, authenticated);
      var candidates=origins();
      function send(index,firstNetworkError){
        if(authenticated)assertSessionContext(context);
        var origin=candidates[index];
        // A browser fetch has no built-in timeout. Without a real deadline a
        // filtered or half-open route can leave login pending forever and the
        // known-good fallback is never attempted.
        var configuredDeadline = index === 0 && candidates.length > 1 ? config.authPrimaryTimeoutMs : config.authFallbackTimeoutMs;
        var deadline = Math.max(1, Number(configuredDeadline) || (index === 0 && candidates.length > 1 ? 4500 : 8000));
        // A confirmed reachable username-login function performs several server
        // round trips. Do not abort it on the short route-selection deadline.
        if(options.signInOrigin===origin)deadline=Math.max(deadline,Number(config.authSignInTimeoutMs)||20000);
        return fetchWithDeadline(origin.replace(/\/$/, "") + path, requestOptions, deadline).then(function(result){
        if(authenticated)assertSessionContext(context);
        var response=result.response;
        if(response.status === 401 && authenticated && !retried){
          return refreshSession().then(function(){
            assertSessionGeneration(context.generation);
            // Recovery links initially have no user object. A refresh proven
            // to belong to that same session may hydrate its server identity.
            if(context.present&&!context.owner)context=sessionContext();
            return perform(true);
          });
        }
        if(response.status === 204){ rememberOrigin(origin); return null; }
        var text=result.text;
          var body = null, invalidBody = false;
          if(text){try{body=JSON.parse(text);}catch(parseError){invalidBody=true;}}
          if(!response.ok){
            var error = new Error((body && (body.msg || body.message || body.error_description)) || ("HTTP " + response.status));
            error.status = response.status;
            error.code = body && (body.error_code || body.code);
            throw error;
          }
          if(invalidBody){
            var invalidResponse = new Error("پاسخ سرویس حساب معتبر نبود؛ مسیر دیگری بررسی می‌شود.");
            invalidResponse.code = "invalid_response";
            throw invalidResponse;
          }
          rememberOrigin(origin);
          return body;
        }).catch(function(error){
          if(authenticated)assertSessionContext(context);
          if(canTryNextOrigin(error) && index+1<candidates.length)return send(index+1,firstNetworkError||error);
          if(!error.status&&firstNetworkError)throw firstNetworkError;
          throw error;
        });
      }
      if(!candidates.length)return Promise.reject(new Error("Backend is not configured"));
      return send(0);
    }
    return perform(false);
  }
  function auth(path, body){
    return request("/auth/v1/" + path, {method:"POST", body:JSON.stringify(body), authenticated:false});
  }
  function signIn(username, password){
    username=String(username||"").trim().toLowerCase();
    var generation=changeSession();
    // Email compatibility preserves existing accounts during the one-time rollout.
    var login = prepareSignInRoute().then(function(origin){
      assertSessionGeneration(generation);
      return username.indexOf("@") !== -1
        ? request("/auth/v1/token?grant_type=password", {method:"POST",authenticated:false,signInOrigin:origin,body:JSON.stringify({email:username,password:password})})
        : request("/functions/v1/intmed-login", {method:"POST",authenticated:false,signInOrigin:origin,body:JSON.stringify({username:username,password:password})});
    });
    return login.catch(function(error){
      assertSessionGeneration(generation);
      if(!error.status && (error.code === "network_timeout" || /fetch|network|load failed|offline|abort/i.test(error.message||"")))error=withMessage(error,"هیچ‌کدام از مسیرهای امن ورود پاسخ ندادند. این مشکل از مسیر شبکه یا سرویس حساب است و به معنی اشتباه بودن رمز نیست؛ کمی بعد دوباره تلاش کنید.");
      if(error.status === 404) error=withMessage(error,"ورود با نام کاربری هنوز در سرور فعال نشده است؛ تا تکمیل راه‌اندازی از ایمیل حساب استفاده کنید.");
      throw error;
    }).then(function(value){
      assertSessionGeneration(generation);
      saveSession(value);
      return resumeSignIn().then(function(result){assertSessionGeneration(generation);telegramEvent("login").catch(function(){});return result;});
    });
  }
  function resumeSignIn(){
    // A saved token is not approval. Verify the profile before revealing the app,
    // but retry transient reads without exchanging the user's password again.
    if(!session() || !session().user)return Promise.reject(new Error("auth"));
    var context=sessionContext();
    function verify(attempt){
      assertSessionContext(context);
      return profile().then(function(p){
        assertSessionContext(context);
        if(!p || !p.approved || p.rejected){
          changeSession();
          saveSession(null);
          var denied=new Error("ورود حساب تأیید نشد؛ حساب فعال نیست یا دسترسی آن معلق شده است.");
          denied.code="account_inactive";throw denied;
        }
        return {session:session(),profile:p};
      }).catch(function(error){
        if(error.code==="account_inactive")throw error;
        assertSessionContext(context);
        var temporary=error.code!=="account_inactive" && error.message!=="auth" && (!error.status || error.status===403 || error.status===408 || error.status===425 || error.status===429 || error.status>=500);
        if(temporary && session()){
          if(attempt===0)return new Promise(function(resolve){setTimeout(resolve,800);}).then(function(){return verify(1);});
          var pending=withMessage(error,"ارتباط برای تکمیل ورود برقرار نشد؛ تلاش مجدد را بزنید. نیازی به وارد کردن دوبارهٔ رمز نیست.");
          pending.code="profile_unavailable";throw pending;
        }
        throw error;
      });
    }
    return verify(0);
  }
  var refreshPromise = null;
  var refreshContext = null;
  function refreshSession(){
    var current = session();
    if(!current || !current.refresh_token){ changeSession();saveSession(null);return Promise.reject(new Error("auth")); }
    var context=sessionContext();
    if(refreshPromise&&refreshContext&&refreshContext.generation===context.generation&&refreshContext.owner===context.owner&&refreshContext.token===current.refresh_token)return refreshPromise;
    function checkRefresh(){assertSessionContext(context);if((session()||{}).refresh_token!==current.refresh_token)throw sessionChanged();}
    var pending = auth("token?grant_type=refresh_token", {refresh_token:current.refresh_token}).then(function(value){
      checkRefresh();
      saveSession(value);
      return value;
    }).catch(function(error){
      checkRefresh();
      // A network/server failure must not destroy the refresh session. Only a
      // definitive rejected refresh requires a fresh password login.
      if(error.status === 400 || error.status === 401 || error.status === 403){
        changeSession();
        saveSession(null);
        error = withMessage(error,"auth");
      }
      throw error;
    }).finally(function(){if(refreshPromise===pending){refreshPromise=null;refreshContext=null;}});
    refreshPromise=pending;
    refreshContext={generation:context.generation,owner:context.owner,token:current.refresh_token};
    return pending;
  }
  function signUp(email, password, metadata){
    return auth("signup", {email:email, password:password, data:metadata || {}}).then(function(value){
      // With email-enumeration protection, Supabase may answer 200 for an
      // existing confirmed email but return a user with no new identity.
      if(value && value.user && Array.isArray(value.user.identities) && value.user.identities.length === 0){
        var duplicate = new Error("این ایمیل قبلاً ثبت شده است.");
        duplicate.code = "duplicate_email";
        throw duplicate;
      }
      return value;
    }).catch(function(error){
      if(error.code === "user_already_exists" || /already registered|already exists|email.*registered|ایمیل.*ثبت/i.test(error.message || "")){
        error = withMessage(error,"این ایمیل قبلاً ثبت شده است.");
        error.code = "duplicate_email";
      }
      if(!error.status && (error.code === "network_timeout" || /fetch|network|load failed|offline|abort/i.test(error.message||"")))error=withMessage(error,"هیچ‌کدام از مسیرهای امن ثبت‌نام پاسخ ندادند. کمی بعد دوباره تلاش کنید؛ مشکل از رمز یا اطلاعات فرم نیست.");
      throw error;
    });
  }
  function resetPassword(email){
    if(email.indexOf('@')===-1)return request('/functions/v1/intmed-recovery',{method:'POST',authenticated:false,body:JSON.stringify({action:'recover',identity:email})});
    var redirect = global.location ? global.location.origin + global.location.pathname : "";
    var path = "recover" + (redirect ? "?redirect_to=" + encodeURIComponent(redirect) : "");
    return auth(path, {email:email});
  }
  function captureRecoverySession(){
    if(!global.location || !global.location.hash) return false;
    var values = new URLSearchParams(global.location.hash.slice(1));
    var flowType = values.get("type");
    if((flowType !== "recovery" && flowType !== "invite") || !values.get("access_token")) return false;
    changeSession();
    saveSession({
      access_token:values.get("access_token"),
      refresh_token:values.get("refresh_token") || "",
      token_type:values.get("token_type") || "bearer",
      expires_in:Number(values.get("expires_in") || 0),
      user:null,
      recovery:true,
      flow_type:flowType
    });
    if(global.history && global.history.replaceState){
      global.history.replaceState(null, "", global.location.pathname + global.location.search);
    }
    return true;
  }
  function updatePassword(password){
    return request("/auth/v1/user", {method:"PUT", body:JSON.stringify({password:password})});
  }
  function signOut(){
    var current = session();
    // Local logout is immediate. The remote request keeps its captured token,
    // never refreshes it, and cannot clear a subsequent login when it finishes.
    changeSession();saveSession(null);
    return current ? request("/auth/v1/logout?scope=local", {method:"POST",authenticated:false,headers:{Authorization:"Bearer "+current.access_token}}).catch(function(){}) : Promise.resolve();
  }
  function profile(){
    var current = session();
    var id = current && current.user && current.user.id;
    return request("/rest/v1/profiles?id=eq." + encodeURIComponent(id || "") + "&select=*&limit=1", {headers:{Accept:"application/vnd.pgrst.object+json"}});
  }
  function select(path){ return request("/rest/v1/" + path, {headers:{Accept:"application/json"}}); }
  function upsert(table, rows, conflict){
    if(!rows.length) return Promise.resolve();
    var suffix = conflict ? "?on_conflict=" + encodeURIComponent(conflict) : "";
    return request("/rest/v1/" + table + suffix, {
      method:"POST",
      headers:{Prefer:"resolution=merge-duplicates,return=minimal"},
      body:JSON.stringify(rows)
    });
  }
  function profileToBucket(p, stateRow){
    var state = (stateRow && stateRow.state) || {};
    state.itemState = state.itemState || {};
    state.meta = state.meta || {currentPhaseOverride:null};
    state.highlights = state.highlights || {};
    state.loginLog = state.loginLog || [];
    state.profile = {
      fullName:p.full_name || "", degree:p.degree || "", idNumber:p.id_number || "",
      phone:p.phone || "", email:p.email || "", specialty:p.specialty === "پزشکی داخلی" ? "بیماری های داخلی" : (p.specialty || ""), province:p.province || "", updatedAt:p.updated_at || ""
    };
    state.backendRole = p.role || "user";
    state.backendUsername = p.username || "";
    state.backendApproved=p.approved===true;state.backendRejected=p.rejected===true;state.backendCreatedAt=p.created_at||"";
    return state;
  }
  var loadedSnapshot = null;
  function clone(value){ return JSON.parse(JSON.stringify(value)); }
  function canonical(value){
    if(Array.isArray(value)) return value.map(canonical);
    if(value && typeof value === "object"){
      var result={};Object.keys(value).sort().forEach(function(key){result[key]=canonical(value[key]);});return result;
    }
    return value;
  }
  function equal(a,b){ return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b)); }
  function loadLegacyState(){
    var context=sessionContext();
    return Promise.all([
      select("profiles?select=*"),
      select("study_state?select=user_id,state,updated_at"),
      select("tickets?select=id,user_id,payload,updated_at")
    ]).then(function(results){
      assertSessionContext(context);
      var profiles = results[0] || [], stateRows = results[1] || [], ticketRows = results[2] || [];
      var stateByUser = {};
      stateRows.forEach(function(row){ stateByUser[row.user_id] = row; });
      var users = {};
      profiles.forEach(function(p){ users[p.id] = profileToBucket(p, stateByUser[p.id]); });
      var result = {
        version:3,
        users:users,
        tickets:ticketRows.map(function(row){
          var payload = row.payload || {};
          payload.id = row.id; payload.userId = row.user_id;
          return payload;
        }),
        signups:profiles.filter(function(p){ return !p.approved && !p.rejected; }).map(function(p){
          return {id:p.id, userId:p.id, username:p.username, fullName:p.full_name, email:p.email, mobile:p.phone, degree:p.degree, specialty:p.specialty, province:p.province, idNumber:p.id_number, status:"pending", createdAt:p.created_at};
        })
      };
      loadedSnapshot = clone(result);
      return result;
    });
  }
  function cleanBucket(bucket){
    var result = Object.assign({}, bucket || {});
    delete result.profile; delete result.backendRole; delete result.backendUsername; delete result.passwordHash; delete result.backendApproved; delete result.backendRejected; delete result.backendCreatedAt;
    return result;
  }
  function mergeChangedKeys(remote, before, after){
    var result = Object.assign({}, remote || {});
    var keys = new Set(Object.keys(before || {}).concat(Object.keys(after || {})));
    keys.forEach(function(key){
      if(key === "__proto__" || key === "constructor" || key === "prototype") return;
      if(equal((before || {})[key], (after || {})[key])) return;
      if(Object.prototype.hasOwnProperty.call(after || {},key)) result[key] = clone(after[key]);
      else delete result[key];
    });
    return result;
  }
  function mergeStudyDelta(remote, before, after){
    remote=remote||{};before=before||{};after=after||{};
    var result = Object.assign({}, remote || {});
    result.itemState = mergeChangedKeys(result.itemState, before.itemState, after.itemState);
    // Activity counters use additive deltas so two devices do not overwrite
    // each other's positive increments inside the same topic/day entry.
    Object.keys(after.itemState||{}).forEach(function(key){
      if(!/^activity:.+:\d{4}-\d{2}-\d{2}$/.test(key))return;
      var prior=(before.itemState||{})[key]||{},next=after.itemState[key]||{},latest=(remote.itemState||{})[key]||{};
      if(equal(prior,next))return;
      var merged=Object.assign({},latest);
      ["opens","seconds"].forEach(function(field){merged[field]=(Number(latest[field])||0)+Math.max(0,(Number(next[field])||0)-(Number(prior[field])||0));});
      merged.types=Object.assign({},latest.types||{});
      Object.keys(next.types||{}).forEach(function(type){if(type!=="__proto__"&&type!=="constructor"&&type!=="prototype")merged.types[type]=(Number((latest.types||{})[type])||0)+Math.max(0,(Number(next.types[type])||0)-(Number((prior.types||{})[type])||0));});
      merged.lastOpenedAt=[latest.lastOpenedAt||"",next.lastOpenedAt||""].sort().pop();result.itemState[key]=merged;
    });
    Object.keys(after.itemState||{}).forEach(function(key){
      if(key.indexOf("quiz:")!==0)return;
      var latest=(remote.itemState||{})[key],next=after.itemState[key];
      if(latest && next && latest.answeredAt && next.answeredAt && latest.answeredAt<next.answeredAt)result.itemState[key]=latest;
    });
    Object.keys(after.itemState||{}).forEach(function(key){
      var latest=(remote.itemState||{})[key],next=after.itemState[key],prior=(before.itemState||{})[key];
      if(!latest||!next||equal(prior,next))return;
      if((key.indexOf("exam-answer:")===0||key.indexOf("classroom-answer:")===0)&&latest.answeredAt&&next.answeredAt&&latest.answeredAt<=next.answeredAt)result.itemState[key]=latest;
      if(key.indexOf("classroom-note:")===0&&latest.updatedAt&&next.updatedAt&&latest.updatedAt>next.updatedAt)result.itemState[key]=latest;
      if(key.indexOf("exam-grade:")===0&&latest.gradedAt&&next.gradedAt&&latest.gradedAt<=next.gradedAt)result.itemState[key]=latest;
      if(key.indexOf("exam-draft:")===0&&latest.updatedAt&&next.updatedAt&&latest.updatedAt>next.updatedAt)result.itemState[key]=latest;
    });
    result.meta = mergeChangedKeys(result.meta, before.meta, after.meta);
    result.highlights = Object.assign({}, result.highlights || {});
    new Set(Object.keys(before.highlights || {}).concat(Object.keys(after.highlights || {}))).forEach(function(topic){
      var toMap = function(list){ var map = {}; (list || []).forEach(function(h){ map[h.id]=h; }); return map; };
      var merged = mergeChangedKeys(toMap(result.highlights[topic]), toMap((before.highlights || {})[topic]), toMap((after.highlights || {})[topic]));
      result.highlights[topic] = Object.keys(merged).map(function(id){ return merged[id]; });
    });
    var logs = {};
    (result.loginLog || []).concat(after.loginLog || []).forEach(function(row){ logs[row.at]=row; });
    result.loginLog = Object.keys(logs).sort().slice(-500).map(function(at){return logs[at];});
    return result;
  }
  function saveOwnState(userId, before, after, attempt){
    return select("study_state?user_id=eq." + encodeURIComponent(userId) + "&select=state,updated_at&limit=1").then(function(rows){
      var remote = (rows || [])[0];
      var merged = mergeStudyDelta(remote && remote.state, before, after);
      if(!remote){
        return request("/rest/v1/study_state?on_conflict=user_id", {
          method:"POST", headers:{Prefer:"resolution=ignore-duplicates,return=representation"},
          body:JSON.stringify({user_id:userId,state:merged})
        });
      }
      var nextTime = new Date(Math.max(Date.now(), Date.parse(remote.updated_at) + 1)).toISOString();
      return request("/rest/v1/study_state?user_id=eq." + encodeURIComponent(userId) + "&updated_at=eq." + encodeURIComponent(remote.updated_at), {
        method:"PATCH",headers:{Prefer:"return=representation"}, body:JSON.stringify({state:merged,updated_at:nextTime})
      });
    }).then(function(saved){
      if(saved && saved.length) return;
      if(attempt >= 2) throw new Error("conflict");
      return saveOwnState(userId,before,after,attempt+1);
    });
  }
  function saveLegacyState(state){
    var current = session();
    if(!current || !current.user || !loadedSnapshot) return Promise.reject(new Error("auth"));
    var context=sessionContext();
    var owner = current.user.id;
    var snapshot = clone(state);
    var old = loadedSnapshot;
    var work = [];
    var own = cleanBucket((snapshot.users || {})[owner]);
    var before = cleanBucket((old.users || {})[owner]);
    // Admin profile visibility never means rewriting other users' study snapshots.
    if(!equal(own,before)) work.push(saveOwnState(owner,before,own,0).then(function(){assertSessionContext(context);return telegramEvent("activity").catch(function(){});}));
    (snapshot.tickets || []).forEach(function(ticket){
      if(ticket._normalized) return;
      var previous = (old.tickets || []).find(function(row){return row.id===ticket.id;});
      if(equal(ticket,previous)) return;
      var payload = Object.assign({},ticket);delete payload.id;delete payload.userId;
      work.push(upsert("tickets",[{id:ticket.id,user_id:ticket.userId,payload:payload,updated_at:new Date().toISOString()}],"id"));
    });
    Object.keys(snapshot.users || {}).forEach(function(userId){
      var p = (snapshot.users[userId] || {}).profile || {};
      if(equal(p,((old.users || {})[userId] || {}).profile || {})) return;
      work.push(request("/rest/v1/profiles?id=eq."+encodeURIComponent(userId),{
        method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({full_name:p.fullName||null,degree:p.degree||null,id_number:p.idNumber||null,phone:p.phone||null,...((p.specialty || (((old.users || {})[userId] || {}).profile || {}).specialty) ? {specialty:p.specialty||null} : {}),...((p.province || (((old.users || {})[userId] || {}).profile || {}).province) ? {province:p.province||null} : {}),updated_at:new Date().toISOString()})
      }));
    });
    return Promise.all(work).then(function(){assertSessionContext(context);loadedSnapshot=snapshot;});
  }
  function approveUser(userId, approved){
    return request("/rest/v1/rpc/set_intmed_user_approval", {
      method:"POST", headers:{Prefer:"return=minimal"}, body:JSON.stringify({target_user:userId, new_approved:!!approved})
    });
  }

  function deleteUser(userId){
    var current=session();
    if(!current || !current.user || current.user.id===userId) return Promise.reject(new Error("حذف حساب خودتان مجاز نیست."));
    return request("/rest/v1/rpc/delete_intmed_user", {
      method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({target_user:userId})
    }).then(function(){
      if(loadedSnapshot){
        delete loadedSnapshot.users[userId];
        loadedSnapshot.tickets=(loadedSnapshot.tickets||[]).filter(function(t){return t.userId!==userId;});
        loadedSnapshot.signups=(loadedSnapshot.signups||[]).filter(function(s){return (s.userId||s.id)!==userId;});
      }
    }).catch(function(error){
      if(error.status===404) error.message="امکان حذف کاربر هنوز در دیتابیس فعال نشده است؛ فایل delete_user.sql باید نصب شود.";
      throw error;
    });
  }

  function updateProfile(p){
    var current=session(),id=current && current.user && current.user.id;
    if(!id)return Promise.reject(new Error("auth"));
    var fields={fullName:"full_name",degree:"degree",specialty:"specialty",province:"province",idNumber:"id_number",phone:"phone"},body={updated_at:new Date().toISOString()};
    Object.keys(fields).forEach(function(key){body[fields[key]]=p[key]||null;});
    return request("/rest/v1/profiles?id=eq."+encodeURIComponent(id),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify(body)}).then(function(){
      if(loadedSnapshot && loadedSnapshot.users[id])Object.keys(fields).forEach(function(key){loadedSnapshot.users[id].profile[key]=p[key]||"";});
    });
  }
  function updateUsername(username){
    return request("/rest/v1/rpc/update_intmed_username",{method:"POST",body:JSON.stringify({new_username:username})}).then(function(){
      var id=session().user.id;if(loadedSnapshot && loadedSnapshot.users[id])loadedSnapshot.users[id].backendUsername=username;
    });
  }
  function updateEmail(email){return request("/auth/v1/user",{method:"PUT",body:JSON.stringify({email:email})});}
  function adminUpdateUser(userId,p,username,email){
    return request("/functions/v1/intmed-admin-user",{method:"POST",body:JSON.stringify({userId:userId,profile:p,username:username,email:email})});
  }

  function newsletterAction(payload){return request("/functions/v1/intmed-newsletter",{method:"POST",body:JSON.stringify(payload)});}
  function studyEventAction(payload){return request("/functions/v1/intmed-study-event",{method:"POST",body:JSON.stringify(payload)});}
  function notificationAction(action,chatId){return request("/functions/v1/intmed-signup-notify",{method:"POST",body:JSON.stringify({action:action,chatId:chatId})});}
  function telegramEvent(event){return request("/functions/v1/intmed-telegram-bot",{method:"POST",body:JSON.stringify({event:event})});}
  function loadTickets(){return select("tickets?select=id,user_id,payload,updated_at").then(function(rows){return (rows||[]).map(function(row){var ticket=Object.assign({},row.payload||{});ticket.id=row.id;ticket.userId=row.user_id;ticket.updatedAt=row.updated_at;return ticket;});});}
  function loadConversations(){
    return select("intmed_conversations?select=id,user_id,subject,status,last_message_at,created_at,intmed_messages(id,sender_id,sender_role,body,created_at),intmed_conversation_reads(user_id,last_read_at,last_read_message_id)&order=last_message_at.desc&intmed_messages.order=created_at.asc");
  }
  function conversationsAsTimeline(rows){
    var items=[];
    (rows||[]).forEach(function(conversation){
      var messages=(conversation.intmed_messages||[]).slice().sort(function(a,b){return String(a.created_at).localeCompare(String(b.created_at));});
      var read=(conversation.intmed_conversation_reads||[])[0]||{},readAt=read.last_read_at||"",last=messages[messages.length-1];
      messages.forEach(function(message){
        var fromAdmin=message.sender_role!=="user",seen=!!readAt&&String(readAt)>=String(message.created_at||"");
        items.push({
          id:"message-"+message.id,userId:conversation.user_id,message:message.body,createdAt:message.created_at,
          fromAdmin:fromAdmin,read:fromAdmin?true:seen,userReadAt:fromAdmin&&seen?readAt:null,
          _normalized:true,_conversationId:conversation.id,_messageId:message.id,
          _lastMessageId:last&&last.id,_senderRole:message.sender_role,subject:conversation.subject,status:conversation.status
        });
      });
    });
    return items.sort(function(a,b){return String(a.createdAt).localeCompare(String(b.createdAt));});
  }
  // Normalized conversations are authoritative. During the compatibility window only a missing
  // schema (or a still-empty backfill with legacy rows) falls back to the old ticket projection.
  function loadMessageCenter(){
    return loadConversations().then(function(rows){
      var normalized=conversationsAsTimeline(rows);
      if(normalized.length)return {mode:"normalized",items:normalized};
      return loadTickets().then(function(legacy){return legacy.length?{mode:"legacy",items:legacy}:{mode:"normalized",items:[]};});
    }).catch(function(error){
      if(error.status!==400&&error.status!==404)throw error;
      return loadTickets().then(function(legacy){return {mode:"legacy",items:legacy};});
    });
  }
  function sendMessage(conversationId,userId,body,requestId){
    return request("/rest/v1/rpc/send_intmed_message",{method:"POST",body:JSON.stringify({target_conversation:conversationId||null,target_user:userId||null,message_body:body,request_id:requestId})}).then(function(value){telegramEvent("message").catch(function(){});return value;});
  }
  function markConversationRead(conversationId,messageId){
    return request("/rest/v1/rpc/mark_intmed_conversation_read",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({target_conversation:conversationId,target_message:messageId||null})});
  }
  global.IntMedBackend = {
    isConfigured:configured,
    session:session,
    setSessionPersistence:setSessionPersistence,
    isSessionPersistent:isSessionPersistent,
    signIn:signIn,
    resumeSignIn:resumeSignIn,
    checkAuthConnection:function(){return request("/auth/v1/health",{authenticated:false});},
    signUp:signUp,
    resetPassword:resetPassword,
    refreshSession:refreshSession,
    captureRecoverySession:captureRecoverySession,
    updatePassword:updatePassword,
    signOut:signOut,
    profile:profile,
    loadLegacyState:loadLegacyState,
    saveLegacyState:saveLegacyState,
    approveUser:approveUser,
    deleteUser:deleteUser,updateProfile:updateProfile,updateUsername:updateUsername,updateEmail:updateEmail,adminUpdateUser:adminUpdateUser,notificationAction:notificationAction,telegramEvent:telegramEvent,newsletterAction:newsletterAction,studyEventAction:studyEventAction,loadTickets:loadTickets,loadConversations:loadConversations,loadMessageCenter:loadMessageCenter,sendMessage:sendMessage,markConversationRead:markConversationRead
  };
})(window);
