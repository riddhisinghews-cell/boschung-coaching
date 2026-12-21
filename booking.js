(() => {
  const root = document.querySelector("[data-booking]");
  if (!root) return;
  const section = root.closest(".booking-section");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (section && "IntersectionObserver" in window && !reducedMotion.matches) {
    const heading = section.querySelector(".booking-intro h2");
    const words = heading.textContent.trim().split(/\s+/);
    heading.replaceChildren();
    words.forEach((word, index) => {
      if (index) heading.append(document.createTextNode(" "));
      const span = document.createElement("span");
      span.className = "booking-word";
      span.style.setProperty("--word-index", index);
      span.textContent = word;
      heading.append(span);
    });
    const reveal = () => {
      section.classList.remove("is-waiting");
      section.classList.add("is-visible");
    };
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { reveal(); observer.disconnect(); }
    }, { threshold: 0, rootMargin: "0px 0px -8% 0px" });
    section.classList.add("is-waiting");
    observer.observe(section);
    reducedMotion.addEventListener("change", event => {
      if (event.matches) { observer.disconnect(); reveal(); }
    }, { once: true });
  }
  const find = selector => root.querySelector(selector);
  const daysEl = find("[data-days]"), status = find("[data-status]"), slotsEl = find("[data-slots]");
  const form = find("[data-form]"), error = find("[data-error]"), result = find("[data-result]");
  const prev = find("[data-prev]"), next = find("[data-next]"), retry = find("[data-retry]");
  const submit = find("[data-submit]"), submitLabel = find("[data-submit-label]");
  const proposal = find("[data-booking-proposal]"), emailReady = find("[data-email-ready]");
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const today = ["year", "month", "day"].map(t => parts.find(p => p.type === t).value).join("-");
  const current = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1;
  let month = current, days = {}, selectedDay = "", selectedTime = "", requestId = 0, configured = false, busy = false;
  const monthKey = n => String(Math.floor(n / 12)).padStart(4, "0") + "-" + String(n % 12 + 1).padStart(2, "0");
  const monthDate = n => new Date(Date.UTC(Math.floor(n / 12), n % 12, 1));
  const monthLabel = n => new Intl.DateTimeFormat("de-CH", { month: "long", year: "numeric", timeZone: "UTC" }).format(monthDate(n));
  const dateLabel = date => new Intl.DateTimeFormat("de-CH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" }).format(new Date(date));
  const timeLabel = date => new Intl.DateTimeFormat("de-CH", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" }).format(new Date(date));
  function renderCalendar() {
    find("[data-month]").textContent = monthLabel(month);
    prev.disabled = busy || month <= current - 12;
    next.disabled = busy || month >= current + 11;
    daysEl.replaceChildren();
    const first = monthDate(month), offset = (first.getUTCDay() + 6) % 7;
    const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    for (let i = 0; i < offset; i++) daysEl.append(document.createElement("span"));
    for (let i = 1; i <= count; i++) {
      const key = monthKey(month) + "-" + String(i).padStart(2, "0");
      const button = document.createElement("button");
      button.type = "button"; button.textContent = i;
      const available = Boolean(days[key] && days[key].length && key >= today);
      button.disabled = !available;
      button.setAttribute("aria-label", i + ". " + monthLabel(month) + (available ? ", verfügbar" : ", nicht verfügbar"));
      button.setAttribute("aria-pressed", String(key === selectedDay));
      if (available) button.addEventListener("click", () => {
        if (busy) return;
        selectedDay = key; selectedTime = ""; result.hidden = true; error.hidden = true;
        syncForm();
        renderCalendar(); renderSlots();
      });
      daysEl.append(button);
    }
  }
  function renderSlots() {
    slotsEl.replaceChildren(); slotsEl.hidden = !selectedDay;
    if (!selectedDay) return;
    const label = document.createElement("p"); label.textContent = "Verfügbare Uhrzeiten"; slotsEl.append(label);
    for (const time of days[selectedDay] || []) {
      const button = document.createElement("button"); button.type = "button"; button.textContent = timeLabel(time);
      button.setAttribute("aria-pressed", String(time === selectedTime));
      button.addEventListener("click", () => {
        if (busy) return;
        selectedTime = time; renderSlots(); result.hidden = true; error.hidden = true;
        syncForm();
        form.querySelector("input").focus();
      });
      slotsEl.append(button);
    }
  }
  function syncForm() {
    submit.disabled = busy;
    const bookingSelected = Boolean(selectedTime);
    const enquiryName = find("[data-enquiry-name]"), bookingNames = find("[data-booking-names]"), bookingPhone = find("[data-booking-phone]");
    enquiryName.hidden = bookingSelected;
    form.elements.enquiryName.disabled = bookingSelected;
    bookingNames.hidden = !bookingSelected;
    bookingPhone.hidden = !bookingSelected;
    form.elements.firstName.disabled = !bookingSelected;
    form.elements.lastName.disabled = !bookingSelected;
    form.elements.phone.disabled = !bookingSelected;
    find("[data-form-title]").textContent = selectedTime ? "Ihre Angaben" : "Kein passender Termin?";
    find("[data-selected]").textContent = selectedTime
      ? dateLabel(selectedTime) + ", " + timeLabel(selectedTime) + " Uhr · Europe/Zurich"
      : "Hinterlassen Sie mir eine Nachricht. Gemeinsam finden wir einen passenden Zeitpunkt.";
    form.elements.message.required = !selectedTime;
    submitLabel.textContent = selectedTime ? "Termin buchen" : "E-Mail vorbereiten";
    emailReady.hidden = true;
  }
  function clearSelection() {
    selectedDay = ""; selectedTime = ""; slotsEl.hidden = true;
    result.hidden = true; error.hidden = true;
    syncForm();
  }
  async function loadMonth(direction = 0) {
    const id = ++requestId;
    clearSelection(); days = {}; status.textContent = "Verfügbarkeit wird geladen …"; retry.hidden = true;
    renderCalendar();
    if (direction && !reducedMotion.matches && daysEl.animate) {
      daysEl.animate([
        { opacity: 0, transform: "translateX(" + direction * 12 + "px)" },
        { opacity: 1, transform: "translateX(0)" }
      ], { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)" });
    }
    try {
      const response = await fetch("/api/availability?month=" + monthKey(Math.max(month, current)), { cache: "no-store" });
      const data = await response.json();
      if (id !== requestId) return;
      if (!response.ok) throw new Error("availability");
      configured = data.configured === true;
      if (month < current) {
        status.textContent = "Vergangene Monate enthalten keine buchbaren Termine.";
        renderCalendar(); syncForm(); return;
      }
      if (!configured) {
        status.textContent = "Die Online-Buchung ist noch nicht freigeschaltet. Sie können mir eine E-Mail-Anfrage vorbereiten.";
        renderCalendar(); syncForm(); return;
      }
      if (proposal) proposal.hidden = true;
      days = data.days || {};
      status.textContent = Object.keys(days).length ? "Bitte wählen Sie einen verfügbaren Tag." : "Für diesen Monat sind keine Termine verfügbar.";
      renderCalendar();
      syncForm();
    } catch {
      if (id !== requestId) return;
      status.textContent = "Die Verfügbarkeit konnte nicht geladen werden. Bitte versuchen Sie es erneut.";
      retry.hidden = false; renderCalendar();
    }
  }
  prev.addEventListener("click", () => { if (!busy && month > current - 12) { month--; loadMonth(-1); } });
  next.addEventListener("click", () => { if (!busy && month < current + 11) { month++; loadMonth(1); } });
  retry.addEventListener("click", () => loadMonth());
  form.addEventListener("input", () => { emailReady.hidden = true; });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;
    error.hidden = true;
    const fields = new FormData(form);
    const invalid = [...form.querySelectorAll("input, textarea")].find(el => !el.disabled && (
      !el.checkValidity() || (el.required && el.type !== "checkbox" && !el.value.trim())));
    if (invalid) {
      error.textContent = "Bitte füllen Sie alle Pflichtfelder korrekt aus und bestätigen Sie die Datenschutzeinwilligung.";
      error.hidden = false; invalid.focus(); return;
    }
    if (!selectedTime || !configured) {
      const lines = [
        "Name: " + String(fields.get("enquiryName") || "").trim(),
        "E-Mail: " + String(fields.get("email") || "").trim(),
        ...(fields.get("phone") ? ["Telefon: " + String(fields.get("phone")).trim()] : []),
        "", String(fields.get("message") || "").trim()
      ];
      find("[data-email-link]").href = "mailto:welcome@boschungcoaching.ch?subject=" +
        encodeURIComponent("Anfrage für ein Erstgespräch") + "&body=" + encodeURIComponent(lines.join("\r\n"));
      emailReady.hidden = false; find("[data-email-link]").focus(); return;
    }
    const body = Object.fromEntries(fields.entries()); body.consent = fields.has("consent"); body.start = selectedTime;
    busy = true; submit.disabled = true; submitLabel.textContent = "Wird gebucht …";
    try {
      const response = await fetch("/api/booking", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (response.status === 409) {
        await loadMonth();
        status.textContent = "Dieser Termin ist nicht mehr verfügbar. Bitte wählen Sie einen anderen.";
        return;
      }
      if (!response.ok || !["confirmed", "pending"].includes(data.state)) {
        throw new Error(data.error || "Die Buchung konnte nicht bestätigt werden. Bitte kontaktieren Sie mich vor einem erneuten Versuch.");
      }
      await loadMonth();
      result.hidden = false;
      result.textContent = (data.state === "confirmed" ? "Ihr Termin wurde bestätigt: " : "Ihre Terminanfrage wurde übermittelt und wartet auf Bestätigung: ") +
        dateLabel(data.start) + ", " + timeLabel(data.start) + " Uhr (Europe/Zurich).";
      form.reset(); selectedTime = ""; result.focus();
    } catch (err) {
      error.textContent = err.message === "Failed to fetch" ?
        "Die Buchung konnte nicht verlässlich abgeschlossen werden. Bitte kontaktieren Sie mich vor einem erneuten Versuch." : err.message;
      error.hidden = false;
    } finally {
      busy = false; syncForm(); renderCalendar();
    }
  });
  loadMonth();
})();
