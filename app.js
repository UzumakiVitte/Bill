const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const THEME = "billpayTheme";
let customers = [];
let currentCustomerId = null;
let paymentDialog = null;
let currentUser = null;
let currentRole = "user";

const $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
}[c]));

function formatDate(v) {
  return v ? new Date(v + "T00:00:00").toLocaleDateString(undefined, {
    year:"numeric", month:"short", day:"numeric"
  }) : "Not recorded";
}

function money(v) {
  return v !== "" && v != null
    ? `MVR ${Number(v).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}`
    : "Amount not recorded";
}

function sortedPayments(c) {
  return (c?.payments || []).slice().sort((a,b) => String(b.date).localeCompare(String(a.date)));
}

function showPage(page) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  $(page + "Page").classList.add("active");
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  window.scrollTo(0,0);
}

function openProfile(id) {
  currentCustomerId = id;
  renderProfile();
  showPage("profile");
}

function customerButton(c) {
  const last = sortedPayments(c)[0];
  return `<button class="customer-row" onclick="openProfile('${c.id}')">
    <div><h3>${esc(c.name)}</h3>
    <div class="customer-service-copy" role="button" tabindex="0" data-copy-value="${esc(c.service_number)}" data-copy-label="Service number" title="Tap to copy service number">Service: <strong>${esc(c.service_number)}</strong><span class="copy-hint"> · Tap to copy</span></div>
    <div class="muted">${esc(c.mobile || "No mobile number")}</div>${c.edited_at ? `<div class="muted customer-edit-meta">Edited: ${new Date(c.edited_at).toLocaleString()} by ${esc(c.edited_by || "Unknown user")}</div>` : ""}</div>
    <div class="muted">${last ? "Last paid " + formatDate(last.payment_date) : "No payments yet"}<br>›</div>
  </button>`;
}

function bindCustomerServiceCopy(container) {
  container.querySelectorAll(".customer-service-copy").forEach(element => {
    element.addEventListener("click", event => {
      event.stopPropagation();
      copyCustomerValue(element);
    });
    element.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        copyCustomerValue(element);
      }
    });
  });
}

function customerMatchesSearch(c, query) {
  const q = String(query || "").toLocaleLowerCase().trim();
  if (!q) return true;

  const customerFields = [
    c.name, c.address, c.mobile, c.service_number, c.notes,
    c.order_creation_date, c.ref_number, c.password, c.pwdb,
    c.package, c.ont_serial, c.olt, c.olt_card_port,
    c.comment, c.completed_date
  ];

  const paymentFields = (c.payments || []).flatMap(p => [
    p.payment_date, p.amount, p.payment_method, p.reference_note
  ]);

  return [...customerFields, ...paymentFields].some(value =>
    String(value ?? "").toLocaleLowerCase().includes(q)
  );
}

function renderSearch(inputId, listId, emptyId) {
  const q = $(inputId).value.toLowerCase().trim();
  const filtered = customers.filter(c => customerMatchesSearch(c, q));

  $(listId).innerHTML = filtered.map(customerButton).join("");
  bindCustomerServiceCopy($(listId));
  bindAdminHistoryControls($(listId));
  $(emptyId).style.display = filtered.length ? "none" : "block";
}

function bindAdminHistoryControls(container) {
  if (currentRole !== "admin") return;
  container.querySelectorAll(".customer-row").forEach(card => {
    if (card.parentElement.classList.contains("customer-entry")) return;
    const wrapper = document.createElement("div");
    wrapper.className = "customer-entry";
    wrapper.style.display = "grid";
    wrapper.style.gap = "6px";
    card.parentNode.insertBefore(wrapper, card);
    wrapper.appendChild(card);
    const parts = (card.getAttribute("onclick") || "").split("'");
    const customerId = parts[1];
    const customer = customers.find(item => item.id === customerId);
    if (!customer || !customer.edited_at) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "danger clear-customer-history";
    button.textContent = "Clear edit history";
    button.addEventListener("click", async event => { event.stopPropagation(); await clearCustomerEditHistory(customer.id); });
    wrapper.appendChild(button);
  });
}

async function clearCustomerEditHistory(customerId) {
  if (!confirm("Clear the edit history for this customer?")) return;
  const result = await db.functions.invoke("admin-users", { body: { action: "clear_edit_history", customer_id: customerId } });
  if (result.error || result.data?.error) return alert(result.data?.error || result.error.message);
  await loadCustomers();
  alert(result.data.message || "Edit history cleared.");
}

async function clearAllCustomerEditHistory() {
  if (!confirm("Clear edit history for ALL customers? This cannot be undone.")) return;
  const result = await db.functions.invoke("admin-users", { body: { action: "clear_all_edit_history" } });
  if (result.error || result.data?.error) return alert(result.data?.error || result.error.message);
  await loadCustomers();
  alert((result.data.message || "Edit history cleared.") + " (" + (result.data.count || 0) + " records cleared.)");
}
function renderHomeSearch() {
  const q = $("homeSearch").value.toLowerCase().trim();
  const results = $("homeSearchResults");
  const empty = $("homeSearchEmpty");

  if (!q) {
    results.innerHTML = "";
    results.style.display = "none";
    empty.style.display = "none";
    return;
  }

  const filtered = customers.filter(c => customerMatchesSearch(c, q));

  results.innerHTML = filtered.map(customerButton).join("");
  bindCustomerServiceCopy(results);
  bindAdminHistoryControls(results);
  results.style.display = filtered.length ? "grid" : "none";
  empty.style.display = filtered.length ? "none" : "block";
}

function copyableInfo(label, value, rawValue = value) {
  const shown = value || "Not recorded";
  const raw = rawValue || "";
  return `<div class="info info-copyable" role="button" tabindex="0" data-copy-value="${esc(raw)}" data-copy-label="${esc(label)}" title="Tap to copy ${esc(label)}">
    <small>${esc(label)} <span class="copy-hint">· Tap to copy</span></small>
    <div class="info-value">${esc(shown)}</div>
  </div>`;
}

async function copyCustomerValue(element) {
  const value = element.dataset.copyValue || "";
  if (!value) return;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
    } else {
      const temp = document.createElement("textarea");
      temp.value = value;
      temp.style.position = "fixed";
      temp.style.opacity = "0";
      document.body.appendChild(temp);
      temp.select();
      const copied = document.execCommand("copy");
      temp.remove();
      if (!copied) throw new Error("Copy is not available in this browser.");
    }
    element.classList.add("copy-success");
    const hint = element.querySelector(".copy-hint");
    if (hint) {
      hint.textContent = "· Copied";
      setTimeout(() => {
        hint.textContent = "· Tap to copy";
        element.classList.remove("copy-success");
      }, 1200);
    } else {
      element.dataset.copyFeedback = "Copied";
      setTimeout(() => {
        delete element.dataset.copyFeedback;
        element.classList.remove("copy-success");
      }, 1200);
    }
  } catch (error) {
    alert("Could not copy. Please select and copy the text manually.");
  }
}

function renderProfile() {
  const c = customers.find(x => x.id === currentCustomerId);
  if (!c) { showPage("customers"); return; }

  const ps = sortedPayments(c), last = ps[0];
  const paymentRows = ps.length ? ps.map(p => `<div class="payment-row">
    <div><strong class="tap-copy" role="button" tabindex="0" data-copy-value="${esc(p.payment_date || "")}" data-copy-label="Payment date" title="Tap to copy">${formatDate(p.payment_date)} <span class="copy-hint">· Tap to copy</span></strong>
    <div class="payment-meta tap-copy" role="button" tabindex="0" data-copy-value="${esc(p.amount !== null && p.amount !== undefined ? String(p.amount) : "")}" data-copy-label="Payment amount" title="Tap to copy">${p.amount !== null && p.amount !== undefined ? money(p.amount) : "Amount not recorded"}</div>
    ${p.reference_note ? `<div class="payment-meta tap-copy" role="button" tabindex="0" data-copy-value="${esc(p.reference_note)}" data-copy-label="Payment reference">Reference: ${esc(p.reference_note)}</div>` : ""}</div>
    <div class="payment-right"><span class="badge tap-copy" role="button" tabindex="0" data-copy-value="${esc(p.payment_method || "")}" data-copy-label="Payment method">${esc(p.payment_method)}</span>
    <br><button class="danger" style="margin-top:7px;font-size:12px" onclick="removePayment('${p.id}')">Remove</button></div>
  </div>`).join("") : `<div class="empty">No payments recorded for this customer.</div>`;

  $("profile").innerHTML = `<div class="profile-card">
    <div class="profile-head">
      <div><div class="profile-name-line"><h2 class="tap-copy" role="button" tabindex="0" data-copy-value="${esc(c.name)}" data-copy-label="Customer name" title="Tap to copy customer name">${esc(c.name)} <span class="copy-hint">· Tap to copy</span></h2></div>
      <div class="muted service-copy-line">Service number: <strong class="tap-copy" role="button" tabindex="0" data-copy-value="${esc(c.service_number)}" data-copy-label="Service number" title="Tap to copy service number">${esc(c.service_number)} <span class="copy-hint">· Tap to copy</span></strong></div></div>
      <div class="profile-actions">
        <button class="secondary" onclick="editCustomer('${c.id}')">Edit</button>
        <button class="danger" onclick="deleteCustomer('${c.id}')">Delete</button>
      </div>
    </div>

    <div class="info-grid">
      ${copyableInfo("Address", c.address)}
      ${copyableInfo("Mobile number", c.mobile)}
      ${copyableInfo("Last bill payment", last ? formatDate(last.payment_date) : "No payment recorded", last?.payment_date)}
      ${copyableInfo("Last payment method", last?.payment_method)}
    </div>

    <h3>Order and installation details</h3>
    <div class="info-grid">
      ${copyableInfo("Order creation date", formatDate(c.order_creation_date), c.order_creation_date)}
      ${copyableInfo("Ref Number", c.ref_number)}
      ${copyableInfo("CSR Pass", c.password)}
      ${copyableInfo("PWDB", c.pwdb)}
      ${copyableInfo("Package", c.package)}
      ${copyableInfo("ONT serial", c.ont_serial)}
      ${copyableInfo("OLT", c.olt)}
      ${copyableInfo("OLT card port", c.olt_card_port)}
      ${copyableInfo("Completed date", formatDate(c.completed_date), c.completed_date)}
    </div>
    ${c.comment ? copyableInfo("Comment", c.comment) : ""}
    ${c.notes ? copyableInfo("Notes", c.notes) : ""}

    <div class="payment-section">
      <div class="payment-section-head">
        <div><h3>Payment history</h3><div class="muted">${ps.length} payment${ps.length === 1 ? "" : "s"} recorded</div></div>
        <button class="primary" onclick="openPayment()">+ Add bill payment</button>
      </div>
      <div class="payment-list">${paymentRows}</div>
    </div>
  </div>`;

  const profile = $("profile");
  profile.querySelectorAll("[data-copy-value]").forEach(element => {
    element.addEventListener("click", event => {
      if (event.target.closest("button")) return;
      copyCustomerValue(element);
    });
    element.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        copyCustomerValue(element);
      }
    });
  });
}

function renderStats() {
  const all = customers.flatMap(c => c.payments || []);
  const month = new Date().toISOString().slice(0,7);
  $("totalCustomers").textContent = customers.length;
  $("paidThisMonth").textContent = all.filter(p => String(p.payment_date).startsWith(month)).length;
  $("cashCount").textContent = all.filter(p => p.payment_method === "Cash").length;
  $("bankCount").textContent = all.filter(p => p.payment_method === "Bank transfer").length;
}

function renderAll() {
  renderStats();
  renderSearch("customerSearch","customerResults","customerEmpty");
  renderHomeSearch();
  if ($("profilePage").classList.contains("active")) renderProfile();
}

function setError(id, message) {
  $(id).textContent = message || "";
}

async function loadCustomers() {
  const { data, error } = await db.from("customers").select("*").order("edited_at", { ascending: false, nullsFirst: false }).order("name", { ascending: true });
  if (error) throw error;

  const { data: payments, error: paymentError } = await db.from("payments")
    .select("*").order("payment_date", { ascending: false });

  if (paymentError) throw paymentError;

  customers = (data || []).map(c => ({
    ...c,
    payments: (payments || []).filter(p => p.customer_id === c.id)
  }));

  renderAll();
}

async function migrateOldLocalData() {
  const raw = localStorage.getItem("billpayCustomers");
  if (!raw) return;

  let old;
  try { old = JSON.parse(raw); } catch { return; }
  if (!Array.isArray(old) || !old.length) return;

  const existing = new Set(customers.map(c => c.service_number));
  const candidates = old.filter(c => c.service && !existing.has(c.service));

  if (!candidates.length) {
    localStorage.removeItem("billpayCustomers");
    return;
  }

  for (const c of candidates) {
    const customerId = crypto.randomUUID();
    const { error } = await db.from("customers").insert({
      id: customerId,
      user_id: currentUser.id,
      name: c.name || "Unnamed customer",
      address: c.address || null,
      mobile: c.mobile || null,
      service_number: c.service,
      notes: c.notes || null
    });
    if (error) continue;

    for (const p of (c.payments || [])) {
      await db.from("payments").insert({
        id: crypto.randomUUID(),
        user_id: currentUser.id,
        customer_id: customerId,
        payment_date: p.date,
        amount: p.amount === "" || p.amount == null ? null : Number(p.amount),
        payment_method: p.method || "Cash",
        reference_note: p.note || null
      });
    }
  }

  localStorage.removeItem("billpayCustomers");
  await loadCustomers();
}

document.querySelectorAll(".nav-btn").forEach(b => b.onclick = () => showPage(b.dataset.page));
document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => showPage(b.dataset.go));
$("customerSearch").oninput = () => renderSearch("customerSearch","customerResults","customerEmpty");
$("homeSearch").oninput = renderHomeSearch;

function normalizeCustomerMatch(value) {
  return String(value || "").trim().toLocaleLowerCase().replace(/\\s+/g, " ");
}

function findBestKnownCustomer(predicate, requiredFields = []) {
  return customers
    .filter(predicate)
    .sort((a, b) => {
      const completeness = c => requiredFields.filter(key => c[key]).length;
      return completeness(b) - completeness(a) ||
        String(b.created_at || "").localeCompare(String(a.created_at || ""));
    })[0] || null;
}

function fillIfBlank(id, value) {
  const field = $(id);
  if (field && !field.value.trim() && value) {
    field.value = value;
    field.dataset.autofilled = "true";
  }
}

function suggestCustomerDetailsFromName() {
  const name = normalizeCustomerMatch($("name").value);
  if (name.length < 2) return;
  const match = findBestKnownCustomer(
    c => normalizeCustomerMatch(c.name) === name,
    ["address", "mobile"]
  );
  if (!match) return;
  fillIfBlank("address", match.address);
  fillIfBlank("mobile", match.mobile);
  suggestInstallationFromAddress();
}

function suggestInstallationFromAddress() {
  const address = normalizeCustomerMatch($("address").value);
  if (address.length < 3) return;
  const match = findBestKnownCustomer(
    c => normalizeCustomerMatch(c.address) === address,
    ["olt", "olt_card_port"]
  );
  if (!match) return;
  fillIfBlank("olt", match.olt);
  fillIfBlank("oltCardPort", match.olt_card_port);
}

$("name").addEventListener("input", suggestCustomerDetailsFromName);
$("address").addEventListener("input", suggestInstallationFromAddress);
$("address").addEventListener("change", suggestInstallationFromAddress);

$("customerForm").onsubmit = async e => {
  e.preventDefault();
  setError("customerFormError", "");

  const service_number = $("service").value.trim();

  try {
    const { data, error } = await db.from("customers").insert({
      user_id: currentUser.id,
      name: $("name").value.trim(),
      address: $("address").value.trim() || null,
      mobile: $("mobile").value.trim() || null,
      service_number,
      notes: $("notes").value.trim() || null,
      order_creation_date: $("orderCreationDate").value || null,
      ref_number: $("refNumber").value.trim() || null,
      password: $("customerPassword").value || null,
      pwdb: $("pwdb").value.trim() || null,
      package: $("package").value.trim() || null,
      ont_serial: $("ontSerial").value.trim() || null,
      olt: $("olt").value.trim() || null,
      olt_card_port: $("oltCardPort").value.trim() || null,
      comment: $("comment").value.trim() || null,
      completed_date: $("completedDate").value || null
    }).select().single();

    if (error) throw error;

    e.target.reset();
    await loadCustomers();
    openProfile(data.id);
  } catch (error) {
    setError("customerFormError", error.message || "Could not save customer.");
  }
};

window.editCustomer = function(id) {
  const c = customers.find(x => x.id === id);
  if (!c) return;

  const fields = {
    editName:c.name, editAddress:c.address, editMobile:c.mobile,
    editService:c.service_number, editOrderDate:c.order_creation_date,
    editRefNumber:c.ref_number, editPassword:c.password, editPwdb:c.pwdb,
    editPackage:c.package, editOntSerial:c.ont_serial, editOlt:c.olt,
    editOltPort:c.olt_card_port, editComment:c.comment,
    editCompletedDate:c.completed_date, editNotes:c.notes
  };
  Object.entries(fields).forEach(([id,value]) => { $(id).value = value || ""; });
  $("editCustomerError").textContent = "";
  $("editCustomerDialog").showModal();
};

$("closeEditCustomer").onclick = () => $("editCustomerDialog").close();

$("editCustomerForm").onsubmit = async e => {
  e.preventDefault();
  setError("editCustomerError", "");
  const id = currentCustomerId;
  const values = {
    name:$("editName").value.trim(),
    address:$("editAddress").value.trim() || null,
    mobile:$("editMobile").value.trim() || null,
    service_number:$("editService").value.trim(),
    order_creation_date:$("editOrderDate").value || null,
    ref_number:$("editRefNumber").value.trim() || null,
    password:$("editPassword").value || null,
    pwdb:$("editPwdb").value.trim() || null,
    package:$("editPackage").value.trim() || null,
    ont_serial:$("editOntSerial").value.trim() || null,
    olt:$("editOlt").value.trim() || null,
    olt_card_port:$("editOltPort").value.trim() || null,
    comment:$("editComment").value.trim() || null,
    completed_date:$("editCompletedDate").value || null,
    notes:$("editNotes").value.trim() || null,
    edited_at:new Date().toISOString(),
    edited_by:currentUser.email || currentUser.id
  };
  if (!values.name || !values.service_number) {
    setError("editCustomerError", "Customer name and service number are required.");
    return;
  }

  const saveButton = $("saveCustomerChanges");
  saveButton.disabled = true;
  saveButton.textContent = "Saving...";
  try {
    const { error } = await db.from("customers").update(values).eq("id", id);
    if (error) throw error;
    $("editCustomerDialog").close();
    await loadCustomers();
    currentCustomerId = id;
    renderProfile();
  } catch (error) {
    setError("editCustomerError", error.message || "Could not update customer.");
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "Save changes";
  }
};

window.deleteCustomer = async function(id) {
  if (!confirm("Delete this customer and all payment history?")) return;

  const { error } = await db.from("customers").delete().eq("id", id);
  if (error) return alert(error.message);

  currentCustomerId = null;
  await loadCustomers();
  showPage("customers");
};

function openPayment() {
  if (!currentCustomerId) return;
  $("paymentForm").reset();
  $("paymentDate").value = new Date().toISOString().slice(0,10);
  setError("paymentFormError", "");
  paymentDialog.showModal();
}
window.openPayment = openPayment;

$("closePayment").onclick = () => paymentDialog.close();

$("paymentForm").onsubmit = async e => {
  e.preventDefault();
  setError("paymentFormError", "");

  try {
    const { error } = await db.from("payments").insert({
      user_id: currentUser.id,
      customer_id: currentCustomerId,
      payment_date: $("paymentDate").value,
      amount: $("paymentAmount").value === "" ? null : Number($("paymentAmount").value),
      payment_method: $("paymentMethod").value,
      reference_note: $("paymentNote").value.trim() || null
    });

    if (error) throw error;

    paymentDialog.close();
    await loadCustomers();
    renderProfile();
  } catch (error) {
    setError("paymentFormError", error.message || "Could not save payment.");
  }
};

window.removePayment = async function(id) {
  if (!confirm("Remove this payment?")) return;

  const { error } = await db.from("payments").delete().eq("id", id);
  if (error) return alert(error.message);

  await loadCustomers();
  renderProfile();
};

function theme(t) {
  document.body.classList.toggle("dark", t === "dark");
  $("themeBtn").textContent = t === "dark" ? "☀" : "☾";
  localStorage.setItem(THEME, t);
}
$("themeBtn").onclick = () => theme(document.body.classList.contains("dark") ? "light" : "dark");
theme(localStorage.getItem(THEME) || "light");

$("logoutBtn").onclick = async () => {
  await db.auth.signOut();
};

async function showApp(user) {
  currentUser = user;
  const { data: roleRow } = await db.from("app_roles").select("role").eq("user_id", user.id).maybeSingle();
  currentRole = roleRow?.role || "user";
  $("adminNavBtn").classList.toggle("hidden", currentRole !== "admin");
  $("clearAllEditHistoryBtn").classList.toggle("hidden", currentRole !== "admin");
  $("loginPage").classList.add("hidden");
  $("appShell").classList.remove("hidden");
  $("logoutBtn").classList.remove("hidden");
  $("userEmail").textContent = user.email || "";
  try {
    await loadCustomers();
    await migrateOldLocalData();
    if (currentRole === "admin") await loadAdminUsers();
  } catch (error) {
    alert("Could not load the cloud database: " + error.message);
  }
}


async function loadAdminUsers() {
  const list = $("adminUsers");
  list.innerHTML = '<div class="muted">Loading accounts...</div>';
  const { data, error } = await db.functions.invoke("admin-users", { body: { action: "list_users" } });
  if (error || data?.error) {
    list.innerHTML = '<div class="form-error">' + esc(data?.error || error.message) + '</div>';
    return;
  }
  const users = data.users || [];
  list.innerHTML = users.map(u => `<div class="customer-row admin-user-row" data-user-id="${u.id}" data-user-email="${esc(u.email)}" data-user-role="${esc(u.role)}">
    <div><h3>${esc(u.email || "No email")}</h3>
    <div class="muted">Role: ${esc(u.role)} · Joined: ${new Date(u.created_at).toLocaleDateString()}</div>
    <div class="muted">Last sign in: ${u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString() : "Never"}</div></div>
    <button class="secondary" onclick="adminResetPassword('${u.id}','${esc(u.email)}')">Reset password</button>
  </div>`).join("") || '<div class="empty">No accounts found.</div>';
  list.querySelectorAll(".admin-user-row").forEach(row => {
    const userId = row.dataset.userId;
    const email = row.dataset.userEmail || "this user";
    const role = row.dataset.userRole;
    if (userId === currentUser.id) return;
    const button = document.createElement("button");
    button.className = role === "admin" ? "danger" : "secondary";
    button.textContent = role === "admin" ? "Revoke admin" : "Make admin";
    button.style.marginLeft = "8px";
    button.onclick = () => adminSetRole(userId, role === "admin" ? "user" : "admin", email);
    row.appendChild(button);
  });
  if (data.has_more) list.insertAdjacentHTML("beforeend", '<p class="muted">Showing the first 1,000 accounts.</p>');
}
window.adminSetRole = async function(userId, role, email) {
  const action = role === "admin" ? "grant administrator access to " : "revoke administrator access from ";
  if (!confirm("Are you sure you want to " + action + email + "?")) return;
  const { data, error } = await db.functions.invoke("admin-users", {
    body: { action: "set_role", user_id: userId, role }
  });
  if (error || data?.error) return alert(data?.error || error.message);
  await loadAdminUsers();
  alert(data.message || "Administrator role updated.");
};
window.adminResetPassword = async function(userId, email) {
  const password = prompt("Enter a new temporary password for " + email + ". Minimum 8 characters.");
  if (password === null) return;
  if (password.length < 8) return alert("Password must be at least 8 characters.");
  if (!confirm("Change this user's password now? They will need the new password to sign in.")) return;
  const { data, error } = await db.functions.invoke("admin-users", {
    body: { action: "reset_password", user_id: userId, password }
  });
  if (error || data?.error) return alert(data?.error || error.message);
  alert("Password updated.");
};
$("refreshAdminBtn").onclick = loadAdminUsers;
$("clearAllEditHistoryBtn").onclick = clearAllCustomerEditHistory;

function showLogin() {
  currentUser = null;
  currentRole = "user";
  $("adminNavBtn").classList.add("hidden");
  $("loginPage").classList.remove("hidden");
  $("appShell").classList.add("hidden");
  $("logoutBtn").classList.add("hidden");
  $("userEmail").textContent = "";
}

$("loginForm").onsubmit = async e => {
  e.preventDefault();
  setError("loginError", "");

  const { error } = await db.auth.signInWithPassword({
    email: $("loginEmail").value.trim(),
    password: $("loginPassword").value
  });

  if (error) setError("loginError", error.message);
};

async function init() {
  paymentDialog = $("paymentDialog");

  const { data: { session }, error } = await db.auth.getSession();
  if (error) {
    setError("loginError", error.message);
    showLogin();
    return;
  }

  if (session?.user) await showApp(session.user);
  else showLogin();

  db.auth.onAuthStateChange((event, nextSession) => {
    if (event === "SIGNED_OUT" || !nextSession?.user) {
      showLogin();
      return;
    }
    if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
      showApp(nextSession.user);
    }
  });
}

$("signUpBtn").onclick = async () => {
  setError("loginError", "");
  $("loginMessage").textContent = "";

  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;
  if (!email || !password) {
    setError("loginError", "Enter your email and password first.");
    return;
  }
  if (password.length < 8) {
    setError("loginError", "Use a password with at least 8 characters.");
    return;
  }

  const { data, error } = await db.auth.signUp({ email, password });
  if (error) {
    setError("loginError", error.message);
    return;
  }

  if (data.session?.user) {
    await showApp(data.session.user);
  } else {
    $("loginMessage").textContent = "Account created. Check your email to confirm your account, then sign in.";
  }
};

init();