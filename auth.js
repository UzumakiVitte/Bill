/* Temporary public access mode */

(function () {
  function openPublicApp() {
    const loginPage = document.getElementById("loginPage");
    const appShell = document.getElementById("appShell");
    const logoutBtn = document.getElementById("logoutBtn");
    const userEmail = document.getElementById("userEmail");

    if (loginPage) loginPage.classList.add("hidden");
    if (appShell) appShell.classList.remove("hidden");
    if (logoutBtn) logoutBtn.classList.add("hidden");
    if (userEmail) userEmail.textContent = "Public access";

    if (typeof window.showApp === "function") {
      window.showApp({
        email: "Public access"
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", openPublicApp);
  } else {
    openPublicApp();
  }

  setTimeout(openPublicApp, 500);
  setTimeout(openPublicApp, 1500);
})();