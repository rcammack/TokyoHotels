/* global L, jsyaml, TOKYO */
"use strict";

(function () {
  const status = document.getElementById("status");
  const mapStatus = document.getElementById("map-status");
  const cards = new Map();
  const pins = new Map();
  const areaLabels = [];
  const pendingLookups = new Map();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const areaIcons = {
    shopping: { label: "Shopping", paths: ["M6 7h12l1 14H5L6 7Z", "M9 8V6a3 3 0 0 1 6 0v2"] },
    museum: { label: "Museums", paths: ["M3 9l9-5 9 5H3Z", "M6 12v5m4-5v5m4-5v5m4-5v5M4 18h16M3 21h18"] },
    playground: { label: "Kids' play", paths: ["M3 8l5-5 5 5H3Z", "M4 8v13m5-13v13m-5-9h5m-5 4h5", "M11 8v4l9 8h-5l-6-6M3 21h7"] },
    temple: { label: "Temples", paths: ["M12 3v2M5 9l7-4 7 4M3 10h18", "M6 10v4m12-4v4M3 15l9-3 9 3M2 16h20", "M6 16v5m12-5v5M4 21h16m-10 0v-4h4v4"] }
  };
  let map;
  let lastLookup = 0;
  let lookupQueue = Promise.resolve();

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function createAreaIcon(kind) {
    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    svg.setAttribute("class", "area-icon");
    svg.setAttribute("data-icon", kind);
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.7");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    areaIcons[kind].paths.forEach(function (drawing) {
      const path = document.createElementNS(namespace, "path");
      path.setAttribute("d", drawing);
      svg.appendChild(path);
    });
    return svg;
  }

  function reportMap(message) {
    mapStatus.textContent = message;
    mapStatus.hidden = !message;
  }

  function validCoordinates(point) {
    return point && Number.isFinite(point.lat) && Number.isFinite(point.lng) &&
      point.lat >= -90 && point.lat <= 90 && point.lng >= -180 && point.lng <= 180;
  }

  function safeLink(value) {
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) ? url.href : null;
    } catch (error) {
      return null;
    }
  }

  function externalLink(url, label, className) {
    const link = element("a", className, label + " \u2197");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }

  function validateStays(data) {
    if (!data || !Array.isArray(data.stays)) throw new Error('Expected a "stays" list.');
    const ids = new Set();
    return data.stays.map(function (stay, index) {
      const label = "Stay " + (index + 1);
      if (!stay || typeof stay !== "object") throw new Error(label + " must be an entry.");
      ["id", "address"].forEach(function (key) {
        if (typeof stay[key] !== "string" || !stay[key].trim()) {
          throw new Error(label + " needs a non-empty " + key + ".");
        }
      });
      if (ids.has(stay.id)) throw new Error("Duplicate stay id: " + stay.id);
      ids.add(stay.id);
      ["rooms", "beds", "cost"].forEach(function (key) {
        if (stay[key] != null && typeof stay[key] !== "string" &&
            (!Number.isFinite(stay[key]) || stay[key] < 0)) {
          throw new Error(label + ": " + key + " must be text or a non-negative number.");
        }
      });
      ["title", "type", "station_distance", "notes", "url", "link_label"].forEach(function (key) {
        if (stay[key] != null && typeof stay[key] !== "string") {
          throw new Error(label + ": " + key + " must be text (wrap it in quotes).");
        }
      });
      if (stay.url && !safeLink(stay.url)) throw new Error(label + " needs an http or https listing URL.");
      return stay;
    });
  }

  function overview() {
    const points = TOKYO.areas.map(function (area) { return area.center; })
      .concat(TOKYO.stations.map(function (station) { return station.point; }));
    pins.forEach(function (pin) { points.push(pin.getLatLng()); });
    map.stop();
    map.fitBounds(L.latLngBounds(points).pad(0.13), {
      paddingTopLeft: [35, 75], paddingBottomRight: [35, 100], animate: false
    });
  }

  function bringMapIntoView() {
    if (window.matchMedia("(max-width: 760px)").matches) {
      document.querySelector(".map-section").scrollIntoView({
        block: "start", behavior: reduceMotion ? "auto" : "smooth"
      });
    }
  }

  function selectStay(stay) {
    cards.forEach(function (card, id) { card.classList.toggle("selected", id === stay.id); });
    const pin = pins.get(stay.id);
    if (map && pin) {
      map.stop();
      map.setView(pin.getLatLng(), 15, { animate: false });
      pin.openPopup();
      bringMapIntoView();
    }
  }

  function positionAreaLabels() {
    const stayPoints = Array.from(pins.values()).map(function (pin) {
      return map.latLngToContainerPoint(pin.getLatLng());
    });
    areaLabels.forEach(function (area) {
      const point = map.latLngToContainerPoint(area.center);
      area.label.classList.toggle("area-label-below", stayPoints.some(function (stay) {
        return Math.abs(point.x - stay.x) < 40 && Math.abs(point.y - stay.y) < 45;
      }));
    });
  }

  function stayTitle(stay, index) {
    return stay.title && stay.title.trim() || (stay.type || "Stay") + " " + (index + 1);
  }

  function priceAmount(cost) {
    if (typeof cost === "number") return cost;
    if (typeof cost !== "string") return null;
    const text = cost.normalize("NFKC").trim()
      .replace(/^(?:(?:[A-Z]{2,3}\s*)?[$¥€£]|[A-Z]{3})\s*/i, "");
    // Only the leading total counts, not room/night rates inside parentheses.
    const match = text.match(/^\d[\d,]*(?:\.\d+)?(?=\s|$|\()/);
    return match ? Number(match[0].replace(/,/g, "")) : null;
  }

  function sortStays() {
    const order = document.getElementById("sort-stays").value;
    const entries = Array.from(cards.values()).map(function (card, index) {
      return { card: card, index: index, price: card.dataset.price === undefined ? null : Number(card.dataset.price) };
    });
    if (order !== "original") {
      const direction = order === "price-desc" ? -1 : 1;
      entries.sort(function (a, b) {
        if (a.price === null) return b.price === null ? a.index - b.index : 1;
        if (b.price === null) return -1;
        return direction * (a.price - b.price) || a.index - b.index;
      });
    }
    const container = document.getElementById("stays");
    entries.forEach(function (entry) { container.appendChild(entry.card); });
  }

  function addStayPin(stay, index, coordinates) {
    if (!map) return;
    if (pins.has(stay.id)) map.removeLayer(pins.get(stay.id));
    const popup = element("div");
    popup.appendChild(element("strong", "", stayTitle(stay, index)));
    if (stay.cost != null) popup.appendChild(element("p", "", stay.cost));
    if (stay.station_distance) popup.appendChild(element("p", "", stay.station_distance));
    if (stay.url) popup.appendChild(externalLink(safeLink(stay.url), stay.link_label || "View listing", "popup-link"));
    const pin = L.marker([coordinates.lat, coordinates.lng], {
      title: stayTitle(stay, index),
      alt: stayTitle(stay, index),
      icon: L.divIcon({
        className: "stay-pin", html: "<span><b>" + (index + 1) + "</b></span>",
        iconSize: [35, 35], iconAnchor: [17, 38], popupAnchor: [0, -37]
      }),
      zIndexOffset: 500
    }).addTo(map).bindPopup(popup);
    pin.on("click", function () {
      cards.forEach(function (card, id) { card.classList.toggle("selected", id === stay.id); });
    });
    pins.set(stay.id, pin);
    positionAreaLabels();
  }

  function readCache(address) {
    try {
      const cached = JSON.parse(localStorage.getItem("tokyo-address-v3:" + address));
      return validCoordinates(cached) ? cached : null;
    } catch (error) { return null; }
  }

  function saveCache(address, coordinates) {
    try { localStorage.setItem("tokyo-address-v3:" + address, JSON.stringify(coordinates)); }
    catch (error) { /* The map still works when browser storage is unavailable. */ }
  }

  function normalizeRomanizedAddress(address) {
    return address.normalize("NFKC").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[\u2010-\u2015\u2212]/g, "-");
  }

  function postalAddressParts(address) {
    const normalized = normalizeRomanizedAddress(address);
    const postcode = normalized.match(/\b(\d{3})[- ]?(\d{4})\b/);
    if (!postcode) return null;
    const street = normalized.replace(postcode[0], "");
    const numbers = street.match(/\b(\d{1,2})\s*[- ]?\s*chome\s*[- ,]*(\d{1,3})(?:\s*-\s*(\d{1,3}))?\b/i) ||
      street.match(/\b(\d{1,2})\s*-\s*(\d{1,3})\s*-\s*(\d{1,3})\b/);
    if (!numbers) return null;
    return {
      postcode: postcode[1] + postcode[2],
      block: numbers[1] + "丁目" + numbers[2] + "番" + (numbers[3] ? numbers[3] + "号" : "")
    };
  }

  async function fetchLookup(url) {
    const wait = Math.max(0, 1100 - (Date.now() - lastLookup));
    if (wait) await new Promise(function (resolve) { setTimeout(resolve, wait); });
    lastLookup = Date.now();
    const response = await fetch(url, {
      signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined,
      referrerPolicy: "strict-origin-when-cross-origin"
    });
    if (!response.ok) throw new Error("Address lookup is unavailable. Use Retry to try again later.");
    return response.json();
  }

  async function japanesePostalAddress(address) {
    const parts = postalAddressParts(address);
    if (!parts) return null;
    const data = await fetchLookup("https://zipcloud.ibsnet.co.jp/api/search?" +
      new URLSearchParams({ zipcode: parts.postcode }));
    if (data.status !== 200 || !Array.isArray(data.results)) return null;
    const towns = Array.from(new Set(data.results.filter(function (result) {
      return result.zipcode === parts.postcode && result.address1 && result.address2 && result.address3 &&
        !/[（）]/.test(result.address3);
    }).map(function (result) {
      return result.address1 + result.address2 + result.address3;
    })));
    // A postcode can cover multiple towns; never guess which one the guest meant.
    return towns.length === 1 ? towns[0] + parts.block : null;
  }

  async function geocodeAddress(address, japanese) {
    const params = japanese ? new URLSearchParams({ q: address }) :
      new URLSearchParams({
        q: address, format: "jsonv2", limit: "1", countrycodes: "jp",
        viewbox: "139.4,35.9,140.0,35.3", bounded: "1"
      });
    const endpoint = japanese ? "https://msearch.gsi.go.jp/address-search/AddressSearch" :
      "https://nominatim.openstreetmap.org/search";
    const matches = await fetchLookup(endpoint + "?" + params);
    if (!Array.isArray(matches) || !matches.length) {
      throw new Error("Address not found. Check the full street address and postcode, or try the listing's Japanese address.");
    }
    const match = matches[0];
    const point = japanese && match.geometry && match.geometry.coordinates;
    const matchedAddress = ((match.properties && match.properties.title) || "").normalize("NFKC");
    const coordinates = {
      lat: Number(japanese ? point && point[1] : match.lat),
      lng: Number(japanese ? point && point[0] : match.lon),
      approximate: japanese ? !/\d+\s*(?:番|[号\-])/.test(matchedAddress) :
        !match.place_rank || match.place_rank < 28
    };
    if (!validCoordinates(coordinates)) throw new Error("The lookup returned an invalid location.");
    if (coordinates.lat < 35.3 || coordinates.lat > 35.9 || coordinates.lng < 139.4 || coordinates.lng > 140.0) {
      throw new Error("The address matched outside the Tokyo area. Check the full address.");
    }
    return coordinates;
  }

  function lookupAddress(address) {
    address = address.trim();
    const cached = readCache(address);
    if (cached) return Promise.resolve(cached);
    if (pendingLookups.has(address)) return pendingLookups.get(address);
    const result = lookupQueue.then(async function () {
      let coordinates;
      if (/[\u3040-\u30ff\u3400-\u9fff]/.test(address)) {
        coordinates = await geocodeAddress(address, true);
      } else {
        let postalMatch;
        try {
          const japanese = await japanesePostalAddress(address);
          if (japanese) postalMatch = await geocodeAddress(japanese, true);
        } catch (error) { /* Fall back to the normal lookup if postcode conversion is unavailable. */ }
        if (postalMatch && !postalMatch.approximate) coordinates = postalMatch;
        else {
          try {
            const direct = await geocodeAddress(normalizeRomanizedAddress(address), false);
            coordinates = postalMatch && direct.approximate ? postalMatch : direct;
          } catch (error) {
            if (!postalMatch) throw error;
            coordinates = postalMatch;
          }
        }
      }
      saveCache(address, coordinates);
      return coordinates;
    });
    pendingLookups.set(address, result);
    result.then(function () { pendingLookups.delete(address); }, function () { pendingLookups.delete(address); });
    lookupQueue = result.catch(function () {});
    return result;
  }

  async function renderStay(stay, index) {
    const card = element("article", "stay-card");
    const price = priceAmount(stay.cost);
    if (price !== null) card.dataset.price = String(price);
    const kicker = element("div", "card-kicker");
    kicker.appendChild(element("span", "pin-number", String(index + 1).padStart(2, "0")));
    kicker.appendChild(element("span", "", stay.type || "Stay"));
    card.appendChild(kicker);
    card.appendChild(element("h3", "", stayTitle(stay, index)));
    const facts = [];
    if (stay.rooms != null) facts.push(typeof stay.rooms === "string" ? stay.rooms :
      stay.rooms + (stay.rooms === 1 ? " room" : " rooms"));
    if (stay.beds != null) facts.push(typeof stay.beds === "string" ? stay.beds :
      stay.beds + (stay.beds === 1 ? " bed" : " beds"));
    card.appendChild(element("p", "stay-facts", facts.join(" \u00b7 ")));
    if (stay.cost != null) card.appendChild(element("p", "price", stay.cost));
    if (stay.station_distance) card.appendChild(element("p", "station-note", stay.station_distance));
    if (stay.notes) card.appendChild(element("p", "stay-notes", stay.notes));
    const actions = element("div", "card-actions");
    const locate = element("button");
    locate.type = "button";
    locate.setAttribute("aria-label", "Show stay " + (index + 1) + " on the map");
    const lookupNote = element("p", "lookup-note");
    lookupNote.setAttribute("role", "status");
    let located = false;
    async function locateAddress() {
      if (!map) {
        locate.disabled = true;
        locate.textContent = "Map unavailable";
        return;
      }
      locate.disabled = true;
      locate.textContent = "Finding address...";
      lookupNote.textContent = "";
      try {
        const coordinates = await lookupAddress(stay.address);
        addStayPin(stay, index, coordinates);
        located = true;
        locate.textContent = "Show on map";
        lookupNote.textContent = coordinates.approximate ? "Approximate address match. Check the pin before choosing this stay." : "";
      } catch (error) {
        locate.textContent = "Retry";
        lookupNote.textContent = error.name === "TimeoutError" ? "Lookup timed out. Please try again." : error.message;
      } finally { locate.disabled = false; }
    }
    locate.addEventListener("click", async function () {
      if (!located) await locateAddress();
      if (located) selectStay(stay);
    });
    actions.appendChild(locate);
    if (stay.url) actions.appendChild(externalLink(safeLink(stay.url), stay.link_label || "View listing", "listing-link"));
    card.appendChild(actions);
    card.appendChild(lookupNote);
    document.getElementById("stays").appendChild(card);
    cards.set(stay.id, card);
    await locateAddress();
  }

  function addTripReferences() {
    const overlay = element("div", "direction-indicators");
    overlay.setAttribute("role", "group");
    overlay.setAttribute("aria-label", "Directions to places outside Tokyo");
    document.querySelector(".map-section").appendChild(overlay);
    const references = TOKYO.tripReferences.map(function (place) {
      const label = element("span", "destination-label");
      label.appendChild(element("strong", "", place.name));
      label.appendChild(element("small", "", place.context));
      const icon = element("div");
      icon.appendChild(element("span", "destination-dot"));
      icon.appendChild(label);
      const popup = element("div");
      popup.appendChild(element("strong", "", place.name));
      popup.appendChild(element("p", "", place.context));
      popup.appendChild(element("p", "", place.description));
      const marker = L.marker(place.point, {
        title: place.name + " \u00b7 " + place.context,
        icon: L.divIcon({ className: "destination-pin", html: icon, iconSize: [18, 18], iconAnchor: [9, 9] })
      }).addTo(map).bindPopup(popup);

      const button = element("button", "direction-indicator");
      button.type = "button";
      button.title = "Show " + place.name + " on the map";
      button.setAttribute("aria-label", place.name + " \u00b7 " + place.context + ". Show on map.");
      const arrow = element("span", "direction-arrow", "\u2191");
      arrow.setAttribute("aria-hidden", "true");
      button.appendChild(arrow);
      const text = element("span", "direction-text");
      text.appendChild(element("strong", "", place.name));
      text.appendChild(element("small", "", place.context));
      text.appendChild(element("span", "direction-short", place.shortName || place.name));
      button.appendChild(text);
      button.addEventListener("click", function () {
        map.stop();
        map.setView(place.point, 12, { animate: false });
        marker.openPopup();
        marker.getElement().focus({ preventScroll: true });
      });
      L.DomEvent.disableClickPropagation(button);
      L.DomEvent.disableScrollPropagation(button);
      overlay.appendChild(button);
      return { place: place, button: button, arrow: arrow };
    });

    function updateIndicators() {
      const size = map.getSize();
      const center = L.point(size.x / 2, size.y / 2);
      const toolbar = document.querySelector(".map-toolbar");
      const mapBounds = map.getContainer().getBoundingClientRect();
      const zoomBounds = document.querySelector(".leaflet-control-zoom").getBoundingClientRect();
      const attributionTop = document.querySelector(".leaflet-control-attribution").getBoundingClientRect().top -
        mapBounds.top;
      const placements = [];
      references.forEach(function (reference) {
        const target = map.latLngToContainerPoint(reference.place.point);
        const visible = target.x >= 0 && target.x <= size.x && target.y >= 0 && target.y <= size.y;
        const button = reference.button;
        button.hidden = visible;
        if (visible) return;
        const width = button.offsetWidth;
        const height = button.offsetHeight;
        const minX = 12 + width / 2;
        const maxX = size.x - minX;
        const minY = toolbar.offsetTop + toolbar.offsetHeight + 12 + height / 2;
        const maxY = attributionTop - 12 - height / 2;
        const dx = target.x - center.x;
        const dy = target.y - center.y;
        // Intersect the center-to-destination ray with an inset viewport rectangle.
        const tx = dx ? ((dx > 0 ? maxX : minX) - center.x) / dx : Infinity;
        const ty = dy ? ((dy > 0 ? maxY : minY) - center.y) / dy : Infinity;
        const scale = Math.min(tx, ty);
        let x = Math.max(minX, Math.min(maxX, center.x + dx * scale));
        let y = Math.max(minY, Math.min(maxY, center.y + dy * scale));
        placements.forEach(function (other) {
          if (Math.abs(x - other.x) < (width + other.width) / 2 + 8 &&
              Math.abs(y - other.y) < (height + other.height) / 2 + 8) {
            const gap = (height + other.height) / 2 + 8;
            if (other.y + gap <= maxY) y = other.y + gap;
            else if (other.y - gap >= minY) y = other.y - gap;
            else x = Math.max(minX, Math.min(maxX, other.x + (width + other.width) / 2 + 8));
          }
        });
        if (x + width / 2 + 12 > zoomBounds.left - mapBounds.left &&
            y + height / 2 + 12 > zoomBounds.top - mapBounds.top) {
          y = zoomBounds.top - mapBounds.top - 12 - height / 2;
        }
        button.style.left = x + "px";
        button.style.top = y + "px";
        reference.arrow.style.transform = "rotate(" +
          Math.atan2(target.x - x, -(target.y - y)) * 180 / Math.PI + "deg)";
        placements.push({ x: x, y: y, width: width, height: height });
      });
    }

    map.on("move zoom resize", updateIndicators);
    if (document.fonts) document.fonts.ready.then(updateIndicators);
    updateIndicators();
  }

  function initializeMap() {
    if (!window.L) {
      reportMap("The map library couldn't load. Check your internet connection and reload. Your stay details are below.");
      return;
    }
    map = L.map("map", { zoomControl: false, zoomAnimation: false, scrollWheelZoom: false, minZoom: 8, maxZoom: 18 });
    L.control.zoom({ position: "bottomright" }).addTo(map);
    map.createPane("areaLabels");
    map.getPane("areaLabels").style.zIndex = 450;
    loadBackground();

    const areaLayer = L.layerGroup().addTo(map);
    const railLayer = L.layerGroup().addTo(map);
    const ginzaLayer = L.layerGroup().addTo(map);
    const marunouchiLayer = L.layerGroup();
    const yurakuchoLayer = L.layerGroup();
    const stationLabels = [];
    TOKYO.areas.forEach(function (area) {
      const button = element("button", "area-button");
      button.type = "button";
      button.setAttribute("aria-pressed", "false");
      button.title = area.name + " \u00b7 " + areaIcons[area.icon].label;
      button.setAttribute("aria-description", areaIcons[area.icon].label);
      const icon = createAreaIcon(area.icon);
      icon.style.color = area.color;
      button.appendChild(icon);
      button.appendChild(document.createTextNode(area.name));
      function focusArea() {
        document.querySelectorAll(".area-button").forEach(function (other) {
          other.setAttribute("aria-pressed", String(other === button));
        });
        document.getElementById("area-description").textContent = area.description;
        if (!map.hasLayer(areaLayer)) {
          map.addLayer(areaLayer);
          document.getElementById("show-areas").checked = true;
        }
        map.stop();
        map.setView(area.center, 14, { animate: false });
        bringMapIntoView();
      }
      button.addEventListener("click", focusArea);
      document.getElementById("area-buttons").appendChild(button);
      L.circle(area.center, {
        radius: area.radius, color: area.color, weight: 1.3, opacity: 0.6,
        fillColor: area.color, fillOpacity: 0.13
      }).addTo(areaLayer).on("click", focusArea);
      const label = element("span", "area-label-content");
      const badge = element("span", "area-map-icon");
      badge.style.color = area.color;
      badge.appendChild(createAreaIcon(area.icon));
      label.appendChild(badge);
      label.appendChild(element("span", "area-name", area.name));
      areaLabels.push({ center: area.center, label: label });
      L.marker(area.center, {
        pane: "areaLabels",
        icon: L.divIcon({ className: "area-label", html: label, iconSize: [0, 0], iconAnchor: [0, 0] }),
        title: button.title, keyboard: true
      }).addTo(areaLayer).on("click", focusArea);
    });
    function addRailLine(stations, layer, color, name, loop, tooltipClass, segments) {
      const paths = segments || [stations.map(function (station) { return station.point; })];
      if (loop) paths[0].push(stations[0].point);
      paths.forEach(function (points) {
        L.polyline(points, { color: "#fff", weight: 7, opacity: 0.85, interactive: false }).addTo(layer);
        L.polyline(points, { color: color, weight: 3.5, opacity: 0.9, interactive: false }).addTo(layer);
      });
      stations.forEach(function (station) {
        const marker = L.circleMarker(station.point, {
          radius: 3, color: color, weight: 1.5, fillColor: "#fffdf8", fillOpacity: 1
        }).addTo(layer).bindTooltip(station.name, { direction: "right", className: tooltipClass });
        marker.bindPopup(element("div", "", station.name + " \u00b7 " + name));
        stationLabels.push({ marker: marker, name: station.name, tooltipClass: tooltipClass });
      });
    }
    addRailLine(TOKYO.stations, railLayer, "#40883b", "JR Yamanote Line", true, "station-tooltip");
    addRailLine(TOKYO.ginzaStations, ginzaLayer, "#f39700", "Tokyo Metro Ginza Line", false,
      "station-tooltip ginza-station-tooltip");
    const marunouchiJunction = TOKYO.marunouchiStations.find(function (station) {
      return station.name === "Nakano-sakaue";
    });
    const marunouchiPaths = [
      TOKYO.marunouchiStations.map(function (station) { return station.point; }),
      [marunouchiJunction].concat(TOKYO.marunouchiBranch).map(function (station) { return station.point; })
    ];
    addRailLine(TOKYO.marunouchiStations.concat(TOKYO.marunouchiBranch), marunouchiLayer, "#e60012",
      "Tokyo Metro Marunouchi Line", false, "station-tooltip marunouchi-station-tooltip", marunouchiPaths);
    addRailLine(TOKYO.yurakuchoStations, yurakuchoLayer, "#c1a470", "Tokyo Metro Yurakucho Line", false,
      "station-tooltip yurakucho-station-tooltip");
    function updateStationLabels() {
      stationLabels.forEach(function (station) {
        station.marker.unbindTooltip();
        station.marker.bindTooltip(station.name, {
          permanent: map.getZoom() >= 14, direction: "right", className: station.tooltipClass
        });
      });
    }
    map.on("zoomend", updateStationLabels);
    map.on("zoomend", positionAreaLabels);
    document.getElementById("show-areas").addEventListener("change", function (event) {
      if (event.target.checked) map.addLayer(areaLayer); else map.removeLayer(areaLayer);
    });
    document.getElementById("show-line").addEventListener("change", function (event) {
      if (event.target.checked) map.addLayer(railLayer); else map.removeLayer(railLayer);
    });
    document.getElementById("show-ginza").addEventListener("change", function (event) {
      if (event.target.checked) map.addLayer(ginzaLayer); else map.removeLayer(ginzaLayer);
    });
    document.getElementById("show-marunouchi").addEventListener("change", function (event) {
      if (event.target.checked) map.addLayer(marunouchiLayer); else map.removeLayer(marunouchiLayer);
    });
    document.getElementById("show-yurakucho").addEventListener("change", function (event) {
      if (event.target.checked) map.addLayer(yurakuchoLayer); else map.removeLayer(yurakuchoLayer);
    });
    document.getElementById("reset-map").addEventListener("click", function () {
      document.querySelectorAll(".area-button").forEach(function (button) { button.setAttribute("aria-pressed", "false"); });
      document.getElementById("area-description").textContent = "Tap an area to take a closer look.";
      cards.forEach(function (card) { card.classList.remove("selected"); });
      map.closePopup();
      overview();
    });
    overview();
    addTripReferences();
  }

  async function loadBackground() {
    try {
      if (!L.maplibreGL || !window.maplibregl) throw new Error("The background renderer couldn't load.");
      const response = await fetch("https://tiles.openfreemap.org/styles/positron");
      if (!response.ok) throw new Error("The background style couldn't load.");
      const style = await response.json();
      // Remove all provider labels/icons, retaining road, park, and water geometry.
      style.layers = style.layers.filter(function (layer) { return layer.type !== "symbol"; });
      const background = L.maplibreGL({
        style: style,
        attribution: '<a href="https://openfreemap.org/">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        interactive: false
      }).addTo(map);
      background.getMaplibreMap().on("error", function () {
        reportMap("Some background data couldn't load. Our areas and pins still work; try reloading when you're online.");
      });
    } catch (error) {
      reportMap("Background map unavailable. Our areas and pins still work. " + error.message);
    }
  }

  async function loadStays() {
    try {
      if (!window.jsyaml) throw new Error("The YAML reader couldn't load. Check your connection and reload.");
      const response = await fetch("./accommodations.yaml", { cache: "no-cache" });
      if (!response.ok) throw new Error("Couldn't load accommodations.yaml (HTTP " + response.status + ").");
      const stays = validateStays(jsyaml.load(await response.text(), { schema: jsyaml.JSON_SCHEMA }));
      const initialView = map && { center: map.getCenter(), zoom: map.getZoom() };
      const locations = stays.map(renderStay);
      document.getElementById("sort-stays").disabled = stays.length < 2;
      sortStays();
      document.getElementById("stay-count").textContent = String(stays.length);
      status.textContent = stays.length ? "" : "No stays yet. Add one to accommodations.yaml.";
      status.hidden = stays.length > 0;
      await Promise.all(locations);
      if (map && map.getZoom() === initialView.zoom && map.getCenter().equals(initialView.center)) overview();
    } catch (error) {
      status.hidden = false;
      status.textContent = "Couldn't load the shortlist. " + error.message;
    }
  }

  try { initializeMap(); }
  catch (error) { reportMap("The map couldn't start. Please reload. " + error.message); }
  document.getElementById("sort-stays").addEventListener("change", sortStays);
  loadStays();
})();
