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

  const form = document.querySelector("#pitch-form");
  const draftReady = document.querySelector("#draft-ready");
  const pitchStatus = document.querySelector("#pitch-status");
  const emailLink = document.querySelector("#pitch-email-link");
  let preparedPitch = "";
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const name = String(data.get("guestName") || "").trim();
    const story = String(data.get("guestStory") || "").trim();
    const yourName = String(data.get("yourName") || "").trim();
    const link = String(data.get("guestLink") || "").trim();
    const guestField = document.querySelector("#guest-name");
    const storyField = document.querySelector("#guest-story");
    guestField.setCustomValidity(name ? "" : "Please enter the guest’s name.");
    storyField.setCustomValidity(story.length >= 10 ? "" : "Please share a little about the guest’s story.");
    if (!form.reportValidity()) return;
    const subject = `Guest pitch: ${name} | The Next Possible Thing`;
    const body = `Hi Dr. Pooja,\n\nI’d love to suggest a guest for The Next Possible Thing.\n\nGuest: ${name}\n${link ? `Company or profile: ${link}\n` : ""}\nTheir story:\n${story}\n\n${yourName ? `Best,\n${yourName}` : "Best,"}`;
    preparedPitch = `To: ${email}\nSubject: ${subject}\n\n${body}`;
    emailLink.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    draftReady.hidden = false;
    pitchStatus.textContent = "Your draft is ready. Open it in your email app, or copy the pitch below. Nothing has been sent.";
    emailLink.focus();
  });
  form.querySelectorAll("input,textarea").forEach(field => field.addEventListener("input", () => {
    field.setCustomValidity("");
    if (!draftReady.hidden) {
      draftReady.hidden = true;
      pitchStatus.textContent = "You’ve updated your details. Prepare the pitch again when you’re ready.";
    }
  }));
  document.querySelector("#copy-pitch").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(preparedPitch);
      pitchStatus.textContent = "Pitch copied. Paste it into an email to apooja19@vt.edu when you’re ready.";
    } catch { pitchStatus.textContent = "Use ‘Open your email draft’ above, or email the details to apooja19@vt.edu."; }
  });
  document.querySelector("#current-year").textContent = String(new Date().getFullYear());
})();
