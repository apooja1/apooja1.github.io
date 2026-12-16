"use strict";

(() => {
  const email = "apooja19@vt.edu";
  const menuToggle = document.querySelector(".menu-toggle");
  const navigation = document.querySelector(".site-nav");
  function closeMenu() {
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
    navigation.classList.remove("is-open");
  }
  menuToggle.addEventListener("click", () => {
    const open = menuToggle.getAttribute("aria-expanded") !== "true";
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    navigation.classList.toggle("is-open", open);
  });
  navigation.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
      closeMenu();
      menuToggle.focus();
    }
  });
  window.matchMedia("(min-width: 761px)").addEventListener("change", event => { if (event.matches) closeMenu(); });

  const sectionLinks = [...navigation.querySelectorAll('a[href^="#"]')];
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        sectionLinks.forEach(link => {
          if (link.hash === `#${entry.target.id}`) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-15% 0px -55% 0px", threshold: 0 });
    document.querySelectorAll("main>section[id]").forEach(section => observer.observe(section));
  }

  const dialog = document.querySelector("#contact-dialog");
  let contactTrigger;
  document.querySelectorAll("[data-contact]").forEach(button => button.addEventListener("click", () => {
    contactTrigger = button;
    document.querySelector("#copy-status").textContent = "";
    closeMenu();
    dialog.showModal();
  }));
  document.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (contactTrigger) (contactTrigger.getClientRects().length ? contactTrigger : menuToggle).focus();
  });
  document.querySelector("#copy-email").addEventListener("click", async () => {
    const status = document.querySelector("#copy-status");
    try {
      await navigator.clipboard.writeText(email);
      status.textContent = "Email copied.";
    } catch { status.textContent = "You can select and copy the email address above."; }
  });

  const pitchEmail = "algikarpooja@gmail.com";
  const pitchEndpoint = `https://formsubmit.co/ajax/${pitchEmail}`;
  const form = document.querySelector("#pitch-form");
  const draftReady = document.querySelector("#draft-ready");
  const pitchStatus = document.querySelector("#pitch-status");
  const emailLink = document.querySelector("#pitch-email-link");
  const submitButton = form.querySelector('[type="submit"]');
  const pitchFields = [...form.querySelectorAll("input,textarea")];
  let preparedPitch = "";
  let submittingPitch = false;

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submittingPitch || !form.reportValidity()) return;
    const data = new FormData(form);
    if (String(data.get("_honey") || "").trim()) return;
    const name = String(data.get("guestName") || "").trim();
    const story = String(data.get("guestStory") || "").trim();
    const yourName = String(data.get("yourName") || "").trim();
    const replyEmail = String(data.get("email") || "").trim();
    const link = String(data.get("guestLink") || "").trim();
    const guestField = document.querySelector("#guest-name");
    const storyField = document.querySelector("#guest-story");
    guestField.setCustomValidity(name ? "" : "Please enter the guest’s name.");
    storyField.setCustomValidity(story.length >= 10 ? "" : "Please share a little about the guest’s story.");
    if (!form.reportValidity()) return;

    const subject = `Guest pitch: ${name.replace(/[\r\n]+/g, " ")} | The Next Possible Thing`;
    const body = `Hi Dr. Pooja,\n\nI’d love to suggest a guest for The Next Possible Thing.\n\nGuest: ${name}\n${link ? `Company or profile: ${link}\n` : ""}\nTheir story:\n${story}\n\n${yourName ? `Best,\n${yourName}` : "Best,"}${replyEmail ? `\n${replyEmail}` : ""}`;
    preparedPitch = `To: ${pitchEmail}\nSubject: ${subject}\n\n${body}`;
    emailLink.href = `mailto:${pitchEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const payload = {
      _subject: subject,
      _template: "table",
      _url: "https://apooja1.github.io/the-next-possible-thing/",
      "Guest name": name,
      "Guest story": story,
      ...(yourName ? { "Submitted by": yourName } : {}),
      ...(link ? { "Company or profile": link } : {}),
      ...(replyEmail ? { email: replyEmail } : {})
    };

    submittingPitch = true;
    draftReady.hidden = true;
    submitButton.disabled = true;
    submitButton.textContent = "Sending…";
    form.setAttribute("aria-busy", "true");
    pitchStatus.textContent = "Sending your pitch…";
    const disabledStates = pitchFields.map(field => ({ field, disabled: field.disabled }));
    pitchFields.forEach(field => { field.disabled = true; });
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    let failureKind = "unknown";

    try {
      const response = await fetch(pitchEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "omit",
        signal: controller.signal,
        body: JSON.stringify(payload)
      });
      let result = null;
      try {
        result = await response.json();
      } catch (error) {
        if (controller.signal.aborted) throw error;
      }
      const message = typeof result?.message === "string" ? result.message : "";
      const setupPending = /activat|confirm.{0,30}email|verif.{0,30}email/i.test(message);
      const accepted = result?.success === true || result?.success === "true";
      if (!response.ok) {
        failureKind = response.status >= 500 || response.status === 429 ? "unavailable" : "rejected";
        throw new Error(message || `Email service returned status ${response.status}.`);
      }
      if (setupPending) {
        failureKind = "activation";
        throw new Error(message);
      }
      if (!result || !accepted) {
        failureKind = result ? "rejected" : "invalidResponse";
        throw new Error(message || "The email service did not confirm acceptance.");
      }
      form.reset();
      preparedPitch = "";
      pitchStatus.textContent = "Your pitch was submitted. Thank you for sharing the story!";
    } catch (error) {
      const reason = controller.signal.aborted ? "timeout"
        : failureKind === "unknown" && error instanceof TypeError ? "network" : failureKind;
      const failureMessages = {
        activation: "Automatic delivery is awaiting email confirmation. Your pitch has not been confirmed as delivered. Please send it by email below.",
        timeout: "The email service took too long to respond. Delivery is unconfirmed; your details are still here. You can send your pitch by email below.",
        network: "We couldn’t reach the email service. Your details are still here. Please send your pitch by email below.",
        unavailable: "The email service is temporarily unavailable. Delivery is unconfirmed; your details are still here. Please send your pitch by email below.",
        rejected: "The email service did not accept your pitch. Your details are still here. Please send your pitch by email below.",
        invalidResponse: "The email service returned an unexpected response. Delivery is unconfirmed; your details are still here. Please send your pitch by email below.",
        unknown: "We couldn’t confirm delivery. Your details are still here. Please send your pitch by email below."
      };
      console.warn(`Guest-pitch submission (${reason}):`, error instanceof Error ? error.message : "Unconfirmed response");
      pitchStatus.textContent = failureMessages[reason];
      draftReady.hidden = false;
    } finally {
      window.clearTimeout(timeout);
      disabledStates.forEach(({ field, disabled }) => { field.disabled = disabled; });
      submittingPitch = false;
      submitButton.disabled = false;
      submitButton.textContent = "Send guest pitch";
      form.removeAttribute("aria-busy");
    }
  });

  pitchFields.forEach(field => field.addEventListener("input", () => {
    field.setCustomValidity("");
    if (!submittingPitch) {
      draftReady.hidden = true;
      pitchStatus.textContent = "";
    }
  }));
  document.querySelector("#copy-pitch").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(preparedPitch);
      pitchStatus.textContent = `Pitch copied. Paste it into an email to ${pitchEmail}.`;
    } catch {
      pitchStatus.textContent = `Use ‘Send by email instead’ above, or email your details to ${pitchEmail}.`;
    }
  });
  document.querySelector("#current-year").textContent = String(new Date().getFullYear());
})();
