"use strict";

(() => {
  const WORDS = ["Curiosity.", "Courage.", "Conviction.", "Possibility."];
  const WORD_TIME = 950;
  const EXIT_TIME = 220;
  const MAX_TIME = 6500;
  const STATIC_MAX_TIME = 30000;
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeIntro = null;
  let automaticIntroPending = true;

  function tryAutomaticIntro() {
    if (!automaticIntroPending || activeIntro || document.visibilityState === "hidden") return;
    automaticIntroPending = false;
    if (!motionPreference.matches) startIntro();
  }

  function startIntro({ replay = false, trigger = null } = {}) {
    if (activeIntro || (!replay && motionPreference.matches)) return;
    if (document.querySelector("dialog[open]")) return;
    automaticIntroPending = false;
    const staticIntro = motionPreference.matches;

    const overlay = document.createElement("div");
    overlay.className = staticIntro ? "tnpt-intro is-static" : "tnpt-intro";
    overlay.style.setProperty("--intro-word-time", `${WORD_TIME}ms`);
    overlay.style.setProperty("--intro-duration", `${WORDS.length * WORD_TIME}ms`);
    overlay.dataset.podcastIntro = "";
    overlay.tabIndex = -1;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "tnpt-intro-brand");
    overlay.setAttribute("aria-describedby", "tnpt-intro-description");

    const top = document.createElement("div");
    top.className = "tnpt-intro__top";
    const brand = document.createElement("p");
    brand.className = "tnpt-intro__brand";
    brand.id = "tnpt-intro-brand";
    const mark = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    mark.setAttribute("class", "tnpt-intro__mark");
    mark.setAttribute("viewBox", "0 0 64 64");
    mark.setAttribute("aria-hidden", "true");
    mark.setAttribute("focusable", "false");
    const spark = document.createElementNS("http://www.w3.org/2000/svg", "use");
    spark.setAttribute("href", "#spark");
    mark.append(spark);
    const brandName = document.createElement("span");
    brandName.textContent = "The Next Possible Thing";
    brand.append(mark, brandName);
    const skip = document.createElement("button");
    skip.type = "button";
    skip.className = "tnpt-intro__skip";
    skip.dataset.introSkip = "";
    skip.textContent = "Enter site";
    skip.hidden = !staticIntro;
    top.append(brand, skip);

    const description = document.createElement("p");
    description.className = "tnpt-intro__description";
    description.id = "tnpt-intro-description";
    description.textContent = staticIntro
      ? `${WORDS.join(" ")} Select Enter site when you are ready.`
      : `${WORDS.join(" ")} The site opens automatically. Press Escape to enter sooner.`;
    const words = document.createElement("div");
    words.className = "tnpt-intro__words";
    words.setAttribute("aria-hidden", "true");
    WORDS.forEach((word, index) => {
      const span = document.createElement("span");
      span.className = "tnpt-intro__word";
      span.style.setProperty("--intro-step", String(index));
      span.textContent = word;
      words.append(span);
    });
    const progress = document.createElement("div");
    progress.className = "tnpt-intro__progress";
    progress.setAttribute("aria-hidden", "true");
    overlay.append(top, description, words, progress);

    const state = {
      overlay,
      previousFocus: trigger || document.activeElement,
      previousLock: document.documentElement.classList.contains("tnpt-intro-active"),
      inertStates: [],
      timers: new Set(),
      cleaned: false,
      leaving: false,
      restoreFocus: true,
      replay,
      staticIntro,
      phaseRemaining: staticIntro ? null : WORDS.length * WORD_TIME,
      fallbackRemaining: staticIntro ? STATIC_MAX_TIME : MAX_TIME,
      clockStartedAt: null,
      pause: null,
      resume: null,
      close: null
    };
    activeIntro = state;

    function schedule(callback, delay) {
      const timer = window.setTimeout(() => {
        state.timers.delete(timer);
        callback();
      }, delay);
      state.timers.add(timer);
    }

    function pauseClock() {
      if (state.clockStartedAt !== null) {
        const elapsed = performance.now() - state.clockStartedAt;
        if (state.phaseRemaining !== null) state.phaseRemaining = Math.max(0, state.phaseRemaining - elapsed);
        state.fallbackRemaining = Math.max(0, state.fallbackRemaining - elapsed);
        state.clockStartedAt = null;
      }
      state.timers.forEach(timer => window.clearTimeout(timer));
      state.timers.clear();
      overlay.classList.add("is-paused");
    }

    function resumeClock() {
      if (state.cleaned || document.visibilityState === "hidden" || state.clockStartedAt !== null) return;
      overlay.classList.remove("is-paused");
      state.clockStartedAt = performance.now();
      schedule(() => finish(true), state.fallbackRemaining);
      if (state.phaseRemaining !== null) {
        schedule(() => state.leaving ? cleanUp() : finish(), state.phaseRemaining);
      }
    }

    function cleanUp() {
      if (state.cleaned) return;
      state.cleaned = true;
      state.timers.forEach(timer => window.clearTimeout(timer));
      state.timers.clear();
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("hashchange", onHashChange);
      if (typeof motionPreference.removeEventListener === "function") {
        motionPreference.removeEventListener("change", onMotionChange);
      } else if (typeof motionPreference.removeListener === "function") {
        motionPreference.removeListener(onMotionChange);
      }
      const focusWasInIntro = overlay.contains(document.activeElement);
      overlay.remove();
      state.inertStates.forEach(({ element, previousInert }) => {
        if (previousInert === null) element.removeAttribute("inert");
        else element.setAttribute("inert", previousInert);
      });
      if (!state.previousLock) document.documentElement.classList.remove("tnpt-intro-active");
      if (activeIntro === state) activeIntro = null;
      const prior = state.previousFocus;
      if (state.restoreFocus && prior instanceof HTMLElement && prior.isConnected && prior !== document.body && prior !== document.documentElement && !prior.closest("[inert]") && prior.getClientRects().length) {
        prior.focus({ preventScroll: true });
      } else if (state.restoreFocus && focusWasInIntro && document.visibilityState !== "hidden") {
        // Return focus to the page when the introduction closes.
        let destination = null;
        try { destination = document.getElementById(decodeURIComponent(window.location.hash.slice(1))); } catch { /* Use the main content below. */ }
        if (!(destination instanceof HTMLElement)) destination = document.querySelector("main") || document.body;
        const previousTabIndex = destination.getAttribute("tabindex");
        if (previousTabIndex === null) destination.setAttribute("tabindex", "-1");
        destination.focus({ preventScroll: true });
        if (previousTabIndex === null) destination.removeAttribute("tabindex");
      }
    }

    function finish(immediately = false) {
      if (state.cleaned) return;
      if (immediately) {
        cleanUp();
        return;
      }
      if (state.leaving) return;
      pauseClock();
      state.leaving = true;
      state.phaseRemaining = EXIT_TIME;
      overlay.classList.add("is-leaving");
      resumeClock();
    }

    function onKeyDown(event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      finish(true);
    }

    function onHashChange() {
      if (!window.location.hash || window.location.hash === "#top") return;
      state.restoreFocus = false;
      finish(true);
    }

    function onMotionChange(event) {
      if (!event.matches || state.staticIntro) return;
      if (!state.replay) {
        finish(true);
        return;
      }
      pauseClock();
      state.staticIntro = true;
      state.leaving = false;
      state.phaseRemaining = null;
      state.fallbackRemaining = STATIC_MAX_TIME;
      overlay.classList.remove("is-leaving");
      overlay.classList.add("is-static");
      skip.textContent = "Enter site";
      skip.hidden = false;
      description.textContent = `${WORDS.join(" ")} Select Enter site when you are ready.`;
      skip.focus({ preventScroll: true });
      resumeClock();
    }

    state.pause = () => {
      if (state.leaving) {
        state.restoreFocus = false;
        finish(true);
      } else {
        pauseClock();
      }
    };
    state.resume = resumeClock;
    state.close = () => {
      state.restoreFocus = false;
      finish(true);
    };

    try {
      document.body.prepend(overlay);
      [...document.body.children].forEach(element => {
        if (element === overlay || !(element instanceof HTMLElement)) return;
        state.inertStates.push({ element, previousInert: element.getAttribute("inert") });
        element.setAttribute("inert", "");
      });
      document.documentElement.classList.add("tnpt-intro-active");
      skip.addEventListener("click", () => finish(true), { once: true });
      document.addEventListener("keydown", onKeyDown, true);
      window.addEventListener("hashchange", onHashChange);
      if (typeof motionPreference.addEventListener === "function") {
        motionPreference.addEventListener("change", onMotionChange);
      } else if (typeof motionPreference.addListener === "function") {
        motionPreference.addListener(onMotionChange);
      }
      (staticIntro ? skip : overlay).focus({ preventScroll: true });
      if (document.visibilityState === "hidden") pauseClock();
      else resumeClock();
    } catch {
      cleanUp();
    }
  }

  function initialize() {
    const root = document.documentElement;
    if (root.hasAttribute("data-tnpt-intro-initialized")) return;
    root.setAttribute("data-tnpt-intro-initialized", "");
    document.addEventListener("click", event => {
      if (!(event.target instanceof Element)) return;
      const trigger = event.target.closest("button[data-replay-intro]");
      if (!trigger) return;
      event.preventDefault();
      startIntro({ replay: true, trigger });
    });
    document.addEventListener("visibilitychange", () => {
      if (activeIntro) {
        if (document.visibilityState === "hidden") activeIntro.pause();
        else activeIntro.resume();
      } else {
        tryAutomaticIntro();
      }
    });
    window.addEventListener("pagehide", () => { if (activeIntro) activeIntro.close(); });
    window.addEventListener("pageshow", event => {
      if (!event.persisted) return;
      automaticIntroPending = true;
      tryAutomaticIntro();
    });
    tryAutomaticIntro();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
