/* Premium page: payments open once the domain is bought and the site runs on Cloudflare.
   Until then the plan buttons only say that payment is coming. */
(function () {
  const soon = document.querySelector(".pay-soon"); if (!soon) return;
  document.querySelectorAll("[data-plan]").forEach(b => b.addEventListener("click", () => {
    soon.hidden = false; soon.scrollIntoView({ behavior: "smooth", block: "center" });
  }));
})();
