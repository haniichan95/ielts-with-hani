"use strict";

/* =============== MAIN APP CONTROLLER =============== */

(function(){
  var DATA = window.HANI_DATA;
  var STORAGE = window.HANI_STORAGE;

  var state = STORAGE.loadState();
  var skill = "Listening";
  var selQ = {};
  var selErr = {};
  var selErrDetails = {};
  var editingPracticeId = null;
  var MAX_IMAGES_PER_QUESTION = 4;

  function esc(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function saveState(){
    STORAGE.schedulePush(state);
  }

  /* =============== BAND PROFILE =============== */
  function calcOverall(arr, key){
    if (!arr || !arr.length) return 0;
    var sum = arr.reduce(function(acc, b){ return acc + Number(b[key] || 0); }, 0);
    return Math.round((sum / arr.length) * 2) / 2;
  }

  function renderBands(){
    var bands = state.bands || DATA.DEFAULT_BANDS;
    var nowOverall = calcOverall(bands, "now");
    var targetOverall = calcOverall(bands, "target");
    var lrTarget = ((bands[0].target + bands[1].target) / 2).toFixed(1).replace(/\.0$/, ".0");
    var swTarget = ((bands[2].target + bands[3].target) / 2).toFixed(1).replace(/\.0$/, ".0");

    var pills = document.getElementById("heroPills");
    if (pills){
      pills.innerHTML =
        '<span class="pill">Hiện tại <b>Overall ' + nowOverall.toFixed(1) + '</b></span>' +
        '<span class="pill">Mục tiêu <b>Overall ' + targetOverall.toFixed(1) + '</b></span>' +
        '<span class="pill">Listening / Reading đích <b>' + bands[0].target.toFixed(1) + ' / ' + bands[1].target.toFixed(1) + '</b></span>' +
        '<span class="pill">Writing / Speaking đích <b>' + bands[2].target.toFixed(1) + ' / ' + bands[3].target.toFixed(1) + '</b></span>';
      void lrTarget;
      void swTarget;
    }

    var html = "";
    bands.forEach(function(b){
      var pct = Math.min(100, Math.round(b.now / 9 * 100));
      var mark = Math.min(100, Math.round(b.target / 9 * 100));
      var gap = (b.target - b.now).toFixed(1);
      html += '<div class="band-card"><div class="skill"><span>' + esc(b.skill) + '</span>' +
        '<span class="nums">hiện tại <b>' + Number(b.now).toFixed(1) + '</b> · đích <b>' + Number(b.target).toFixed(1) + '</b></span></div>' +
        '<div class="bar"><i style="width:' + pct + '%"></i><span class="target-mark" style="left:' + mark + '%"></span></div>' +
        '<div class="gap-note">' + (Number(gap) > 0 ? ("Còn cách đích " + gap + " band") : "Đã chạm đích — giữ phong độ nhé!") + "</div></div>";
    });
    document.getElementById("bandGrid").innerHTML = html;
  }

  function openBandModal(){
    var box = document.getElementById("bandFormFields");
    box.innerHTML = "";
    state.bands.forEach(function(b, idx){
      var row = document.createElement("div");
      row.className = "frow";
      row.style.marginTop = idx > 0 ? "10px" : "0";
      row.innerHTML =
        '<div><label class="fl">' + esc(b.skill) + ' — Hiện tại</label>' +
        '<input type="number" step="0.5" min="0" max="9" data-band-idx="' + idx + '" data-band-field="now" value="' + b.now + '" /></div>' +
        '<div><label class="fl">' + esc(b.skill) + ' — Mục tiêu</label>' +
        '<input type="number" step="0.5" min="0" max="9" data-band-idx="' + idx + '" data-band-field="target" value="' + b.target + '" /></div>';
      box.appendChild(row);
    });
    document.getElementById("bandModal").classList.remove("hidden");
  }

  /* =============== TABS =============== */
  var tabBtns = document.querySelectorAll("nav.tabs button");
  tabBtns.forEach(function(btn){
    btn.addEventListener("click", function(){
      tabBtns.forEach(function(b){ b.setAttribute("aria-selected", "false"); });
      btn.setAttribute("aria-selected", "true");
      document.querySelectorAll("section.page").forEach(function(s){ s.classList.remove("active"); });
      document.getElementById("page-" + btn.getAttribute("data-tab")).classList.add("active");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  /* =============== GOALS =============== */
  function parseLocalDate(value){
    if (!value) return null;
    var text = String(value).slice(0, 10);
    var parts = text.split("-").map(Number);
    if (parts.length !== 3 || parts.some(function(n){ return !n; })) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function currentWeekRange(){
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var mondayOffset = (today.getDay() + 6) % 7;
    var start = new Date(today);
    start.setDate(today.getDate() - mondayOffset);
    var end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { start: start, end: end, today: today, daysLeft: 7 - mondayOffset };
  }

  function isInCurrentWeek(value){
    var date = parseLocalDate(value);
    if (!date) return false;
    var range = currentWeekRange();
    return date >= range.start && date <= range.end;
  }

  function countThisWeek(items, dateField){
    return (items || []).filter(function(item){
      return isInCurrentWeek(item && item[dateField]);
    }).length;
  }

  function weekDone(key){
    if (key === "listening") return countThisWeek(state.practice.Listening, "date");
    if (key === "reading") return countThisWeek(state.practice.Reading, "date");
    if (key === "writing") return countThisWeek(state.essays, "date");
    if (key === "speaking") return (state.speakingLog || []).filter(isInCurrentWeek).length;
    if (key === "vocab"){
      var external = (state.externalVocabLog || []).reduce(function(sum, entry){
        return sum + (isInCurrentWeek(entry && entry.date) ? (Number(entry.words) || 0) : 0);
      }, 0);
      var learned = (state.vocab || []).filter(function(v){
        return v && v.known && isInCurrentWeek(v.learnedAt);
      }).length;
      return learned + external;
    }
    return 0;
  }

  function weeklyGoalItems(){
    return DATA.WEEK_DEFS.map(function(def){
      var done = weekDone(def.key);
      var goal = Math.max(0, Number(state.goalsWeek[def.key]) || 0);
      var pct = goal > 0 ? Math.min(100, Math.round(done / goal * 100)) : 0;
      return {
        def: def,
        done: done,
        goal: goal,
        pct: pct,
        remain: Math.max(0, goal - done),
        isDone: goal === 0 || done >= goal
      };
    });
  }

  function openWeeklyGoalTarget(item){
    var tabBtn = document.querySelector('nav.tabs button[data-tab="' + item.def.tab + '"]');
    if (tabBtn) tabBtn.click();
    if (item.def.tab === "practice" && item.def.skill) setSkill(item.def.skill);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function stepperRow(def, store, refresh){
    var row = document.createElement("div");
    row.className = "goal-row";
    var info = document.createElement("div");
    info.className = "g-info";
    info.innerHTML = '<div class="g-name"></div><div class="g-detail"></div>';
    info.querySelector(".g-name").textContent = def.name;
    info.querySelector(".g-detail").textContent = def.hint || def.unit;

    var st = document.createElement("div");
    st.className = "stepper";
    var minus = document.createElement("button");
    minus.type = "button";
    minus.textContent = "−";
    minus.setAttribute("aria-label", "Giảm " + def.name);

    var input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.value = store[def.key];
    input.setAttribute("aria-label", def.name);
    if (def.max) input.max = def.max;

    var plus = document.createElement("button");
    plus.type = "button";
    plus.textContent = "+";
    plus.setAttribute("aria-label", "Tăng " + def.name);

    var unit = document.createElement("span");
    unit.className = "unit";
    unit.textContent = def.unit;

    function setVal(v){
      v = Math.max(0, Math.floor(Number(v) || 0));
      if (def.max) v = Math.min(def.max, v);
      if (store === state.goalsWeek) ensureGoalHistory();
      store[def.key] = v;
      input.value = v;
      if (store === state.goalsWeek) recordGoalChange();
      saveState();
      refresh();
    }

    minus.addEventListener("click", function(){ setVal(store[def.key] - 1); });
    plus.addEventListener("click", function(){ setVal(store[def.key] + 1); });
    input.addEventListener("change", function(){ setVal(input.value); });

    st.appendChild(minus);
    st.appendChild(input);
    st.appendChild(plus);
    st.appendChild(unit);
    row.appendChild(info);
    row.appendChild(st);
    return row;
  }

  function refreshWeeklyGoals(){
    renderGoals();
    refreshAll();
  }

  function renderGoals(){
    ["weeklyGoals", "overviewWeeklyGoals"].forEach(function(id){
      var box = document.getElementById(id);
      if (!box) return;
      box.innerHTML = "";
      DATA.WEEK_DEFS.forEach(function(d){
        box.appendChild(stepperRow(d, state.goalsWeek, refreshWeeklyGoals));
      });
    });
  }


  function formatWeekDate(date){
    return date.getDate() + "/" + (date.getMonth() + 1);
  }

  function renderWeekProgress(){
    var box = document.getElementById("weekProgress");
    if (!box) return;
    var items = weeklyGoalItems();
    var activeItems = items.filter(function(item){ return item.goal > 0; });
    var overallPct = activeItems.length ? Math.round(activeItems.reduce(function(sum, item){
      return sum + item.pct;
    }, 0) / activeItems.length) : 100;
    var doneGroups = activeItems.filter(function(item){ return item.isDone; }).length;
    var range = currentWeekRange();
    var priority = { writing: 0, speaking: 1, listening: 2, reading: 3, vocab: 4 };
    var next = activeItems.filter(function(item){ return !item.isDone; }).sort(function(a, b){
      if (a.pct !== b.pct) return a.pct - b.pct;
      return priority[a.def.key] - priority[b.def.key];
    })[0];

    box.innerHTML = "";
    var summary = document.createElement("div");
    summary.className = "weekly-summary";
    var summaryText = activeItems.length
      ? "Đã đạt " + doneGroups + "/" + activeItems.length + " nhóm mục tiêu. " +
        (next ? "Ưu tiên tiếp theo là " + next.def.shortName + " (còn " + next.remain + " " + next.def.unitLabel + ")." : "Bạn đã hoàn thành mục tiêu tuần rồi, giỏi lắm!")
      : "Bạn chưa đặt mục tiêu tuần nào. Bấm “Chỉnh mục tiêu” để bắt đầu nhé.";
    summary.innerHTML =
      '<div class="weekly-ring" style="--weekly-pct:' + overallPct + '%"><div class="weekly-ring-inner"><b>' + overallPct + '%</b><span>tuần này</span></div></div>' +
      '<div class="weekly-summary-main"><h3>Tuần ' + formatWeekDate(range.start) + '–' + formatWeekDate(range.end) + ' · còn ' + range.daysLeft + ' ngày</h3>' +
      '<p>' + esc(summaryText) + '</p></div>';

    var nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "weekly-next" + (next ? "" : " done");
    nextBtn.textContent = next
      ? "Tiếp theo: " + next.remain + " " + next.def.unitLabel + " " + next.def.shortName + " →"
      : "Đã xong mục tiêu tuần ✓";
    if (next){
      nextBtn.addEventListener("click", function(){ openWeeklyGoalTarget(next); });
    } else {
      nextBtn.disabled = true;
    }
    summary.querySelector(".weekly-summary-main").appendChild(nextBtn);
    box.appendChild(summary);

    var grid = document.createElement("div");
    grid.className = "weekly-grid";
    items.forEach(function(item){
      var card = document.createElement("button");
      card.type = "button";
      card.className = "weekly-mini" + (item.isDone && item.goal > 0 ? " is-done" : "");
      card.setAttribute("aria-label", "Mở phần " + item.def.shortName + ": " + item.done + " trên " + item.goal);
      card.innerHTML =
        '<span class="weekly-icon">' + esc(item.def.icon) + '</span>' +
        '<span class="weekly-mini-name">' + esc(item.def.shortName) + '</span>' +
        '<span class="weekly-mini-num">' + item.done + '/' + item.goal + (item.isDone && item.goal > 0 ? ' ✓' : '') + '</span>' +
        '<span class="weekly-mini-remain">' + (item.goal === 0 ? 'không đặt mục tiêu' : item.isDone ? 'đã đạt' : 'còn ' + item.remain + ' ' + item.def.unitLabel) + '</span>' +
        '<span class="bar"><i style="width:' + item.pct + '%"></i></span>';
      card.addEventListener("click", function(){ openWeeklyGoalTarget(item); });
      grid.appendChild(card);
    });
    box.appendChild(grid);
  }


  function renderStats(){
    document.getElementById("stSessions").textContent = state.practice.Listening.length + state.practice.Reading.length;
    document.getElementById("stEssays").textContent = state.essays.length;
    var known = state.vocab.filter(function(v){ return v.known; }).length;
    document.getElementById("stVocab").innerHTML = known + '<span style="font-size:1.1rem;color:var(--ink-faint)"> / ' + state.vocab.length + "</span>";
    document.getElementById("stSpeaking").textContent = state.topics.reduce(function(a, t){ return a + Number(t.done || 0); }, 0);
    if (typeof updateVocabStats === "function") updateVocabStats();
    renderTopErr("Listening", document.getElementById("topErrListening"));
    renderTopErr("Reading", document.getElementById("topErrReading"));
  }

  function refreshAll(){
    renderBands();
    renderWeekProgress();
    renderBandProgress();
    renderTodayCard();
    renderWeeklyCalendar();
    renderWeeklyHistory();
    renderStats();
  }

  /* =============== PRACTICE (LISTENING / READING) =============== */
  function bandFromRaw(skillName, raw){
    var L = [[39,9],[37,8.5],[35,8],[32,7.5],[30,7],[26,6.5],[23,6],[18,5.5],[16,5],[13,4.5],[10,4],[6,3.5],[0,3]];
    var R = [[39,9],[37,8.5],[35,8],[33,7.5],[30,7],[27,6.5],[23,6],[19,5.5],[15,5],[13,4.5],[10,4],[6,3.5],[0,3]];
    var t = skillName === "Listening" ? L : R;
    for (var i = 0; i < t.length; i++){
      if (raw >= t[i][0]) return t[i][1];
    }
    return 3;
  }

  function wrongCount(){
    var c = document.getElementById("pCorrect").value;
    return c === "" ? 0 : Math.max(0, 40 - Number(c));
  }

  function errTotal(){
    var s = 0;
    for (var k in selErr) s += selErr[k];
    return s;
  }

  function updateErrAssigned(){
    document.getElementById("errAssigned").textContent = "Đã gán " + errTotal() + " / " + wrongCount() + " câu sai";
  }

  function updateBandHint(){
    var v = document.getElementById("pCorrect").value;
    if (v === ""){
      document.getElementById("bandHint").textContent = "Band quy đổi sẽ hiện ở đây khi bạn nhập số câu đúng.";
    } else {
      document.getElementById("bandHint").textContent = "Band " + skill + " quy đổi (Academic): ≈ " + bandFromRaw(skill, Number(v)).toFixed(1) + " · sai " + wrongCount() + " câu.";
    }
  }

  function getAllErrorNames(){
    var base = DATA.ERRORS[skill].concat(state.customErrors[skill] || []);
    var extra = Object.keys(selErr).filter(function(k){ return base.indexOf(k) < 0 && selErr[k] > 0; });
    return base.concat(extra);
  }

  function cloneErrItem(item){
    item = item || {};
    var imgs = Array.isArray(item.images) ? item.images.map(function(img){
      return {
        id: img.id || ("img-" + Date.now() + "-" + Math.floor(Math.random() * 10000)),
        name: img.name || "mistake.jpg",
        dataUrl: img.dataUrl || "",
        width: Number(img.width) || 0,
        height: Number(img.height) || 0,
        sizeKB: Number(img.sizeKB) || 0
      };
    }).filter(function(img){ return Boolean(img.dataUrl); }) : [];
    return {
      question: String(item.question || ""),
      text: String(item.text || ""),
      images: imgs
    };
  }

  function syncErrDetails(){
    Object.keys(selErrDetails).forEach(function(k){
      if (!selErr[k] || selErr[k] <= 0) delete selErrDetails[k];
    });
    Object.keys(selErr).forEach(function(k){
      var count = Number(selErr[k]) || 0;
      if (count <= 0){
        delete selErr[k];
        delete selErrDetails[k];
        return;
      }
      var list = Array.isArray(selErrDetails[k]) ? selErrDetails[k] : [];
      while (list.length < count) list.push({ question: "", text: "", images: [] });
      if (list.length > count) list = list.slice(0, count);
      selErrDetails[k] = list;
    });
  }

  function openPracticeLightbox(imgItem){
    var modal = document.getElementById("imgLightboxModal");
    var imgEl = document.getElementById("imgLightboxImg");
    var capEl = document.getElementById("imgLightboxCaption");
    if (!modal || !imgEl || !capEl || !imgItem || !imgItem.dataUrl) return;
    imgEl.src = imgItem.dataUrl;
    var meta = (imgItem.width && imgItem.height) ? (" (" + imgItem.width + "×" + imgItem.height + (imgItem.sizeKB ? (" · " + imgItem.sizeKB + " KB") : "") + ")") : "";
    capEl.textContent = (imgItem.name || "Ảnh lỗi sai") + meta;
    modal.classList.remove("hidden");
  }

  function compressPracticeImage(file){
    return new Promise(function(resolve, reject){
      if (!file || !file.type || file.type.indexOf("image/") !== 0){
        reject(new Error("Chỉ hỗ trợ file ảnh."));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function(){ reject(new Error("Không đọc được file ảnh.")); };
      reader.onload = function(){
        var img = new Image();
        img.onerror = function(){ reject(new Error("File ảnh bị lỗi hoặc không hỗ trợ.")); };
        img.onload = function(){
          var maxSide = 1200;
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (w > maxSide || h > maxSide){
            if (w >= h){
              h = Math.round(h * maxSide / w);
              w = maxSide;
            } else {
              w = Math.round(w * maxSide / h);
              h = maxSide;
            }
          }
          var canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          var dataUrl = canvas.toDataURL("image/jpeg", 0.78);
          var base64 = dataUrl.split(",")[1] || "";
          resolve({
            id: "img-" + Date.now() + "-" + Math.floor(Math.random() * 10000),
            name: file.name || ("mistake-" + new Date().toLocaleTimeString("vi-VN") + ".jpg"),
            dataUrl: dataUrl,
            width: w,
            height: h,
            sizeKB: Math.max(1, Math.round((base64.length * 3) / 4 / 1024))
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function extractPasteImages(ev){
    var cd = ev.clipboardData || window.clipboardData;
    if (!cd) return [];
    var files = [];
    if (cd.items){
      for (var i = 0; i < cd.items.length; i++){
        var it = cd.items[i];
        if (it.kind === "file" && it.type && it.type.indexOf("image/") === 0){
          var f = it.getAsFile();
          if (f) files.push(f);
        }
      }
    } else if (cd.files){
      for (var j = 0; j < cd.files.length; j++){
        if (cd.files[j].type && cd.files[j].type.indexOf("image/") === 0){
          files.push(cd.files[j]);
        }
      }
    }
    return files;
  }

  function appendImagesToMistake(item, files, onDone){
    var arr = Array.prototype.slice.call(files || []).filter(function(f){
      return f && f.type && f.type.indexOf("image/") === 0;
    });
    if (!arr.length) return;
    if (!Array.isArray(item.images)) item.images = [];
    var room = MAX_IMAGES_PER_QUESTION - item.images.length;
    if (room <= 0){
      window.alert("Tối đa " + MAX_IMAGES_PER_QUESTION + " ảnh cho mỗi câu sai.");
      return;
    }
    Promise.all(arr.slice(0, room).map(compressPracticeImage)).then(function(items){
      item.images = item.images.concat(items);
      if (typeof onDone === "function") onDone();
    }).catch(function(err){
      window.alert(err && err.message ? err.message : "Không thể xử lý ảnh.");
    });
  }

  function renderErrDetails(){
    syncErrDetails();
    var section = document.getElementById("errDetailsSection");
    var box = document.getElementById("errDetailsBox");
    var ordered = getAllErrorNames().filter(function(e){ return (selErr[e] || 0) > 0; });

    if (!ordered.length){
      section.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    section.classList.remove("hidden");
    box.innerHTML = "";

    ordered.forEach(function(errName){
      var items = selErrDetails[errName] || [];
      var grp = document.createElement("div");
      grp.className = "err-group";

      var head = document.createElement("div");
      head.className = "err-group-head";

      var title = document.createElement("div");
      title.className = "err-group-title";
      var nameSpan = document.createElement("span");
      nameSpan.textContent = errName;
      var cntBadge = document.createElement("span");
      cntBadge.className = "badge pink";
      cntBadge.textContent = items.length + " câu sai";
      title.appendChild(nameSpan);
      title.appendChild(cntBadge);

      var addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "btn ghost xs";
      addBtn.textContent = "+ Thêm câu";
      addBtn.addEventListener("click", function(){
        selErr[errName] = (selErr[errName] || 0) + 1;
        renderChips();
        renderErrDetails();
      });

      head.appendChild(title);
      head.appendChild(addBtn);
      grp.appendChild(head);

      items.forEach(function(item, qIdx){
        var card = document.createElement("div");
        card.className = "err-q-item";

        var top = document.createElement("div");
        top.className = "err-q-top";

        var numBadge = document.createElement("span");
        numBadge.className = "err-q-num";
        numBadge.textContent = "Câu sai #" + (qIdx + 1);

        var qInput = document.createElement("input");
        qInput.type = "text";
        qInput.className = "err-q-label";
        qInput.placeholder = "Số câu / vị trí (VD: Câu 14 · Part 2)";
        qInput.value = item.question || "";
        qInput.addEventListener("input", function(){
          item.question = this.value;
        });

        var rmQ = document.createElement("button");
        rmQ.type = "button";
        rmQ.className = "btn danger xs";
        rmQ.textContent = "Xóa câu";
        rmQ.addEventListener("click", function(){
          items.splice(qIdx, 1);
          if (items.length <= 0){
            delete selErr[errName];
            delete selErrDetails[errName];
          } else {
            selErr[errName] = items.length;
          }
          renderChips();
          renderErrDetails();
        });

        top.appendChild(numBadge);
        top.appendChild(qInput);
        top.appendChild(rmQ);
        card.appendChild(top);

        var ta = document.createElement("textarea");
        ta.rows = 2;
        ta.className = "err-q-note";
        ta.placeholder = "Ghi chú lỗi cụ thể (VD: Nghe nhầm số 15 thành 50, đáp án đúng là...) — hoặc bấm Ctrl+V để dán ảnh";
        ta.value = item.text || "";
        ta.addEventListener("input", function(){
          item.text = this.value;
        });
        ta.addEventListener("paste", function(ev){
          var imgs = extractPasteImages(ev);
          if (imgs.length){
            ev.preventDefault();
            appendImagesToMistake(item, imgs, renderErrDetails);
          }
        });
        card.appendChild(ta);

        var dz = document.createElement("div");
        dz.className = "img-dropzone err-q-dropzone";
        dz.tabIndex = 0;

        var dzHead = document.createElement("div");
        dzHead.className = "img-dz-head";
        var dzTitle = document.createElement("span");
        dzTitle.className = "img-dz-title";
        dzTitle.textContent = "📷 Hình ảnh cho câu này" + (item.images && item.images.length ? (" (" + item.images.length + "/" + MAX_IMAGES_PER_QUESTION + ")") : "");

        var dzActions = document.createElement("div");
        dzActions.className = "img-dz-actions";
        var fileLabel = document.createElement("label");
        fileLabel.className = "btn ghost xs";
        fileLabel.style.cssText = "display:inline-flex; align-items:center; cursor:pointer";
        fileLabel.appendChild(document.createTextNode("+ Chọn ảnh"));
        var fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.accept = "image/*";
        fileInput.multiple = true;
        fileInput.className = "hidden";
        fileInput.addEventListener("change", function(){
          if (this.files && this.files.length){
            appendImagesToMistake(item, this.files, renderErrDetails);
          }
          this.value = "";
        });
        fileLabel.appendChild(fileInput);
        dzActions.appendChild(fileLabel);
        dzHead.appendChild(dzTitle);
        dzHead.appendChild(dzActions);
        dz.appendChild(dzHead);

        var dzHint = document.createElement("div");
        dzHint.className = "img-dz-hint";
        dzHint.textContent = "Bấm chọn ảnh, kéo thả file ảnh, hoặc bấm vào đây rồi Ctrl+V để dán ảnh chụp câu hỏi/transcript.";
        dz.appendChild(dzHint);

        dz.addEventListener("paste", function(ev){
          var imgs = extractPasteImages(ev);
          if (imgs.length){
            ev.preventDefault();
            appendImagesToMistake(item, imgs, renderErrDetails);
          }
        });
        dz.addEventListener("dragover", function(ev){
          ev.preventDefault();
          dz.classList.add("dragover");
        });
        dz.addEventListener("dragleave", function(){
          dz.classList.remove("dragover");
        });
        dz.addEventListener("drop", function(ev){
          ev.preventDefault();
          dz.classList.remove("dragover");
          if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length){
            appendImagesToMistake(item, ev.dataTransfer.files, renderErrDetails);
          }
        });

        if (item.images && item.images.length){
          var grid = document.createElement("div");
          grid.className = "img-preview-grid";
          item.images.forEach(function(imgObj, imgIdx){
            var thumb = document.createElement("div");
            thumb.className = "img-thumb";

            var im = document.createElement("img");
            im.src = imgObj.dataUrl;
            im.alt = imgObj.name || "Ảnh lỗi sai";
            im.title = "Bấm để phóng to ảnh";
            im.addEventListener("click", function(){ openPracticeLightbox(imgObj); });

            var rmImg = document.createElement("button");
            rmImg.type = "button";
            rmImg.className = "img-rm";
            rmImg.textContent = "✕";
            rmImg.title = "Xóa ảnh này";
            rmImg.addEventListener("click", function(){
              item.images.splice(imgIdx, 1);
              renderErrDetails();
            });

            var meta = document.createElement("div");
            meta.className = "img-meta";
            meta.textContent = (imgObj.width && imgObj.height) ? (imgObj.width + "×" + imgObj.height + " · " + imgObj.sizeKB + "KB") : (imgObj.name || "Ảnh");

            thumb.appendChild(im);
            thumb.appendChild(rmImg);
            thumb.appendChild(meta);
            grid.appendChild(thumb);
          });
          dz.appendChild(grid);
        }

        card.appendChild(dz);
        grp.appendChild(card);
      });

      box.appendChild(grp);
    });
  }

  function renderChips(){
    var qc = document.getElementById("qTypeChips");
    qc.innerHTML = "";
    DATA.Q_TYPES[skill].forEach(function(q){
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.setAttribute("aria-pressed", selQ[q] ? "true" : "false");
      b.textContent = q;
      b.addEventListener("click", function(){
        selQ[q] = !selQ[q];
        renderChips();
      });
      qc.appendChild(b);
    });

    var ec = document.getElementById("errChips");
    ec.innerHTML = "";
    getAllErrorNames().forEach(function(e){
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      var n = selErr[e] || 0;
      b.setAttribute("aria-pressed", n > 0 ? "true" : "false");
      b.appendChild(document.createTextNode(e));
      if (n > 0){
        var c = document.createElement("span");
        c.className = "cnt";
        c.textContent = n;
        b.appendChild(c);
      }
      b.title = "Bấm để cộng 1 câu · Alt+bấm (hoặc chuột phải) để bớt";
      b.addEventListener("click", function(ev){
        if (ev.altKey){
          selErr[e] = Math.max(0, (selErr[e] || 0) - 1);
          if (!selErr[e]) delete selErr[e];
        } else {
          selErr[e] = (selErr[e] || 0) + 1;
        }
        renderChips();
        renderErrDetails();
        updateErrAssigned();
      });
      b.addEventListener("contextmenu", function(ev){
        ev.preventDefault();
        selErr[e] = Math.max(0, (selErr[e] || 0) - 1);
        if (!selErr[e]) delete selErr[e];
        renderChips();
        renderErrDetails();
        updateErrAssigned();
      });
      ec.appendChild(b);
    });
    updateErrAssigned();
  }

  function updatePracticeFormModeUI(){
    var isEditing = Boolean(editingPracticeId);
    document.getElementById("practiceTitle").textContent = (isEditing ? "Chỉnh sửa bài " : "Ghi bài ") + skill;
    document.getElementById("savePracticeBtn").textContent = isEditing ? "Cập nhật bài luyện" : "Lưu bài luyện";
    document.getElementById("cancelEditPractice").classList.toggle("hidden", !isEditing);
  }

  function clearPracticeFormFields(){
    document.getElementById("practiceForm").reset();
    selQ = {};
    selErr = {};
    selErrDetails = {};
    editingPracticeId = null;
    document.getElementById("pDate").value = STORAGE.todayStr();
    updateBandHint();
    updatePracticeFormModeUI();
    renderChips();
    renderErrDetails();
    renderPracticeList();
  }

  function startEditPractice(idx){
    var list = state.practice[skill] || [];
    var e = list[idx];
    if (!e) return;
    if (!e.id){
      e.id = "pr-" + Date.now() + "-" + idx;
    }
    editingPracticeId = e.id;

    document.getElementById("pName").value = e.name || "";
    document.getElementById("pLink").value = e.link || "";
    document.getElementById("pCorrect").value = e.correct != null ? e.correct : "";
    document.getElementById("pDate").value = e.date || STORAGE.todayStr();
    document.getElementById("pNote").value = e.note || "";

    selQ = {};
    (e.qtypes || []).forEach(function(q){ selQ[q] = true; });

    selErr = JSON.parse(JSON.stringify(e.errors || {}));
    selErrDetails = {};
    var srcDetails = e.errorDetails || {};
    Object.keys(srcDetails).forEach(function(k){
      if (Array.isArray(srcDetails[k])){
        selErrDetails[k] = srcDetails[k].map(cloneErrItem);
      }
    });

    updateBandHint();
    updatePracticeFormModeUI();
    renderChips();
    renderErrDetails();
    renderPracticeList();

    var card = document.getElementById("practiceCard");
    if (card && card.scrollIntoView){
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    document.getElementById("pName").focus();
  }

  function setSkill(s){
    skill = s;
    selQ = {};
    selErr = {};
    selErrDetails = {};
    editingPracticeId = null;
    document.getElementById("segListening").setAttribute("aria-pressed", s === "Listening" ? "true" : "false");
    document.getElementById("segReading").setAttribute("aria-pressed", s === "Reading" ? "true" : "false");
    document.getElementById("listTitle").textContent = "Các bài " + s + " đã ghi";
    updatePracticeFormModeUI();
    updateBandHint();
    renderChips();
    renderErrDetails();
    renderPracticeList();
  }

  function aggregateErrors(s){
    var agg = {};
    (state.practice[s] || []).forEach(function(e){
      for (var k in e.errors){
        agg[k] = (agg[k] || 0) + e.errors[k];
      }
    });
    return Object.keys(agg).map(function(k){ return { name: k, n: agg[k] }; }).sort(function(a, b){ return b.n - a.n; });
  }

  function renderFreqErr(){
    var agg = aggregateErrors(skill);
    var box = document.getElementById("freqErr");
    if (!agg.length){
      box.innerHTML = '<div class="empty">Chưa có dữ liệu lỗi cho ' + skill + ".</div>";
      return;
    }
    box.innerHTML = '<table class="mini"><tr><th>Lý do sai</th><th class="num">Tổng số câu</th></tr>' +
      agg.map(function(r){ return '<tr><td>' + esc(r.name) + '</td><td class="num">' + r.n + "</td></tr>"; }).join("") + "</table>";
  }

  function renderTopErr(s, box){
    var agg = aggregateErrors(s).slice(0, 5);
    if (!agg.length){
      box.innerHTML = '<div class="empty">Chưa có dữ liệu — ghi bài ' + s + " đầu tiên ở tab Luyện đề.</div>";
      return;
    }
    box.innerHTML = '<table class="mini"><tr><th>Lý do sai</th><th class="num">Câu</th></tr>' +
      agg.map(function(r){ return '<tr><td>' + esc(r.name) + '</td><td class="num">' + r.n + "</td></tr>"; }).join("") + "</table>";
  }

  function renderPracticeList(){
    var box = document.getElementById("practiceList");
    var list = state.practice[skill] || [];
    if (!list.length){
      box.innerHTML = '<div class="empty">Chưa ghi bài ' + skill + " nào.</div>";
      renderFreqErr();
      return;
    }
    box.innerHTML = "";
    list.forEach(function(e, idx){
      var errs = Object.keys(e.errors || {}).map(function(k){ return esc(k) + " ×" + e.errors[k]; }).join(" · ");
      var div = document.createElement("div");
      div.className = "entry" + (editingPracticeId && e.id === editingPracticeId ? " editing" : "");
      var isEditing = Boolean(editingPracticeId && e.id === editingPracticeId);
      div.innerHTML =
        '<button type="button" class="e-tab" aria-expanded="' + (isEditing ? "true" : "false") + '">' +
        '<span class="e-tab-main"><span class="e-name">' + esc(e.name) + '</span>' +
        '<span class="e-tab-hint">' + esc(e.date || "") + (e.date ? " · " : "") + "Bấm để xem chi tiết lỗi</span></span>" +
        '<span class="e-score">' + e.correct + "/40 · Band ≈ " + Number(e.band).toFixed(1) + "</span>" +
        '<span class="e-chevron" aria-hidden="true">▾</span></button>' +
        '<div class="e-body' + (isEditing ? "" : " hidden") + '">' +
        '<div class="e-meta">' + esc(e.date || "") + (e.qtypes && e.qtypes.length ? " · " + esc(e.qtypes.join(", ")) : "") +
        (e.link ? ' · <a href="' + esc(e.link) + '" target="_blank" rel="noopener">Link đề</a>' : "") + "</div>" +
        (errs ? '<div class="e-errs">Lỗi: ' + errs + "</div>" : "") +
        (e.note ? '<div class="e-errs">Ghi chú: ' + esc(e.note) + "</div>" : "") +
        "</div>";
      var entryBody = div.querySelector(".e-body");
      var entryTab = div.querySelector(".e-tab");
      entryTab.addEventListener("click", function(){
        var willOpen = entryBody.classList.contains("hidden");
        entryBody.classList.toggle("hidden", !willOpen);
        entryTab.setAttribute("aria-expanded", willOpen ? "true" : "false");
        entryTab.querySelector(".e-tab-hint").textContent =
          (e.date ? e.date + " · " : "") + (willOpen ? "Bấm để thu gọn" : "Bấm để xem chi tiết lỗi");
      });

      var detailsObj = e.errorDetails || {};
      var detailGroups = Object.keys(detailsObj).map(function(errName){
        var rawItems = Array.isArray(detailsObj[errName]) ? detailsObj[errName] : [];
        var nonEmpty = [];
        rawItems.forEach(function(it, qIdx){
          var hasContent = Boolean((it.question && it.question.trim()) || (it.text && it.text.trim()) || (it.images && it.images.length));
          if (hasContent){
            nonEmpty.push({ index: qIdx + 1, item: it });
          }
        });
        return { errName: errName, total: rawItems.length, items: nonEmpty };
      }).filter(function(g){ return g.items.length > 0; });

      if (detailGroups.length){
        var qDetailCount = 0;
        var imgCount = 0;
        detailGroups.forEach(function(g){
          qDetailCount += g.items.length;
          g.items.forEach(function(entryItem){
            imgCount += (entryItem.item.images ? entryItem.item.images.length : 0);
          });
        });

        var fold = document.createElement("details");
        fold.className = "fold practice-err-fold";
        fold.open = true;

        var summary = document.createElement("summary");
        summary.textContent = "Chi tiết các câu sai (" + qDetailCount + " câu có ghi chú" + (imgCount ? (" · " + imgCount + " ảnh") : "") + ")";
        fold.appendChild(summary);

        detailGroups.forEach(function(g){
          var gDiv = document.createElement("div");
          gDiv.className = "practice-err-group";

          var gTitle = document.createElement("div");
          gTitle.className = "practice-err-gtitle";
          gTitle.textContent = g.errName + " (" + g.total + " câu)";
          gDiv.appendChild(gTitle);

          g.items.forEach(function(entryItem){
            var it = entryItem.item;
            var qBox = document.createElement("div");
            qBox.className = "practice-err-q";

            var qHead = document.createElement("div");
            qHead.className = "practice-err-qhead";
            qHead.textContent = "Câu #" + entryItem.index + (it.question && it.question.trim() ? (" · " + it.question.trim()) : "");
            qBox.appendChild(qHead);

            if (it.text && it.text.trim()){
              var qText = document.createElement("div");
              qText.className = "practice-err-qtext";
              qText.textContent = it.text.trim();
              qBox.appendChild(qText);
            }

            if (it.images && it.images.length){
              var imgRow = document.createElement("div");
              imgRow.className = "practice-img-row";
              it.images.forEach(function(imgObj){
                if (!imgObj || !imgObj.dataUrl) return;
                var im = document.createElement("img");
                im.className = "practice-img-thumb";
                im.src = imgObj.dataUrl;
                im.alt = imgObj.name || "Ảnh câu sai";
                im.title = "Bấm để phóng to ảnh";
                im.addEventListener("click", function(){ openPracticeLightbox(imgObj); });
                imgRow.appendChild(im);
              });
              qBox.appendChild(imgRow);
            }

            gDiv.appendChild(qBox);
          });

          fold.appendChild(gDiv);
        });

        entryBody.appendChild(fold);
      }

      var actions = document.createElement("div");
      actions.className = "e-actions";

      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn ghost xs";
      editBtn.textContent = "Sửa";
      editBtn.addEventListener("click", function(){
        startEditPractice(idx);
      });
      actions.appendChild(editBtn);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "btn danger xs";
      del.textContent = "Xóa";
      del.addEventListener("click", function(){
        var removed = state.practice[skill].splice(idx, 1)[0];
        if (editingPracticeId && removed && removed.id === editingPracticeId){
          clearPracticeFormFields();
        }
        saveState();
        renderPracticeList();
        refreshAll();
      });
      actions.appendChild(del);
      entryBody.appendChild(actions);
      box.appendChild(div);
    });
    renderFreqErr();
  }

  /* =============== SPEAKING =============== */
  var timerId = null;
  var timerLeft = 0;
  var currentTopic = -1;

  function fmtTime(s){
    return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }

  function stopTimer(){
    if (timerId){
      clearInterval(timerId);
      timerId = null;
    }
  }

  function playGentleBeep(){
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      var ctx = new AudioCtx();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 660;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch (e) {}
  }

  function startTimer(sec, phase){
    stopTimer();
    timerLeft = sec;
    document.getElementById("timerFace").textContent = fmtTime(timerLeft);
    document.getElementById("timerPhase").textContent = phase;
    timerId = setInterval(function(){
      timerLeft--;
      document.getElementById("timerFace").textContent = fmtTime(Math.max(0, timerLeft));
      if (timerLeft <= 0){
        stopTimer();
        document.getElementById("timerPhase").textContent = "Hết giờ!";
        playGentleBeep();
      }
    }, 1000);
  }

  function renderTopics(){
    var box = document.getElementById("topicList");
    if (!state.topics.length){
      box.innerHTML = '<div class="empty">Chưa có chủ đề nào.</div>';
      return;
    }
    box.innerHTML = "";
    state.topics.forEach(function(t, i){
      var d = document.createElement("div");
      d.className = "entry";
      d.innerHTML = '<div class="e-top"><span class="e-name"></span><span class="e-score"></span></div><div class="e-meta"></div>';
      d.querySelector(".e-name").textContent = t.name;
      d.querySelector(".e-score").textContent = "Đã luyện " + t.done + " lần";
      d.querySelector(".e-meta").textContent = t.part;

      var actions = document.createElement("div");
      actions.className = "e-actions";

      var pickBtn = document.createElement("button");
      pickBtn.type = "button";
      pickBtn.className = "btn ghost xs";
      pickBtn.textContent = currentTopic === i ? "Đang chọn ✓" : "Chọn luyện chủ đề này";
      pickBtn.addEventListener("click", function(){
        currentTopic = i;
        document.getElementById("timerTopic").textContent = "Chủ đề: " + t.name + " (" + t.part + ")";
        document.getElementById("timerPhase").textContent = "Sẵn sàng — bấm “Chuẩn bị 1 phút” hoặc “Nói 2 phút”.";
        renderTopics();
      });

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn danger xs";
      delBtn.textContent = "Xóa";
      delBtn.addEventListener("click", function(){
        state.topics.splice(i, 1);
        if (currentTopic === i) currentTopic = -1;
        else if (currentTopic > i) currentTopic--;
        saveState();
        renderTopics();
        refreshAll();
      });

      actions.appendChild(pickBtn);
      actions.appendChild(delBtn);
      d.appendChild(actions);
      box.appendChild(d);
    });
  }

  /* =============== VOCAB =============== */
  var flashIdx = 0;
  var flashFlipped = false;
  var fillIdx = -1;
  var trIdx = 0;
  var editingVocabId = null;
  var vocabFolderFilter = "__all__";
  var renamingVocabFolder = null;
  var deleteVocabFolderArmedFor = null;
  var vocabFolderPickerOpen = false;
  var vocabFolderPickerSelections = {};
  var vocabFormFolderSelections = [];
  var sentenceIdx = 0;
  var trVocabId = null;
  var trPrompt = null;
  var trRequestToken = 0;
  var sentenceVocabId = null;
  var vocabExpandedIds = {};
  var vocabListLimit = 10;
  var externalShowAll = false;

  function setVocabSection(name, open){
    var head = document.querySelector('[data-vocab-acc-toggle="' + name + '"]');
    var body = document.querySelector('[data-vocab-acc-body="' + name + '"]');
    if (!head || !body) return;
    head.setAttribute("aria-expanded", open ? "true" : "false");
    body.classList.toggle("hidden", !open);
  }
  function openVocabSection(name, scroll){
    setVocabSection(name, true);
    if (scroll){
      var el = document.querySelector('[data-vocab-acc="' + name + '"]');
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  function forumFlashWeekStats(){
    var log = Array.isArray(state.externalVocabLog) ? state.externalVocabLog : [];
    var week = log.filter(function(e){ return isInCurrentWeek(e.date); });
    return {
      words: week.reduce(function(sum,e){ return sum + (Number(e.words) || 0); }, 0),
      sessions: week.length,
      latest: log.slice().sort(function(a,b){ return String(b.date).localeCompare(String(a.date)); })[0] || null
    };
  }
  function renderVocabSummary(){
    var box = document.getElementById("vocabSummary");
    if (!box) return;
    var known = state.vocab.filter(function(v){ return v.known; }).length;
    var cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 6);
    var fresh = state.vocab.filter(function(v){
      if (!v.addedAt) return false;
      var d = new Date(v.addedAt + "T00:00:00");
      return !isNaN(d) && d >= cutoff;
    }).length;
    var ff = forumFlashWeekStats();
    box.innerHTML =
      '<span class="vocab-sum-pill">📚 <b>' + state.vocab.length + '</b> từ</span>' +
      '<span class="vocab-sum-pill">✓ Đã thuộc <b>' + known + '</b></span>' +
      '<span class="vocab-sum-pill">🌱 Đang ôn <b>' + (state.vocab.length - known) + '</b></span>' +
      '<span class="vocab-sum-pill">✨ Mới 7 ngày <b>' + fresh + '</b></span>' +
      '<span class="vocab-sum-pill">🌸 Forum Flash tuần này <b>' + ff.words + ' từ · ' + ff.sessions + ' buổi</b></span>';
    var setBadge = function(id, text){ var el = document.getElementById(id); if (el) el.textContent = text; };
    setBadge("vocabReviewBadge", vocabFolderLabel() + " · " + getReviewVocab().length + " từ");
    setBadge("vocabAddBadge", editingVocabId ? "Đang chỉnh sửa" : "Bấm để thêm từ");
    setBadge("vocabFolderBadge", getVocabFolders().length + " folder");
    setBadge("externalVocabBadge", "Tuần này: " + ff.words + " từ · " + ff.sessions + " buổi" +
      (ff.latest ? " · gần nhất: " + (ff.latest.lesson || "Forum Flash") + (ff.latest.date ? " (" + ff.latest.date + ")" : "") : ""));
  }


  function normalizeVocabFolderName(name){
    return String(name || "").trim().replace(/\s+/g, " ");
  }

  function ensureVocabFolder(name){
    var clean = normalizeVocabFolderName(name);
    if (!clean) return "";
    if (!Array.isArray(state.vocabFolders)) state.vocabFolders = [];
    var existing = state.vocabFolders.filter(function(folder){
      return folder.toLowerCase() === clean.toLowerCase();
    })[0];
    if (existing) return existing;
    state.vocabFolders.push(clean);
    return clean;
  }


  function getVocabItemFolders(item){
    var raw = Array.isArray(item.folders) ? item.folders.slice() : [];
    if (item.folder) raw.unshift(item.folder);
    var seen = {};
    return raw.map(normalizeVocabFolderName).filter(function(name){
      var key = name.toLowerCase();
      if (!name || seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  function setVocabItemFolders(item, folders){
    var seen = {};
    item.folders = (folders || []).map(function(name){
      return ensureVocabFolder(name);
    }).filter(function(name){
      var key = name.toLowerCase();
      if (!name || seen[key]) return false;
      seen[key] = true;
      return true;
    });
    item.folder = item.folders[0] || "";
    return item.folders;
  }

  function parseVocabFolderInput(value){
    return String(value || "").split(/[,;]/).map(normalizeVocabFolderName).filter(Boolean);
  }

  function resolveExistingVocabFolders(names){
    var existing = getVocabFolders();
    var seen = {};
    return (names || []).map(function(name){
      var clean = normalizeVocabFolderName(name);
      return existing.filter(function(folder){
        return folder.toLowerCase() === clean.toLowerCase();
      })[0] || "";
    }).filter(function(name){
      var key = name.toLowerCase();
      if (!name || seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  function getSelectedVocabFormFolders(){
    return resolveExistingVocabFolders(vocabFormFolderSelections);
  }

  function setVocabFormFolders(folders){
    vocabFormFolderSelections = resolveExistingVocabFolders(folders);
    renderVocabFormFolderSelector();
  }

  function renderVocabFormFolderSelector(){
    var box = document.getElementById("vFolderOptions");
    if (!box) return;
    var folders = getVocabFolders();
    vocabFormFolderSelections = resolveExistingVocabFolders(vocabFormFolderSelections);
    box.innerHTML = "";
    if (!folders.length){
      var empty = document.createElement("div");
      empty.className = "vocab-form-folders-empty";
      empty.textContent = "Chưa có folder nào. Hãy tạo folder ở mục “🗂 Folder từ vựng” bên dưới trước, rồi quay lại tick chọn ở đây nhé.";
      box.appendChild(empty);
      return;
    }
    folders.forEach(function(folder){
      var label = document.createElement("label");
      label.className = "vocab-form-folder-chip";
      var checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = folder;
      checkbox.checked = vocabFormFolderSelections.some(function(name){
        return name.toLowerCase() === folder.toLowerCase();
      });
      checkbox.setAttribute("aria-label", "Cho từ vào folder " + folder);
      checkbox.addEventListener("change", function(){
        if (checkbox.checked){
          vocabFormFolderSelections = resolveExistingVocabFolders(vocabFormFolderSelections.concat([folder]));
        } else {
          vocabFormFolderSelections = vocabFormFolderSelections.filter(function(name){
            return name.toLowerCase() !== folder.toLowerCase();
          });
        }
      });
      var text = document.createElement("span");
      text.textContent = "📁 " + folder;
      label.appendChild(checkbox);
      label.appendChild(text);
      box.appendChild(label);
    });
  }

  function vocabItemInFolder(item, folder){
    return getVocabItemFolders(item).some(function(name){
      return name.toLowerCase() === String(folder || "").toLowerCase();
    });
  }

  function getVocabFolders(){
    var seen = {};
    var folders = [];
    var itemFolders = [];
    state.vocab.forEach(function(v){ itemFolders = itemFolders.concat(getVocabItemFolders(v)); });
    (state.vocabFolders || []).concat(itemFolders).forEach(function(name){
      var clean = normalizeVocabFolderName(name);
      var key = clean.toLowerCase();
      if (!clean || seen[key]) return;
      seen[key] = true;
      folders.push(clean);
    });
    return folders.sort(function(a, b){ return a.localeCompare(b, "vi"); });
  }

  function vocabFolderLabel(){
    if (vocabFolderFilter === "__all__") return "Tất cả từ vựng";
    if (vocabFolderFilter === "__unfiled__") return "Chưa vào folder";
    return "Folder “" + vocabFolderFilter + "”";
  }

  function getFilteredVocabEntries(){
    return state.vocab.map(function(v, idx){
      return { item: v, index: idx };
    }).filter(function(entry){
      if (vocabFolderFilter === "__all__") return true;
      if (vocabFolderFilter === "__unfiled__") return !getVocabItemFolders(entry.item).length;
      return vocabItemInFolder(entry.item, vocabFolderFilter);
    });
  }

  function getReviewVocab(){
    return getFilteredVocabEntries().map(function(entry){ return entry.item; });
  }

  function updateVocabStats(){
    var known = state.vocab.filter(function(v){ return v.known; }).length;
    var review = getReviewVocab();
    var reviewKnown = review.filter(function(v){ return v.known; }).length;
    document.getElementById("vocabStats").textContent =
      "Đã thuộc " + known + " / " + state.vocab.length + " từ toàn bộ · " +
      vocabFolderLabel() + ": " + reviewKnown + " / " + review.length + " từ.";
    renderVocabSummary();
  }

  function setVocabFolderStatus(message){
    var status = document.getElementById("vocabFolderStatus");
    status.textContent = message || "";
    status.classList.toggle("hidden", !message);
  }

  function renderVocabFolders(){
    var folders = getVocabFolders();
    if (vocabFolderFilter !== "__all__" && vocabFolderFilter !== "__unfiled__" &&
        !folders.some(function(folder){ return folder.toLowerCase() === vocabFolderFilter.toLowerCase(); })){
      vocabFolderFilter = "__all__";
    }

    renderVocabFormFolderSelector();

    var bar = document.getElementById("vocabFolderBar");
    bar.innerHTML = "";
    function makeChoice(value, label, deckLabel, icon, items){
      return {
        value: value,
        label: label,
        deckLabel: deckLabel,
        icon: icon,
        count: items.length,
        known: items.filter(function(v){ return v.known; }).length
      };
    }
    var choices = [
      makeChoice("__all__", "Tất cả", "Tất cả từ vựng", "🗂️", state.vocab),
      makeChoice("__unfiled__", "Chưa vào folder", "Chưa vào folder", "📥", state.vocab.filter(function(v){ return !getVocabItemFolders(v).length; }))
    ].concat(folders.map(function(folder){
      return makeChoice(folder, "📁 " + folder, folder, "📁", state.vocab.filter(function(v){
        return vocabItemInFolder(v, folder);
      }));
    }));

    choices.forEach(function(choice){
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = choice.label + " (" + choice.count + ")";
      btn.setAttribute("aria-pressed", vocabFolderFilter === choice.value ? "true" : "false");
      btn.addEventListener("click", function(){
        setVocabFolderFilter(choice.value);
      });
      bar.appendChild(btn);
    });

    var deckBar = document.getElementById("studyFolderBar");
    if (deckBar){
      deckBar.innerHTML = "";
      choices.forEach(function(choice){
        var pct = choice.count ? Math.round(choice.known / choice.count * 100) : 0;
        var card = document.createElement("button");
        card.type = "button";
        card.className = "study-deck-card";
        card.setAttribute("aria-pressed", vocabFolderFilter === choice.value ? "true" : "false");
        card.setAttribute("aria-label", "Học folder " + choice.deckLabel + ", " + choice.count + " từ");
        card.innerHTML =
          '<span class="study-deck-icon">' + esc(choice.icon) + '</span>' +
          '<span class="study-deck-name">' + esc(choice.deckLabel) + '</span>' +
          '<span class="study-deck-meta">' + choice.count + ' từ · đã thuộc ' + choice.known + '</span>' +
          '<span class="bar"><i style="width:' + pct + '%"></i></span>';
        card.addEventListener("click", function(){
          setVocabFolderFilter(choice.value);
        });
        deckBar.appendChild(card);
      });
      var selected = choices.filter(function(choice){ return choice.value === vocabFolderFilter; })[0] || choices[0];
      document.getElementById("studyDeckSummary").textContent =
        "Đang học: " + selected.deckLabel + " · " + selected.count + " từ";
    }

    var isCustomFolder = vocabFolderFilter !== "__all__" && vocabFolderFilter !== "__unfiled__";
    var renameBtn = document.getElementById("renameVocabFolderBtn");
    var deleteBtn = document.getElementById("deleteVocabFolderBtn");
    var pickerBtn = document.getElementById("openVocabFolderPickerBtn");
    renameBtn.classList.toggle("hidden", !isCustomFolder);
    deleteBtn.classList.toggle("hidden", !isCustomFolder);
    pickerBtn.classList.toggle("hidden", !isCustomFolder);
    pickerBtn.textContent = vocabFolderPickerOpen ? "Đang chọn từ cho folder" : "＋ Thêm từ vào folder";
    renameBtn.textContent = renamingVocabFolder === vocabFolderFilter ? "Lưu tên mới" : "Đổi tên folder";
    deleteBtn.textContent = deleteVocabFolderArmedFor === vocabFolderFilter ? "Bấm lại để xóa folder" : "Xóa folder";
    updateVocabStats();
    renderVocabFolderPicker();
  }

  function closeVocabFolderPicker(){
    vocabFolderPickerOpen = false;
    vocabFolderPickerSelections = {};
    var picker = document.getElementById("vocabFolderPicker");
    if (picker) picker.classList.add("hidden");
  }

  function openVocabFolderPicker(){
    if (vocabFolderFilter === "__all__" || vocabFolderFilter === "__unfiled__"){
      setVocabFolderStatus("Hãy chọn một folder cụ thể trước, rồi bấm “Thêm từ vào folder”.");
      return;
    }
    vocabFolderPickerOpen = true;
    vocabFolderPickerSelections = {};
    state.vocab.forEach(function(v){
      vocabFolderPickerSelections[v.id] = vocabItemInFolder(v, vocabFolderFilter);
    });
    document.getElementById("vocabFolderPickerSearch").value = "";
    openVocabSection("folders", false);
    renderVocabFolders();
    document.getElementById("vocabFolderPicker").scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById("vocabFolderPickerSearch").focus();
  }

  function getVocabFolderPickerVisibleItems(){
    var query = document.getElementById("vocabFolderPickerSearch").value.trim().toLowerCase();
    if (!query) return state.vocab.slice();
    return state.vocab.filter(function(v){
      var haystack = [v.word, v.pos, v.meaning, v.topic, v.skill].concat(getVocabItemFolders(v)).join(" ").toLowerCase();
      return haystack.indexOf(query) >= 0;
    });
  }

  function renderVocabFolderPicker(){
    var picker = document.getElementById("vocabFolderPicker");
    if (!picker) return;
    var isCustomFolder = vocabFolderFilter !== "__all__" && vocabFolderFilter !== "__unfiled__";
    if (!vocabFolderPickerOpen || !isCustomFolder){
      picker.classList.add("hidden");
      return;
    }
    picker.classList.remove("hidden");
    document.getElementById("vocabFolderPickerTitle").textContent = "Thêm từ vào folder “" + vocabFolderFilter + "”";
    var selectedCount = state.vocab.filter(function(v){
      return Boolean(vocabFolderPickerSelections[v.id]);
    }).length;
    document.getElementById("vocabFolderPickerCount").textContent = selectedCount + " từ đã chọn";

    var list = document.getElementById("vocabFolderPickerList");
    var visible = getVocabFolderPickerVisibleItems();
    list.innerHTML = "";
    if (!state.vocab.length){
      list.innerHTML = '<div class="empty">Chưa có từ nào để chọn. Hãy thêm từ ở mục “＋ Thêm từ lạ” trước nhé.</div>';
      return;
    }
    if (!visible.length){
      list.innerHTML = '<div class="empty">Không tìm thấy từ nào khớp với ô tìm kiếm.</div>';
      return;
    }
    visible.forEach(function(v){
      var folders = getVocabItemFolders(v);
      var label = document.createElement("label");
      label.className = "vocab-picker-row";
      var checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = Boolean(vocabFolderPickerSelections[v.id]);
      checkbox.setAttribute("aria-label", "Chọn từ " + v.word + " cho folder " + vocabFolderFilter);
      checkbox.addEventListener("change", function(){
        vocabFolderPickerSelections[v.id] = checkbox.checked;
        renderVocabFolderPicker();
      });
      var main = document.createElement("span");
      main.className = "vocab-picker-main";
      main.innerHTML =
        '<span class="vocab-picker-word">' + esc(v.word) + (v.pos ? " (" + esc(v.pos) + ")" : "") + "</span>" +
        '<div class="vocab-picker-meta">' + esc(v.meaning) + " · " + esc(v.skill) +
        (v.topic ? " · " + esc(v.topic) : "") +
        (folders.length ? " · 📁 " + esc(folders.join(", ")) : " · Chưa vào folder") +
        (v.known ? " · Đã thuộc ✓" : " · Đang ôn") + "</div>";
      label.appendChild(checkbox);
      label.appendChild(main);
      list.appendChild(label);
    });
  }

  function setVocabFolderFilter(value){
    vocabFolderFilter = value;
    vocabListLimit = 10;
    renamingVocabFolder = null;
    deleteVocabFolderArmedFor = null;
    closeVocabFolderPicker();
    flashIdx = 0;
    fillIdx = -1;
    if (!editingVocabId && value !== "__all__" && value !== "__unfiled__"){
      vocabFormFolderSelections = resolveExistingVocabFolders([value]);
    }
    renderVocabFolders();
    renderVocabList();
    showFlash(0);
    newFill();
    trIdx = 0;
    sentenceIdx = 0;
    newTranslation(false);
    renderSentencePractice(false);
  }

  function addVocabItem(item){
    var folders = resolveExistingVocabFolders(Array.isArray(item.folders) ? item.folders : parseVocabFolderInput(item.folder));
    state.vocab.unshift({
      id: "voc-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      word: String(item.word || "").trim(),
      pos: String(item.pos || "").trim(),
      meaning: String(item.meaning || "").trim(),
      topic: String(item.topic || "").trim(),
      skill: item.skill || "Writing",
      folder: folders[0] || "",
      folders: folders,
      addedAt: STORAGE.todayStr(),
      example: String(item.example || "").trim(),
      known: false
    });
    var added = state.vocab[0];
    if (vocabFolderFilter === "__unfiled__" && added.folder){
      vocabFolderFilter = added.folder;
    } else if (vocabFolderFilter !== "__all__" && vocabFolderFilter !== "__unfiled__" &&
               !vocabItemInFolder(added, vocabFolderFilter)){
      vocabFolderFilter = added.folder || "__unfiled__";
    }
    flashIdx = 0;
    closeVocabFolderPicker();
    saveState();
    renderVocabFolders();
    renderVocabList();
    showFlash(0);
    refreshAll();
  }

  function setVocabEditMode(item){
    editingVocabId = item ? item.id : null;
    document.getElementById("vocabTitle").textContent = item ? "Chỉnh sửa từ vựng" : "Thêm từ vựng từ bài luyện";
    document.getElementById("vocabSubmitBtn").textContent = item ? "Lưu thay đổi" : "Lưu từ";
    document.getElementById("cancelEditVocab").classList.toggle("hidden", !item);
    var status = document.getElementById("vocabEditStatus");
    status.textContent = item ? "Đang chỉnh sửa: " + item.word + ". Sửa nội dung bên dưới rồi bấm “Lưu thay đổi”." : "";
    status.classList.toggle("hidden", !item);
  }

  function clearVocabEdit(resetForm){
    setVocabEditMode(null);
    if (resetForm){
      document.getElementById("vocabForm").reset();
      vocabFormFolderSelections = [];
      renderVocabFormFolderSelector();
    }
  }

  function startEditVocab(item){
    document.getElementById("vWord").value = item.word || "";
    document.getElementById("vPos").value = item.pos || "";
    document.getElementById("vMeaning").value = item.meaning || "";
    document.getElementById("vTopic").value = item.topic || "";
    var skillSelect = document.getElementById("vSkill");
    var skillValue = item.skill || "Writing";
    var hasSkill = Array.prototype.some.call(skillSelect.options, function(option){
      return option.value === skillValue;
    });
    if (!hasSkill){
      var option = document.createElement("option");
      option.value = skillValue;
      option.textContent = skillValue;
      skillSelect.appendChild(option);
    }
    skillSelect.value = skillValue;
    vocabFormFolderSelections = resolveExistingVocabFolders(getVocabItemFolders(item));
    renderVocabFormFolderSelector();
    document.getElementById("vExample").value = item.example || "";
    setVocabEditMode(item);
    setVocabSubtab("words");
    openVocabSection("add", false);
    renderVocabList();
    document.getElementById("vocabForm").scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById("vWord").focus();
    document.getElementById("vWord").select();
  }

  function updateVocabItem(item){
    var current = null;
    var currentIdx = -1;
    state.vocab.forEach(function(v, idx){
      if (v.id === editingVocabId){
        current = v;
        currentIdx = idx;
      }
    });
    if (!current) return false;
    current.word = String(item.word || "").trim();
    current.pos = String(item.pos || "").trim();
    current.meaning = String(item.meaning || "").trim();
    current.topic = String(item.topic || "").trim();
    current.skill = item.skill || "Writing";
    setVocabItemFolders(current, resolveExistingVocabFolders(Array.isArray(item.folders) ? item.folders : parseVocabFolderInput(item.folder)));
    current.example = String(item.example || "").trim();
    if (vocabFolderFilter === "__unfiled__" && current.folder){
      vocabFolderFilter = current.folder;
    } else if (vocabFolderFilter !== "__all__" && vocabFolderFilter !== "__unfiled__" &&
               !vocabItemInFolder(current, vocabFolderFilter)){
      vocabFolderFilter = current.folder || "__unfiled__";
    }
    closeVocabFolderPicker();
    saveState();
    renderVocabFolders();
    renderVocabList();
    showFlash(0);
    refreshAll();
    return true;
  }

  function renderVocabList(){
    var box = document.getElementById("vocabList");
    var pager = document.getElementById("vocabListPager");
    if (editingVocabId && !state.vocab.some(function(v){ return v.id === editingVocabId; })){
      clearVocabEdit(true);
    }
    renderVocabFolders();

    var searchEl = document.getElementById("vocabSearch");
    var query = searchEl ? searchEl.value.trim().toLowerCase() : "";
    var entries = getFilteredVocabEntries().filter(function(entry){
      if (!query) return true;
      var v = entry.item;
      var haystack = [v.word, v.pos, v.meaning, v.topic, v.skill, v.example].concat(getVocabItemFolders(v)).join(" ").toLowerCase();
      return haystack.indexOf(query) >= 0;
    });
    var badge = document.getElementById("vocabListBadge");
    if (badge) badge.textContent = (query || vocabFolderFilter !== "__all__")
      ? entries.length + " / " + state.vocab.length + " từ · " + vocabFolderLabel()
      : state.vocab.length + " từ";
    if (pager) pager.innerHTML = "";
    if (!state.vocab.length){
      box.innerHTML = '<div class="empty">Chưa có từ nào. Mở mục “＋ Thêm từ lạ” để thêm từ đầu tiên, hoặc lưu từ gợi ý từ Writing AI nhé.</div>';
      return;
    }
    if (!entries.length){
      box.innerHTML = '<div class="empty">' + (query
        ? "Không tìm thấy từ nào khớp với “" + esc(query) + "” trong " + esc(vocabFolderLabel().toLowerCase()) + "."
        : "Folder này chưa có từ nào. Mở mục “🗂 Folder từ vựng” rồi bấm “＋ Thêm từ vào folder” để tick các từ có sẵn.") + '</div>';
      return;
    }

    box.innerHTML = "";
    entries.slice(0, vocabListLimit).forEach(function(entry){
      var v = entry.item;
      var idx = entry.index;
      var isEditing = editingVocabId === v.id;
      var expanded = Boolean(vocabExpandedIds[v.id]) || isEditing;
      var folders = getVocabItemFolders(v);
      var div = document.createElement("div");
      div.className = "vocab-row" + (isEditing ? " editing" : "");
      div.setAttribute("data-vocab-row", v.id);

      var head = document.createElement("button");
      head.type = "button";
      head.className = "vocab-row-head";
      head.setAttribute("aria-expanded", expanded ? "true" : "false");
      head.setAttribute("aria-label", (expanded ? "Thu gọn từ " : "Mở chi tiết từ ") + v.word);
      head.innerHTML =
        '<span class="vocab-dot' + (v.known ? " known" : "") + '" title="' + (v.known ? "Đã thuộc" : "Đang ôn") + '"></span>' +
        '<span class="vocab-row-main"><span class="vocab-row-word">' + esc(v.word) + '</span>' +
        '<span class="vocab-row-meaning">' + esc(v.meaning) + '</span></span>' +
        '<span class="vocab-row-chips"><span class="vocab-chip">' + esc(v.skill || "") + '</span>' +
        folders.map(function(f){ return '<span class="vocab-chip">📁 ' + esc(f) + '</span>'; }).join("") + '</span>' +
        '<span class="vocab-row-chevron" aria-hidden="true">⌄</span>';
      head.addEventListener("click", function(){
        vocabExpandedIds[v.id] = !expanded;
        renderVocabList();
      });
      div.appendChild(head);

      if (expanded){
        var body = document.createElement("div");
        body.className = "vocab-row-body";
        body.innerHTML =
          '<div class="e-meta">' + (v.pos ? "(" + esc(v.pos) + ") · " : "") + esc(v.meaning) + " · " + esc(v.skill) +
          (v.topic ? " · " + esc(v.topic) : "") +
          (folders.length ? " · 📁 " + esc(folders.join(", ")) : " · Chưa vào folder") +
          " · " + (v.known ? "Đã thuộc ✓" : "Đang ôn") + "</div>" +
          (v.example ? '<div class="e-errs">VD: ' + esc(v.example) + "</div>" : "");
        var actions = document.createElement("div");
        actions.className = "e-actions";
        var toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "btn ghost xs";
        toggleBtn.textContent = v.known ? "Đánh dấu cần ôn lại" : "Đã thuộc ✓";
        toggleBtn.addEventListener("click", function(){
          v.known = !v.known;
          /* Đánh dấu ở danh sách không tính vào mục tiêu tuần (chỉ Flashcard mới tính);
             bỏ đánh dấu thì xóa mốc đã thuộc để tiến độ giảm trung thực. */
          delete v.learnedAt;
          saveState();
          renderVocabList();
          refreshAll();
        });
        var editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn ghost xs";
        editBtn.textContent = isEditing ? "Đang chỉnh sửa ✓" : "Chỉnh sửa";
        editBtn.setAttribute("aria-label", "Chỉnh sửa từ " + v.word);
        editBtn.addEventListener("click", function(){ startEditVocab(v); });
        var delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn danger xs";
        delBtn.textContent = "Xóa";
        delBtn.addEventListener("click", function(){
          if (editingVocabId === v.id) clearVocabEdit(true);
          delete vocabExpandedIds[v.id];
          closeVocabFolderPicker();
          state.vocab.splice(idx, 1);
          saveState();
          renderVocabList();
          showFlash(flashIdx);
          refreshAll();
        });
        actions.appendChild(toggleBtn);
        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        body.appendChild(actions);
        div.appendChild(body);
      }
      box.appendChild(div);
    });

    if (pager && entries.length > 10){
      if (vocabListLimit < entries.length){
        var moreBtn = document.createElement("button");
        moreBtn.type = "button";
        moreBtn.className = "btn ghost small";
        moreBtn.textContent = "Xem thêm (" + Math.min(10, entries.length - vocabListLimit) + " từ nữa · đang hiện " + Math.min(vocabListLimit, entries.length) + "/" + entries.length + ")";
        moreBtn.addEventListener("click", function(){
          vocabListLimit += 10;
          renderVocabList();
        });
        pager.appendChild(moreBtn);
      }
      if (vocabListLimit > 10){
        var lessBtn = document.createElement("button");
        lessBtn.type = "button";
        lessBtn.className = "btn ghost small";
        lessBtn.textContent = "Thu gọn danh sách";
        lessBtn.addEventListener("click", function(){
          vocabListLimit = 10;
          renderVocabList();
          openVocabSection("list", true);
        });
        pager.appendChild(lessBtn);
      }
    }
  }

  function showFlash(i){
    var review = getReviewVocab();
    if (!review.length){
      flashIdx = 0;
      flashFlipped = false;
      document.getElementById("flashWord").textContent = state.vocab.length ? "Folder này chưa có từ" : "Chưa có từ nào";
      document.getElementById("flashPos").textContent = state.vocab.length ? "Chọn folder khác hoặc thêm từ vào folder này nhé" : "Thêm từ đầu tiên ở mục “＋ Thêm từ lạ” nhé";
      document.getElementById("flashBack").classList.add("hidden");
      document.getElementById("flashTap").textContent = state.vocab.length ? "Chọn một folder ở phía trên để bắt đầu học" : "Thêm từ đầu tiên ở mục “＋ Thêm từ lạ” nhé";
      document.getElementById("flashEmptyActions").classList.toggle("hidden", !state.vocab.length);
      document.getElementById("flashAddWordsBtn").classList.toggle("hidden", vocabFolderFilter === "__all__" || vocabFolderFilter === "__unfiled__");
      return;
    }
    document.getElementById("flashEmptyActions").classList.add("hidden");
    flashIdx = ((i % review.length) + review.length) % review.length;
    flashFlipped = false;
    var v = review[flashIdx];
    document.getElementById("flashWord").textContent = v.word;
    document.getElementById("flashPos").textContent = (v.pos || "") + (v.topic ? " · " + v.topic : "") + (getVocabItemFolders(v).length ? " · 📁 " + getVocabItemFolders(v).join(", ") : "");
    var back = document.getElementById("flashBack");
    back.textContent = v.meaning + (v.example ? "\nVD: " + v.example : "");
    back.style.whiteSpace = "pre-wrap";
    back.classList.add("hidden");
    document.getElementById("flashTap").textContent = "Chạm để lật thẻ · " + (flashIdx + 1) + " / " + review.length + " · " + vocabFolderLabel();
    var flashKnownBtn = document.getElementById("flashKnown");
    if (flashKnownBtn){
      flashKnownBtn.textContent = (v.known && v.learnedAt) ? "Đánh dấu cần ôn lại" : "Đã thuộc từ này ✓";
    }
  }

  function fillCandidates(){
    return getReviewVocab().filter(function(v){
      return v.example && v.word && v.example.toLowerCase().indexOf(v.word.toLowerCase().split(" ")[0]) >= 0;
    });
  }

  function newFill(){
    var cands = fillCandidates();
    var st = document.getElementById("fillStatus");
    st.textContent = "";
    st.className = "status-line";
    if (!cands.length){
      document.getElementById("fillSentence").textContent = "Cần ít nhất 1 từ trong " + vocabFolderLabel().toLowerCase() + " có câu ví dụ chứa chính từ đó để luyện điền từ.";
      fillIdx = -1;
      return;
    }
    fillIdx = Math.floor(Math.random() * cands.length);
    var v = cands[fillIdx];
    var re = new RegExp(v.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    document.getElementById("fillSentence").textContent = "Điền từ còn thiếu (" + v.meaning + "):  " + v.example.replace(re, "______");
    document.getElementById("fillInput").value = "";
  }

  function ensureVocabPracticeArrays(v){
    if (!Array.isArray(v.sentences)) v.sentences = [];
    if (!Array.isArray(v.translationPrompts)) v.translationPrompts = [];
    if (!Array.isArray(v.translationAttempts)) v.translationAttempts = [];
    return v;
  }

  function getVocabAiKey(){
    if (STORAGE.getAiProvider() === "shop"){
      var shopInput = document.getElementById("shopKey");
      return (shopInput && shopInput.value.trim()) || STORAGE.getShopKey() || "";
    }
    var input = document.getElementById("gemKey");
    return (input && input.value.trim()) || STORAGE.getGeminiKey() || "";
  }

  function parseVocabAiJson(raw){
    var text = String(raw || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    var start = text.indexOf("{");
    var end = text.lastIndexOf("}");
    if (start >= 0 && end > start) text = text.slice(start, end + 1);
    return JSON.parse(text);
  }

  function callVocabGeminiJson(prompt){
    var key = getVocabAiKey();
    if (!key) return Promise.reject(new Error(STORAGE.getAiProvider() === "shop"
      ? "Chưa có API key ShopAIKey. Hãy dán key ở tab Writing trước nhé."
      : "Chưa có Gemini API key. Hãy dán key ở tab Writing trước nhé."));
    if (STORAGE.getAiProvider() === "shop"){
      var shopModelSel = document.getElementById("shopModel");
      var shopModel = (shopModelSel && shopModelSel.value) || STORAGE.getShopModel();
      return STORAGE.callShopChat(key, shopModel, [{ text: prompt }], 0.25, 1400).then(function(res){
        var parsed = parseVocabAiJson(res.text);
        parsed._model = res.model;
        return parsed;
      });
    }
    var selected = document.getElementById("gemModel") ? document.getElementById("gemModel").value : "";
    var models = [];
    [selected, "gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-3.8-flash"].forEach(function(model){
      if (model && models.indexOf(model) < 0) models.push(model);
    });
    function attempt(index){
      if (index >= models.length) return Promise.reject(new Error("Gemini đang bận hoặc hết quota miễn phí. Bạn thử lại sau nhé."));
      var controller = window.AbortController ? new AbortController() : null;
      var timer = controller ? setTimeout(function(){ controller.abort(); }, 30000) : null;
      return fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(models[index]) + ":generateContent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        signal: controller ? controller.signal : undefined,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.25, maxOutputTokens: 1400, responseMimeType: "application/json" }
        })
      }).then(function(r){
        if (timer) clearTimeout(timer);
        if (!r.ok){
          return r.text().then(function(t){
            var err = new Error("HTTP " + r.status + " " + t.slice(0, 160));
            err.status = r.status;
            throw err;
          });
        }
        return r.json();
      }).then(function(data){
        var parts = (((data.candidates || [])[0] || {}).content || {}).parts || [];
        var raw = parts.map(function(part){ return part.text || ""; }).join("").trim();
        if (!raw) throw new Error("Gemini không trả về nội dung.");
        var parsed = parseVocabAiJson(raw);
        parsed._model = models[index];
        return parsed;
      }).catch(function(err){
        if (timer) clearTimeout(timer);
        var retryable = !err.status || [404, 429, 500, 502, 503, 504].indexOf(err.status) >= 0 || err.name === "AbortError" || err instanceof SyntaxError;
        if (retryable && index + 1 < models.length) return attempt(index + 1);
        throw err;
      });
    }
    return attempt(0);
  }

  function vocabTargetUsed(text, v){
    var haystack = " " + String(text || "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ") + " ";
    var target = String(v.word || "").toLowerCase().trim();
    if (!target) return false;
    if (haystack.indexOf(" " + target + " ") >= 0) return true;
    var first = target.split(/\s+/)[0];
    return new RegExp("\\b" + first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(s|es|ed|ing|ly)?\\b", "i").test(text || "");
  }

  function setPracticeStatus(id, message, cls){
    var el = document.getElementById(id);
    el.textContent = message || "";
    el.className = "status-line" + (cls ? " " + cls : "") + (message ? "" : " hidden");
  }

  function fallbackTranslationPrompt(v){
    return {
      id: "fallback-" + v.id,
      vi: "Hãy dịch ý sau sang tiếng Anh bằng một câu tự nhiên về chủ đề " + (v.topic || v.skill || "IELTS") + ", trong đó có ý “" + v.meaning + "”.",
      en: v.example || ("Use “" + v.word + "” in a natural sentence about " + (v.topic || v.skill || "this topic") + "."),
      hint: "Từ mục tiêu: " + v.word + (v.pos ? " (" + v.pos + ")" : "") + " — " + v.meaning,
      source: "fallback"
    };
  }

  function renderTranslationPrompt(v, prompt){
    trVocabId = v ? v.id : null;
    trPrompt = prompt || null;
    var box = document.getElementById("trSentence");
    var ans = document.getElementById("trAnswer");
    ans.classList.add("hidden");
    ans.textContent = prompt ? "Đáp án mẫu: " + prompt.en : "";
    if (!v || !prompt){
      box.textContent = state.vocab.length ? "Folder/list đang chọn chưa có từ nào. Hãy chọn folder khác hoặc thêm từ vào folder này." : "Thêm từ vựng trước, câu dịch sẽ được soạn theo từ của bạn.";
      return;
    }
    box.innerHTML =
      '<div style="font-size:.85rem;font-weight:900;color:var(--pink-deep);margin-bottom:6px">Từ mục tiêu trong ' + esc(vocabFolderLabel()) + ' · ' + esc(v.skill) + (v.topic ? " · " + esc(v.topic) : "") + '</div>' +
      '<div>Dịch câu sau sang tiếng Anh:</div><div style="margin-top:6px">“' + esc(prompt.vi) + '”</div>' +
      '<div style="margin-top:8px;font-size:.88rem;color:var(--ink-soft)">Recall từ có nghĩa là “' + esc(v.meaning) + '” và dùng từ đó trong bản dịch.</div>';
  }

  function generateTranslationPrompt(v, token){
    ensureVocabPracticeArrays(v);
    var previous = v.translationPrompts.map(function(p){ return p.vi; }).slice(0, 8);
    var prompt =
      "Bạn là giáo viên IELTS. Hãy soạn MỘT câu tiếng Việt tự nhiên để học viên dịch sang tiếng Anh và bắt buộc phải recall/dùng từ mục tiêu.\n" +
      "Từ mục tiêu: " + v.word + "\nTừ loại: " + (v.pos || "không rõ") + "\nNghĩa: " + v.meaning + "\nKỹ năng: " + v.skill + "\nChủ đề: " + (v.topic || "IELTS") + "\nCâu ví dụ sẵn có: " + (v.example || "không có") + "\n" +
      "Yêu cầu:\n" +
      "- Câu tiếng Việt phải chứa ý/ngữ cảnh của nghĩa trên, không chứa từ tiếng Anh mục tiêu.\n" +
      "- Câu đủ cụ thể để bản dịch tự nhiên cần dùng từ mục tiêu hoặc dạng biến đổi đúng của nó.\n" +
      "- Độ khó khoảng IELTS Band 7.0-8.0, một câu duy nhất, không quá dài.\n" +
      "- Không lặp các câu đã dùng: " + JSON.stringify(previous) + "\n" +
      "Chỉ trả JSON đúng dạng: {\"vi\":\"câu tiếng Việt\",\"en\":\"bản dịch mẫu tiếng Anh có dùng từ mục tiêu\",\"hint\":\"gợi ý ngắn bằng tiếng Việt, không lộ đáp án hoàn chỉnh\"}";
    setPracticeStatus("trStatus", "AI đang soạn câu dịch quanh từ “" + v.word + "”…", "");
    return callVocabGeminiJson(prompt).then(function(parsed){
      if (token !== trRequestToken) return;
      if (!parsed.vi || !parsed.en) throw new Error("AI trả về câu dịch chưa đầy đủ.");
      var item = {
        id: "trp-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
        vi: String(parsed.vi).trim(),
        en: String(parsed.en).trim(),
        hint: String(parsed.hint || ("Từ mục tiêu: " + v.word + " — " + v.meaning)).trim(),
        source: "gemini",
        model: parsed._model || "",
        createdAt: new Date().toISOString()
      };
      v.translationPrompts.unshift(item);
      v.translationPrompts = v.translationPrompts.slice(0, 12);
      saveState();
      renderTranslationPrompt(v, item);
      setPracticeStatus("trStatus", "Đã soạn câu mới quanh từ “" + v.word + "” và lưu lại cho lần ôn sau.", "ok");
    }).catch(function(err){
      if (token !== trRequestToken) return;
      var stored = v.translationPrompts[0];
      renderTranslationPrompt(v, stored || fallbackTranslationPrompt(v));
      setPracticeStatus("trStatus", "Chưa soạn được câu bằng AI (" + err.message + ") Mình đang dùng câu/ý dịch dự phòng vẫn gắn với từ “" + v.word + "”.", "bad");
    });
  }

  function newTranslation(advance){
    var review = getReviewVocab();
    document.getElementById("trInput").value = "";
    document.getElementById("trFeedback").classList.add("hidden");
    document.getElementById("trFeedback").textContent = "";
    trRequestToken++;
    if (!review.length){
      renderTranslationPrompt(null, null);
      setPracticeStatus("trStatus", "", "");
      return;
    }
    if (advance) trIdx++;
    trIdx = ((trIdx % review.length) + review.length) % review.length;
    var v = ensureVocabPracticeArrays(review[trIdx]);
    var stored = v.translationPrompts[0];
    renderTranslationPrompt(v, stored || fallbackTranslationPrompt(v));
    if (getVocabAiKey() && (advance || !stored)){
      generateTranslationPrompt(v, trRequestToken);
    } else if (!getVocabAiKey()){
      setPracticeStatus("trStatus", "Câu vẫn gắn với từ trong list. Dán Gemini key ở tab Writing nếu muốn AI soạn câu tiếng Việt mới và kiểm tra bản dịch.", "");
    } else {
      setPracticeStatus("trStatus", "Đang dùng câu đã lưu cho từ “" + v.word + "”. Bấm “Câu dịch khác” để AI soạn câu mới.", "ok");
    }
  }

  function formatVocabAiFeedback(feedback){
    if (!feedback) return "Chưa kiểm tra bằng AI.";
    var lines = [];
    lines.push("Kết luận: " + (feedback.verdict || "Cần xem lại"));
    lines.push("Dùng từ mục tiêu: " + (feedback.usesTargetWord ? "Có ✓" : "Chưa rõ/chưa dùng ✗"));
    if (feedback.grammarFeedback) lines.push("Ngữ pháp: " + feedback.grammarFeedback);
    if (feedback.meaningFeedback) lines.push("Ngữ nghĩa/cách dùng từ: " + feedback.meaningFeedback);
    if (feedback.correctedSentence) lines.push("Câu sửa đúng: " + feedback.correctedSentence);
    if (feedback.naturalSentence && feedback.naturalSentence !== feedback.correctedSentence) lines.push("Câu tự nhiên hơn: " + feedback.naturalSentence);
    if (feedback.explanation) lines.push("Giải thích: " + feedback.explanation);
    return lines.join("\n");
  }

  function localVocabFeedback(text, v){
    var notes = [];
    if (!/^[A-Z]/.test(text.trim())) notes.push("nên viết hoa chữ đầu câu");
    if (!/[.!?]$/.test(text.trim())) notes.push("nên có dấu kết câu");
    return {
      verdict: "Đã lưu, chưa kiểm tra bằng AI",
      usesTargetWord: vocabTargetUsed(text, v),
      grammarFeedback: notes.length ? "Kiểm tra nhanh: " + notes.join(", ") + "." : "Kiểm tra nhanh chưa thấy lỗi viết hoa/dấu câu rõ ràng.",
      meaningFeedback: vocabTargetUsed(text, v) ? "Câu có chứa từ mục tiêu; cần AI để kiểm tra nghĩa và collocation kỹ hơn." : "Câu chưa thấy từ mục tiêu “" + v.word + "”.",
      correctedSentence: "",
      naturalSentence: "",
      explanation: "Dán Gemini key ở tab Writing rồi bấm kiểm tra lại để nhận nhận xét đầy đủ."
    };
  }

  function checkTranslation(){
    var review = getReviewVocab();
    var v = review.filter(function(item){ return item.id === trVocabId; })[0];
    var text = document.getElementById("trInput").value.trim();
    if (!v || !trPrompt){
      setPracticeStatus("trStatus", "Chưa có câu dịch để kiểm tra.", "bad");
      return;
    }
    if (!text){
      setPracticeStatus("trStatus", "Hãy viết bản dịch trước nhé.", "bad");
      document.getElementById("trInput").focus();
      return;
    }
    ensureVocabPracticeArrays(v);
    var attempt = {
      id: "tra-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      promptVi: trPrompt.vi,
      sampleEn: trPrompt.en,
      answer: text,
      feedback: null,
      createdAt: new Date().toISOString()
    };
    v.translationAttempts.unshift(attempt);
    v.translationAttempts = v.translationAttempts.slice(0, 30);
    saveState();
    var feedbackBox = document.getElementById("trFeedback");
    if (!getVocabAiKey()){
      attempt.feedback = localVocabFeedback(text, v);
      saveState();
      feedbackBox.textContent = formatVocabAiFeedback(attempt.feedback);
      feedbackBox.classList.remove("hidden");
      setPracticeStatus("trStatus", "Đã lưu bản dịch. Chưa kiểm tra sâu vì chưa có Gemini key.", "");
      return;
    }
    var btn = document.getElementById("trCheck");
    btn.disabled = true;
    setPracticeStatus("trStatus", "AI đang kiểm tra ngữ pháp, ngữ nghĩa và cách dùng từ “" + v.word + "”…", "");
    var prompt =
      "Bạn là giáo viên IELTS. Kiểm tra bản dịch của học viên.\n" +
      "Từ mục tiêu: " + v.word + " (" + (v.pos || "") + ") — " + v.meaning + "\n" +
      "Câu tiếng Việt: " + trPrompt.vi + "\nĐáp án mẫu: " + trPrompt.en + "\nBản dịch của học viên: " + text + "\n" +
      "Đánh giá riêng: dùng đúng từ mục tiêu/dạng biến đổi chưa, ngữ pháp, ngữ nghĩa có khớp câu gốc và collocation tự nhiên không. Không chấm điểm số.\n" +
      "Chỉ trả JSON: {\"verdict\":\"Đúng\" hoặc \"Cần sửa\",\"usesTargetWord\":true/false,\"grammarFeedback\":\"nhận xét ngắn tiếng Việt\",\"meaningFeedback\":\"nhận xét ngắn tiếng Việt\",\"correctedSentence\":\"câu sửa đúng, giữ ý học viên\",\"naturalSentence\":\"câu tự nhiên hơn nếu cần\",\"explanation\":\"giải thích ngắn vì sao sửa\"}";
    callVocabGeminiJson(prompt).then(function(parsed){
      attempt.feedback = parsed;
      saveState();
      feedbackBox.textContent = formatVocabAiFeedback(parsed);
      feedbackBox.classList.remove("hidden");
      document.getElementById("trAnswer").classList.remove("hidden");
      setPracticeStatus("trStatus", "Đã lưu bản dịch và kết quả kiểm tra cho từ “" + v.word + "”.", "ok");
    }).catch(function(err){
      attempt.feedback = localVocabFeedback(text, v);
      saveState();
      feedbackBox.textContent = formatVocabAiFeedback(attempt.feedback);
      feedbackBox.classList.remove("hidden");
      setPracticeStatus("trStatus", "Đã lưu bản dịch nhưng AI kiểm tra thất bại: " + err.message, "bad");
    }).finally(function(){ btn.disabled = false; });
  }

  function getSentenceVocab(advance){
    var review = getReviewVocab();
    if (!review.length) return null;
    if (advance) sentenceIdx++;
    sentenceIdx = ((sentenceIdx % review.length) + review.length) % review.length;
    return ensureVocabPracticeArrays(review[sentenceIdx]);
  }

  function renderSentencePractice(advance){
    var v = getSentenceVocab(advance);
    sentenceVocabId = v ? v.id : null;
    var prompt = document.getElementById("sentencePrompt");
    if (!v){
      prompt.textContent = state.vocab.length ? "Folder/list đang chọn chưa có từ nào. Hãy chọn folder khác hoặc thêm từ vào folder này." : "Thêm từ vựng trước để luyện đặt câu.";
      document.getElementById("savedSentences").innerHTML = "";
      return;
    }
    prompt.innerHTML =
      '<div style="font-size:.85rem;font-weight:900;color:var(--pink-deep);margin-bottom:6px">' + esc(vocabFolderLabel()) + ' · ' + esc(v.skill) + (v.topic ? " · " + esc(v.topic) : "") + '</div>' +
      '<div>Đặt một câu với <b>' + esc(v.word) + '</b>' + (v.pos ? " (" + esc(v.pos) + ")" : "") + ' — ' + esc(v.meaning) + '.</div>' +
      (v.example ? '<div style="margin-top:8px;font-size:.9rem;color:var(--ink-soft)">Câu ví dụ tham khảo: ' + esc(v.example) + '</div>' : "");
    renderSavedSentences(v);
  }

  function renderSavedSentences(v){
    var box = document.getElementById("savedSentences");
    box.innerHTML = "";
    if (!v || !v.sentences.length){
      box.innerHTML = '<div class="empty">Chưa có câu nào được lưu cho từ này.</div>';
      return;
    }
    v.sentences.forEach(function(record){
      var div = document.createElement("div");
      div.className = "saved-sentence";
      var date = record.createdAt ? new Date(record.createdAt).toLocaleString("vi-VN") : "";
      div.innerHTML =
        '<div class="ss-original">' + esc(record.text) + '</div>' +
        '<div class="ss-meta">' + esc(date) + (record.feedback && record.feedback.verdict ? " · " + esc(record.feedback.verdict) : " · Chưa kiểm tra bằng AI") + '</div>' +
        (record.feedback ? '<div class="ss-feedback">' + esc(formatVocabAiFeedback(record.feedback)) + '</div>' : "");
      var actions = document.createElement("div");
      actions.className = "ss-actions";
      var checkBtn = document.createElement("button");
      checkBtn.type = "button";
      checkBtn.className = "btn ghost xs";
      checkBtn.textContent = record.feedback ? "Kiểm tra lại bằng AI" : "Kiểm tra bằng AI";
      checkBtn.addEventListener("click", function(){ checkSavedSentence(v, record, checkBtn); });
      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn danger xs";
      delBtn.textContent = "Xóa câu";
      delBtn.addEventListener("click", function(){
        v.sentences = v.sentences.filter(function(item){ return item.id !== record.id; });
        saveState();
        renderSavedSentences(v);
        setPracticeStatus("sentenceStatus", "Đã xóa câu đã lưu.", "ok");
      });
      actions.appendChild(checkBtn);
      actions.appendChild(delBtn);
      div.appendChild(actions);
      box.appendChild(div);
    });
  }

  function checkSavedSentence(v, record, btn){
    if (!getVocabAiKey()){
      record.feedback = localVocabFeedback(record.text, v);
      saveState();
      renderSavedSentences(v);
      setPracticeStatus("sentenceStatus", "Đã lưu câu. Chưa kiểm tra sâu vì chưa có Gemini key ở tab Writing.", "");
      return;
    }
    if (btn) btn.disabled = true;
    setPracticeStatus("sentenceStatus", "AI đang kiểm tra ngữ pháp, ngữ nghĩa và cách dùng từ “" + v.word + "”…", "");
    var prompt =
      "Bạn là giáo viên IELTS. Kiểm tra câu học viên tự đặt để luyện từ vựng.\n" +
      "Từ mục tiêu: " + v.word + " (" + (v.pos || "") + ") — " + v.meaning + "\n" +
      "Chủ đề/kỹ năng: " + (v.topic || v.skill) + "\nCâu ví dụ đúng: " + (v.example || "không có") + "\nCâu của học viên: " + record.text + "\n" +
      "Đánh giá riêng: có dùng đúng từ mục tiêu/dạng biến đổi và collocation không, ngữ pháp có đúng không, ngữ nghĩa có rõ/tự nhiên và đúng nghĩa của từ không. Không chấm điểm số. Nếu câu đã đúng, nói rõ và chỉ gợi ý tự nhiên hơn nếu thật cần.\n" +
      "Chỉ trả JSON: {\"verdict\":\"Đúng\" hoặc \"Cần sửa\",\"usesTargetWord\":true/false,\"grammarFeedback\":\"nhận xét ngắn tiếng Việt\",\"meaningFeedback\":\"nhận xét ngắn tiếng Việt\",\"correctedSentence\":\"câu sửa đúng, giữ ý học viên\",\"naturalSentence\":\"câu tự nhiên hơn nếu cần\",\"explanation\":\"giải thích ngắn vì sao sửa\"}";
    callVocabGeminiJson(prompt).then(function(parsed){
      record.feedback = parsed;
      record.checkedAt = new Date().toISOString();
      saveState();
      var box = document.getElementById("sentenceFeedback");
      box.textContent = formatVocabAiFeedback(parsed);
      box.classList.remove("hidden");
      renderSavedSentences(v);
      setPracticeStatus("sentenceStatus", "Đã lưu câu và kết quả kiểm tra cho từ “" + v.word + "”.", "ok");
    }).catch(function(err){
      record.feedback = localVocabFeedback(record.text, v);
      saveState();
      renderSavedSentences(v);
      setPracticeStatus("sentenceStatus", "Đã lưu câu nhưng AI kiểm tra thất bại: " + err.message, "bad");
    }).finally(function(){ if (btn) btn.disabled = false; });
  }

  function saveSentencePractice(checkWithAi){
    var v = getSentenceVocab(false);
    var input = document.getElementById("sentenceInput");
    var text = input.value.trim();
    if (!v){
      setPracticeStatus("sentenceStatus", "Chưa có từ nào trong folder/list đang chọn.", "bad");
      return;
    }
    if (!text){
      setPracticeStatus("sentenceStatus", "Hãy viết câu trước nhé.", "bad");
      input.focus();
      return;
    }
    var record = {
      id: "sent-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      text: text,
      feedback: null,
      createdAt: new Date().toISOString()
    };
    v.sentences.unshift(record);
    input.value = "";
    document.getElementById("sentenceFeedback").classList.add("hidden");
    saveState();
    renderSavedSentences(v);
    if (checkWithAi){
      checkSavedSentence(v, record, document.getElementById("sentenceCheck"));
    } else {
      setPracticeStatus("sentenceStatus", "Đã lưu câu cho từ “" + v.word + "”. Bạn có thể bấm “Kiểm tra bằng AI” ở câu đã lưu.", "ok");
    }
  }

  /* =============== CLOUD SYNC MODAL =============== */
  function setSyncPill(kind, text){
    var dot = document.getElementById("syncDot");
    var lbl = document.getElementById("syncText");
    if (dot) dot.className = "dot " + (kind === "ok" ? "ok" : kind === "syncing" ? "syncing" : kind === "bad" ? "bad" : "");
    if (lbl) lbl.textContent = text;
  }

  function setSyncModalStatus(msg, cls){
    var el = document.getElementById("syncModalStatus");
    if (!el) return;
    el.textContent = msg;
    el.className = "status-line " + (cls || "");
  }

  function openSyncModal(){
    var cfg = STORAGE.getCloudConfig();
    document.getElementById("sbSyncId").value = cfg.syncId;
    document.getElementById("sbAutoSync").checked = cfg.autoSync;
    setSyncModalStatus("", "");
    document.getElementById("syncModal").classList.remove("hidden");
  }

  function applyRemoteState(newState){
    state = newState;
    renderAll();
  }

  /* =============== WEEKLY CALENDAR + HISTORY =============== */
  var CAL_DAYS = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"];
  var CAL_SHORT = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  var calendarEditing = false;
  var calendarDrafts = {};

  function weekKeyOf(date){
    var d = new Date(date); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function suggestedWeeklyPlan(){
    var g = state.goalsWeek || {};
    var cats = [
      { key: "reading", label: "Reading", n: Math.min(7, Number(g.reading) || 0) },
      { key: "listening", label: "Listening", n: Math.min(7, Number(g.listening) || 0) },
      { key: "writing", label: "Writing", n: Math.min(7, Number(g.writing) || 0) },
      { key: "speaking", label: "Speaking", n: Math.min(7, Number(g.speaking) || 0) }
    ];
    var vocabGoal = Number(g.vocab) || 0;
    if (vocabGoal > 0){
      var sessions = Math.min(4, Math.max(1, Math.ceil(vocabGoal / 8)));
      var per = Math.ceil(vocabGoal / sessions);
      cats.push({ key: "vocab", label: "Học " + per + " từ vựng", n: sessions });
    }
    var plan = [[], [], [], [], [], [], []];
    var queue = [];
    var maxN = Math.max.apply(null, cats.map(function(c){ return c.n; }).concat([0]));
    for (var i = 0; i < maxN; i++){
      cats.forEach(function(c){ if (i < c.n) queue.push(c.label); });
    }
    queue.forEach(function(label, idx){
      var day = idx % 6;
      var guard = 0;
      while (plan[day].indexOf(label) !== -1 && guard < 6){ day = (day + 1) % 6; guard++; }
      plan[day].push(label);
    });
    if (!plan[6].length) plan[6].push("Nghỉ / bù bài");
    return plan.map(function(items){
      return items.map(function(text, j){
        return { id: "plan-" + Math.random().toString(36).slice(2, 9) + j, text: text };
      });
    });
  }

  function ensureWeeklyPlan(){
    if (!Array.isArray(state.weeklyPlan) || state.weeklyPlan.length !== 7){
      state.weeklyPlan = suggestedWeeklyPlan();
    }
    var key = weekKeyOf(new Date());
    if (!state.weeklyPlanDone || state.weeklyPlanDone.weekKey !== key){
      state.weeklyPlanDone = { weekKey: key, ids: [] };
    }
    if (!state.weeklyHistory || typeof state.weeklyHistory !== "object") state.weeklyHistory = {};
  }

  function studyDateSet(){
    var set = {};
    function add(v){ var d = parseLocalDate(v); if (d) set[weekKeyOf(d) + "|" + d.getDay()] = d; }
    function addDate(v){
      var d = parseLocalDate(v);
      if (d) set[d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate()] = true;
    }
    (state.practice.Listening || []).forEach(function(x){ addDate(x.date); });
    (state.practice.Reading || []).forEach(function(x){ addDate(x.date); });
    (state.essays || []).forEach(function(x){ addDate(x.date); });
    (state.speakingLog || []).forEach(addDate);
    (state.vocab || []).forEach(function(x){ addDate(x.addedAt); addDate(x.learnedAt); });
    (state.externalVocabLog || []).forEach(function(x){ addDate(x.date); });
    return set;
  }

  function computeStreak(){
    var set = studyDateSet();
    function key(d){ return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var cursor = new Date(today);
    var studiedToday = !!set[key(today)];
    if (!studiedToday) cursor.setDate(cursor.getDate() - 1);
    var current = 0;
    while (set[key(cursor)]){ current++; cursor.setDate(cursor.getDate() - 1); }
    var best = 0, run = 0;
    var start = new Date(today); start.setDate(start.getDate() - 370);
    for (var d = new Date(start); d <= today; d.setDate(d.getDate() + 1)){
      if (set[key(d)]){ run++; if (run > best) best = run; } else run = 0;
    }
    return { current: current, best: Math.max(best, current), studiedToday: studiedToday };
  }

  function renderTodayCard(){
    var box = document.getElementById("todayTasks");
    if (!box) return;
    ensureWeeklyPlan();
    var todayIdx = (new Date().getDay() + 6) % 7;
    var doneIds = state.weeklyPlanDone.ids || [];
    var title = document.getElementById("todayTitle");
    if (title) title.textContent = "Hôm nay · " + CAL_DAYS[todayIdx] + " " + formatWeekDate(new Date());
    var streakEl = document.getElementById("streakLine");
    if (streakEl){
      var streak = computeStreak();
      streakEl.textContent = streak.current > 0
        ? "🔥 Học liên tục " + streak.current + " ngày" + (streak.best > streak.current ? " · kỷ lục " + streak.best + " ngày" : "") +
          (streak.studiedToday ? " — hôm nay đã học rồi!" : " — học một chút hôm nay để giữ streak nhé!")
        : "🔥 Chưa có streak — học một bài hoặc ghi một buổi từ vựng hôm nay để bắt đầu nhé!";
    }
    var overdue = [];
    for (var d = 0; d < todayIdx; d++){
      state.weeklyPlan[d].forEach(function(item){
        if (doneIds.indexOf(item.id) === -1) overdue.push({ item: item, day: d });
      });
    }
    function taskRow(item, label){
      var done = doneIds.indexOf(item.id) !== -1;
      return '<label class="cal-task today-task' + (done ? " done" : "") + '"><input type="checkbox" data-today-done="' + esc(item.id) + '"' + (done ? " checked" : "") + ' /> <span>' + esc(item.text) + (label ? ' <em>(' + label + ')</em>' : "") + '</span></label>';
    }
    var html = "";
    if (overdue.length){
      html += '<p class="today-overdue-title">⚠ Chưa làm từ đầu tuần (' + overdue.length + ' việc)</p>' +
        overdue.map(function(o){ return taskRow(o.item, CAL_SHORT[o.day]); }).join("");
    }
    var todayItems = state.weeklyPlan[todayIdx];
    html += todayItems.length
      ? todayItems.map(function(item){ return taskRow(item, ""); }).join("")
      : '<p class="cal-empty">Hôm nay lịch trống — nghỉ ngơi hoặc bù bài còn thiếu nhé.</p>';
    var remaining = overdue.length + todayItems.filter(function(i){ return doneIds.indexOf(i.id) === -1; }).length;
    if (remaining === 0 && (overdue.length || todayItems.length)){
      html += '<p class="today-done-msg">🎉 Xong hết việc hôm nay rồi, giỏi lắm!</p>';
    }
    box.innerHTML = html;
    box.querySelectorAll("[data-today-done]").forEach(function(cb){
      cb.addEventListener("change", function(){
        var id = cb.getAttribute("data-today-done");
        var ids = state.weeklyPlanDone.ids;
        if (cb.checked && ids.indexOf(id) === -1) ids.push(id);
        if (!cb.checked) state.weeklyPlanDone.ids = ids.filter(function(x){ return x !== id; });
        saveState();
        renderTodayCard();
        renderWeeklyCalendar();
      });
    });
  }

  function renderWeeklyCalendar(){
    var box = document.getElementById("weeklyCalendar");
    if (!box) return;
    ensureWeeklyPlan();
    var range = currentWeekRange();
    var todayIdx = (new Date().getDay() + 6) % 7;
    var doneIds = state.weeklyPlanDone.ids || [];
    box.innerHTML = state.weeklyPlan.map(function(items, dayIdx){
      var date = new Date(range.start); date.setDate(range.start.getDate() + dayIdx);
      var rows = items.map(function(item){
        if (calendarEditing){
          return '<div class="cal-edit-row"><input type="text" value="' + esc(item.text) + '" data-cal-text="' + dayIdx + ':' + esc(item.id) + '" />' +
            '<button type="button" class="btn ghost small" data-cal-del="' + dayIdx + ':' + esc(item.id) + '" aria-label="Xóa việc">✕</button></div>';
        }
        var done = doneIds.indexOf(item.id) !== -1;
        return '<label class="cal-task' + (done ? " done" : "") + '"><input type="checkbox" data-cal-done="' + esc(item.id) + '"' + (done ? " checked" : "") + ' /> <span>' + esc(item.text) + '</span></label>';
      }).join("");
      var addRow = calendarEditing
        ? '<div class="cal-add-row"><input type="text" placeholder="Thêm việc mới…" value="' + esc(calendarDrafts[dayIdx] || "") + '" data-cal-add-input="' + dayIdx + '" />' +
          '<button type="button" class="btn small cal-add-btn" data-cal-add="' + dayIdx + '">＋ Thêm việc</button></div>'
        : "";
      return '<div class="cal-day' + (dayIdx === todayIdx ? " today" : "") + '">' +
        '<div class="cal-day-head"><b>' + CAL_SHORT[dayIdx] + '</b><span>' + formatWeekDate(date) + (dayIdx === todayIdx ? " · hôm nay" : "") + '</span></div>' +
        (rows || '<p class="cal-empty">—</p>') + addRow + '</div>';
    }).join("");
    var editBtn = document.getElementById("editWeeklyPlanBtn");
    if (editBtn) editBtn.textContent = calendarEditing ? "✓ Xong chỉnh sửa" : "✎ Chỉnh sửa to-do-list";

    box.querySelectorAll("[data-cal-done]").forEach(function(cb){
      cb.addEventListener("change", function(){
        var id = cb.getAttribute("data-cal-done");
        var ids = state.weeklyPlanDone.ids;
        if (cb.checked && ids.indexOf(id) === -1) ids.push(id);
        if (!cb.checked) state.weeklyPlanDone.ids = ids.filter(function(x){ return x !== id; });
        saveState();
        renderWeeklyCalendar();
        renderTodayCard();
      });
    });
    box.querySelectorAll("[data-cal-text]").forEach(function(inp){
      inp.addEventListener("input", function(){
        var parts = inp.getAttribute("data-cal-text").split(":");
        var item = state.weeklyPlan[Number(parts[0])].filter(function(x){ return x.id === parts[1]; })[0];
        if (item){ item.text = inp.value.trim() || item.text; saveState(); }
      });
    });
    box.querySelectorAll("[data-cal-del]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var parts = btn.getAttribute("data-cal-del").split(":");
        var day = Number(parts[0]);
        state.weeklyPlan[day] = state.weeklyPlan[day].filter(function(x){ return x.id !== parts[1]; });
        saveState();
        renderWeeklyCalendar();
      });
    });
    function addCalendarTask(day){
      var inp = box.querySelector('[data-cal-add-input="' + day + '"]');
      var text = ((inp && inp.value) || calendarDrafts[day] || "").trim();
      if (!text) return false;
      state.weeklyPlan[day].push({ id: "plan-" + Date.now().toString(36) + day, text: text });
      delete calendarDrafts[day];
      saveState();
      renderWeeklyCalendar();
      return true;
    }
    box.querySelectorAll("[data-cal-add-input]").forEach(function(inp){
      inp.addEventListener("input", function(){
        calendarDrafts[Number(inp.getAttribute("data-cal-add-input"))] = inp.value;
      });
      inp.addEventListener("keydown", function(ev){
        if (ev.key === "Enter"){
          ev.preventDefault();
          addCalendarTask(Number(inp.getAttribute("data-cal-add-input")));
        }
      });
    });
    box.querySelectorAll("[data-cal-add]").forEach(function(btn){
      btn.addEventListener("click", function(){
        addCalendarTask(Number(btn.getAttribute("data-cal-add")));
      });
    });
  }

  function countInRange(items, dateField, start, end){
    return (items || []).filter(function(item){
      var d = parseLocalDate(item && item[dateField]);
      return d && d >= start && d <= end;
    }).length;
  }

  function doneInRange(key, start, end){
    if (key === "listening") return countInRange(state.practice.Listening, "date", start, end);
    if (key === "reading") return countInRange(state.practice.Reading, "date", start, end);
    if (key === "writing") return countInRange(state.essays, "date", start, end);
    if (key === "speaking") return (state.speakingLog || []).filter(function(v){
      var d = parseLocalDate(v); return d && d >= start && d <= end;
    }).length;
    if (key === "vocab"){
      var ext = (state.externalVocabLog || []).reduce(function(sum, e){
        var d = parseLocalDate(e && e.date);
        return sum + (d && d >= start && d <= end ? (Number(e.words) || 0) : 0);
      }, 0);
      var learnedInRange = (state.vocab || []).filter(function(v){
        var d = parseLocalDate(v && v.learnedAt);
        return v && v.known && d && d >= start && d <= end;
      }).length;
      return learnedInRange + ext;
    }
    return 0;
  }

  /* ---- Weekly-goal history ----
     goalsWeekHistory: [{from:"YYYY-MM-DD", goals:{...}}] — every goal edit is
     logged with its effective date (same-day edits coalesce to the latest).
     weeklyGoalOverrides: {"YYYY-MM-DD"(Monday): goals} — goals Hani enters
     once for an old week that predates the log. Past weeks are always judged
     against their own goals, never against today's goals. */
  function dateKeyOf(date){
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" +
      String(date.getDate()).padStart(2, "0");
  }

  function cloneGoals(goals){
    var out = {};
    DATA.WEEK_DEFS.forEach(function(def){
      out[def.key] = Math.max(0, Math.floor(Number(goals && goals[def.key]) || 0));
    });
    return out;
  }

  function ensureGoalHistory(){
    if (!Array.isArray(state.goalsWeekHistory)) state.goalsWeekHistory = [];
    if (!state.weeklyGoalOverrides || typeof state.weeklyGoalOverrides !== "object"){
      state.weeklyGoalOverrides = {};
    }
    if (!state.goalsWeekHistory.length){
      /* First load with no log: record today's goals effective today only.
         Never backdate — earlier weeks stay honestly "chưa ghi mục tiêu". */
      state.goalsWeekHistory.push({ from: dateKeyOf(new Date()), goals: cloneGoals(state.goalsWeek) });
      return true;
    }
    return false;
  }

  function recordGoalChange(){
    ensureGoalHistory();
    var today = dateKeyOf(new Date());
    var goals = cloneGoals(state.goalsWeek);
    var existing = null;
    state.goalsWeekHistory.forEach(function(entry){ if (entry.from === today) existing = entry; });
    if (existing) existing.goals = goals;
    else state.goalsWeekHistory.push({ from: today, goals: goals });
    state.goalsWeekHistory.sort(function(a, b){ return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; });
  }

  /* Goals in effect for a past week, or null when never recorded.
     Order: dated log (latest entry on/before that Sunday), then a manual
     per-week override Hani entered for that week. */
  function goalsForWeek(start){
    ensureGoalHistory();
    var end = new Date(start); end.setDate(start.getDate() + 6);
    var endKey = dateKeyOf(end);
    var found = null;
    state.goalsWeekHistory.forEach(function(entry){
      if (entry.from <= endKey) found = entry;
    });
    if (found) return { goals: cloneGoals(found.goals), source: "log" };
    var override = state.weeklyGoalOverrides[weekKeyOf(start)];
    if (override) return { goals: cloneGoals(override), source: "override" };
    return null;
  }

  function weekSummary(start, goals){
    var end = new Date(start); end.setDate(start.getDate() + 6);
    var items = DATA.WEEK_DEFS.map(function(def){
      var goal = Math.max(0, Number(goals[def.key]) || 0);
      var done = doneInRange(def.key, start, end);
      return { key: def.key, name: def.shortName, done: done, goal: goal,
               pct: goal > 0 ? Math.min(100, Math.round(done / goal * 100)) : null };
    });
    var active = items.filter(function(x){ return x.goal > 0; });
    var pct = active.length ? Math.round(active.reduce(function(s, x){ return s + x.pct; }, 0) / active.length) : 100;
    return { start: weekKeyOf(start), pct: pct, items: items, goals: cloneGoals(goals),
             doneGroups: active.filter(function(x){ return x.done >= x.goal; }).length,
             groups: active.length };
  }

  function snapshotCurrentWeek(){
    ensureWeeklyPlan();
    var seeded = ensureGoalHistory();
    var range = currentWeekRange();
    var snap = weekSummary(range.start, state.goalsWeek || {});
    var prev = state.weeklyHistory[snap.start];
    if (seeded || !prev || JSON.stringify(prev) !== JSON.stringify(snap)){
      state.weeklyHistory[snap.start] = snap;
      saveState();
    }
    return snap;
  }

  var historyGoalEditingKey = null;

  function historyGoalEditorHtml(weekKey, prefill, isOverride){
    var inputs = DATA.WEEK_DEFS.map(function(def){
      return '<label class="history-goal-field"><span>' + esc(def.shortName) + '</span>' +
        '<input type="number" min="0" step="1" inputmode="numeric" value="' +
        (Math.max(0, Math.floor(Number(prefill[def.key]) || 0))) +
        '" data-history-goal="' + def.key + '" aria-label="Mục tiêu ' + esc(def.shortName) + ' của tuần này" /></label>';
    }).join("");
    return '<div class="history-goal-editor" data-history-editor="' + esc(weekKey) + '">' +
      '<p class="history-goal-note">' + (isOverride
        ? "Đây là mục tiêu bạn đã nhập cho tuần này. Sửa số rồi bấm Lưu nếu cần chỉnh lại."
        : "Số điền sẵn bên dưới là mục tiêu hiện tại để bạn sửa lại cho đúng tuần đó — chưa được lưu cho tới khi bạn bấm Lưu.") + '</p>' +
      '<div class="history-goal-fields">' + inputs + '</div>' +
      '<div class="history-goal-actions">' +
      '<button type="button" class="btn small" data-history-goal-save="' + esc(weekKey) + '">Lưu mục tiêu tuần này</button>' +
      '<button type="button" class="btn ghost small" data-history-goal-cancel="1">Hủy</button>' +
      '</div></div>';
  }

  function renderWeeklyHistory(){
    var box = document.getElementById("weeklyHistory");
    if (!box) return;
    var current = snapshotCurrentWeek();
    var range = currentWeekRange();
    var rows = [{ snap: current, label: "Tuần này · đang diễn ra", source: "current" }];
    for (var w = 1; w <= 12; w++){
      var start = new Date(range.start); start.setDate(range.start.getDate() - 7 * w);
      var key = weekKeyOf(start);
      var saved = state.weeklyHistory[key];
      if (saved){
        /* Saved snapshot embeds that week's goals in its items (and, from
           now on, in snap.goals) — changing today's goals cannot alter it. */
        rows.push({ snap: saved, label: "", source: "snapshot" });
      } else {
        var resolved = goalsForWeek(start);
        if (resolved){
          var sum = weekSummary(start, resolved.goals);
          if (sum.items.some(function(x){ return x.done > 0; })){
            rows.push({ snap: sum, label: "", source: resolved.source });
          }
        } else {
          var counts = weekSummary(start, {});
          if (counts.items.some(function(x){ return x.done > 0; })){
            rows.push({ snap: counts, label: "", source: "unknown" });
          }
        }
      }
    }
    box.innerHTML = rows.map(function(row){
      var s = row.snap;
      var start = parseLocalDate(s.start);
      var end = new Date(start); end.setDate(start.getDate() + 6);
      var weekKey = s.start;
      if (row.source === "unknown"){
        var doneDetail = s.items.filter(function(x){ return x.done > 0; }).map(function(x){
          return x.name + " " + x.done;
        }).join(" · ");
        var unknownHtml = '<div class="history-row"><div class="history-main"><b>Tuần ' +
          formatWeekDate(start) + "–" + formatWeekDate(end) + '</b>' +
          '<span class="history-verdict mid">Chưa ghi mục tiêu tuần này</span>' +
          '<div class="history-detail">Đã làm: ' + esc(doneDetail) + '</div>' +
          '<button type="button" class="btn ghost small history-goal-btn" data-history-goal-open="' +
          esc(weekKey) + '">Nhập mục tiêu tuần này</button></div>' +
          '<div class="history-pct mid">—</div></div>' +
          '<div class="bar history-bar"><i style="width:0%"></i></div>';
        if (historyGoalEditingKey === weekKey){
          unknownHtml += historyGoalEditorHtml(weekKey, state.goalsWeek || {}, false);
        }
        return unknownHtml;
      }
      var verdict = row.label ? row.label
        : s.pct >= 80 ? "✓ Hoàn thành tốt" : s.pct >= 50 ? "Khá — chưa đạt hẳn" : "Chưa đạt";
      var cls = s.pct >= 80 ? "good" : s.pct >= 50 ? "mid" : "low";
      var detail = s.items.filter(function(x){ return x.goal > 0; }).map(function(x){
        return x.name + " " + x.done + "/" + x.goal;
      }).join(" · ");
      var html = '<div class="history-row"><div class="history-main"><b>Tuần ' + formatWeekDate(start) + "–" + formatWeekDate(end) + '</b>' +
        '<span class="history-verdict ' + cls + '">' + verdict + '</span>' +
        (row.source === "current" ? "" : '<span class="history-est">theo mục tiêu tuần đó</span>') +
        '<div class="history-detail">' + esc(detail) + '</div>';
      if (row.source === "override"){
        html += '<button type="button" class="btn ghost small history-goal-btn" data-history-goal-open="' +
          esc(weekKey) + '">Sửa mục tiêu tuần này</button>';
      }
      html += '</div><div class="history-pct ' + cls + '">' + s.pct + '%</div></div>' +
        '<div class="bar history-bar"><i style="width:' + s.pct + '%"></i></div>';
      if (row.source === "override" && historyGoalEditingKey === weekKey){
        html += historyGoalEditorHtml(weekKey, state.weeklyGoalOverrides[weekKey] || {}, true);
      }
      return html;
    }).join("");

    box.querySelectorAll("[data-history-goal-open]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var key = btn.getAttribute("data-history-goal-open");
        historyGoalEditingKey = historyGoalEditingKey === key ? null : key;
        renderWeeklyHistory();
      });
    });
    box.querySelectorAll("[data-history-goal-cancel]").forEach(function(btn){
      btn.addEventListener("click", function(){
        historyGoalEditingKey = null;
        renderWeeklyHistory();
      });
    });
    box.querySelectorAll("[data-history-goal-save]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var key = btn.getAttribute("data-history-goal-save");
        var editor = box.querySelector('[data-history-editor="' + key + '"]');
        if (!editor) return;
        var goals = {};
        editor.querySelectorAll("[data-history-goal]").forEach(function(inp){
          goals[inp.getAttribute("data-history-goal")] =
            Math.max(0, Math.floor(Number(inp.value) || 0));
        });
        ensureGoalHistory();
        state.weeklyGoalOverrides[key] = cloneGoals(goals);
        historyGoalEditingKey = null;
        saveState();
        renderWeeklyHistory();
      });
    });
  }

  /* =============== BAND PROGRESS & EXAM READINESS =============== */
  function medianOf(arr){
    if (!arr.length) return null;
    var sorted = arr.slice().sort(function(a, b){ return a - b; });
    var mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function bandSeries(skill){
    var rows = [];
    if (skill === "Listening" || skill === "Reading"){
      rows = (state.practice[skill] || []).map(function(e){
        return { date: e.date, band: Number(e.band) || bandFromRaw(skill, Number(e.correct) || 0), correct: Number(e.correct) };
      });
    } else if (skill === "Writing"){
      rows = (state.essays || []).map(function(e){
        return { date: e.date, band: Number(e.band) };
      });
    }
    return rows.filter(function(r){ return r.date && r.band > 0; })
      .sort(function(a, b){ return String(a.date).localeCompare(String(b.date)); });
  }

  function readinessVerdict(series, target){
    var n = series.length;
    if (n < 3) return { label: "Chưa đủ dữ liệu", cls: "low",
      note: "Cần ít nhất 5 bài full bấm giờ để kết luận đáng tin cậy (hiện có " + n + " bài)." };
    var last5 = series.slice(-5).map(function(r){ return r.band; });
    var med = medianOf(last5);
    var hits = last5.filter(function(b){ return b >= target; }).length;
    var hitRate = Math.round(hits / last5.length * 100);
    var min = Math.min.apply(null, last5);
    var stats = "Trung vị 5 bài gần nhất: " + med.toFixed(1) + " · đạt aim " + hits + "/" + last5.length +
      " bài (" + hitRate + "%) · thấp nhất " + min.toFixed(1);
    if (n >= 5 && med >= target && hitRate >= 80 && min >= target - 0.5)
      return { label: "✓ Sẵn sàng theo aim", cls: "good", note: stats + ". Điểm đã ổn định quanh aim, không còn bài nào tụt sâu." };
    if (med >= target - 0.5)
      return { label: "Gần aim", cls: "mid", note: stats + ". Chỉ còn thiếu sự ổn định: cần đa số bài chạm aim liên tục." };
    if (med >= target - 1)
      return { label: "Đang tiến bộ", cls: "mid", note: stats + ". Còn cách aim khoảng " + (target - med).toFixed(1) + " band theo trung vị." };
    return { label: "Còn cách aim", cls: "low", note: stats + ". Còn cách aim khoảng " + (target - med).toFixed(1) + " band theo trung vị." };
  }

  function bandChartSvg(series, target){
    var W = 520, H = 150, padL = 34, padR = 12, padT = 14, padB = 24;
    var bands = series.map(function(r){ return r.band; });
    var yMin = Math.max(3, Math.floor((Math.min.apply(null, bands.concat([target])) - 0.6) * 2) / 2);
    var yMax = 9;
    function x(i){ return series.length === 1 ? (padL + W - padR) / 2 : padL + i * (W - padL - padR) / (series.length - 1); }
    function y(b){ return padT + (yMax - b) * (H - padT - padB) / (yMax - yMin); }
    var grid = "";
    for (var b = Math.ceil(yMin * 2) / 2; b <= yMax; b += 0.5){
      grid += '<line x1="' + padL + '" y1="' + y(b) + '" x2="' + (W - padR) + '" y2="' + y(b) + '" class="chart-grid"/>' +
        '<text x="' + (padL - 5) + '" y="' + (y(b) + 4) + '" class="chart-label" text-anchor="end">' + b.toFixed(1) + '</text>';
    }
    var aim = '<line x1="' + padL + '" y1="' + y(target) + '" x2="' + (W - padR) + '" y2="' + y(target) + '" class="chart-aim"/>' +
      '<text x="' + (W - padR) + '" y="' + (y(target) - 5) + '" class="chart-aim-label" text-anchor="end">aim ' + target.toFixed(1) + '</text>';
    var medianPts = series.map(function(r, i){
      var windowBands = series.slice(Math.max(0, i - 4), i + 1).map(function(x){ return x.band; });
      return x(i).toFixed(1) + "," + y(medianOf(windowBands)).toFixed(1);
    }).join(" ");
    var dots = series.map(function(r, i){
      return '<circle cx="' + x(i) + '" cy="' + y(r.band) + '" r="4" class="chart-dot"><title>' +
        esc(r.date) + " · Band " + r.band.toFixed(1) + (r.correct != null && !isNaN(r.correct) ? " (" + r.correct + "/40)" : "") + '</title></circle>';
    }).join("");
    var first = series[0], last = series[series.length - 1];
    var dates = '<text x="' + padL + '" y="' + (H - 6) + '" class="chart-label">' + esc(String(first.date).slice(5)) + '</text>' +
      '<text x="' + (W - padR) + '" y="' + (H - 6) + '" class="chart-label" text-anchor="end">' + esc(String(last.date).slice(5)) + '</text>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" class="band-chart" role="img">' + grid + aim +
      (series.length > 1 ? '<polyline points="' + medianPts + '" class="chart-median"/>' : "") + dots + dates + '</svg>';
  }

  function renderBandProgress(){
    var box = document.getElementById("bandProgress");
    if (!box) return;
    var bands = state.bands || DATA.DEFAULT_BANDS;
    var skills = ["Listening", "Reading", "Writing"];
    var readyCount = 0;
    var html = skills.map(function(skill){
      var target = Number((bands.filter(function(b){ return b.skill === skill; })[0] || {}).target) || 7;
      var series = bandSeries(skill);
      var verdict = readinessVerdict(series, target);
      if (verdict.cls === "good") readyCount++;
      var body = series.length
        ? bandChartSvg(series, target)
        : '<p class="cal-empty">Chưa có bài nào được ghi điểm cho kỹ năng này.</p>';
      return '<div class="band-progress-item"><div class="band-progress-head"><b>' + skill + '</b>' +
        '<span class="history-verdict ' + verdict.cls + '">' + verdict.label + '</span></div>' + body +
        '<p class="band-progress-note">' + esc(verdict.note) + '</p></div>';
    }).join("");
    var summary = document.getElementById("readinessSummary");
    if (summary){
      summary.textContent = readyCount === 3
        ? "Cả Listening, Reading và Writing đều đã ổn định quanh aim. Speaking cần một buổi mock test với giáo viên để xác nhận nốt trước khi đăng ký thi."
        : "Hiện có " + readyCount + "/3 kỹ năng (Listening, Reading, Writing) ổn định quanh aim. Speaking chưa có điểm mock test nên web chưa kết luận được.";
    }
    box.innerHTML = html;
  }

  var editingExternalId = null;

  function renderExternalVocab(){
    var list = document.getElementById("externalVocabList");
    var summary = document.getElementById("externalVocabSummary");
    if (!list) return;
    if (!Array.isArray(state.externalVocabLog)) state.externalVocabLog = [];
    var dateInput = document.getElementById("extDate");
    if (dateInput && !dateInput.value) dateInput.value = STORAGE.todayStr();
    var weekWords = state.externalVocabLog.reduce(function(sum, entry){
      return sum + (isInCurrentWeek(entry.date) ? (Number(entry.words) || 0) : 0);
    }, 0);
    if (summary){
      var range = currentWeekRange();
      summary.textContent = state.externalVocabLog.length
        ? "Tuần này (" + formatWeekDate(range.start) + "–" + formatWeekDate(range.end) + ") đã ghi " + weekWords + " từ từ Forum Flash · tổng " + state.externalVocabLog.length + " buổi học." +
          (weekWords === 0 ? " Các buổi đã ghi thuộc tuần trước nên tính vào lịch sử tuần trước, không cộng vào progress tuần này." : "")
        : "Chưa ghi buổi học nào.";
    }
    renderVocabSummary();
    var extPager = document.getElementById("externalVocabPager");
    if (extPager) extPager.innerHTML = "";
    if (!state.externalVocabLog.length){ list.innerHTML = ""; return; }
    var visibleLog = externalShowAll ? state.externalVocabLog : state.externalVocabLog.slice(0, 3);
    list.innerHTML = visibleLog.map(function(entry){
      return '<div class="external-vocab-row"><span><b>' + esc(entry.lesson || "Forum Flash") + '</b> · ' +
        (Number(entry.words) || 0) + ' từ · ' + esc(entry.date || "") + '</span>' +
        '<span style="display:flex;gap:8px"><button type="button" class="btn ghost small" data-ext-edit="' + esc(entry.id) + '">Sửa</button>' +
        '<button type="button" class="btn ghost small" data-ext-del="' + esc(entry.id) + '">Xóa</button></span></div>';
    }).join("");
    list.querySelectorAll("[data-ext-edit]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var entry = state.externalVocabLog.filter(function(e){ return e.id === btn.getAttribute("data-ext-edit"); })[0];
        if (!entry) return;
        editingExternalId = entry.id;
        document.getElementById("extLesson").value = entry.lesson || "";
        document.getElementById("extWords").value = entry.words || "";
        document.getElementById("extDate").value = entry.date || STORAGE.todayStr();
        document.getElementById("externalVocabSubmitBtn").textContent = "✓ Lưu thay đổi";
        openVocabSection("external", false);
        document.getElementById("extLesson").focus();
      });
    });
    list.querySelectorAll("[data-ext-del]").forEach(function(btn){
      btn.addEventListener("click", function(){
        state.externalVocabLog = state.externalVocabLog.filter(function(e){ return e.id !== btn.getAttribute("data-ext-del"); });
        saveState();
        renderExternalVocab();
        refreshAll();
      });
    });
    if (extPager && state.externalVocabLog.length > 3){
      var extToggle = document.createElement("button");
      extToggle.type = "button";
      extToggle.className = "btn ghost small";
      extToggle.textContent = externalShowAll
        ? "Thu gọn (chỉ hiện 3 buổi gần nhất)"
        : "Xem tất cả " + state.externalVocabLog.length + " buổi";
      extToggle.addEventListener("click", function(){
        externalShowAll = !externalShowAll;
        renderExternalVocab();
      });
      extPager.appendChild(extToggle);
    }
  }

  /* =============== TỪ GẦN NGHĨA (trong tab Từ vựng) =============== */
  var editingSynId = null;
  var synReviewId = null;
  var synReviewRevealed = false;
  var synCollapsed = {};

  function ensureSynonymNotes(){
    if (!Array.isArray(state.synonymNotes)) state.synonymNotes = [];
    return state.synonymNotes;
  }
  function setVocabSubtab(which){
    document.querySelectorAll("[data-vocab-subtab]").forEach(function(btn){
      btn.setAttribute("aria-pressed", btn.getAttribute("data-vocab-subtab") === which ? "true" : "false");
    });
    document.getElementById("vocabWordsPanel").classList.toggle("hidden", which !== "words");
    document.getElementById("vocabSynonymsPanel").classList.toggle("hidden", which !== "synonyms");
  }
  function synWordRowHtml(w){
    w = w || {};
    return '<div class="syn-word-row">' +
      '<div class="syn-word-row-head"><b>Từ</b>' +
      '<button type="button" class="btn ghost xs syn-remove-word">✕ Bỏ từ này</button></div>' +
      '<div class="frow">' +
        '<div><label class="fl">Từ / cụm từ</label><input type="text" class="syn-w-word" placeholder="VD: painstaking" value="' + esc(w.word || "") + '" /></div>' +
        '<div><label class="fl">Sắc thái / nhấn mạnh</label><input type="text" class="syn-w-nuance" placeholder="VD: Nhấn mạnh sự kiên nhẫn, kỳ công" value="' + esc(w.nuance || "") + '" /></div>' +
      '</div>' +
      '<div class="frow">' +
        '<div><label class="fl">Ví dụ (tiếng Anh)</label><input type="text" class="syn-w-example" placeholder="VD: Restoring the old painting was a painstaking process." value="' + esc(w.example || "") + '" /></div>' +
        '<div><label class="fl">Dịch / giải thích (tiếng Việt)</label><input type="text" class="syn-w-translation" placeholder="VD: Việc phục chế bức tranh cổ là một quá trình cực kỳ tỉ mỉ và tốn công sức." value="' + esc(w.translation || "") + '" /></div>' +
      '</div></div>';
  }
  function renderSynWordRows(words){
    var box = document.getElementById("synWordRows");
    box.innerHTML = (words && words.length ? words : [{}, {}]).map(synWordRowHtml).join("");
    box.querySelectorAll(".syn-remove-word").forEach(function(btn){
      btn.addEventListener("click", function(){
        var rows = box.querySelectorAll(".syn-word-row");
        if (rows.length <= 2){ setSynStatus("Một nhóm cần ít nhất 2 từ nhé.", ""); return; }
        btn.closest(".syn-word-row").remove();
      });
    });
  }
  function readSynFormWords(){
    return Array.prototype.map.call(document.querySelectorAll("#synWordRows .syn-word-row"), function(row){
      return {
        word: row.querySelector(".syn-w-word").value.trim(),
        nuance: row.querySelector(".syn-w-nuance").value.trim(),
        example: row.querySelector(".syn-w-example").value.trim(),
        translation: row.querySelector(".syn-w-translation").value.trim()
      };
    }).filter(function(w){ return w.word; });
  }
  function setSynStatus(msg, kind){
    var el = document.getElementById("synStatus");
    el.textContent = msg || "";
    el.className = "status-line" + (msg ? "" : " hidden") + (kind ? " " + kind : "");
  }
  function clearSynForm(){
    editingSynId = null;
    document.getElementById("synForm").reset();
    renderSynWordRows(null);
    document.getElementById("synTitle").textContent = "Thêm nhóm từ gần nghĩa";
    document.getElementById("synSubmitBtn").textContent = "Lưu nhóm từ";
    document.getElementById("synCancelEditBtn").classList.add("hidden");
  }
  function synNoteTitle(note){
    return note.words.map(function(w){ return w.word; }).join(" ≈ ");
  }
  function synNoteDetailHtml(note){
    var rows = note.words.map(function(w){
      return '<div class="syn-detail-row"><b>' + esc(w.word) + '</b>' +
        (w.nuance ? ' <span class="syn-nuance">— ' + esc(w.nuance) + '</span>' : "") +
        (w.example ? '<div class="syn-example"><i>' + esc(w.example) + '</i></div>' : "") +
        (w.translation ? '<div class="syn-translation">' + esc(w.translation) + '</div>' : "") +
        '</div>';
    }).join("");
    return rows + (note.summary
      ? '<div class="note-box syn-summary"><b>Tóm lại:</b> ' + esc(note.summary) + '</div>' : "");
  }
  function renderSynonymNotes(){
    var notes = ensureSynonymNotes();
    document.getElementById("synCount").textContent = notes.length + " nhóm";
    var q = (document.getElementById("synSearch").value || "").trim().toLowerCase();
    var shown = notes.filter(function(n){
      if (!q) return true;
      var hay = (synNoteTitle(n) + " " + (n.common || "") + " " + (n.summary || "") + " " +
        n.words.map(function(w){ return w.word + " " + w.nuance + " " + w.example + " " + w.translation; }).join(" ")).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    var list = document.getElementById("synList");
    if (!notes.length){
      list.innerHTML = '<div class="syn-empty"><p><b>Chưa có nhóm từ gần nghĩa nào.</b></p>' +
        '<p>Gặp hai từ trông giống nghĩa nhau mà dùng khác nhau, bạn ghi vào form trên: mỗi từ nhấn mạnh điều gì, một ví dụ, rồi chốt “Tóm lại”.</p>' +
        '<button type="button" class="btn small" id="synExampleBtn">Thêm ví dụ painstaking ≈ thorough</button></div>';
      document.getElementById("synExampleBtn").addEventListener("click", function(){
        ensureSynonymNotes().unshift({
          id: "syn-" + Date.now().toString(36),
          createdAt: STORAGE.todayStr(),
          common: "Đều chỉ sự kỹ lưỡng, cẩn thận — nhưng nhấn mạnh hai khía cạnh khác nhau, không phải lúc nào cũng thay thế được cho nhau.",
          words: [
            { word: "painstaking", nuance: "Nhấn mạnh sự kiên nhẫn, kỳ công, tốn nhiều công sức chăm chút từng chút một",
              example: "Restoring the old painting was a painstaking process.",
              translation: "Việc phục chế bức tranh cổ là một quá trình cực kỳ tỉ mỉ và tốn công sức." },
            { word: "thorough", nuance: "Nhấn mạnh kiểm tra đầy đủ mọi phần, không bỏ sót gì; cũng khen người làm việc kỹ tính",
              example: "The doctor gave him a thorough examination.",
              translation: "Bác sĩ đã khám cho anh ấy một cách kỹ lưỡng, toàn diện." }
          ],
          summary: "Nếu một công việc đòi hỏi vừa kỹ vừa tốn nhiều công sức chăm chút từng chút một, bạn có thể dùng cả hai. Nhưng nếu chỉ muốn nói “kiểm tra kỹ, đầy đủ” hoặc khen một người làm việc kỹ tính, hãy chọn thorough."
        });
        saveState();
        renderSynonymNotes();
        setSynStatus("Đã thêm ví dụ painstaking ≈ thorough — bấm “Chỉnh sửa” để sửa theo ý bạn nhé.", "ok");
      });
      return;
    }
    if (!shown.length){
      list.innerHTML = '<p class="sub" style="margin:0">Không tìm thấy nhóm nào khớp với “' + esc(q) + '”.</p>';
      return;
    }
    list.innerHTML = shown.map(function(n){
      var collapsed = Boolean(synCollapsed[n.id]);
      return '<article class="syn-card" data-syn-id="' + esc(n.id) + '">' +
        '<div class="syn-card-head">' +
          '<button type="button" class="syn-card-title" data-syn-toggle aria-expanded="' + (collapsed ? "false" : "true") + '">' +
            (collapsed ? "▸ " : "▾ ") + esc(synNoteTitle(n)) + '</button>' +
          '<span class="syn-card-actions">' +
            '<button type="button" class="btn ghost xs" data-syn-edit>Chỉnh sửa</button>' +
            '<button type="button" class="btn danger xs" data-syn-del>Xóa</button>' +
          '</span></div>' +
        (n.common ? '<p class="syn-common">Điểm chung: ' + esc(n.common) + '</p>' : "") +
        '<div class="syn-card-body' + (collapsed ? " hidden" : "") + '">' + synNoteDetailHtml(n) + '</div>' +
        '</article>';
    }).join("");
    list.querySelectorAll("[data-syn-toggle]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id = btn.closest("[data-syn-id]").getAttribute("data-syn-id");
        synCollapsed[id] = !synCollapsed[id];
        renderSynonymNotes();
      });
    });
    list.querySelectorAll("[data-syn-edit]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id = btn.closest("[data-syn-id]").getAttribute("data-syn-id");
        var note = ensureSynonymNotes().filter(function(n){ return n.id === id; })[0];
        if (!note) return;
        editingSynId = note.id;
        document.getElementById("synCommon").value = note.common || "";
        document.getElementById("synSummary").value = note.summary || "";
        renderSynWordRows(note.words);
        document.getElementById("synTitle").textContent = "Chỉnh sửa: " + synNoteTitle(note);
        document.getElementById("synSubmitBtn").textContent = "Lưu thay đổi";
        document.getElementById("synCancelEditBtn").classList.remove("hidden");
        document.getElementById("synForm").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    list.querySelectorAll("[data-syn-del]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var id = btn.closest("[data-syn-id]").getAttribute("data-syn-id");
        var note = ensureSynonymNotes().filter(function(n){ return n.id === id; })[0];
        if (!note) return;
        if (!window.confirm("Xóa nhóm “" + synNoteTitle(note) + "” nhé?")) return;
        state.synonymNotes = ensureSynonymNotes().filter(function(n){ return n.id !== id; });
        if (editingSynId === id) clearSynForm();
        if (synReviewId === id){ synReviewId = null; synReviewRevealed = false; renderSynReview(); }
        saveState();
        renderSynonymNotes();
      });
    });
  }
  function renderSynReview(){
    var box = document.getElementById("synReviewBox");
    var notes = ensureSynonymNotes();
    var note = notes.filter(function(n){ return n.id === synReviewId; })[0];
    if (!note){
      box.innerHTML = '<p class="sub" style="margin:0">' +
        (notes.length ? "Chưa ôn nhóm nào — bấm nút trên nhé." : "Thêm ít nhất một nhóm từ ở form trên rồi ôn nhanh ở đây nhé.") + '</p>';
      return;
    }
    box.innerHTML = '<div class="syn-review-card"><div class="syn-review-title">' + esc(synNoteTitle(note)) + '</div>' +
      (note.common ? '<p class="syn-common">Điểm chung: ' + esc(note.common) + '</p>' : "") +
      (synReviewRevealed
        ? synNoteDetailHtml(note)
        : '<p class="sub">Tự nhớ xem: mỗi từ nhấn mạnh điều gì, khi nào chọn từ nào?</p>' +
          '<button type="button" class="btn small" id="synRevealBtn">Hiện phân biệt</button>') +
      '</div>';
    var reveal = document.getElementById("synRevealBtn");
    if (reveal) reveal.addEventListener("click", function(){
      synReviewRevealed = true;
      renderSynReview();
    });
  }
  function wireSynonymNotes(){
    document.querySelectorAll("[data-vocab-subtab]").forEach(function(btn){
      btn.addEventListener("click", function(){ setVocabSubtab(btn.getAttribute("data-vocab-subtab")); });
    });
    renderSynWordRows(null);
    document.getElementById("synAddWordBtn").addEventListener("click", function(){
      var words = readSynFormWords();
      /* keep blank rows the user is still filling */
      var total = document.querySelectorAll("#synWordRows .syn-word-row").length;
      while (words.length < total) words.push({});
      words.push({});
      renderSynWordRows(words);
    });
    document.getElementById("synCancelEditBtn").addEventListener("click", function(){
      clearSynForm();
      setSynStatus("", "");
    });
    document.getElementById("synSearch").addEventListener("input", renderSynonymNotes);
    document.getElementById("synReviewBtn").addEventListener("click", function(){
      var notes = ensureSynonymNotes();
      if (!notes.length){ renderSynReview(); return; }
      var pool = notes.length > 1 ? notes.filter(function(n){ return n.id !== synReviewId; }) : notes;
      synReviewId = pool[Math.floor(Math.random() * pool.length)].id;
      synReviewRevealed = false;
      renderSynReview();
    });
    document.getElementById("synForm").addEventListener("submit", function(ev){
      ev.preventDefault();
      var words = readSynFormWords();
      if (words.length < 2){ setSynStatus("Hãy nhập ít nhất 2 từ cho một nhóm nhé.", ""); return; }
      var data = {
        common: document.getElementById("synCommon").value.trim(),
        words: words,
        summary: document.getElementById("synSummary").value.trim()
      };
      if (editingSynId){
        var note = ensureSynonymNotes().filter(function(n){ return n.id === editingSynId; })[0];
        if (note){ note.common = data.common; note.words = data.words; note.summary = data.summary; }
        setSynStatus("Đã lưu thay đổi cho nhóm " + words.map(function(w){ return w.word; }).join(" ≈ ") + ".", "ok");
      } else {
        ensureSynonymNotes().unshift(Object.assign(
          { id: "syn-" + Date.now().toString(36), createdAt: STORAGE.todayStr() }, data));
        setSynStatus("Đã lưu nhóm " + words.map(function(w){ return w.word; }).join(" ≈ ") + ".", "ok");
      }
      saveState();
      clearSynForm();
      renderSynonymNotes();
    });
    renderSynonymNotes();
    renderSynReview();
  }

  function renderAll(){
    closeVocabFolderPicker();
    if (editingVocabId && !state.vocab.some(function(v){ return v.id === editingVocabId; })){
      clearVocabEdit(true);
    }
    renderGoals();
    renderTopics();
    renderVocabList();
    renderExternalVocab();
    renderSynonymNotes();
    renderSynReview();
    showFlash(0);
    renderPracticeList();
    refreshAll();
    window.HANI_WRITING.init({
      state: state,
      saveState: saveState,
      refreshAll: refreshAll,
      addVocabItem: addVocabItem,
      esc: esc
    });
  }

  /* =============== WIRE EVENTS =============== */
  document.getElementById("editBandsBtn").addEventListener("click", openBandModal);
  document.getElementById("editWeeklyPlanBtn").addEventListener("click", function(){
    if (calendarEditing){
      ensureWeeklyPlan();
      Object.keys(calendarDrafts).forEach(function(day){
        var text = String(calendarDrafts[day] || "").trim();
        if (text) state.weeklyPlan[Number(day)].push({ id: "plan-" + Date.now().toString(36) + day, text: text });
      });
      calendarDrafts = {};
      saveState();
    }
    calendarEditing = !calendarEditing;
    renderWeeklyCalendar();
  });
  function goToTab(tab, focusId){
    if (tab === "vocab" && (focusId === "vWord" || focusId === "extLesson")){
      setVocabSubtab("words");
      openVocabSection(focusId === "vWord" ? "add" : "external", false);
    }
    var btn = document.querySelector('nav.tabs button[data-tab="' + tab + '"]');
    if (btn) btn.click();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (focusId){
      setTimeout(function(){
        var el = document.getElementById(focusId);
        if (el){ el.scrollIntoView({ behavior: "smooth", block: "center" }); el.focus(); }
      }, 80);
    }
  }
  document.getElementById("quickPracticeBtn").addEventListener("click", function(){ goToTab("practice", "pName"); });
  document.getElementById("quickVocabBtn").addEventListener("click", function(){ goToTab("vocab", "vWord"); });
  document.getElementById("quickExternalBtn").addEventListener("click", function(){ goToTab("vocab", "extLesson"); });
  document.getElementById("regenWeeklyPlanBtn").addEventListener("click", function(){
    ensureWeeklyPlan();
    state.weeklyPlan = suggestedWeeklyPlan();
    state.weeklyPlanDone = { weekKey: weekKeyOf(new Date()), ids: [] };
    saveState();
    renderWeeklyCalendar();
  });
  document.getElementById("externalVocabForm").addEventListener("submit", function(ev){
    ev.preventDefault();
    var words = Math.max(1, Math.min(500, Math.round(Number(document.getElementById("extWords").value) || 0)));
    if (!words) return;
    if (!Array.isArray(state.externalVocabLog)) state.externalVocabLog = [];
    var entryData = {
      date: document.getElementById("extDate").value || STORAGE.todayStr(),
      source: "Forum Flash",
      lesson: document.getElementById("extLesson").value.trim(),
      words: words
    };
    if (editingExternalId){
      state.externalVocabLog = state.externalVocabLog.map(function(e){
        return e.id === editingExternalId ? Object.assign({}, e, entryData) : e;
      });
      editingExternalId = null;
      document.getElementById("externalVocabSubmitBtn").textContent = "＋ Ghi buổi học";
    } else {
      state.externalVocabLog.unshift(Object.assign({ id: "ext-" + Date.now() }, entryData));
    }
    state.externalVocabLog.sort(function(a, b){ return String(b.date).localeCompare(String(a.date)); });
    saveState();
    document.getElementById("extWords").value = "";
    document.getElementById("extLesson").value = "";
    document.getElementById("extDate").value = STORAGE.todayStr();
    renderExternalVocab();
    refreshAll();
  });
  document.getElementById("closeBandModal").addEventListener("click", function(){
    document.getElementById("bandModal").classList.add("hidden");
  });
  document.getElementById("saveBandsBtn").addEventListener("click", function(){
    var inputs = document.querySelectorAll("#bandFormFields input[data-band-idx]");
    inputs.forEach(function(inp){
      var idx = Number(inp.getAttribute("data-band-idx"));
      var field = inp.getAttribute("data-band-field");
      var v = Math.max(0, Math.min(9, Math.round((Number(inp.value) || 0) * 2) / 2));
      state.bands[idx][field] = v;
    });
    saveState();
    renderBands();
    document.getElementById("bandModal").classList.add("hidden");
  });

  /* Practice events */
  document.getElementById("segListening").addEventListener("click", function(){ setSkill("Listening"); });
  document.getElementById("segReading").addEventListener("click", function(){ setSkill("Reading"); });
  document.getElementById("pCorrect").addEventListener("input", function(){
    updateBandHint();
    updateErrAssigned();
  });
  document.getElementById("addCustomErr").addEventListener("click", function(){
    var v = document.getElementById("pCustomErr").value.trim();
    if (!v) return;
    if (DATA.ERRORS[skill].indexOf(v) < 0 && state.customErrors[skill].indexOf(v) < 0){
      state.customErrors[skill].push(v);
      saveState();
    }
    document.getElementById("pCustomErr").value = "";
    renderChips();
  });
  document.getElementById("resetPractice").addEventListener("click", clearPracticeFormFields);
  document.getElementById("cancelEditPractice").addEventListener("click", clearPracticeFormFields);
  document.getElementById("practiceForm").addEventListener("submit", function(ev){
    ev.preventDefault();
    syncErrDetails();
    var correct = Number(document.getElementById("pCorrect").value);
    var savedDetails = {};
    Object.keys(selErrDetails).forEach(function(k){
      savedDetails[k] = (selErrDetails[k] || []).map(cloneErrItem);
    });

    var payload = {
      id: editingPracticeId || ("pr-" + Date.now()),
      name: document.getElementById("pName").value.trim(),
      link: document.getElementById("pLink").value.trim(),
      correct: correct,
      band: bandFromRaw(skill, correct),
      date: document.getElementById("pDate").value,
      qtypes: Object.keys(selQ).filter(function(k){ return selQ[k]; }),
      errors: JSON.parse(JSON.stringify(selErr)),
      errorDetails: savedDetails,
      note: document.getElementById("pNote").value.trim()
    };

    if (editingPracticeId){
      var list = state.practice[skill];
      var targetIdx = -1;
      for (var i = 0; i < list.length; i++){
        if (list[i] && list[i].id === editingPracticeId){
          targetIdx = i;
          break;
        }
      }
      if (targetIdx >= 0){
        list[targetIdx] = payload;
      } else {
        list.unshift(payload);
      }
    } else {
      state.practice[skill].unshift(payload);
    }

    saveState();
    clearPracticeFormFields();
    refreshAll();
  });

  /* Speaking events */
  document.getElementById("timerPrep").addEventListener("click", function(){ startTimer(60, "Đang chuẩn bị — ghi ý chính ra giấy"); });
  document.getElementById("timerSpeak").addEventListener("click", function(){ startTimer(120, "Đang nói — nói liền mạch, đừng dừng lâu"); });
  document.getElementById("timerStop").addEventListener("click", function(){
    stopTimer();
    document.getElementById("timerFace").textContent = "02:00";
    document.getElementById("timerPhase").textContent = "Sẵn sàng";
  });
  document.getElementById("timerDone").addEventListener("click", function(){
    if (currentTopic < 0 || !state.topics[currentTopic]){
      document.getElementById("timerPhase").textContent = "Chọn một chủ đề trước nhé.";
      return;
    }
    state.topics[currentTopic].done++;
    if (!Array.isArray(state.speakingLog)) state.speakingLog = [];
    state.speakingLog.unshift(STORAGE.todayStr());
    saveState();
    renderTopics();
    refreshAll();
    document.getElementById("timerPhase").textContent = "Đã ghi nhận 1 lượt luyện cho chủ đề này ✓";
  });
  document.getElementById("addTopic").addEventListener("click", function(){
    var v = document.getElementById("spTopic").value.trim();
    if (!v) return;
    state.topics.unshift({ id: "sp-" + Date.now(), name: v, part: document.getElementById("spPart").value, done: 0 });
    document.getElementById("spTopic").value = "";
    saveState();
    renderTopics();
  });

  document.getElementById("toggleWeeklyGoalEditor").addEventListener("click", function(){
    var editor = document.getElementById("weeklyGoalEditor");
    var willOpen = editor.classList.contains("hidden");
    editor.classList.toggle("hidden", !willOpen);
    this.setAttribute("aria-expanded", willOpen ? "true" : "false");
    this.textContent = willOpen ? "Đóng chỉnh mục tiêu" : "Chỉnh mục tiêu";
    if (willOpen) editor.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });


  /* Vocab accordion + list search */
  document.querySelectorAll("[data-vocab-acc-toggle]").forEach(function(head){
    head.addEventListener("click", function(){
      var name = head.getAttribute("data-vocab-acc-toggle");
      setVocabSection(name, head.getAttribute("aria-expanded") !== "true");
    });
  });
  document.getElementById("vocabSearch").addEventListener("input", function(){
    vocabListLimit = 10;
    renderVocabList();
  });

  /* Vocab events */
  document.getElementById("vocabForm").addEventListener("submit", function(ev){
    ev.preventDefault();
    var payload = {
      word: document.getElementById("vWord").value,
      pos: document.getElementById("vPos").value,
      meaning: document.getElementById("vMeaning").value,
      topic: document.getElementById("vTopic").value,
      skill: document.getElementById("vSkill").value,
      folders: getSelectedVocabFormFolders(),
      example: document.getElementById("vExample").value
    };
    var savedVocabId = editingVocabId;
    if (editingVocabId){
      if (updateVocabItem(payload)){
        clearVocabEdit(true);
        renderVocabList();
        setVocabFormFolders(vocabFolderFilter !== "__all__" && vocabFolderFilter !== "__unfiled__" ? [vocabFolderFilter] : []);
      } else {
        clearVocabEdit(true);
        renderVocabList();
        savedVocabId = null;
      }
    } else {
      addVocabItem(payload);
      savedVocabId = state.vocab.length ? state.vocab[0].id : null;
      this.reset();
      setVocabFormFolders(vocabFolderFilter !== "__all__" && vocabFolderFilter !== "__unfiled__" ? [vocabFolderFilter] : []);
    }
    setVocabFolderStatus("");
    if (savedVocabId){
      vocabExpandedIds[savedVocabId] = true;
      vocabListLimit = Math.max(vocabListLimit, 10);
      setVocabSection("add", false);
      openVocabSection("list", false);
      renderVocabList();
      setTimeout(function(){
        var row = document.querySelector('[data-vocab-row="' + savedVocabId + '"]');
        if (row) row.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
    }
  });
  document.getElementById("cancelEditVocab").addEventListener("click", function(){
    clearVocabEdit(true);
    setVocabSection("add", false);
    renderVocabList();
    setVocabFormFolders(vocabFolderFilter !== "__all__" && vocabFolderFilter !== "__unfiled__" ? [vocabFolderFilter] : []);
  });
  document.getElementById("createVocabFolderBtn").addEventListener("click", function(){
    var input = document.getElementById("newVocabFolder");
    var name = normalizeVocabFolderName(input.value);
    if (!name){
      setVocabFolderStatus("Hãy nhập tên folder trước nhé.");
      input.focus();
      return;
    }
    var existed = getVocabFolders().some(function(folder){
      return folder.toLowerCase() === name.toLowerCase();
    });
    var folder = ensureVocabFolder(name);
    input.value = "";
    saveState();
    setVocabFolderFilter(folder);
    setVocabFolderStatus(existed ? "Folder “" + folder + "” đã có sẵn, mình mở folder đó cho bạn rồi. Bấm “＋ Thêm từ vào folder” để tick các từ muốn thêm." : "Đã tạo folder “" + folder + "”. Bấm “＋ Thêm từ vào folder” để tick các từ muốn thêm; từ mới thêm ở mục “＋ Thêm từ lạ” cũng sẽ mặc định vào folder này.");
  });
  document.getElementById("newVocabFolder").addEventListener("keydown", function(ev){
    if (ev.key === "Enter"){
      ev.preventDefault();
      document.getElementById("createVocabFolderBtn").click();
    }
  });
  document.getElementById("renameVocabFolderBtn").addEventListener("click", function(){
    var oldName = vocabFolderFilter;
    var input = document.getElementById("newVocabFolder");
    if (renamingVocabFolder !== oldName){
      renamingVocabFolder = oldName;
      deleteVocabFolderArmedFor = null;
      input.value = oldName;
      renderVocabFolders();
      setVocabFolderStatus("Sửa tên trong ô phía trên rồi bấm “Lưu tên mới”.");
      input.focus();
      input.select();
      return;
    }
    var next = normalizeVocabFolderName(input.value);
    if (!next){
      setVocabFolderStatus("Tên folder không được để trống.");
      input.focus();
      return;
    }
    var duplicate = getVocabFolders().some(function(folder){
      return folder.toLowerCase() === next.toLowerCase() && folder.toLowerCase() !== oldName.toLowerCase();
    });
    if (duplicate){
      setVocabFolderStatus("Đã có folder “" + next + "” rồi, hãy chọn tên khác nhé.");
      input.focus();
      input.select();
      return;
    }
    state.vocabFolders = (state.vocabFolders || []).map(function(folder){
      return folder.toLowerCase() === oldName.toLowerCase() ? next : folder;
    });
    if (!state.vocabFolders.some(function(folder){ return folder.toLowerCase() === next.toLowerCase(); })){
      state.vocabFolders.push(next);
    }
    state.vocab.forEach(function(v){
      setVocabItemFolders(v, getVocabItemFolders(v).map(function(folder){
        return folder.toLowerCase() === oldName.toLowerCase() ? next : folder;
      }));
    });
    vocabFormFolderSelections = vocabFormFolderSelections.map(function(folder){
      return folder.toLowerCase() === oldName.toLowerCase() ? next : folder;
    });
    input.value = "";
    saveState();
    setVocabFolderFilter(next);
    setVocabFolderStatus("Đã đổi tên folder thành “" + next + "”.");
  });
  document.getElementById("deleteVocabFolderBtn").addEventListener("click", function(){
    var name = vocabFolderFilter;
    var count = state.vocab.filter(function(v){
      return vocabItemInFolder(v, name);
    }).length;
    if (deleteVocabFolderArmedFor !== name){
      deleteVocabFolderArmedFor = name;
      renamingVocabFolder = null;
      renderVocabFolders();
      setVocabFolderStatus("Bấm “Bấm lại để xóa folder” để xác nhận. " + count + " từ sẽ được gỡ khỏi folder này; từ vẫn còn nguyên và vẫn ở các folder khác nếu có.");
      return;
    }
    state.vocabFolders = (state.vocabFolders || []).filter(function(folder){
      return folder.toLowerCase() !== name.toLowerCase();
    });
    state.vocab.forEach(function(v){
      setVocabItemFolders(v, getVocabItemFolders(v).filter(function(folder){
        return folder.toLowerCase() !== name.toLowerCase();
      }));
    });
    vocabFormFolderSelections = vocabFormFolderSelections.filter(function(folder){
      return folder.toLowerCase() !== name.toLowerCase();
    });
    saveState();
    setVocabFolderFilter("__all__");
    setVocabFolderStatus("Đã xóa folder “" + name + "”; các từ vẫn còn nguyên.");
  });
  document.getElementById("openVocabFolderPickerBtn").addEventListener("click", openVocabFolderPicker);
  document.getElementById("vocabFolderPickerSearch").addEventListener("input", renderVocabFolderPicker);
  document.getElementById("vocabFolderPickerSelectVisibleBtn").addEventListener("click", function(){
    getVocabFolderPickerVisibleItems().forEach(function(v){
      vocabFolderPickerSelections[v.id] = true;
    });
    renderVocabFolderPicker();
  });
  document.getElementById("vocabFolderPickerClearVisibleBtn").addEventListener("click", function(){
    getVocabFolderPickerVisibleItems().forEach(function(v){
      vocabFolderPickerSelections[v.id] = false;
    });
    renderVocabFolderPicker();
  });
  document.getElementById("cancelVocabFolderPickerBtn").addEventListener("click", function(){
    closeVocabFolderPicker();
    renderVocabFolders();
    setVocabFolderStatus("Đã hủy chọn từ cho folder “" + vocabFolderFilter + "”.");
  });
  document.getElementById("saveVocabFolderPickerBtn").addEventListener("click", function(){
    var folder = ensureVocabFolder(vocabFolderFilter);
    var added = 0;
    var removed = 0;
    state.vocab.forEach(function(v){
      var folders = getVocabItemFolders(v);
      var wasInFolder = vocabItemInFolder(v, folder);
      var shouldBeInFolder = Boolean(vocabFolderPickerSelections[v.id]);
      if (shouldBeInFolder && !wasInFolder){
        folders.push(folder);
        added++;
      } else if (!shouldBeInFolder && wasInFolder){
        folders = folders.filter(function(name){
          return name.toLowerCase() !== folder.toLowerCase();
        });
        removed++;
      }
      setVocabItemFolders(v, folders);
    });
    var selectedCount = state.vocab.filter(function(v){ return vocabItemInFolder(v, folder); }).length;
    closeVocabFolderPicker();
    flashIdx = 0;
    saveState();
    renderVocabFolders();
    renderVocabList();
    showFlash(0);
    newFill();
    trIdx = 0;
    sentenceIdx = 0;
    newTranslation(false);
    renderSentencePractice(false);
    refreshAll();
    setVocabFolderStatus("Đã lưu folder “" + folder + "”: " + selectedCount + " từ" +
      (added ? ", thêm " + added + " từ" : "") +
      (removed ? ", gỡ " + removed + " từ" : "") + ".");
  });
  document.getElementById("flashViewAllBtn").addEventListener("click", function(){
    setVocabFolderFilter("__all__");
  });
  document.getElementById("flashAddWordsBtn").addEventListener("click", openVocabFolderPicker);
  document.getElementById("flashCard").addEventListener("click", function(){
    var review = getReviewVocab();
    if (!review.length) return;
    flashFlipped = !flashFlipped;
    document.getElementById("flashBack").classList.toggle("hidden", !flashFlipped);
    document.getElementById("flashTap").textContent = flashFlipped ? "Chạm để úp thẻ lại" : "Chạm để lật thẻ · " + (flashIdx + 1) + " / " + review.length + " · " + vocabFolderLabel();
  });
  document.getElementById("flashNext").addEventListener("click", function(){ showFlash(flashIdx + 1); });
  document.getElementById("flashPrev").addEventListener("click", function(){ showFlash(flashIdx - 1); });
  document.getElementById("flashShuffle").addEventListener("click", function(){
    var entries = getFilteredVocabEntries();
    var shuffled = entries.map(function(entry){ return entry.item; });
    for (var i = shuffled.length - 1; i > 0; i--){
      var j = Math.floor(Math.random() * (i + 1));
      var t = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = t;
    }
    entries.forEach(function(entry, pos){
      state.vocab[entry.index] = shuffled[pos];
    });
    saveState();
    showFlash(0);
    renderVocabList();
  });
  document.getElementById("flashKnown").addEventListener("click", function(){
    var review = getReviewVocab();
    if (!review.length) return;
    var current = review[Math.min(flashIdx, review.length - 1)];
    if (current.known && current.learnedAt){
      /* Đã thuộc và đã tính vào mục tiêu tuần -> bấm nữa là đánh dấu cần ôn lại */
      current.known = false;
      delete current.learnedAt;
    } else {
      /* Chỉ đánh dấu đã thuộc ở Flashcard mới tính vào mục tiêu tuần của tuần này.
         Từ đã thuộc từ trước (chưa có learnedAt) bấm ở đây sẽ bắt đầu tính từ hôm nay. */
      current.known = true;
      current.learnedAt = STORAGE.todayStr();
    }
    saveState();
    renderVocabList();
    refreshAll();
    showFlash(flashIdx + 1);
  });

  var modeBtns = document.querySelectorAll("[data-mode]");
  modeBtns.forEach(function(b){
    b.addEventListener("click", function(){
      modeBtns.forEach(function(x){ x.setAttribute("aria-pressed", "false"); });
      b.setAttribute("aria-pressed", "true");
      ["flash", "fill", "translate", "sentence"].forEach(function(m){
        document.getElementById("mode" + m.charAt(0).toUpperCase() + m.slice(1)).classList.toggle("hidden", m !== b.getAttribute("data-mode"));
      });
      if (b.getAttribute("data-mode") === "fill") newFill();
      if (b.getAttribute("data-mode") === "translate") newTranslation(false);
      if (b.getAttribute("data-mode") === "sentence") renderSentencePractice(false);
    });
  });
  document.getElementById("fillNext").addEventListener("click", newFill);
  document.getElementById("fillCheck").addEventListener("click", function(){
    var cands = fillCandidates();
    if (fillIdx < 0 || !cands[fillIdx]) return;
    var want = cands[fillIdx].word.trim().toLowerCase();
    var got = document.getElementById("fillInput").value.trim().toLowerCase();
    var st = document.getElementById("fillStatus");
    if (got === want){
      st.textContent = "Đúng rồi! Từ cần điền là “" + cands[fillIdx].word + "”.";
      st.className = "status-line ok";
    } else {
      st.textContent = "Chưa đúng — đáp án là “" + cands[fillIdx].word + "”. Thử câu khác nhé.";
      st.className = "status-line bad";
    }
  });
  document.getElementById("trNew").addEventListener("click", function(){ newTranslation(true); });
  document.getElementById("trRegenerate").addEventListener("click", function(){
    var v = getReviewVocab().filter(function(item){ return item.id === trVocabId; })[0];
    if (!v){
      setPracticeStatus("trStatus", "Chưa có từ mục tiêu để soạn câu.", "bad");
      return;
    }
    document.getElementById("trInput").value = "";
    document.getElementById("trFeedback").classList.add("hidden");
    trRequestToken++;
    if (getVocabAiKey()){
      generateTranslationPrompt(ensureVocabPracticeArrays(v), trRequestToken);
    } else {
      renderTranslationPrompt(v, fallbackTranslationPrompt(v));
      setPracticeStatus("trStatus", "Dán Gemini key ở tab Writing để AI soạn câu tiếng Việt mới cho từ này.", "");
    }
  });
  document.getElementById("trCheck").addEventListener("click", checkTranslation);
  document.getElementById("trHint").addEventListener("click", function(){
    if (trPrompt) setPracticeStatus("trStatus", trPrompt.hint || "Hãy recall từ theo nghĩa đã gợi ý trong câu.", "");
  });
  document.getElementById("trShow").addEventListener("click", function(){
    document.getElementById("trAnswer").classList.remove("hidden");
  });
  document.getElementById("sentenceSave").addEventListener("click", function(){ saveSentencePractice(false); });
  document.getElementById("sentenceCheck").addEventListener("click", function(){ saveSentencePractice(true); });
  document.getElementById("sentenceNext").addEventListener("click", function(){
    document.getElementById("sentenceInput").value = "";
    document.getElementById("sentenceFeedback").classList.add("hidden");
    setPracticeStatus("sentenceStatus", "", "");
    renderSentencePractice(true);
  });

  /* Cloud Sync & Backup Modal Events */
  document.getElementById("syncPillBtn").addEventListener("click", openSyncModal);
  document.getElementById("closeSyncModal").addEventListener("click", function(){
    document.getElementById("syncModal").classList.add("hidden");
  });

  function readCloudFormAndSave(){
    return STORAGE.saveCloudConfig({
      syncId: document.getElementById("sbSyncId").value,
      autoSync: document.getElementById("sbAutoSync").checked
    });
  }

  document.getElementById("saveCloudCfgBtn").addEventListener("click", function(){
    var cfg = readCloudFormAndSave();
    if (!STORAGE.isCloudConfigured(cfg)){
      setSyncPill("idle", "Lưu trên máy (Local)");
      setSyncModalStatus("Hãy nhập Mã đồng bộ (Sync ID tối thiểu 4 ký tự) để bật đồng bộ Cloud, hoặc tiếp tục lưu trên máy (Local).", "");
      return;
    }
    setSyncModalStatus("Đang kiểm tra kết nối & đồng bộ…", "");
    STORAGE.syncSmart(state).then(function(res){
      var actionText = res.action === "pushed" ? "đã đẩy dữ liệu trên máy lên Cloud"
        : res.action === "pulled" ? "đã tải dữ liệu mới hơn từ Cloud về máy"
        : res.action === "synced" ? "dữ liệu trên máy và Cloud đã khớp"
        : res.action;
      setSyncModalStatus("Kết nối Cloudflare thành công — " + actionText + ".", "ok");
    }).catch(function(err){
      setSyncModalStatus("Lỗi kết nối Cloudflare: " + err.message, "bad");
    });
  });

  document.getElementById("pushCloudBtn").addEventListener("click", function(){
    readCloudFormAndSave();
    setSyncModalStatus("Đang đẩy dữ liệu lên Cloud…", "");
    STORAGE.pushToCloud(state).then(function(){
      setSyncModalStatus("Đã đẩy toàn bộ dữ liệu hiện tại lên Cloud!", "ok");
    }).catch(function(err){
      setSyncModalStatus("Đẩy thất bại: " + err.message, "bad");
    });
  });

  document.getElementById("pullCloudBtn").addEventListener("click", function(){
    readCloudFormAndSave();
    setSyncModalStatus("Đang tải dữ liệu từ Cloud…", "");
    STORAGE.pullFromCloud().then(function(remote){
      if (!remote){
        setSyncModalStatus("Chưa có dữ liệu cho Sync ID này trên Cloud.", "bad");
        return;
      }
      STORAGE.saveStateLocal(remote, false);
      applyRemoteState(remote);
      setSyncModalStatus("Đã tải và khôi phục dữ liệu từ Cloud thành công!", "ok");
    }).catch(function(err){
      setSyncModalStatus("Tải thất bại: " + err.message, "bad");
    });
  });

  document.getElementById("exportJsonBtn").addEventListener("click", function(){
    STORAGE.exportJson(state);
    setSyncModalStatus("Đã tải xuống file sao lưu JSON.", "ok");
  });

  document.getElementById("importJsonInput").addEventListener("change", function(ev){
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(){
      try {
        var imported = STORAGE.parseImportedJson(reader.result);
        state = imported;
        saveState();
        applyRemoteState(state);
        setSyncModalStatus("Đã khôi phục dữ liệu từ file JSON thành công!", "ok");
      } catch (err){
        setSyncModalStatus("File JSON lỗi: " + err.message, "bad");
      }
    };
    reader.readAsText(file);
    ev.target.value = "";
  });

  document.getElementById("resetAllDataBtn").addEventListener("click", function(){
    if (!window.confirm("Bạn có chắc muốn xóa toàn bộ dữ liệu học tập trên trình duyệt này về mặc định không?")) return;
    state = STORAGE.defaultState();
    saveState();
    applyRemoteState(state);
    setSyncModalStatus("Đã đặt lại toàn bộ dữ liệu về mặc định.", "");
  });

  /* Close modals on backdrop click */
  ["bandModal", "syncModal"].forEach(function(id){
    document.getElementById(id).addEventListener("click", function(ev){
      if (ev.target.id === id) ev.target.classList.add("hidden");
    });
  });

  /* =============== INIT =============== */
  document.getElementById("pDate").value = STORAGE.todayStr();
  STORAGE.setHandlers({
    onStatus: setSyncPill,
    onRemoteApply: function(remote){
      applyRemoteState(remote);
    }
  });

  setSkill("Listening");
  wireSynonymNotes();
  renderAll();
  STORAGE.syncSmart(state).catch(function(){ /* badge updates automatically */ });
})();
