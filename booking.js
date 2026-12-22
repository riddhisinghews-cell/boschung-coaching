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
  const timePanel = find("[data-time-panel]"), demoNote = find("[data-demo-note]");
  const timeHeading = timePanel.querySelector("h4");
  timePanel.id = "booking-time-panel";
  timeHeading.id = "booking-time-title";
  timeHeading.tabIndex = -1;
  timePanel.setAttribute("aria-labelledby", timeHeading.id);
  const clearTime = find("[data-clear-time]"), demoBookingNote = find("[data-demo-booking-note]");
  const formatButtons = [...root.querySelectorAll("[data-format]")];
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const today = ["year", "month", "day"].map(t => parts.find(p => p.type === t).value).join("-");
  const current = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1;
  let month = current, days = {}, selectedDay = "", selectedTime = "", disabledDay = "", requestId = 0, configured = false, busy = false, requestMode = false, hourFormat = 24;
  const monthKey = n => String(Math.floor(n / 12)).padStart(4, "0") + "-" + String(n % 12 + 1).padStart(2, "0");
  const monthDate = n => new Date(Date.UTC(Math.floor(n / 12), n % 12, 1));
  const monthLabel = n => new Intl.DateTimeFormat("de-CH", { month: "long", year: "numeric", timeZone: "UTC" }).format(monthDate(n));
  const dateLabel = date => new Intl.DateTimeFormat("de-CH", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" }).format(new Date(date));
  const timeLabel = date => new Intl.DateTimeFormat(hourFormat === 12 ? "en-US" : "de-CH", {
    hour: "2-digit", minute: "2-digit", hourCycle: hourFormat === 12 ? "h12" : "h23", timeZone: "Europe/Zurich"
  }).format(new Date(date));
  const timeDisplay = date => timeLabel(date) + (hourFormat === 24 ? " Uhr" : "");
  // These are preferences for an email enquiry, never provider availability.
  function zurichInstant(day, hour, minute) {
    const target = Date.parse(day + "T" + String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0") + ":00Z");
    const formatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const parts = Object.fromEntries(formatter.formatToParts(new Date(target)).map(p => [p.type, p.value]));
    const localAsUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
    return new Date(target + target - localAsUTC).toISOString();
  }
  function requestDays(key) {
    const result = {};
    const first = new Date(key + "-01T12:00:00Z");
    const end = new Date(Date.parse(today + "T12:00:00Z") + 45 * 86400000);
    for (let date = first; date.getUTCMonth() === first.getUTCMonth(); date = new Date(date.getTime() + 86400000)) {
      const day = date.toISOString().slice(0, 10);
      if (day <= today || date > end || [0, 6].includes(date.getUTCDay())) continue;
      result[day] = Array.from({ length: 16 }, (_, i) => zurichInstant(day, 9 + Math.floor(i / 2), (i % 2) * 30))
        .filter(time => Date.parse(time) > Date.now());
      if (!result[day].length) delete result[day];
    }
    return result;
  }
  function renderCalendar() {
    find("[data-month]").textContent = monthLabel(month);
    prev.disabled = busy || month <= (requestMode ? current : current - 12);
    next.disabled = busy || month >= current + (requestMode ? 2 : 11);
    daysEl.replaceChildren();
    const first = monthDate(month), offset = (first.getUTCDay() + 6) % 7;
    const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    for (let i = 0; i < offset; i++) daysEl.append(document.createElement("span"));
    for (let i = 1; i <= count; i++) {
      const key = monthKey(month) + "-" + String(i).padStart(2, "0");
      const button = document.createElement("button");
      button.type = "button"; button.textContent = i;
      button.dataset.date = key;
      const available = Boolean(days[key] && days[key].length && key >= today);
      button.disabled = !available;
      button.setAttribute("aria-label", i + ". " + monthLabel(month) + (available ? (requestMode ? ", Wunschtag auswählen" : ", verfügbar") : ", nicht verfügbar"));
      button.setAttribute("aria-pressed", String(key === selectedDay));
      button.setAttribute("aria-expanded", String(key === selectedDay));
      button.setAttribute("aria-controls", "booking-time-panel");
      if (available) button.addEventListener("click", () => {
        if (busy) return;
        if (selectedDay === key) {
          clearSelection(true);
          renderCalendar();
          status.textContent = "Tag abgewählt. Wählen Sie einen Tag, um eine Uhrzeit auszuwählen.";
          daysEl.querySelector('[data-date="' + key + '"]')?.focus({ preventScroll: true });
          return;
        }
        selectedDay = key; selectedTime = ""; disabledDay = ""; result.hidden = true; error.hidden = true;
        status.textContent = requestMode ? "Wählen Sie eine gewünschte Uhrzeit." : "Wählen Sie eine verfügbare Uhrzeit.";
        syncForm();
        renderCalendar(); renderSlots();
        timeHeading.focus({ preventScroll: true });
        const bounds = timePanel.getBoundingClientRect();
        if (bounds.bottom > window.innerHeight || bounds.top < 90) {
          timePanel.scrollIntoView({ block: "start", behavior: reducedMotion.matches ? "instant" : "smooth" });
        }
      });
      daysEl.append(button);
    }
  }
  function renderSlots() {
    slotsEl.replaceChildren();
    const slotDay = selectedDay || disabledDay;
    timePanel.hidden = !slotDay;
    timePanel.setAttribute("aria-disabled", String(!selectedDay));
    formatButtons.forEach(button => { button.disabled = !selectedDay; });
    find("[data-time-selection]").textContent = selectedTime
      ? (requestMode ? "Wunschtermin: " : "Ausgewählt: ") + dateLabel(selectedTime) + ", " + timeDisplay(selectedTime)
      : disabledDay && !selectedDay ? "Wählen Sie zuerst einen Tag aus." : "";
    clearTime.hidden = !selectedTime;
    timeHeading.textContent = requestMode ? "Wunschzeit auswählen" : "Uhrzeit auswählen";
    if (!slotDay) return;
    for (const [index, time] of (days[slotDay] || []).entries()) {
      const button = document.createElement("button"); button.type = "button"; button.textContent = timeLabel(time);
      button.disabled = !selectedDay;
      button.style.setProperty("--slot-index", Math.min(index, 5));
      button.setAttribute("aria-pressed", String(time === selectedTime));
      button.addEventListener("click", () => {
        if (busy || !selectedDay) return;
        selectedTime = time; renderSlots(); result.hidden = true; error.hidden = true;
        syncForm();
        if (configured) form.elements.firstName.focus();
        else slotsEl.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
      });
      slotsEl.append(button);
    }
  }
  function syncForm() {
    const bookingSelected = Boolean(selectedTime && (configured || requestMode));
    submit.disabled = busy;
    demoBookingNote.hidden = true;
    const enquiryName = find("[data-enquiry-name]"), bookingNames = find("[data-booking-names]"), bookingPhone = find("[data-booking-phone]");
    enquiryName.hidden = bookingSelected;
    form.elements.enquiryName.disabled = bookingSelected;
    bookingNames.hidden = !bookingSelected;
    bookingPhone.hidden = !bookingSelected;
    form.elements.firstName.disabled = !bookingSelected;
    form.elements.lastName.disabled = !bookingSelected;
    form.elements.phone.disabled = !bookingSelected;
    find("[data-form-title]").textContent = bookingSelected ? "Ihre Angaben" : "Kein passender Termin?";
    find("[data-selected]").textContent = bookingSelected
      ? (requestMode ? "Wunschtermin: " : "") + dateLabel(selectedTime) + ", " + timeDisplay(selectedTime) + " · Europe/Zurich"
      : "Hinterlassen Sie mir eine Nachricht. Gemeinsam finden wir einen passenden Zeitpunkt.";
    form.elements.message.required = !bookingSelected;
    submitLabel.textContent = bookingSelected ? (requestMode ? "Terminanfrage vorbereiten" : "Termin buchen") : "E-Mail vorbereiten";
    emailReady.hidden = true;
  }
  function clearSelection(keepTimesDisabled = false) {
    disabledDay = keepTimesDisabled ? selectedDay : "";
    selectedDay = ""; selectedTime = "";
    result.hidden = true; error.hidden = true;
    renderSlots(); syncForm();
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
      requestMode = !configured;
      if (demoNote) {
        demoNote.hidden = !requestMode;
        demoNote.textContent = "Wunschtermin auswählen · Der Termin wird nach Rückmeldung bestätigt.";
      }
      if (month < current) {
        status.textContent = "Vergangene Monate enthalten keine buchbaren Termine.";
        renderCalendar(); syncForm(); return;
      }
      if (!configured) {
        days = requestDays(monthKey(month));
        status.textContent = Object.keys(days).length
          ? "Wählen Sie einen Tag, um die gewünschte Uhrzeit auszuwählen."
          : "Für diesen Monat können Sie keinen Wunschtermin auswählen.";
        if (proposal) proposal.hidden = true;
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
  prev.addEventListener("click", () => { if (!busy && month > (requestMode ? current : current - 12)) { month--; loadMonth(-1); } });
  next.addEventListener("click", () => { if (!busy && month < current + (requestMode ? 2 : 11)) { month++; loadMonth(1); } });
  retry.addEventListener("click", () => loadMonth());
  clearTime.addEventListener("click", () => {
    if (busy) return;
    selectedTime = ""; renderSlots(); syncForm();
    slotsEl.querySelector("button")?.focus({ preventScroll: true });
  });
  formatButtons.forEach(button => button.addEventListener("click", () => {
    hourFormat = Number(button.dataset.format);
    formatButtons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    renderSlots(); syncForm();
  }));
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
        "Name: " + (selectedTime ? [fields.get("firstName"), fields.get("lastName")].join(" ").trim() : String(fields.get("enquiryName") || "").trim()),
        "E-Mail: " + String(fields.get("email") || "").trim(),
        ...(fields.get("phone") ? ["Telefon: " + String(fields.get("phone")).trim()] : []),
        ...(selectedTime ? ["Wunschtermin: " + dateLabel(selectedTime) + ", " + timeDisplay(selectedTime) + " (Europe/Zurich)"] : []),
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
        dateLabel(data.start) + ", " + timeDisplay(data.start) + " (Europe/Zurich).";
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
