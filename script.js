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
    { date: "۷ دی", ads: 0, incentive: 0, infra: 0, sms: 0, users: null },
    { date: "۸ دی", ads: 0, incentive: 0, infra: 0, sms: 0, users: null },
    { date: "۹ دی", ads: 0, incentive: 0, infra: 0, sms: 0, users: null }
  ];
  const chart = document.getElementById("dailyChart");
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
      segment.title = `${item.name}: ${amount.toFixed(2)} میلیارد ریال (${((amount / total) * 100).toFixed(1)}٪)`;
      if ((amount / total) * (total / max) > 0.105) {
        const share = document.createElement("span");
        share.textContent = `${Math.round((amount / total) * 100)}٪`;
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

  const drawLine = (svg, values, maxValue, fill = false) => {
    const width = svg.clientWidth;
    const height = svg.clientHeight;
    if (!width || !height) return;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.replaceChildren();
    const positions = values.map((value, index) => ({
      value,
      x: (index + 0.5) * width / values.length,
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
        title.textContent = `${daily[point.index].date}: ${number(point.value)} ${fill ? "میلیارد ریال تجمعی" : "کاربر جذب‌شده"}`;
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
  daily.reduce((sum, day) => {
    const total = series.reduce((daySum, item) => daySum + day[item.key], 0);
    cumulative.push(sum + total);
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
    const points = daily.map((day, index) => ({
      value: day.users,
      x: barPlots[index].getBoundingClientRect().left + barPlots[index].getBoundingClientRect().width / 2 - svgLeft,
      y: height - 5 - ((day.users || 0) / 10000) * (height - 12),
      index
    }));
    let segment = [];
    const addUsersSegment = () => {
      if (!segment.length) return;
      if (segment.length > 1) {
        const line = document.createElementNS(svgNS, "polyline");
        line.setAttribute("points", segment.map((point) => `${point.x},${point.y}`).join(" "));
        line.setAttribute("class", "users-line");
        userTrend.append(line);
      }
      segment.forEach((point) => {
        const circle = document.createElementNS(svgNS, "circle");
        circle.setAttribute("cx", point.x);
        circle.setAttribute("cy", point.y);
        circle.setAttribute("r", "2.8");
        circle.setAttribute("class", "users-point");
        const title = document.createElementNS(svgNS, "title");
        title.textContent = `${daily[point.index].date}: ${number(point.value)} کاربر جذب‌شده`;
        circle.append(title);
        userTrend.append(circle);
      });
      segment = [];
    };
    points.forEach((point) => {
      if (point.value === null) addUsersSegment();
      else segment.push(point);
    });
    addUsersSegment();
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
