/* A discrete, observation-indexed teaching model. No model or robot connection. */
(function (scope) {
  'use strict';

  const PERIOD_MS = 50;

  function handoff({ latencyMs, remaining, horizon }) {
    if (!Number.isInteger(latencyMs) || latencyMs < 0 || latencyMs > 600 ||
        !Number.isInteger(remaining) || remaining < 1 || remaining > 10 ||
        ![8, 12, 16].includes(horizon)) {
      throw new RangeError('Select 0–600 ms latency, 1–10 buffered steps and an 8/12/16 step horizon');
    }

    const delay = Math.ceil(latencyMs / PERIOD_MS);
    const lastTick = remaining + Math.max(horizon, delay);
    const result = { delay, lastTick, usable: Math.max(0, horizon - delay) };

    function run(observation) {
      const ready = observation + delay;
      return {
        observation,
        ready,
        waiting: Math.max(0, ready - remaining),
        ticks: Array.from({ length: lastTick + 1 }, (_, tick) => {
          if (tick < ready) {
            return tick < remaining ? { state: 'old', index: tick } : { state: 'waiting' };
          }
          const index = tick - observation;
          if (index < horizon) return { state: 'new', index };
          // With an expired replacement, an old prefix may still cover a slot.
          if (tick < remaining) return { state: 'old', index: tick };
          if (delay >= horizon) return { state: 'expired' };
          return { state: 'end' };
        }),
      };
    }

    return { ...result, serial: run(remaining), async: run(0) };
  }

  if (typeof module === 'object' && module.exports) module.exports = { PERIOD_MS, handoff };
  if (!scope.document) return;

  const document = scope.document;
  const controllers = new Set();

  function mount(root) {
    if (root.dataset.mounted) return;
    root.dataset.mounted = 'true';

    const zh = root.dataset.lang === 'zh';
    const t = (en, cn) => zh ? cn : en;
    const reducedMotion = scope.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const states = {
      old: t('Old queue', '旧队列'),
      waiting: t('Queue empty', '队列为空'),
      new: t('New chunk', '新动作块'),
      expired: t('New chunk expired', '新块已过期'),
      end: t('End of example', '示例结束'),
    };
    root.innerHTML = `
      <div class="ch-controls">
        <label>${t('Capture-to-ready delay', '观测到结果就绪的时延')}
          <input data-ch-latency type="range" min="0" max="600" step="10" value="200">
          <output data-ch-latency-value></output>
        </label>
        <label>${t('Actions left in old queue', '旧队列剩余动作步数')}
          <input data-ch-remaining type="range" min="1" max="10" value="6">
          <output data-ch-remaining-value></output>
        </label>
        <label>${t('New prediction horizon', '新块预测跨度')}
          <select data-ch-horizon>
            <option value="8">8</option><option value="12" selected>12</option><option value="16">16</option>
          </select>
        </label>
      </div>
      <div class="ch-timeline">
        <div class="ch-lane"><strong>${t('Serial', '串行')}</strong><div data-ch-serial class="ch-track" aria-hidden="true"></div></div>
        <div class="ch-lane"><strong>${t('Overlapped', '并行')}</strong><div data-ch-async class="ch-track" aria-hidden="true"></div></div>
      </div>
      <ul class="ch-legend">${Object.entries(states).map(([state, label]) =>
        `<li><span data-state="${state}" aria-hidden="true"></span>${label}</li>`).join('')}</ul>
      <label class="ch-scrub">${t('Playback time', '回放时刻')}
        <input data-ch-tick type="range" min="0" value="0">
        <output data-ch-tick-value></output>
      </label>
      <div class="ch-buttons">
        <button type="button" data-ch-play>${t('Play', '播放')}</button>
        <button type="button" data-ch-step>${t('Step', '单步')}</button>
        <button type="button" data-ch-reset>${t('Rewind', '回到开头')}</button>
      </div>
      <p data-ch-metrics class="ch-metrics"></p>
      <p data-ch-current aria-live="polite" class="ch-current"></p>
    `;

    const find = selector => root.querySelector(selector);
    const latency = find('[data-ch-latency]');
    const remaining = find('[data-ch-remaining]');
    const horizon = find('[data-ch-horizon]');
    const slider = find('[data-ch-tick]');
    const play = find('[data-ch-play]');
    const step = find('[data-ch-step]');
    const reset = find('[data-ch-reset]');
    const tracks = [find('[data-ch-serial]'), find('[data-ch-async]')];

    let simulation;
    let tick = 0;
    let timer;
    play.disabled = reducedMotion;

    function pause() {
      scope.clearInterval(timer);
      timer = undefined;
      play.textContent = reducedMotion ? t('Use Step', '请使用单步') : t('Play', '播放');
    }

    function drawTracks() {
      for (const [track, lane] of tracks.map((track, i) => [track, i ? simulation.async : simulation.serial])) {
        track.style.setProperty('--ch-slots', lane.ticks.length);
        track.replaceChildren(...lane.ticks.map(({ state }, i) => {
          const cell = document.createElement('span');
          cell.dataset.state = state;
          cell.title = `${i * PERIOD_MS} ms · ${states[state]}`;
          return cell;
        }));
      }
    }

    function describe(lane) {
      const { state, index } = lane.ticks[tick];
      const ageMs = (tick - lane.observation) * PERIOD_MS;
      if (state === 'new') return t(`a[${index}] from new chunk, observation age ${ageMs} ms`, `执行新块 a[${index}]，观测年龄 ${ageMs} ms`);
      if (state === 'old') return t(`old queued action ${index + 1}`, `执行旧队列第 ${index + 1} 步`);
      return states[state];
    }

    function showTick() {
      const ms = tick * PERIOD_MS;
      slider.value = tick;
      slider.setAttribute('aria-valuetext', `${ms} ms`);
      find('[data-ch-tick-value]').textContent = `${ms} ms`;
      for (const track of tracks) {
        track.querySelector('[data-current]')?.removeAttribute('data-current');
        track.children[tick]?.setAttribute('data-current', '');
      }
      find('[data-ch-current]').textContent = t(
        `At ${ms} ms — Serial: ${describe(simulation.serial)}. Overlapped: ${describe(simulation.async)}.`,
        `${ms} ms 时，串行：${describe(simulation.serial)}。并行：${describe(simulation.async)}。`,
      );
      step.disabled = tick >= simulation.lastTick;
    }

    function rebuild() {
      pause();
      tick = 0;
      simulation = handoff({
        latencyMs: Number(latency.value),
        remaining: Number(remaining.value),
        horizon: Number(horizon.value),
      });
      slider.max = simulation.lastTick;
      find('[data-ch-latency-value]').textContent = `${latency.value} ms`;
      latency.setAttribute('aria-valuetext', `${latency.value} ms`);
      find('[data-ch-remaining-value]').textContent = remaining.value;
      const { delay, usable, serial, async } = simulation;
      find('[data-ch-metrics]').textContent = t(
        `Elapsed slots: ${delay}. Usable new actions at arrival: ${usable}. Empty slots before result — serial: ${serial.waiting}, overlapped: ${async.waiting}.`,
        `经过 ${delay} 个动作时隙。结果可提供 ${usable} 个未过期动作。结果就绪前的空队列时隙：串行 ${serial.waiting} 个，并行 ${async.waiting} 个。`,
      );
      drawTracks();
      showTick();
    }

    function advance() {
      if (!root.isConnected || document.hidden || tick >= simulation.lastTick) {
        pause();
        return;
      }
      tick += 1;
      showTick();
      if (tick >= simulation.lastTick) pause();
    }

    play.addEventListener('click', () => {
      if (timer !== undefined) return pause();
      if (tick >= simulation.lastTick) {
        tick = 0;
        showTick();
      }
      play.textContent = t('Pause', '暂停');
      timer = scope.setInterval(advance, 420);
    });
    step.addEventListener('click', () => { pause(); advance(); });
    reset.addEventListener('click', () => { pause(); tick = 0; showTick(); });
    slider.addEventListener('input', () => { pause(); tick = Number(slider.value); showTick(); });
    for (const input of [latency, remaining, horizon]) input.addEventListener('input', rebuild);
    controllers.add({ root, pause });
    rebuild();
  }

  function initialize() {
    for (const controller of controllers) {
      if (!controller.root.isConnected) {
        controller.pause();
        controllers.delete(controller);
      }
    }
    document.querySelectorAll('[data-chunk-handoff-lab]').forEach(mount);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) controllers.forEach(controller => controller.pause());
  });
  if (typeof document$ !== 'undefined') document$.subscribe(initialize);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})(typeof window !== 'undefined' ? window : globalThis);
