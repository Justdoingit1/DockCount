const film = document.querySelector("video");
const cues = Array.from(document.querySelectorAll("button[data-at]"));
const target = new URL(location.href).searchParams.get("t");
if (target && Number(target) > 0 && Number(target) < 155) film.currentTime = Number(target);
for (const button of cues) {
  button.addEventListener("click", async () => {
    film.currentTime = Number(button.dataset.at);
    film.scrollIntoView({block:"nearest",behavior:"instant"});
    try { await film.play(); } catch { film.focus(); }
  });
}
film.addEventListener("timeupdate", () => {
  const selected = cues.filter(c => Number(c.dataset.at) <= film.currentTime).at(-1);
  for (const button of cues) {
    if (selected === button && !film.ended) button.setAttribute("aria-current","time");
    else button.removeAttribute("aria-current");
  }
});
