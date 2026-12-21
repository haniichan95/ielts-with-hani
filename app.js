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
  function weekDone(key){
    if (key === "listening") return state.practice.Listening.length;
    if (key === "reading") return state.practice.Reading.length;
    if (key === "writing") return state.essays.length;
    if (key === "speaking") return state.topics.reduce(function(a, t){ return a + Number(t.done || 0); }, 0);
    if (key === "vocab") return state.vocab.length;
    return 0;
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
      store[def.key] = v;
      input.value = v;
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

  function renderGoals(){
    var wg = document.getElementById("weeklyGoals");
    wg.innerHTML = "";
    DATA.WEEK_DEFS.forEach(function(d){ wg.appendChild(stepperRow(d, state.goalsWeek, refreshAll)); });

    renderDailyGoal();
  }

  function renderDailyGoal(){
    var ta = document.getElementById("dailyGoalText");
    if (!ta) return;
    var dateEl = document.getElementById("dailyGoalDate");
    if (dateEl) dateEl.textContent = state.dailyDate || "";
    if (document.activeElement !== ta && ta.value !== (state.dailyGoalText || "")){
      ta.value = state.dailyGoalText || "";
    }
  }

  function renderWeekProgress(){
    var box = document.getElementById("weekProgress");
    box.innerHTML = "";
    DATA.WEEK_DEFS.forEach(function(d){
      var done = weekDone(d.key);
      var goal = state.goalsWeek[d.key];
      var pct = goal > 0 ? Math.min(100, Math.round(done / goal * 100)) : 100;
      var row = document.createElement("div");
      row.className = "goal-row";
      row.innerHTML = '<div class="g-info"><div class="g-name"></div><div class="bar"><i style="width:' + pct + '%"></i></div></div>' +
        '<div style="font-family:\'Baloo 2\';font-weight:800;color:var(--pink-deep);white-space:nowrap"></div>';
      row.querySelector(".g-name").textContent = d.name;
      row.lastElementChild.textContent = done + " / " + goal;
      box.appendChild(row);
    });
  }

  function renderTodayPlan(){
    var today = new Date();
    var daysLeft = 7 - ((today.getDay() + 6) % 7);
    var box = document.getElementById("todayPlan");
    box.innerHTML = "";
    var lines = [];
    DATA.WEEK_DEFS.forEach(function(d){
      var remain = Math.max(0, state.goalsWeek[d.key] - weekDone(d.key));
      if (remain > 0){
        lines.push("<b>" + esc(d.name) + ":</b> còn " + remain + " → khoảng " + Math.ceil(remain / daysLeft) + " mỗi ngày trong " + daysLeft + " ngày còn lại của tuần.");
      }
    });
    if (!lines.length){
      lines.push("Bạn đã hoàn thành mọi mục tiêu tuần — hôm nay cứ ôn nhẹ từ vựng và xem lại lỗi sai thôi.");
    }
    if (state.dailyGoalText && state.dailyGoalText.trim()){
      lines.push("<b>Mục tiêu hôm nay của bạn:</b> " + esc(state.dailyGoalText.trim()));
    }
    box.innerHTML = lines.map(function(l){ return '<p style="margin:8px 0;font-weight:600">' + l + "</p>"; }).join("");
  }

  function renderStats(){
    document.getElementById("stSessions").textContent = state.practice.Listening.length + state.practice.Reading.length;
    document.getElementById("stEssays").textContent = state.essays.length;
    var known = state.vocab.filter(function(v){ return v.known; }).length;
    document.getElementById("stVocab").innerHTML = known + '<span style="font-size:1.1rem;color:var(--ink-faint)"> / ' + state.vocab.length + "</span>";
    document.getElementById("stSpeaking").textContent = weekDone("speaking");
    if (typeof updateVocabStats === "function") updateVocabStats();
    renderTopErr("Listening", document.getElementById("topErrListening"));
    renderTopErr("Reading", document.getElementById("topErrReading"));
  }

  function refreshAll(){
    renderBands();
    renderWeekProgress();
    renderTodayPlan();
    renderDailyGoal();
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

    var options = document.getElementById("vocabFolderOptions");
    options.innerHTML = "";
    folders.forEach(function(folder){
      var option = document.createElement("option");
      option.value = folder;
      options.appendChild(option);
    });

    var bar = document.getElementById("vocabFolderBar");
    bar.innerHTML = "";
    var choices = [
      { value: "__all__", label: "Tất cả", count: state.vocab.length },
      { value: "__unfiled__", label: "Chưa vào folder", count: state.vocab.filter(function(v){ return !getVocabItemFolders(v).length; }).length }
    ].concat(folders.map(function(folder){
      return {
        value: folder,
        label: "📁 " + folder,
        count: state.vocab.filter(function(v){
          return vocabItemInFolder(v, folder);
        }).length
      };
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
      list.innerHTML = '<div class="empty">Chưa có từ nào để chọn. Hãy thêm từ ở form phía trên trước nhé.</div>';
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
    renamingVocabFolder = null;
    deleteVocabFolderArmedFor = null;
    closeVocabFolderPicker();
    flashIdx = 0;
    fillIdx = -1;
    if (!editingVocabId && value !== "__all__" && value !== "__unfiled__"){
      document.getElementById("vFolder").value = value;
    }
    renderVocabFolders();
    renderVocabList();
    showFlash(0);
    newFill();
    newTranslation();
  }

  function addVocabItem(item){
    var folders = parseVocabFolderInput(item.folder).map(ensureVocabFolder).filter(Boolean);
    state.vocab.unshift({
      id: "voc-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      word: String(item.word || "").trim(),
      pos: String(item.pos || "").trim(),
      meaning: String(item.meaning || "").trim(),
      topic: String(item.topic || "").trim(),
      skill: item.skill || "Writing",
      folder: folders[0] || "",
      folders: folders,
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
    if (resetForm) document.getElementById("vocabForm").reset();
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
    document.getElementById("vFolder").value = getVocabItemFolders(item).join(", ");
    document.getElementById("vExample").value = item.example || "";
    setVocabEditMode(item);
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
    setVocabItemFolders(current, parseVocabFolderInput(item.folder));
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
    if (editingVocabId && !state.vocab.some(function(v){ return v.id === editingVocabId; })){
      clearVocabEdit(true);
    }
    renderVocabFolders();

    var entries = getFilteredVocabEntries();
    if (!state.vocab.length){
      box.innerHTML = '<div class="empty">Chưa có từ nào. Thêm từ đầu tiên từ bài luyện hoặc từ phần gợi ý của Writing AI nhé.</div>';
      return;
    }
    if (!entries.length){
      box.innerHTML = '<div class="empty">Folder này chưa có từ nào. Bấm “＋ Thêm từ vào folder” để tick các từ có sẵn, hoặc thêm từ mới ở form phía trên.</div>';
      return;
    }

    box.innerHTML = "";
    entries.forEach(function(entry){
      var v = entry.item;
      var idx = entry.index;
      var isEditing = editingVocabId === v.id;
      var div = document.createElement("div");
      div.className = "entry" + (isEditing ? " editing" : "");
      div.innerHTML =
        '<div class="e-top"><span class="e-name">' + esc(v.word) +
        (v.pos ? ' <span style="color:var(--ink-soft);font-size:.88rem">(' + esc(v.pos) + ")</span>" : "") + "</span>" +
        '<span class="badge ' + (v.known ? "ok" : "pink") + '">' + (v.known ? "Đã thuộc ✓" : "Đang ôn") + "</span></div>" +
        '<div class="e-meta">' + esc(v.meaning) + " · " + esc(v.skill) +
        (v.topic ? " · " + esc(v.topic) : "") +
        (getVocabItemFolders(v).length ? " · 📁 " + esc(getVocabItemFolders(v).join(", ")) : "") + "</div>" +
        (v.example ? '<div class="e-errs">VD: ' + esc(v.example) + "</div>" : "");

      var actions = document.createElement("div");
      actions.className = "e-actions";

      var toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "btn ghost xs";
      toggleBtn.textContent = v.known ? "Đánh dấu cần ôn lại" : "Đã thuộc ✓";
      toggleBtn.addEventListener("click", function(){
        v.known = !v.known;
        saveState();
        renderVocabList();
        refreshAll();
      });

      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn ghost xs";
      editBtn.textContent = isEditing ? "Đang chỉnh sửa ✓" : "Chỉnh sửa";
      editBtn.setAttribute("aria-label", "Chỉnh sửa từ " + v.word);
      editBtn.addEventListener("click", function(){
        startEditVocab(v);
      });

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn danger xs";
      delBtn.textContent = "Xóa";
      delBtn.addEventListener("click", function(){
        if (editingVocabId === v.id) clearVocabEdit(true);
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
      div.appendChild(actions);
      box.appendChild(div);
    });
  }

  function showFlash(i){
    var review = getReviewVocab();
    if (!review.length){
      flashIdx = 0;
      flashFlipped = false;
      document.getElementById("flashWord").textContent = state.vocab.length ? "Folder này chưa có từ" : "Chưa có từ nào";
      document.getElementById("flashPos").textContent = state.vocab.length ? "Chọn folder khác hoặc thêm từ vào folder này nhé" : "Thêm từ đầu tiên ở form trên nhé";
      document.getElementById("flashBack").classList.add("hidden");
      document.getElementById("flashTap").textContent = "Chạm để lật thẻ";
      return;
    }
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

  function newTranslation(){
    var ans = document.getElementById("trAnswer");
    ans.classList.add("hidden");
    ans.textContent = "";
    document.getElementById("trInput").value = "";
    var review = getReviewVocab();
    var v = review.length ? review[Math.min(flashIdx, review.length - 1)] : null;
    if (v && v.example){
      document.getElementById("trSentence").innerHTML = "Đặt / dịch sang tiếng Anh câu chứa từ <b>" + esc(v.word) + "</b>:<br>“" +
        "Hãy dùng từ «" + esc(v.word) + "» (" + esc(v.meaning) + ") trong một câu về chủ đề " + esc(v.topic || v.skill) + ", rồi đối chiếu với câu ví dụ mẫu bên dưới.”";
      ans.textContent = "Đáp án mẫu: " + v.example;
      return;
    }
    var item = DATA.TR_BANK[trIdx % DATA.TR_BANK.length];
    trIdx++;
    document.getElementById("trSentence").innerHTML = "Dịch câu sau sang tiếng Anh:<br>“" + esc(item.vi) + "”";
    ans.textContent = "Đáp án mẫu: " + item.en;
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
    document.getElementById("sbUrl").value = cfg.url;
    document.getElementById("sbKey").value = cfg.anonKey;
    document.getElementById("sbSyncId").value = cfg.syncId;
    document.getElementById("sbAutoSync").checked = cfg.autoSync;
    setSyncModalStatus("", "");
    document.getElementById("syncModal").classList.remove("hidden");
  }

  function applyRemoteState(newState){
    state = newState;
    renderAll();
  }

  function renderAll(){
    closeVocabFolderPicker();
    if (editingVocabId && !state.vocab.some(function(v){ return v.id === editingVocabId; })){
      clearVocabEdit(true);
    }
    renderGoals();
    renderTopics();
    renderVocabList();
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

  /* Daily goal (self-written) */
  document.getElementById("dailyGoalText").addEventListener("input", function(){
    state.dailyGoalText = this.value;
    saveState();
    renderTodayPlan();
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
      folder: document.getElementById("vFolder").value,
      example: document.getElementById("vExample").value
    };
    if (editingVocabId){
      if (updateVocabItem(payload)){
        clearVocabEdit(true);
        renderVocabList();
        if (vocabFolderFilter !== "__all__" && vocabFolderFilter !== "__unfiled__"){
          document.getElementById("vFolder").value = vocabFolderFilter;
        }
      } else {
        clearVocabEdit(true);
        renderVocabList();
      }
    } else {
      addVocabItem(payload);
      this.reset();
      if (vocabFolderFilter !== "__all__" && vocabFolderFilter !== "__unfiled__"){
        document.getElementById("vFolder").value = vocabFolderFilter;
      }
    }
    setVocabFolderStatus("");
  });
  document.getElementById("cancelEditVocab").addEventListener("click", function(){
    clearVocabEdit(true);
    renderVocabList();
    if (vocabFolderFilter !== "__all__" && vocabFolderFilter !== "__unfiled__"){
      document.getElementById("vFolder").value = vocabFolderFilter;
    }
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
    setVocabFolderStatus(existed ? "Folder “" + folder + "” đã có sẵn, mình mở folder đó cho bạn rồi. Bấm “＋ Thêm từ vào folder” để tick các từ muốn thêm." : "Đã tạo folder “" + folder + "”. Bấm “＋ Thêm từ vào folder” để tick các từ muốn thêm; từ mới thêm ở form trên cũng sẽ mặc định vào folder này.");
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
    if (!editingVocabId) document.getElementById("vFolder").value = next;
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
    if (!editingVocabId) document.getElementById("vFolder").value = "";
    saveState();
    setVocabFolderFilter("__unfiled__");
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
    newTranslation();
    refreshAll();
    setVocabFolderStatus("Đã lưu folder “" + folder + "”: " + selectedCount + " từ" +
      (added ? ", thêm " + added + " từ" : "") +
      (removed ? ", gỡ " + removed + " từ" : "") + ".");
  });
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
    current.known = !current.known;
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
      ["flash", "fill", "translate"].forEach(function(m){
        document.getElementById("mode" + m.charAt(0).toUpperCase() + m.slice(1)).classList.toggle("hidden", m !== b.getAttribute("data-mode"));
      });
      if (b.getAttribute("data-mode") === "fill") newFill();
      if (b.getAttribute("data-mode") === "translate") newTranslation();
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
  document.getElementById("trNew").addEventListener("click", function(){
    if (state.vocab.length) showFlash(flashIdx + 1);
    newTranslation();
  });
  document.getElementById("trShow").addEventListener("click", function(){
    document.getElementById("trAnswer").classList.remove("hidden");
  });

  /* Cloud Sync & Backup Modal Events */
  document.getElementById("syncPillBtn").addEventListener("click", openSyncModal);
  document.getElementById("closeSyncModal").addEventListener("click", function(){
    document.getElementById("syncModal").classList.add("hidden");
  });

  function readCloudFormAndSave(){
    return STORAGE.saveCloudConfig({
      url: document.getElementById("sbUrl").value,
      anonKey: document.getElementById("sbKey").value,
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
      setSyncModalStatus("Kết nối Supabase thành công! Trạng thái: " + res.action + ".", "ok");
    }).catch(function(err){
      setSyncModalStatus("Lỗi kết nối Supabase: " + err.message, "bad");
    });
  });

  document.getElementById("pushCloudBtn").addEventListener("click", function(){
    readCloudFormAndSave();
    setSyncModalStatus("Đang đẩy dữ liệu lên Cloud…", "");
    STORAGE.pushToCloud(state).then(function(){
      setSyncModalStatus("Đã đẩy toàn bộ dữ liệu hiện tại lên Supabase!", "ok");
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
  renderAll();
  STORAGE.syncSmart(state).catch(function(){ /* badge updates automatically */ });
})();
