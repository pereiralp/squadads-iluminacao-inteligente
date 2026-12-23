/** Gráficos de energia. Os valores são simulados: ainda não existem no banco. */
import { $ } from "./formato.js";

/* =================== ENERGIA SIMULADA ===================
 Modelo determinístico coerente: consumo = solar direta + bateria usada + rede.
 A geração excedente pode carregar a bateria ou ficar sem uso (não é consumo).
 Tudo é calculado em kWh, sem consultas a servidor. */
let energyPeriod = "semana";
const energyCharts = {};
const numPt = (n) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(n);
const energyInputs = {
  dia: {
    labels: Array.from(
      { length: 24 },
      (_, i) => String(i).padStart(2, "0") + "h",
    ),
    cons: [
      2.6, 2.3, 2.2, 2.1, 2.1, 2.3, 2.9, 3.6, 4, 4.3, 4.5, 4.7, 4.8, 4.7, 4.6,
      4.7, 5, 5.5, 5.7, 5.6, 5.2, 4.4, 3.7, 3.1,
    ],
    sun: [
      0, 0, 0, 0, 0, 0, 0.4, 1.2, 2.6, 4.1, 5.2, 6.3, 6.9, 6.7, 5.8, 4.8, 3.6,
      2.1, 0.8, 0.1, 0, 0, 0, 0,
    ],
  },
  semana: {
    labels: ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"],
    cons: [42, 44, 43, 46, 49, 45, 41],
    sun: [33, 39, 34, 45, 46, 42, 37],
  },
  mes: {
    labels: Array.from({ length: 30 }, (_, i) =>
      String(i + 1).padStart(2, "0"),
    ),
    cons: Array.from(
      { length: 30 },
      (_, i) => 38 + ((i * 7) % 11) + Math.round(3 * Math.sin(i * 0.7)),
    ),
    sun: Array.from(
      { length: 30 },
      (_, i) => 31 + ((i * 5) % 18) + Math.round(5 * Math.cos(i * 0.55)),
    ),
  },
};
function energyModel(period = energyPeriod) {
  const input = energyInputs[period],
    cons = input.cons,
    sun = input.sun;
  const solarDirect = cons.map((v, i) => Math.min(sun[i], v * 0.68));
  const batteryUse = cons.map((v, i) =>
    Math.min(v - solarDirect[i], v * 0.1),
  );
  const grid = cons.map((v, i) =>
    Math.max(0, v - solarDirect[i] - batteryUse[i]),
  );
  const solarStore = cons.map((v, i) =>
    Math.min(Math.max(0, sun[i] - solarDirect[i]), v * 0.14),
  );
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const totals = {
    consumption: sum(cons),
    generation: sum(sun),
    direct: sum(solarDirect),
    battery: sum(batteryUse),
    grid: sum(grid),
    stored: sum(solarStore),
  };
  let level = 58;
  const batteryLevel = cons.map((v, i) => {
    level = Math.max(
      15,
      Math.min(98, level + (solarStore[i] - batteryUse[i]) * 0.62),
    );
    return Math.round(level * 10) / 10;
  });
  return { ...input, solarDirect, batteryUse, grid, batteryLevel, totals };
}
function animateCount(el, to, unit = "kWh") {
  if (!el) return;
  const prev = Number(el.dataset.number || 0),
    finish = performance.now(),
    duration = 480;
  el.dataset.number = String(to);
  const reduce = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (reduce) {
    el.textContent = numPt(to) + " " + unit;
    return;
  }
  const frame = (now) => {
    if (!el.isConnected || Number(el.dataset.number) !== to) return;
    const t = Math.min(1, (now - finish) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = numPt(prev + (to - prev) * eased) + " " + unit;
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function renderEnergyMetrics() {
  const m = energyModel(),
    t = m.totals;
  const variations = [4.8, -3.2, 2.4, -6.1];
  const rows = [
    [
      "Geração solar",
      t.generation,
      variations[0],
      "Potência fotovoltaica acumulada",
    ],
    ["Consumo total", t.consumption, variations[1], "Demanda das luminárias"],
    ["Armazenada", t.stored, variations[2], "Carga estimada no período"],
    ["Rede elétrica", t.grid, variations[3], "Suprimento complementar"],
  ];
  const saldo = t.generation - t.consumption;
  rows.push([
    "Saldo solar",
    Math.abs(saldo),
    null,
    saldo >= 0 ? "Superávit de geração" : "Déficit de geração",
  ]);
  const host = $("energyMetrics");
  // Não recria os contadores em cada simulação de falha.
  if (host.dataset.period !== energyPeriod) {
    host.innerHTML = rows
      .map(
        (r, i) =>
          `<div class="card"><div class="label">${r[0]}</div><div class="number" data-energy-value="${i}">0 kWh</div><small>${r[2] === null ? (saldo >= 0 ? "▲ Sobra" : "▼ Déficit") : `<span class="${r[2] >= 0 ? "kpi-up" : "kpi-down"}">${r[2] >= 0 ? "▲" : "▼"} ${numPt(Math.abs(r[2]))}%</span> vs. período anterior`}</small><small>${r[3]}</small></div>`,
      )
      .join("");
    host.dataset.period = energyPeriod;
  }
  host
    .querySelectorAll("[data-energy-value]")
    .forEach((node, i) => animateCount(node, rows[i][1]));
  const org = $("energyOriginLegend");
  if (org)
    org.innerHTML = [
      ["Solar direta", t.direct, "#e5b449"],
      ["Rede elétrica", t.grid, "#2e91ce"],
      ["Bateria", t.battery, "#43c6ef"],
    ]
      .map(
        (r) =>
          `<span class="origin-key"><i style="background:${r[2]}"></i>${r[0]} ${numPt(r[1])} kWh</span>`,
      )
      .join("");
  document.querySelectorAll("[data-period]").forEach((b) => {
    b.classList.toggle("active", b.dataset.period === energyPeriod);
    b.setAttribute("aria-pressed", String(b.dataset.period === energyPeriod));
  });
}
function chartOptions(unit = "kWh") {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    animation: { duration: 440 },
    plugins: {
      legend: {
        display: true,
        labels: {
          color: "#bdd7e5",
          usePointStyle: true,
          boxWidth: 10,
          padding: 20,
        },
      },
      tooltip: {
        backgroundColor: "#102b41",
        borderColor: "#3b6e87",
        borderWidth: 1,
        titleColor: "#f1f8ff",
        bodyColor: "#d4e9f4",
        padding: 12,
        callbacks: {
          label: (item) =>
            `${item.dataset.label}: ${numPt(item.parsed.y ?? item.parsed)} ${unit}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: "#94b1c6", maxTicksLimit: 11 },
      },
      y: {
        beginAtZero: true,
        grid: { color: "rgba(138,184,214,.11)" },
        ticks: { color: "#94b1c6", callback: (v) => numPt(v) + " " + unit },
        title: { display: true, text: unit, color: "#a8c8d9" },
      },
    },
  };
}
function createOrUpdateChart(key, canvas, config) {
  if (!window.Chart || !$(canvas)) return false;
  const chart = energyCharts[key];
  if (chart) {
    chart.data.labels = config.data.labels;
    chart.data.datasets = config.data.datasets;
    chart.update();
    return true;
  }
  energyCharts[key] = new Chart($(canvas).getContext("2d"), config);
  return true;
}
export function renderEnergyCharts() {
  if (!window.Chart) {
    for (const id of [
      "energyComboCanvas",
      "energyOriginCanvas",
      "energyBatteryCanvas",
      "dashboardEnergyCanvas",
    ]) {
      const el = $(id);
      if (el && !el.parentNode.querySelector(".chart-unavailable"))
        el.insertAdjacentHTML(
          "afterend",
          '<p class="muted chart-unavailable">Gráficos indisponíveis: verifique a conexão com o CDN Chart.js.</p>',
        );
    }
    return;
  }
  const m = energyModel(),
    gold = "#e5b449",
    blue = "#2e91ce",
    cyan = "#43c6ef";
  if ($("energia").classList.contains("active")) {
    renderEnergyMetrics();
    const o = chartOptions();
    createOrUpdateChart("combo", "energyComboCanvas", {
      type: "bar",
      data: {
        labels: m.labels,
        datasets: [
          {
            type: "bar",
            label: "Consumo",
            data: m.cons,
            backgroundColor: "rgba(46,145,206,.75)",
            borderRadius: 5,
            order: 2,
          },
          {
            type: "line",
            label: "Geração solar",
            data: m.sun,
            borderColor: gold,
            backgroundColor: gold,
            borderWidth: 3,
            pointRadius: 2,
            tension: 0.32,
            order: 1,
          },
        ],
      },
      options: o,
    });
    const t = m.totals;
    createOrUpdateChart("origin", "energyOriginCanvas", {
      type: "doughnut",
      data: {
        labels: ["Solar direta", "Rede elétrica", "Bateria"],
        datasets: [
          {
            data: [t.direct, t.grid, t.battery],
            backgroundColor: [gold, blue, cyan],
            borderWidth: 0,
            spacing: 4,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "72%",
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: { label: (i) => `${i.label}: ${numPt(i.parsed)} kWh` },
          },
        },
      },
    });
    const opts = chartOptions("%");
    opts.scales.y.min = 0;
    opts.scales.y.max = 100;
    opts.scales.y.title.text = "Carga (%)";
    createOrUpdateChart("battery", "energyBatteryCanvas", {
      type: "line",
      data: {
        labels: m.labels,
        datasets: [
          {
            label: "Nível da bateria",
            data: m.batteryLevel,
            borderColor: cyan,
            backgroundColor: "rgba(67,198,239,.14)",
            fill: true,
            tension: 0.34,
            pointRadius: 2,
            borderWidth: 3,
          },
        ],
      },
      options: opts,
    });
  }
  if ($("dashboard").classList.contains("active")) {
    const week = energyModel("semana");
    const opts = chartOptions();
    opts.plugins.legend.labels.padding = 12;
    createOrUpdateChart("dashboard", "dashboardEnergyCanvas", {
      type: "bar",
      data: {
        labels: week.labels,
        datasets: [
          {
            label: "Consumo",
            data: week.cons,
            backgroundColor: "rgba(46,145,206,.85)",
            borderRadius: 4,
          },
          {
            label: "Geração solar",
            data: week.sun,
            backgroundColor: "rgba(229,180,73,.9)",
            borderRadius: 4,
          },
        ],
      },
      options: opts,
    });
  }
}

/** Gráfico semanal do painel geral, com valores fixos ilustrativos. */
function desenharDesempenho() {
  const consumo = [55, 65, 59, 72, 62, 69, 75],
    solar = [28, 36, 48, 43, 63, 59, 72],
    x = (i) => 65 + i * 110,
    y = (v) => 172 - (v - 15) * 1.9,
    points = (a) => a.map((v, i) => `${x(i)},${y(v)}`).join(" "),
    labels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  $("performanceGraph").innerHTML =
    `<svg class="performance-svg" viewBox="0 0 750 225" preserveAspectRatio="none" role="img" aria-label="Gráfico ilustrativo semanal de consumo e geração solar"><defs><linearGradient id="graphFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4ccdf5" stop-opacity=".18"/><stop offset="100%" stop-color="#4ccdf5" stop-opacity="0"/></linearGradient></defs>${[35, 70, 105, 140, 175].map((v) => `<line class="gridline" x1="52" y1="${v}" x2="725" y2="${v}"/>`).join("")}<polygon class="graph-fill" points="${points(solar)} 725,185 65,185"/><polyline class="line-consume" points="${points(consumo)}"/><polyline class="line-solar" points="${points(solar)}"/>${solar.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.6" fill="#57d2f7"/>`).join("")}${labels.map((t, i) => `<text class="axis-label" x="${x(i)}" y="213" text-anchor="middle">${t}</text>`).join("")}</svg>`;
}

export function iniciarEnergia() {
  desenharDesempenho();
  document.querySelectorAll("[data-period]").forEach((b) =>
    b.addEventListener("click", () => {
      energyPeriod = b.dataset.period;
      renderEnergyCharts();
    }),
  );
}
