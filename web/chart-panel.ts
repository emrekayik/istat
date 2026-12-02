import type { ChartInfo } from "../src/core/charts";
import { ChartHistory, chartToCsv, renderChart } from "./chart-history";

/** Viewer state is independent of interpreter environments and survives script runs. */
export function setupChartPanel(t: (key: string) => string, download: (name: string, data: string | Uint8Array, mime: string) => void) {
  const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const history = new ChartHistory();
  const panel = get("chart-panel"), canvas = get("chart-svg"), title = get("chart-title");
  const toggle = get<HTMLButtonElement>("chart-toggle");
  const consoleView = get<HTMLButtonElement>("console-view");
  const output = get("output");
  const variables = get("variables-panel"), variablesButton = get("variables-view");
  const select = get<HTMLSelectElement>("chart-select");
  const previous = get<HTMLButtonElement>("chart-previous"), next = get<HTMLButtonElement>("chart-next");
  const theme = get<HTMLSelectElement>("chart-theme");
  const grid = get<HTMLInputElement>("chart-grid-toggle");
  const zoomReset = get("chart-zoom-reset");
  const expand = get("chart-expand");
  const info = get("chart-info");
  variables.hidden = true;
  let zoom = 1, expanded = false, currentSvg = "";
  theme.value = "dark";
  grid.checked = true;

  const filename = (extension: string) => `${(history.current?.title || `istat-${history.current?.kind ?? "chart"}`).replace(/[^\p{L}\p{N}._-]+/gu, "-").slice(0, 100)}.${extension}`;
  function label(): void {
    toggle.textContent = t("studio.showChart");
    output.hidden = !panel.hidden || !variables.hidden;
    toggle.setAttribute("aria-pressed", String(!panel.hidden));
    consoleView.setAttribute("aria-pressed", String(panel.hidden && variables.hidden));
    variablesButton.setAttribute("aria-pressed", String(!variables.hidden));
  }
  function setExpanded(value: boolean): void {
    expanded = value;
    panel.classList.toggle("is-expanded", value);
    expand.textContent = t(value ? "chart.collapse" : "chart.expand");
    expand.setAttribute("aria-expanded", String(value));
  }
  function render(): void {
    const chart = history.current;
    select.replaceChildren();
    for (const [i, entry] of history.charts.entries()) {
      const option = document.createElement("option");
      option.value = String(i);
      option.textContent = `${i + 1}. ${entry.title || t(`chart.kind.${entry.kind}`)}`;
      select.append(option);
    }
    select.value = String(history.index);
    previous.disabled = history.index <= 0;
    next.disabled = history.index >= history.charts.length - 1;
    toggle.hidden = !chart;
    if (!chart) { panel.hidden = true; setExpanded(false); label(); return; }
    title.textContent = chart.title || t(`chart.kind.${chart.kind}`);
    currentSvg = renderChart(chart, { theme: theme.value === "light" ? "light" : "dark", grid: grid.checked });
    const width = canvas.clientWidth, height = canvas.clientHeight;
    canvas.innerHTML = width >= 240 && height >= 160
      ? renderChart(chart, { theme: theme.value === "light" ? "light" : "dark", grid: grid.checked, width, height })
      : currentSvg;
    canvas.dataset.theme = theme.value;
    canvas.style.setProperty("--chart-zoom", String(zoom));
    zoomReset.textContent = `${Math.round(zoom * 100)}%`;
    const count = chart.kind === "box" || chart.kind === "violin" ? chart.groups.reduce((n,g)=>n+g.length,0) : chart.kind === "histogram" ? chart.bins.length : chart.kind === "bar" ? chart.values.length : chart.points.length;
    info.textContent = `${history.index + 1} / ${history.charts.length} · ${count} ${t(chart.kind === "histogram" ? "chart.bins" : "chart.points")} · ${t("chart.tooltipHint")}`;
    expand.textContent = t(expanded ? "chart.collapse" : "chart.expand");
    label();
  }
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => { if (history.current && !panel.hidden) render(); }).observe(canvas);
  }
  const move = (index: number) => { history.select(index); zoom = 1; render(); };
  previous.addEventListener("click", () => move(history.index - 1));
  next.addEventListener("click", () => move(history.index + 1));
  select.addEventListener("change", () => move(Number(select.value)));
  theme.addEventListener("change", render);
  grid.addEventListener("change", render);
  expand.addEventListener("click", () => setExpanded(!expanded));
  toggle.addEventListener("click", () => { variables.hidden = true; panel.hidden = false; label(); });
  variablesButton.addEventListener("click", () => { panel.hidden = true; variables.hidden = false; setExpanded(false); label(); });
  consoleView.addEventListener("click", () => { variables.hidden = true; panel.hidden = true; setExpanded(false); label(); });
  const setZoom = (value: number) => { zoom = Math.max(1, Math.min(4, value)); canvas.style.setProperty("--chart-zoom", String(zoom)); zoomReset.textContent = `${Math.round(zoom * 100)}%`; };
  get("chart-zoom-in").addEventListener("click", () => setZoom(zoom + 0.25));
  get("chart-zoom-out").addEventListener("click", () => setZoom(zoom - 0.25));
  zoomReset.addEventListener("click", () => setZoom(1));
  window.addEventListener("keydown", (event) => { if (event.key === "Escape") setExpanded(false); });
  get("chart-download").addEventListener("click", () => { if (history.current) download(filename("svg"), currentSvg, "image/svg+xml"); });
  get("chart-download-csv").addEventListener("click", () => { if (history.current) download(filename("csv"), chartToCsv(history.current), "text/csv;charset=utf-8"); });
  const pngButton = get<HTMLButtonElement>("chart-download-png");
  pngButton.addEventListener("click", async () => {
    if (!history.current || pngButton.disabled) return;
    pngButton.disabled = true;
    const name = filename("png");
    const svg = currentSvg;
    const background = theme.value === "light" ? "#ffffff" : "#111827";
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error(t("chart.exportError"))); image.src = url; });
      const target = document.createElement("canvas");
      target.width = image.naturalWidth * 2; target.height = image.naturalHeight * 2;
      const context = target.getContext("2d");
      if (!context) throw new Error(t("chart.exportError"));
      context.fillStyle = background; context.fillRect(0, 0, target.width, target.height);
      context.drawImage(image, 0, 0, target.width, target.height);
      const blob = await new Promise<Blob | null>((resolve) => target.toBlob(resolve, "image/png"));
      if (!blob) throw new Error(t("chart.exportError"));
      download(name, new Uint8Array(await blob.arrayBuffer()), "image/png");
    } catch (error) { info.textContent = error instanceof Error ? error.message : String(error); }
    finally { URL.revokeObjectURL(url); pngButton.disabled = false; }
  });
  function clear(): void { history.clear(); currentSvg = ""; canvas.replaceChildren(); render(); }
  get("chart-clear").addEventListener("click", clear);
  return {
    setTheme(value: "light" | "dark") { theme.value = value; render(); },
    showConsole() { variables.hidden = true; panel.hidden = true; setExpanded(false); label(); },
    add(charts: readonly ChartInfo[], reveal = true) {
      if (!charts.length) return;
      history.add(charts); zoom = 1; if (reveal) { variables.hidden = true; panel.hidden = false; } render();
    },
    clear,
    refresh: render,
  };
}
