 (async () => {
  const report = await new Promise((resolve, reject) => {
    if (window.RASMESH_REPORT_DATA) return resolve(window.RASMESH_REPORT_DATA);
    const dataScript = document.createElement("script");
    dataScript.src = new URL("data/report-data.js", document.baseURI).href;
    dataScript.onload = () => window.RASMESH_REPORT_DATA
      ? resolve(window.RASMESH_REPORT_DATA)
      : reject(new Error("Generated dashboard data is empty"));
    dataScript.onerror = () => reject(new Error("Generated dashboard data could not be loaded"));
    document.head.append(dataScript);
  });
  const tomansPerBillion = 1_000_000_000;
  const daily = report.daily.map((day) => {
    const costs = Object.fromEntries(Object.entries(day.costs).map(([key, value]) => [key, value / tomansPerBillion]));
    return {
      ...day,
      costs,
      ...costs,
      total: day.total / tomansPerBillion,
      cumulativeAcquisitionCost: day.cumulativeAcquisitionCost / tomansPerBillion,
      cumulativeCacMillion: day.cumulativeCacToman === null ? null : day.cumulativeCacToman / 1_000_000
    };
  });
  const series = report.categories;
  const summary = {
    ...report.summary,
    categoryTotals: Object.fromEntries(Object.entries(report.summary.categoryTotals).map(([key, value]) => [key, value / tomansPerBillion])),
    totalCost: report.summary.totalCost / tomansPerBillion,
    cacMillion: report.summary.cacToman / 1_000_000,
    chartMax: report.summary.chartMax / tomansPerBillion,
  };
  const accounting = Object.fromEntries(Object.entries(report.accounting).map(([key, value]) => [key, value / tomansPerBillion]));
  const chart = document.getElementById("dailyChart");
  chart.style.setProperty("--day-count", daily.length);
  const max = summary.chartMax;
  const number = (value) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 0 }).format(value);
  const decimal = (value) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(value);
  const precise = (value) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 }).format(value);
  const tri = (value) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 3 }).format(value);
  const svgNS = "http://www.w3.org/2000/svg";

  const reportDate = document.getElementById("reportDate");
  reportDate.textContent = `آخرین به‌روزرسانی: ${report.reportDateLabel}`;
  reportDate.dataset.state = "ready";
  document.getElementById("totalCost").textContent = precise(summary.totalCost);
  document.getElementById("advertisingCost").textContent = precise(summary.categoryTotals.ads || 0);
  document.getElementById("totalUsers").textContent = number(summary.totalUsers);
  document.getElementById("cac").textContent = tri(summary.cacMillion);
  document.getElementById("opexAmount").textContent = `${precise(accounting.opex)} میلیارد تومان`;
  document.getElementById("capexAmount").textContent = `${tri(accounting.capex)} میلیارد تومان`;
  document.getElementById("developmentAmount").textContent = `${precise(accounting.unclassifiedDevelopment)} میلیارد تومان`;

  const legend = document.getElementById("costLegend");
  const mix = document.getElementById("costMix");
  const breakdown = document.getElementById("breakdownList");
  series.forEach((item) => {
    const key = item.key;
    const total = summary.categoryTotals[key] || 0;
    const share = summary.categoryShares[key] || 0;
    const legendItem = document.createElement("span");
    const dot = document.createElement("i");
    dot.className = `dot ${item.color}`;
    legendItem.append(dot, document.createTextNode(item.name));
    legend.append(legendItem);

    const mixSegment = document.createElement("span");
    mixSegment.className = `mix-${item.color}`;
    mixSegment.style.width = `${share}%`;
    mixSegment.dataset.costKey = key;
    mix.append(mixSegment);

    const row = document.createElement("div");
    const rowDot = document.createElement("i");
    rowDot.className = `dot ${item.color}`;
    const rowName = document.createElement("span");
    rowName.textContent = item.name;
    const rowTotal = document.createElement("b");
    rowTotal.append(document.createTextNode(precise(total) + " "));
    const rowUnit = document.createElement("small");
    rowUnit.textContent = "میلیارد تومان";
    rowTotal.append(rowUnit);
    const rowShare = document.createElement("em");
    rowShare.textContent = `${precise(share)}٪`;
    row.append(rowDot, rowName, rowTotal, rowShare);
    breakdown.append(row);
  });

  const setAxis = (selector, values, format = number) => {
    const axis = document.querySelector(selector);
    axis.replaceChildren(...values.map((value) => {
      const tick = document.createElement("span");
      tick.textContent = format(value);
      return tick;
    }));
  };
  setAxis("#costAxis", [max, Math.round(max * 2 / 3), Math.round(max / 3), 0]);
  setAxis("#usersAxis", [summary.usersMax, Math.round(summary.usersMax / 2), 0]);
  const validCacValues = daily.map((day) => day.cumulativeCacMillion).filter((value) => value !== null);
  const cacMax = Math.max(0.5, Math.ceil(Math.max(...validCacValues, 0.5) * 2) / 2);
  setAxis("#cacAxis", [cacMax, cacMax / 2, 0], precise);
  const cacDates = document.getElementById("cacDates");
  const dateIndexes = [0];
  for (let index = 7; index < daily.length - 1; index += 7) dateIndexes.push(index);
  if (daily.length > 1) dateIndexes.push(daily.length - 1);
  [...new Set(dateIndexes)].forEach((index) => {
    const tick = document.createElement("span");
    tick.textContent = daily[index].label;
    tick.style.left = `${((index + 0.5) / daily.length) * 100}%`;
    cacDates.append(tick);
  });
  const tooltip = document.createElement("div");
  tooltip.className = "chart-tooltip";
  tooltip.id = "chartTooltip";
  tooltip.setAttribute("role", "tooltip");
  tooltip.hidden = true;
  document.body.append(tooltip);

  const placeTooltip = (anchor, event) => {
    const rect = anchor.getBoundingClientRect();
    const x = event?.clientX ?? (rect.left + rect.width / 2);
    const y = event?.clientY ?? rect.top;
    tooltip.hidden = false;
    const bounds = tooltip.getBoundingClientRect();
    const left = Math.max(8, Math.min(x + 12, window.innerWidth - bounds.width - 8));
    const top = y - bounds.height - 12 > 8 ? y - bounds.height - 12 : Math.min(y + 14, window.innerHeight - bounds.height - 8);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${Math.max(8, top)}px`;
  };
  const showTooltip = (anchor, title, rows, event) => {
    if (tooltip._anchor && tooltip._anchor !== anchor) tooltip._anchor.classList.remove("tooltip-active");
    if (tooltip._groupAnchor && tooltip._groupAnchor !== anchor) tooltip._groupAnchor.classList.remove("tooltip-active");
    const dayGroup = anchor.closest?.(".day-group");
    if (tooltip._groupAnchor && tooltip._groupAnchor !== dayGroup) tooltip._groupAnchor.classList.remove("tooltip-active");
    anchor.classList.add("tooltip-active");
    if (dayGroup && dayGroup !== anchor) dayGroup.classList.add("tooltip-active");
    tooltip._groupAnchor = dayGroup && dayGroup !== anchor ? dayGroup : null;
    tooltip._anchor = anchor;
    tooltip.replaceChildren();
    const heading = document.createElement("strong");
    heading.className = "chart-tooltip-title";
    heading.textContent = title;
    tooltip.append(heading);
    rows.forEach(([labelText, valueText, color]) => {
      const row = document.createElement("div");
      row.className = "chart-tooltip-row";
      const labelCell = document.createElement("span");
      labelCell.className = "chart-tooltip-label";
      if (color) {
        const dot = document.createElement("i");
        dot.className = "tooltip-dot";
        dot.style.backgroundColor = `var(--${color})`;
        labelCell.append(dot);
      }
      labelCell.append(document.createTextNode(labelText));
      const valueCell = document.createElement("b");
      valueCell.textContent = valueText;
      row.append(labelCell, valueCell);
      tooltip.append(row);
    });
    placeTooltip(anchor, event);
  };
  const hideTooltip = () => {
    tooltip._anchor?.classList.remove("tooltip-active");
    tooltip._groupAnchor?.classList.remove("tooltip-active");
    tooltip._anchor = null;
    tooltip._groupAnchor = null;
    tooltip.hidden = true;
  };

  const totalRegistered = summary.totalCost;
  const categoryTotals = summary.categoryTotals;
  const showMixTooltip = (segment, event) => {
    const item = series.find(({ key }) => key === segment.dataset.costKey);
    if (!item) return;
    const amount = categoryTotals[item.key];
    const share = summary.categoryShares[item.key] || 0;
    showTooltip(segment, item.name, [
      ["هزینهٔ ثبت‌شده", `${precise(amount)} میلیارد تومان`, item.color],
      ["سهم از کل", `${precise(share)}٪`],
      ["کل هزینهٔ ثبت‌شده", `${precise(totalRegistered)} میلیارد تومان`]
    ], event);
  };

  document.querySelectorAll(".mix > span").forEach((segment) => {
    const percentage = Number.parseFloat(segment.style.width);
    const label = document.createElement("span");
    label.className = "mix-label";
    label.textContent = `${decimal(percentage)}٪`;
    segment.append(label);
    segment.tabIndex = 0;
    segment.setAttribute("aria-label", `${series.find(({ key }) => key === segment.dataset.costKey)?.name || ""}: ${precise(percentage)} درصد از هزینهٔ ثبت‌شده`);
    segment.setAttribute("aria-describedby", tooltip.id);
    if (label.getBoundingClientRect().width + 6 > segment.getBoundingClientRect().width) label.remove();
  });
  mix.addEventListener("pointerover", (event) => {
    const segment = event.target.closest(".mix > span");
    if (segment && !segment.contains(event.relatedTarget)) showMixTooltip(segment, event);
  });
  mix.addEventListener("pointermove", (event) => {
    const segment = event.target.closest(".mix > span");
    if (!segment) return;
    if (tooltip._anchor !== segment) showMixTooltip(segment, event);
    else placeTooltip(segment, event);
  });
  mix.addEventListener("pointerout", (event) => {
    if (!mix.contains(event.relatedTarget)) hideTooltip();
  });
  mix.addEventListener("focusin", (event) => {
    const segment = event.target.closest(".mix > span");
    if (segment) { tooltip._anchor = segment; showMixTooltip(segment); }
  });
  mix.addEventListener("focusout", (event) => { if (!mix.contains(event.relatedTarget)) hideTooltip(); });

  daily.forEach((day) => {
    const total = day.total;
    const group = document.createElement("div");
    group.className = "day-group";
    group.setAttribute("aria-label", `${day.label}؛ هزینه ${decimal(total)} میلیارد تومان`);
    group.tabIndex = 0;
    group.setAttribute("aria-describedby", tooltip.id);

    const plot = document.createElement("div");
    plot.className = "bar-plot";
    const totalLabel = document.createElement("span");
    totalLabel.className = "bar-total";
    totalLabel.textContent = total ? decimal(total) : "—";
    totalLabel.style.bottom = `${Math.min((total / max) * 100, 100)}%`;
    plot.append(totalLabel);

    const bar = document.createElement("div");
    bar.className = "stacked-bar";
    bar.style.height = `${Math.max((total / max) * 100, total ? 1.5 : 0)}%`;
    series.forEach((item) => {
      const amount = day[item.key];
      if (!amount) return;
      const segment = document.createElement("div");
      segment.className = `segment ${item.color}`;
      segment.style.height = `${day.costShares[item.key]}%`;
      segment.tabIndex = 0;
      segment.dataset.costKey = item.key;
      segment.setAttribute("aria-label", `${item.name}: ${precise(amount)} میلیارد تومان، ${precise(day.costShares[item.key])} درصد`);
      segment.setAttribute("aria-describedby", tooltip.id);
      if (day.costShares[item.key] * (total / max) / 100 > 0.105) {
        const share = document.createElement("span");
        share.textContent = `${number(Math.round(day.costShares[item.key]))}٪`;
        segment.append(share);
      }
      bar.append(segment);
    });
    plot.append(bar);

    const date = document.createElement("span");
    date.className = "day-date";
    date.textContent = day.label;
    group.append(plot, date);
    chart.append(group);
  });

  const showDailyTooltip = (target, event) => {
    const group = target.closest(".day-group");
    if (!group) return;
    const index = [...chart.querySelectorAll(".day-group")].indexOf(group);
    const day = daily[index];
    const selected = target.closest(".segment");
    const rows = selected
      ? (() => {
          const item = series.find(({ key }) => key === selected.dataset.costKey);
          const amount = day[item.key];
          return [
            ["هزینهٔ این سرفصل", `${precise(amount)} میلیارد تومان`, item.color],
            ["سهم از هزینهٔ روز", `${precise(day.costShares[item.key])}٪`],
            ["کل هزینهٔ روز", `${precise(day.total)} میلیارد تومان`],
            ["کاربران جذب‌شده", `${number(day.users ?? 0)} نفر`]
          ];
        })()
      : [
          ...series.filter((item) => day[item.key] > 0).map((item) => [item.name, `${precise(day[item.key])} میلیارد تومان · ${precise(day.costShares[item.key])}٪`, item.color]),
          ["جمع هزینهٔ روز", `${precise(day.total)} میلیارد تومان`],
          ["کاربران جذب‌شده", `${number(day.users ?? 0)} نفر`]
        ];
    showTooltip(selected || group, day.label, rows, event);
    tooltip._anchor = selected || group;
  };
  chart.addEventListener("pointerover", (event) => {
    const target = event.target.closest(".segment, .day-group");
    if (target && !target.contains(event.relatedTarget)) showDailyTooltip(target, event);
  });
  chart.addEventListener("pointermove", (event) => {
    const target = event.target.closest(".segment, .day-group");
    if (!target) return;
    if (tooltip._anchor !== (target.closest(".segment") || target)) showDailyTooltip(target, event);
    else placeTooltip(tooltip._anchor, event);
  });
  chart.addEventListener("pointerout", (event) => {
    if (!chart.contains(event.relatedTarget)) hideTooltip();
  });
  chart.addEventListener("focusin", (event) => {
    const target = event.target.closest(".segment, .day-group");
    if (target) showDailyTooltip(target);
  });
  chart.addEventListener("focusout", (event) => { if (!chart.contains(event.relatedTarget)) hideTooltip(); });

  const drawLine = (svg, values, maxValue, fill = false, reverseX = false) => {
    const width = svg.clientWidth;
    const height = svg.clientHeight;
    if (!width || !height) return;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.replaceChildren();
    const positions = values.map((value, index) => ({
      value,
      x: reverseX ? width - (index + 0.5) * width / values.length : (index + 0.5) * width / values.length,
      y: height - 5 - (value / maxValue) * (height - 12)
    }));
    let segment = [];
    const addSegment = () => {
      if (!segment.length) return;
      const line = document.createElementNS(svgNS, "polyline");
      line.setAttribute("points", segment.map((point) => `${point.x},${point.y}`).join(" "));
      line.setAttribute("class", fill ? "cac-line" : "users-line");
      if (fill && segment.length > 1) {
        const area = document.createElementNS(svgNS, "polygon");
        area.setAttribute("points", `${segment[0].x},${height} ${segment.map((point) => `${point.x},${point.y}`).join(" ")} ${segment[segment.length - 1].x},${height}`);
        area.setAttribute("class", "cac-area");
        svg.append(area);
      }
      svg.append(line);
      segment.forEach((point) => {
        const pointDay = daily[point.index];
        const mark = document.createElementNS(svgNS, "g");
        mark.setAttribute("class", "cac-mark");
        mark.setAttribute("transform", `translate(${point.x} ${point.y})`);
        mark.setAttribute("data-cac-index", point.index);
        mark.setAttribute("tabindex", "0");
        mark.setAttribute("role", "img");
        mark.setAttribute("aria-label", `${pointDay.label}: CAC ${precise(point.value)} میلیون تومان به‌ازای کاربر`);
        mark.setAttribute("aria-describedby", tooltip.id);
        const hitArea = document.createElementNS(svgNS, "circle");
        hitArea.setAttribute("class", "cac-hit");
        hitArea.setAttribute("r", "9");
        const dot = document.createElementNS(svgNS, "circle");
        dot.setAttribute("class", "cac-point");
        dot.setAttribute("r", "2.5");
        mark.append(hitArea, dot);
        svg.append(mark);
      });
      segment = [];
    };
    positions.forEach((point, index) => {
      point.index = index;
      if (point.value === null) addSegment();
      else segment.push(point);
    });
    addSegment();
    const axisY = height - 1;
    const axis = document.createElementNS(svgNS, "line");
    axis.setAttribute("x1", "0");
    axis.setAttribute("x2", width);
    axis.setAttribute("y1", axisY);
    axis.setAttribute("y2", axisY);
    axis.setAttribute("class", "cac-x-axis");
    svg.append(axis);
    dateIndexes.forEach((index) => {
      const x = (index + 0.5) * width / values.length;
      const tick = document.createElementNS(svgNS, "line");
      tick.setAttribute("x1", x);
      tick.setAttribute("x2", x);
      tick.setAttribute("y1", axisY);
      tick.setAttribute("y2", axisY - 5);
      tick.setAttribute("class", "cac-x-tick");
      svg.append(tick);
    });
  };

  const userTrend = document.getElementById("userTrend");
  const cacChart = document.getElementById("cacChart");
  const cumulativeCac = daily.map((day) => day.cumulativeCacMillion);
  const cumulativeUsers = daily.map((day) => day.cumulativeUsers);
  const renderTrends = () => {
    hideTooltip();
    const width = userTrend.clientWidth;
    const height = userTrend.clientHeight;
    if (!width || !height) return;
    userTrend.setAttribute("viewBox", `0 0 ${width} ${height}`);
    userTrend.replaceChildren();
    const barPlots = [...chart.querySelectorAll(".bar-plot")];
    const svgLeft = userTrend.getBoundingClientRect().left;
    daily.forEach((day, index) => {
      const box = barPlots[index].getBoundingClientRect();
      const center = box.left + box.width / 2 - svgLeft;
      const barWidth = Math.max(5, Math.min(14, box.width * 0.48));
      const barHeight = Math.max(2, (day.users / summary.usersMax) * (height - 9));
      const barTop = height - 4 - barHeight;
      const rect = document.createElementNS(svgNS, "rect");
      rect.setAttribute("x", center - barWidth / 2);
      rect.setAttribute("y", barTop);
      rect.setAttribute("width", barWidth);
      rect.setAttribute("height", barHeight);
      rect.setAttribute("rx", "3");
      rect.setAttribute("class", "users-bar");
      const title = document.createElementNS(svgNS, "title");
      title.textContent = `${day.label}: ${number(day.users)} کاربر جذب‌شده`;
      rect.append(title);
      const value = document.createElementNS(svgNS, "text");
      value.setAttribute("x", center);
      value.setAttribute("y", Math.max(8, barTop - 2));
      value.setAttribute("text-anchor", "middle");
      value.setAttribute("class", "user-value");
      value.textContent = number(day.users);
      userTrend.append(rect, value);
    });
    const cumulativeSvg = document.getElementById("acquiredCumulativeChart");
    const chartRect = chart.getBoundingClientRect();
    cumulativeSvg.setAttribute("viewBox", `0 0 ${chart.clientWidth} ${chart.clientHeight}`);
    cumulativeSvg.replaceChildren();
    const cumulativePoints = daily.map((day, index) => {
      const box = barPlots[index].getBoundingClientRect();
      return {
        x: box.left + box.width / 2 - chartRect.left,
        y: box.top - chartRect.top + box.height * (1 - cumulativeUsers[index] / summary.usersMax)
      };
    });
    const cumulativeLine = document.createElementNS(svgNS, "polyline");
    cumulativeLine.setAttribute("points", cumulativePoints.map((point) => `${point.x},${point.y}`).join(" "));
    cumulativeLine.setAttribute("class", "acquired-cumulative-line");
    cumulativeSvg.append(cumulativeLine);
    cumulativePoints.forEach((point, index) => {
      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", point.x);
      circle.setAttribute("cy", point.y);
      circle.setAttribute("r", "2.5");
      circle.setAttribute("class", "acquired-cumulative-point");
      const title = document.createElementNS(svgNS, "title");
      title.textContent = `${daily[index].label}: ${number(cumulativeUsers[index])} کاربر تجمعی`;
      circle.append(title);
      cumulativeSvg.append(circle);
    });
    drawLine(cacChart, cumulativeCac, cacMax, true);
  };
  renderTrends();
  const showCacTooltip = (target, event) => {
    const mark = target.closest(".cac-mark");
    if (!mark) return;
    const day = daily[Number(mark.getAttribute("data-cac-index"))];
    showTooltip(mark, day.label, [
      ["CAC تا این روز", `${precise(day.cumulativeCacMillion)} میلیون تومان به‌ازای کاربر`, "teal"],
      ["هزینهٔ جذب تجمعی", `${precise(day.cumulativeAcquisitionCost)} میلیارد تومان`],
      ["کاربران جذب‌شدهٔ تجمعی", `${number(day.cumulativeUsers)} نفر`]
    ], event);
  };
  cacChart.addEventListener("pointerover", (event) => {
    const mark = event.target.closest(".cac-mark");
    if (mark && !mark.contains(event.relatedTarget)) showCacTooltip(mark, event);
  });
  cacChart.addEventListener("pointermove", (event) => {
    const mark = event.target.closest(".cac-mark");
    if (!mark) return;
    if (tooltip._anchor !== mark) showCacTooltip(mark, event);
    else placeTooltip(mark, event);
  });
  cacChart.addEventListener("pointerout", (event) => {
    if (!event.relatedTarget?.closest?.(".cac-mark")) hideTooltip();
  });
  cacChart.addEventListener("focusin", (event) => {
    const mark = event.target.closest(".cac-mark");
    if (mark) showCacTooltip(mark);
  });
  cacChart.addEventListener("focusout", (event) => {
    if (!event.relatedTarget?.closest?.(".cac-mark")) hideTooltip();
  });
  window.addEventListener("resize", renderTrends);

  const button = document.getElementById("exportPng");
  const label = button.querySelector(".export-label");
  button.addEventListener("click", async () => {
    if (typeof window.html2canvas !== "function") {
      label.textContent = "اتصال تصویر در دسترس نیست";
      window.setTimeout(() => { label.textContent = "دانلود تصویر"; }, 2600);
      return;
    }
    button.disabled = true;
    label.textContent = "در حال آماده‌سازی…";
    try {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const canvas = await window.html2canvas(document.querySelector(".page"), {
        backgroundColor: "#ffffff", scale: Math.min(window.devicePixelRatio || 1, 2), useCORS: true, logging: false,
        onclone: (clonedDocument) => clonedDocument.documentElement.classList.add("capture-mode")
      });
      const link = document.createElement("a");
      link.download = `rasmesh-finance-report-${report.reportDate}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (error) {
      console.error("Dashboard PNG export failed", error);
      label.textContent = "خروجی ناموفق بود";
      window.setTimeout(() => { label.textContent = "دانلود تصویر"; }, 2600);
    } finally {
      button.disabled = false;
      if (label.textContent === "در حال آماده‌سازی…") label.textContent = "دانلود تصویر";
    }
  });
})().catch((error) => {
  console.error("Dashboard data could not be loaded", error);
  const date = document.getElementById("reportDate");
  if (date) { date.textContent = "بارگذاری داده‌های گزارش ناموفق بود"; date.dataset.state = "error"; }
});
