/* Bilingual visualization of the planar, quasi-static contact exercise. */
(function (scope) {
  "use strict";

  const document = scope.document;
  const model = scope.EmbodiedLabModels;
  if (!document || !model?.offCenterContact) return;

  const defaults = model.offCenterContactDefaults;
  const millimetersPerMeter = 1000;

  function mount(root) {
    if (root.dataset.ocMounted) return;
    root.dataset.ocMounted = "true";

    const zh = root.dataset.lang === "zh";
    root.lang = zh ? "zh" : "en";
    const t = (en, cn) => zh ? cn : en;
    const halfSpacingMm = defaults.halfSpacingM * millimetersPerMeter;
    const exampleOffsetMm = defaults.centerOffsetM * millimetersPerMeter;
    const presets = [
      ["left", -exampleOffsetMm, t(`Left ${exampleOffsetMm} mm`, `左移 ${exampleOffsetMm} mm`)],
      ["center", 0, t("Center", "居中")],
      ["offset", exampleOffsetMm, t(`Right ${exampleOffsetMm} mm`, `右移 ${exampleOffsetMm} mm`)],
    ];
    const sides = {
      left: t("Left", "左触点"),
      right: t("Right", "右触点"),
      total: t("Total", "合计"),
    };

    root.innerHTML = `
      <div class="oc-presets" role="group" aria-label="${t("Mass position", "质心位置")}">
        ${presets.map(([id, mm, label]) =>
          `<button type="button" data-oc-preset="${id}" data-mm="${mm}">${label}</button>`).join("")}
        <button type="button" data-oc-reset>${t("Reset", "重置")}</button>
      </div>
      <div class="oc-controls">
        <label>
          <span>${t("Center-of-mass offset", "质心横向偏移")} <span data-oc-offset-value aria-hidden="true"></span></span>
          <input type="range" data-oc-offset min="${-halfSpacingMm}" max="${halfSpacingMm}" step="1" value="${exampleOffsetMm}">
        </label>
        <label>
          <span>${t("Normal force per finger", "单指夹紧力")} <span data-oc-normal-value aria-hidden="true"></span></span>
          <input type="range" data-oc-normal min="0" max="5" step="0.01" value="${defaults.normalPerFingerN}">
        </label>
      </div>
      <div class="oc-diagram" aria-hidden="true">
        <b class="oc-share oc-share--left" data-oc-share="left"></b>
        <b class="oc-share oc-share--right" data-oc-share="right"></b>
        <div class="oc-object"></div>
        <div class="oc-midline"></div>
        <div class="oc-finger oc-finger--left">→</div>
        <div class="oc-finger oc-finger--right">←</div>
        <div class="oc-contact oc-contact--left">
          <span class="oc-arrow oc-arrow--up" data-oc-arrow="left">f<sub>L</sub></span>
        </div>
        <div class="oc-contact oc-contact--right">
          <span class="oc-arrow oc-arrow--up" data-oc-arrow="right">f<sub>R</sub></span>
        </div>
        <div class="oc-com">
          <span class="oc-arrow oc-arrow--down">W</span>
        </div>
      </div>
      <p class="oc-conclusion" role="status" data-oc-conclusion></p>
      <p class="oc-caption">
        ${t("Upward arrows show required friction. The downward arrow shows weight.",
          "向上箭头表示所需摩擦力，向下箭头表示重力。")}
        ${t("Margin = limit − demand.", "余量 = 上限 − 所需。")}
        ${t(`Mass ${defaults.massKg} kg · friction coefficient ${defaults.frictionCoefficient} · contact spacing ${2 * halfSpacingMm} mm.`,
          `质量 ${defaults.massKg} kg · 摩擦系数 ${defaults.frictionCoefficient} · 两触点间距 ${2 * halfSpacingMm} mm。`)}
      </p>
      <table class="oc-values">
        <thead><tr>
          <th scope="col">${t("Contact", "触点")}</th>
          <th scope="col">${t("Demand (N)", "所需 (N)")}</th>
          <th scope="col">${t("Limit (N)", "上限 (N)")}</th>
          <th scope="col">${t("Margin (N)", "余量 (N)")}</th>
        </tr></thead>
        <tbody>
          ${Object.entries(sides).map(([id, label]) => `
            <tr data-oc-row="${id}">
              <th scope="row">${label}</th>
              <td data-oc-cell="required"></td>
              <td data-oc-cell="capacity"></td>
              <td data-oc-cell="margin"></td>
            </tr>`).join("")}
        </tbody>
      </table>
      <div class="oc-threshold">
        <span data-oc-threshold></span>
        <div class="oc-probes">
          <button type="button" data-oc-below></button>
          <button type="button" data-oc-fit></button>
        </div>
      </div>
      <p class="oc-moment" data-oc-moment></p>
    `;

    const find = selector => root.querySelector(selector);
    const offset = find("[data-oc-offset]");
    const normal = find("[data-oc-normal]");
    const conclusion = find("[data-oc-conclusion]");
    const diagram = find(".oc-diagram");
    const probes = root.querySelectorAll("[data-oc-below], [data-oc-fit]");
    const presetButtons = root.querySelectorAll("[data-oc-preset]");
    const cells = Array.from(root.querySelectorAll("[data-oc-row]"), row => ({
      row,
      required: row.querySelector('[data-oc-cell="required"]'),
      capacity: row.querySelector('[data-oc-cell="capacity"]'),
      margin: row.querySelector('[data-oc-cell="margin"]'),
    }));
    const arrows = Array.from(root.querySelectorAll("[data-oc-arrow]"));

    function render() {
      const centerOffsetMm = Number(offset.value);
      const centerOffsetM = centerOffsetMm / millimetersPerMeter;
      const normalPerFingerN = Number(normal.value);
      const result = model.offCenterContact({ ...defaults, centerOffsetM, normalPerFingerN });
      const {
        weightN, capacityPerFingerN, leftRequiredN, rightRequiredN,
        totalMarginN, leftMarginN, rightMarginN, hasForceBalance, hasStaticBalance, minimumNormalN,
      } = result;

      const format = value => model.formatNumber(value, 4);
      const signed = (value, digits = 4) => `${value > 0 ? "+" : ""}${model.formatNumber(value, digits)}`;
      const ratio = centerOffsetMm / halfSpacingMm;
      const normalText = `${model.formatNumber(normalPerFingerN)} N`;
      const offsetText = `${centerOffsetMm > 0 ? "+" : ""}${centerOffsetMm} mm`;
      offset.setAttribute("aria-valuetext", offsetText);
      normal.setAttribute("aria-valuetext", normalText);
      find("[data-oc-offset-value]").textContent = offsetText;
      find("[data-oc-normal-value]").textContent = normalText;
      presetButtons.forEach(button => {
        button.setAttribute("aria-pressed", Number(button.dataset.mm) === centerOffsetMm);
      });
      // For the fixed mass, spacing and friction, the exact threshold has at most five decimals.
      const minimum = Number(minimumNormalN.toFixed(5));
      const step = Number(normal.step);
      const sufficientStep = Math.ceil(minimum / step);
      find("[data-oc-threshold]").textContent = t(
        `Minimum per finger · ${minimum} N`, `单指法向力下限 · ${minimum} N`,
      );
      probes.forEach(button => {
        const stepIndex = sufficientStep - (button.hasAttribute("data-oc-below") ? 1 : 0);
        const setting = model.formatNumber(stepIndex * step);
        button.dataset.normal = setting;
        button.textContent = t(`Try ${setting} N`, `试 ${setting} N`);
        button.setAttribute("aria-pressed", Number(setting) === normalPerFingerN);
      });
      const leftShare = model.formatNumber(100 * leftRequiredN / weightN, 2);
      const rightShare = model.formatNumber(100 * rightRequiredN / weightN, 2);
      find('[data-oc-share="left"]').textContent = `${sides.left} ${Number(leftShare)}%`;
      find('[data-oc-share="right"]').textContent = `${sides.right} ${Number(rightShare)}%`;
      find("[data-oc-moment]").textContent = `d/a = ${ratio} · ` + t(
        `Weight moment about the midpoint: ${signed(-weightN * centerOffsetM, 5)} N·m (counterclockwise positive).`,
        `重力绕两触点中点的力矩为 ${signed(-weightN * centerOffsetM, 5)} N·m，逆时针为正。`,
      );

      diagram.style.setProperty("--oc-com-x", `${50 + 30 * ratio}%`);
      diagram.toggleAttribute("data-no-force", normalPerFingerN === 0);
      const perSide = [
        [leftRequiredN, capacityPerFingerN, leftMarginN],
        [rightRequiredN, capacityPerFingerN, rightMarginN],
        [weightN, 2 * capacityPerFingerN, totalMarginN],
      ];
      perSide.forEach(([required, capacity, margin], index) => {
        const row = cells[index];
        row.required.textContent = format(required);
        row.capacity.textContent = format(capacity);
        row.margin.textContent = signed(margin);
        row.row.toggleAttribute("data-deficit", margin < 0);
      });
      [leftRequiredN, rightRequiredN].forEach((required, index) => {
        const arrow = arrows[index];
        arrow.style.setProperty("--oc-fraction", required / weightN);
        arrow.hidden = required === 0;
        arrow.toggleAttribute("data-deficit", perSide[index][2] < 0);
      });

      conclusion.dataset.state = hasStaticBalance ? "balanced" : hasForceBalance ? "local" : "total";
      const overloaded = leftMarginN < 0 ? sides.left : sides.right;
      const message = hasStaticBalance
        ? t("Both demands are within their limits. Static balance is possible.",
          "两个触点都满足摩擦上限，在此模型中存在静态平衡。")
        : hasForceBalance
          ? t(`Total friction is sufficient, but the ${overloaded.toLowerCase()} finger needs more than its limit.`,
            `总余量为正，但${overloaded}所需的摩擦力超限。`)
          : t("The two fingers together cannot support the weight.", "总摩擦容量小于重力。");
      if (conclusion.textContent !== message) conclusion.textContent = message;
    }

    offset.addEventListener("input", render);
    normal.addEventListener("input", render);
    probes.forEach(button => {
      button.addEventListener("click", () => {
        normal.value = button.dataset.normal;
        render();
      });
    });
    find("[data-oc-reset]").addEventListener("click", () => {
      normal.value = defaults.normalPerFingerN;
      offset.value = exampleOffsetMm;
      render();
    });
    presetButtons.forEach(button => {
      button.addEventListener("click", () => {
        offset.value = button.dataset.mm;
        render();
      });
    });
    render();
  }

  function initialize() {
    document.querySelectorAll("[data-off-center-contact]").forEach(mount);
  }

  if (typeof document$ !== "undefined") document$.subscribe(initialize);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, { once: true });
  else initialize();
})(typeof window !== "undefined" ? window : globalThis);
