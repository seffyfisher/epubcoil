// Save only lessons the reader explicitly marks, and keep reading possible without storage.
const prefix = 'epubcoil.course.harbor.';
const lessons = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-lesson]'));
const toggle = document.querySelector<HTMLButtonElement>('[data-toggle-step]');
const message = document.querySelector<HTMLElement>('[data-progress-message]');

function render() {
  try {
    if (toggle) {
      const done = localStorage.getItem(prefix + toggle.dataset.toggleStep) === 'done';
      toggle.setAttribute('aria-pressed', String(done));
      toggle.textContent = done ? '✓ סיימתי את השיעור' : 'סיימתי את השיעור';
      toggle.hidden = false;
    }
    if (!lessons.length) return;
    const incomplete = lessons.filter(link => {
      const done = localStorage.getItem(prefix + link.dataset.lesson) === 'done';
      link.querySelector<HTMLElement>('[data-done]')!.hidden = !done;
      return !done;
    });
    const count = lessons.length - incomplete.length;
    const resume = document.querySelector<HTMLAnchorElement>('[data-resume]')!;
    const meter = document.querySelector<HTMLProgressElement>('[data-progress]')!;
    meter.value = count;
    meter.hidden = false;
    if (message) message.textContent = count === lessons.length
      ? 'סיימתם את כל המסלול!'
      : count ? `סיימתם ${count} מתוך ${lessons.length} שיעורים במכשיר הזה`
      : 'אפשר לסמן שיעורים שהשלמתם. ההתקדמות תישמר בדפדפן הזה.';
    resume.href = (incomplete[0] ?? lessons[0]).href;
    resume.textContent = !count ? 'לשיעור הראשון' : incomplete.length ?
      'להמשך בשיעור ' + incomplete[0].dataset.lesson : 'חזרה לשיעור הראשון';
  } catch {
    unavailable();
  }
}
function unavailable() {
  if (toggle) toggle.hidden = true;
  if (message) message.textContent = 'שמירת התקדמות בדפדפן אינה זמינה כרגע. אפשר להמשיך לקרוא.';
}
toggle?.addEventListener('click', () => {
  try {
    const key = prefix + toggle.dataset.toggleStep;
    if (toggle.getAttribute('aria-pressed') === 'true') localStorage.removeItem(key);
    else localStorage.setItem(key, 'done');
    render();
  } catch {
    unavailable();
  }
});
window.addEventListener('pageshow', render);
window.addEventListener('storage', render);
render();
