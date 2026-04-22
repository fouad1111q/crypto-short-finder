const elements = {
  confidenceRange: document.getElementById("confidenceRange"),
  confidenceValue: document.getElementById("confidenceValue"),
  riskRange: document.getElementById("riskRange"),
  riskValue: document.getElementById("riskValue"),
  refreshButton: document.getElementById("refreshButton"),
  providerLabel: document.getElementById("providerLabel"),
  updatedAtLabel: document.getElementById("updatedAtLabel"),
  overview: document.getElementById("overview"),
  signalsTable: document.getElementById("signalsTable"),
  detailContent: document.getElementById("detailContent")
};

const state = {
  payload: null,
  selectedSymbol: null
};

function formatCompactNumber(value) {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1
  }).format(value);
}

function formatPrice(value) {
  const digits = value >= 1000 ? 0 : value >= 1 ? 2 : 4;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(value);
}

function renderOverview(payload) {
  const metrics = [
    { label: "Assets scanned", value: payload.overview.assetsScanned },
    { label: "High-conviction setups", value: payload.overview.highConvictionSetups },
    { label: "Average confidence", value: `${payload.overview.averageConfidence}%` }
  ];

  elements.overview.innerHTML = metrics
    .map(
      (metric) => `
        <article class="metric">
          <p class="metric-label">${metric.label}</p>
          <p class="metric-value">${metric.value}</p>
        </article>
      `
    )
    .join("");
}

function renderDetail(signal) {
  if (!signal) {
    elements.detailContent.className = "detail-empty";
    elements.detailContent.textContent = "No setup matched the current filters.";
    return;
  }

  elements.detailContent.className = "";
  elements.detailContent.innerHTML = `
    <div class="detail-layout">
      <div class="detail-topline">
        <div>
          <h3>${signal.pair}</h3>
          <p class="setup-copy">${signal.thesis}</p>
        </div>
        <span class="badge">${signal.confidence}% confidence</span>
      </div>

      <div class="detail-kpis">
        <div class="kpi">
          <span class="metric-label">Entry</span>
          <strong>$${formatPrice(signal.entry)}</strong>
        </div>
        <div class="kpi">
          <span class="metric-label">Stop</span>
          <strong>$${formatPrice(signal.stop)}</strong>
        </div>
        <div class="kpi">
          <span class="metric-label">Target</span>
          <strong>$${formatPrice(signal.target)}</strong>
        </div>
        <div class="kpi">
          <span class="metric-label">Reward to risk</span>
          <strong>${signal.rewardToRisk.toFixed(2)}x</strong>
        </div>
      </div>

      <div class="detail-kpis">
        <div class="kpi">
          <span class="metric-label">RSI 14</span>
          <strong>${signal.rsi14.toFixed(1)}</strong>
        </div>
        <div class="kpi">
          <span class="metric-label">Volume surge</span>
          <strong>${signal.volumeSurge.toFixed(2)}x</strong>
        </div>
        <div class="kpi">
          <span class="metric-label">Trend gap</span>
          <strong class="${signal.trendGap < 0 ? "negative" : "positive"}">${signal.trendGap.toFixed(1)}%</strong>
        </div>
        <div class="kpi">
          <span class="metric-label">Risk</span>
          <strong>${signal.risk}/10</strong>
        </div>
      </div>

      <div>
        <p class="eyebrow">Why it made the list</p>
        <ul class="reason-list">${signal.reasons.map((reason) => `<li>${reason}</li>`).join("")}</ul>
      </div>

      <div>
        <p class="eyebrow">Warnings</p>
        <ul class="warning-list">${
          signal.warnings.length ? signal.warnings.map((warning) => `<li>${warning}</li>`).join("") : "<li>No major warning flags in the current model.</li>"
        }</ul>
      </div>
    </div>
  `;
}

function renderTable(payload) {
  if (!payload.signals.length) {
    elements.signalsTable.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">No setups met the current confidence and risk filters.</td>
      </tr>
    `;
    renderDetail(null);
    return;
  }

  if (!state.selectedSymbol || !payload.signals.some((signal) => signal.symbol === state.selectedSymbol)) {
    state.selectedSymbol = payload.signals[0].symbol;
  }

  elements.signalsTable.innerHTML = payload.signals
    .map(
      (signal) => `
        <tr data-symbol="${signal.symbol}" class="${signal.symbol === state.selectedSymbol ? "active" : ""}">
          <td>${signal.pair}</td>
          <td>${signal.confidence}%</td>
          <td><span class="badge">${signal.thesis}</span></td>
          <td>$${formatPrice(signal.price)}</td>
          <td class="${signal.dayChange < 0 ? "negative" : "positive"}">${signal.dayChange.toFixed(1)}%</td>
          <td>${signal.rsi14.toFixed(1)}</td>
          <td>${signal.rewardToRisk.toFixed(2)}x</td>
        </tr>
      `
    )
    .join("");

  elements.signalsTable.querySelectorAll("tr[data-symbol]").forEach((row) => {
    row.addEventListener("click", () => {
      state.selectedSymbol = row.dataset.symbol;
      renderTable(state.payload);
    });
  });

  const selectedSignal = payload.signals.find((signal) => signal.symbol === state.selectedSymbol);
  renderDetail(selectedSignal);
}

async function loadSignals() {
  elements.refreshButton.disabled = true;
  elements.refreshButton.textContent = "Refreshing...";

  const minConfidence = elements.confidenceRange.value;
  const maxRisk = elements.riskRange.value;
  elements.confidenceValue.textContent = minConfidence;
  elements.riskValue.textContent = maxRisk;

  const response = await fetch(`/api/signals?minConfidence=${minConfidence}&maxRisk=${maxRisk}`);
  const payload = await response.json();

  state.payload = payload;
  elements.providerLabel.textContent = payload.provider;
  elements.updatedAtLabel.textContent = new Date(payload.generatedAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });

  renderOverview(payload);
  renderTable(payload);

  elements.refreshButton.disabled = false;
  elements.refreshButton.textContent = "Refresh scan";
}

elements.confidenceRange.addEventListener("input", () => {
  elements.confidenceValue.textContent = elements.confidenceRange.value;
});

elements.riskRange.addEventListener("input", () => {
  elements.riskValue.textContent = elements.riskRange.value;
});

elements.refreshButton.addEventListener("click", loadSignals);
elements.confidenceRange.addEventListener("change", loadSignals);
elements.riskRange.addEventListener("change", loadSignals);

loadSignals();
setInterval(loadSignals, 45000);
