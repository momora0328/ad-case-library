(function () {
  "use strict";
  const IDEAS = window.IDEAS || [];
  let CLOUD_IDEAS = [];
  const LS_KEY = "lehe_ideas_v1";
  let CASES = window.CASES || [];

  /* ---------- 视图切换（支持网址后缀 #idea 直达） ---------- */
  const tabs = document.querySelectorAll(".tab");
  const views = {
    paper: document.getElementById("view-paper"),
    idea: document.getElementById("view-idea"),
  };
  function switchView(name, pushHash) {
    if (!views[name]) return;
    tabs.forEach((x) => x.classList.toggle("active", x.dataset.view === name));
    Object.keys(views).forEach((k) =>
      views[k].classList.toggle("active", k === name)
    );
    if (pushHash) {
      history.replaceState(null, "", name === "idea" ? "#idea" : "#cases");
    }
  }
  tabs.forEach((t) =>
    t.addEventListener("click", () => switchView(t.dataset.view, true))
  );
  // 网址带 #idea 时直接打开 idea 板块（方便收藏成书签直达）
  if (location.hash === "#idea") switchView("idea", false);
  window.addEventListener("hashchange", () =>
    switchView(location.hash === "#idea" ? "idea" : "paper", false)
  );

  /* ---------- 小报：组合框（下拉 + 搜索结合） ---------- */
  const grid = document.getElementById("case-grid");
  const emptyP = document.getElementById("case-empty");
  const sortSel = document.getElementById("filter-sort");

  // 通用组合框：点开是下拉列表，输入框也能打字模糊搜；选「全部」清空
  function makeCombobox(rootId, optsProvider, onChange) {
    const root = document.getElementById(rootId);
    const input = root.querySelector(".cb-input");
    const toggle = root.querySelector(".cb-toggle");
    const panel = root.querySelector(".cb-panel");

    function render(open) {
      const val = input.value.trim().toLowerCase();
      const opts = optsProvider();
      const list = ["__all__"].concat(
        opts.filter((o) => !val || o.toLowerCase().includes(val))
      );
      panel.innerHTML = "";
      list.forEach((o) => {
        const isAll = o === "__all__";
        const d = document.createElement("div");
        d.className = "cb-option" + (isAll ? " cb-all" : "");
        d.textContent = isAll ? "全部" : o;
        d.addEventListener("mousedown", (e) => {
          e.preventDefault();
          input.value = isAll ? "" : o;
          panel.classList.add("hidden");
          onChange();
        });
        panel.appendChild(d);
      });
      panel.classList.toggle("hidden", !open);
    }

    input.addEventListener("focus", () => render(true));
    input.addEventListener("click", () => render(true));
    input.addEventListener("input", () => {
      render(true);
      onChange();
    });
    toggle.addEventListener("click", (e) => {
      e.stopPropagation();
      if (panel.classList.contains("hidden")) render(true);
      else panel.classList.add("hidden");
    });
    document.addEventListener("click", (e) => {
      if (!root.contains(e.target)) panel.classList.add("hidden");
    });

    return {
      refresh() {
        render(false);
      },
      getValue() {
        return input.value.trim();
      },
    };
  }

  const advertiserOpts = () =>
    [...new Set(CASES.map((c) => c.advertiser).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "zh")
    );
  const agencyOpts = () =>
    [...new Set(CASES.map((c) => c.agency).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "zh")
    );
  const typeOpts = () =>
    [...new Set(CASES.map((c) => c.campaignType).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "zh")
    );

  const cbAdvertiser = makeCombobox("cb-advertiser", advertiserOpts, renderCases);
  const cbAgency = makeCombobox("cb-agency", agencyOpts, renderCases);
  const cbType = makeCombobox("cb-type", typeOpts, renderCases);

  function fillFilters() {
    cbAdvertiser.refresh();
    cbAgency.refresh();
    cbType.refresh();
  }

  const gradients = [
    "linear-gradient(135deg,#FF2442,#FF8A3D)",
    "linear-gradient(135deg,#36C5F0,#2BD9A8)",
    "linear-gradient(135deg,#FFE03D,#FF2442)",
    "linear-gradient(135deg,#B66DFF,#36C5F0)",
    "linear-gradient(135deg,#2BD9A8,#FFE03D)",
  ];
  const mediaStyle = (i) => gradients[i % gradients.length];

  function renderCases() {
    const kwAdv = cbAdvertiser.getValue().toLowerCase();
    const kwAgency = cbAgency.getValue().toLowerCase();
    const type = cbType.getValue();
    const sort = sortSel.value;
    let list = CASES.filter((c) => {
      const hitAdv =
        !kwAdv || (c.advertiser || "").toLowerCase().includes(kwAdv);
      const hitAgency =
        !kwAgency || (c.agency || "").toLowerCase().includes(kwAgency);
      const hitType = !type || (c.campaignType || "").toLowerCase().includes(type.toLowerCase());
      return hitAdv && hitAgency && hitType;
    });
    list.sort((a, b) => {
      // 默认「按更新时间」：本期新入库的排最前，其次发布日期（新→旧），最后比优质分
      const ka = a.added_at || a.date || "";
      const kb = b.added_at || b.date || "";
      if (ka !== kb) return sort === "date-asc" ? ka.localeCompare(kb) : kb.localeCompare(ka);
      const d = (a.date || "").localeCompare(b.date || "");
      if (d !== 0) return sort === "date-asc" ? d : -d;
      return (b.score || 0) - (a.score || 0);
    });

    grid.innerHTML = "";
    emptyP.classList.toggle("hidden", list.length > 0);
    list.forEach((c, i) => {
      const el = document.createElement("article");
      el.className = "card";
      const hasImg = c.images && c.images[0];
      const img = hasImg
        ? `<div class="card-media-wrap"><img class="card-img" src="${c.images[0]}" alt="${c.title || ""}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><div class="card-media img-fallback" style="display:none"><span class="ph">🖼️</span></div></div>`
        : `<div class="card-media award-ph"><div class="ph-inner"><span class="ph-emoji">🏆</span><div class="ph-award">${c.award || "获奖案例"}</div><div class="ph-brand">${c.advertiser || ""}</div></div></div>`;
      const tierBadge = c.award_tier
        ? `<span class="badge tier tier-${c.award_tier}">${c.award_tier === "S" ? "杰出大奖" : c.award_tier === "A" ? "知名奖项" : "入围/提名"}</span>`
        : "";
      const scoreBadge = c.score
        ? `<span class="badge score">⭐ ${c.score}</span>`
        : "";
      const link = c.url
        ? `<a class="card-link" href="${c.url}" target="_blank" rel="noopener">看原文 ↗</a>`
        : "";
      el.innerHTML = `
        ${img}
        <div class="card-body">
          <div class="card-meta">
            ${tierBadge}
            ${scoreBadge}
            ${c.award ? `<span class="badge award">🏆 ${c.award}</span>` : ""}
            <span class="badge src">${c.source || "来源"}</span>
            <span class="badge type">${c.campaignType || "类型"}</span>
          </div>
          <div class="card-title">${c.title || "(无标题)"}</div>
          <div class="card-line"><b>广告主</b> ${c.advertiser || "—"}</div>
          <div class="card-line"><b>代理商</b> ${c.agency || "—"}</div>
          <div class="card-sum">${c.summary || ""}</div>
          <div class="card-foot">
            <span class="card-date">${c.date || ""}</span>
            ${link}
          </div>
        </div>`;
      grid.appendChild(el);
    });
  }
  sortSel.addEventListener("change", renderCases);

  /* ---------- 云端数据：部署副本 + 多 CDN 镜像一起并发取，挑「最新」的一份 ----------
     部署副本（./data/*）随每次部署 100% 同步，是最可控的源；jsdelivr 镜像会自动跟 GitHub，
     但个别镜像（gcore）缓存清不掉。四个源一起取、挑最新的，任何一路是新的都能读到。 */
  const CDN_BASES = [
    ".", // 部署副本（最高可控，优先参与比较）
    "https://testingcf.jsdelivr.net/gh/momora0328/ad-case-library@main",
    "https://cdn.jsdelivr.net/gh/momora0328/ad-case-library@main",
    "https://gcore.jsdelivr.net/gh/momora0328/ad-case-library@main",
  ];
  async function fetchCloud(relPath) {
    const tryFetch = async (u) => {
      try {
        const r = await fetch(u, { cache: "no-store" });
        if (!r.ok) return null;
        const j = await r.json();
        return Array.isArray(j) && j.length ? j : null;
      } catch (e) {
        return null; /* 该源连不上，交给其它源 */
      }
    };
    // 全部并发取，谁返回的是最新数据就用谁
    const results = (await Promise.all(CDN_BASES.map((b) => tryFetch(b + "/" + relPath)))).filter(Boolean);
    if (!results.length) return null;
    const maxDate = (arr) => {
      let m = "";
      for (const it of arr) {
        // updatedAt 优先：idea 同步后会刷新它，用来识别"哪份镜像含最新图片/改动"
        // cases 没有 updatedAt，会自然回退到 added_at/date
        const d = (it && (it.updatedAt || it.added_at || it.date || it.createdAt)) || "";
        if (typeof d === "string" && d > m) m = d;
      }
      return m;
    };
    results.sort((a, b) => {
      const ma = maxDate(a), mb = maxDate(b);
      if (ma !== mb) return ma > mb ? -1 : 1; // 更新时间更新者优先
      return b.length - a.length;             // 相同则条数多者优先
    });
    return results[0];
  }

  /* ---------- 案例数据：优先读云端，回退内置 ---------- */
  async function loadCases() {
    const j = await fetchCloud("data/cases.json");
    if (j) CASES = j;
    fillFilters();
    renderCases();
  }

  /* ---------- idea ---------- */
  function loadIdeas() {
    try {
      return JSON.parse(localStorage.getItem(LS_KEY)) || [];
    } catch (e) {
      return [];
    }
  }
  function saveIdeas(arr) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(arr));
      return true;
    } catch (e) {
      // 本地存储约 5MB 上限：图片（base64）太大时会撑爆。
      // 兜底：先尝试丢掉图片只保文字，再不行就明确告诉用户，绝不静默失败。
      try {
        const slim = arr.map((x) => ({ ...x, images: [] }));
        localStorage.setItem(LS_KEY, JSON.stringify(slim));
        alert("图片太大存不下，已帮你只保存文字（这次图片没留住）。下次配图请用小一点的图片～");
        return true;
      } catch (e2) {
        alert("本地存储满了，这条没能保存。可以先删掉几条带图的旧 idea 再试～");
        return false;
      }
    }
  }

  /* 图片压缩：手机原图往往几 MB，base64 后直接撑爆 localStorage。
     统一压到最长边 1400px、JPEG 0.82，体积通常降到几百 KB；GIF 保持原样避免丢失动效。 */
  function compressImage(dataUrl, maxSide, quality) {
    return new Promise((resolve) => {
      if (dataUrl.startsWith("data:image/gif")) return resolve(dataUrl);
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxSide || h > maxSide) {
          const r = Math.min(maxSide / w, maxSide / h);
          w = Math.round(w * r);
          h = Math.round(h * r);
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        try {
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch (e) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  /* ---------- 云同步（GitHub 直连，令牌只存本机） ----------
     设计取舍：纯静态站要写云端必须带凭证，方案是用户在设置里粘贴一个
     fine-grained PAT（只授权本仓库 Contents 读写），存在本机 localStorage，
     绝不写进代码/仓库。图片是 base64 太大，只同步文字，图片留本机。 */
  const GH = {
    repo: "momora0328/ad-case-library",
    path: "data/ideas.json",
    branch: "main",
    tokenKey: "lehe_gh_token",
  };
  const ghToken = () => (localStorage.getItem(GH.tokenKey) || "").trim();
  const ghSetToken = (t) => localStorage.setItem(GH.tokenKey, t);
  const ghClearToken = () => localStorage.removeItem(GH.tokenKey);

  const b64enc = (str) => btoa(unescape(encodeURIComponent(str)));
  const b64dec = (b64) => decodeURIComponent(escape(atob((b64 || "").replace(/\n/g, ""))));

  async function ghReadIdeas() {
    const r = await fetch(
      `https://api.github.com/repos/${GH.repo}/contents/${GH.path}?ref=${GH.branch}`,
      {
        headers: { Authorization: "token " + ghToken(), Accept: "application/vnd.github+json" },
        cache: "no-store",
      }
    );
    if (!r.ok) throw new Error("读取失败 HTTP " + r.status);
    const j = await r.json();
    let raw = "";
    if (j.content && j.encoding === "base64") {
      raw = b64dec(j.content);
    } else if (j.sha) {
      // ⚠️ GitHub Contents API 对 >1MB 的文件不返回 content（encoding:none）。
      // 此时必须走 git blobs 接口拿内容，绝不能把"读不到"当成"云端是空的"，
      // 否则会用本机少量数据覆盖掉云端全部（2026-12-18 事故根因）。
      const rb = await fetch(
        `https://api.github.com/repos/${GH.repo}/git/blobs/${j.sha}`,
        {
          headers: { Authorization: "token " + ghToken(), Accept: "application/vnd.github+json" },
          cache: "no-store",
        }
      );
      if (!rb.ok) throw new Error("读取大文件失败 HTTP " + rb.status);
      const jb = await rb.json();
      raw = b64dec(jb.content || "");
    }
    let list = [];
    try {
      list = JSON.parse(raw || "[]");
    } catch (e) {
      throw new Error("云端数据解析失败，已中止（不覆盖云端）");
    }
    return { list: Array.isArray(list) ? list : [], sha: j.sha, size: j.size || 0 };
  }

  async function ghWriteIdeas(list, sha, msg) {
    const body = {
      message: msg || ("add idea " + new Date().toISOString().slice(0, 10)),
      content: b64enc(JSON.stringify(list, null, 2)),
      branch: GH.branch,
    };
    if (sha) body.sha = sha;
    const r = await fetch(`https://api.github.com/repos/${GH.repo}/contents/${GH.path}`, {
      method: "PUT",
      headers: {
        Authorization: "token " + ghToken(),
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const t = await r.text();
      throw new Error("写入失败 HTTP " + r.status + " " + t.slice(0, 100));
    }
    return r.json();
  }

  /* 把本机待同步的 idea 推到云端（图片剔除，只同步文字+标签） */
  async function pushLocalToCloud() {
    if (!ghToken()) return { ok: false, reason: "未配置令牌" };
    const local = loadIdeas();
    const pending = local.filter((x) => !x.synced);
    if (!pending.length) return { ok: true, pushed: 0 };
    const { list: cloud, sha } = await ghReadIdeas();
    const cloudIds = new Set(cloud.map((x) => x.id));
    const toAdd = pending
      .filter((x) => !cloudIds.has(x.id))
      .map((x) => ({ ...x, images: [], synced: true }));
    if (!toAdd.length) {
      // 云端已存在，仅标记本地为已同步
      pending.forEach((p) => (p.synced = true));
      saveIdeas(local);
      return { ok: true, pushed: 0 };
    }
    await ghWriteIdeas(
      [...cloud, ...toAdd],
      sha,
      `idea: 新增 ${toAdd.length} 条（来自网站）`
    );
    // 标记已同步（保留本地带图版本，渲染时本地优先）
    pending.forEach((p) => (p.synced = true));
    saveIdeas(local);
    return { ok: true, pushed: toAdd.length };
  }

  /* 从云端拉最新，更新内存中的 CLOUD_IDEAS 并重绘 */
  async function pullCloudToLocal() {
    if (!ghToken()) return { ok: false, reason: "未配置令牌" };
    const { list } = await ghReadIdeas();
    CLOUD_IDEAS = list;
    renderIdeas();
    return { ok: true, count: list.length };
  }

  /* 合并去重：同 id 时本机版本优先（可能带图）；带 deleted 标记的是"删除墓碑"，用于没配令牌时也能记住删掉了哪条云端 idea */
  /* 合并去重 —— 云端是唯一真相源，所有设备看到完全一致的内容（含图片）。
     优先级：删除墓碑 > 本机未同步草稿(synced:false) > 云端版本。
     - 正常设备都用云端版本渲染（带图、带内容）→ 视觉完全统一。
     - 本机刚改但还没上云的草稿临时覆盖云端，上云成功后草稿会被清掉。
     - 没配令牌时草稿留在本机（仅本机可见），界面会明确提示。 */
  function mergeIdeas(cloud, local) {
    const deleted = new Set(local.filter((x) => x.deleted).map((x) => x.id));
    const map = new Map();
    cloud.forEach((x) => { if (!deleted.has(x.id)) map.set(x.id, x); });
    local.forEach((x) => {
      if (x.deleted) return;          // 墓碑本身不渲染
      if (deleted.has(x.id)) return;  // 被标记删除的条目，云端/本机都排除
      // 只有"未同步草稿"才覆盖云端；已同步的本机副本不再覆盖（避免旧图盖掉云端新图）
      if (x.synced === false) map.set(x.id, x);
      else if (!map.has(x.id)) map.set(x.id, x); // 云端没有=纯本机历史条目
    });
    return [...map.values()];
  }

  /* 把"本地+云端"合并后的完整列表整体写回云端。
     路线B：图片压缩后一起上云（不再剔除），所有设备读到同一份含图数据。
     新增/编辑/删除都走这条路，保证三种操作都跨设备同步、视觉一致。 */
  async function syncFullToCloud(msg) {
    if (!ghToken()) return { ok: false, reason: "未配置令牌" };
    const { list: cloud, sha, size } = await ghReadIdeas();
    // 防覆盖保险：文件明明有内容(size>2)但读出来是空列表 → 说明读取异常，拒绝写入
    if (size > 2 && cloud.length === 0) {
      throw new Error("云端读取异常（文件有内容却读到空列表），已中止写入以防覆盖");
    }
    const local = loadIdeas();
    const stamp = new Date().toISOString();
    const merged = mergeIdeas(cloud, local).map((x) => ({
      ...x,
      synced: true,
      local: false,
      updatedAt: stamp, // 统一时间戳：让四源并发拉取能挑出最新含图的那份
    }));
    // 第二道保险：合并后条数比云端原有骤减超过一半，且不是明确的批量删除 → 中止
    if (cloud.length >= 5 && merged.length < cloud.length / 2) {
      throw new Error("数据量异常减少（" + cloud.length + "→" + merged.length + "），已中止写入");
    }
    await ghWriteIdeas(merged, sha, msg);
    CLOUD_IDEAS = merged;
    // 上云成功后清空本机草稿：图片已在云端，本机不再重复存（省空间、避免旧图盖新图）
    saveIdeas([]);
    renderIdeas();
    return { ok: true };
  }

  const ideaGrid = document.getElementById("idea-grid");
  const ideaEmpty = document.getElementById("idea-empty");
  const ideaCats = document.getElementById("idea-cats");
  const catColors = { 文案: "#FF2442", 洞察: "#36C5F0", 胡思乱想: "#B66DFF" };

  function escapeHtml(s) {
    return (s || "").replace(
      /[&<>"]/g,
      (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m])
    );
  }

  function renderIdeas() {
    const cat = ideaCats.querySelector(".chip.active").dataset.cat;
    const local = loadIdeas();
    const all = mergeIdeas(CLOUD_IDEAS, local).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    const list = cat === "all" ? all : all.filter((x) => x.category === cat);
    ideaGrid.innerHTML = "";
    ideaEmpty.classList.toggle("hidden", list.length > 0);
    list.forEach((x) => {
      const el = document.createElement("article");
      el.className = "idea-card";
      el.style.borderLeftColor = catColors[x.category] || "#FF2442";
      const tags = (x.tags || [])
        .map((t) => `<span class="idea-tag">#${t}</span>`)
        .join("");
      const imgs =
        x.images && x.images.length
          ? `<div class="idea-imgs">${x.images
              .map(
                (s) =>
                  `<img src="${s}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none'">`
              )
              .join("")}</div>`
          : "";
      el.innerHTML = `
        <div class="idea-topbar">
          <span class="idea-cat" style="background:${catColors[x.category] || "#FF2442"}">${x.category}</span>
          <span class="idea-tools">
            <button class="idea-tool idea-edit" data-id="${escapeHtml(x.id)}" title="编辑">✎</button>
            <button class="idea-tool idea-del" data-id="${escapeHtml(x.id)}" title="删除">🗑</button>
          </span>
        </div>
        <div class="idea-content">${escapeHtml(x.content)}</div>
        ${imgs}
        ${tags ? `<div class="idea-tags">${tags}</div>` : ""}
        <div class="idea-date">${x.createdAt || ""}${x.local ? " · 本地新增" : ""}</div>`;
      el.querySelector(".idea-edit").addEventListener("click", () => openEdit(x.id));
      el.querySelector(".idea-del").addEventListener("click", () => deleteIdea(x.id));
      ideaGrid.appendChild(el);
    });
  }

  ideaCats.querySelectorAll(".chip").forEach((ch) =>
    ch.addEventListener("click", () => {
      ideaCats
        .querySelectorAll(".chip")
        .forEach((x) => x.classList.remove("active"));
      ch.classList.add("active");
      renderIdeas();
    })
  );

  /* ---------- idea 数据：优先读云端，回退内置 ---------- */
  async function loadIdeasCloud() {
    const j = await fetchCloud("data/ideas.json");
    if (j) CLOUD_IDEAS = j;
    renderIdeas();
  }

  /* ---------- 新建弹窗（支持配图） ---------- */
  const modal = document.getElementById("modal");
  const openBtn = document.getElementById("new-idea");
  const cancelBtn = document.getElementById("idea-cancel");
  const saveBtn = document.getElementById("idea-save");
  const imgInput = document.getElementById("idea-images");
  const imgPreview = document.getElementById("idea-preview");
  let pendingImages = []; // 待保存的图片（data URL）

  function renderPreview() {
    imgPreview.innerHTML = "";
    pendingImages.forEach((src, i) => {
      const wrap = document.createElement("div");
      wrap.className = "thumb";
      wrap.innerHTML = `<img src="${src}" alt=""><button type="button" class="thumb-x">×</button>`;
      wrap.querySelector(".thumb-x").addEventListener("click", () => {
        pendingImages.splice(i, 1);
        renderPreview();
      });
      imgPreview.appendChild(wrap);
    });
  }

  imgInput.addEventListener("change", () => {
    [...imgInput.files].forEach((f) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        // 先压缩再存，避免大图撑爆本地存储导致"保存没反应"
        const compressed = await compressImage(e.target.result, 1400, 0.82);
        pendingImages.push(compressed);
        renderPreview();
      };
      reader.readAsDataURL(f);
    });
    imgInput.value = "";
  });

  function resetModal() {
    pendingImages = [];
    imgPreview.innerHTML = "";
    imgInput.value = "";
    document.getElementById("idea-content").value = "";
    document.getElementById("idea-tags").value = "";
  }

  let editingId = null; // null=新建；否则=正在编辑的 idea id

  openBtn.addEventListener("click", () => {
    editingId = null;
    document.querySelector("#modal h3").textContent = "新建 idea";
    document.getElementById("idea-save").textContent = "保存";
    resetModal();
    modal.classList.remove("hidden");
  });

  /* 编辑：把某条 idea 的内容预填进弹窗，保存时更新同 id 条目而非新增 */
  function openEdit(id) {
    const found = mergeIdeas(CLOUD_IDEAS, loadIdeas()).find((x) => x.id === id);
    if (!found) return;
    editingId = id;
    document.querySelector("#modal h3").textContent = "编辑 idea";
    document.getElementById("idea-save").textContent = "保存修改";
    resetModal();
    document.getElementById("idea-cat").value = found.category || "文案";
    document.getElementById("idea-content").value = found.content || "";
    document.getElementById("idea-tags").value = (found.tags || []).join(", ");
    // 路线B：图片已在云端，编辑时预填原图（可删可加），不再丢失
    pendingImages = (found.images || []).slice();
    renderPreview();
    modal.classList.remove("hidden");
  }

  /* 删除：二次确认，本地+云端同 id 一起移除 */
  async function deleteIdea(id) {
    if (!confirm("确定删除这条 idea 吗？删除后无法恢复哦～")) return;
    const local = loadIdeas();
    local.push({ id: id, deleted: true, synced: false }); // 墓碑：确保云端这条也被删
    saveIdeas(local);
    renderIdeas();
    if (ghToken()) {
      setSyncState("syncing");
      try {
        await syncFullToCloud("idea: 删除一条");
        setSyncState("ok", "已从所有设备删除");
      } catch (e) {
        setSyncState("error", "本机已删，云端同步失败：" + e.message);
      }
    } else {
      setSyncState("none", "仅本机删除，云端还在（换设备会重新出现）");
      alert("已从这台设备隐藏。⚠️ 未开云同步，云端那条还在，换设备会重新出现。配置云同步后删除才会真正同步。");
    }
  }
  function closeModal() {
    editingId = null;
    document.querySelector("#modal h3").textContent = "新建 idea";
    document.getElementById("idea-save").textContent = "保存";
    resetModal();
    modal.classList.add("hidden");
  }
  cancelBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  saveBtn.addEventListener("click", async () => {
    const category = document.getElementById("idea-cat").value;
    const content = document.getElementById("idea-content").value.trim();
    const tags = document
      .getElementById("idea-tags")
      .value.split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!content && pendingImages.length === 0) {
      alert("内容或图片至少填一项哦");
      return;
    }
    const local = loadIdeas();
    const now = new Date().toISOString().slice(0, 10);
    if (editingId) {
      // 编辑：从"云端+本机"合并视图找原条目（上云后本机已清空，必须从云端取图片）
      const old = mergeIdeas(CLOUD_IDEAS, local).find((x) => x.id === editingId) || null;
      const idx = local.findIndex((x) => x.id === editingId);
      const updated = {
        ...(old || {}),
        id: editingId,
        category,
        content,
        tags,
        images: pendingImages.slice(), // pendingImages 已在 openEdit 预填原图，可删可加
        createdAt: old?.createdAt || now,
        local: true,
        synced: false,
      };
      if (idx >= 0) local[idx] = updated;
      else local.push(updated);
    } else {
      local.push({
        id: "local_" + Date.now(),
        category,
        content,
        tags,
        images: pendingImages.slice(),
        createdAt: now,
        local: true,
        synced: false,
      });
    }
    // saveIdeas 超限时内部会提示，返回 false 表示没存下 → 别关弹窗，让用户重试
    if (saveIdeas(local) === false) return;
    const hadImages = pendingImages.length > 0;
    const wasEdit = !!editingId;
    editingId = null;
    resetModal();
    modal.classList.add("hidden");
    renderIdeas();
    // 已配置云同步：立刻推上去（含图片），所有设备都能看到
    if (ghToken()) {
      setSyncState("syncing");
      try {
        await syncFullToCloud("idea: " + (wasEdit ? "编辑一条" : "新增一条"));
        setSyncState("ok", hadImages ? "已上云（含图片，所有设备可见）" : "已上云，所有设备可见");
      } catch (e) {
        setSyncState("error", "本地已保存，云端同步失败：" + e.message);
      }
    } else {
      // 路线B关键提醒：没令牌就只存本机，明确告诉 momo 换设备看不到
      alert("已存到这台设备。⚠️ 当前未开启云同步，换设备看不到这条。点左上角「未云同步」配置一次即可永久跨设备同步。");
      setSyncState("none", "仅存本机，换设备看不到");
    }
  });

  /* ---------- 云同步设置面板 ---------- */
  const syncBtn = document.getElementById("sync-btn");
  const syncLabel = document.getElementById("sync-label");
  const syncModal = document.getElementById("sync-modal");
  const syncTokenInput = document.getElementById("sync-token");
  const syncStatusEl = document.getElementById("sync-status");

  function setSyncState(state, msg) {
    syncBtn.classList.remove("s-ok", "s-syncing", "s-error");
    if (state === "ok") {
      syncBtn.classList.add("s-ok");
      syncLabel.textContent = "已云同步";
    } else if (state === "syncing") {
      syncBtn.classList.add("s-syncing");
      syncLabel.textContent = "同步中…";
    } else if (state === "error") {
      syncBtn.classList.add("s-error");
      syncLabel.textContent = "同步失败";
    } else {
      syncLabel.textContent = "未云同步";
    }
    if (msg) syncStatusEl.textContent = msg;
  }

  syncBtn.addEventListener("click", () => {
    syncTokenInput.value = ghToken();
    syncStatusEl.textContent = "";
    syncModal.classList.remove("hidden");
  });
  document.getElementById("sync-cancel").addEventListener("click", () => {
    syncModal.classList.add("hidden");
  });
  syncModal.addEventListener("click", (e) => {
    if (e.target === syncModal) syncModal.classList.add("hidden");
  });

  document.getElementById("sync-save").addEventListener("click", async () => {
    const t = syncTokenInput.value.trim();
    if (!t) {
      syncStatusEl.textContent = "⚠️ 请先填入令牌";
      return;
    }
    syncStatusEl.textContent = "正在测试连接…";
    const old = ghToken();
    ghSetToken(t);
    try {
      await ghReadIdeas();
      syncStatusEl.textContent = "✅ 连接成功！正在把本机内容（含图片）上传到云端…";
      setSyncState("ok");
      try {
        // 首次配置：把本机积累的草稿（含图片）整体并入云端，所有设备统一
        await syncFullToCloud("idea: 首次启用云同步（含图片）");
        syncStatusEl.textContent = "✅ 已连接并同步完成！以后所有改动自动上云，各设备一致";
      } catch (e) {
        // 同步失败不影响连接判定，下拉云端内容兜底
        syncStatusEl.textContent = "✅ 已连接（首次上传失败：" + e.message + "）";
        await pullCloudToLocal();
      }
      setTimeout(() => syncModal.classList.add("hidden"), 1800);
    } catch (e) {
      ghSetToken(old);
      syncStatusEl.textContent =
        "❌ 连接失败：" + e.message + "（确认令牌对 Contents 有 Read and write 权限）";
      setSyncState("error");
    }
  });

  document.getElementById("sync-clear").addEventListener("click", () => {
    ghClearToken();
    syncTokenInput.value = "";
    syncStatusEl.textContent = "已清除，本机不再同步";
    setSyncState("none");
  });

  setSyncState(ghToken() ? "ok" : "none");

  /* ---------- 初始渲染 ---------- */
  loadCases();
  loadIdeasCloud();
})();
