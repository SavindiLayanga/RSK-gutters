// Work Photos modal: upload and view gutter installation photos per invoice.
(function () {
  let currentInvoice = null;

  const modal = document.getElementById("photoModal");
  const titleEl = document.getElementById("photoModalTitle");
  const subtitleEl = document.getElementById("photoModalSubtitle");
  const closeBtn = document.getElementById("photoCloseBtn");
  const dropZone = document.getElementById("photoDropZone");
  const fileInput = document.getElementById("photoUploadInput");
  const uploadBtn = document.getElementById("photoUploadBtn");
  const statusEl = document.getElementById("photoStatus");
  const galleryEl = document.getElementById("photoGallery");
  const countEl = document.getElementById("photoCount");
  const lightbox = document.getElementById("photoLightbox");
  const lightboxImg = document.getElementById("photoLightboxImg");
  const lightboxClose = document.getElementById("photoLightboxClose");

  function setStatus(message, isError) {
    if (!statusEl) return;
    statusEl.textContent = message || "";
    statusEl.className = message ? (isError ? "photo-status error" : "photo-status") : "";
  }

  function updateRowButton(invoiceId, count) {
    if (!invoiceId) return;
    const btn = document.querySelector('.photo-btn[data-invoice-id="' + invoiceId + '"]');
    if (btn) {
      btn.textContent = count > 0 ? "Photos (" + count + ")" : "Photos";
    }
  }

  async function renderGallery() {
    if (!currentInvoice || !currentInvoice.id || !galleryEl) return;
    const photos = await RskPhotoStorage.getPhotos(currentInvoice.id);
    countEl.textContent = photos.length + (photos.length === 1 ? " photo" : " photos");
    updateRowButton(currentInvoice.id, photos.length);
    galleryEl.replaceChildren();

    if (photos.length === 0) {
      const empty = document.createElement("p");
      empty.className = "photo-empty";
      empty.textContent = "No work photos uploaded yet. Upload photos after the gutters are installed.";
      galleryEl.appendChild(empty);
      return;
    }

    photos.forEach((photo) => {
      const card = document.createElement("div");
      card.className = "photo-card";

      const img = document.createElement("img");
      img.src = photo.dataUrl;
      img.alt = photo.name || "Work photo";
      img.loading = "lazy";
      img.addEventListener("click", () => openLightbox(photo.dataUrl, photo.name));
      card.appendChild(img);

      const meta = document.createElement("div");
      meta.className = "photo-card-meta";

      const name = document.createElement("span");
      name.textContent = photo.name || "photo";
      name.title = photo.name || "photo";
      meta.appendChild(name);

      const del = document.createElement("button");
      del.type = "button";
      del.className = "photo-delete-btn";
      del.textContent = "Delete";
      del.addEventListener("click", async () => {
        if (!confirm("Delete this photo?")) return;
        const remaining = await RskPhotoStorage.deletePhoto(currentInvoice.id, photo.id);
        setStatus("Photo deleted.");
        renderGallery();
        updateRowButton(currentInvoice.id, remaining.length);
      });
      meta.appendChild(del);

      card.appendChild(meta);
      galleryEl.appendChild(card);
    });
  }

  async function handleFiles(fileList) {
    if (!currentInvoice || !currentInvoice.id || !fileList || !fileList.length) return;
    const files = Array.from(fileList).filter((f) => /^image\//i.test(f.type));
    if (!files.length) {
      setStatus("Please select image files only.", true);
      return;
    }

    setStatus("Uploading " + files.length + " photo" + (files.length > 1 ? "s" : "") + "...");
    uploadBtn.disabled = true;
    try {
      const compressed = [];
      for (const file of files) {
        compressed.push(await RskPhotoStorage.compressImage(file));
      }
      const list = await RskPhotoStorage.addPhotos(currentInvoice.id, compressed);
      await renderGallery();
      updateRowButton(currentInvoice.id, list.length);
      setStatus(files.length + " photo" + (files.length > 1 ? "s" : "") + " uploaded.");
    } catch (e) {
      console.error("Photo upload failed:", e);
      setStatus("Unable to save photo(s). Browser storage may be full.", true);
    } finally {
      uploadBtn.disabled = false;
      fileInput.value = "";
    }
  }

  function openLightbox(src, name) {
    if (!lightbox || !lightboxImg) return;
    lightboxImg.src = src;
    lightboxImg.alt = name || "Work photo";
    lightbox.classList.add("show");
  }

  function closeLightbox() {
    if (lightbox) lightbox.classList.remove("show");
    if (lightboxImg) lightboxImg.src = "";
  }

  function openPhotoModal(invoice) {
    currentInvoice = invoice;
    setStatus(invoice && invoice.id ? "" : "This invoice has no valid ID; photos cannot be saved.", true);
    titleEl.textContent = "Work Photos — " + (invoice.invoiceNumber || "Invoice");
    subtitleEl.textContent = (invoice.customerName || "-") + " · Upload photos after installing the gutters";
    modal.classList.add("show");
    document.body.classList.add("photo-modal-open");
    renderGallery();
  }

  function closePhotoModal() {
    modal.classList.remove("show");
    document.body.classList.remove("photo-modal-open");
    closeLightbox();
    setStatus("");
  }

  if (closeBtn) closeBtn.addEventListener("click", closePhotoModal);
  if (uploadBtn) uploadBtn.addEventListener("click", () => fileInput.click());
  if (fileInput) fileInput.addEventListener("change", () => handleFiles(fileInput.files));

  if (dropZone) {
    dropZone.addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropZone.classList.add("drag-over");
    });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
    dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("drag-over");
      handleFiles(e.dataTransfer.files);
    });
  }

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closePhotoModal();
    });
  }
  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (lightbox && lightbox.classList.contains("show")) closeLightbox();
    else if (modal && modal.classList.contains("show")) closePhotoModal();
  });

  window.openPhotoModal = openPhotoModal;
  window.closePhotoModal = closePhotoModal;
})();
