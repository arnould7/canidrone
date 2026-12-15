/* Boot: header account state + checkers. */
(function () {
  FL.renderCheckers && FL.renderCheckers();
  const a = document.querySelector("[data-nav-account]");
  const paint = u => { if (a) a.textContent = u ? "● " + u.name.split(" ")[0] : FL.t("nav_account"); };
  FL.store.ready.then(() => paint(FL.store.user()));
  FL.store.onChange(paint);
})();
