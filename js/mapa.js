/** Mapa de Viçosa: postes, limite do IBGE, busca de ruas e filtros. */
import { buscarPoste, estado } from "./estado.js";
import { $, esc, nomeStatus } from "./formato.js";

// Avisos para quem usa o mapa, definidos em iniciarMapa().
let aoSelecionarPoste = () => {};
let aoFiltrar = () => {};

const streetNames = [
  "Avenida Peter Henry Rolfs",
  "Avenida Santa Rita",
  "Avenida Bueno Brandão",
  "Rua dos Passos",
  "Rua Arthur Bernardes",
  "Rua Gomes Barbosa",
  "Rua dos Estudantes",
  "Rua Padre Serafim",
  "Praça Silviano Brandão",
  "Praça do Rosário",
  "Rua Floriano Peixoto",
  "Rua Benjamim Araújo",
  "Rua Dona Gertrudes",
  "Rua Afonso Pena",
  "Rua Santana",
  "Rua Doutor Brito",
  "Rua Álvaro Gouveia",
  "Rua Senador Vaz de Melo",
  "Rua Virgilio Val",
  "Rua Feijó Bhering",
  "Rua Cesar Santana",
  "Rua Presidente Tancredo Neves",
  "Rua Prefeito João Francisco",
  "Rua Benedito Valadares",
  "Rua José da Cruz Reis",
  "Rua São José",
];

let locatedStreetLayer = null;
let mapStatusFilter = "todos";
function matchesMapPost(p, id) {
  if (id === "dashMap") return true;
  const q = $("searchPost").value.trim().toLocaleLowerCase("pt-BR");
  return (
    (mapStatusFilter === "todos" || p.status === mapStatusFilter) &&
    (!q || `${p.id} ${p.endereco}`.toLocaleLowerCase("pt-BR").includes(q))
  );
}
function updateMapFilterUi() {
  document.querySelectorAll("[data-map-filter]").forEach((b) => {
    b.classList.toggle("active", b.dataset.mapFilter === mapStatusFilter);
    b.setAttribute(
      "aria-pressed",
      String(b.dataset.mapFilter === mapStatusFilter),
    );
  });
  const qty = estado.postes.filter((p) => matchesMapPost(p, "mainMap")).length;
  if ($("mapVisibleCount"))
    $("mapVisibleCount").textContent =
      qty +
      " poste" +
      (qty === 1 ? "" : "s") +
      " " +
      (qty === 1 ? "vis\u00edvel" : "vis\u00edveis") +
      " - posicoes aproximadas";
  if ($("mapCountAll")) $("mapCountAll").textContent = estado.postes.length;
  if ($("filterPost")) $("filterPost").value = mapStatusFilter;
}
/* ========================================================================
 MAPAS — LEAFLET + CARTO
 As coordenadas dos postes são SIMULADAS; não são cadastro municipal.
 O Leaflet usa [latitude, longitude], o que simplifica a visualização.
 A única dependência cartográfica aqui é o CSS/JS Leaflet via CDN.
 ======================================================================== */
const VICOSA_CENTER = [-20.7546, -42.8825];
const mapHandles = {};
let mapTheme = "dark";
const MAP_TIMEOUT_MS = 8500;
const CARTO_TILE_URLS = {
  dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=cb1_58lc_1_6e315feb2e31f66115d55954",
  light: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_58lc_1_6e315feb2e31f66115d55954",
};
const CARTO_ATTRIBUTION = "© OpenStreetMap contributors © CARTO";

/* ==================== LIMITE MUNICIPAL DO IBGE ====================
 API pública de malhas geográficas, município de Viçosa/MG (3171303).
 GeoJSON é um polígono de DIVISA MUNICIPAL; não contém ruas nem substitui
 os tiles CARTO. A consulta ocorre uma única vez e serve aos dois mapas.
 Se o serviço falhar, o usuário recebe informação sem perder os postes.
 Fonte: IBGE, API v3 Malhas Geográficas.
 ================================================================ */
const IBGE_MALHA_URL =
  "https://servicodados.ibge.gov.br/api/v3/malhas/municipios/3171303?formato=application%2Fvnd.geo%2Bjson";
let ibgeGeoJSON = null,
  ibgeLoading = null;
let ibgeVisible = true;
function ibgeMessage(id, text) {
  const status = mapHandles[id]?.ibgeStatus;
  if (status) status.textContent = text;
}
function ibgeControl(id) {
  const state = mapHandles[id];
  const ctrl = L.control({ position: "topright" });
  ctrl.onAdd = function () {
    const root = L.DomUtil.create("div", "squad-ibge-control");
    root.setAttribute("role", "group");
    root.setAttribute("aria-label", "Limite municipal do IBGE");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.textContent = "◈ Limite municipal IBGE";
    toggle.setAttribute(
      "aria-label",
      "Mostrar ou ocultar limite do município de Viçosa",
    );
    const view = document.createElement("button");
    view.type = "button";
    view.textContent = "⌖ Ver limite inteiro";
    view.setAttribute("aria-label", "Enquadrar todo o limite municipal");
    const status = document.createElement("span");
    status.className = "squad-ibge-state";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    root.append(toggle, view, status);
    L.DomEvent.disableClickPropagation(root);
    L.DomEvent.disableScrollPropagation(root);
    toggle.addEventListener("click", () => {
      ibgeVisible = !ibgeVisible;
      Object.keys(mapHandles).forEach((mapId) => {
        const s = mapHandles[mapId];
        if (!s?.ibgeLayer) return;
        if (ibgeVisible) {
          s.ibgeLayer.addTo(s.instance);
        } else s.instance.removeLayer(s.ibgeLayer);
      });
      toggle.textContent = ibgeVisible
        ? "◈ Ocultar limite IBGE"
        : "◈ Exibir limite IBGE";
      if (ibgeVisible && !ibgeGeoJSON) loadIbgeBoundary(true);
    });
    view.addEventListener("click", () => {
      if (!ibgeGeoJSON) {
        loadIbgeBoundary(true);
        return;
      }
      const layer = state.ibgeLayer;
      if (layer?.getBounds()?.isValid()) {
        // Município é maior que o centro urbano: zoom mínimo temporariamente
        // reduzido para permitir o enquadramento total do limite.
        state.instance.setMinZoom(9);
        state.instance.fitBounds(layer.getBounds(), {
          padding: [22, 22],
          maxZoom: 14,
          animate: true,
        });
      }
    });
    state.ibgeStatus = status;
    ibgeMessage(
      id,
      ibgeGeoJSON ? "Limite carregado." : "Consultando limite oficial…",
    );
    return root;
  };
  ctrl.addTo(state.instance);
  state.ibgeControl = ctrl;
}
function addIbgeLayer(id) {
  const state = mapHandles[id];
  if (!state || !ibgeGeoJSON || !window.L) return;
  if (state.ibgeLayer) {
    state.instance.removeLayer(state.ibgeLayer);
  }
  state.ibgeLayer = L.geoJSON(ibgeGeoJSON, {
    style: {
      color: "#38bdf8",
      weight: 3,
      opacity: 0.95,
      fillColor: "#38bdf8",
      fillOpacity: 0.05,
    },
    interactive: true,
  }).bindPopup(
    "<strong>Viçosa — MG</strong><br>Limite municipal: IBGE 3171303<br><small>Malha oficial; os postes são demonstrativos.</small>",
  );
  if (ibgeVisible) state.ibgeLayer.addTo(state.instance);
  ibgeMessage(id, "Limite do IBGE carregado.");
}
async function loadIbgeBoundary(force = false) {
  if (ibgeGeoJSON && !force) {
    Object.keys(mapHandles).forEach(addIbgeLayer);
    return;
  }
  if (ibgeLoading) return ibgeLoading;
  Object.keys(mapHandles).forEach((id) =>
    ibgeMessage(id, "Consultando limite oficial…"),
  );
  ibgeLoading = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    try {
      const resp = await fetch(IBGE_MALHA_URL, {
        headers: { Accept: "application/vnd.geo+json, application/json" },
        signal: controller.signal,
      });
      if (!resp.ok) throw Error("HTTP " + resp.status);
      const shape = await resp.json();
      if (
        !shape ||
        !["Feature", "FeatureCollection", "Polygon", "MultiPolygon"].includes(
          shape.type,
        )
      )
        throw Error("Resposta não é GeoJSON de município");
      ibgeGeoJSON = shape;
      Object.keys(mapHandles).forEach(addIbgeLayer);
    } catch (e) {
      console.warn("Não foi possível carregar limite municipal do IBGE:", e);
      Object.keys(mapHandles).forEach((id) =>
        ibgeMessage(
          id,
          "IBGE indisponível. Clique em “Ver limite inteiro” para tentar novamente.",
        ),
      );
    } finally {
      clearTimeout(timer);
      ibgeLoading = null;
    }
  })();
  return ibgeLoading;
}

function markerPosition(p) {
  return [p.latitude, p.longitude];
}
function mapMessage(id, text, withButton = true) {
  const host = $(id);
  if (!host) return;
  let box = host.querySelector(".map-failure-note");
  if (!box) {
    box = document.createElement("div");
    box.className = "map-failure-note squad-map-notice";
    host.append(box);
  }
  box.replaceChildren(document.createTextNode(text + " "));
  if (withButton) {
    const b = document.createElement("button");
    b.className = "btn small";
    b.type = "button";
    b.textContent = "Tentar novamente";
    b.setAttribute("aria-label", "Recarregar mapa de Viçosa");
    b.addEventListener("click", () => retryMap(id));
    box.append(b);
  }
}
function clearMapNotice(id) {
  $(id)?.querySelector(".map-failure-note")?.remove();
}
/* Checa se tiles cartográficos chegaram. Uma mensagem amigável não bloqueia
 marcadores, zoom ou arraste quando o provedor de mapas estiver indisponível. */
function startMapTimeout(id) {
  const state = mapHandles[id];
  if (!state) return;
  clearTimeout(state.timer);
  state.timer = setTimeout(() => {
    if (!state.tilesSeen) {
      mapMessage(
        id,
        "O fundo com as ruas não carregou (CARTO). Os postes e o limite municipal do IBGE, quando disponível, continuam interativos.",
      );
      if (id === "mainMap")
        $("streetStatus").textContent =
          "Não foi possível carregar as ruas do CARTO. Os postes são demonstrativos.";
    }
  }, MAP_TIMEOUT_MS);
}
function createCARTOLayer(id) {
  const state = mapHandles[id];
  if (!state) return;
  if (state.layer) state.instance.removeLayer(state.layer);
  state.tilesSeen = false;
  const layer = L.tileLayer(CARTO_TILE_URLS[mapTheme], {
    attribution: CARTO_ATTRIBUTION,
    subdomains: "abcd",
    minZoom: 9,
    maxZoom: 19,
    maxNativeZoom: 19,
    detectRetina: false,
    crossOrigin: true,
  });
  state.layer = layer;
  layer.on("tileload", () => {
    if (!state.tilesSeen) {
      state.tilesSeen = true;
      clearTimeout(state.timer);
      clearMapNotice(id);
      if (id === "mainMap")
        $("streetStatus").textContent =
          "Mapa interativo de Viçosa • ruas carregadas pelo CARTO.";
    }
  });
  layer.on("tileerror", () => {
    state.tileErrors = (state.tileErrors || 0) + 1;
  });
  layer.addTo(state.instance);
  startMapTimeout(id);
}
function retryMap(id) {
  const state = mapHandles[id];
  if (!state) {
    map(id);
    return;
  }
  clearMapNotice(id);
  state.tileErrors = 0;
  createCARTOLayer(id);
}
function map(id) {
  const host = $(id);
  if (!host) return;
  if (!window.L) {
    mapMessage(
      id,
      "A biblioteca Leaflet não carregou. Verifique a conexão com a internet.",
    );
    return;
  }
  if (mapHandles[id]) {
    drawMapMarkers(id);
    setTimeout(() => mapHandles[id].instance.invalidateSize(), 100);
    return;
  }
  try {
    const instance = L.map(id, {
      center: VICOSA_CENTER,
      zoom: 15,
      minZoom: 13,
      maxZoom: 19,
      zoomControl: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      dragging: true,
      touchZoom: true,
      boxZoom: true,
      keyboard: true,
      zoomAnimation: true,
      attributionControl: true,
    });
    const state = {
      instance,
      markers: L.layerGroup().addTo(instance),
      layer: null,
      timer: null,
      tilesSeen: false,
      tileErrors: 0,
    };
    mapHandles[id] = state;
    createCARTOLayer(id);
    ibgeControl(id);
    loadIbgeBoundary();
    instance.on("zoomend", () => drawMapMarkers(id));
    instance.on("moveend", () => {
      if (instance.getZoom() < 17) drawMapMarkers(id);
    });
    drawMapMarkers(id);
    setTimeout(() => instance.invalidateSize(), 160);
  } catch (err) {
    console.warn("Falha ao iniciar mapa Leaflet:", err);
    mapMessage(id, "Não foi possível iniciar o mapa interativo.");
  }
}
/* Ícone interativo colorido, incluindo pulso vermelho em postes com falha. */
function postIcon(p) {
  const cls = p.status;
  return L.divIcon({
    className: "squad-leaflet-icon",
    html: `<span class="squad-post-dot ${cls}"></span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -16],
  });
}
function clusterIcon(n) {
  return L.divIcon({
    className: "squad-leaflet-cluster",
    html: `<span class="squad-cluster-bubble">${n}</span>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  });
}
function drawMapMarkers(id) {
  const state = mapHandles[id];
  if (!state) return;
  state.markers.clearLayers();
  const postsVisible = estado.postes.filter(
    (p) => matchesMapPost(p, id),
  );
  if (id === "mainMap") updateMapFilterUi();
  const zoom = state.instance.getZoom(),
    groups = [];
  postsVisible.forEach((p) => {
    const pos = markerPosition(p);
    const screen = state.instance.project(pos, zoom);
    const group =
      zoom < 17
        ? groups.find((g) => Math.hypot(g.x - screen.x, g.y - screen.y) < 43)
        : null;
    if (group) {
      group.posts.push(p);
    } else groups.push({ x: screen.x, y: screen.y, posts: [p] });
  });
  groups.forEach((group) => {
    if (group.posts.length > 1) {
      const p = group.posts[0];
      L.marker(markerPosition(p), {
        icon: clusterIcon(group.posts.length),
        keyboard: true,
        alt: `Grupo de ${group.posts.length} postes`,
      })
        .on("click", () =>
          state.instance.flyTo(markerPosition(p), Math.min(19, zoom + 2), {
            duration: 0.65,
          }),
        )
        .addTo(state.markers);
      return;
    }
    const p = group.posts[0];
    const marker = L.marker(markerPosition(p), {
      icon: postIcon(p),
      keyboard: true,
      alt: `Poste ${p.id} ${p.endereco}`,
    });
    const popup = document.createElement("div");
    popup.className = "squad-gl-popup";
    const title = document.createElement("strong");
    title.textContent = "Poste #" + p.id;
    const address = document.createElement("p");
    address.textContent = p.endereco;
    const description = document.createElement("p");
    description.textContent = `Status: ${nomeStatus(p.status)} · ${p.problema || "Sem ocorrência"}`;
    const note = document.createElement("small");
    note.textContent = "Coordenada aproximada para demonstração acadêmica.";
    const view = document.createElement("button");
    view.type = "button";
    view.className = "btn small";
    view.textContent = "Ver detalhes";
    view.addEventListener("click", () => {
      aoSelecionarPoste(p.id, true);
    });
    popup.append(
      title,
      address,
      description,
      note,
      document.createElement("br"),
      view,
    );
    marker.bindPopup(popup, { maxWidth: 300 });
    marker.on("click", () => {
      aoSelecionarPoste(p.id, id === "dashMap");
    });
    marker.addTo(state.markers);
  });
}
function setMapStyle(theme) {
  mapTheme = theme === "light" ? "light" : "dark";
  for (const id of Object.keys(mapHandles)) {
    clearMapNotice(id);
    createCARTOLayer(id);
  }
}
/* Datalist e botões de acesso rápido para logradouros de Viçosa. */
function initStreetUi() {
  $("vicosaStreets").innerHTML = streetNames
    .map((s) => `<option value="${esc(s)}"></option>`)
    .join("");
  $("streetChips").innerHTML = streetNames
    .slice(0, 7)
    .map(
      (s) =>
        `<button type="button" class="street-chip" data-street="${esc(s)}">${esc(s)}</button>`,
    )
    .join("");
}
/* A pesquisa prioriza ruas associadas aos postes da demo.
 Para demais ruas, consulta o Nominatim somente ao clicar em Localizar. */
async function locateStreet() {
  const typed = $("streetSearch").value.trim();
  if (!typed) {
    $("streetStatus").textContent = "Digite ou selecione uma rua.";
    return;
  }
  const localPost = estado.postes.find(
    (p) =>
      p.endereco.toLocaleLowerCase("pt-BR") ===
      typed.toLocaleLowerCase("pt-BR"),
  );
  if (localPost && mapHandles.mainMap) {
    flyMapToPost(localPost.id, 17);
    $("streetStatus").textContent =
      "Rua localizada pelo poste demonstrativo #" +
      localPost.id +
      " (posição aproximada).";
    return;
  }
  if (!mapHandles.mainMap) {
    $("streetStatus").textContent = "Mapa indisponível. Confira sua conexão.";
    return;
  }
  const btn = $("streetLocate");
  btn.disabled = true;
  $("streetStatus").textContent = "Pesquisando rua em Viçosa…";
  try {
    const q = encodeURIComponent(typed + ", Viçosa, Minas Gerais, Brasil");
    const response = await fetch(
      "https://nominatim.openstreetmap.org/search?format=json&limit=5&q=" + q,
      { headers: { Accept: "application/json" } },
    );
    if (!response.ok) throw Error("Geocodificador indisponível");
    const results = await response.json();
    const found = results.find(
      (x) =>
        x.display_name.toLowerCase().includes("viçosa") &&
        x.display_name.toLowerCase().includes("minas gerais"),
    );
    if (!found) {
      $("streetStatus").textContent =
        "Rua não localizada. Confira o nome completo.";
      return;
    }
    const lat = Number(found.lat),
      lng = Number(found.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng))
      throw Error("Coordenadas inválidas");
    const instance = mapHandles.mainMap.instance;
    instance.flyTo([lat, lng], 17, { duration: 0.65 });
    if (locatedStreetLayer) locatedStreetLayer.remove();
    locatedStreetLayer = L.marker([lat, lng])
      .bindPopup(typed + " · Resultado cartográfico aproximado")
      .addTo(instance);
    locatedStreetLayer.openPopup();
    $("streetStatus").textContent =
      "Localizado: " + typed + " • OpenStreetMap";
  } catch (err) {
    console.warn("Busca de ruas:", err);
    $("streetStatus").textContent =
      "A busca externa falhou. Experimente as ruas rápidas.";
  } finally {
    btn.disabled = false;
  }
}
function centerCity() {
  if (mapHandles.mainMap) {
    mapHandles.mainMap.instance.flyTo(VICOSA_CENTER, 15, { duration: 0.65 });
    $("streetStatus").textContent = "Mapa centralizado em Viçosa — MG.";
  } else
    $("streetStatus").textContent = "Mapa não carregado. Tente novamente.";
}
function flyMapToPost(id, zoom = 18) {
  const poste = buscarPoste(id),
    state = mapHandles.mainMap;
  if (!poste || !state) return;
  state.instance.flyTo(markerPosition(poste), zoom, { duration: 0.65 });
  aoSelecionarPoste(id, false);
}
export function refreshMapSize() {
  setTimeout(() => {
    Object.values(mapHandles).forEach((s) => s.instance.invalidateSize());
  }, 180);
}

export function desenharMapas() {
  map("dashMap");
  map("mainMap");
}

/** Limpa os filtros e centraliza o mapa principal no poste. */
export function localizarPoste(id) {
  definirFiltro("todos", "");
  if (mapHandles.mainMap) flyMapToPost(id, 18);
  else $("streetStatus").textContent = "Mapa ainda não carregado.";
}

let encerrarEscolha = () => {};
/** Espera um clique no mapa principal. Devolve null se a pessoa cancelar. */
export function escolherPosicao() {
  cancelarEscolha();
  const mapa = mapHandles.mainMap?.instance;
  if (!mapa) return Promise.resolve(null);
  const area = mapa.getContainer();
  area.classList.add("escolhendo-posicao");
  area.scrollIntoView({ block: "center", behavior: "smooth" });
  return new Promise((pronto) => {
    const aoClicar = ({ latlng }) =>
      encerrarEscolha({ latitude: Number(latlng.lat.toFixed(6)), longitude: Number(latlng.lng.toFixed(6)) });
    const aoTeclar = (evento) => evento.key === "Escape" && cancelarEscolha();
    encerrarEscolha = (posicao) => {
      encerrarEscolha = () => {};
      area.classList.remove("escolhendo-posicao");
      mapa.off("click", aoClicar);
      document.removeEventListener("keydown", aoTeclar);
      pronto(posicao);
    };
    mapa.on("click", aoClicar);
    document.addEventListener("keydown", aoTeclar);
  });
}
export const cancelarEscolha = () => encerrarEscolha(null);

function definirFiltro(status, busca = $("searchPost").value) {
  mapStatusFilter = status;
  $("searchPost").value = busca;
  updateMapFilterUi();
  drawMapMarkers("mainMap");
  aoFiltrar();
}

function iniciarTelaCheia() {
  let expandedMap = false;
  const closeFullscreen = () => {
    expandedMap = false;
    $("mainMap").classList.remove("map-expanded");
    $("mapFullscreen").textContent = "⛶ Ampliar mapa";
    const close = $("mapFullscreenClose");
    if (close) close.remove();
    refreshMapSize();
  };
  $("mapFullscreen").addEventListener("click", () => {
    if (expandedMap) {
      closeFullscreen();
      return;
    }
    expandedMap = true;
    $("mainMap").classList.add("map-expanded");
    $("mapFullscreen").textContent = "⤢ Fechar tela cheia";
    const b = document.createElement("button");
    b.id = "mapFullscreenClose";
    b.className = "map-fullscreen-close";
    b.textContent = "✕ Fechar mapa";
    b.addEventListener("click", closeFullscreen);
    document.body.appendChild(b);
    refreshMapSize();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && expandedMap) closeFullscreen();
  });
}

export function iniciarMapa(avisos) {
  ({ aoSelecionarPoste, aoFiltrar } = avisos);
  initStreetUi();
  iniciarTelaCheia();

  $("streetLocate").addEventListener("click", locateStreet);
  $("streetSearch").addEventListener("keydown", (e) => {
    if (e.key === "Enter") locateStreet();
  });
  $("streetChips").addEventListener("click", (e) => {
    const rua = e.target.closest("[data-street]")?.dataset.street;
    if (!rua) return;
    $("streetSearch").value = rua;
    locateStreet();
  });
  $("centerVicosa").addEventListener("click", centerCity);
  $("mapThemeToggle").addEventListener("click", () => {
    setMapStyle(mapTheme === "dark" ? "light" : "dark");
    $("mapThemeToggle").textContent =
      mapTheme === "dark" ? "☀ Mapa claro" : "☾ Mapa escuro";
  });

  document
    .querySelectorAll("[data-map-filter]")
    .forEach((b) => b.addEventListener("click", () => definirFiltro(b.dataset.mapFilter)));
  $("filterPost").addEventListener("change", (e) => definirFiltro(e.target.value));
  $("searchPost").addEventListener("input", () => definirFiltro(mapStatusFilter));
  $("resetMapFilter").addEventListener("click", () => definirFiltro("todos", ""));
}
