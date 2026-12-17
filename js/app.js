/* Vittoria · Enfermería a domicilio — lógica de la demo (todo local, sin servidor) */
(() => {
  "use strict";
  const D = window.VITTORIA;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const CLP = (n) => "$" + n.toLocaleString("es-CL");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nurseById = (id) => D.enfermeras.find((n) => n.id === id);

  /* ---------------- Estado persistente (localStorage) ---------------- */
  const KEY = "vittoria_demo_v1";
  const store = (() => {
    try { return Object.assign({ agenda: {}, activa: {}, reservas: [] }, JSON.parse(localStorage.getItem(KEY) || "{}")); }
    catch { return { agenda: {}, activa: {}, reservas: [] }; }
  })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* modo privado */ } };

  /* ---------------- Fechas y agenda ---------------- */
  const pad = (n) => String(n).padStart(2, "0");
  const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const DIAS = 7;
  const nextDays = () => { const out = [], t = new Date(); t.setHours(0, 0, 0, 0); for (let i = 0; i < DIAS; i++) { const d = new Date(t); d.setDate(t.getDate() + i); out.push(dateKey(d)); } return out; };
  const fmtDia = (k, opts = { weekday: "short" }) => parseKey(k).toLocaleDateString("es-CL", opts).replace(".", "");
  const relDia = (k) => { const days = nextDays(); if (k === days[0]) return "Hoy"; if (k === days[1]) return "Mañana"; return fmtDia(k, { weekday: "long", day: "numeric" }); };

  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // Disponibilidad "base" simulada (en producción viene del Google Calendar de cada enfermera)
  function baseFree(nid, k, time) {
    const dow = parseKey(k).getDay();
    if (dow === 0) return hash(nid + k + time) % 5 === 0;           // domingo casi sin horas
    if (dow === 6 && time >= "14:00") return false;                 // sábado medio día
    return hash(nid + k + time) % 3 !== 0;
  }
  const activeRes = () => store.reservas.filter((r) => r.estado !== "liberada");
  const slotReserva = (nid, k, time) => activeRes().find((r) => r.nurse === nid && r.fecha === k && r.hora === time);
  function isPast(k, time) {
    const [h, m] = time.split(":").map(Number);
    const d = parseKey(k); d.setHours(h, m, 0, 0);
    return d.getTime() < Date.now() + 60 * 60 * 1000; // al menos 1 h de anticipación
  }
  function agendaOn(nid) { return store.activa[nid] !== false; }
  function calFree(nid, k, time) { // lo que la enfermera marcó en su calendario
    const ov = store.agenda[nid] && store.agenda[nid][k + "_" + time];
    return ov === undefined ? baseFree(nid, k, time) : ov;
  }
  function isFree(nid, k, time) {
    return agendaOn(nid) && !isPast(k, time) && !slotReserva(nid, k, time) && calFree(nid, k, time);
  }
  function nextFree(nid) {
    for (const k of nextDays()) for (const t of D.horarios) if (isFree(nid, k, t)) return { k, t };
    return null;
  }
  const freeToday = (nid) => D.horarios.some((t) => isFree(nid, nextDays()[0], t));
  const freeSoon = (nid) => nextDays().slice(0, 2).some((k) => D.horarios.some((t) => isFree(nid, k, t)));

  function expireReservas() {
    let changed = false;
    store.reservas.forEach((r) => {
      if (r.estado === "pendiente_pago" && Date.now() > r.expira) { r.estado = "liberada"; changed = true; }
    });
    if (changed) save();
  }

  /* ---------------- Utilidades UI ---------------- */
  let toastT;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600); }
  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); }
    catch { const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
    if (btn) { const o = btn.textContent; btn.textContent = "Copiado ✓"; btn.classList.add("ok"); setTimeout(() => { btn.textContent = o; btn.classList.remove("ok"); }, 1600); }
    else toast("Copiado al portapapeles");
  }
  function validRut(rut) {
    const c = rut.replace(/[.\-\s]/g, "").toUpperCase();
    if (!/^\d{7,8}[0-9K]$/.test(c)) return false;
    const body = c.slice(0, -1), dv = c.slice(-1);
    let s = 0, m = 2;
    for (let i = body.length - 1; i >= 0; i--) { s += Number(body[i]) * m; m = m === 7 ? 2 : m + 1; }
    const r = 11 - (s % 11), exp = r === 11 ? "0" : r === 10 ? "K" : String(r);
    return dv === exp;
  }
  function fmtRut(v) {
    const c = v.replace(/[^0-9kK]/g, "").toUpperCase();
    if (c.length < 2) return c;
    const body = c.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return body + "-" + c.slice(-1);
  }
  function makeCode() {
    const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let s = "";
    const arr = new Uint32Array(5); (window.crypto || window.msCrypto).getRandomValues(arr);
    arr.forEach((v) => { s += A[v % A.length]; });
    return "VIT-" + s;
  }
  function km(a, b) {
    const R = 6371, toR = (x) => (x * Math.PI) / 180;
    const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const minutos = (dist) => Math.round(dist / 22 * 60) + 6;

  /* ---------------- Servicios ---------------- */
  $("#serviciosGrid").innerHTML = Object.values(D.servicios).map((s) => `
    <article class="serv-card">
      <img src="${s.img}" alt="${esc(s.nombre)} con enfermera a domicilio" loading="lazy" width="720" height="520">
      <div class="serv-body">
        <div class="serv-icon" aria-hidden="true">${s.icono}</div>
        <h3>${esc(s.nombre)}</h3>
        <p>${esc(s.desc)}</p>
        <div class="serv-price"><div><b>${CLP(s.precio)}</b> <span>${esc(s.unidad)}</span></div>
          <button class="btn btn-soft btn-sm" data-ir-serv="${s.id}" type="button">Ver enfermeras</button></div>
      </div>
    </article>`).join("");

  /* ---------------- Mapa ---------------- */
  const filtro = { serv: "", comuna: "", hoy: false };
  let home = { ...D.comunas["Providencia"] };
  let activeId = null;
  const markers = {};

  const map = L.map("map", { scrollWheelZoom: false, zoomControl: true }).setView([-33.428, -70.585], 13);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, className: "tiles-soft",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
  map.on("focus", () => map.scrollWheelZoom.enable());
  map.on("blur", () => map.scrollWheelZoom.disable());

  Object.entries(D.comunas).forEach(([name, c]) => {
    L.tooltip({ permanent: true, direction: "center", className: "comuna-label", interactive: false })
      .setLatLng([c.lat + 0.006, c.lng]).setContent(name).addTo(map);
  });

  const homeMarker = L.marker([home.lat, home.lng], {
    draggable: true, zIndexOffset: 1000, title: "Tu domicilio",
    icon: L.divIcon({ className: "", html: '<div class="home-pin"><span>🏠</span></div>', iconSize: [46, 46], iconAnchor: [23, 46] })
  }).addTo(map).bindTooltip("Tu domicilio", { direction: "top", offset: [0, -44] });
  homeMarker.on("dragend", () => { const p = homeMarker.getLatLng(); setHome(p.lat, p.lng, false); });
  map.on("click", (e) => setHome(e.latlng.lat, e.latlng.lng, false));

  function setHome(lat, lng, pan = true) {
    home = { lat, lng };
    homeMarker.setLatLng([lat, lng]);
    if (pan) map.setView([lat, lng], 14);
    $("#mapHint").textContent = "Ordenamos las enfermeras según la distancia a tu domicilio";
    renderList();
  }

  function pinIcon(n, dist, off, active) {
    return L.divIcon({
      className: "",
      html: `<div class="pin${off ? " is-off" : ""}${active ? " is-active" : ""}" style="background-image:url('${n.foto}')"><span class="pin-km">${dist.toFixed(1)} km</span></div>`,
      iconSize: [52, 52], iconAnchor: [26, 62], popupAnchor: [0, -60]
    });
  }

  function popupHtml(n, nf) {
    return `<div class="pop"><h4>${esc(n.nombre)}</h4><p>${n.genero === "m" ? "Enfermero" : "Enfermera"} · ${esc(n.comuna)} · ★ ${n.nota}</p>
      ${nf ? `<button class="btn btn-primary btn-sm" data-reservar="${n.id}" type="button">Reservar · ${relDia(nf.k)} ${nf.t}</button>` : `<p><b>Sin horas disponibles</b></p>`}</div>`;
  }

  /* ---------------- Lista ---------------- */
  function visibles() {
    return D.enfermeras
      .filter((n) => !filtro.serv || n.servicios.includes(filtro.serv))
      .filter((n) => !filtro.comuna || n.comuna === filtro.comuna)
      .filter((n) => !filtro.hoy || freeSoon(n.id))
      .map((n) => ({ n, dist: km(home, n), nf: nextFree(n.id) }))
      .sort((a, b) => (!!b.nf - !!a.nf) || a.dist - b.dist);
  }

  function renderList() {
    expireReservas();
    const items = visibles();
    const ids = new Set(items.map((x) => x.n.id));

    D.enfermeras.forEach((n) => {
      const it = items.find((x) => x.n.id === n.id);
      if (!ids.has(n.id)) { if (markers[n.id]) { map.removeLayer(markers[n.id]); delete markers[n.id]; } return; }
      const icon = pinIcon(n, it.dist, !it.nf, activeId === n.id);
      if (!markers[n.id]) {
        markers[n.id] = L.marker([n.lat, n.lng], { icon, title: n.nombre, riseOnHover: true }).addTo(map);
        markers[n.id].on("click", () => selectNurse(n.id, false));
      } else markers[n.id].setIcon(icon);
      if (markers[n.id].getPopup()) markers[n.id].setPopupContent(popupHtml(n, it.nf));
      else markers[n.id].bindPopup(popupHtml(n, it.nf), { closeButton: false });
    });

    const disponibles = items.filter((x) => x.nf).length;
    $("#listCount").textContent = items.length ? `${disponibles} de ${items.length} con horas` : "Sin resultados";
    $("#nurseList").innerHTML = items.length ? items.map(({ n, dist, nf }) => `
      <li class="nurse${nf ? "" : " is-off"}${activeId === n.id ? " is-active" : ""}" data-id="${n.id}" tabindex="0">
        <div class="nurse-photo"><img src="${n.foto}" alt="Foto de ${esc(n.nombre)}" width="64" height="64" loading="lazy"><i></i></div>
        <div>
          <h3>${esc(n.nombre)}</h3>
          <div class="nurse-meta"><span>${n.genero === "m" ? "Enfermero" : "Enfermera"} · ${n.anios} años</span><span>★ <b>${n.nota}</b> (${n.resenas})</span><span>📍 ${esc(n.comuna)} · <b>${dist.toFixed(1)} km</b> · ~${minutos(dist)} min</span></div>
          <div class="tags">${n.servicios.map((s) => `<span class="tag">${D.servicios[s].corto}</span>`).join("")}</div>
          <div class="nurse-foot">
            <span class="next">${nf ? `Próxima hora: ${relDia(nf.k)} ${nf.t}` : agendaOn(n.id) ? "Sin horas esta semana" : "Agenda pausada"}</span>
            <button class="btn btn-primary btn-sm" data-reservar="${n.id}" type="button" ${nf ? "" : "disabled"}>Reservar</button>
          </div>
        </div>
      </li>`).join("") : `<li class="empty">No hay enfermeras con esos filtros. Prueba con otra comuna o servicio.</li>`;

    $("#heroDisponibles").textContent = D.enfermeras.filter((n) => freeSoon(n.id)).length;
  }

  function selectNurse(id, openPopup = true) {
    activeId = id;
    renderList();
    const n = nurseById(id);
    if (openPopup && markers[id]) { map.setView([n.lat, n.lng], Math.max(map.getZoom(), 14)); markers[id].openPopup(); }
    const li = $(`.nurse[data-id="${id}"]`);
    if (li) li.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  $("#nurseList").addEventListener("click", (e) => {
    if (e.target.closest("[data-reservar]")) return;
    const li = e.target.closest(".nurse"); if (li) selectNurse(li.dataset.id);
  });
  $("#nurseList").addEventListener("keydown", (e) => {
    const li = e.target.closest(".nurse"); if (li && e.key === "Enter" && e.target === li) selectNurse(li.dataset.id);
  });

  $$("#chipsServicio .chip").forEach((c) => c.addEventListener("click", () => {
    $$("#chipsServicio .chip").forEach((x) => x.classList.toggle("is-on", x === c));
    filtro.serv = c.dataset.serv; renderList();
  }));
  $("#selComuna").addEventListener("change", (e) => {
    filtro.comuna = e.target.value;
    if (filtro.comuna) { const c = D.comunas[filtro.comuna]; setHome(c.lat, c.lng); }
    else { map.fitBounds(L.latLngBounds(D.enfermeras.map((n) => [n.lat, n.lng])).pad(0.08)); renderList(); }
  });
  $("#chkHoy").addEventListener("change", (e) => { filtro.hoy = e.target.checked; renderList(); });
  $("#btnUbicacion").addEventListener("click", () => {
    if (!navigator.geolocation) return toast("Tu navegador no permite compartir ubicación");
    toast("Buscando tu ubicación…");
    navigator.geolocation.getCurrentPosition((p) => {
      const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
      if (km(pos, { lat: -33.428, lng: -70.585 }) > 9) {
        toast("Estás fuera de la zona de cobertura. Te mostramos un punto de ejemplo en Providencia.");
        const c = D.comunas["Providencia"]; setHome(c.lat, c.lng);
      } else { setHome(pos.lat, pos.lng); toast("Listo, ordenamos por cercanía a ti"); }
    }, () => toast("No pudimos obtener tu ubicación. Toca el mapa para marcar tu domicilio."), { timeout: 8000 });
  });

  document.addEventListener("click", (e) => {
    const r = e.target.closest("[data-reservar]"); if (r) { openReserva(r.dataset.reservar); return; }
    const s = e.target.closest("[data-ir-serv]");
    if (s) { const chip = $(`#chipsServicio .chip[data-serv="${s.dataset.irServ}"]`); chip.click(); $("#mapa").scrollIntoView(); return; }
    const a = e.target.closest("[data-open-anexo]"); if (a) openAnexo(a.dataset.openAnexo);
    const c = e.target.closest("[data-close]"); if (c) c.closest("dialog").close();
  });
  $$("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) d.close(); }));

  // Menú móvil
  $("#navToggle").addEventListener("click", () => {
    const open = $(".nav").classList.toggle("is-open");
    $("#navToggle").setAttribute("aria-expanded", open);
  });
  $$(".nav a").forEach((a) => a.addEventListener("click", () => $(".nav").classList.remove("is-open")));

  /* ---------------- Anexos ---------------- */
  const anexoHtml = (n) => $(`#tplAnexo${n}`).innerHTML;
  function openAnexo(n) {
    $("#anexoTitulo").textContent = n === "1" ? "Anexo 1 · Alcance del servicio" : "Anexo 2 · Tarifas, pagos y cancelaciones";
    $("#anexoContenido").innerHTML = anexoHtml(n);
    $("#dlgAnexo").showModal();
  }

  /* ---------------- Reserva ---------------- */
  const dlg = $("#dlgReserva");
  const form = $("#formReserva");
  let R = null; // reserva en curso

  function openReserva(nid) {
    const n = nurseById(nid);
    const serv = filtro.serv && n.servicios.includes(filtro.serv) ? filtro.serv : n.servicios[0];
    const nf = nextFree(nid);
    R = { nurse: nid, serv, fecha: nf ? nf.k : nextDays()[0], hora: null, step: 1, reserva: null };
    form.reset();
    const comunaHome = Object.entries(D.comunas).sort((a, b) => km(home, a[1]) - km(home, b[1]))[0][0];
    form.comuna.value = filtro.comuna || comunaHome;
    ["chkA1", "chkA2"].forEach((id) => { $("#" + id).disabled = true; $("#" + id).closest("label").classList.add("is-locked"); });
    $("#scrollA1").innerHTML = anexoHtml("1"); $("#scrollA2").innerHTML = anexoHtml("2");
    $("#scrollA1").scrollTop = 0; $("#scrollA2").scrollTop = 0;
    $("#doneMsg").hidden = true;
    $("#resNurse").innerHTML = `<img src="${n.foto}" alt=""><div><b>${esc(n.nombre)}</b><small>${n.genero === "m" ? "Enfermero" : "Enfermera"} · ${n.anios} años de trayectoria · ${esc(n.comuna)} · ★ ${n.nota}</small></div>`;
    renderStep1();
    goStep(1);
    dlg.showModal();
  }

  function renderStep1() {
    const n = nurseById(R.nurse);
    $("#resServicios").innerHTML = n.servicios.map((id) => {
      const s = D.servicios[id];
      return `<label class="serv-opt"><input type="radio" name="serv" value="${id}" ${id === R.serv ? "checked" : ""}><span><b>${s.icono} ${esc(s.nombre)}</b><small>${CLP(s.precio)} ${esc(s.unidad)}</small></span></label>`;
    }).join("");
    $("#resDias").innerHTML = nextDays().map((k) => {
      const libres = D.horarios.filter((t) => isFree(R.nurse, k, t)).length;
      return `<button type="button" class="day${k === R.fecha ? " is-on" : ""}" data-dia="${k}" ${libres ? "" : "disabled"}>
        <small>${fmtDia(k)}</small><b>${parseKey(k).getDate()}</b><em>${libres ? libres + (libres === 1 ? " hora" : " horas") : "—"}</em></button>`;
    }).join("");
    $("#resSlots").innerHTML = D.horarios.map((t) => {
      const ok = isFree(R.nurse, R.fecha, t);
      return `<button type="button" class="slot${t === R.hora ? " is-on" : ""}" data-hora="${t}" ${ok ? "" : "disabled"}>${t}</button>`;
    }).join("");
    updateTotal();
  }

  $("#resServicios").addEventListener("change", (e) => { R.serv = e.target.value; updateTotal(); });
  $("#resDias").addEventListener("click", (e) => { const b = e.target.closest("[data-dia]"); if (!b || b.disabled) return; R.fecha = b.dataset.dia; R.hora = null; renderStep1(); });
  $("#resSlots").addEventListener("click", (e) => { const b = e.target.closest("[data-hora]"); if (!b || b.disabled) return; R.hora = b.dataset.hora; renderStep1(); $("#err1").textContent = ""; });

  function updateTotal() {
    const s = D.servicios[R.serv];
    $("#footTotal").textContent = `${s.corto} · ${CLP(s.precio)}`;
  }

  function goStep(n) {
    R.step = n;
    $$(".step", form).forEach((s) => { s.hidden = Number(s.dataset.step) !== n; });
    $$("#stepper li").forEach((li, i) => { li.classList.toggle("is-on", i + 1 === n); li.classList.toggle("is-done", i + 1 < n); });
    $("#btnAtras").style.visibility = n > 1 && n < 4 ? "visible" : "hidden";
    const next = $("#btnSiguiente");
    next.textContent = n === 3 ? "Aceptar y ir al pago" : n === 4 ? "Ya transferí · enviar comprobante" : "Continuar";
    next.disabled = false;
    if (n === 2) $("#wrapReceta").hidden = !D.servicios[R.serv].receta;
    if (n === 3) { checkScroll($("#scrollA1"), "chkA1"); checkScroll($("#scrollA2"), "chkA2"); }
    const st = $(`.step[data-step="${n}"]`); st.scrollTop = 0;
  }

  function checkScroll(box, chkId) {
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 12) {
      const chk = $("#" + chkId);
      if (chk.disabled) { chk.disabled = false; chk.closest("label").classList.remove("is-locked"); }
    }
  }
  $("#scrollA1").addEventListener("scroll", (e) => checkScroll(e.target, "chkA1"));
  $("#scrollA2").addEventListener("scroll", (e) => checkScroll(e.target, "chkA2"));
  form.rut.addEventListener("blur", () => { form.rut.value = fmtRut(form.rut.value); });

  function validStep2() {
    const bad = [];
    const f = form;
    const check = (el, ok) => { el.classList.toggle("is-bad", !ok); if (!ok) bad.push(el); };
    check(f.nombre, f.nombre.value.trim().length > 2);
    check(f.rut, validRut(f.rut.value));
    check(f.telefono, f.telefono.value.replace(/\D/g, "").length >= 8);
    check(f.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value));
    check(f.direccion, f.direccion.value.trim().length > 4);
    check(f.comuna, !!f.comuna.value);
    check(f.paciente, f.paciente.value.trim().length > 1);
    let msg = bad.length ? (bad.includes(f.rut) && bad.length === 1 ? "Revisa el RUT, el dígito verificador no coincide." : "Completa los campos marcados en rojo.") : "";
    if (!msg && D.servicios[R.serv].receta && !f.receta.checked) msg = "Para inyectables necesitamos una receta médica vigente.";
    $("#err2").textContent = msg;
    if (bad[0]) bad[0].focus();
    return !msg;
  }

  $("#btnAtras").addEventListener("click", () => goStep(R.step - 1));
  $("#btnSiguiente").addEventListener("click", () => {
    if (R.step === 1) {
      if (!R.hora) { $("#err1").textContent = "Elige una hora de llegada."; return; }
      if (!isFree(R.nurse, R.fecha, R.hora)) { $("#err1").textContent = "Esa hora acaba de ocuparse. Elige otra."; R.hora = null; renderStep1(); return; }
      goStep(2);
    } else if (R.step === 2) {
      if (validStep2()) goStep(3);
    } else if (R.step === 3) {
      if (!$("#chkA1").checked || !$("#chkA2").checked) { $("#err3").textContent = "Debes leer y aceptar ambos anexos."; return; }
      if (!$("#chkDatos").checked) { $("#err3").textContent = "Necesitamos tu autorización para tratar los datos de la atención."; return; }
      $("#err3").textContent = "";
      crearReserva();
      goStep(4);
    } else if (R.step === 4) {
      if (R.reserva.estado === "pendiente_pago") {
        R.reserva.estado = "comprobante"; save();
        const b = D.banco;
        const subj = encodeURIComponent(`Comprobante ${R.reserva.codigo}`);
        const body = encodeURIComponent(`Hola, adjunto el comprobante de transferencia.\n\nCódigo: ${R.reserva.codigo}\nMonto: ${CLP(R.reserva.monto)}\nNombre: ${R.reserva.cliente.nombre}\n`);
        $("#doneMsg").hidden = false;
        $("#btnSiguiente").textContent = "Cerrar";
        $("#doneMsg").scrollIntoView({ behavior: "smooth", block: "nearest" });
        window.location.href = `mailto:${b.email}?subject=${subj}&body=${body}`;
        renderList();
      } else dlg.close();
    }
  });

  function crearReserva() {
    if (R.reserva) return;
    const s = D.servicios[R.serv], f = form;
    R.reserva = {
      codigo: makeCode(), nurse: R.nurse, serv: R.serv, fecha: R.fecha, hora: R.hora, monto: s.precio,
      estado: "pendiente_pago", creada: Date.now(), expira: Date.now() + 2 * 60 * 60 * 1000,
      cliente: { nombre: f.nombre.value.trim(), rut: fmtRut(f.rut.value), telefono: f.telefono.value.trim(), email: f.email.value.trim(), direccion: f.direccion.value.trim(), comuna: f.comuna.value, paciente: f.paciente.value.trim() },
      aceptoAnexos: new Date().toISOString()
    };
    store.reservas.push(R.reserva); save();
    renderPago(); renderList();
  }

  function renderPago() {
    const r = R.reserva, b = D.banco, n = nurseById(r.nurse), s = D.servicios[r.serv];
    $("#payCodigo").textContent = r.codigo;
    $$(".code-inline").forEach((x) => { x.textContent = r.codigo; });
    $("#payEmail").textContent = b.email;
    $("#doneNurse").textContent = n.nombre;
    $("#payResumen").innerHTML = `<span>Servicio: <b>${esc(s.nombre)}</b></span><span>Cuándo: <b>${relDia(r.fecha)} · ${r.hora}</b></span><span>Con: <b>${esc(n.nombre)}</b></span><span>Total: <b>${CLP(r.monto)}</b></span>`;
    const rows = [
      ["Banco", b.banco], ["Tipo de cuenta", b.tipo], ["N° de cuenta", b.numero], ["Titular", b.titular],
      ["RUT", b.rut], ["Correo", b.email], ["Monto", String(r.monto)], ["Comentario", r.codigo]
    ];
    $("#payDatos").innerHTML = rows.map(([k, v], i) => `<div class="copy-row${k === "Comentario" || k === "Monto" ? " hl" : ""}"><dt>${k}</dt><dd>${k === "Monto" ? CLP(r.monto) : esc(v)}</dd><button type="button" class="copy-btn" data-copy="${i}">Copiar</button></div>`).join("");
    $("#payDatos").onclick = (e) => { const btn = e.target.closest("[data-copy]"); if (btn) copy(rows[btn.dataset.copy][1], btn); };
    $("#btnCopiarTodo").onclick = (e) => copy(rows.map(([k, v]) => `${k}: ${v}`).join("\n"), e.currentTarget);
  }

  dlg.addEventListener("close", () => { renderList(); });

  /* ---------------- Acceso equipo (simulación Google) ---------------- */
  const dlgEq = $("#dlgEquipo");
  let sesion = null; // id de enfermera o "coord"
  const gIcon = `<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;
  const mask = (n) => { const [a, b] = n.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(" "); return `${a}.${b[0]}•••@gmail.com`; };

  function openEquipo() { renderEquipo(); dlgEq.showModal(); }
  $("#btnEquipo").addEventListener("click", openEquipo);
  $("#btnEquipo2").addEventListener("click", openEquipo);

  function renderEquipo(chooser = false) {
    const body = $("#eqBody");
    if (!sesion) {
      body.innerHTML = `<div class="eq-login">
        <div>
          <h3>Tu agenda, en tu propio Google Calendar</h3>
          <p>Cada enfermera entra con su cuenta de Google. Vittoria lee los bloques marcados como <b>"Disponible Vittoria"</b> en su calendario personal y solo publica esas horas en el mapa.</p>
          <p>Puedes pausar tu agenda cuando quieras y las reservas confirmadas aparecen solas en tu calendario.</p>
          <p class="eq-note">Demo: el inicio de sesión está simulado. En el sitio real se usa el acceso oficial de Google y Vittoria nunca ve tu contraseña.</p>
        </div>
        <div>
          ${chooser ? `<p><b>Elige una cuenta</b> para continuar a Vittoria</p>
          <ul class="acc-list">
            ${D.enfermeras.map((n) => `<li><button class="acc" data-login="${n.id}" type="button"><img src="${n.foto}" alt=""><span><b>${esc(n.nombre)}</b><small>${mask(n.nombre)}</small></span></button></li>`).join("")}
            <li><button class="acc" data-login="coord" type="button"><span class="av">V</span><span><b>Coordinación Vittoria</b><small>${D.banco.email} · verificación de pagos</small></span></button></li>
          </ul>` : `<button class="gbtn" id="gLogin" type="button">${gIcon} Continuar con Google</button>`}
        </div>
      </div>`;
      const g = $("#gLogin"); if (g) g.onclick = () => renderEquipo(true);
      $$("[data-login]", body).forEach((b) => b.addEventListener("click", () => { sesion = b.dataset.login; renderEquipo(); }));
      return;
    }
    if (sesion === "coord") return renderCoord();
    renderNursePanel();
  }

  function renderNursePanel() {
    const n = nurseById(sesion), body = $("#eqBody"), on = agendaOn(n.id), days = nextDays();
    const mias = store.reservas.filter((r) => r.nurse === n.id && r.estado !== "liberada").sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    body.innerHTML = `<div class="eq-panel">
      <div class="eq-top">
        <div class="eq-user"><img src="${n.foto}" alt=""><div><b>${esc(n.nombre)}</b><small>${mask(n.nombre)}</small><br><span class="gcal-badge">● Sincronizado con Google Calendar</span></div></div>
        <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
          <label class="toggle"><input type="checkbox" id="tgAgenda" ${on ? "checked" : ""}> Agenda ${on ? "activa" : "pausada"}</label>
          <button class="btn btn-ghost btn-sm" data-logout type="button">Cerrar sesión</button>
        </div>
      </div>
      <h4>Mi disponibilidad · próximos 7 días</h4>
      <div class="week${on ? "" : " is-paused"}"><table>
        <thead><tr><th></th>${days.map((k) => `<th>${fmtDia(k, { weekday: "short", day: "numeric" })}</th>`).join("")}</tr></thead>
        <tbody>${D.horarios.map((t) => `<tr><td>${t}</td>${days.map((k) => {
          const r = slotReserva(n.id, k, t);
          if (r) return `<td><button class="cell ${r.estado === "confirmada" ? "ok" : "res"}" type="button" title="${r.codigo}">${r.estado === "confirmada" ? "Confirmada" : "Por pagar"}</button></td>`;
          if (isPast(k, t)) return `<td><button class="cell busy" type="button" disabled>—</button></td>`;
          const free = calFree(n.id, k, t);
          return `<td><button class="cell ${free ? "free" : "busy"}" data-cell="${k}_${t}" type="button">${free ? "Disponible" : "Ocupada"}</button></td>`;
        }).join("")}</tr>`).join("")}</tbody>
      </table></div>
      <div class="legend"><span><i style="background:var(--teal-100)"></i>Disponible (se ve en el mapa)</span><span><i style="background:#EEF0F4"></i>Ocupada</span><span><i style="background:#FFE9C7"></i>Reserva esperando pago</span><span><i style="background:var(--navy)"></i>Confirmada</span></div>
      <h4>Mis próximas atenciones</h4>
      ${mias.length ? `<table class="res-table"><thead><tr><th>Código</th><th>Cuándo</th><th>Servicio</th><th>Paciente</th><th>Estado</th></tr></thead><tbody>
        ${mias.map((r) => `<tr><td><b class="code-inline">${r.codigo}</b></td><td>${relDia(r.fecha)} ${r.hora}</td><td>${D.servicios[r.serv].corto}</td><td>${esc(r.cliente.paciente)} · ${esc(r.cliente.comuna)}</td><td>${estadoTag(r)}</td></tr>`).join("")}
      </tbody></table>` : `<p class="eq-note">Aún no tienes reservas. Haz una reserva de prueba desde el mapa y aparecerá aquí.</p>`}
      <p class="eq-note" style="margin-top:16px">En el sitio real, al tocar una celda se crea o borra un evento "Disponible Vittoria" en tu Google Calendar. Tus otros eventos personales nunca se muestran; Vittoria solo ve si estás libre u ocupada.</p>
    </div>`;
    $("#tgAgenda").onchange = (e) => { store.activa[n.id] = e.target.checked; save(); renderNursePanel(); renderList(); toast(e.target.checked ? "Agenda activa: ya apareces en el mapa" : "Agenda pausada: no recibirás nuevas reservas"); };
    $$("[data-cell]", body).forEach((c) => c.addEventListener("click", () => {
      const key = c.dataset.cell; const [k, t] = key.split("_");
      store.agenda[n.id] = store.agenda[n.id] || {};
      store.agenda[n.id][key] = !calFree(n.id, k, t);
      save(); renderNursePanel(); renderList();
    }));
    $("[data-logout]", body).onclick = () => { sesion = null; renderEquipo(); };
  }

  function estadoTag(r) {
    const map = { pendiente_pago: "Esperando pago", comprobante: "Comprobante recibido", confirmada: "Confirmada", liberada: "Liberada" };
    return `<span class="estado ${r.estado}">${map[r.estado]}</span>`;
  }

  function renderCoord() {
    expireReservas();
    const body = $("#eqBody");
    const lista = [...store.reservas].sort((a, b) => b.creada - a.creada);
    const porVerificar = lista.filter((r) => r.estado === "pendiente_pago" || r.estado === "comprobante").length;
    body.innerHTML = `<div class="eq-panel">
      <div class="eq-top">
        <div class="eq-user"><span class="av av-lg">V</span><div><b>Coordinación Vittoria</b><small>${D.banco.email}</small><br><span class="gcal-badge">${porVerificar} ${porVerificar === 1 ? "pago" : "pagos"} por verificar</span></div></div>
        <button class="btn btn-ghost btn-sm" data-logout type="button">Cerrar sesión</button>
      </div>
      <p class="eq-note">🔒 <b>Regla de oro:</b> confirma una hora solo cuando el abono aparece en la cartola o la app del banco con el monto exacto y el código en el comentario. Un comprobante en PDF o imagen se puede falsificar y nunca basta por sí solo.</p>
      ${lista.length ? `<div style="overflow-x:auto"><table class="res-table"><thead><tr><th>Código</th><th>Cliente</th><th>Atención</th><th>Monto</th><th>Estado</th><th></th></tr></thead><tbody>
        ${lista.map((r) => `<tr>
          <td><b class="code-inline">${r.codigo}</b></td>
          <td>${esc(r.cliente.nombre)}<br><small class="muted">${esc(r.cliente.rut)}</small></td>
          <td>${D.servicios[r.serv].corto} · ${relDia(r.fecha)} ${r.hora}<br><small class="muted">${esc(nurseById(r.nurse).nombre)}</small></td>
          <td><b>${CLP(r.monto)}</b></td>
          <td>${estadoTag(r)}</td>
          <td><div class="acts">${r.estado === "pendiente_pago" || r.estado === "comprobante"
            ? `<button class="btn btn-primary btn-sm" data-ok="${r.codigo}" type="button">Abono visto en cartola ✓</button><button class="btn btn-ghost btn-sm" data-free="${r.codigo}" type="button">Liberar</button>` : ""}</div></td>
        </tr>`).join("")}
      </tbody></table></div>` : `<p class="eq-note" style="margin-top:14px">No hay reservas todavía. Haz una reserva de prueba desde el mapa para ver cómo llega aquí.</p>`}
    </div>`;
    $$("[data-ok]", body).forEach((b) => b.onclick = () => { const r = store.reservas.find((x) => x.codigo === b.dataset.ok); r.estado = "confirmada"; save(); renderCoord(); renderList(); toast(`${r.codigo} confirmada · se avisa al cliente y a la enfermera`); });
    $$("[data-free]", body).forEach((b) => b.onclick = () => { const r = store.reservas.find((x) => x.codigo === b.dataset.free); r.estado = "liberada"; save(); renderCoord(); renderList(); toast(`${r.codigo} liberada · la hora vuelve a estar disponible`); });
    $("[data-logout]", body).onclick = () => { sesion = null; renderEquipo(); };
  }

  /* ---------------- Carrusel hero ---------------- */
  (() => {
    const root = $("#heroCarousel"); if (!root) return;
    const slides = $$(".slide", root), dots = $$('.car-dots [role="tab"]', root), pauseBtn = $(".car-pause", root);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let i = 0, timer = null, paused = reduce, hover = false;
    function go(n) {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => {
        const on = k === i; s.classList.toggle("is-on", on); s.setAttribute("aria-hidden", on ? "false" : "true");
        $$("a, button", s).forEach((el) => { if (on) el.removeAttribute("tabindex"); else el.setAttribute("tabindex", "-1"); });
      });
      dots.forEach((d, k) => d.setAttribute("aria-selected", k === i ? "true" : "false"));
      restart();
    }
    function restart() { clearInterval(timer); if (!paused && !hover) timer = setInterval(() => go(i + 1), 7000); }
    $(".prev", root).addEventListener("click", () => go(i - 1));
    $(".next", root).addEventListener("click", () => go(i + 1));
    dots.forEach((d, k) => d.addEventListener("click", () => go(k)));
    pauseBtn.addEventListener("click", () => {
      paused = !paused; pauseBtn.textContent = paused ? "▶" : "❚❚";
      pauseBtn.setAttribute("aria-label", paused ? "Reanudar carrusel" : "Pausar carrusel"); restart();
    });
    if (reduce) { pauseBtn.textContent = "▶"; pauseBtn.setAttribute("aria-label", "Reanudar carrusel"); }
    root.addEventListener("mouseenter", () => { hover = true; restart(); });
    root.addEventListener("mouseleave", () => { hover = false; restart(); });
    root.addEventListener("focusin", () => { hover = true; restart(); });
    root.addEventListener("focusout", () => { hover = false; restart(); });
    root.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") go(i - 1); if (e.key === "ArrowRight") go(i + 1); });
    let x0 = null, y0 = null;
    root.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    root.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(i + (dx < 0 ? 1 : -1));
      x0 = null;
    });
    go(0);
  })();

  /* ---------------- Inicio ---------------- */
  renderList();
  map.fitBounds(L.latLngBounds(D.enfermeras.map((n) => [n.lat, n.lng])).pad(0.08));
  setInterval(renderList, 60 * 1000);
})();
