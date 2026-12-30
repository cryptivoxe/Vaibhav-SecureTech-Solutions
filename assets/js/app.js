// Vaibhav SecureTech Solution - frontend application logic
// Phase 1: extracted from the original single-file prototype. Keep as a classic script
// because the current HTML uses inline onclick/onchange handlers and shared globals.


      const LOGOPATH = "logo.jpeg";
      const LOGOFORMAT = "JPEG";
      let LOGOSRC = "";
      async function blobToDataURL(blob) {
        return await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onloadend = () => resolve(r.result);
          r.onerror = reject;
          r.readAsDataURL(blob);
        });
      }
      async function loadLogo() {
        try {
          const res = await fetch(LOGOPATH);
          const blob = await res.blob();
          LOGOSRC = await blobToDataURL(blob);
          const img = document.getElementById("hdr-img");
          if (img) img.src = LOGOSRC;
        } catch (err) {
          console.warn("Logo load failed", err);
          LOGOSRC = "";
        }
      }

      const GOOGLECLIENTID =
        "865631451394-h0nlhimmcjmmitbsambntrbgf32s8qip.apps.googleusercontent.com";
      const FOLDERQUOT = "VST-Quotations";
      const FOLDERBILL = "VST-Bills";
      const DATAFILE = "VST-Records.json";

      let records = [];

const API_BASE = "https://vaibhav-securetech-solutions.onrender.com/api";
const COMPANY_ADDRESS = "Address: House Number - 293, Gali No. - 14, Anand Nagar, Nithari";

let backendSaveTimer = null;
// sessionStorage survives page reloads in the same tab, and is cleared when that tab/session ends.
let backendAuthToken = "";
try {
  backendAuthToken = sessionStorage.getItem("vst_backend_token") || "";
} catch (error) {
  console.warn("Session storage is unavailable; passcode will be required.", error);
}
let backendUnlocked = false;

function showBackendLock(message = "Enter passcode to load company records.") {
  backendUnlocked = false;
  backendAuthToken = "";
  try { sessionStorage.removeItem("vst_backend_token"); } catch (error) { console.warn("Could not clear stored session token.", error); }
  const gate = document.getElementById("backend-lock");
  const msg = document.getElementById("backend-lock-message");
  if (msg) msg.textContent = message;
  if (gate) gate.style.display = "flex";
}

async function unlockBackend() {
  const input = document.getElementById("backend-passcode");
  const button = document.getElementById("backend-unlock-btn");
  const message = document.getElementById("backend-lock-message");
  const passcode = input ? input.value.trim() : "";
  if (!passcode) {
    if (message) message.textContent = "Please enter the passcode.";
    return;
  }
  if (button) { button.disabled = true; button.textContent = "Checking..."; }
  try {
    const response = await fetch(`${API_BASE}/auth/unlock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode })
    });
    const result = await response.json();
    if (!response.ok || !result.token) {
      throw new Error(result.error || "Incorrect passcode.");
    }
    backendAuthToken = result.token;
    try { sessionStorage.setItem("vst_backend_token", backendAuthToken); } catch (error) { console.warn("Could not persist session token; this tab may require another unlock after reload.", error); }
    backendUnlocked = true;
    if (input) input.value = "";
    const gate = document.getElementById("backend-lock");
    if (gate) gate.style.display = "none";
    await loadBackendRecords();
    runDeepRecovery(false);
    toast("Database unlocked successfully.", "ok");
  } catch (error) {
    showBackendLock(error.message || "Could not unlock database.");
    if (message) message.textContent = error.message || "Could not unlock database.";
  } finally {
    if (button) { button.disabled = false; button.textContent = "Unlock Database"; }
  }
}

async function apiRequest(endpoint, options = {}) {
  if (!backendAuthToken) throw new Error("Database is locked. Enter the passcode first.");
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${backendAuthToken}`,
      ...(options.headers || {})
    }
  });

  const result = await response.json();

  if (!response.ok) {
    if (response.status === 401) showBackendLock("Session expired. Enter the passcode again.");
    throw new Error(result.error || result.message || "API request failed");
  }

  return result;
}

async function loadBackendRecords() {
  const result = await apiRequest("/records");

  records = dedupeRecords(
    (result.records || [])
      .map((r, i) => normalizeRecord(r, "supabase", i))
      .filter(Boolean)
  );

  counters = deriveCountersFromRecords(records);
  syncCountersFromRecords();

  renderRecords();
  renderExpenses();
  renderMetrics();
  updateDocNum();

  console.log("Loaded records from Supabase:", records.length);
}

async function syncRecordsToBackend() {
  if (!backendUnlocked || !backendAuthToken) return;
  const result = await apiRequest("/records");
  const remoteRecords = result.records || [];

  const remoteMap = new Map(
    remoteRecords.map(r => [String(r.id), r])
  );

  for (const record of records) {
    const existing = remoteMap.get(String(record.id));

    if (!existing) {
      await apiRequest("/records", {
        method: "POST",
        body: JSON.stringify(record)
      });
    } else if (
      JSON.stringify(existing) !== JSON.stringify(record)
    ) {
      await apiRequest(
        `/records/${encodeURIComponent(record.id)}`,
        {
          method: "PUT",
          body: JSON.stringify(record)
        }
      );
    }
  }

  console.log("Supabase sync completed.");
}

      let counters = { Q: 1, INV: 1, EXP: 1 };
      let editingRecordId = null;
      let gtoken = null,
        currentPV = null,
        iCount = 0,
        period = "month",
        charts = {},
        autoSyncTimer = null;
      let recoveryScan = {
        records: [],
        counters: {},
        keys: [],
        logs: [],
        merged: false,
      };

      
function save() {
  // Keep a local backup
  localStorage.setItem("vstrecords", JSON.stringify(records));

  // Sync changes to Flask + Supabase
  clearTimeout(backendSaveTimer);

  backendSaveTimer = setTimeout(() => {
    syncRecordsToBackend().catch(error => {
      console.error("Supabase sync failed:", error);
      toast("Database sync failed: " + error.message, "err");
    });
  }, 500);
}

      function saveC() {
        localStorage.setItem("vstcounters", JSON.stringify(counters));
      }
      function toast(msg, type = "") {
        const el = document.getElementById("toast");
        el.textContent = msg;
        el.className = "toast show " + type;
        clearTimeout(toast.t);
        toast.t = setTimeout(() => (el.className = "toast"), 3400);
      }
      function fR(n) {
        return (
          "Rs. " +
          parseFloat(Math.abs(n || 0))
            .toFixed(2)
            .replace(/\B(?=(\d{3})+(?!\d))/g, ",")
        );
      }
      function fV(n) {
        return parseFloat(n || 0)
          .toFixed(2)
          .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      }
      function fD(s) {
        if (!s) return "";
        const d = new Date(s + "T00:00:00");
        return d.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
      }
      function today() {
        return new Date().toISOString().split("T")[0];
      }
      function ym(s) {
        return s ? s.slice(0, 7) : "";
      }
      function hideModal(modal) {
        if (!modal) return;
        modal.classList.remove("open");
        if (modal.id === "pv-modal") {
          ["display", "visibility", "opacity", "z-index"].forEach((prop) => modal.style.removeProperty(prop));
          const panel = modal.querySelector(".modal");
          if (panel) ["display", "position", "z-index", "visibility", "opacity"].forEach((prop) => panel.style.removeProperty(prop));
        }
      }
      function closeMod(id) { hideModal(document.getElementById(id)); }
      document.querySelectorAll(".modal-bg").forEach((b) =>
        b.addEventListener("click", function (e) { if (e.target === this) hideModal(this); }),
      );

      function safeParse(raw) {
        if (!raw) return null;
        try {
          return JSON.parse(raw);
        } catch (e) {
          return null;
        }
      }
      function compositeKey(r) {
        return [
          r.kind || "",
          r.type || "",
          r.number || r.documentnumber || "",
          r.date || "",
          r.clientName || r.desc || "",
          Number(r.grand || r.amount || r.grandtotal || 0).toFixed(2),
        ]
          .join("|")
          .toLowerCase();
      }
      function isProbablyVST(rec) {
        if (!rec || typeof rec !== "object") return false;
        if (Array.isArray(rec)) return false;
        return !!(
          rec.kind ||
          rec.type ||
          rec.number ||
          rec.documentnumber ||
          rec.clientName ||
          rec.desc ||
          rec.items ||
          rec.amount ||
          rec.grand ||
          rec.grandtotal ||
          rec.category
        );
      }
      function normalizeItem(it) {
        if (!it || typeof it !== "object")
          return { desc: "", brand: "", qty: 1, price: 0, total: 0 };
        const qty = parseFloat(it.qty ?? it.quantity ?? 1) || 1;
        const price = parseFloat(it.price ?? it.rate ?? it.unitPrice ?? 0) || 0;
        const total = parseFloat(it.total ?? qty * price) || qty * price;
        return {
          desc: String(
            it.desc ?? it.description ?? it.item ?? it.name ?? "",
          ).trim(),
          brand: String(it.brand ?? it.model ?? "").trim(),
          qty,
          price,
          total,
        };
      }
      function normalizeRecord(rec, sourceKey, idx) {
        if (!isProbablyVST(rec)) return null;
        const rawType = String(rec.type || rec.kind || "").trim();
        const guessExpense =
          /(expense)/i.test(rawType) ||
          rec.kind === "expense" ||
          rec.amount != null ||
          rec.category ||
          rec.vendor;
        const type = guessExpense
          ? "Expense"
          : /invoice/i.test(rawType)
            ? "Invoice"
            : "Quotation";
        const kind = guessExpense ? "expense" : "doc";
        const amount =
          parseFloat(
            rec.amount ?? rec.grand ?? rec.grandtotal ?? rec.total ?? 0,
          ) || 0;
        const items = Array.isArray(rec.items)
          ? rec.items.map(normalizeItem)
          : [];
        const sub =
          parseFloat(
            rec.sub ??
              rec.subtotal ??
              (items.length
                ? items.reduce((a, i) => a + (parseFloat(i.total) || 0), 0)
                : amount),
          ) || 0;
        const gst = parseFloat(rec.gst ?? rec.tax ?? 0) || 0;
        const gstRate = parseFloat(rec.gstRate ?? rec.taxRate ?? 18) || 18;
        const date = String(
          rec.date || rec.savedAt?.slice(0, 10) || today(),
        ).slice(0, 10);
        const number = String(
          rec.number ||
            rec.documentnumber ||
            rec.docNumber ||
            rec.invoiceNo ||
            rec.billNo ||
            (kind === "expense"
              ? "EXP-" + Date.now() + "-" + idx
              : type === "Invoice"
                ? "VST-INV-" +
                  date.slice(0, 7).replace("-", "") +
                  "-" +
                  String(idx + 1).padStart(3, "0")
                : "VST-Q-" +
                  date.slice(0, 7).replace("-", "") +
                  "-" +
                  String(idx + 1).padStart(3, "0")),
        ).trim();
        const normalized = {
          id: String(
            rec.id ||
              rec._id ||
              sourceKey + "::" + number + "::" + date + "::" + idx,
          ),
          kind,
          type,
          number,
          date,
          clientName: String(
            rec.clientName ||
              rec.client ||
              rec.partyName ||
              rec.customerName ||
              rec.project ||
              "",
          ).trim(),
          clientPhone: String(
            rec.clientPhone || rec.phone || rec.mobile || "",
          ).trim(),
          clientSite: String(
            rec.clientSite || rec.site || rec.location || "",
          ).trim(),
          clientAddress: String(rec.clientAddress || rec.address || "").trim(),
          notes: String(rec.notes || rec.terms || rec.description || "").trim(),
          items,
          sub: kind === "doc" ? sub : 0,
          gstOn: kind === "doc" ? Boolean(rec.gstOn ?? gst > 0) : false,
          gstRate: kind === "doc" ? gstRate : 0,
          gst: kind === "doc" ? gst : 0,
          grand:
            kind === "doc"
              ? parseFloat(rec.grand ?? rec.grandtotal ?? sub + gst) || 0
              : amount,
          savedAt: String(
            rec.savedAt || new Date(date + "T12:00:00").toISOString(),
          ),
          category: String(rec.category || "").trim(),
          amount: kind === "expense" ? amount : undefined,
          vendor: String(rec.vendor || rec.shop || "").trim(),
          payment: String(rec.payment || rec.paymentMode || "").trim(),
          status: String(
            rec.status || (kind === "expense" ? "Paid" : ""),
          ).trim(),
          invoiceNo: String(rec.invoiceNo || "").trim(),
          project: String(rec.project || rec.clientName || "").trim(),
          desc: String(rec.desc || rec.description || rec.notes || "").trim(),
          recoveredFrom: sourceKey,
        };
        if (kind === "expense" && !normalized.desc)
          normalized.desc =
            normalized.notes || normalized.category || "Expense";
        if (kind === "doc" && !normalized.clientName)
          normalized.clientName = "Recovered Client";
        return normalized;
      }
      function dedupeRecords(list) {
        const seen = new Set(),
          out = [];
        for (const r of list) {
          const key = (r.id || "") + "||" + compositeKey(r);
          if (!seen.has(key)) {
            seen.add(key);
            out.push(r);
          }
        }
        return out.sort((a, b) =>
          (b.date || b.savedAt || "").localeCompare(a.date || a.savedAt || ""),
        );
      }
      function mergeRecords(base, extra) {
        const all = dedupeRecords([...(base || []), ...(extra || [])]);
        return all;
      }
      function deriveCountersFromRecords(recs) {
        let Q = 1,
          INV = 1,
          EXP = 1;
        recs.forEach((r) => {
          const m = String(r.number || "").match(/-(\d{3,})$/);
          const n = m ? parseInt(m[1], 10) + 1 : 1;
          if (r.kind === "expense" || r.type === "Expense")
            EXP = Math.max(EXP, n);
          else if (r.type === "Invoice") INV = Math.max(INV, n);
          else Q = Math.max(Q, n);
        });
        return { Q, INV, EXP };
      }

      function scanStorageObject(store, label) {
        const out = [],
          keys = [],
          logs = [];
        if (!store) return { records: out, keys, logs };
        for (let i = 0; i < store.length; i++) {
          const key = store.key(i);
          let raw = "";
          try {
            raw = store.getItem(key);
          } catch (e) {
            logs.push(label + ": cannot read " + key + " (" + e.message + ")");
            continue;
          }
          keys.push(label + ":" + key);
          const parsed = safeParse(raw);
          if (Array.isArray(parsed)) {
            logs.push(label + ": " + key + " => array(" + parsed.length + ")");
            parsed.forEach((rec, idx) => {
              const n = normalizeRecord(rec, label + ":" + key, idx);
              if (n) out.push(n);
            });
          } else if (parsed && typeof parsed === "object") {
            if (Array.isArray(parsed.records)) {
              logs.push(
                label +
                  ": " +
                  key +
                  " => object.records(" +
                  parsed.records.length +
                  ")",
              );
              parsed.records.forEach((rec, idx) => {
                const n = normalizeRecord(
                  rec,
                  label + ":" + key + ":records",
                  idx,
                );
                if (n) out.push(n);
              });
            }
            if (Array.isArray(parsed.data)) {
              logs.push(
                label +
                  ": " +
                  key +
                  " => object.data(" +
                  parsed.data.length +
                  ")",
              );
              parsed.data.forEach((rec, idx) => {
                const n = normalizeRecord(
                  rec,
                  label + ":" + key + ":data",
                  idx,
                );
                if (n) out.push(n);
              });
            }
            [
              "documents",
              "docs",
              "invoices",
              "quotations",
              "expenses",
              "entries",
              "items",
            ].forEach((bucket) => {
              if (Array.isArray(parsed[bucket])) {
                logs.push(
                  label +
                    ": " +
                    key +
                    "." +
                    bucket +
                    " => array(" +
                    parsed[bucket].length +
                    ")",
                );
                parsed[bucket].forEach((rec, idx) => {
                  const n = normalizeRecord(
                    rec,
                    label + ":" + key + ":" + bucket,
                    idx,
                  );
                  if (n) out.push(n);
                });
              }
            });
          } else if (typeof raw === "string" && raw && raw.includes("VST-")) {
            logs.push(label + ": " + key + " contains text with VST markers");
          }
        }
        return { records: out, keys, logs };
      }

      function runDeepRecovery(showToast) {
        const local = scanStorageObject(window.localStorage, "localStorage");
        const session = scanStorageObject(
          window.sessionStorage,
          "sessionStorage",
        );
        const current = Array.isArray(
          safeParse(localStorage.getItem("vstrecords")),
        )
          ? safeParse(localStorage.getItem("vstrecords"))
          : [];
        const currentNorm = current
          .map((r, i) =>
            normalizeRecord(r, "localStorage:vstrecords-current", i),
          )
          .filter(Boolean);
        const scanned = dedupeRecords([...local.records, ...session.records]);
        const currentKeys = new Set(currentNorm.map((r) => compositeKey(r)));
        const recoverOnly = scanned.filter(
          (r) => !currentKeys.has(compositeKey(r)),
        );
        const foundCounters =
          safeParse(localStorage.getItem("vstcounters")) ||
          deriveCountersFromRecords(scanned);
        recoveryScan = {
          records: recoverOnly,
          counters: foundCounters,
          keys: [...local.keys, ...session.keys],
          logs: [...local.logs, ...session.logs],
          merged: false,
        };
        const stats =
          "Scanned " +
          recoveryScan.keys.length +
          " storage keys. Found " +
          scanned.length +
          " normalized records, of which " +
          recoverOnly.length +
          " are not currently merged into the app.";
        const statsEl = document.getElementById("recovery-stats");
        if (statsEl) statsEl.textContent = stats;
        const logEl = document.getElementById("recovery-log");
if (logEl) {
  logEl.style.display = "block";
  logEl.textContent = [
          "Recovery summary",
          stats,
          "",
          "Storage keys:",
          ...recoveryScan.keys,
          "",
          "Scan log:",
          ...recoveryScan.logs,
          "",
          "Recovered records preview:",
          ...recoverOnly.slice(0, 150).map((r) =>
            JSON.stringify({
              type: r.type,
              number: r.number,
              date: r.date,
              client: r.clientName || r.desc,
              amount: r.grand || r.amount,
              from: r.recoveredFrom,
            }),
          ),
        ].join("\n")};
        const banner = document.getElementById("recovery-banner");
        const msg = document.getElementById("recovery-msg");
        if (banner && msg) {
  if (recoverOnly.length) {
    banner.style.display = "block";
    msg.textContent =
      "Found " +
      recoverOnly.length +
      " extra record(s) in browser storage.";
  } else {
    banner.style.display = "none";
    msg.textContent = "No extra historical records detected.";
  }
}
        if (showToast)
          toast(
            recoverOnly.length
              ? "Recovery scan found " +
                  recoverOnly.length +
                  " extra record(s)."
              : "Recovery scan complete. No extra records found.",
            recoverOnly.length ? "ok" : "warn",
          );
        return recoveryScan;
      }
      function mergeRecoveredData() {
        if (!recoveryScan.records.length) {
          runDeepRecovery(false);
        }
        if (!recoveryScan.records.length) {
          toast("No extra recovered records to merge.", "warn");
          return;
        }
        records = mergeRecords(records, recoveryScan.records);
        counters = {
          ...deriveCountersFromRecords(records),
          ...(recoveryScan.counters || {}),
        };
        syncCountersFromRecords();
        counters.Q = Math.max(
          counters.Q || 1,
          deriveCountersFromRecords(records).Q,
        );
        counters.INV = Math.max(
          counters.INV || 1,
          deriveCountersFromRecords(records).INV,
        );
        counters.EXP = Math.max(
          counters.EXP || 1,
          deriveCountersFromRecords(records).EXP,
        );
        save();
        saveC();
        recoveryScan.merged = true;
        document.getElementById("recovery-banner").style.display = "none";
        renderRecords();
        renderExpenses();
        renderMetrics();
        updateDocNum();
        toast(
          "Merged " +
            recoveryScan.records.length +
            " recovered record(s) into the app.",
          "ok",
        );
      }
      function dismissRecovery() {
        document.getElementById("recovery-banner").style.display = "none";
      }
      function showStorageDebug() {
        runDeepRecovery(false);
      }
      function exportRecoveryBackup() {
        const scan = runDeepRecovery(false);
        const merged = mergeRecords(records, scan.records);
        const payload = {
          app: "VST-Recovery-Safe",
          exportedAt: new Date().toISOString(),
          visibleRecords: records,
          recoveredOnly: scan.records,
          mergedRecords: merged,
          counters: {
            current: counters,
            recovered: scan.counters,
            derived: deriveCountersFromRecords(merged),
          },
          storageKeys: scan.keys,
          logs: scan.logs,
        };
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(payload, null, 2)], {
            type: "application/json",
          }),
        );
        a.download = "VST-RECOVERY-BACKUP-" + today() + ".json";
        a.click();
        URL.revokeObjectURL(a.href);
        toast("Recovery backup downloaded.", "ok");
      }

      function bootstrapData() {
        const base = safeParse(localStorage.getItem("vstrecords"));
        const baseArr = Array.isArray(base) ? base : [];
        records = dedupeRecords(
          baseArr
            .map((r, i) => normalizeRecord(r, "bootstrap:vstrecords", i))
            .filter(Boolean),
        );
        counters =
          safeParse(localStorage.getItem("vstcounters")) ||
          deriveCountersFromRecords(records);
        const scan = runDeepRecovery(false);
        if (scan.records.length) {
          records = mergeRecords(records, scan.records);
          counters = {
            ...deriveCountersFromRecords(records),
            ...(scan.counters || {}),
          };
          save();
          saveC();
        }
        if (!records.length) {
          counters = safeParse(localStorage.getItem("vstcounters")) || {
            Q: 1,
            INV: 1,
            EXP: 1,
          };
        }
        syncCountersFromRecords();
      }

      function showTab(name) {
        document
          .querySelectorAll(".page")
          .forEach((p) => p.classList.remove("active"));
        document
          .querySelectorAll(".tab")
          .forEach((b) => b.classList.remove("active"));
        const page = document.getElementById("tab-" + name);
        if (page) page.classList.add("active");
        const btn = document.getElementById("t-" + name);
        if (btn) btn.classList.add("active");
        if (name === "metrics") renderMetrics();
        if (name === "records") {
          renderRecords();
          renderExpenses();
          runDeepRecovery(false);
        }
      }
      function getNextCounterFor(type) {
        const key = type === "Invoice" ? "INV" : "Q";
        let next = parseInt(counters[key] || 1, 10);
        records.forEach((r) => {
          if (r.kind === "doc" && r.type === type) {
            const num = String(r.number || "");
            const m = num.match(/-(\d{3,})$/);
            if (m) next = Math.max(next, parseInt(m[1], 10) + 1);
          }
        });
        return next || 1;
      }
      function syncCountersFromRecords() {
        const d = deriveCountersFromRecords(records);
        counters.Q = Math.max(parseInt(counters.Q || 1, 10), d.Q || 1);
        counters.INV = Math.max(parseInt(counters.INV || 1, 10), d.INV || 1);
        counters.EXP = Math.max(parseInt(counters.EXP || 1, 10), d.EXP || 1);
        saveC();
      }
      function updateDocNum() {
        syncCountersFromRecords();

        const t = document.getElementById("doc-type").value; // "Quotation" or "Invoice"
        const d = new Date();
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const k = t === "Invoice" ? "INV" : "Q";
        const next =
          t === "Invoice"
            ? getNextCounterFor("Invoice")
            : getNextCounterFor("Quotation");

        document.getElementById("doc-number").value =
          `VST-${k}-${ym.replace("-", "")}-${String(next).padStart(3, "0")}`;

        // Update default terms only if box is still unchanged/empty
        const notesEl = document.getElementById("dn");
        if (
          !notesEl.dataset.userEdited &&
          (!notesEl.value.trim() ||
            notesEl.value ===
              defaultTermsFor(t === "Invoice" ? "Quotation" : "Invoice"))
        ) {
          notesEl.value = defaultTermsFor(t);
        }
      }

      document.getElementById("dn").addEventListener("input", () => {
        document.getElementById("dn").dataset.userEdited = "1";
      });

      function initDocNum() {
        const typeEl = document.getElementById("doc-type");
        const notesEl = document.getElementById("dn");

        if (!notesEl.value.trim()) {
          notesEl.value = defaultTermsFor(typeEl.value || "Quotation");
        }

        document.getElementById("doc-date").value = today();
        updateDocNum();
      }

      function addItem(desc = "", brand = "", qty = 1, price = 0) {
        iCount++;
        const tbody = document.getElementById("items-body");
        const id = iCount;
        const tr = document.createElement("tr");
        tr.dataset.id = id;
        tr.innerHTML = `<td class="sno">${tbody.children.length + 1}</td><td style="min-width:150px"><input type="text" value="${String(desc).replace(/"/g, "&quot;")}" placeholder="Product / service" style="width:100%"></td><td><input type="text" value="${String(brand).replace(/"/g, "&quot;")}" placeholder="Brand / Model" style="width:100%"></td><td class="nc"><input type="number" value="${qty}" min="1" style="width:100%;text-align:right" onchange="recalc()"></td><td class="nc"><input type="number" value="${price}" min="0" step="0.01" style="width:100%;text-align:right" onchange="recalc()"></td><td class="tc" id="rt-${id}">Rs. 0.00</td><td><button style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:.87rem;padding:.2rem .32rem;border-radius:4px" onclick="removeItem(this)">✕</button></td>`;
        tr.querySelectorAll("input[type=text]").forEach((i) =>
          i.addEventListener("input", recalc),
        );
        tbody.appendChild(tr);
        recalc();
        renumber();
      }
      function addPreset(d) {
        addItem(d, "", 1, 0);
      }
      function removeItem(btn) {
        btn.closest("tr").remove();
        renumber();
        recalc();
      }
      function renumber() {
        document
          .querySelectorAll("#items-body tr .sno")
          .forEach((td, i) => (td.textContent = i + 1));
      }
      function getItems() {
        return Array.from(document.querySelectorAll("#items-body tr")).map(
          (tr) => {
            const ins = tr.querySelectorAll("input");
            const qty = parseFloat(ins[2].value || 0);
            const price = parseFloat(ins[3].value || 0);
            return {
              desc: ins[0].value.trim(),
              brand: ins[1].value.trim(),
              qty: qty,
              price: price,
              total: qty * price,
            };
          },
        );
      }
      function recalc() {
        const items = getItems();
        items.forEach((it, i) => {
          const row = document.querySelectorAll("#items-body tr")[i];
          const id = row ? row.dataset.id : null;
          const el = id ? document.getElementById("rt-" + id) : null;
          if (el) el.textContent = fR(it.total);
        });
        const sub = items.reduce((a, i) => a + i.total, 0);
        const gstOn = document.getElementById("gst-tog").checked;
        const gstRate = parseFloat(
          document.getElementById("gst-rate").value || 18,
        );
        const gst = gstOn ? (sub * gstRate) / 100 : 0;
        document.getElementById("sub-val").textContent = fR(sub);
        document.getElementById("gst-val").textContent = gstOn ? fR(gst) : "—";
        document.getElementById("grand-val").textContent = fR(sub + gst);
      }

      function collectDoc() {
        const items = getItems();
        const sub = items.reduce((a, i) => a + i.total, 0);
        const gstOn = document.getElementById("gst-tog").checked;
        const gstRate = parseFloat(
          document.getElementById("gst-rate").value || 18,
        );
        const gst = gstOn ? (sub * gstRate) / 100 : 0;
        return {
          id: editingRecordId || "doc-" + Date.now(),
          kind: "doc",
          type: document.getElementById("doc-type").value,
          number: document.getElementById("doc-number").value.trim(),
          date: document.getElementById("doc-date").value,
          clientName: document.getElementById("cn").value.trim(),
          clientPhone: document.getElementById("cp").value.trim(),
          clientAddress: document.getElementById("ca").value.trim(),
          notes: document.getElementById("dn").value.trim(),
          items,
          sub,
          gstOn,
          gstRate,
          gst,
          grand: sub + gst,
          savedAt: new Date().toISOString(),
        };
      }
      function pushRecord(r) {
        const idx = records.findIndex(
          (x) => (x.id && x.id === r.id) || compositeKey(x) === compositeKey(r),
        );
        if (idx >= 0) records[idx] = r;
        else records.unshift(r);
        records = dedupeRecords(records);
        save();
        if (gtoken) scheduleAutoSync();
      }
      function scheduleAutoSync() {
        clearTimeout(autoSyncTimer);
        autoSyncTimer = setTimeout(
          () =>
            saveDataFileToDrive()
              .then(() => {
                const ss = document.getElementById("sync-status");
                if (ss) {
                  ss.textContent = "Auto-synced";
                  ss.style.color = "#4caf50";
                  setTimeout(() => {
                    ss.textContent = "Auto-sync ON";
                    ss.style.color = "#81c784";
                  }, 2500);
                }
              })
              .catch((e) => console.warn("Auto-sync failed", e.message)),
          1500,
        );
      }

      async function saveAndDownload() {
        const data = collectDoc();
        if (!data.clientName) {
          toast("Please enter client name.", "err");
          return;
        }
        const k = data.type === "Invoice" ? "INV" : "Q";
        pushRecord(data);
        finishRecordEdit();
        syncCountersFromRecords();
        counters[k] = Math.max(
          parseInt(counters[k] || 1, 10),
          getNextCounterFor(data.type),
        );
        saveC();
        updateDocNum();
        const pdfDoc = generatePDF(data);
        pdfDoc.save(data.type + " - " + data.number + ".pdf");
        if (gtoken) {
          try {
            const folder = data.type === "Invoice" ? FOLDERBILL : FOLDERQUOT;
            await uploadPDF(
              pdfDoc.output("blob"),
              data.type + " - " + data.number + ".pdf",
              folder,
            );
            toast("Saved, downloaded and synced: " + data.number, "ok");
          } catch (e) {
            toast("Saved and downloaded. Drive sync failed.", "warn");
          }
        } else toast("Saved and downloaded: " + data.number, "ok");
        renderRecords();
        renderMetrics();
      }
      async function saveAndDrive() {
        const data = collectDoc();
        if (!data.clientName) {
          toast("Please enter client name.", "err");
          return;
        }
        if (!gtoken) {
          toast("Connect Google Drive first.", "err");
          await connectDrive();
          if (!gtoken) return;
        }
        const k = data.type === "Invoice" ? "INV" : "Q";
        pushRecord(data);
        finishRecordEdit();
        syncCountersFromRecords();
        counters[k] = Math.max(
          parseInt(counters[k] || 1, 10),
          getNextCounterFor(data.type),
        );
        saveC();
        updateDocNum();
        const btn = document.getElementById("save-drive-btn");
        btn.textContent = "Uploading...";
        btn.disabled = true;
        try {
          const pdfDoc = generatePDF(data);
          const folder = data.type === "Invoice" ? FOLDERBILL : FOLDERQUOT;
          await uploadPDF(
            pdfDoc.output("blob"),
            data.type + " - " + data.number + ".pdf",
            folder,
          );
          await saveDataFileToDrive();
          toast("Saved to Drive: " + data.number, "ok");
        } catch (e) {
          toast("Drive error: " + e.message, "err");
        }
        btn.textContent = "☉ Save to Drive";
        btn.disabled = false;
        renderRecords();
        renderMetrics();
      }
      function clearForm() {
        ["cn", "cp", "ca"].forEach((id) => {
          const element = document.getElementById(id);
          if (element) element.value = "";
        });

        const docType =
          document.getElementById("doc-type").value || "Quotation";
        const notesElement = document.getElementById("dn");

        notesElement.value = defaultTermsFor(docType);
        delete notesElement.dataset.userEdited;

        document.getElementById("items-body").innerHTML = "";
        iCount = 0;
        document.getElementById("doc-date").value = today();
        document.getElementById("gst-tog").checked = false;
        updateDocNum();
        addItem();
        recalc();
        toast("Form cleared.");
      }
      // Add near top of script, after helpers like today(), fR(), fV(), etc.
      function defaultTermsFor(type) {
        if (type === "Quotation") {
          return [
            "1. Goods once sold will not be taken back or exchanged.",
            "2. Payment to be made in favour of Pratyush Jha – Canara Bank A/c 110178631879, IFSC CNRB0008597.",
            "3. 50% of the total amount shall be paid in advance at the time of placing/confirming the order. The balance 50% shall be payable as per the agreed payment terms.",
            "4. This quotation is valid for a period of 10 days from the date of quotation. After the expiry of this period, the prices and terms mentioned herein shall be subject to revision.",
            "5. All disputes are subject to Delhi jurisdiction only.",
          ].join("\n");
        }

        return [
          "1. Goods once sold will not be taken back or exchanged.",
          "2. Payment to be made in favour of Pratyush Jha – Canara Bank A/c 110178631879, IFSC CNRB0008597.",
          "3. Interest @ 18% p.a. will be charged if payment is not made within the stipulated time.",
          "4. All disputes are subject to Delhi jurisdiction only.",
        ].join("\n");
      }

      function collectExpense() {
        const amount = parseFloat(
          document.getElementById("e-amount").value || 0,
        );
        const desc = document.getElementById("e-desc").value.trim();
        if (!desc) {
          toast("Enter a description.", "err");
          return null;
        }
        if (!amount) {
          toast("Enter an amount.", "err");
          return null;
        }
        return {
          id: editingRecordId || "exp-" + Date.now(),
          kind: "expense",
          type: "Expense",
          date: document.getElementById("e-date").value,
          category: document.getElementById("e-cat").value,
          amount: amount,
          vendor: document.getElementById("e-vendor").value.trim(),
          payment: document.getElementById("e-pay").value,
          status: document.getElementById("e-status").value,
          invoiceNo: document.getElementById("e-invno").value.trim(),
          project: document.getElementById("e-proj").value.trim(),
          desc: desc,
          grand: amount,
          savedAt: new Date().toISOString(),
        };
      }
      function clearExpForm() {
        ["e-vendor", "e-invno", "e-proj", "e-desc"].forEach(
          (id) => (document.getElementById(id).value = ""),
        );
        document.getElementById("e-amount").value = "";
        document.getElementById("e-date").value = today();
      }
      async function saveExpense() {
        const e = collectExpense();
        if (!e) return;
        pushRecord(e);
        finishRecordEdit();
        syncCountersFromRecords();
        counters.EXP = Math.max(
          parseInt(counters.EXP || 1, 10),
          deriveCountersFromRecords(records).EXP,
        );
        saveC();
        clearExpForm();
        if (gtoken) toast("Expense saved, auto-syncing to Drive...", "ok");
        else toast("Expense saved: Rs. " + e.amount.toFixed(2), "ok");
        renderExpenses();
        renderMetrics();
      }
      async function saveExpenseDrive() {
        const e = collectExpense();
        if (!e) return;
        if (!gtoken) {
          toast("Connect Google Drive first.", "err");
          await connectDrive();
          if (!gtoken) return;
        }
        pushRecord(e);
        finishRecordEdit();
        syncCountersFromRecords();
        counters.EXP = Math.max(
          parseInt(counters.EXP || 1, 10),
          deriveCountersFromRecords(records).EXP,
        );
        saveC();
        clearExpForm();
        const btn = document.getElementById("save-exp-drive-btn");
        btn.textContent = "Uploading...";
        btn.disabled = true;
        try {
          await saveDataFileToDrive();
          toast("Expense saved and synced to Drive.", "ok");
        } catch (err) {
          toast("Drive sync error: " + err.message, "err");
        }
        btn.textContent = "☉ Save & Sync to Drive";
        btn.disabled = false;
        renderExpenses();
        renderMetrics();
      }

      function preparePreviewData(data) {
        if (!data || typeof data !== "object") {
          throw new Error("Document data is missing.");
        }
        const safe = { ...data };
        safe.items = Array.isArray(data.items) ? data.items.map(normalizeItem) : [];
        safe.type = safe.type || "Quotation";
        safe.number = safe.number || "Draft";
        safe.date = safe.date || today();
        safe.sub = Number(safe.sub || 0);
        safe.gst = Number(safe.gst || 0);
        safe.grand = Number(safe.grand ?? (safe.sub + safe.gst));
        safe.gstRate = Number(safe.gstRate || 18);
        safe.gstOn = Boolean(safe.gstOn);
        return safe;
      }

      function openDocumentPreview(data) {
        try {
          const safeData = preparePreviewData(data);
          currentPV = safeData;
          document.getElementById("pv-title").textContent =
            safeData.type + " Preview " + safeData.number;
          const previewBody = document.getElementById("pv-body");
          const previewModal = document.getElementById("pv-modal");
          const previewPanel = previewModal?.querySelector(".modal");
          if (!previewBody || !previewModal || !previewPanel) throw new Error("Preview modal elements are missing from the page.");
          previewBody.innerHTML = buildPVHTML(safeData);
          previewModal.classList.add("open");
          previewModal.style.setProperty("display", "flex", "important");
          previewModal.style.setProperty("visibility", "visible", "important");
          previewModal.style.setProperty("opacity", "1", "important");
          previewModal.style.setProperty("z-index", "10000", "important");
          previewPanel.style.setProperty("display", "block", "important");
          previewPanel.style.setProperty("position", "relative", "important");
          previewPanel.style.setProperty("z-index", "1", "important");
          previewPanel.style.setProperty("visibility", "visible", "important");
          previewPanel.style.setProperty("opacity", "1", "important");
        } catch (error) {
          console.error("Document preview failed:", error);
          toast("Preview could not be opened: " + error.message, "err");
        }
      }

      function previewDoc() {
        openDocumentPreview(collectDoc());
      }
      function dlPreview() {
        if (!currentPV) return;
        generatePDF(currentPV).save(
          currentPV.type + " - " + currentPV.number + ".pdf",
        );
        toast("Downloaded.", "ok");
      }
      async function drivePreview() {
        if (!currentPV) return;
        if (!gtoken) {
          toast("Connect Drive first.", "err");
          await connectDrive();
          if (!gtoken) return;
        }
        try {
          const folder = currentPV.type === "Invoice" ? FOLDERBILL : FOLDERQUOT;
          await uploadPDF(
            generatePDF(currentPV).output("blob"),
            currentPV.type + " - " + currentPV.number + ".pdf",
            folder,
          );
          toast("Saved to Drive.", "ok");
        } catch (e) {
          toast("Error: " + e.message, "err");
        }
      }
      function buildPVHTML(d) {
        const rows = d.items
          .map(
            (it, i) => `
      <tr>
        <td style="text-align:center;color:#9bb8d0;font-size:0.74rem;">${i + 1}</td>
        <td>${it.desc}</td>
        <td>${it.brand}</td>
        <td style="text-align:center;">${it.qty}</td>
        <td style="text-align:right;">${fV(it.price)}</td>
        <td style="text-align:right;font-weight:700;">${fV(it.total)}</td>
      </tr>`,
          )
          .join("");

        const gstRow = d.gstOn
          ? `
      <div class="pvtr">
        <span>GST ${d.gstRate}%</span>
        <span>Rs. ${fV(d.gst)}</span>
      </div>`
          : "";

        const notesHtml = d.notes
          ? `
      <div class="pvnotes">
        <div class="pvnlbl">TERMS & CONDITIONS</div>
        <div class="pvterms-body">
          ${d.notes
            .split(/\r?\n/)
            .map((line) => `<strong>${line}</strong>`)
            .join("<br>")}
        </div>
      </div>`
          : "";

        return `
    <div>
      <div class="pvhdr">
        <img src="${LOGOSRC || ""}" class="pvlogo" alt="VST" />
        <div class="pvco">
          <h2>Vaibhav SecureTech Solution</h2>
          <p>
            Smart Security. Trusted Protection.<br/>
            EPABX CCTV Door Phone<br/>
            <b>Address: </b>House Number - 293, Gali No. - 14, Anand Nagar, Nithari<br/>
            v.securetechsolution@gmail.com
          </p>
        </div>
        <div class="pvdi">
          <div class="pvdt">${d.type.toUpperCase()}</div>
          <div class="pvdn">
            No. <b>${d.number}</b><br/>
            Date: ${fD(d.date)}
          </div>
        </div>
      </div>

      <div class="pvbody">
        <div class="pvcli">
          <div class="pvclbl">Bill To Client</div>
          <div class="pvcn">
            ${d.clientName || "Client / Company Name"}
            ${d.clientPhone ? `&nbsp;&middot;&nbsp;${d.clientPhone}` : ""}
          </div>
          <div class="pvcd">
  <b>Address:</b> ${d.clientAddress || ""}
</div>
        </div>

        <table class="pvtbl">
          <thead>
            <tr>
              <th style="width:34px;">#</th>
              <th>Description</th>
              <th>Brand / Model</th>
              <th style="text-align:right;width:44px;">Qty</th>
              <th style="text-align:right;width:88px;">Unit Rs.</th>
              <th style="text-align:right;width:96px;">Total Rs.</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>

        <div class="pvtw">
          <div class="pvt">
            <div class="pvtr">
              <span>Subtotal</span>
              <span>Rs. ${fV(d.sub)}</span>
            </div>
            ${gstRow}
            <div class="pvtr">
              <span>Grand Total</span>
              <span>Rs. ${fV(d.grand)}</span>
            </div>
          </div>
        </div>

        ${notesHtml}
      </div>
    </div>
  `;
      }
      function generatePDF(d) {
        const jsPDF = window.jspdf.jsPDF;
        const doc = new jsPDF({
          orientation: "portrait",
          unit: "mm",
          format: "a4",
        });

        const W = doc.internal.pageSize.getWidth();
        const H = doc.internal.pageSize.getHeight();

        // Colors
        const NV = [13, 34, 64]; // navy
        const TL = [27, 122, 94]; // teal line
        const WH = [255, 255, 255];
        const LG = [242, 245, 250];
        const MT = [108, 120, 148];
        const TX = [26, 37, 83];

        // Top header band
        doc.setFillColor(...NV);
        doc.rect(0, 0, W, 50, "F");

        // Logo
        if (LOGOSRC) {
          try {
            doc.addImage(LOGOSRC, LOGOFORMAT, 10, 7, 28, 28);
          } catch (e) {
            // ignore image error
          }
        }

        // Company text
        doc.setTextColor(...WH);
        doc.setFontSize(13);
        doc.setFont("helvetica", "bold");
        doc.text("Vaibhav SecureTech Solution", 42, 14);

        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(180, 210, 200);
        doc.text("Smart Security. Trusted Protection.", 42, 20);
doc.setFontSize(7);
doc.text("EPABX CCTV Door Phone", 42, 25);
doc.text(COMPANY_ADDRESS, 42, 30);
doc.text("v.securetechsolution@gmail.com", 42, 35);

doc.setFontSize(7);
doc.setFont("helvetica", "bold");
doc.setTextColor(210, 230, 220);
doc.text(
  "Bank: Canara Bank  |  A/c Holder: Pratyush Jha",
  42,
  41,
);

doc.text(
  "A/c No.: 110178631879  |  IFSC: CNRB0008597",
  42,
  46,
);

        // Document title / meta
        doc.setTextColor(...WH);
        doc.setFontSize(15);
        doc.setFont("helvetica", "bold");
        doc.text(d.type.toUpperCase(), W - 12, 14, { align: "right" });

        doc.setFontSize(8.5);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(180, 210, 200);
        doc.text(`No. ${d.number}`, W - 12, 22, { align: "right" });
        doc.text(`Date: ${fD(d.date)}`, W - 12, 29, { align: "right" });

        // Thin teal divider
        doc.setFillColor(...TL);
        doc.rect(0, 50, W, 2, "F");

        // Client box
        doc.setFontSize(7);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(...MT);
        doc.text("BILL TO CLIENT", 17, 65);

        doc.setFontSize(11);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(...NV);

        const clientName = d.clientName || "Client / Company Name";
        const phoneLine = d.clientPhone ? `Phone: ${d.clientPhone}` : "";
        const addrLabel = "Address:";
        const addrText = d.clientAddress || "";

        const nameLines = doc.splitTextToSize(clientName, W - 45);
        const phoneLines = phoneLine
          ? doc.splitTextToSize(phoneLine, W - 45)
          : [];
        const addressLines = addrText
          ? doc.splitTextToSize(addrText, W - 45)
          : [];

        const boxTextHeight =
          nameLines.length * 5 +
          (phoneLines.length ? phoneLines.length * 4 + 2 : 0) +
          (addressLines.length ? addressLines.length * 4 + 2 : 0);

        const boxH = Math.max(28, 18 + boxTextHeight);

        doc.setFillColor(...LG);
        doc.roundedRect(10, 58, W - 20, boxH, 3, 3, "F");
        doc.setFillColor(...TL);
        doc.rect(10, 58, 3, boxH, "F");

        doc.text(nameLines, 17, 72);

        let cy = 72 + nameLines.length * 5 + 2;

        doc.setFontSize(8.5);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(...MT);

        if (phoneLine) {
          doc.text(phoneLines, 17, cy);
          cy += phoneLines.length * 4 + 2;
        }

        if (addrText) {
          doc.text(addrLabel, 17, cy);
          cy += 5;
          doc.text(addressLines, 17, cy);
        }

        // Items table
        const head = [
          ["#", "Description", "Brand Model", "Qty", "Unit Rs.", "Total Rs."],
        ];
        const body = d.items.map((it, i) => [
          i + 1,
          it.desc,
          it.brand,
          it.qty,
          fV(it.price),
          fV(it.total),
        ]);

        doc.autoTable({
          startY: 58 + boxH + 8,
          head,
          body,
          styles: {
            font: "helvetica",
            fontSize: 9,
            cellPadding: { top: 3, bottom: 3, left: 4, right: 4 },
            textColor: TX,
            lineColor: [220, 227, 239],
            lineWidth: 0.2,
            overflow: "linebreak",
            valign: "middle",
          },
          headStyles: {
            fillColor: NV,
            textColor: WH,
            fontStyle: "bold",
            fontSize: 8,
          },
          columnStyles: {
            0: {
              cellWidth: 14,
              halign: "center",
              valign: "middle",
              fontSize: 8,
              cellPadding: 2,
            },
            1: { cellWidth: "auto" },
            2: { cellWidth: 34 },
            3: { cellWidth: 14, halign: "center" },
            4: { cellWidth: 28, halign: "right" },
            5: {
              cellWidth: 28,
              halign: "right",
              fontStyle: "bold",
              textColor: NV,
            },
          },
          alternateRowStyles: { fillColor: [248, 250, 253] },
          margin: { left: 10, right: 10 },
        });

        let y = doc.lastAutoTable.finalY + 6;

        // Totals block
        const totW = 88;
        const totX = W - 10 - totW;
        const totH = d.gstOn ? 34 : 24;

        const usableBottomForTotals = H - 40; // leave space for footer & maybe terms
        if (y + totH > usableBottomForTotals) {
          doc.addPage();
          y = 18;
        }

        doc.setFillColor(...LG);
        doc.roundedRect(totX, y, totW, totH, 3, 3, "F");

        let ty = y + 8;

        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(...MT);
        doc.text("Subtotal", totX + 5, ty);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(...TX);
        doc.text(`Rs. ${fV(d.sub)}`, W - 12, ty, { align: "right" });

        if (d.gstOn) {
          ty += 9;
          doc.setFont("helvetica", "normal");
          doc.setTextColor(...MT);
          doc.text(`GST ${d.gstRate}%`, totX + 5, ty);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(...TX);
          doc.text(`Rs. ${fV(d.gst)}`, W - 12, ty, { align: "right" });
        }

        ty += 6;
        doc.setFillColor(...TL);
        doc.roundedRect(totX, ty, totW, 12, 2, 2, "F");
        doc.setTextColor(...WH);
        doc.setFontSize(9.5);
        doc.setFont("helvetica", "bold");
        doc.text("GRAND TOTAL", totX + 5, ty + 8);
        doc.text(`Rs. ${fV(d.grand)}`, W - 12, ty + 8, { align: "right" });

        y = ty + 8;

// TERMS & CONDITIONS
if (d.notes && d.notes.trim()) {
  const x = 10;
  const boxW = W - 20;
  const textW = W - 24;

  // Convert terms into wrapped lines
  const termLines = [];

  d.notes.split(/\r?\n/).forEach((term) => {
    const lines = doc.splitTextToSize(term.trim(), textW);
    lines.forEach((line) => termLines.push(line));
  });

  const lineH = 3.8;
  const titleH = 7;
  const topPad = 4;
  const gap = 2;
  const bottomPad = 4;

  const termsH =
    topPad +
    titleH +
    gap +
    termLines.length * lineH +
    bottomPad;

  // Footer line is at H - 16
  const footerTop = H - 16;
  const bottomGap = 5;

  // Put terms at the bottom of the current page
  let termsY = footerTop - termsH - bottomGap;

  // If terms overlap the totals/content, move them to a new page
  if (termsY <= y + 5) {
    doc.addPage();

    // Put terms at the bottom of the new page
    termsY = footerTop - termsH - bottomGap;
  }

  // Draw the Terms & Conditions box once
  doc.setFillColor(255, 252, 235);
  doc.setDrawColor(220, 196, 120);
  doc.setLineWidth(0.5);
  doc.roundedRect(x, termsY, boxW, termsH, 3, 3, "FD");

  // Heading
  doc.setTextColor(128, 101, 45);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("TERMS & CONDITIONS", 16, termsY + 5.5);

  // Terms text
  doc.setTextColor(95, 75, 37);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);

  let currentY = termsY + 13;

  termLines.forEach((line) => {
    doc.text(line, 16, currentY);
    currentY += lineH;
  });
}


        // Footer on every page
        const pages = doc.internal.getNumberOfPages();
        for (let p = 1; p <= pages; p++) {
          doc.setPage(p);
          doc.setDrawColor(...TL);
          doc.setLineWidth(0.5);
          doc.line(10, H - 16, W - 10, H - 16);

          doc.setFillColor(...NV);
          doc.rect(0, H - 13, W, 13, "F");

          doc.setTextColor(160, 190, 210);
          doc.setFontSize(7.5);
          doc.setFont("helvetica", "normal");
          doc.text(
            "Vaibhav SecureTech Solution  v.securetechsolution@gmail.com",
            12,
            H - 6,
          );
          doc.text(`Page ${p} of ${pages}`, W - 12, H - 6, { align: "right" });
        }

        return doc;
      }
      function categoryClass(cat) {
        const c = (cat || "").toLowerCase();
        if (c.includes("travel")) return "cat-travel";
        if (c.includes("cable")) return "cat-cable";
        if (c.includes("tool")) return "cat-tools";
        if (c.includes("office")) return "cat-office";
        if (c.includes("labour")) return "cat-labour";
        if (c.includes("phone")) return "cat-phone";
        if (c.includes("purchase") || c.includes("stock"))
          return "cat-purchase";
        if (c.includes("rent")) return "cat-rent";
        return "cat-misc";
      }
      function setRecordsView(view) {
        const docs = document.getElementById("records-docs-panel");
        const expenses = document.getElementById("records-expenses-panel");
        if (docs) docs.style.display = view === "expenses" ? "none" : "block";
        if (expenses) expenses.style.display = view === "expenses" ? "block" : "none";
        if (view === "expenses") renderExpenses(); else renderRecords();
      }
      function editDocumentRecord(id) {
        const data = records.find(r => String(r.id) === String(id) && r.kind === "doc");
        if (!data) return toast("Document not found.", "err");
        editingRecordId = String(data.id);
        document.getElementById("doc-type").value = data.type || "Quotation";
        document.getElementById("doc-number").value = data.number || "";
        document.getElementById("doc-date").value = data.date || today();
        document.getElementById("cn").value = data.clientName || "";
        document.getElementById("cp").value = data.clientPhone || "";
        document.getElementById("ca").value = data.clientAddress || "";
        document.getElementById("dn").value = data.notes || "";
        document.getElementById("items-body").innerHTML = "";
        iCount = 0;
        (Array.isArray(data.items) ? data.items : []).forEach(it => addItem(it.desc || "", it.brand || "", Number(it.qty || 1), Number(it.price || 0)));
        if (!data.items?.length) addItem();
        document.getElementById("gst-tog").checked = !!data.gstOn;
        document.getElementById("gst-rate").value = String(data.gstRate || 18);
        recalc();
        showTab("quotation");
        toast("Editing " + (data.type || "document") + " " + (data.number || ""), "ok");
      }
      function editExpenseRecord(id) {
        const data = records.find(r => String(r.id) === String(id) && (r.kind === "expense" || r.type === "Expense"));
        if (!data) return toast("Expense not found.", "err");
        editingRecordId = String(data.id);
        document.getElementById("e-date").value = data.date || today();
        document.getElementById("e-cat").value = data.category || "Miscellaneous";
        document.getElementById("e-amount").value = data.amount ?? data.grand ?? "";
        document.getElementById("e-vendor").value = data.vendor || "";
        document.getElementById("e-pay").value = data.payment || "Cash";
        document.getElementById("e-status").value = data.status || "Paid";
        document.getElementById("e-invno").value = data.invoiceNo || "";
        document.getElementById("e-proj").value = data.project || "";
        document.getElementById("e-desc").value = data.desc || "";
        showTab("expenses");
        toast("Editing expense. Save to update the existing record.", "ok");
      }
      function finishRecordEdit() { editingRecordId = null; }
      function filterRecords() { renderRecords(); }
      function renderRecords() {
        const docs = records.filter((r) => r.kind === "doc");
        const search = (
          document.getElementById("rec-search")?.value || ""
        ).toLowerCase();
        const type = document.getElementById("rec-type")?.value || "";
        const from = document.getElementById("rec-from")?.value || "";
        const to = document.getElementById("rec-to")?.value || "";
        const filtered = docs
          .filter((r) => {
            if (type && r.type !== type) return false;
            if (from && r.date < from) return false;
            if (to && r.date > to) return false;
            const cn = (r.clientName || "").toLowerCase(),
              num = (r.number || "").toLowerCase(),
              ph = r.clientPhone || "";
            if (
              search &&
              !(
                cn.includes(search) ||
                num.includes(search) ||
                ph.includes(search)
              )
            )
              return false;
            return true;
          })
          .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
        const tbody = document.getElementById("docs-body");
        tbody.innerHTML = "";
        document.getElementById("docs-empty").style.display = filtered.length
          ? "none"
          : "block";
        filtered.forEach((r) => {
          const tr = document.createElement("tr");
          const bc = r.type === "Quotation" ? "bq" : "bi";
          tr.innerHTML = `<td><span class="badge ${bc}">${r.type}</span></td><td style="font-family:var(--mono);font-size:.8rem">${r.number || ""}</td><td style="color:var(--muted);font-size:.82rem">${fD(r.date)}</td><td>${r.clientName || ""}</td><td>${r.clientSite || ""}</td><td style="text-align:right;font-family:var(--mono);font-weight:700;color:var(--navy)">${fR(r.grand || 0)}</td><td style="text-align:center"><div class="btn-row" style="justify-content:center"><button class="btn bn btn-sm" onclick="editDocumentRecord('${String(r.id).replace(/'/g, "\'")}')">Modify</button><button class="btn bo btn-sm" onclick="previewRecordById('${encodeURIComponent(String(r.id))}')">View PDF</button><button class="btn bdo btn-sm" onclick="deleteRecord('${String(r.id).replace(/'/g, "\\'")}')">Delete</button></div></td>`;
          tbody.appendChild(tr);
        });
      }
      function filterExpenses() {
        renderExpenses();
      }
      function renderExpenses() {
        const exps = records.filter(
          (r) => r.kind === "expense" || r.type === "Expense",
        );
        const search = (
          document.getElementById("exp-search")?.value || ""
        ).toLowerCase();
        const cat = document.getElementById("exp-cat-f")?.value || "";
        const from = document.getElementById("exp-from")?.value || "";
        const to = document.getElementById("exp-to")?.value || "";
        const filtered = exps
          .filter((r) => {
            if (cat && r.category !== cat) return false;
            if (from && r.date < from) return false;
            if (to && r.date > to) return false;
            const hay = [
              r.vendor,
              r.desc,
              r.project,
              r.invoiceNo,
              r.payment,
              r.status,
            ]
              .join(" ")
              .toLowerCase();
            if (search && !hay.includes(search)) return false;
            return true;
          })
          .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
        const tbody = document.getElementById("exps-body");
        tbody.innerHTML = "";
        document.getElementById("exps-empty").style.display = filtered.length
          ? "none"
          : "block";
        filtered.forEach((r) => {
          const tr = document.createElement("tr");
          tr.innerHTML = `<td>${fD(r.date)}</td><td><span class="badge ${categoryClass(r.category)}">${r.category || "Miscellaneous"}</span></td><td>${r.vendor || ""}</td><td>${r.desc || ""}</td><td>${r.payment || ""}</td><td><span class="badge ${r.status === "Pending" ? "bpend" : "bp"}">${r.status || "Paid"}</span></td><td style="text-align:right;font-family:var(--mono);font-weight:700;color:var(--warning)">${fR(r.amount || r.grand || 0)}</td><td style="text-align:center"><div class="btn-row" style="justify-content:center"><button class="btn bn btn-sm" onclick="editExpenseRecord('${String(r.id).replace(/'/g, "\'")}')">Modify</button><button class="btn bo btn-sm" onclick='showExpense(${JSON.stringify(r).replace(/'/g, "&#39;")})'>View</button><button class="btn bdo btn-sm" onclick="deleteRecord('${String(r.id).replace(/'/g, "\\'")}')">Delete</button></div></td>`;
          tbody.appendChild(tr);
        });
      }
      function previewRecordById(encodedId) {
        const id = decodeURIComponent(encodedId);
        const record = records.find((r) => String(r.id) === id);
        if (!record) {
          toast("This record could not be found. Refresh records and try again.", "err");
          return;
        }
        openDocumentPreview(record);
      }

      function previewRecord(data) {
        openDocumentPreview(data);
      }

      function downloadRecordById(encodedId) {
        const id = decodeURIComponent(encodedId);
        const record = records.find((r) => String(r.id) === id);
        if (!record) {
          toast("This record could not be found. Refresh records and try again.", "err");
          return;
        }
        downloadRecord(record);
      }

      function downloadRecord(data) {
        if (!data) return;
        try {
          const safeData = preparePreviewData(data);
          generatePDF(safeData).save(safeData.type + " - " + safeData.number + ".pdf");
          toast("PDF downloaded.", "ok");
        } catch (error) {
          console.error("PDF generation failed:", error);
          toast("PDF could not be generated: " + error.message, "err");
        }
      }
      function showExpense(data) {
        if (!data) return;
        document.getElementById("ed-body").innerHTML =
          `<div style="display:grid;gap:.6rem;font-size:.86rem"><div><b>Date:</b> ${fD(data.date)}</div><div><b>Category:</b> ${data.category || ""}</div><div><b>Vendor:</b> ${data.vendor || ""}</div><div><b>Description:</b> ${data.desc || ""}</div><div><b>Payment:</b> ${data.payment || ""}</div><div><b>Status:</b> ${data.status || ""}</div><div><b>Amount:</b> ${fR(data.amount || data.grand || 0)}</div><div><b>Project:</b> ${data.project || ""}</div><div><b>Invoice No:</b> ${data.invoiceNo || ""}</div><div><b>Recovered From:</b> ${data.recoveredFrom || "Current app"}</div></div>`;
        document.getElementById("ed-modal").classList.add("open");
      }
      
async function deleteRecord(id) {
  if (!confirm("Delete this record?")) return;

  try {
    await apiRequest(
      `/records/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );

    records = records.filter(
      r => String(r.id) !== String(id)
    );

    save();
    counters = deriveCountersFromRecords(records);
    syncCountersFromRecords();

    renderRecords();
    renderExpenses();
    renderMetrics();

    toast("Record deleted successfully.", "ok");

  } catch (error) {
    toast("Delete failed: " + error.message, "err");
  }
}

      function exportCSV(rows, filename) {
        const csv = rows
          .map((row) =>
            row
              .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
              .join(","),
          )
          .join("\n");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        a.download = filename;
        a.click();
        URL.revokeObjectURL(a.href);
      }
      function exportRecordsCSV() {
        const rows = [
          ["Type", "Number", "Date", "Client", "Phone", "Site", "Amount"],
        ];
        records
          .filter((r) => r.kind === "doc")
          .forEach((r) =>
            rows.push([
              r.type,
              r.number,
              r.date,
              r.clientName,
              r.clientPhone,
              r.clientSite,
              r.grand,
            ]),
          );
        exportCSV(rows, "VST-DOCS-" + today() + ".csv");
      }
      function exportExpCSV() {
        const rows = [
          [
            "Date",
            "Category",
            "Vendor",
            "Description",
            "Payment",
            "Status",
            "Amount",
          ],
        ];
        records
          .filter((r) => r.kind === "expense" || r.type === "Expense")
          .forEach((r) =>
            rows.push([
              r.date,
              r.category,
              r.vendor,
              r.desc,
              r.payment,
              r.status,
              r.amount || r.grand,
            ]),
          );
        exportCSV(rows, "VST-EXPENSES-" + today() + ".csv");
      }

      function getRangeDates() {
        const now = new Date();
        let start = null,
          end = null;
        end = today();
        if (period === "all") return { start: null, end: null };
        if (period === "custom")
          return {
            start: document.getElementById("cr-from").value || null,
            end: document.getElementById("cr-to").value || null,
          };
        if (period === "week") {
          const d = new Date(now);
          const day = (d.getDay() + 6) % 7;
          d.setDate(d.getDate() - day);
          start = d.toISOString().split("T")[0];
        }
        if (period === "month") {
          start = new Date(now.getFullYear(), now.getMonth(), 1)
            .toISOString()
            .split("T")[0];
        }
        if (period === "quarter") {
          const q = Math.floor(now.getMonth() / 3) * 3;
          start = new Date(now.getFullYear(), q, 1).toISOString().split("T")[0];
        }
        if (period === "year") {
          start = new Date(now.getFullYear(), 0, 1).toISOString().split("T")[0];
        }
        return { start, end };
      }
      function inRange(r) {
        const { start, end } = getRangeDates();
        if (start && r.date < start) return false;
        if (end && r.date > end) return false;
        return true;
      }
      function setPeriod(p, btn) {
        period = p;
        document
          .querySelectorAll(".period-btn")
          .forEach((b) => b.classList.remove("active"));
        if (btn) btn.classList.add("active");
        document
          .getElementById("custom-range")
          .classList.toggle("show", p === "custom");
        renderMetrics();
      }
      function destroyChart(id) {
        if (charts[id]) {
          charts[id].destroy();
          charts[id] = null;
        }
      }
      function renderMetrics() {
        const docs = records.filter(
          (r) => r.kind === "doc" && r.type === "Invoice" && inRange(r),
        );
        const exps = records.filter(
          (r) => (r.kind === "expense" || r.type === "Expense") && inRange(r),
        );
        const rev = docs.reduce((a, r) => a + (parseFloat(r.grand) || 0), 0);
        const exp = exps.reduce(
          (a, r) => a + (parseFloat(r.amount || r.grand) || 0),
          0,
        );
        const gst = docs.reduce((a, r) => a + (parseFloat(r.gst) || 0), 0);
        const profit = rev - exp;
        document.getElementById("m-rev").textContent = fR(rev);
        document.getElementById("m-exp").textContent = fR(exp);
        document.getElementById("m-pro").textContent = fR(profit);
        document.getElementById("m-gst").textContent = fR(gst);
        const monthMap = {};
        docs.forEach((r) => {
          const k = ym(r.date);
          monthMap[k] = monthMap[k] || { rev: 0, inv: 0, exp: 0, expCount: 0 };
          monthMap[k].rev += parseFloat(r.grand) || 0;
          monthMap[k].inv++;
        });
        exps.forEach((r) => {
          const k = ym(r.date);
          monthMap[k] = monthMap[k] || { rev: 0, inv: 0, exp: 0, expCount: 0 };
          monthMap[k].exp += parseFloat(r.amount || r.grand) || 0;
          monthMap[k].expCount++;
        });
        const months = Object.keys(monthMap).sort();
        const tbody = document.getElementById("met-tbody");
        tbody.innerHTML = "";
        months.forEach((m) => {
          const v = monthMap[m];
          const tr = document.createElement("tr");
          const net = v.rev - v.exp;
          tr.innerHTML = `<td>${m}</td><td class="amt-pos">${fR(v.rev)}</td><td>${v.inv}</td><td class="amt-exp">${fR(v.exp)}</td><td>${v.expCount}</td><td class="${net >= 0 ? "amt-pos" : "amt-neg"}">${fR(net)}</td>`;
          tbody.appendChild(tr);
        });
        const catMap = {};
        exps.forEach(
          (r) =>
            (catMap[r.category || "Miscellaneous"] =
              (catMap[r.category || "Miscellaneous"] || 0) +
              (parseFloat(r.amount || r.grand) || 0)),
        );
        const catEntries = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
        const catBars = document.getElementById("cat-bars");
        catBars.innerHTML = catEntries.length
          ? catEntries
              .map(
                ([k, v]) =>
                  `<div style="margin-bottom:.65rem"><div style="display:flex;justify-content:space-between;font-size:.82rem;margin-bottom:.25rem"><span>${k}</span><b>${fR(v)}</b></div><div style="height:10px;background:#edf2f8;border-radius:20px;overflow:hidden"><div style="height:100%;width:${Math.max(8, (v / (catEntries[0]?.[1] || 1)) * 100)}%;background:linear-gradient(90deg,#1b7a5e,#1D9E75)"></div></div></div>`,
              )
              .join("")
          : '<div class="empty"><p>No expense data for selected period.</p></div>';
        destroyChart("revexp");
        destroyChart("cat");
        destroyChart("invcount");
        charts.revexp = new Chart(document.getElementById("c-revexp"), {
          type: "bar",
          data: {
            labels: months,
            datasets: [
              {
                label: "Revenue",
                data: months.map((m) => monthMap[m].rev),
                backgroundColor: "#1D9E75",
              },
              {
                label: "Expenses",
                data: months.map((m) => monthMap[m].exp),
                backgroundColor: "#b07d2a",
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: "top" } },
            scales: { y: { beginAtZero: true } },
          },
        });
        charts.cat = new Chart(document.getElementById("c-cat"), {
          type: "doughnut",
          data: {
            labels: catEntries.map((x) => x[0]),
            datasets: [
              {
                data: catEntries.map((x) => x[1]),
                backgroundColor: [
                  "#1D9E75",
                  "#b07d2a",
                  "#4285F4",
                  "#7b3fc4",
                  "#e65100",
                  "#1565c0",
                  "#880e4f",
                  "#006064",
                  "#424242",
                ],
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: "bottom" } },
          },
        });
        charts.invcount = new Chart(document.getElementById("c-invcount"), {
          type: "line",
          data: {
            labels: months,
            datasets: [
              {
                label: "Invoices",
                data: months.map((m) => monthMap[m].inv),
                borderColor: "#0d2240",
                backgroundColor: "rgba(13,34,64,.15)",
                fill: true,
                tension: 0.3,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: true } },
            scales: { y: { beginAtZero: true, precision: 0 } },
          },
        });
      }

      async function loadGAPI() {
        return new Promise((resolve) => {
          if (window.google && window.google.accounts) return resolve();
          const s = document.createElement("script");
          s.src = "https://accounts.google.com/gsi/client";
          s.onload = resolve;
          document.head.appendChild(s);
        });
      }
      async function connectDrive() {
        try {
          await loadGAPI();
          const client = google.accounts.oauth2.initTokenClient({
            client_id: GOOGLECLIENTID,
            scope: "https://www.googleapis.com/auth/drive.file",
            callback: (resp) => {
              if (resp.error) {
                toast("Drive connection failed: " + resp.error, "err");
                return;
              }
              gtoken = resp.access_token;
              const db = document.getElementById("drive-btn");
              db.classList.remove("off");
              db.classList.add("on");
              db.textContent = "Connected";
              const sb = document.getElementById("sync-btn");
              sb.classList.add("vis");
              const ss = document.getElementById("sync-status");
              ss.style.display = "inline";
              ss.textContent = "Auto-sync ON";
              document.getElementById("drive-info-bar").style.display = "flex";
              toast("Google Drive connected!", "ok");
            },
          });
          client.requestAccessToken();
        } catch (e) {
          toast("Error connecting Drive: " + e.message, "err");
        }
      }
      async function driveFetch(url, opts = {}) {
        opts.headers = opts.headers || {};
        opts.headers.Authorization = "Bearer " + gtoken;
        const res = await fetch(url, opts);
        if (!res.ok) throw new Error("Drive API " + res.status);
        return res;
      }
      async function findOrCreateFolder(name) {
        const q = encodeURIComponent(
          `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
        );
        const res = await driveFetch(
          `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
        );
        const data = await res.json();
        if (data.files && data.files.length) return data.files[0].id;
        const cres = await driveFetch(
          "https://www.googleapis.com/drive/v3/files",
          {
            method: "POST",
            headers: {
              Authorization: "Bearer " + gtoken,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              name,
              mimeType: "application/vnd.google-apps.folder",
            }),
          },
        );
        const cdata = await cres.json();
        return cdata.id;
      }
      async function uploadPDF(pdfBlob, filename, folderName) {
        if (!gtoken) return false;
        const folderId = await findOrCreateFolder(folderName);
        const meta = { name: filename, parents: [folderId] };
        const form = new FormData();
        form.append(
          "metadata",
          new Blob([JSON.stringify(meta)], { type: "application/json" }),
        );
        form.append("file", pdfBlob);
        const res = await fetch(
          "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
          {
            method: "POST",
            headers: { Authorization: "Bearer " + gtoken },
            body: form,
          },
        );
        return res.ok;
      }
      async function getExistingDataFile() {
        const q = encodeURIComponent(`name='${DATAFILE}' and trashed=false`);
        const res = await driveFetch(
          `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc`,
        );
        const data = await res.json();
        return data.files && data.files.length ? data.files[0] : null;
      }
      async function saveDataFileToDrive() {
        if (!gtoken) throw new Error("Drive not connected");
        const existing = await getExistingDataFile();
        const mergedPayload = {
          records,
          counters,
          updatedAt: new Date().toISOString(),
        };
        const blob = new Blob([JSON.stringify(mergedPayload, null, 2)], {
          type: "application/json",
        });
        const meta = { name: DATAFILE };
        const form = new FormData();
        form.append(
          "metadata",
          new Blob([JSON.stringify(meta)], { type: "application/json" }),
        );
        form.append("file", blob);
        const url = existing
          ? `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=multipart`
          : "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
        const method = existing ? "PATCH" : "POST";
        const res = await fetch(url, {
          method,
          headers: { Authorization: "Bearer " + gtoken },
          body: form,
        });
        if (!res.ok) throw new Error("Could not save VST-Records.json");
        return true;
      }
      async function syncFromDrive() {
        if (!gtoken) {
          toast("Connect Drive first.", "err");
          await connectDrive();
          if (!gtoken) return;
        }
        try {
          const file = await getExistingDataFile();
          if (!file) {
            toast("No Drive data file found yet.", "warn");
            return;
          }
          const res = await driveFetch(
            `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
          );
          const data = await res.json();
          const remote = Array.isArray(data.records)
            ? data.records
                .map((r, i) => normalizeRecord(r, "drive:" + file.id, i))
                .filter(Boolean)
            : [];
          const before = records.length;
          records = mergeRecords(records, remote);
          counters = {
            ...deriveCountersFromRecords(records),
            ...(data.counters || {}),
          };
          syncCountersFromRecords();
          save();
          saveC();
          renderRecords();
          renderExpenses();
          renderMetrics();
          updateDocNum();
          toast(
            "Drive sync complete. Added " +
              (records.length - before) +
              " record(s).",
            "ok",
          );
        } catch (e) {
          toast("Drive sync failed: " + e.message, "err");
        }
      }

      
window.onload = async function () {
  try {
    await loadLogo();
    document.getElementById("e-date").value = today();
    initDocNum();
    updateDocNum();
    if (!document.getElementById("items-body").children.length) addItem();
    recalc();

    // Keep the frontend usable, but never fetch or expose shared DB records until unlocked.
    if (backendAuthToken) {
      backendUnlocked = true;
      try {
        await loadBackendRecords();
        runDeepRecovery(false);
        document.getElementById("backend-lock").style.display = "none";
        toast("Database connected successfully!", "ok");
      } catch (error) {
        showBackendLock(error.message || "Session expired. Enter the passcode again.");
      }
    } else {
      showBackendLock();
    }
  } catch (error) {
    console.error("App initialization failed:", error);
    showBackendLock("App loaded, but database access is locked.");
  }
};

// Register the PWA service worker only on secure origins (HTTPS or localhost).
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch((error) => {
      console.warn('Service worker registration failed:', error);
    });
  });
}
