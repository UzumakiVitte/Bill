/*
  BillPay Password Recovery
  Replace the entire contents of auth.js with this file.
*/

(function () {
  const db = window.supabase?.createClient
    ? window.supabase.createClient(
        window.SUPABASE_URL,
        window.SUPABASE_PUBLISHABLE_KEY
      )
    : null;

  if (!db) {
    console.error("Supabase client could not be created.");
    return;
  }

  const $ = id => document.getElementById(id);

  function showMessage(message, type = "error") {
    let box = document.getElementById("authMessage");

    if (!box) {
      box = document.createElement("div");
      box.id = "authMessage";
      box.style.marginTop = "12px";
      box.style.padding = "12px";
      box.style.borderRadius = "10px";
      box.style.fontSize = "14px";

      const loginForm = $("loginForm");
      if (loginForm) {
        loginForm.appendChild(box);
      }
    }

    box.textContent = message;
    box.style.color = type === "success" ? "#22c55e" : "#ef4444";
  }

  /*
    Add Forgot Password button to the existing login screen.
  */
  function addForgotPasswordButton() {
    const loginForm = $("loginForm");

    if (!loginForm) return;

    if (document.getElementById("forgotPasswordBtn")) return;

    const button = document.createElement("button");

    button.id = "forgotPasswordBtn";
    button.type = "button";
    button.textContent = "Forgot password?";
    button.style.background = "none";
    button.style.border = "none";
    button.style.color = "#2563eb";
    button.style.cursor = "pointer";
    button.style.fontSize = "14px";
    button.style.marginTop = "8px";
    button.style.padding = "8px";

    button.onclick = showForgotPasswordForm;

    const loginError = $("loginError");

    if (loginError) {
      loginError.insertAdjacentElement("afterend", button);
    } else {
      loginForm.appendChild(button);
    }
  }

  /*
    Show email input for password recovery.
  */
  function showForgotPasswordForm() {
    const loginForm = $("loginForm");

    if (!loginForm) return;

    const existing = document.getElementById("forgotPasswordBox");

    if (existing) {
      existing.remove();
      return;
    }

    const box = document.createElement("div");

    box.id = "forgotPasswordBox";
    box.style.marginTop = "18px";
    box.style.padding = "18px";
    box.style.borderRadius = "14px";
    box.style.border = "1px solid rgba(128,128,128,.25)";

    box.innerHTML = `
      <h3 style="margin:0 0 8px 0;">Reset your password</h3>

      <p style="margin:0 0 14px 0;opacity:.7;font-size:14px;">
        Enter your BillPay account email and we will send you a password reset link.
      </p>

      <label>
        Email
        <input
          id="resetEmail"
          type="email"
          autocomplete="email"
          placeholder="you@example.com"
          style="width:100%;box-sizing:border-box;"
        >
      </label>

      <button
        id="sendResetBtn"
        type="button"
        class="primary"
        style="width:100%;margin-top:12px;"
      >
        Send reset link
      </button>

      <button
        id="cancelResetBtn"
        type="button"
        style="
          width:100%;
          margin-top:8px;
          background:none;
          border:none;
          color:#666;
          padding:8px;
        "
      >
        Cancel
      </button>

      <div
        id="resetMessage"
        style="margin-top:10px;font-size:14px;"
      ></div>
    `;

    loginForm.appendChild(box);

    const currentEmail = $("loginEmail")?.value?.trim();

    if (currentEmail) {
      $("resetEmail").value = currentEmail;
    }

    $("sendResetBtn").onclick = sendResetEmail;

    $("cancelResetBtn").onclick = () => {
      box.remove();
    };
  }

  /*
    Send password reset email.
  */
  async function sendResetEmail() {
    const emailInput = $("resetEmail");
    const message = $("resetMessage");
    const button = $("sendResetBtn");

    const email = emailInput?.value?.trim();

    if (!email) {
      message.textContent = "Please enter your email address.";
      message.style.color = "#ef4444";
      return;
    }

    button.disabled = true;
    button.textContent = "Sending...";

    /*
      This produces:
      https://uzumakivitte.github.io/Bill/
    */
    const redirectUrl =
      window.location.origin + window.location.pathname;

    const { error } = await db.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl
    });

    button.disabled = false;
    button.textContent = "Send reset link";

    if (error) {
      console.error("Password reset error:", error);

      message.textContent =
        "Could not send the reset email: " + error.message;

      message.style.color = "#ef4444";
      return;
    }

    message.textContent =
      "Reset link sent. Check your email and open the link to choose a new password.";

    message.style.color = "#22c55e";
  }

  /*
    Create the new password screen.
  */
  function showNewPasswordForm() {
    if (document.getElementById("passwordRecoveryBox")) return;

    const loginPage = $("loginPage");

    if (!loginPage) return;

    const box = document.createElement("div");

    box.id = "passwordRecoveryBox";

    box.style.maxWidth = "520px";
    box.style.margin = "30px auto";
    box.style.padding = "24px";
    box.style.borderRadius = "18px";
    box.style.border = "1px solid rgba(128,128,128,.25)";
    box.style.background = "rgba(128,128,128,.08)";

    box.innerHTML = `
      <div style="text-align:center;">
        <h2>Choose a new password</h2>

        <p style="opacity:.7;">
          Enter your new BillPay password below.
        </p>
      </div>

      <label>
        New password
        <input
          id="newPassword"
          type="password"
          autocomplete="new-password"
          minlength="6"
          placeholder="Enter new password"
          style="width:100%;box-sizing:border-box;"
        >
      </label>

      <label style="display:block;margin-top:14px;">
        Confirm new password
        <input
          id="confirmPassword"
          type="password"
          autocomplete="new-password"
          minlength="6"
          placeholder="Enter password again"
          style="width:100%;box-sizing:border-box;"
        >
      </label>

      <button
        id="savePasswordBtn"
        type="button"
        class="primary"
        style="width:100%;margin-top:18px;"
      >
        Save new password
      </button>

      <div
        id="passwordMessage"
        style="margin-top:12px;text-align:center;font-size:14px;"
      ></div>
    `;

    loginPage.innerHTML = "";
    loginPage.appendChild(box);

    $("savePasswordBtn").onclick = saveNewPassword;
  }

  /*
    Save the new password.
  */
  async function saveNewPassword() {
    const password = $("newPassword").value;
    const confirm = $("confirmPassword").value;
    const message = $("passwordMessage");
    const button = $("savePasswordBtn");

    if (!password || password.length < 6) {
      message.textContent =
        "Password must contain at least 6 characters.";

      message.style.color = "#ef4444";
      return;
    }

    if (password !== confirm) {
      message.textContent =
        "The passwords do not match.";

      message.style.color = "#ef4444";
      return;
    }

    button.disabled = true;
    button.textContent = "Saving...";

    const { error } = await db.auth.updateUser({
      password: password
    });

    if (error) {
      console.error("Password update error:", error);

      message.textContent =
        "Could not change the password: " + error.message;

      message.style.color = "#ef4444";

      button.disabled = false;
      button.textContent = "Save new password";
      return;
    }

    message.textContent =
      "Password changed successfully. You can now sign in.";

    message.style.color = "#22c55e";

    button.textContent = "Password saved";

    setTimeout(() => {
      window.location.href =
        window.location.origin + window.location.pathname;
    }, 1500);
  }

  /*
    Detect Supabase password recovery session.
  */
  function checkRecoverySession() {
    const hash = window.location.hash || "";

    const isRecovery =
      hash.includes("type=recovery") ||
      hash.includes("access_token=");

    if (isRecovery) {
      showNewPasswordForm();
    }
  }

  /*
    Supabase fires PASSWORD_RECOVERY when the reset link
    creates the recovery session.
  */
  db.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY" && session) {
      showNewPasswordForm();
    }
  });

  /*
    Wait until the existing page has loaded.
  */
  function initPasswordRecovery() {
    addForgotPasswordButton();
    checkRecoverySession();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPasswordRecovery);
  } else {
    initPasswordRecovery();
  }

  /*
    Give the page a second chance because app.js also initializes
    the login screen.
  */
  setTimeout(addForgotPasswordButton, 500);
  setTimeout(addForgotPasswordButton, 1500);
})();