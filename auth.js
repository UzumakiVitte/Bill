// BillPay Authentication
// Supabase authentication and password recovery

const SUPABASE_URL = "https://oaewnrpzbrfeyczlyofh.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_baWCPdckhxNxxJbxXMaxvA_FVcu2BF-";

const SITE_URL = "https://uzumakivitte.github.io/Bill/";

// Load Supabase if it is not already available
async function getSupabase() {
  if (window.supabase) {
    return window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY
    );
  }

  await new Promise((resolve, reject) => {
    const script = document.createElement("script");

    script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

    script.onload = resolve;
    script.onerror = reject;

    document.head.appendChild(script);
  });

  return window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
}

let supabaseClient = null;


// Initialize Supabase
async function initAuth() {
  try {
    supabaseClient = await getSupabase();

    await handleRecoverySession();

    supabaseClient.auth.onAuthStateChange(async (event, session) => {
      console.log("Auth event:", event);

      if (event === "PASSWORD_RECOVERY") {
        console.log("Password recovery session detected.");

        window.isPasswordRecovery = true;

        showPasswordRecoveryForm();
      }
    });

    console.log("Supabase authentication initialized.");

  } catch (error) {
    console.error("Supabase initialization error:", error);
  }
}


// Handle the recovery link sent by Supabase
async function handleRecoverySession() {
  try {
    const url = new URL(window.location.href);

    // New Supabase PKCE recovery flow
    const code = url.searchParams.get("code");

    if (code) {
      console.log("Recovery code detected.");

      const { data, error } =
        await supabaseClient.auth.exchangeCodeForSession(code);

      if (error) {
        console.error("Recovery session error:", error);
        showAuthError(error.message);
        return;
      }

      if (data.session) {
        console.log("Recovery session created.");

        window.isPasswordRecovery = true;

        showPasswordRecoveryForm();
      }

      return;
    }

    // Older recovery links can contain the session in the URL hash
    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error) {
      console.error("Session error:", error);
      return;
    }

    if (data.session) {
      console.log("Existing authentication session detected.");
    }

  } catch (error) {
    console.error("Recovery handling error:", error);
  }
}


// Send password reset email
async function forgotPassword(email) {
  try {
    if (!supabaseClient) {
      supabaseClient = await getSupabase();
    }

    if (!email) {
      showAuthError("Please enter your email address.");
      return false;
    }

    const { error } =
      await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: SITE_URL + "reset-password.html"
      });

    if (error) {
      console.error("Password reset error:", error);
      showAuthError(error.message);
      return false;
    }

    alert(
      "Password reset instructions have been sent to your email."
    );

    return true;

  } catch (error) {
    console.error("Forgot password error:", error);

    showAuthError(
      "Unable to send the password reset email. Please try again."
    );

    return false;
  }
}


// Change the password
async function updatePassword(newPassword) {
  try {
    if (!supabaseClient) {
      supabaseClient = await getSupabase();
    }

    if (!newPassword) {
      showAuthError("Please enter a new password.");
      return false;
    }

    if (newPassword.length < 6) {
      showAuthError(
        "Password must be at least 6 characters long."
      );
      return false;
    }

    // Make sure the recovery session exists
    const { data: sessionData, error: sessionError } =
      await supabaseClient.auth.getSession();

    if (sessionError) {
      console.error(sessionError);
      showAuthError(sessionError.message);
      return false;
    }

    if (!sessionData.session) {
      showAuthError(
        "Your password recovery link has expired. Please request a new one."
      );
      return false;
    }

    // Update password
    const { data, error } =
      await supabaseClient.auth.updateUser({
        password: newPassword
      });

    if (error) {
      console.error("Password update error:", error);
      showAuthError(error.message);
      return false;
    }

    console.log("Password successfully updated.");

    alert("Your password has been changed successfully.");

    // Sign out after changing password
    await supabaseClient.auth.signOut();

    // Return to login page
    window.location.href = SITE_URL;

    return true;

  } catch (error) {
    console.error("Update password error:", error);

    showAuthError(
      "Unable to change your password. Please try again."
    );

    return false;
  }
}


// Show password recovery form
function showPasswordRecoveryForm() {
  const recoveryForm =
    document.getElementById("passwordRecoveryForm");

  if (recoveryForm) {
    recoveryForm.style.display = "block";
  }

  const resetForm =
    document.getElementById("resetPasswordForm");

  if (resetForm) {
    resetForm.style.display = "block";
  }
}


// Display authentication errors
function showAuthError(message) {
  let errorElement =
    document.getElementById("authError");

  if (!errorElement) {
    errorElement = document.createElement("div");

    errorElement.id = "authError";

    errorElement.style.color = "#ff4d4d";
    errorElement.style.marginTop = "15px";
    errorElement.style.fontWeight = "600";

    document.body.appendChild(errorElement);
  }

  errorElement.textContent = message;
}


// Login
async function loginUser(email, password) {
  try {
    if (!supabaseClient) {
      supabaseClient = await getSupabase();
    }

    const { data, error } =
      await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

    if (error) {
      showAuthError(error.message);
      return false;
    }

    console.log("Login successful.");

    return data;

  } catch (error) {
    console.error("Login error:", error);

    showAuthError(
      "Unable to log in. Please try again."
    );

    return false;
  }
}


// Create account
async function registerUser(email, password) {
  try {
    if (!supabaseClient) {
      supabaseClient = await getSupabase();
    }

    const { data, error } =
      await supabaseClient.auth.signUp({
        email,
        password
      });

    if (error) {
      showAuthError(error.message);
      return false;
    }

    console.log("Registration successful.");

    return data;

  } catch (error) {
    console.error("Registration error:", error);

    showAuthError(
      "Unable to create your account. Please try again."
    );

    return false;
  }
}


// Logout
async function logoutUser() {
  try {
    if (!supabaseClient) {
      supabaseClient = await getSupabase();
    }

    const { error } =
      await supabaseClient.auth.signOut();

    if (error) {
      console.error(error);
      return false;
    }

    window.location.href = SITE_URL;

    return true;

  } catch (error) {
    console.error("Logout error:", error);
    return false;
  }
}


// Automatically initialize when page loads
document.addEventListener("DOMContentLoaded", () => {
  initAuth();
});