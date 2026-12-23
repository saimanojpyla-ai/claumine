import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

/*
  CLAUMINE setup:
  1) Create a Supabase project.
  2) Paste the Project URL and publishable/anon key below.
  3) Run supabase-setup.sql in Supabase SQL Editor.
  4) Create your admin user in Supabase Authentication, then promote its profile
     using the SQL instruction at the bottom of supabase-setup.sql.
*/
const SUPABASE_URL = "https://dwvfdfohsaobqyvdnhxm.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_gqa5rBaWaLTGQbEKtGC6tQ_dseFTGda";
const BUCKET = "apk-files";
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("PASTE_") && !SUPABASE_ANON_KEY.includes("PASTE_");
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (id) => document.getElementById(id);
const appGrid = $("appGrid");
const emptyState = $("emptyState");
let apps = [];
let selectedCategory = "All";
let currentUser = null;

$("year").textContent = new Date().getFullYear();

function escapeHTML(value="") {
  return String(value).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function initials(name="C") { return escapeHTML(name.trim().charAt(0).toUpperCase() || "C"); }
function iconHTML(app) {
  return app.icon_url
    ? `<div class="app-icon"><img src="${escapeHTML(app.icon_url)}" alt="" loading="lazy" onerror="this.parentElement.textContent='${initials(app.name)}'"></div>`
    : `<div class="app-icon">${initials(app.name)}</div>`;
}
function showToast(message) {
  const toast = $("toast"); toast.textContent = message; toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2600);
}
function setMessage(id, message, isError=false) {
  const node = $(id); node.textContent = message; node.classList.toggle("error", isError);
}
function formatSize(bytes) {
  if (!bytes) return "APK";
  const mb = bytes / (1024*1024);
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}
function renderApps() {
  const q = $("searchInput").value.trim().toLowerCase();
  const visible = apps.filter(a => a.is_published && (selectedCategory === "All" || a.category === selectedCategory) &&
    (`${a.name} ${a.description} ${a.category}`.toLowerCase().includes(q)));
  $("appCount").textContent = `${apps.filter(a=>a.is_published).length} apps`;
  appGrid.innerHTML = visible.map(a => `
    <article class="app-card">
      <div class="app-card-top">${iconHTML(a)}<div><h3>${escapeHTML(a.name)}</h3><div class="app-meta">Version ${escapeHTML(a.version || "—")}</div></div></div>
      <span class="category-tag">${escapeHTML(a.category)}</span>
      <p class="app-desc">${escapeHTML(a.description)}</p>
      <div class="card-actions"><span class="version">${formatSize(a.file_size)}</span><a class="download-btn" href="${escapeHTML(a.apk_url)}" target="_blank" rel="noopener" download>Download ↓</a></div>
    </article>`).join("");
  emptyState.classList.toggle("hidden", visible.length !== 0);
  appGrid.classList.toggle("hidden", visible.length === 0);
}
async function loadPublicApps() {
  if (!configured) {
    appGrid.innerHTML = `<div class="empty-state"><div class="empty-icon">✦</div><h3>Connect your app library</h3><p>Complete the Supabase setup in the included README to show live apps here.</p></div>`;
    $("appCount").textContent = "Setup required"; return;
  }
  const {data,error} = await supabase.from("apps").select("*").eq("is_published",true).order("created_at",{ascending:false});
  if (error) { appGrid.innerHTML = `<div class="empty-state"><h3>Could not load apps</h3><p>${escapeHTML(error.message)}</p></div>`; return; }
  apps = data || []; renderApps();
}
$("searchInput").addEventListener("input", renderApps);
$("categoryFilters").addEventListener("click", (e) => {
  const button = e.target.closest("[data-category]"); if (!button) return;
  selectedCategory = button.dataset.category;
  document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b===button));
  renderApps();
});

function route() {
  const admin = location.hash === "#admin";
  $("adminView").classList.toggle("hidden", !admin);
  document.body.style.overflow = admin ? "hidden" : "";
  if (admin) initAdmin();
}
window.addEventListener("hashchange", route);

async function initAdmin() {
  if (!configured) {
    $("loginPanel").classList.remove("hidden");
    setMessage("loginMessage","Setup required: add your Supabase URL and publishable key in app.js.",true);
    $("loginForm").querySelector("button").disabled = true;
    return;
  }
  const {data:{session}} = await supabase.auth.getSession();
  currentUser = session?.user || null;
  if (currentUser) await showDashboard(); else {
    $("loginPanel").classList.remove("hidden"); $("dashboardPanel").classList.add("hidden");
  }
}
$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault(); setMessage("loginMessage","Signing in…");
  const {data,error} = await supabase.auth.signInWithPassword({email:$("adminEmail").value.trim(),password:$("adminPassword").value});
  if (error) return setMessage("loginMessage",error.message,true);
  currentUser = data.user; await showDashboard();
});
$("logoutBtn").addEventListener("click", async () => {
  await supabase.auth.signOut(); currentUser=null; $("dashboardPanel").classList.add("hidden"); $("loginPanel").classList.remove("hidden"); showToast("Signed out.");
});
async function checkAdmin() {
  const {data,error} = await supabase.from("profiles").select("is_admin").eq("id",currentUser.id).single();
  if (error || !data?.is_admin) {
    await supabase.auth.signOut(); currentUser=null;
    $("dashboardPanel").classList.add("hidden"); $("loginPanel").classList.remove("hidden");
    setMessage("loginMessage","This account does not have administrator access.",true); return false;
  }
  return true;
}
async function showDashboard() {
  if (!await checkAdmin()) return;
  $("loginPanel").classList.add("hidden"); $("dashboardPanel").classList.remove("hidden");
  await loadAdminApps();
}
async function loadAdminApps() {
  const {data,error} = await supabase.from("apps").select("*").order("created_at",{ascending:false});
  if (error) { $("adminAppList").innerHTML=`<p class="muted-text">${escapeHTML(error.message)}</p>`; return; }
  apps = data || [];
  $("totalApps").textContent=apps.length;
  $("publishedApps").textContent=apps.filter(a=>a.is_published).length;
  $("draftApps").textContent=apps.filter(a=>!a.is_published).length;
  $("libraryCount").textContent=`${apps.length} items`;
  $("adminAppList").innerHTML = apps.length ? apps.map(a=>`
    <div class="admin-row">
      ${iconHTML(a)}
      <div class="admin-row-info"><strong>${escapeHTML(a.name)}</strong><span>${escapeHTML(a.category)} · v${escapeHTML(a.version||"—")}</span></div>
      <span class="status-pill ${a.is_published?"":"draft"}">${a.is_published?"Live":"Draft"}</span>
      <div class="row-actions"><button data-edit="${a.id}">Edit</button><button class="delete-btn" data-delete="${a.id}">Delete</button></div>
    </div>`).join("") : `<p class="muted-text">No apps yet. Add your first app using the form.</p>`;
}
$("adminAppList").addEventListener("click", async (e) => {
  const edit=e.target.closest("[data-edit]"); const del=e.target.closest("[data-delete]");
  if (edit) {
    const a=apps.find(x=>x.id===edit.dataset.edit); if (!a) return;
    $("editingId").value=a.id; $("appName").value=a.name; $("appCategory").value=a.category;
    $("appVersion").value=a.version||""; $("appDescription").value=a.description;
    $("appIcon").value=a.icon_url||""; $("publishApp").checked=a.is_published;
    $("formTitle").textContent="Edit app"; $("saveAppBtn").innerHTML='Update app <span>→</span>';
    $("cancelEditBtn").classList.remove("hidden"); $("appMessage").textContent="";
    window.scrollTo({top:0,behavior:"smooth"});
  }
  if (del) {
    const a=apps.find(x=>x.id===del.dataset.delete); if (!a) return;
    if (!confirm(`Delete "${a.name}" from CLAUMINE? This also removes its APK file.`)) return;
    const {error:storageError}=await supabase.storage.from(BUCKET).remove([a.apk_path]);
    if (storageError) return setMessage("appMessage",storageError.message,true);
    const {error}=await supabase.from("apps").delete().eq("id",a.id);
    if (error) return setMessage("appMessage",error.message,true);
    await loadAdminApps(); await loadPublicApps(); showToast("App deleted.");
  }
});
function resetForm() {
  $("appForm").reset(); $("editingId").value=""; $("formTitle").textContent="Add a new app";
  $("saveAppBtn").innerHTML='Save app <span>→</span>'; $("cancelEditBtn").classList.add("hidden");
  $("publishApp").checked=true; $("appMessage").textContent="";
}
$("cancelEditBtn").addEventListener("click",resetForm);

$("appForm").addEventListener("submit", async (e) => {
  e.preventDefault(); if (!currentUser) return;
  const id=$("editingId").value; const file=$("apkFile").files[0];
  if (!id && !file) return setMessage("appMessage","Choose an APK file to upload.",true);
  if (file && !file.name.toLowerCase().endsWith(".apk")) return setMessage("appMessage","Please choose a file ending in .apk.",true);
  if (file && file.size > 50*1024*1024) return setMessage("appMessage","This free setup allows APK files up to 50 MB.",true);
  const button=$("saveAppBtn"); button.disabled=true; button.textContent="Saving…"; setMessage("appMessage","Preparing your app…");
  try {
    let existing=apps.find(a=>a.id===id);
    let apk_path=existing?.apk_path || null, apk_url=existing?.apk_url || null, file_size=existing?.file_size || null;
    if (file) {
      const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
      const path=`${currentUser.id}/${crypto.randomUUID()}-${safeName}`;
      setMessage("appMessage","Uploading APK… keep this page open.");
      const {error:uploadError}=await supabase.storage.from(BUCKET).upload(path,file,{contentType:"application/vnd.android.package-archive",upsert:false});
      if (uploadError) throw uploadError;
      const {data:publicData}=supabase.storage.from(BUCKET).getPublicUrl(path);
      apk_path=path; apk_url=publicData.publicUrl; file_size=file.size;
    }
    const payload={name:$("appName").value.trim(),category:$("appCategory").value,version:$("appVersion").value.trim(),description:$("appDescription").value.trim(),icon_url:$("appIcon").value.trim()||null,is_published:$("publishApp").checked,apk_path,apk_url,file_size};
    const result=id ? await supabase.from("apps").update(payload).eq("id",id) : await supabase.from("apps").insert(payload);
    if (result.error) throw result.error;
    if (id && file && existing?.apk_path) await supabase.storage.from(BUCKET).remove([existing.apk_path]);
    resetForm(); await loadAdminApps(); await loadPublicApps(); showToast(id?"App updated.":"App added successfully.");
  } catch(err) { setMessage("appMessage",err.message||"Something went wrong.",true); }
  finally { button.disabled=false; if ($("editingId").value) button.innerHTML='Update app <span>→</span>'; else button.innerHTML='Save app <span>→</span>'; }
});

if (configured) {
  supabase.auth.onAuthStateChange((_event,session)=>{ currentUser=session?.user||null; });
}
loadPublicApps();
route();
