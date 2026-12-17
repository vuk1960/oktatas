(function() {
  const IS_ADMIN = new URLSearchParams(window.location.search).get("admin") === "1";
  const PAGE_ID = (window.location.pathname.split("/").pop() || "1nap.html").replace(/[^a-z0-9]/gi, "_");
  const LINKS_KEY = "il_tour_links_" + PAGE_ID;

  // 1. Stílusok: csak a szerkesztőgombokat rejtjük el olvasó módban
  const style = document.createElement("style");
  style.textContent = `
    body:not(.is-admin) .add-photo-mini-btn,
    body:not(.is-admin) .add-video-mini-btn,
    body:not(.is-admin) .btn-row,
    body:not(.is-admin) .lb-btn-del,
    body:not(.is-admin) .edit-link-pencil { display: none !important; }

    body:not(.is-admin) .notes-area {
      background: #f8fafc !important;
      border: 1px solid #e2e8f0 !important;
      color: #1e293b !important;
      resize: none !important;
      pointer-events: none !important;
    }
    body:not(.is-admin) .lb-caption-input {
      background: transparent !important;
      border-color: transparent !important;
      pointer-events: none !important;
    }

    .admin-top-bar {
      display: none; background: #fef3c7; color: #92400e;
      border-bottom: 2px solid #f59e0b; padding: 0.45rem 1rem;
      text-align: center; font-size: 0.85rem; font-weight: 700;
    }
    body.is-admin .admin-top-bar { display: block; }

    .edit-link-pencil {
      display: none; align-items: center; justify-content: center;
      background: #fef3c7; color: #92400e; border: 1px solid #fcd34d;
      padding: 0.35rem 0.55rem; margin-left: -4px; border-radius: 6px;
      font-size: 0.85rem; font-weight: 700; cursor: pointer;
    }
    .edit-link-pencil:hover { background: #fde68a; }
    body.is-admin .edit-link-pencil { display: inline-flex; }
  `;
  document.head.appendChild(style);

  let activeAnchor = null;

  function lockVisitorControls() {
    const notesEl = document.getElementById("dayNotes");
    const capEl = document.getElementById("lbCaptionInput");
    if (notesEl) {
      notesEl.readOnly = !IS_ADMIN;
      if (!IS_ADMIN) {
        const notesCard = notesEl.closest(".card");
        const notesGallery = document.getElementById("gallery-notes");
        const hasText = notesEl.value.trim().length > 0;
        const hasMedia = notesGallery && notesGallery.children.length > 0;
        if (notesCard) notesCard.style.display = (hasText || hasMedia) ? "block" : "none";
      }
    }
    if (capEl) capEl.readOnly = !IS_ADMIN;
  }

  window.addEventListener("DOMContentLoaded", function() {
    if (IS_ADMIN) document.body.classList.add("is-admin");

    if (!document.querySelector(".admin-top-bar")) {
      const banner = document.createElement("div");
      banner.className = "admin-top-bar";
      banner.textContent = "Admin szerkesztő mód aktív – Képek, videók, jegyzetek és linkek (✎) módosíthatók.";
      document.body.insertBefore(banner, document.body.firstChild);
    }

    // Linkszerkesztő ablak
    const linkModal = document.createElement("div");
    linkModal.id = "adminLinkModal";
    linkModal.className = "modal-backdrop";
    linkModal.innerHTML = `
      <div class="upload-modal">
        <h3>Hivatkozás (link) szerkesztése</h3>
        <div class="modal-field">
          <label for="admLinkTitle">1. Link megjelenő neve (gomb szövege)</label>
          <input type="text" id="admLinkTitle">
        </div>
        <div class="modal-field">
          <label for="admLinkUrl">2. Hivatkozás helye (URL vagy saját HTML fájlnév)</label>
          <input type="text" id="admLinkUrl">
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-cancel" id="admLinkCancel">Mégse</button>
          <button type="button" class="btn-confirm" id="admLinkSave">Mentés</button>
        </div>
      </div>
    `;
    document.body.appendChild(linkModal);

    document.getElementById("admLinkCancel").onclick = () => linkModal.classList.remove("open");
    document.getElementById("admLinkSave").onclick = function() {
      if (!activeAnchor) return;
      const newText = document.getElementById("admLinkTitle").value.trim();
      const newHref = document.getElementById("admLinkUrl").value.trim();
      if (!newText || !newHref) return;

      activeAnchor.textContent = newText;
      activeAnchor.setAttribute("href", newHref);
      updateTarget(activeAnchor);
      saveLinksToLocal();
      linkModal.classList.remove("open");

      const st = document.getElementById("saveStatus");
      if (st) {
        st.textContent = "Link átírva! Kattints a zöld mentőgombra a véglegesítéshez.";
        setTimeout(() => { st.textContent = ""; }, 4000);
      }
    };

    // CSAK admin módban töltünk vissza a böngészőmemóriából, normál módban a fájlban lévő HTML linkek élnek!
    let savedLinks = [];
    if (IS_ADMIN) {
      try { savedLinks = JSON.parse(localStorage.getItem(LINKS_KEY) || "[]"); } catch (e) {}
    }

    document.querySelectorAll(".link-list a.ext-link").forEach((a, idx) => {
      if (IS_ADMIN && savedLinks[idx]) {
        if (savedLinks[idx].text) a.textContent = savedLinks[idx].text;
        if (savedLinks[idx].href) a.setAttribute("href", savedLinks[idx].href);
      }
      updateTarget(a);

      if (!a.nextElementSibling || !a.nextElementSibling.classList.contains("edit-link-pencil")) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "edit-link-pencil";
        btn.textContent = "✎";
        btn.title = "Link nevének és címének (URL) szerkesztése";
        a.insertAdjacentElement("afterend", btn);
      }

      a.nextElementSibling.onclick = function() {
        activeAnchor = a;
        document.getElementById("admLinkTitle").value = a.textContent.trim();
        document.getElementById("admLinkUrl").value = a.getAttribute("href") || "";
        linkModal.classList.add("open");
      };
    });

    function updateTarget(anchor) {
      const href = (anchor.getAttribute("href") || "").trim();
      if (/^https?:\/\//i.test(href)) {
        anchor.setAttribute("target", "_blank");
        anchor.setAttribute("rel", "noopener");
      } else {
        anchor.removeAttribute("target");
        anchor.removeAttribute("rel");
      }
    }

    function saveLinksToLocal() {
      const current = Array.from(document.querySelectorAll(".link-list a.ext-link")).map(el => ({
        text: el.textContent.trim(),
        href: el.getAttribute("href") || ""
      }));
      try { localStorage.setItem(LINKS_KEY, JSON.stringify(current)); } catch (e) {}
    }

    // Zöld letöltőgomb: mentéskor eltávolítjuk az admin sávot, a modalt és a ceruzákat,
    // így a letöltött fájlba közvetlenül az új <a href="..."> linkek íródnak bele!
    const dlBtn = document.querySelector(".download-html-btn");
    if (dlBtn) {
      dlBtn.addEventListener("click", function() {
        saveLinksToLocal();
        linkModal.classList.remove("open");
        document.body.classList.remove("is-admin");
      }, true);
    }

    lockVisitorControls();
  });

  window.addEventListener("load", () => setTimeout(lockVisitorControls, 50));
})();
