"use strict";

/* =============== PERSISTENCE (localStorage + Cloudflare Cloud Sync + JSON) =============== */

window.HANI_STORAGE = (function(){
  var STATE_KEY = "ielts_hani_state_v1";
  var GEM_KEY_STORAGE = "ielts_hani_gemini_key";
  var GEM_REMEMBER_STORAGE = "ielts_hani_gemini_remember";
  var GEM_MODEL_STORAGE = "ielts_hani_gemini_model";
  var AI_PROVIDER_STORAGE = "ielts_hani_ai_provider";
  var SHOP_KEY_STORAGE = "ielts_hani_shopaikey_key";
  var SHOP_MODEL_STORAGE = "ielts_hani_shopaikey_model";
  var SHOP_API_BASE = "https://api.shopaikey.com";
  var CLOUD_CFG_KEY = "ielts_hani_cloudflare_cfg_v1";
  var LEGACY_CLOUD_CFG_KEY = "ielts_hani_supabase_cfg_v1";

  var pushTimer = null;
  var onSyncStatusChange = null;
  var onRemoteApply = null;

  function clone(obj){
    return JSON.parse(JSON.stringify(obj));
  }

  function todayStr(){
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function defaultState(){
    return {
      version: 2,
      updatedAt: new Date().toISOString(),
      bands: clone(window.HANI_DATA.DEFAULT_BANDS),
      practice: { Listening: [], Reading: [] },
      customErrors: { Listening: [], Reading: [] },
      essays: [],
      topics: [
        { id: "sp-1", name: "Describe a journey you took by public transport", part: "Part 2", done: 0 },
        { id: "sp-2", name: "Talk about traffic problems in your city", part: "Part 3", done: 0 }
      ],
      vocab: [],
      vocabFolders: [],
      synonymNotes: [],
      speakingLog: [],
      externalVocabLog: [],
      weeklyPlan: null,
      weeklyPlanDone: null,
      weeklyHistory: {},
      fixedCriteria: clone(window.HANI_DATA.DEFAULT_FIXED_CRITERIA),
      teacherFeedback: [],
      teacherStyle: clone(window.HANI_DATA.DEFAULT_TEACHER_STYLE),
      goalsWeek: { listening: 2, reading: 2, writing: 1, speaking: 1, vocab: 20 },
      goalsWeekHistory: [],
      weeklyGoalOverrides: {},
      goalsDaily: { minutes: 60, vocabReview: 15, sections: 2 },
      dailyDone: {},
      dailyGoalText: "",
      dailyDate: todayStr()
    };
  }

  function normalizeState(raw){
    var def = defaultState();
    if (!raw || typeof raw !== "object") return def;

    var s = Object.assign({}, def, raw);
    if (!Array.isArray(s.bands) || s.bands.length !== 4) s.bands = def.bands;
    if (!s.practice || typeof s.practice !== "object") s.practice = def.practice;
    if (!Array.isArray(s.practice.Listening)) s.practice.Listening = [];
    if (!Array.isArray(s.practice.Reading)) s.practice.Reading = [];
    if (!s.customErrors || typeof s.customErrors !== "object") s.customErrors = def.customErrors;
    if (!Array.isArray(s.customErrors.Listening)) s.customErrors.Listening = [];
    if (!Array.isArray(s.customErrors.Reading)) s.customErrors.Reading = [];
    if (!Array.isArray(s.essays)) s.essays = [];
    if (!Array.isArray(s.topics)) s.topics = def.topics;
    if (!Array.isArray(s.vocab)) s.vocab = [];
    if (!Array.isArray(s.vocabFolders)) s.vocabFolders = [];
    if (!Array.isArray(s.synonymNotes)) s.synonymNotes = [];
    s.synonymNotes = s.synonymNotes.filter(function(n){ return n && typeof n === "object" && Array.isArray(n.words); }).map(function(n){
      n.words = n.words.filter(function(w){ return w && typeof w === "object"; }).map(function(w){
        return { word: String(w.word || ""), nuance: String(w.nuance || ""), example: String(w.example || ""), translation: String(w.translation || "") };
      });
      n.common = String(n.common || ""); n.summary = String(n.summary || "");
      if (!n.id) n.id = "syn-" + Math.random().toString(36).slice(2, 10);
      if (!n.createdAt) n.createdAt = todayStr();
      return n;
    });
    if (!Array.isArray(s.speakingLog)) s.speakingLog = [];
    if (!Array.isArray(s.externalVocabLog)) s.externalVocabLog = [];
    if (!Array.isArray(s.weeklyPlan) || s.weeklyPlan.length !== 7) s.weeklyPlan = null;
    if (!s.weeklyPlanDone || typeof s.weeklyPlanDone !== "object") s.weeklyPlanDone = null;
    if (!s.weeklyHistory || typeof s.weeklyHistory !== "object") s.weeklyHistory = {};
    var folderNames = {};
    s.vocabFolders = s.vocabFolders.map(function(name){
      return String(name || "").trim();
    }).filter(function(name){
      var key = name.toLowerCase();
      if (!name || folderNames[key]) return false;
      folderNames[key] = true;
      return true;
    });
    s.vocab.forEach(function(item){
      if (!item || typeof item !== "object") return;
      var rawFolders = Array.isArray(item.folders) ? item.folders.slice() : [];
      if (item.folder) rawFolders.unshift(item.folder);
      var itemFolderNames = {};
      item.folders = rawFolders.map(function(name){
        return String(name || "").trim();
      }).filter(function(name){
        var key = name.toLowerCase();
        if (!name || itemFolderNames[key]) return false;
        itemFolderNames[key] = true;
        return true;
      });
      item.folder = item.folders[0] || "";
      if (!Array.isArray(item.sentences)) item.sentences = [];
      if (!Array.isArray(item.translationPrompts)) item.translationPrompts = [];
      if (!Array.isArray(item.translationAttempts)) item.translationAttempts = [];
      if (!item.addedAt) item.addedAt = todayStr();
      item.folders.forEach(function(name){
        var key = name.toLowerCase();
        if (!folderNames[key]){
          folderNames[key] = true;
          s.vocabFolders.push(name);
        }
      });
    });

    if (!s.fixedCriteria || typeof s.fixedCriteria !== "object"){
      s.fixedCriteria = def.fixedCriteria;
    } else {
      if (!Array.isArray(s.fixedCriteria["Task 1"]) || !s.fixedCriteria["Task 1"].length){
        s.fixedCriteria["Task 1"] = def.fixedCriteria["Task 1"];
      }
      if (!Array.isArray(s.fixedCriteria["Task 2"]) || !s.fixedCriteria["Task 2"].length){
        s.fixedCriteria["Task 2"] = def.fixedCriteria["Task 2"];
      }
    }

    if (!Array.isArray(s.teacherFeedback)){
      s.teacherFeedback = [];
    }
    s.teacherStyle = Object.assign({}, def.teacherStyle, s.teacherStyle || {});
    /* Migrate legacy simple string criteria array if present */
    if (Array.isArray(raw.criteria) && raw.criteria.length && !s.teacherFeedback.length){
      s.teacherFeedback = raw.criteria.map(function(txt, idx){
        return {
          id: "tf-mig-" + Date.now() + "-" + idx,
          title: String(txt),
          criterion: "Chung",
          priority: "high",
          taskScope: "both",
          example: "",
          active: true
        };
      });
    }

    s.goalsWeek = Object.assign({}, def.goalsWeek, s.goalsWeek || {});
    /* Goal history: dated log of weekly-goal sets + per-week manual overrides
       for old weeks recorded before the log existed. Sanitised so old/cloud
       data without these fields loads unchanged (log is seeded in app.js). */
    function cleanGoals(g){
      var out = {};
      Object.keys(def.goalsWeek).forEach(function(k){
        out[k] = Math.max(0, Math.floor(Number(g && g[k]) || 0));
      });
      return out;
    }
    function isDateKey(v){ return /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")); }
    var goalLogByDate = {};
    (Array.isArray(s.goalsWeekHistory) ? s.goalsWeekHistory : []).forEach(function(entry){
      if (entry && isDateKey(entry.from)) goalLogByDate[entry.from] = cleanGoals(entry.goals);
    });
    s.goalsWeekHistory = Object.keys(goalLogByDate).sort().map(function(from){
      return { from: from, goals: goalLogByDate[from] };
    });
    var cleanOverrides = {};
    if (s.weeklyGoalOverrides && typeof s.weeklyGoalOverrides === "object"){
      Object.keys(s.weeklyGoalOverrides).forEach(function(weekKey){
        if (isDateKey(weekKey)) cleanOverrides[weekKey] = cleanGoals(s.weeklyGoalOverrides[weekKey]);
      });
    }
    s.weeklyGoalOverrides = cleanOverrides;
    s.goalsDaily = Object.assign({}, def.goalsDaily, s.goalsDaily || {});
    s.dailyDone = (s.dailyDone && typeof s.dailyDone === "object") ? s.dailyDone : {};
    s.dailyGoalText = (typeof s.dailyGoalText === "string") ? s.dailyGoalText : "";

    /* Reset daily checklist if a new day has begun */
    var today = todayStr();
    if (s.dailyDate !== today){
      s.dailyDone = {};
      s.dailyGoalText = "";
      s.dailyDate = today;
    }

    return s;
  }

  function loadState(){
    try {
      var raw = localStorage.getItem(STATE_KEY);
      if (!raw) return defaultState();
      return normalizeState(JSON.parse(raw));
    } catch (e) {
      return defaultState();
    }
  }

  function saveStateLocal(state, touchTimestamp){
    if (touchTimestamp !== false){
      state.updatedAt = new Date().toISOString();
    }
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (e) {
      /* Ignore quota errors gracefully */
    }
  }

  /* Gemini API Key & Model (stored locally only) */
  function getRememberGeminiKey(){
    var v = localStorage.getItem(GEM_REMEMBER_STORAGE);
    return v === null ? true : v === "true";
  }
  function setRememberGeminiKey(flag){
    localStorage.setItem(GEM_REMEMBER_STORAGE, flag ? "true" : "false");
    if (!flag) localStorage.removeItem(GEM_KEY_STORAGE);
  }
  function getGeminiKey(){
    if (!getRememberGeminiKey()) return "";
    return localStorage.getItem(GEM_KEY_STORAGE) || "";
  }
  function saveGeminiKey(key){
    if (!getRememberGeminiKey()){
      localStorage.removeItem(GEM_KEY_STORAGE);
      return;
    }
    if (key) localStorage.setItem(GEM_KEY_STORAGE, key);
    else localStorage.removeItem(GEM_KEY_STORAGE);
  }
  function getGeminiModel(){
    return localStorage.getItem(GEM_MODEL_STORAGE) || "gemini-2.5-flash";
  }
  function saveGeminiModel(model){
    if (model) localStorage.setItem(GEM_MODEL_STORAGE, model);
  }

  /* AI provider: "gemini" (Google key) or "shop" (ShopAIKey) */
  function getShopKey(){
    return localStorage.getItem(SHOP_KEY_STORAGE) || "";
  }
  function saveShopKey(key){
    if (key) localStorage.setItem(SHOP_KEY_STORAGE, key);
    else localStorage.removeItem(SHOP_KEY_STORAGE);
  }
  function getShopModel(){
    return localStorage.getItem(SHOP_MODEL_STORAGE) || "claude-opus-4-8";
  }
  function saveShopModel(model){
    if (model) localStorage.setItem(SHOP_MODEL_STORAGE, model);
  }
  function getAiProvider(){
    var v = localStorage.getItem(AI_PROVIDER_STORAGE);
    if (v === "shop" || v === "gemini") return v;
    return getShopKey() ? "shop" : "gemini";
  }
  function saveAiProvider(provider){
    localStorage.setItem(AI_PROVIDER_STORAGE, provider === "shop" ? "shop" : "gemini");
  }

  function shopFriendlyError(status, detailText){
    var detail = String(detailText || "");
    var msg;
    if (status === 401){
      msg = "Key ShopAIKey không đúng hoặc đã bị xóa. Hãy kiểm tra lại key đã dán ở tab Writing.";
    } else if (status === 403 || status === 404){
      msg = "Model đang chọn không thuộc nhóm của key ShopAIKey này. Hãy đổi model ở ô chọn model (tab Writing), hoặc tạo key đúng nhóm model trên shop rồi dán lại.";
    } else if (status === 402 || /insufficient|balance|quota|hết tiền|số dư/i.test(detail)){
      msg = "Tài khoản ShopAIKey đã hết số dư. Hãy nạp thêm trên shop rồi thử lại.";
    } else if (status === 429){
      msg = "ShopAIKey đang giới hạn tốc độ (429). Hãy chờ một chút rồi thử lại.";
    } else if (status >= 500){
      msg = "Máy chủ ShopAIKey đang lỗi tạm thời (" + status + "). Hãy thử lại sau ít phút.";
    } else {
      msg = "ShopAIKey trả lỗi " + status + ". Hãy thử lại, hoặc đổi model khác trong ô chọn model.";
    }
    var err = new Error(msg);
    err.status = status;
    err.isShopError = true;
    return err;
  }

  function checkShopKey(shopKey){
    var controller = window.AbortController ? new AbortController() : null;
    var timer = controller ? setTimeout(function(){ controller.abort(); }, 15000) : null;
    return fetch(SHOP_API_BASE + "/v1/models", {
      headers: { "Authorization": "Bearer " + shopKey },
      signal: controller ? controller.signal : undefined
    }).then(function(r){
      if (timer) clearTimeout(timer);
      if (r.ok){
        return r.json().catch(function(){ return null; }).then(function(data){
          var count = data && Array.isArray(data.data) ? data.data.length : 0;
          return count
            ? "Kết nối ShopAIKey thành công. Key dùng được " + count + " model trong nhóm của nó — nhớ chọn đúng một model trong số đó ở ô chọn model."
            : "Kết nối ShopAIKey thành công, key hợp lệ.";
        });
      }
      if (r.status === 401 || r.status === 403) throw shopFriendlyError(401, "");
      throw new Error("ShopAIKey trả lỗi " + r.status + " khi kiểm tra key. Hãy thử lại sau.");
    }).catch(function(err){
      if (timer) clearTimeout(timer);
      if (err && (err.isShopError || /^ShopAIKey trả lỗi/.test(err.message || ""))) throw err;
      if (err && err.name === "AbortError"){
        throw new Error("Hết thời gian kết nối tới ShopAIKey (15s). Hãy kiểm tra mạng rồi thử lại.");
      }
      return fetch(SHOP_API_BASE + "/usage?apiKey=" + encodeURIComponent(shopKey))
        .then(function(r2){
          if (r2.ok) return "Kết nối ShopAIKey thành công, key hợp lệ.";
          throw new Error("Không kết nối được tới ShopAIKey. Hãy kiểm tra mạng rồi thử lại.");
        })
        .catch(function(err2){
          if (err2 && /^Không kết nối/.test(err2.message || "")) throw err2;
          throw new Error("Không kết nối được tới ShopAIKey. Hãy kiểm tra mạng rồi thử lại.");
        });
    });
  }

  /* parts: Gemini-style [{text} | {inlineData:{mimeType,data}}]
     Returns Promise<{text, model, usage}> */
  function callShopChat(shopKey, model, parts, temperature, maxTokens){
    var content = [];
    (parts || []).forEach(function(part){
      if (part && part.text){
        content.push({ type: "text", text: part.text });
      } else if (part && part.inlineData && part.inlineData.data){
        content.push({
          type: "image_url",
          image_url: { url: "data:" + (part.inlineData.mimeType || "image/png") + ";base64," + part.inlineData.data }
        });
      }
    });
    var controller = window.AbortController ? new AbortController() : null;
    var timedOut = false;
    var timer = controller ? setTimeout(function(){ timedOut = true; controller.abort(); }, 90000) : null;
    return fetch(SHOP_API_BASE + "/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + shopKey
      },
      signal: controller ? controller.signal : undefined,
      body: JSON.stringify({
        model: model,
        messages: [{ role: "user", content: content }],
        temperature: typeof temperature === "number" ? temperature : 0.25,
        max_tokens: maxTokens || 8192
      })
    }).then(function(r){
      if (timer) clearTimeout(timer);
      if (!r.ok){
        return r.text().catch(function(){ return ""; }).then(function(t){
          throw shopFriendlyError(r.status, t);
        });
      }
      return r.json();
    }).then(function(data){
      var choice = data && Array.isArray(data.choices) ? data.choices[0] : null;
      var text = choice && choice.message ? String(choice.message.content || "") : "";
      if (!text) throw new Error("ShopAIKey không trả về nội dung. Hãy thử lại.");
      return { text: text, model: model, usage: (data && data.usage) || null };
    }).catch(function(err){
      if (timer) clearTimeout(timer);
      if (err && err.isShopError) throw err;
      if (timedOut || (err && err.name === "AbortError")){
        var timeoutErr = new Error("ShopAIKey phản hồi quá lâu (quá 90 giây). Hãy thử lại, hoặc đổi sang model nhanh hơn trong ô chọn model.");
        timeoutErr.isShopError = true;
        throw timeoutErr;
      }
      if (err && /^ShopAIKey không trả về/.test(err.message || "")) throw err;
      var netErr = new Error("Không kết nối được tới ShopAIKey. Hãy kiểm tra mạng rồi thử lại.");
      netErr.isShopError = true;
      throw netErr;
    });
  }

  /* ============ Cloud Sync (Cloudflare Worker + KV) ============
     Fill in the deployed Worker URL after Cloudflare deploy, e.g.
     "https://ielts-hani-sync.<account-subdomain>.workers.dev".
     While the placeholder below is unchanged, cloud sync stays OFF
     (local-only) so an accidental deploy cannot break saving. */
  var WORKER_URL = "https://ielts-hani-sync.hani-ielts.workers.dev";
  var AUTO_SYNC_DEBOUNCE_MS = 8000;   // coalesce bursts of edits into 1 KV write
  var AUTO_SYNC_MAX_WAIT_MS = 60000;  // but never wait longer than this
  var lastPushedSignature = "";
  var pendingPushState = null;
  var pendingSince = 0;

  function workerReady(){
    return WORKER_URL.indexOf("REPLACE-WITH-WORKER-URL") < 0;
  }

  function getCloudConfig(){
    try {
      var raw = localStorage.getItem(CLOUD_CFG_KEY);
      if (!raw){
        // One-time carry-over of Sync ID / auto-sync from the old Supabase config.
        var legacyRaw = localStorage.getItem(LEGACY_CLOUD_CFG_KEY);
        if (legacyRaw){
          var legacy = JSON.parse(legacyRaw);
          var carried = {
            syncId: (legacy.syncId || "").trim(),
            autoSync: legacy.autoSync !== false
          };
          localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(carried));
          return carried;
        }
        return { syncId: "", autoSync: true };
      }
      var c = JSON.parse(raw);
      return {
        syncId: (c.syncId || "").trim(),
        autoSync: c.autoSync !== false
      };
    } catch (e) {
      return { syncId: "", autoSync: true };
    }
  }

  function saveCloudConfig(cfg){
    var clean = {
      syncId: (cfg.syncId || "").trim(),
      autoSync: cfg.autoSync !== false
    };
    localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(clean));
    return clean;
  }

  function isCloudConfigured(cfg){
    cfg = cfg || getCloudConfig();
    return Boolean(workerReady() && cfg.syncId && cfg.syncId.length >= 4);
  }

  function setStatus(kind, text){
    if (typeof onSyncStatusChange === "function"){
      onSyncStatusChange(kind, text);
    }
  }

  function friendlyCloudError(err){
    var msg = (err && err.message) ? String(err.message) : "";
    if (err && (err.name === "TypeError" || err.name === "AbortError" || /failed to fetch|networkerror|load failed/i.test(msg))){
      return new Error("Không kết nối được tới máy chủ đồng bộ Cloudflare. Hãy kiểm tra mạng rồi thử lại — dữ liệu trên máy vẫn còn nguyên. Nếu vẫn lỗi, bấm 'Xuất file JSON sao lưu' để giữ một bản an toàn trước khi thử tiếp.");
    }
    return err;
  }

  function fetchCloud(path, options){
    options = options || {};
    if (typeof AbortController === "undefined") return fetch(WORKER_URL + path, options);
    var controller = new AbortController();
    var timer = setTimeout(function(){ controller.abort(); }, 15000);
    options.signal = controller.signal;
    return fetch(WORKER_URL + path, options).then(function(r){
      clearTimeout(timer);
      return r;
    }, function(err){
      clearTimeout(timer);
      throw err;
    });
  }

  function readWorkerJson(r){
    return r.text().then(function(t){
      var body = null;
      try { body = t ? JSON.parse(t) : null; } catch (e) { /* handled below */ }
      if (r.ok && body && body.ok) return body;
      if (r.status === 404 && body && body.error === "not_found"){
        var notFound = new Error(body.message || "Chưa có dữ liệu cho Sync ID này trên Cloud.");
        notFound.isNotFound = true;
        throw notFound;
      }
      if (body && body.message) throw new Error(body.message);
      throw new Error("Máy chủ đồng bộ trả lỗi HTTP " + r.status + ". Hãy thử lại sau ít phút; dữ liệu trên máy vẫn còn nguyên.");
    });
  }

  function stateSignature(state){
    // Content hash ignoring updatedAt (bumped on every local save),
    // so re-saving unchanged content does not burn a KV write.
    var copy = Object.assign({}, state);
    delete copy.updatedAt;
    var text = JSON.stringify(copy);
    var hash = 5381;
    for (var i = 0; i < text.length; i++){
      hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
    }
    return text.length + "|" + hash.toString(16);
  }

  function pushToCloud(state, opts){
    opts = opts || {};
    var cfg = getCloudConfig();
    if (!workerReady()){
      return Promise.reject(new Error("Đồng bộ Cloud chưa được bật trên bản web này. Dữ liệu vẫn lưu trên máy; hãy xuất file JSON sao lưu nếu cần chuyển máy."));
    }
    if (!isCloudConfigured(cfg)){
      return Promise.reject(new Error("Hãy nhập Mã đồng bộ (Sync ID tối thiểu 4 ký tự)."));
    }
    setStatus("syncing", "Đang lưu lên Cloud…");
    return fetchCloud("/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sync-Id": cfg.syncId
      },
      body: JSON.stringify({ data: state, updatedAt: state.updatedAt || new Date().toISOString() }),
      keepalive: Boolean(opts.keepalive)
    })
    .then(readWorkerJson)
    .then(function(){
      lastPushedSignature = stateSignature(state);
      var t = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
      setStatus("ok", "Đã đồng bộ Cloud (" + t + ")");
      return true;
    })
    .catch(function(err){
      setStatus("bad", "Lỗi đồng bộ Cloud");
      throw friendlyCloudError(err);
    });
  }

  function pullFromCloud(){
    var cfg = getCloudConfig();
    if (!workerReady()){
      return Promise.reject(new Error("Đồng bộ Cloud chưa được bật trên bản web này. Dữ liệu vẫn lưu trên máy; hãy xuất file JSON sao lưu nếu cần chuyển máy."));
    }
    if (!isCloudConfigured(cfg)){
      return Promise.reject(new Error("Hãy nhập Mã đồng bộ (Sync ID tối thiểu 4 ký tự)."));
    }
    setStatus("syncing", "Đang tải từ Cloud…");
    return fetchCloud("/sync", {
      method: "GET",
      headers: { "X-Sync-Id": cfg.syncId }
    })
    .then(readWorkerJson)
    .then(function(body){
      var remote = normalizeState(body.data);
      if (body.updatedAt && (!remote.updatedAt || new Date(body.updatedAt) > new Date(remote.updatedAt))){
        remote.updatedAt = body.updatedAt;
      }
      setStatus("ok", "Đã tải dữ liệu Cloud");
      return remote;
    })
    .catch(function(err){
      if (err && err.isNotFound){
        // First sync for this Sync ID: no cloud copy yet, not an error.
        setStatus("ok", "Cloud chưa có dữ liệu");
        return null;
      }
      setStatus("bad", "Lỗi kết nối Cloud");
      throw friendlyCloudError(err);
    });
  }

  function syncSmart(localState){
    var cfg = getCloudConfig();
    if (!isCloudConfigured(cfg)){
      setStatus("idle", "Lưu trên máy (Local)");
      return Promise.resolve({ action: "local", state: localState });
    }
    return pullFromCloud().then(function(remote){
      if (!remote){
        return pushToCloud(localState).then(function(){
          return { action: "pushed", state: localState };
        });
      }
      var localTs = Date.parse(localState.updatedAt || 0) || 0;
      var remoteTs = Date.parse(remote.updatedAt || 0) || 0;
      if (remoteTs > localTs + 1000){
        saveStateLocal(remote, false);
        if (typeof onRemoteApply === "function"){
          onRemoteApply(remote);
        }
        return { action: "pulled", state: remote };
      }
      if (localTs > remoteTs + 1000){
        return pushToCloud(localState).then(function(){
          return { action: "pushed", state: localState };
        });
      }
      setStatus("ok", "Cloud đã khớp");
      return { action: "synced", state: localState };
    });
  }

  function flushPendingPush(keepalive){
    if (pushTimer){ clearTimeout(pushTimer); pushTimer = null; }
    var state = pendingPushState;
    pendingPushState = null;
    pendingSince = 0;
    if (!state) return;
    if (stateSignature(state) === lastPushedSignature) return; // nothing new
    pushToCloud(state, { keepalive: keepalive }).catch(function(){ /* status already updated */ });
  }

  function schedulePush(state){
    saveStateLocal(state, true);
    var cfg = getCloudConfig();
    if (!isCloudConfigured(cfg) || !cfg.autoSync) return;
    // Coalesce bursts of edits: KV free plan allows 1,000 writes/day,
    // so wait for a quiet moment (max 60s) and skip unchanged payloads.
    pendingPushState = state;
    if (!pendingSince) pendingSince = Date.now();
    if (pushTimer) clearTimeout(pushTimer);
    setStatus("syncing", "Đang chờ lưu Cloud…");
    var wait = Math.min(AUTO_SYNC_DEBOUNCE_MS,
      Math.max(0, AUTO_SYNC_MAX_WAIT_MS - (Date.now() - pendingSince)));
    pushTimer = setTimeout(function(){ flushPendingPush(false); }, wait);
  }

  if (typeof document !== "undefined" && document.addEventListener){
    document.addEventListener("visibilitychange", function(){
      if (document.visibilityState === "hidden") flushPendingPush(true);
    });
    window.addEventListener("pagehide", function(){ flushPendingPush(true); });
  }

  function exportJson(state){
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "ielts-with-hani-backup-" + todayStr() + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  }

  function parseImportedJson(text){
    var parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") throw new Error("File JSON không hợp lệ.");
    return normalizeState(parsed);
  }

  return {
    todayStr: todayStr,
    defaultState: defaultState,
    normalizeState: normalizeState,
    loadState: loadState,
    saveStateLocal: saveStateLocal,
    schedulePush: schedulePush,
    getRememberGeminiKey: getRememberGeminiKey,
    setRememberGeminiKey: setRememberGeminiKey,
    getGeminiKey: getGeminiKey,
    saveGeminiKey: saveGeminiKey,
    getGeminiModel: getGeminiModel,
    saveGeminiModel: saveGeminiModel,
    getAiProvider: getAiProvider,
    saveAiProvider: saveAiProvider,
    getShopKey: getShopKey,
    saveShopKey: saveShopKey,
    getShopModel: getShopModel,
    saveShopModel: saveShopModel,
    checkShopKey: checkShopKey,
    callShopChat: callShopChat,
    getCloudConfig: getCloudConfig,
    saveCloudConfig: saveCloudConfig,
    isCloudConfigured: isCloudConfigured,
    pushToCloud: pushToCloud,
    pullFromCloud: pullFromCloud,
    syncSmart: syncSmart,
    exportJson: exportJson,
    parseImportedJson: parseImportedJson,
    setHandlers: function(handlers){
      onSyncStatusChange = handlers && handlers.onStatus;
      onRemoteApply = handlers && handlers.onRemoteApply;
    }
  };
})();
