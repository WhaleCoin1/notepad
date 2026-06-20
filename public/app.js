(function () {
  const editor = document.getElementById('editor');
  const syncStatus = document.getElementById('syncStatus');
  const charCount = document.getElementById('charCount');
  const wordCount = document.getElementById('wordCount');
  const lineCount = document.getElementById('lineCount');
  const lastSaved = document.getElementById('lastSaved');
  const fileInput = document.getElementById('fileInput');
  const toast = document.getElementById('toast');
  const darkModeBtn = document.getElementById('darkModeBtn');

  let currentVersion = 0;
  let saveTimer = null;
  let pollTimer = null;
  let isSaving = false;
  let fontSize = 16;
  const MIN_FONT = 10;
  const MAX_FONT = 32;

  // ---------- Toast ----------
  let toastTimer = null;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 1800);
  }

  // ---------- Stats ----------
  function updateStats() {
    const text = editor.value;
    charCount.textContent = text.length + ' ký tự';
    const words = text.trim().length ? text.trim().split(/\s+/).length : 0;
    wordCount.textContent = words + ' từ';
    const lines = text.length ? text.split('\n').length : 1;
    lineCount.textContent = lines + ' dòng';
  }

  // ---------- Sync status UI ----------
  function setSyncStatus(text, cls) {
    syncStatus.textContent = text;
    syncStatus.className = 'sync-status' + (cls ? ' ' + cls : '');
  }

  function formatTime(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  // ---------- Load from server ----------
  async function loadContent() {
    try {
      const res = await fetch('/api/content');
      const data = await res.json();
      editor.value = data.content || '';
      currentVersion = data.version || 0;
      updateStats();
      setSyncStatus('Đã đồng bộ', 'saved');
      if (data.updatedAt) lastSaved.textContent = 'Cập nhật lúc ' + formatTime(data.updatedAt);
    } catch (err) {
      setSyncStatus('Không thể tải nội dung', 'error');
    }
  }

  // ---------- Save to server ----------
  async function saveContent() {
    if (isSaving) return;
    isSaving = true;
    setSyncStatus('Đang lưu…', 'saving');
    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editor.value, version: currentVersion })
      });

      if (res.status === 409) {
        const data = await res.json();
        // Người khác đã lưu trước. Hỏi người dùng có muốn ghi đè không,
        // mặc định an toàn là giữ lại bản mới nhất từ server.
        const overwrite = window.confirm(
          'Người khác vừa thay đổi nội dung này. Bấm OK để giữ lại bản mới nhất từ họ (mất phần bạn vừa gõ), hoặc Cancel để tiếp tục lưu đè nội dung của bạn.'
        );
        if (overwrite) {
          editor.value = data.content;
          currentVersion = data.version;
          updateStats();
          setSyncStatus('Đã cập nhật từ người khác', 'saved');
        } else {
          currentVersion = data.version;
          return saveContent(); // thử lưu đè với version mới
        }
        return;
      }

      const data = await res.json();
      currentVersion = data.version;
      setSyncStatus('Đã lưu', 'saved');
      lastSaved.textContent = 'Cập nhật lúc ' + formatTime(data.updatedAt);
    } catch (err) {
      setSyncStatus('Lỗi lưu — kiểm tra kết nối', 'error');
    } finally {
      isSaving = false;
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    setSyncStatus('Đang chỉnh sửa…');
    saveTimer = setTimeout(saveContent, 700);
  }

  // ---------- Poll for remote changes ----------
  async function pollRemote() {
    if (document.activeElement === editor) return; // không ghi đè khi đang gõ
    try {
      const res = await fetch('/api/content');
      const data = await res.json();
      if (data.version !== currentVersion) {
        editor.value = data.content || '';
        currentVersion = data.version;
        updateStats();
        setSyncStatus('Đã cập nhật từ người khác', 'saved');
        lastSaved.textContent = 'Cập nhật lúc ' + formatTime(data.updatedAt);
      }
    } catch (err) {
      // bỏ qua lỗi polling
    }
  }

  editor.addEventListener('input', () => {
    updateStats();
    scheduleSave();
  });

  loadContent();
  pollTimer = setInterval(pollRemote, 3000);

  // ---------- Menu bar open/close ----------
  const menuItems = document.querySelectorAll('.menu-item');
  function closeAllMenus() {
    menuItems.forEach((m) => m.classList.remove('active'));
  }
  menuItems.forEach((item) => {
    item.addEventListener('click', (e) => {
      const wasActive = item.classList.contains('active');
      closeAllMenus();
      if (!wasActive) item.classList.add('active');
      e.stopPropagation();
    });
  });
  document.addEventListener('click', closeAllMenus);

  // ---------- Dark mode ----------
  function applyDarkMode(on) {
    document.documentElement.setAttribute('data-theme', on ? 'dark' : 'light');
    darkModeBtn.style.opacity = on ? '1' : '0.7';
    try { localStorage.setItem('notepad-dark', on ? '1' : '0'); } catch (e) {}
  }
  let darkOn = false;
  try { darkOn = localStorage.getItem('notepad-dark') === '1'; } catch (e) {}
  applyDarkMode(darkOn);

  // ---------- Zoom ----------
  function applyFontSize() {
    editor.style.fontSize = fontSize + 'px';
  }

  // ---------- File: Open ----------
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      editor.value = reader.result;
      updateStats();
      scheduleSave();
      showToast('Đã mở file "' + file.name + '"');
    };
    reader.readAsText(file);
    fileInput.value = '';
  });

  // ---------- File: Save to disk ----------
  function saveToDisk() {
    const blob = new Blob([editor.value], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'note.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Đã lưu file xuống máy');
  }

  // ---------- Actions ----------
  const actions = {
    new: () => {
      if (editor.value.length && !window.confirm('Tạo mới sẽ xoá nội dung hiện tại cho tất cả mọi người. Tiếp tục?')) return;
      editor.value = '';
      updateStats();
      scheduleSave();
    },
    open: () => fileInput.click(),
    save: () => saveToDisk(),
    share: async () => {
      const url = window.location.href;
      try {
        await navigator.clipboard.writeText(url);
        showToast('Đã sao chép liên kết trang');
      } catch (e) {
        showToast(url);
      }
    },
    print: () => window.print(),
    undo: () => { editor.focus(); document.execCommand('undo'); },
    redo: () => { editor.focus(); document.execCommand('redo'); },
    cut: async () => {
      editor.focus();
      try { document.execCommand('cut'); } catch (e) {}
      updateStats();
      scheduleSave();
    },
    copy: async () => {
      try {
        await navigator.clipboard.writeText(editor.value);
        showToast('Đã sao chép toàn bộ nội dung');
      } catch (e) {
        editor.focus();
        editor.select();
        document.execCommand('copy');
      }
    },
    paste: async () => {
      editor.focus();
      try {
        const text = await navigator.clipboard.readText();
        const start = editor.selectionStart;
        const end = editor.selectionEnd;
        editor.value = editor.value.slice(0, start) + text + editor.value.slice(end);
        editor.selectionStart = editor.selectionEnd = start + text.length;
      } catch (e) {
        showToast('Trình duyệt chặn dán tự động — dùng Ctrl+V');
      }
      updateStats();
      scheduleSave();
    },
    clear: () => {
      if (!editor.value.length) return;
      if (!window.confirm('Xoá toàn bộ nội dung cho tất cả mọi người?')) return;
      editor.value = '';
      updateStats();
      scheduleSave();
    },
    selectall: () => { editor.focus(); editor.select(); },
    darkmode: () => {
      darkOn = !darkOn;
      applyDarkMode(darkOn);
    },
    zoomin: () => {
      fontSize = Math.min(MAX_FONT, fontSize + 2);
      applyFontSize();
    },
    zoomout: () => {
      fontSize = Math.max(MIN_FONT, fontSize - 2);
      applyFontSize();
    },
    about: () => {
      window.alert('Notepad trực tuyến dùng chung.\nMọi nội dung gõ vào đây được lưu trên server và hiển thị cho tất cả người truy cập trang.');
    }
  };

  document.querySelectorAll('[data-action]').forEach((el) => {
    el.addEventListener('click', (e) => {
      const action = el.getAttribute('data-action');
      if (actions[action]) actions[action]();
      closeAllMenus();
      e.stopPropagation();
    });
  });

  // ---------- Keyboard shortcuts ----------
  document.addEventListener('keydown', (e) => {
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveToDisk();
    }
  });

  // ---------- Save before leaving page ----------
  window.addEventListener('beforeunload', () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      // best-effort: gửi lưu nhanh, không chờ phản hồi
      navigator.sendBeacon && navigator.sendBeacon(
        '/api/content',
        new Blob([JSON.stringify({ content: editor.value, version: currentVersion })], { type: 'application/json' })
      );
    }
  });
})();
