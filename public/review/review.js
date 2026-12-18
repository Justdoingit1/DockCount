const film = document.querySelector("video");
const links = Array.from(document.querySelectorAll("button[data-at]"));
for (const link of links)
  link.addEventListener("click", async () => {
    film.currentTime = Number(link.dataset.at);
    film.scrollIntoView({ block: "nearest" });
    try {
      await film.play();
    } catch {
      film.focus();
    }
  });
film.addEventListener("timeupdate", () => {
  const at = film.currentTime;
  const active =
    at < 75 ? links.filter((x) => Number(x.dataset.at) <= at).at(-1) : null;
  for (const el of links) {
    if (el === active) el.setAttribute("aria-current", "step");
    else el.removeAttribute("aria-current");
  }
});
