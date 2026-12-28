(() => {
  const daily = [
    { date: "۲۳ آذر", ads: 36.275578, incentive: 0, infra: 70.15932, sms: 0, users: 2150 },
    { date: "۲۴ آذر", ads: 83.562832, incentive: 12.204, infra: 0, sms: 0, users: 6204 },
    { date: "۲۵ آذر", ads: 46.650524, incentive: 0, infra: 0, sms: 0, users: 5631 },
    { date: "۲۶ آذر", ads: 40.729942, incentive: 0, infra: 0, sms: 0, users: 8871 },
    { date: "۲۷ آذر", ads: 27.294886, incentive: 0, infra: 0, sms: 0, users: 9304 },
    { date: "۲۸ آذر", ads: 33.62634, incentive: 57.788, infra: 0, sms: 0, users: 5314 },
    { date: "۲۹ آذر", ads: 69.8125472, incentive: 88.098, infra: 0, sms: 6.233117264, users: 4903 },
    { date: "۳۰ آذر", ads: 49.6994946, incentive: 8.448, infra: 0, sms: 0, users: 3393 },
    { date: "۱ دی", ads: 24.951902, incentive: 7.974, infra: 0, sms: 0, users: 3004 },
    { date: "۲ دی", ads: 39.5395725, incentive: 0, infra: 0, sms: 0, users: 3895 },
    { date: "۳ دی", ads: 36.2796495, incentive: 0, infra: 0, sms: 0, users: 6141 },
    { date: "۴ دی", ads: 128.680263, incentive: 0, infra: 0, sms: 0, users: 9396 },
    { date: "۵ دی", ads: 0, incentive: 0, infra: 0, sms: 0, users: 6304 },
    { date: "۶ دی", ads: 0, incentive: 0, infra: 0, sms: 0, users: 1003 },
  ];
  const chart = document.getElementById("dailyChart");
  chart.style.setProperty("--day-count", daily.length);
  const max = 165;
  const series = [
    { key: "ads", name: "تبلیغات", color: "ads" },
    { key: "incentive", name: "مشوق ثبت‌نام", color: "incentive" },
    { key: "infra", name: "اپ و زیرساخت", color: "infra" },
    { key: "sms", name: "پیامک", color: "sms" }
  ];
  const number = (value) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 0 }).format(value);
  const decimal = (value) => new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(value);
  const svgNS = "http://www.w3.org/2000/svg";

  document.querySelectorAll(".mix > span").forEach((segment) => {
    const percentage = Number.parseFloat(segment.style.width);
    const label = document.createElement("span");
    label.className = "mix-label";
    label.textContent = `${decimal(percentage)}٪`;
    segment.append(label);
    if (label.getBoundingClientRect().width + 6 > segment.getBoundingClientRect().width) label.remove();
  });

  daily.forEach((day) => {
    const total = series.reduce((sum, item) => sum + day[item.key], 0);
    const group = document.createElement("div");
    group.className = "day-group";
    group.setAttribute("aria-label", `${day.date}؛ هزینه ${decimal(total)} میلیارد ریال`);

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
      segment.style.height = `${(amount / total) * 100}%`;
      segment.title = `${item.name}: ${decimal(amount)} میلیارد ریال (${decimal((amount / total) * 100)}٪)`;
      if ((amount / total) * (total / max) > 0.105) {
        const share = document.createElement("span");
        share.textContent = `${number(Math.round((amount / total) * 100))}٪`;
        segment.append(share);
      }
      bar.append(segment);
    });
    plot.append(bar);

    const date = document.createElement("span");
    date.className = "day-date";
    date.textContent = day.date;
    group.append(plot, date);
    chart.append(group);
  });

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
      line.setAttribute("class", fill ? "cumulative-line" : "users-line");
      if (fill && segment.length > 1) {
        const area = document.createElementNS(svgNS, "polygon");
        area.setAttribute("points", `${segment[0].x},${height} ${segment.map((point) => `${point.x},${point.y}`).join(" ")} ${segment[segment.length - 1].x},${height}`);
        area.setAttribute("class", "cumulative-area");
        svg.append(area);
      }
      svg.append(line);
      segment.forEach((point) => {
        const circle = document.createElementNS(svgNS, "circle");
        circle.setAttribute("cx", point.x);
        circle.setAttribute("cy", point.y);
        circle.setAttribute("r", fill ? "2.2" : "2.8");
        circle.setAttribute("class", fill ? "cumulative-point" : "users-point");
        const title = document.createElementNS(svgNS, "title");
        title.textContent = `${daily[point.index].date}: ${decimal(point.value)} ${fill ? "میلیارد ریال تجمعی" : "کاربر جذب‌شده"}`;
        circle.append(title);
        svg.append(circle);
      });
      segment = [];
    };
    positions.forEach((point, index) => {
      point.index = index;
      if (point.value === null) addSegment();
      else segment.push(point);
    });
    addSegment();
  };

  const userTrend = document.getElementById("userTrend");
  const cumulativeChart = document.getElementById("cumulativeChart");
  const cumulative = [];
  const cumulativeUsers = [];
  let acquired = 0;
  daily.reduce((sum, day) => {
    const total = series.reduce((daySum, item) => daySum + day[item.key], 0);
    cumulative.push(sum + total);
    acquired += day.users || 0;
    cumulativeUsers.push(acquired);
    return sum + total;
  }, 0);
  const renderTrends = () => {
    const width = userTrend.clientWidth;
    const height = userTrend.clientHeight;
    if (!width || !height) return;
    userTrend.setAttribute("viewBox", `0 0 ${width} ${height}`);
    userTrend.replaceChildren();
    const barPlots = [...chart.querySelectorAll(".bar-plot")];
    const svgLeft = userTrend.getBoundingClientRect().left;
    daily.forEach((day, index) => {
      if (day.users === null) return;
      const box = barPlots[index].getBoundingClientRect();
      const center = box.left + box.width / 2 - svgLeft;
      const barWidth = Math.max(5, Math.min(14, box.width * 0.48));
      const barHeight = Math.max(2, (day.users / 10000) * (height - 9));
      const barTop = height - 4 - barHeight;
      const rect = document.createElementNS(svgNS, "rect");
      rect.setAttribute("x", center - barWidth / 2);
      rect.setAttribute("y", barTop);
      rect.setAttribute("width", barWidth);
      rect.setAttribute("height", barHeight);
      rect.setAttribute("rx", "3");
      rect.setAttribute("class", "users-bar");
      const title = document.createElementNS(svgNS, "title");
      title.textContent = `${day.date}: ${number(day.users)} کاربر جذب‌شده`;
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
        y: box.top - chartRect.top + box.height * (1 - cumulativeUsers[index] / 80000)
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
      title.textContent = `${daily[index].date}: ${number(cumulativeUsers[index])} کاربر تجمعی`;
      circle.append(title);
      cumulativeSvg.append(circle);
    });
    drawLine(cumulativeChart, cumulative, 900, true);
  };
  renderTrends();
  window.addEventListener("resize", renderTrends);

  const button = document.getElementById("exportPng");
  const label = button.querySelector(".export-label");
  const pad = (value) => String(value).padStart(2, "0");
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
      const now = new Date();
      const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
      const link = document.createElement("a");
      link.download = `rasmesh-finance-report-${stamp}.png`;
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
})();
