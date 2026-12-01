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
    document.getElementById("field-mode").addEventListener("click", () => {
      document.body.classList.toggle("field-mode");
      toast(document.body.classList.contains("field-mode") ? "Modo de campo ativo" : "Modo normal ativo");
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
    const routes = {
      dashboard: renderDashboard,
      new: renderNew,
      catalog: renderCatalog,
      completion: () => renderCatalog("completion"),
      species: renderSpeciesDetail,
      observations: renderObservations,
      print: renderPrint,
      books: renderBooks,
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
      ${options.map(option => `<option ${option === value ? "selected" : ""}>${Utils.esc(option)}</option>`).join("")}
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
          <div class="form-group"><label>Localidade</label><input id="media-locality"></div>
          <div class="form-group"><label>Fotografia principal</label><input id="media-primary" type="checkbox"></div>
        </div><div class="form-actions"><button class="button" id="add-media" type="button">Anexar arquivos</button></div>
        ${mediaGallery(media.filter(m => m.speciesId === item.id))}
      </div>`;
    bindSpeciesForm(item, false);
    document.getElementById("add-media").onclick = () => addMedia(item.id);
  }

  async function addMedia(speciesId) {
    const input = document.getElementById("media-files");
    if (!input.files.length) return toast("Selecione ao menos um arquivo");
    for (const file of input.files) {
      await AtlasDB.put("media", {
        id: Utils.uid(), speciesId, observationId: null, blob: file,
        type: file.type, name: file.name, caption: document.getElementById("media-caption").value,
        locality: document.getElementById("media-locality").value,
        primary: document.getElementById("media-primary").checked,
        date: Utils.today(), createdAt: new Date().toISOString()
      });
    }
    await loadData();
    toast("Mídias anexadas");
    location.hash = `#species/${speciesId}`;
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
          </div><div class="form-actions"><button class="button" type="submit">Salvar observação</button></div>
        </form></div>
        <div class="card"><h2>Registros</h2><div class="list">
          ${list.length ? list.map(o => `<div class="list-item"><div class="list-item-main">
            <strong>${Utils.date(o.date)}${o.time ? ` · ${Utils.esc(o.time)}` : ""}</strong><br>
            ${Utils.esc(o.locality || o.municipality || "Local não informado")}<br><span class="tag">${Utils.esc(o.certainty)}</span>
            </div><button class="button small danger delete-observation" data-id="${o.id}" type="button">Excluir</button>
          </div>`).join("") : empty("Nenhuma observação.")}
        </div></div>
      </div>`;
    document.getElementById("observation-form").addEventListener("submit", async event => {
      event.preventEvent?.();
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const observation = { id: Utils.uid(), speciesId: id, createdAt: new Date().toISOString() };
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
    setTitle("Livros");
    document.getElementById("app").innerHTML = `
      <div class="page-heading"><h1>Volumes</h1></div>
      <div class="section-grid">
        <div class="card"><h2>Novo volume</h2><form id="book-form" class="form-grid">
          ${field("title","Título")}
          ${field("volume","Número do volume")}
          ${textarea("description","Descrição")}
          <div class="form-actions full"><button class="button" type="submit">Criar volume</button></div>
        </form></div>
        <div class="card"><h2>Volumes existentes</h2><div class="list">
          ${books.length ? books.map(b => `<div class="list-item"><div class="list-item-main">
            <strong>${Utils.esc(b.title)}</strong><br><span class="muted">Volume ${Utils.esc(b.volume || "—")}</span>
          </div><button class="button small danger delete-book" data-id="${b.id}">Excluir</button></div>`).join("") : empty("Nenhum volume criado.")}
        </div></div>
      </div>`;
    document.getElementById("book-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const book = { id: Utils.uid(), speciesIds: [], createdAt: new Date().toISOString() };
      form.forEach((value,name) => book[name] = value);
      await AtlasDB.put("books", book);
      await loadData();
      toast("Volume criado");
      route();
    });
    document.querySelectorAll(".delete-book").forEach(button => button.onclick = () => confirmDialog(
      "Excluir este volume?", async () => { await AtlasDB.remove("books", button.dataset.id); await loadData(); route(); }
    ));
  }

  function renderBackup() {
    setTitle("Backup");
    document.getElementById("app").innerHTML = `
      <div class="page-heading"><h1>Backup e restauração</h1></div>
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
