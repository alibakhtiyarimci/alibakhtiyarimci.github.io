(() => {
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
        backgroundColor: "#ffffff",
        scale: Math.min(window.devicePixelRatio || 1, 2),
        useCORS: true,
        logging: false,
        onclone: (clonedDocument) => clonedDocument.documentElement.classList.add("capture-mode")
      });
      const now = new Date();
      const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
      const link = document.createElement("a");
      link.download = `rasmesh-cost-report-${stamp}.png`;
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
