const Atlas = (() => {
  let species = [];
  let observations = [];
  let media = [];
  let references = [];
  let books = [];
  let currentId = null;

  const statusOptions = [
    "Rascunho de campo",
    "Em complementação",
    "Em revisão",
    "Pronto para PDF",
    "Publicado no livro"
  ];

  async function init() {
    await loadData();
    bindNavigation();
    bindGlobalEvents();
    route();
    registerServiceWorker();
  }

  async function loadData() {
    [species, observations, media, references, books] = await Promise.all([
      AtlasDB.getAll("species"),
      AtlasDB.getAll("observations"),
      AtlasDB.getAll("media"),
      AtlasDB.getAll("references"),
      AtlasDB.getAll("books")
    ]);
  }

  function bindNavigation() {
    window.addEventListener("hashchange", route);
    document.getElementById("menu-toggle").addEventListener("click", () => {
      document.querySelector(".sidebar").classList.toggle("open");
    });
  }

  function bindGlobalEvents() {
    const fieldButton = document.getElementById("field-mode");
    fieldButton.addEventListener("click", async () => {
      if (location.hash === "#field") {
        document.body.classList.remove("field-mode");
        await AtlasDB.put("settings", { id: "display-mode", mode: "library" });
        toast("Modo Biblioteca ativo");
        location.hash = "#dashboard";
      } else {
        document.body.classList.add("field-mode");
        await AtlasDB.put("settings", { id: "display-mode", mode: "field" });
        toast("Modo Campo ativo");
        location.hash = "#field";
      }
    });
    AtlasDB.get("settings", "display-mode").then(setting => {
      if (setting?.mode === "field") {
        document.body.classList.add("field-mode");
        fieldButton.textContent = "Modo Biblioteca";
      }
    });
    updateNetworkStatus();
    window.addEventListener("online", updateNetworkStatus);
    window.addEventListener("offline", updateNetworkStatus);
  }

  function updateNetworkStatus() {
    const status = document.getElementById("network-status");
    if (!status) return;
    const offline = navigator.onLine === false;
    status.textContent = offline ? "Offline" : "Online";
    status.classList.toggle("offline", offline);
  }

  async function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
      try { await navigator.serviceWorker.register("./service-worker.js"); } catch (_) {}
    }
  }

  function route() {
    const hash = location.hash || "#dashboard";
    document.querySelectorAll("[data-nav]").forEach(a =>
      a.classList.toggle("active", `#${a.dataset.nav}` === hash || hash.startsWith(`#${a.dataset.nav}`))
    );
    document.querySelector(".sidebar").classList.remove("open");
    const [page, id] = hash.replace("#", "").split("/");
    currentId = id || null;
    document.body.classList.toggle("field-mode", page === "field" || page === "fieldregister");
    document.getElementById("field-mode").textContent =
      page === "field" || document.body.classList.contains("field-mode") ? "Modo Biblioteca" : "Modo Campo";
    const routes = {
      field: renderField,
      fieldregister: renderFieldRegister,
      dashboard: renderDashboard,
      new: renderNew,
      catalog: renderCatalog,
      completion: () => renderCatalog("completion"),
      species: renderSpeciesDetail,
      observations: renderObservations,
      print: renderPrint,
      books: renderBooks,
      book: renderBook,
      bookedit: renderBookEditor,
      bookprint: renderBookPrint,
      settings: renderBackup,
      backup: renderBackup
    };
    (routes[page] || renderDashboard)(id);
  }

  function setTitle(title) {
    document.getElementById("page-title").textContent = title;
  }

  function toast(message) {
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = message;
    document.getElementById("toast-root").appendChild(node);
    setTimeout(() => node.remove(), 3200);
  }

  function confirmDialog(message, onConfirm) {
    const root = document.getElementById("modal-root");
    root.innerHTML = `<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">
      <h3>Confirmação necessária</h3><p>${Utils.esc(message)}</p>
      <div class="modal-actions">
        <button class="button secondary" id="cancel-modal" type="button">Cancelar</button>
        <button class="button danger" id="confirm-modal" type="button">Confirmar</button>
      </div></div></div>`;
    document.getElementById("cancel-modal").onclick = () => root.innerHTML = "";
    document.getElementById("confirm-modal").onclick = () => { root.innerHTML = ""; onConfirm(); };
  }

  async function recordHistory(action, entityId, summary) {
    await AtlasDB.put("history", {
      id: Utils.uid(), action, entityId, summary, date: new Date().toISOString()
    });
  }

  function renderDashboard() {
    setTitle("Painel");
    const counts = group => species.filter(item => item.group === group).length;
    const statusCount = status => species.filter(item => item.status === status).length;
    const recent = [...species].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "")).slice(0, 6);
    document.getElementId?.("app");
    document.getElementById("app").innerHTML = `
      <div class="page-heading"><h1>Painel do naturalista</h1>
        <a class="button" href="#new">＋ Novo registro</a></div>
      <div class="stats-grid">
        ${stat("Espécies", species.length)}${stat("Aves", counts("Aves"))}
        ${stat("Insetos", counts("Insetos"))}${stat("Plantas", counts("Plantas"))}
        ${stat("Observações", observations.length)}${stat("Incompletas", species.filter(s => s.status === "Rascunho de campo").length)}
        ${stat("Em revisão", statusCount("Em revisão"))}${stat("Pronto para PDF", statusCount("Pronto para PDF"))}
      </div>
      <div class="section-grid">
        <div class="card"><h2>Registros recentes</h2>
          ${recent.length ? `<div class="list">${recent.map(s => `<a class="list-item" href="#species/${s.id}" style="text-decoration:none;color:inherit">
            <div class="list-item-main"><strong>${Utils.esc(s.popularName || "Sem nome popular")}</strong><br>
            <span class="muted">${Utils.esc(s.scientificName || s.code)}</span></div><span class="tag">${Utils.esc(s.status)}</span>
          </a>`).join("")}</div>` : empty("Nenhuma espécie cadastrada ainda.")}
        </div>
        <div class="card"><h2>Ações rápidas</h2><div class="list">
          <a class="button" href="#new">Cadastrar no campo</a>
          <a class="button secondary" href="#catalog">Pesquisar catálogo</a>
          <a class="button secondary" href="#completion">Continuar complementação</a>
        </div></div>
      </div>`;
  }

  function stat(label, value) {
    return `<div class="card stat-card"><strong>${value}</strong><span>${label}</span></div>`;
  }

  function renderField() {
    setTitle("Modo Campo");
    document.body.classList.add("field-mode");
    const recentObservations = [...observations].sort((a,b) => `${b.date||""}${b.time||""}`.localeCompare(`${a.date||""}${a.time||""}`)).slice(0,8);
    document.getElementById("app").innerHTML = `
      <div class="field-shell">
        <div class="page-heading"><div><p class="field-eyebrow">OBSERVAÇÃO RÁPIDA</p><h1>O que você encontrou?</h1></div></div>
        <div class="field-actions">
          <a class="field-action primary" href="#fieldregister"><strong>Nova observação</strong><span>Foto, áudio ou anotação</span></a>
          <a class="field-action" href="#catalog"><strong>Consultar catálogo</strong><span>Espécies e fichários</span></a>
          <a class="field-action" href="#books"><strong>Livros</strong><span>Biblioteca naturalista</span></a>
        </div>
        <section class="field-recent">
          <div class="page-heading"><h2>Fichários recentes</h2></div>
          ${recentObservations.length ? `<div class="field-list">${recentObservations.map(observationCard).join("")}</div>` : empty("Nenhuma observação criada ainda.")}
        </section>
      </div>`;
  }

  function observationCard(observation) {
    const item = species.find(s => s.id === observation.speciesId);
    const photos = media.filter(m => m.observationId === observation.id && m.type?.startsWith("image/"));
    const photo = photos[0]?.blob ? Utils.blobUrl(photos[0].blob) : "";
    const audioCount = media.filter(m => m.observationId === observation.id && m.type?.startsWith("audio/")).length;
    return `<article class="field-card">
      ${photo ? `<img src="${photo}" alt="">` : `<div class="field-card-placeholder">AN</div>`}
      <div class="field-card-body">
        <strong>${Utils.esc(item?.popularName || observation.provisionalName || "Identificação provisória")}</strong>
        <div class="muted">${Utils.date(observation.date)}${observation.time ? ` · ${Utils.esc(observation.time)}` : ""}</div>
        <div>${Utils.esc(observation.locality || observation.municipality || "Local não informado")}</div>
        ${observation.notes ? `<p>${Utils.esc(observation.notes).slice(0,120)}</p>` : ""}
        <div class="field-card-meta">${photos.length ? `${photos.length} foto${photos.length > 1 ? "s" : ""}` : ""}${audioCount ? ` · ${audioCount} áudio${audioCount > 1 ? "s" : ""}` : ""}</div>
        ${item ? `<a class="button small" href="#observations/${item.id}">Editar ficha</a>` : ""}
      </div>
    </article>`;
  }

  function renderFieldRegister() {
    setTitle("Nova observação");
    document.body.classList.add("field-mode");
    document.getElementById("app").innerHTML = `
      <div class="page-heading"><div><p class="field-eyebrow">MODO CAMPO</p><h1>Registrar encontro</h1></div>
        <a class="button secondary" href="#field">Cancelar</a></div>
      <form id="field-observation-form" class="card field-form">
        <div class="form-grid">
          ${select("speciesId","Espécie",["__new__|Criar identificação provisória",...species.map(s => `${s.id}|${s.popularName || s.scientificName || s.code}`)],"__new__")}
          ${field("provisionalName","Nome provisório")}
          ${field("date","Data",Utils.today())}
          ${field("time","Horário")}
          ${field("locality","Local")}
          ${textarea("notes","Observação livre")}
          ${textarea("behavior","Comportamento ou curiosidade")}
          <div class="form-group full">
            <label for="field-media">Fotografias e áudio</label>
            <input id="field-media" type="file" accept="image/*,audio/*" multiple capture="environment">
            <div id="field-media-preview" class="media-preview"></div>
          </div>
        </div>
        <div class="form-actions"><button class="button field-save" type="submit">Salvar observação</button></div>
      </form>`;
    const pendingMedia = [];
    const speciesSelect = document.getElementById("speciesId");
    speciesSelect.addEventListener("change", () => {
      document.getElementById("provisionalName").closest(".form-group").style.display =
        speciesSelect.value === "__new__" ? "" : "none";
    });
    speciesSelect.dispatchEvent(new Event("change"));
    const mediaInput = document.getElementById("field-media");
    mediaInput.addEventListener("change", () => {
      pendingMedia.splice(0);
      for (const file of mediaInput.files) pendingMedia.push(file);
      document.getElementById("field-media-preview").innerHTML = pendingMedia.map((file,index) => {
        const url = URL.createObjectURL(file);
        return file.type.startsWith("image/")
          ? `<div class="preview-item"><img src="${url}" alt=""><button type="button" data-preview="${index}" class="preview-remove">Remover</button></div>`
          : `<div class="preview-item"><audio controls src="${url}"></audio><button type="button" data-preview="${index}" class="preview-remove">Remover</button></div>`;
      }).join("");
      document.querySelectorAll("[data-preview]").forEach(button => button.onclick = () => {
        pendingMedia.splice(Number(button.dataset.preview),1);
        mediaInput.value = "";
        button.closest(".preview-item").remove();
      });
    });
    document.getElementById("field-observation-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      let speciesId = form.get("speciesId");
      let provisionalName = form.get("provisionalName") || "";
      if (speciesId === "__new__") {
        if (!provisionalName && !pendingMedia.length) {
          provisionalName = "Identificação provisória";
        }
        const speciesItem = {
          id: Utils.uid(), group:"Aves", status:"Rascunho de campo",
          popularName: provisionalName || "", identification:"Identificação provisória",
          createdAt:Utils.today(), updatedAt:Utils.today()
        };
        await AtlasDB.put("species", speciesItem);
        speciesItem.code = await nextCode(speciesItem.group);
        await AtlasDB.put("species", speciesItem);
        speciesId = speciesItem.id;
      }
      const observation = { id:Utils.uid(), speciesId, provisionalName,
        date:form.get("date"), time:form.get("time"), locality:form.get("locality"),
        notes:form.get("notes"), behavior:form.get("behavior"),
        createdAt:new Date().toISOString(), updatedAt:new Date().toISOString()
      };
      await AtlasDB.put("observations", observation);
      for (let index = 0; index < pendingMedia.length; index++) {
        const file = pendingMedia[index];
        await AtlasDB.put("media", {
          id:Utils.uid(), speciesId, observationId:observation.id, blob:file,
          type:file.type, name:file.name, caption:"", category:file.type.startsWith("audio/")
            ? "audio" : "fotografia_propria", primary:index === 0 && file.type.startsWith("image/"),
          date:observation.date, createdAt:new Date().toISOString()
        });
      }
      await recordHistory("observation", speciesId, "Observação registrada pelo Modo Campo");
      await loadData();
      toast("Observação salva");
      location.hash = "#field";
    });
  }

  function empty(text) {
    return `<div class="empty-state">${Utils.esc(text)}</div>`;
  }

  async function renderNew() {
    setTitle("Novo registro");
    const item = { id: Utils.uid(), group: "Aves", status: "Rascunho de campo", createdAt: Utils.today(), updatedAt: Utils.today() };
    document.getElementById("app").innerHTML = `
      <div class="page-heading"><h1>Novo registro</h1></div>
      ${speciesForm(item)}`;
    bindSpeciesForm(item, true);
  }

  function speciesForm(item) {
    const options = ["Aves", "Insetos", "Plantas"];
    return `<form id="species-form" class="card">
      <details class="form-section" open><summary>Identificação</summary><div class="form-grid">
        ${field("popularName", "Nome popular", item.popularName)}
        ${field("scientificName", "Nome científico", item.scientificName)}
        ${field("family", "Família", item.family)}
        ${select("group", "Grupo biológico", options, item.group)}
        ${select("status", "Status da ficha", statusOptions, item.status)}
        ${select("identification", "Grau de identificação", ["Não identificada","Identificação provisória","Identificação provável","Identificação confirmada"], item.identification || "Não identificada")}
        ${field("taxonomy", "Classificação taxonômica", item.taxonomy)}
        ${field("identificationNotes", "Observações sobre identificação", item.identificationNotes)}
      </div></details>
      <details class="form-section" open><summary>Informações científicas</summary><div class="form-grid">
        ${textarea("characteristics", "Características", item.characteristics)}
        ${textarea("distribution", "Distribuição", item.distribution)}
        ${textarea("habitat", "Habitat", item.habitat)}
        ${textarea("feeding", "Alimentação", item.feeding)}
        ${textarea("reproduction", "Reprodução", item.reproduction)}
        ${textarea("behavior", "Comportamento", item.behavior)}
        ${textarea("ecologicalImportance", "Importância ecológica", item.ecologicalImportance)}
        ${textarea("curiosities", "Curiosidades", item.curiosities)}
        ${textarea("personalNotes", "Observações pessoais", item.personalNotes)}
      </div></details>
      ${groupFields(item)}
      <div class="form-actions"><a class="button secondary" href="#catalog">Cancelar</a>
        <button class="button" type="submit">Salvar ficha</button></div>
    </form>`;
  }

  function groupFields(item) {
    const bird = ["Plumagem","Tamanho","Peso","Dimorfismo sexual","Vocalização","Migração","Ninhos"];
    const insect = ["Morfolologia","Ordem","Metamorfose","Ciclo de vida","Polinização","Alimentação","Reprodução"];
    const plant = ["Porte","Folhas","Flores","Frutos","Floração","Usos","Características botânicas"];
    return `<details class="form-section"><summary>Campos específicos</summary><div class="form-grid">
      ${bird.map(label => textarea(`bird_${slug(label)}`, `Aves — ${label}`, item[`bird_${slug(label)}`])).join("")}
      ${insect.map(label => textarea(`insect_${slug(label)}`, `Insetos — ${label}`, item[`insect_${slug(label)}`])).join("")}
      ${plant.map(label => textarea(`plant_${slug(label)}`, `Plantas — ${label}`, item[`plant_${slug(label)}`])).join("")}
    </div></details>`;
  }

  function slug(value) {
    return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  }

  function field(name, label, value = "") {
    return `<div class="form-group"><label for="${name}">${label}</label><input id="${name}" name="${name}" value="${Utils.esc(value)}"></div>`;
  }
  function textarea(name, label, value = "") {
    return `<div class="form-group"><label for="${name}">${label}</label><textarea id="${name}" name="${name}">${Utils.esc(value)}</textarea></div>`;
  }
  function select(name, label, options, value) {
    return `<div class="form-group"><label for="${name}">${label}</label><select id="${name}" name="${name}">
      ${options.map(option => {
        const parts = typeof option === "string" && option.includes("|") ? option.split("|") : [option, option];
        const optionValue = parts[0];
        const optionLabel = parts.slice(1).join("|");
        return `<option value="${Utils.esc(optionValue)}" ${optionValue === value ? "selected" : ""}>${Utils.esc(optionLabel)}</option>`;
      }).join("")}
    </select></div>`;
  }

  function bindSpeciesForm(item, isNew) {
    document.getElementById("species-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      form.forEach((value, name) => item[name] = value);
      item.updatedAt = Utils.today();
      if (isNew) item.code = await nextCode(item.group);
      await AtlasDB.put("species", item);
      await recordHistory(isNew ? "create" : "update", item.id, `Ficha ${item.code || ""} salva`);
      await loadData();
      toast("Ficha salva");
      location.hash = `#species/${item.id}`;
    });
  }

  async function nextCode(group) {
    const prefix = { Aves: "AV", Insetos: "IN", Plantas: "PL" }[group];
    const matching = species.filter(s => s.code?.startsWith(prefix));
    const max = matching.reduce((number, s) => {
      const parsed = Number(s.code?.split("-")[1] || 0);
      return Math.max(number, parsed);
    }, 0);
    return `${prefix}-${String(max + 1).padStart(4, "0")}`;
  }

  async function renderCatalog(mode) {
    setTitle(mode === "completion" ? "Completar fichas" : "Catálogo");
    let shown = [...species];
    if (mode === "completion") {
      shown = shown.filter(s => ["Rascunho de campo","Em complementação","Em revisão"].includes(s.status));
    }
    document.getElementById("app").innerHTML = `
      <div class="page-heading"><h1>${mode === "completion" ? "Completar em casa" : "Catálogo"}</h1>
        <a class="button" href="#new">＋ Novo</a></div>
      <div class="card">
        <div class="toolbar">
          <input id="search-input" type="search" placeholder="Nome, nome científico, família ou código">
          <select id="group-filter"><option value="">Todos os grupos</option><option>Aves</option><option>Insetos</option><option>Plantas</option></select>
          <select id="status-filter"><option value="">Todos os status</option>${statusOptions.map(s => `<option>${s}</option>`).join("")}</select>
        </div>
        <div id="species-results" class="species-grid"></div>
      </div>`;
    const renderResults = () => {
      const term = document.getElementById("search-input").value.toLowerCase();
      const group = document.getElementById("group-filter").value;
      const status = document.getElementById("status-filter").value;
      const filtered = shown.filter(s =>
        (!term || [s.popularName,s.scientificName,s.family,s.code].join(" ").toLowerCase().includes(term)) &&
        (!group || s.group === group) && (!status || s.status === status)
      );
      document.getElementById("species-results").innerHTML = filtered.length
        ? filtered.map(speciesCard).join("")
        : empty("Nenhum registro encontrado.");
    };
    ["search-input","group-filter","status-filter"].forEach(id =>
      document.getElementById(id).addEventListener(id === "search-input" ? "input" : "change", renderResults)
    );
    renderResults();
  }

  function speciesCard(item) {
    const primary = media.find(m => m.speciesId === item.id && m.primary);
    const photo = primary?.blob ? Utils.blobUrl(primary.blob) : "";
    return `<article class="species-card">
      ${photo ? `<img class="species-photo" src="${photo}" alt="${Utils.esc(item.popularName)}">`
        : `<div class="species-photo"></div>`}
      <div class="species-card-body"><span class="tag">${Utils.esc(item.code || "")}</span>
        <h3>${Utils.esc(item.popularName || "Sem nome popular")}</h3>
        <div class="scientific">${Utils.esc(item.scientificName || "Nome científico não informado")}</div>
        <div class="muted" style="margin-top:8px">${Utils.esc(item.group)} · ${Utils.esc(item.status)}</div>
        <div class="species-card-actions">
          <a class="button small" href="#species/${item.id}">Abrir</a>
          <a class="button small secondary" href="#observations/${item.id}">Observações</a>
        </div>
      </div></article>`;
  }

  async function renderSpeciesDetail(id) {
    const item = species.find(s => s.id === id);
    if (!item) return renderCatalog();
    setTitle(item.popularName || item.code);
    const itemMedia = media.filter(m => m.speciesId === id);
    const primary = itemMedia.find(m => m.primary);
    const photo = primary?.blob ? Utils.blobUrl(primary.blob) : "";
    const itemObservations = observations.filter(o => o.speciesId === id)
      .sort((a,b) => (b.date || "").localeCompare(a.date || ""));
    const itemBooks = books.filter(book => (book.speciesIds || []).includes(id));
    document.getElementById("app").innerHTML = `
      <div class="no-print page-heading"><div></div><div style="display:flex;gap:8px">
        <button class="button secondary" id="edit-species">Editar</button>
        <a class="button" href="#print/${id}">Gerar PDF / imprimir</a>
        <button class="button danger" id="delete-species">Excluir</button>
      </div></div>
      <article class="card print-sheet">
        <header class="detail-header">
          ${photo ? `<img src="${photo}" alt="${Utils.esc(item.popularName)}">` : `<div class="species-photo"></div>`}
          <div><span class="tag">${Utils.esc(item.code)}</span><h1>${Utils.esc(item.popularName || "Sem nome popular")}</h1>
            <div class="scientific" style="font-size:20px">${Utils.esc(item.scientificName || "")}</div>
            <p>${Utils.esc(item.group)} · ${Utils.esc(item.family || "Família não informada")}</p>
            <p><strong>Status:</strong> ${Utils.esc(item.status)}</p>
            <p><strong>Identificação:</strong> ${Utils.esc(item.identification || "Não identificada")}</p>
          </div>
        </header>
        ${detailGrid(item)}
        <section><h2>Observações de campo</h2>
          ${itemObservations.length ? itemObservations.map(o => `<div class="list-item"><div class="list-item-main">
            <strong>${Utils.date(o.date)}${o.time ? ` · ${Utils.esc(o.time)}` : ""}</strong><br>
            ${Utils.esc(o.locality || o.municipality || "Local não informado")} · ${Utils.esc(o.state || "")}<br>
            ${Utils.esc(o.notes || "")}</div></div>`).join("") : empty("Nenhuma observação registrada.")}
        </section>
        <section><h2>Mídias</h2>${mediaGallery(itemMedia)}</section>
        <section><h2>Livros</h2>${itemBooks.length
          ? itemBooks.map(book => `<a class="button small secondary" href="#book/${book.id}" style="margin:4px">${Utils.esc(book.title)}</a>`).join("")
          : empty("Esta espécie ainda não foi incluída em um livro.")}</section>
        <section><h2>Referências</h2>${referencesView(references.filter(r => r.entityType === "species" && r.entityId === id))}</section>
      </article>`;
    document.getElementById("edit-species").onclick = () => renderEdit(item);
    document.getElementById("delete-species").onclick = () => confirmDialog(
      `Excluir permanentemente ${item.popularName || item.code}? Isso também remove suas observações e mídias.`,
      async () => {
        await AtlasDB.remove("species", id);
        await Promise.all(observations.filter(o => o.speciesId === id).map(o => AtlasDB.remove("observations", o.id)));
        await Promise.all(media.filter(m => m.speciesId === id).map(m => AtlasDB.remove("media", m.id)));
        await recordHistory("delete", id, "Ficha e registros associados excluídos");
        await loadData();
        toast("Ficha excluída");
        location.hash = "#catalog";
      });
  }

  function detailGrid(item) {
    const fields = [
      ["Características","characteristics"],["Distribuição","distribution"],["Habitat","habitat"],
      ["Alimentação","feeding"],["Reprodução","reproduction"],["Comportamento","behavior"],
      ["Importância ecológica","ecologicalImportance"],["Curiosidades","curiosities"],
      ["Observações pessoais","personalNotes"],["Notas de identificação","identificationNotes"],
      ["Classificação taxonômica","taxonomy"]
    ];
    return `<div class="detail-grid">${fields.map(([label,key]) => item[key]
      ? `<div><dt>${label}</dt><dd>${Utils.esc(item[key])}</dd></div>` : "").join("")}</div>`;
  }

  function mediaGallery(items) {
    if (!items.length) return empty("Nenhuma fotografia ou áudio anexado.");
    return `<div class="media-grid">${items.map(m => m.type?.startsWith("audio/")
      ? `<div class="media-item"><audio controls src="${Utils.blobUrl(m.blob)}"></audio><div>${Utils.esc(m.caption || "Áudio")}</div></div>`
      : `<div class="media-item"><img src="${Utils.blobUrl(m.blob)}" alt="${Utils.esc(m.caption || "")}">
        <div>${Utils.esc(m.caption || "")}</div></div>`).join("")}</div>`;
  }

  function renderEdit(item) {
    setTitle(`Editar ${item.popularName || item.code}`);
    document.getElementById("app").innerHTML = `<div class="page-heading"><h1>Editar ficha</h1></div>${speciesForm(item)}`
      + `<div class="card" style="margin-top:12px"><div class="page-heading"><h2>Mídias</h2></div>
        <div class="form-grid">
          <div class="form-group"><label>Fotografias ou áudio</label><input id="media-files" type="file" accept="image/*,audio/*" multiple capture="environment"></div>
          <div class="form-group"><label>Legenda</label><input id="media-caption"></div>
          <div class="form-group"><label>Tipo de mídia</label><select id="media-category"><option value="fotografia_propria">Fotografia própria</option><option value="desenho_autoral">Desenho autoral</option><option value="ilustracao_referencia">Ilustração de referência</option><option value="audio">Áudio</option></select></div>
          <div class="form-group"><label>Autoria / origem</label><input id="media-credit" placeholder="Autor, origem ou referência"></div>
          <div class="form-group"><label>Localidade</label><input id="media-locality"></div>
          <div class="form-group"><label>Fotografia principal</label><input id="media-primary" type="checkbox"></div>
          <div class="form-group full"><label>Prévia</label><div id="media-edit-preview" class="media-preview"></div></div>
        </div><div class="form-actions"><button class="button" id="add-media" type="button">Anexar arquivos</button></div>
        ${mediaEditorGallery(item.id)}
      </div>
      ${referencesEditor(item.id, "species")}`;
    bindSpeciesForm(item, false);
    document.getElementById("add-media").onclick = () => addMedia(item.id);
    document.getElementById("media-files").addEventListener("change", event => {
      document.getElementById("media-edit-preview").innerHTML = [...event.target.files].map(file => {
        const url = URL.createObjectURL(file);
        return file.type.startsWith("image/")
          ? `<div class="preview-item"><img src="${url}" alt=""></div>`
          : `<div class="preview-item"><audio controls src="${url}"></audio></div>`;
      }).join("");
    });
    bindReferenceEditor(item.id, "species");
    document.querySelectorAll(".delete-media").forEach(button => button.onclick = () => confirmDialog(
      "Excluir esta mídia individualmente? A espécie não será excluída.",
      async () => { await AtlasDB.remove("media", button.dataset.id); await loadData(); toast("Mídia excluída"); location.hash = `#species/${item.id}`; }
    ));
  }

  function mediaEditorGallery(speciesId) {
    const items = media.filter(m => m.speciesId === speciesId);
    if (!items.length) return empty("Nenhuma fotografia ou áudio anexado.");
    return `<div class="media-grid editable-media">${items.map(m => m.type?.startsWith("audio/")
      ? `<div class="media-item"><audio controls src="${Utils.blobUrl(m.blob)}"></audio><div>${Utils.esc(m.caption || "Áudio")}</div><button type="button" class="button small danger delete-media" data-id="${m.id}">Excluir mídia</button></div>`
      : `<div class="media-item"><img src="${Utils.blobUrl(m.blob)}" alt="${Utils.esc(m.caption || "")}"><div>${Utils.esc(m.caption || "")}</div><button type="button" class="button small danger delete-media" data-id="${m.id}">Excluir mídia</button></div>`).join("")}</div>`;
  }

  async function addMedia(speciesId) {
    const input = document.getElementById("media-files");
    if (!input.files.length) return toast("Selecione ao menos um arquivo");
    for (const file of input.files) {
      await AtlasDB.put("media", {
        id: Utils.uid(), speciesId, observationId: null, blob: file,
        type: file.type, name: file.name, caption: document.getElementById("media-caption").value,
        category: document.getElementById("media-category").value,
        credit: document.getElementById("media-credit").value,
        locality: document.getElementById("media-locality").value,
        primary: document.getElementById("media-primary").checked,
        date: Utils.today(), createdAt: new Date().toISOString()
      });
    }
    await loadData();
    toast("Mídias anexadas");
    location.hash = `#species/${speciesId}`;
  }

  function referencesView(items) {
    if (!items.length) return empty("Nenhuma referência cadastrada.");
    return `<div class="reference-list">${items.map(reference => `<article class="reference-item">
      <strong>${Utils.esc(reference.author || "Autor não informado")}</strong>
      ${reference.year ? ` (${Utils.esc(reference.year)})` : ""}
      <div>${Utils.esc(reference.title || "")}</div>
      ${reference.source ? `<div class="muted">${Utils.esc(reference.source)}</div>` : ""}
      ${reference.link ? `<a href="${Utils.esc(reference.link)}" target="_blank" rel="noopener">Abrir fonte</a>` : ""}
    </article>`).join("")}</div>`;
  }

  function referencesEditor(entityId, entityType) {
    const items = references.filter(r => r.entityType === entityType && r.entityId === entityId);
    return `<div class="card" style="margin-top:12px"><div class="page-heading"><h2>Referências bibliográficas</h2></div>
      ${referencesView(items)}
      <form id="reference-form" class="form-grid">
        ${field("reference-author","Autor")}
        ${field("reference-title","Título")}
        ${field("reference-year","Ano")}
        ${field("reference-source","Fonte")}
        ${field("reference-link","Link")}
        <div class="form-actions full"><button class="button" type="submit">Adicionar referência</button></div>
      </form>
      ${items.length ? `<div class="reference-delete-list">${items.map(r => `<button type="button" class="button small danger delete-reference" data-id="${r.id}">Excluir: ${Utils.esc(r.title || r.author || "referência")}</button>`).join("")}</div>` : ""}
    </div>`;
  }

  function bindReferenceEditor(entityId, entityType) {
    const form = document.getElementById("reference-form");
    if (form) form.addEventListener("submit", async event => {
      event.preventEvent?.();
      event.preventDefault();
      const reference = {
        id: Utils.uid(), entityType, entityId,
        author: document.getElementById("reference-author").value,
        title: document.getElementById("reference-title").value,
        year: document.getElementById("reference-year").value,
        source: document.getElementById("reference-source").value,
        link: document.getElementById("reference-link").value,
        createdAt: new Date().toISOString()
      };
      await AtlasDB.put("references", reference);
      await loadData();
      toast("Referência adicionada");
      location.hash = entityType === "species" ? `#species/${entityId}` : `#bookedit/${entityId}`;
    });
    document.querySelectorAll(".delete-reference").forEach(button => button.onclick = () => confirmDialog(
      "Excluir esta referência?", async () => {
        await AtlasDB.remove("references", button.dataset.id);
        await loadData();
        toast("Referência excluída");
        location.hash = entityType === "species" ? `#species/${entityId}` : `#bookedit/${entityId}`;
      }
    ));
  }

  async function renderObservations(id) {
    const item = species.find(s => s.id === id);
    if (!item) return renderCatalog();
    setTitle("Observações");
    const list = observations.filter(o => o.speciesId === id).sort((a,b) => (b.date || "").localeCompare(a.date || ""));
    document.getElementById("app").innerHTML = `
      <div class="page-heading"><h1>Observações — ${Utils.esc(item.popularName || item.code)}</h1>
        <a class="button secondary" href="#species/${id}">Voltar à ficha</a></div>
      <div class="section-grid">
        <div class="card"><h2>Nova observação</h2><form id="observation-form">
          <div class="form-grid">
            ${field("date","Data",Utils.today())}${field("time","Horário")}
            ${field("locality","Localidade")}${field("municipality","Município")}
            ${field("state","Estado")}${field("coordinates","Coordenadas GPS")}
            ${field("quantity","Quantidade")}${field("environment","Ambiente")}
            ${textarea("behavior","Comportamento")}${textarea("weather","Clima")}
            ${textarea("notes","Anotações")}
            ${select("certainty","Grau de certeza",["Não identificada","Provisória","Provável","Confirmada"],"Não identificada")}
            <div class="form-group full"><label for="observation-media">Fotografias ou áudio</label><input id="observation-media" type="file" accept="image/*,audio/*" multiple></div>
            <div class="form-group full"><div id="observation-media-preview" class="media-preview"></div></div>
          </div><div class="form-actions"><button class="button" type="submit">Salvar observação</button></div>
        </form></div>
        <div class="card"><h2>Registros</h2><div class="list">
          ${list.length ? list.map(o => `<div class="list-item"><div class="list-item-main">
            <strong>${Utils.date(o.date)}${o.time ? ` · ${Utils.esc(o.time)}` : ""}</strong><br>
            ${Utils.esc(o.locality || o.municipality || "Local não informado")}<br><span class="tag">${Utils.esc(o.certainty)}</span>
            ${media.filter(m => m.observationId === o.id).map(m => m.type?.startsWith("image/")
              ? `<div class="observation-thumb"><img src="${Utils.blobUrl(m.blob)}" alt=""></div>`
              : "").join("")}
            </div><button class="button small secondary edit-observation" data-id="${o.id}" type="button">Editar</button>
            <button class="button small danger delete-observation" data-id="${o.id}" type="button">Excluir</button>
          </div>`).join("") : empty("Nenhuma observação.")}
        </div></div>
      </div>`;
    let editingObservationId = null;
    document.getElementById("observation-media").addEventListener("change", event => {
      document.getElementById("observation-media-preview").innerHTML = [...event.target.files].map(file => {
        const url = URL.createObjectURL(file);
        return file.type.startsWith("image/")
          ? `<div class="preview-item"><img src="${url}" alt=""></div>`
          : `<div class="preview-item"><audio controls src="${url}"></audio></div>`;
      }).join("");
    });
    document.getElementById("observation-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const existing = observations.find(o => o.id === editingObservationId);
      const observation = existing
        ? { ...existing, speciesId: id, updatedAt: new Date().toISOString() }
        : { id: Utils.uid(), speciesId: id, createdAt: new Date().toISOString() };
      form.forEach((value,name) => observation[name] = value);
      await AtlasDB.put("observations", observation);
      const files = document.getElementById("observation-media").files;
      for (const file of files) await AtlasDB.put("media", {
        id: Utils.uid(), speciesId: id, observationId: observation.id, blob: file,
        type: file.type, name: file.name, date: observation.date, createdAt: new Date().toISOString()
      });
      await recordHistory("observation", id, `Observação de campo registrada em ${observation.date}`);
      await loadData();
      toast("Observação salva");
      route();
    });
    document.querySelectorAll(".delete-observation").forEach(button =>
      button.onclick = () => confirmDialog("Excluir esta observação?", async () => {
        await AtlasDB.remove("observations", button.dataset.id);
        await Promise.all(media.filter(m => m.observationId === button.dataset.id).map(m => AtlasDB.remove("media", m.id)));
        await loadData();
        route();
      })
    );
    document.querySelectorAll(".edit-observation").forEach(button => button.onclick = () => {
      const observation = observations.find(o => o.id === button.dataset.id);
      if (!observation) return;
      editingObservationId = observation.id;
      ["date","time","locality","municipality","state","coordinates","quantity","environment","behavior","weather","notes","certainty"].forEach(name => {
        const control = document.querySelector(`[name="${name}"]`);
        if (control) control.value = observation[name] || "";
      });
      document.querySelector("#observation-form .button[type='submit']").textContent = "Atualizar observação";
      document.querySelector("#observation-form").scrollIntoView({ behavior:"smooth", block:"start" });
    });
  }

  function renderPrint(id) {
    const item = species.find(s => s.id === id);
    if (!item) return renderCatalog();
    setTitle("Visualização A4");
    const primary = media.find(m => m.speciesId === id && m.primary) || media.find(m => m.speciesId === id);
    const photo = primary?.blob ? Utils.blobUrl(primary.blob) : "";
    const itemObservations = observations.filter(o => o.speciesId === id);
    document.getElementById("app").innerHTML = `
      <div class="no-print page-heading"><h1>Visualização da ficha A4</h1>
        <button class="button" id="print-now" type="button">Imprimir / salvar PDF</button></div>
      <article class="card print-sheet">
        <h1>${Utils.esc(item.popularName || "Sem nome popular")}</h1>
        ${photo ? `<img src="${photo}" alt="">` : ""}
        <p class="scientific">${Utils.esc(item.scientificName || "")}</p>
        <p><strong>Código:</strong> ${Utils.esc(item.code)} · <strong>Grupo:</strong> ${Utils.esc(item.group)} · <strong>Família:</strong> ${Utils.esc(item.family || "")}</p>
        ${printSection("Características", item.characteristics)}
        ${printSection("Distribuição", item.distribution)}
        ${printSection("Habitat", item.habitat)}
        ${printSection("Alimentação", item.feeding)}
        ${printSection("Reprodução", item.reproduction)}
        ${printSection("Comportamento", item.behavior)}
        ${printSection("Importância ecológica", item.ecologicalImportance)}
        ${printSection("Curiosidades", item.curiosities)}
        ${printSection("Observações pessoais", item.personalNotes)}
        ${printSection("Identificação", `${item.identification || ""}${item.identificationNotes ? `\n${item.identificationNotes}` : ""}`)}
        ${itemObservations.length ? `<section><h2>Observações de campo</h2>${itemObservations.map(o =>
          `<p><strong>${Utils.date(o.date)}${o.time ? ` · ${Utils.esc(o.time)}` : ""}</strong> — ${Utils.esc(o.locality || o.municipality || "")}. ${Utils.esc(o.notes || "")}</p>`).join("")}</section>` : ""}
      </article>`;
    document.getElementById("print-now").onclick = () => window.print();
  }

  function printSection(title, text) {
    return text ? `<section><h2>${Utils.esc(title)}</h2><p>${Utils.esc(text)}</p></section>` : "";
  }

  function renderBooks() {
    setTitle("Biblioteca Naturalista");
    document.getElementById("app").innerHTML = `
      <div class="page-heading"><div><p class="field-eyebrow">ACERVO NATURALISTA</p><h1>Biblioteca Naturalista</h1></div>
        <button class="button" id="create-book" type="button">＋ Novo livro</button></div>
      ${books.length ? `<div class="book-shelf">${books.map(bookCard).join("")}</div>` : `<div class="card empty-library">${empty("Sua estante está vazia. Crie o primeiro livro.")}</div>`}`;
    document.getElementById("create-book").onclick = createBook;
    document.querySelectorAll(".delete-book").forEach(button => button.onclick = () => confirmDialog(
      "Excluir este livro? As espécies do catálogo não serão apagadas.", async () => {
        await AtlasDB.remove("books", button.dataset.id);
        await loadData();
        toast("Livro excluído");
        route();
      }
    ));
  }

  function bookCard(book) {
    const speciesCount = (book.speciesIds || []).length;
    const cover = book.coverMediaId ? media.find(m => m.id === book.coverMediaId)?.blob : null;
    const coverUrl = cover ? Utils.blobUrl(cover) : "";
    return `<article class="book-card">
      ${coverUrl ? `<img class="book-cover" src="${coverUrl}" alt="">` : `<div class="book-cover book-cover-empty"><span>AN</span></div>`}
      <div class="book-card-body">
        <h2>${Utils.esc(book.title || "Livro sem título")}</h2>
        ${book.subtitle ? `<div class="book-subtitle">${Utils.esc(book.subtitle)}</div>` : ""}
        <div class="muted">${speciesCount} espécie${speciesCount === 1 ? "" : "s"} · Atualizado ${Utils.date((book.updatedAt || book.createdAt || "").slice(0,10))}</div>
        <div class="book-actions">
          <a class="button small" href="#book/${book.id}">Abrir</a>
          <a class="button small secondary" href="#bookedit/${book.id}">Editar</a>
          <button class="button small danger delete-book" type="button" data-id="${book.id}">Excluir</button>
        </div>
      </div>
    </article>`;
  }

  async function createBook() {
    const book = {
      id: Utils.uid(), title:"Novo livro naturalista", subtitle:"", description:"",
      speciesIds:[], chapterOrder:[], coverMediaId:"", createdAt:new Date().toISOString(),
      updatedAt:new Date().toISOString()
    };
    await AtlasDB.put("books", book);
    await loadData();
    location.hash = `#bookedit/${book.id}`;
  }

  function renderBook(id) {
    const book = books.find(b => b.id === id);
    if (!book) return renderBooks();
    setTitle(book.title || "Livro");
    const speciesIds = (book.chapterOrder?.length ? book.chapterOrder : book.speciesIds || []).filter(speciesId => species.find(s => s.id === speciesId));
    const cover = book.coverMediaId ? media.find(m => m.id === book.coverMediaId)?.blob : null;
    const bookRefs = references.filter(r => r.entityType === "book" && r.entityId === id);
    document.getElementById("app").innerHTML = `
      <div class="no-print page-heading"><div></div><div class="book-actions">
        <a class="button secondary" href="#bookedit/${id}">Editar</a>
        <a class="button" href="#bookprint/${id}">Exportar PDF</a>
      </div></div>
      <article class="natural-book">
        <section class="book-page book-cover-page">
          ${cover ? `<img src="${Utils.blobUrl(cover)}" alt="">` : `<div class="book-cover-inscription">Atlas Naturalista</div>`}
          <h1>${Utils.esc(book.title || "")}</h1>
          ${book.subtitle ? `<h2>${Utils.esc(book.subtitle)}</h2>` : ""}
          <p>${Utils.esc(book.description || "")}</p>
        </section>
        <section class="book-page">
          <h2>Sumário</h2>
          ${speciesIds.length ? `<ol class="book-toc">${speciesIds.map((speciesId,index) => {
            const item = species.find(s => s.id === speciesId);
            return `<li><a href="#book-chapter-${speciesId}">${index + 1}. ${Utils.esc(item.popularName || item.scientificName || item.code)}</a></li>`;
          }).join("")}</ol>` : empty("Nenhuma espécie foi adicionada.")}
        </section>
        ${speciesIds.map(speciesId => renderBookChapter(speciesId, book)).join("")}
        <section class="book-page"><h2>Referências bibliográficas</h2>${referencesView(bookRefs)}</section>
      </article>`;
  }

  function renderBookChapter(speciesId, book) {
    const item = species.find(s => s.id === speciesId);
    if (!item) return "";
    const itemMedia = media.filter(m => m.speciesId === speciesId);
    const selectedIds = book.chapterMediaIds?.[speciesId] || [];
    const chapterMedia = selectedIds.length ? itemMedia.filter(m => selectedIds.includes(m.id)) : itemMedia;
    const itemObservations = observations.filter(o => o.speciesId === speciesId);
    const speciesRefs = references.filter(r => r.entityType === "species" && r.entityId === speciesId);
    return `<section class="book-page" id="book-chapter-${speciesId}">
      <p class="chapter-kicker">${Utils.esc(item.group)} · ${Utils.esc(item.code)}</p>
      <h2>${Utils.esc(item.popularName || "Sem nome popular")}</h2>
      ${item.scientificName ? `<p class="scientific">${Utils.esc(item.scientificName)}</p>` : ""}
      ${chapterMedia.filter(m => m.type?.startsWith("image/")).map(m => `<figure><img src="${Utils.blobUrl(m.blob)}" alt=""><figcaption>${Utils.esc(m.caption || m.credit || "")}</figcaption></figure>`).join("")}
      ${printSection("Características", item.characteristics)}
      ${printSection("Habitat", item.habitat)}
      ${printSection("Alimentação", item.feeding)}
      ${printSection("Comportamento", item.behavior)}
      ${printSection("Observações pessoais", item.personalNotes)}
      ${itemObservations.length ? `<h3>Observações de campo</h3>${itemObservations.map(o =>
        `<p><strong>${Utils.date(o.date)}${o.time ? ` · ${Utils.esc(o.time)}` : ""}</strong><br>${Utils.esc(o.notes || o.behavior || "")}</p>`).join("")}` : ""}
      ${chapterMedia.filter(m => m.type?.startsWith("audio/")).length ? `<p><strong>Áudios associados:</strong> ${chapterMedia.filter(m => m.type?.startsWith("audio/")).length}</p>` : ""}
      ${speciesRefs.length ? `<h3>Referências</h3>${referencesView(speciesRefs)}` : ""}
    </section>`;
  }

  function renderBookEditor(id) {
    const book = books.find(b => b.id === id);
    if (!book) return renderBooks();
    setTitle(`Editar ${book.title || "livro"}`);
    const selected = new Set(book.speciesIds || []);
    document.getElementById("app").innerHTML = `
      <div class="page-heading"><h1>Editar livro</h1><div class="book-actions">
        <a class="button secondary" href="#book/${id}">Visualizar</a>
      </div></div>
      <form id="book-editor" class="card">
        <div class="form-grid">
          ${field("book-title","Título",book.title)}
          ${field("book-subtitle","Subtítulo",book.subtitle)}
          ${textarea("book-description","Descrição",book.description)}
          <div class="form-group"><label for="book-cover">Capa</label><select id="book-cover"><option value="">Capa neutra</option>
            ${media.filter(m => m.type?.startsWith("image/")).map(m => `<option value="${m.id}" ${book.coverMediaId === m.id ? "selected" : ""}>${Utils.esc(m.caption || m.name || "Imagem")}</option>`).join("")}
          </select></div>
        </div>
        <h2>Espécies e ordem dos capítulos</h2>
        <div id="book-species-editor" class="book-species-editor">
          ${species.map(item => `<div class="book-species-row" data-species-id="${item.id}">
            <label><input type="checkbox" class="book-species-check" ${selected.has(item.id) ? "checked" : ""}> ${Utils.esc(item.popularName || item.scientificName || item.code)}</label>
            <input type="number" class="book-species-order" min="1" value="${(book.chapterOrder || book.speciesIds || []).indexOf(item.id) >= 0 ? (book.chapterOrder || book.speciesIds).indexOf(item.id) + 1 : ""}" placeholder="Ordem">
          </div>`).join("")}
        </div>
        <div class="form-actions"><button class="button" type="submit">Salvar livro</button></div>
      </form>
      ${referencesEditor(id, "book")}`;
    bindReferenceEditor(id, "book");
    document.getElementById("book-editor").addEventListener("submit", async event => {
      event.preventDefault();
      const chapterRows = [...document.querySelectorAll(".book-species-row")];
      const ordered = chapterRows
        .filter(row => row.querySelector(".book-species-check").checked)
        .map(row => ({
          id: row.dataset.speciesId,
          order: Number(row.querySelector(".book-species-order").value) || 999
        }))
        .sort((a,b) => a.order - b.order);
      const speciesIds = ordered.map(entry => entry.id);
      await AtlasDB.put("books", {
        ...book,
        title: document.getElementById("book-title").value,
        subtitle: document.getElementById("book-subtitle").value,
        description: document.getElementById("book-description").value,
        coverMediaId: document.getElementById("book-cover").value,
        speciesIds,
        chapterOrder: speciesIds,
        updatedAt: new Date().toISOString()
      });
      await loadData();
      toast("Livro atualizado");
      location.hash = `#book/${id}`;
    });
  }

  function renderBookPrint(id) {
    renderBook(id);
    setTimeout(() => window.print(), 300);
  }

  function renderBackup() {
    setTitle("Configurações");
    document.getElementById("app").innerHTML = `
      <div class="page-heading"><div><p class="field-eyebrow">FERRAMENTAS</p><h1>Configurações e backup</h1></div></div>
      <div class="section-grid">
        <div class="card"><h2>Exportar todos os dados</h2>
          <p>Inclui espécies, observações, referências, volumes, mídias e fotografias.</p>
          <button class="button" id="export-backup" type="button">Baixar backup completo</button>
        </div>
        <div class="card"><h2>Restaurar backup</h2>
          <p>O arquivo atual será validado antes da restauração.</p>
          <input id="backup-file" type="file" accept="application/json,.json">
          <div class="form-actions"><button class="button secondary" id="import-backup" type="button">Importar</button></div>
        </div>
      </div>
      <div class="card" style="margin-top:16px"><h2>Exportação CSV</h2>
        <button class="button secondary" id="export-csv" type="button">Baixar catálogo em CSV</button></div>`;
    document.getElementById("export-backup").onclick = exportBackup;
    document.getElementById("import-backup").onclick = importBackup;
    document.getElementById("export-csv").onclick = exportCsv;
  }

  async function exportBackup() {
    const backupMedia = await Promise.all(media.map(async m => ({
      ...m, blob: m.blob ? {
        base64: await Utils.blobToBase64(m.blob),
        type: m.blob.type || m.type
      } : null
    })));
    const payload = {
      application: "Atlas Natural", version: 1, exportedAt: new Date().toISOString(),
      species, observations, media: backupMedia, references, books
    };
    Utils.download(`atlas-natural-${Utils.today()}.json`, JSON.stringify(payload, null, 2));
    toast("Backup completo exportado");
  }

  function importBackup() {
    const input = document.getElementById("backup-file");
    if (!input.files.length) return toast("Selecione um arquivo de backup");
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const payload = JSON.parse(reader.result);
        if (payload.application !== "Atlas Natural" || payload.version !== 1) throw new Error("Formato incompatível");
        for (const key of ["species","observations","media","references","books"]) {
          if (!Array.isArray(payload[key])) throw new Error(`Dados inválidos: ${key}`);
        }
        confirmDialog("Substituir todos os dados atuais pelos dados deste backup?", async () => {
          const restoredMedia = payload.media.map(m => ({
            ...m,
            blob: m.blob?.base64 ? Utils.base64ToBlob(m.blob.base64, m.blob.type) : null
          }));
          await Promise.all([
            AtlasDB.clearAndReplace("species", payload.species),
            AtlasDB.clearAndReplace("observations", payload.observations),
            AtlasDB.clearAndReplace("media", restoredMedia),
            AtlasDB.clearAndReplace("references", payload.references),
            AtlasDB.clearAndReplace("books", payload.books)
          ]);
          await loadData();
          toast("Backup restaurado");
          location.hash = "#dashboard";
        });
      } catch (error) {
        toast(`Erro no backup: ${error.message}`);
      }
    };
    reader.readAsText(input.files[0]);
  }

  function exportCsv() {
    const columns = ["code","popularName","scientificName","family","group","status","identification","createdAt","updatedAt"];
    const escape = value => `"${String(value ?? "").replaceAll('"','""')}"`;
    const lines = [columns.join(","), ...species.map(s => columns.map(c => escape(s[c])).join(","))];
    Utils.download(`catalogo-atlas-${Utils.today()}.csv`, lines.join("\n"), "text/csv;charset=utf-8");
  }

  return { init };
})();

document.addEventListener("DOMContentLoaded", () => Atlas.init());
